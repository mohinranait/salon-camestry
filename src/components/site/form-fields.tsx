'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { ArrowUpRight, Check, ChevronDown, Mail } from 'lucide-react';
import { cn } from '@/lib/utils';

const base =
  'peer w-full rounded-none border-0 border-b border-current/25 bg-transparent px-0 pt-6 pb-2.5 text-base outline-none transition-colors placeholder:text-transparent focus:border-sc-gold focus:ring-0';

const labelCls =
  'pointer-events-none absolute top-1 left-0 text-[10px] font-semibold tracking-[0.25em] uppercase opacity-60 transition-all peer-placeholder-shown:top-6 peer-placeholder-shown:text-sm peer-placeholder-shown:tracking-normal peer-placeholder-shown:normal-case peer-focus:top-1 peer-focus:text-[10px] peer-focus:tracking-[0.25em] peer-focus:uppercase peer-focus:text-sc-gold peer-focus:opacity-100';

/** Smoothly centers the first invalid field inside the viewport (clear of sticky header/CTA) and focuses text/select inputs without overriding scroll. */
export function focusInvalidField(form: HTMLFormElement | null, fieldKey: string) {
  if (!form) return;
  const wrapper = form.querySelector<HTMLElement>(`[data-field="${CSS.escape(fieldKey)}"]`);
  if (!wrapper) return;
  wrapper.scrollIntoView({ behavior: 'smooth', block: 'center' });
  const focusable = wrapper.querySelector<HTMLElement>('input:not([type="radio"]):not([type="hidden"]), select, textarea');
  if (focusable) {
    focusable.focus({ preventScroll: true });
  }
}

export function TextField({
  label,
  className,
  error,
  ...props
}: { label: string; error?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div data-field={props.name} className={cn('scroll-mt-28', className)}>
      <label className="relative block">
        <input
          {...props}
          placeholder={label}
          aria-invalid={Boolean(error)}
          className={cn(base, error && 'border-red-500 focus:border-red-500')}
        />
        <span className={cn(labelCls, error && 'text-red-500 opacity-100')}>
          {label}
          {props.required && ' *'}
        </span>
      </label>
      {error && (
        <p className="mt-1.5 text-xs font-medium text-red-500" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function TextAreaField({
  label,
  className,
  error,
  ...props
}: { label: string; error?: string } & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <div data-field={props.name} className={cn('scroll-mt-28', className)}>
      <label className="relative block">
        <textarea
          {...props}
          placeholder={label}
          aria-invalid={Boolean(error)}
          className={cn(base, 'min-h-24 resize-y', error && 'border-red-500 focus:border-red-500')}
        />
        <span className={cn(labelCls, error && 'text-red-500 opacity-100')}>{label}</span>
      </label>
      {error && (
        <p className="mt-1.5 text-xs font-medium text-red-500" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function SelectField({
  label,
  options,
  className,
  error,
  ...props
}: { label: string; options: string[]; error?: string } & React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div data-field={props.name} className={cn('scroll-mt-28', className)}>
      <label className="relative block">
        <span
          className={cn(
            'absolute top-1 left-0 text-[10px] font-semibold tracking-[0.25em] uppercase opacity-60',
            error && 'text-red-500 opacity-100',
          )}
        >
          {label}
          {props.required && ' *'}
        </span>
        <select
          {...props}
          aria-invalid={Boolean(error)}
          className={cn(base, 'cursor-pointer appearance-none pr-8 [&>option]:text-black', error && 'border-red-500 focus:border-red-500')}
        >
          <option value="">Select…</option>
          {options.map((o) => (
            <option key={o} value={o}>{o}</option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-0 bottom-3 size-4 opacity-60" />
      </label>
      {error && (
        <p className="mt-1.5 text-xs font-medium text-red-500" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** Pill radio group, easier to tap on phones than a dropdown. */
export function ChoiceField({
  label,
  name,
  options,
  value,
  onChange,
  error,
}: {
  label: string;
  name: string;
  options: string[];
  value: string;
  onChange: (v: string) => void;
  error?: string;
}) {
  return (
    <fieldset data-field={name} className="scroll-mt-28">
      <legend className={cn('mb-3 text-[10px] font-semibold tracking-[0.25em] uppercase opacity-60', error && 'text-red-500 opacity-100')}>
        {label} *
      </legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label
            key={o}
            className={cn(
              'cursor-pointer rounded-full border px-4 py-2 text-sm transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-sc-gold',
              value === o
                ? 'border-sc-gold bg-sc-gold text-sc-black'
                : error
                  ? 'border-red-500/70 hover:border-sc-gold'
                  : 'border-current/25 hover:border-sc-gold',
            )}
          >
            <input type="radio" name={name} value={o} checked={value === o} onChange={() => onChange(o)} className="sr-only" required />
            {o}
          </label>
        ))}
      </div>
      {error && (
        <p className="mt-2 text-xs font-medium text-red-500" role="alert">
          {error}
        </p>
      )}
    </fieldset>
  );
}

/** Confirmation card shown after form submit: scrolls smoothly into the center of mobile/desktop screens so it is never hidden above the fold. */
export function SubmissionSuccessCard({
  title,
  message,
  email,
  emailHint,
  details,
  action,
}: {
  title: string;
  message: string;
  email?: string;
  emailHint: string;
  details: { label: string; value: string }[];
  action?: { label: string; href: string };
}) {
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const el = cardRef.current;
      if (!el) return;
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(id);
  }, []);

  return (
    <div
      ref={cardRef}
      tabIndex={-1}
      role="status"
      aria-live="polite"
      className="flex min-h-72 scroll-mt-28 flex-col items-start justify-center gap-5 outline-none"
    >
      <div className="flex items-center gap-3">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-sc-gold text-sc-black">
          <Check className="size-6" />
        </span>
        <span className="text-[11px] font-semibold tracking-[0.25em] text-sc-gold uppercase">Confirmed</span>
      </div>

      <div className="space-y-2">
        <h3 className="font-display text-3xl sm:text-4xl">{title}</h3>
        <p className="max-w-md text-sm leading-relaxed opacity-80 sm:text-base">{message}</p>
      </div>

      <div className="w-full space-y-3 rounded-sm border border-sc-gold/35 bg-sc-gold/10 p-4 text-sm">
        <div className="flex items-start gap-2.5">
          <Mail className="mt-0.5 size-4 shrink-0 text-sc-gold" />
          <p className="leading-relaxed">
            {email ? (
              <>
                Email sent to <strong className="font-semibold break-all">{email}</strong>. {emailHint}
              </>
            ) : (
              emailHint
            )}
          </p>
        </div>
        {details.length > 0 && (
          <dl className="grid gap-2 border-t border-sc-gold/25 pt-3 text-xs sm:grid-cols-2">
            {details.map((d) => (
              <div key={d.label}>
                <dt className="text-[10px] font-semibold tracking-[0.2em] uppercase opacity-60">{d.label}</dt>
                <dd className="mt-0.5 font-medium">{d.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>

      {action && (
        <Link
          href={action.href}
          className="inline-flex items-center gap-2 rounded-full border border-current/25 px-5 py-2.5 text-xs font-semibold tracking-[0.18em] uppercase transition-colors hover:border-sc-gold hover:text-sc-gold"
        >
          {action.label} <ArrowUpRight className="size-3.5" />
        </Link>
      )}
    </div>
  );
}
