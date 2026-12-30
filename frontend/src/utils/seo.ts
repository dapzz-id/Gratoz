const DEFAULT_SITE_URL = 'https://gratoz.com';
const DEFAULT_OG_IMAGE = '/images/gratoz-icon.png';

export interface SeoMetaOptions {
  title: string;
  description: string;
  canonicalPath?: string;
  robots?: string;
  imageUrl?: string | null;
  ogType?: 'website' | 'article' | 'product';
  jsonLd?: Record<string, unknown> | null;
}

export function getSiteUrl(): string {
  const configured = (import.meta.env.VITE_SITE_URL as string | undefined)?.trim();
  if (configured) {
    return configured.replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined' && /^https?:\/\//i.test(window.location.origin)) {
    const host = window.location.hostname.toLowerCase();
    if (host === 'gratoz.com' || host === 'www.gratoz.com' || host.endsWith('.gratoz.com')) {
      return `https://${host === 'www.gratoz.com' ? 'gratoz.com' : host}`;
    }
  }
  return DEFAULT_SITE_URL;
}

export function resolveAbsoluteSeoUrl(pathOrUrl: string | null | undefined): string {
  const siteUrl = getSiteUrl();
  const raw = (pathOrUrl || '').trim();
  if (!raw) {
    return `${siteUrl}${DEFAULT_OG_IMAGE}`;
  }
  if (/^https?:\/\//i.test(raw)) {
    return raw;
  }
  if (raw.startsWith('/')) {
    return `${siteUrl}${raw}`;
  }
  return `${siteUrl}/${raw}`;
}

function upsertMeta(attrName: 'name' | 'property', attrValue: string, content: string): void {
  if (typeof document === 'undefined') return;
  let tag = document.head.querySelector<HTMLMetaElement>(`meta[${attrName}="${attrValue}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attrName, attrValue);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

function upsertCanonical(href: string): void {
  if (typeof document === 'undefined') return;
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

function upsertJsonLd(data: Record<string, unknown> | null | undefined): void {
  if (typeof document === 'undefined') return;
  const existing = document.getElementById('gratoz-page-jsonld');
  if (!data) {
    existing?.remove();
    return;
  }
  const script = existing || document.createElement('script');
  script.id = 'gratoz-page-jsonld';
  script.setAttribute('type', 'application/ld+json');
  script.textContent = JSON.stringify(data);
  if (!existing) {
    document.head.appendChild(script);
  }
}

export function applySeoMeta(options: SeoMetaOptions): void {
  if (typeof document === 'undefined') return;

  const siteUrl = getSiteUrl();
  const canonicalPath = options.canonicalPath ?? (typeof window !== 'undefined' ? window.location.pathname : '/');
  const normalizedPath = canonicalPath.startsWith('/') ? canonicalPath : `/${canonicalPath}`;
  const canonicalUrl = `${siteUrl}${normalizedPath === '/' ? '/' : normalizedPath.replace(/\/+$/, '')}`;
  const absoluteImage = resolveAbsoluteSeoUrl(options.imageUrl || DEFAULT_OG_IMAGE);
  const robots = options.robots || 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';
  const cleanDescription = options.description.replace(/\s+/g, ' ').trim().slice(0, 160);

  document.title = options.title;
  upsertCanonical(canonicalUrl);

  upsertMeta('name', 'description', cleanDescription);
  upsertMeta('name', 'robots', robots);
  upsertMeta('property', 'og:type', options.ogType || 'website');
  upsertMeta('property', 'og:site_name', 'GRATOZ');
  upsertMeta('property', 'og:locale', 'id_ID');
  upsertMeta('property', 'og:title', options.title);
  upsertMeta('property', 'og:description', cleanDescription);
  upsertMeta('property', 'og:url', canonicalUrl);
  upsertMeta('property', 'og:image', absoluteImage);
  upsertMeta('name', 'twitter:card', 'summary_large_image');
  upsertMeta('name', 'twitter:title', options.title);
  upsertMeta('name', 'twitter:description', cleanDescription);
  upsertMeta('name', 'twitter:image', absoluteImage);

  upsertJsonLd(options.jsonLd);
}
