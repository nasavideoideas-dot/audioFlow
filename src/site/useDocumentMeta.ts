import { useEffect } from 'react';
import { SITE_NAME, absoluteUrl } from '../config/siteConfig';
import { useLocation } from './router';

const BASE_TITLE = 'AUDIOFLOW';

/** Reads a tag's content, creating it in <head> if the static HTML lacks one. */
function ensureMeta(selector: string, create: () => HTMLMetaElement): HTMLMetaElement {
  const existing = document.head.querySelector<HTMLMetaElement>(selector);
  if (existing) return existing;
  const tag = create();
  document.head.appendChild(tag);
  return tag;
}

function metaByName(name: string) {
  return ensureMeta(`meta[name="${name}"]`, () => {
    const tag = document.createElement('meta');
    tag.setAttribute('name', name);
    return tag;
  });
}

function metaByProperty(property: string) {
  return ensureMeta(`meta[property="${property}"]`, () => {
    const tag = document.createElement('meta');
    tag.setAttribute('property', property);
    return tag;
  });
}

function canonicalLink(): HTMLLinkElement {
  const existing = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (existing) return existing;
  const link = document.createElement('link');
  link.setAttribute('rel', 'canonical');
  document.head.appendChild(link);
  return link;
}

/**
 * Sets the title, description, canonical URL and social tags for a route.
 *
 * This app is client-rendered, so crawlers only see these values after running JS.
 * Google generally does; many other crawlers and link-preview scrapers do not, and
 * will fall back to the static tags in index.html. Per-route metadata is still worth
 * setting — it is what browser tabs, bookmarks and history show, and the canonical
 * URL is what stops /about and /about/ being indexed as two pages.
 *
 * Every value is restored on unmount, so navigating back to the landing page leaves
 * the document exactly as index.html had it.
 *
 * `noindex` is for the 404 page. A static host serves the SPA shell with HTTP 200 for
 * any unknown path, so an unmatched URL looks like a real page to a crawler — a "soft
 * 404". The robots tag is what actually keeps those out of the index.
 */
export function useDocumentMeta(
  title: string,
  description: string,
  options?: { noindex?: boolean }
) {
  const { pathname } = useLocation();
  const noindex = options?.noindex ?? false;

  useEffect(() => {
    const url = absoluteUrl(pathname);
    const fullTitle = `${title} — ${BASE_TITLE}`;
    const socialTitle = `${title} — ${SITE_NAME}`;

    const targets: { el: HTMLElement; attr: string; value: string }[] = [
      { el: metaByName('description'), attr: 'content', value: description },
      { el: canonicalLink(), attr: 'href', value: url },
      { el: metaByProperty('og:url'), attr: 'content', value: url },
      { el: metaByProperty('og:title'), attr: 'content', value: socialTitle },
      { el: metaByProperty('og:description'), attr: 'content', value: description },
      { el: metaByName('twitter:title'), attr: 'content', value: socialTitle },
      { el: metaByName('twitter:description'), attr: 'content', value: description },
    ];

    if (noindex) {
      targets.push({
        el: metaByName('robots'),
        attr: 'content',
        value: 'noindex, follow',
      });
    }

    const previousTitle = document.title;
    const previous = targets.map(({ el, attr }) => el.getAttribute(attr));

    document.title = fullTitle;
    targets.forEach(({ el, attr, value }) => el.setAttribute(attr, value));

    return () => {
      document.title = previousTitle;
      targets.forEach(({ el, attr }, i) => {
        const prior = previous[i];
        if (prior !== null) el.setAttribute(attr, prior);
      });
    };
  }, [title, description, pathname, noindex]);
}
