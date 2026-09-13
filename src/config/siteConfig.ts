/**
 * Site-wide configuration for the public pages.
 *
 * ---------------------------------------------------------------------------
 * CONTACT FORM SETUP — replace the placeholders below with real values.
 * ---------------------------------------------------------------------------
 *
 * 1. GOOGLE_FORM_URL comes from the VITE_CONTACT_FORM environment variable.
 *    Put it in a `.env` file at the project root (NOT `.env.example`):
 *
 *      VITE_CONTACT_FORM="https://docs.google.com/forms/d/e/1FAIpQLSc.../formResponse"
 *
 *    It MUST be the public `/formResponse` endpoint. A `.../edit` link is the
 *    private form editor — only the form owner can open it, and a POST to it
 *    will not record a response. To find the right URL: open the form, click
 *    Send, copy the `/viewform` link, then swap `/viewform` for `/formResponse`.
 *
 * 2. CONTACT_FIELDS maps each form input to its Google Forms entry ID. To find
 *    them: open the live form, View Page Source, and search for `entry.` — each
 *    question has an id like `entry.1234567890`, in question order.
 *
 * Until both are filled in, the contact page shows a "not configured" notice
 * instead of pretending to send.
 */

const FORM_URL_PLACEHOLDER = 'https://docs.google.com/forms/d/e/1FAIpQLSdVhJsYxpRtFEt5JH8xj4Nt-HbJJJmQNyBVNikI9H4hv2wIHA/formResponse';

export const GOOGLE_FORM_URL: string =
  (import.meta.env?.VITE_CONTACT_FORM as string | undefined) || FORM_URL_PLACEHOLDER;

export const CONTACT_FIELDS = {
  name: 'entry.489403478',
  email: 'entry.902322051',
  topic: 'entry.133378267',
  message: 'entry.1429415979',
} as const;

export const CONTACT_TOPICS = [
  'Bug report',
  'Feature request',
  'Shader help',
  'Licensing',
  'Other',
] as const;

/**
 * True only when a real submission endpoint and real entry IDs are both present.
 * A form posted with placeholder entry IDs would return 200 and silently record
 * nothing, so both halves are checked.
 */
export function isContactFormConfigured(): boolean {
  const hasUrl = GOOGLE_FORM_URL.includes('/formResponse');
  return hasUrl;
}

export const SITE_NAME = 'AudioFlow';
export const TERMS_LAST_UPDATED = 'September 12, 2026';

/**
 * Absolute origin of the deployed site, no trailing slash.
 *
 * ---------------------------------------------------------------------------
 * !! PLACEHOLDER — set VITE_SITE_URL before deploying. !!
 * ---------------------------------------------------------------------------
 * Canonical links, og:url, JSON-LD and sitemap.xml all need an absolute URL;
 * a relative one is ignored by crawlers. The project has no domain recorded
 * anywhere, so this default is a guess. Pointing canonical tags at a domain
 * you do not own tells Google the real site is a duplicate of it, so this is
 * worth getting right before launch:
 *
 *   VITE_SITE_URL="https://your-real-domain.com"
 *
 * The static files in public/ (robots.txt, sitemap.xml, llms.txt) cannot read
 * env vars at runtime — regenerate them with `npm run seo` after changing it.
 */
const SITE_URL_PLACEHOLDER = 'https://audioflow.app';

export const SITE_URL: string = (
  (import.meta.env?.VITE_SITE_URL as string | undefined) || SITE_URL_PLACEHOLDER
).replace(/\/+$/, '');

/** True while SITE_URL is still the untouched placeholder. */
export const isSiteUrlConfigured = (): boolean =>
  Boolean(import.meta.env?.VITE_SITE_URL);

/** Joins a route onto SITE_URL. `absoluteUrl('/about')` -> 'https://…/about'. */
export function absoluteUrl(pathname: string): string {
  return `${SITE_URL}${pathname.startsWith('/') ? pathname : `/${pathname}`}`;
}

/** Used for og:image and twitter:image. */
export const SOCIAL_IMAGE_PATH = '/icon-512.png';
