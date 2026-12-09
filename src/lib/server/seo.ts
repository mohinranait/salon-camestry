import 'server-only';
import type { Metadata } from 'next';
import { cloudinaryTransform } from '@/lib/cloudinary-url';
import type { SiteSettings } from '@/lib/settings';
import type { PageDoc, ResolvedMediaRef, SectionInstance } from '@/lib/types';
import { visibleSections } from '@/components/site/section-renderer';

import { siteUrl } from '@/lib/site-url';

export { siteUrl };

/** Media lives on Cloudinary with full URLs; only site-relative paths get the site origin. */
export function absoluteUrl(url: string) {
  return /^https?:\/\//i.test(url) ? url : `${siteUrl()}${url.startsWith('/') ? '' : '/'}${url}`;
}

/** A 1200×630 JPEG, the size Facebook, WhatsApp, iMessage and Instagram DMs expect for link previews. */
function shareImageUrl(url: string) {
  return absoluteUrl(cloudinaryTransform(url, 'c_fill,g_auto,w_1200,h_630,q_auto,f_jpg'));
}

export function pagePath(slug: string) {
  return slug === 'home' ? '/' : `/${slug}`;
}

export function pageMetadata(page: PageDoc, settings: SiteSettings): Metadata {
  const isHome = page.slug === 'home';
  const rawTitle = page.seoTitle || page.title;
  const title = isHome ? rawTitle || settings.seo.defaultTitle : settings.seo.titleTemplate.replace('%s', rawTitle);
  const description = page.seoDescription || settings.seo.defaultDescription;
  const fallback = settings.seo.ogImage as ResolvedMediaRef | null;
  const og = page.ogImage?.media ? page.ogImage : fallback?.media ? fallback : null;
  const ogMedia = og?.media;
  const url = `${siteUrl()}${pagePath(page.slug)}`;
  return {
    title: { absolute: title },
    description,
    keywords: settings.seo.keywords,
    alternates: { canonical: url },
    robots: page.noIndex ? { index: false, follow: true } : { index: true, follow: true },
    openGraph: {
      type: 'website',
      url,
      title,
      description,
      siteName: settings.general.siteName,
      locale: 'en_US',
      images: ogMedia ? [{ url: shareImageUrl(ogMedia.url), width: 1200, height: 630, alt: og?.alt }] : undefined,
    },
    twitter: { card: 'summary_large_image', title, description, images: ogMedia ? [shareImageUrl(ogMedia.url)] : undefined },
  };
}

export function localBusinessJsonLd(settings: SiteSettings) {
  const g = settings.general;
  const image = (settings.seo.ogImage as ResolvedMediaRef | null)?.media?.url;
  return {
    '@context': 'https://schema.org',
    '@type': 'BeautySalon',
    '@id': `${siteUrl()}/#business`,
    name: g.siteName,
    description: settings.seo.defaultDescription,
    url: siteUrl(),
    telephone: g.phone || undefined,
    email: g.email || undefined,
    image: image ? absoluteUrl(image) : undefined,
    priceRange: settings.seo.priceRange || undefined,
    address: {
      '@type': 'PostalAddress',
      streetAddress: `${g.street}, ${g.suite}`,
      addressLocality: g.city,
      addressRegion: g.state,
      postalCode: g.zip,
      addressCountry: 'US',
    },
    geo:
      settings.seo.latitude && settings.seo.longitude
        ? { '@type': 'GeoCoordinates', latitude: Number(settings.seo.latitude), longitude: Number(settings.seo.longitude) }
        : undefined,
    areaServed: ['Atlanta', 'Southeast Atlanta', 'East Atlanta', 'Grant Park', 'Ormewood Park', 'Reynoldstown'],
    sameAs: [settings.social.instagramUrl, settings.social.facebookUrl, settings.social.tiktokUrl, settings.social.youtubeUrl].filter(Boolean),
  };
}

export function faqJsonLd(sections: SectionInstance[], settings: SiteSettings) {
  const questions = visibleSections(sections, settings)
    .filter((s) => s.type === 'faq')
    .flatMap((s) => (Array.isArray(s.data.items) ? (s.data.items as { question: string; answer: string }[]) : []))
    .filter((q) => q.question && q.answer);
  if (questions.length === 0) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: questions.map((q) => ({
      '@type': 'Question',
      name: q.question,
      acceptedAnswer: { '@type': 'Answer', text: q.answer.replace(/\*\*|\*|\[([^\]]+)\]\([^)]+\)/g, '$1') },
    })),
  };
}
