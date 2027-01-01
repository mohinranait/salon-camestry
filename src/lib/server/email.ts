import 'server-only';
import { db } from '@/prisma/db';
import {
  createSmtpTransport, EMAIL_SETTINGS_KEY, parseStoredEmailConfig, smtpError, smtpFromEnv, toSmtpConfig, type SmtpConfig,
} from '@/lib/email-config';
import type { SiteSettings } from '@/lib/settings';
import { siteUrl } from '@/lib/site-url';

export type EmailStatus = 'sent' | 'skipped' | 'failed';

/** Absolute link into the admin panel for owner alerts. */
export function adminUrl(path: string) {
  return `${siteUrl()}${path}`;
}

export function renderTemplate(template: string, vars: Record<string, string>) {
  return template.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, key: string) => vars[key] ?? '');
}

/** SMTP saved in Admin → Email, else the SMTP_* environment variables, else null. */
export async function getSmtpConfig(): Promise<SmtpConfig | null> {
  const row = await db.orm.settings.where({ key: EMAIL_SETTINGS_KEY }).first();
  return toSmtpConfig(parseStoredEmailConfig(row?.data)) ?? smtpFromEnv();
}

function escapeHtml(text: string) {
  return text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

/** Turns plain text into simple HTML; bare URLs become links. */
function paragraphsHtml(text: string) {
  return escapeHtml(text)
    .split(/\n{2,}/)
    .map((p) => p.replace(/\n/g, '<br>').replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:#8a6a2f">$1</a>'))
    .map((p) => `<p style="margin:0 0 16px;line-height:1.65">${p}</p>`)
    .join('');
}

/** The "please don't reply" note and social links for guest emails; null when replies are welcome. */
function noReplyFooter(settings: SiteSettings) {
  const note = settings.emails.noReplyNote.trim();
  if (!settings.emails.replyToEmail.trim() || !note) return null;
  const s = settings.social;
  const links = [
    { label: 'Instagram', url: s.instagramUrl },
    { label: 'Facebook', url: s.facebookUrl },
    { label: 'TikTok', url: s.tiktokUrl },
    { label: 'YouTube', url: s.youtubeUrl },
  ].filter((l) => /^https?:\/\//.test(l.url ?? ''));
  return { note, links };
}

function noReplyHtml(footer: NonNullable<ReturnType<typeof noReplyFooter>>) {
  const link = (href: string, label: string) => `<a href="${escapeHtml(href)}" style="color:#8a6a2f">${escapeHtml(label)}</a>`;
  const note = escapeHtml(footer.note)
    .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, (email) => link(`mailto:${email}`, email))
    .replace(/\n/g, '<br>');
  const social = footer.links.map((l) => link(l.url, l.label)).join(' · ');
  return `<tr><td style="padding:0 32px 28px;font-family:Arial,sans-serif;font-size:13px;line-height:1.6;color:#666666"><div style="border-top:1px solid #e5e0d6;padding-top:16px">${note}${social ? `<br>${social}` : ''}</div></td></tr>`;
}

export function emailHtml(text: string, settings: SiteSettings, { guest = false } = {}) {
  const footer = guest ? noReplyFooter(settings) : null;
  const { gold, black, ivory } = settings.brand;
  const g = settings.general;
  const site = siteUrl();
  return `<!doctype html><html><body style="margin:0;background:${ivory};font-family:Georgia,'Times New Roman',serif;color:#222">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#ffffff">
<tr><td style="background:${black};padding:28px 32px">
  <div style="color:#faf7f1;font-size:26px;line-height:1">Shear <em style="color:${gold}">Chemistry</em></div>
  <div style="color:#bbbbbb;font-family:Arial,sans-serif;font-size:10px;letter-spacing:4px;margin-top:6px">SALON SUITES</div>
</td></tr>
<tr><td style="height:3px;background:${gold}"></td></tr>
<tr><td style="padding:32px;font-size:16px">${paragraphsHtml(text)}</td></tr>
${footer ? noReplyHtml(footer) : ''}
<tr><td style="padding:20px 32px;background:${black};color:#bbbbbb;font-size:12px;font-family:Arial,sans-serif;line-height:1.6">
  ${escapeHtml(`${g.street}, ${g.suite}, ${g.city}, ${g.state} ${g.zip}`)}<br>
  ${[g.phone, g.email].filter(Boolean).map(escapeHtml).join(' · ')}
  ${site ? `<br><a href="${escapeHtml(site)}" style="color:${gold}">${escapeHtml(site.replace(/^https?:\/\//, ''))}</a>` : ''}
</td></tr>
</table></td></tr></table></body></html>`;
}

/** `guest: true` marks mail to a visitor: it gets the no-reply address and note set in Site settings → Emails. */
type EmailMessage = { to: string; subject: string; text: string; replyTo?: string; guest?: boolean };

/**
 * Sends an email and returns a status to store on the lead or booking.
 * Never throws: a failed email must not fail the form that triggered it.
 */
export async function sendEmail(
  settings: SiteSettings,
  message: EmailMessage,
): Promise<EmailStatus> {
  try {
    const smtp = await getSmtpConfig();
    if (!smtp) {
      console.info(`[email] Not configured; skipped "${message.subject}" to ${message.to}`);
      return 'skipped';
    }
    await deliver(smtp, settings, message);
    return 'sent';
  } catch (err) {
    console.error('[email] send failed:', smtpError(err));
    return 'failed';
  }
}

/** Sends with a specific SMTP config and throws on failure (used by “Send test email”). */
export async function deliver(
  smtp: SmtpConfig,
  settings: SiteSettings,
  message: EmailMessage,
) {
  const fromName = smtp.fromName || settings.emails.fromName || settings.general.siteName;
  const fromEmail = smtp.fromEmail || settings.emails.fromEmail;
  const guest = Boolean(message.guest);
  const footer = guest ? noReplyFooter(settings) : null;
  const replyTo = guest ? settings.emails.replyToEmail.trim() || settings.emails.notifyEmail : message.replyTo;
  await createSmtpTransport(smtp).sendMail({
    from: { name: fromName, address: fromEmail },
    to: message.to,
    replyTo: replyTo || undefined,
    subject: message.subject,
    text: footer ? [message.text, '---', footer.note, ...footer.links.map((l) => `${l.label}: ${l.url}`)].join('\n') : message.text,
    html: emailHtml(message.text, settings, { guest }),
  });
}
