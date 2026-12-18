/**
 * Schema.org builders. Only facts present in the source are emitted:
 * no ratings, reviews, prices-as-offers or invented opening hours.
 */
import { LOCATIONS, PHONES, SITE } from '@/data/site';

export type JsonLd = Record<string, unknown>;

const orgId = (site: URL) => new URL('/#organization', site).href;

export function organizationSchema(site: URL): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'MedicalClinic',
    '@id': orgId(site),
    name: SITE.legalName,
    alternateName: ['ХІЛІНГ', 'Healing'],
    url: new URL('/', site).href,
    logo: new URL('/icon-512.png', site).href,
    image: new URL('/og-default.jpg', site).href,
    description: SITE.shortDescription,
    telephone: PHONES.main.href.replace('tel:', ''),
    email: SITE.emails.main,
    sameAs: SITE.social.map((s) => s.href),
    medicalSpecialty: [
      'Neurologic', 'Orthopedic', 'Cardiovascular', 'Radiology', 'Gastroenterologic',
      'Dermatology', 'Pulmonary', 'Otolaryngologic', 'Infectious', 'Psychiatric', 'Pediatric',
    ],
    location: LOCATIONS.map((l) => ({
      '@type': 'Place',
      name: `${SITE.legalName} — ${l.name}`,
      address: {
        '@type': 'PostalAddress',
        streetAddress: l.street,
        addressLocality: l.city,
        addressCountry: 'UA',
      },
    })),
    address: {
      '@type': 'PostalAddress',
      streetAddress: LOCATIONS[0].street,
      addressLocality: LOCATIONS[0].city,
      addressCountry: 'UA',
    },
    contactPoint: [
      { '@type': 'ContactPoint', telephone: PHONES.main.href.replace('tel:', ''), contactType: 'customer service', availableLanguage: ['uk'] },
      { '@type': 'ContactPoint', telephone: PHONES.second.href.replace('tel:', ''), contactType: 'customer service', availableLanguage: ['uk'] },
    ],
  };
}

export function breadcrumbSchema(site: URL, items: { name: string; href: string }[]): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      item: new URL(item.href, site).href,
    })),
  };
}

export function serviceSchema(site: URL, s: { title: string; summary: string; url: string; image?: string }): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'MedicalProcedure',
    name: s.title,
    description: s.summary,
    url: new URL(s.url, site).href,
    ...(s.image ? { image: new URL(s.image, site).href } : {}),
    provider: { '@id': orgId(site) },
  };
}

export function physicianSchema(site: URL, d: { name: string; specialty: string; url: string; image?: string; description?: string }): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'Physician',
    name: d.name,
    url: new URL(d.url, site).href,
    ...(d.image ? { image: new URL(d.image, site).href } : {}),
    ...(d.description ? { description: d.description } : {}),
    jobTitle: d.specialty,
    worksFor: { '@id': orgId(site) },
    memberOf: { '@id': orgId(site) },
  };
}

export function articleSchema(site: URL, a: { title: string; description: string; url: string; published: string; image?: string }): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: a.title,
    description: a.description,
    url: new URL(a.url, site).href,
    datePublished: a.published,
    inLanguage: 'uk',
    ...(a.image ? { image: [new URL(a.image, site).href] } : {}),
    author: { '@id': orgId(site) },
    publisher: { '@id': orgId(site) },
    mainEntityOfPage: new URL(a.url, site).href,
  };
}

export function faqSchema(items: { q: string; a: string }[]): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((i) => ({
      '@type': 'Question',
      name: i.q,
      acceptedAnswer: { '@type': 'Answer', text: i.a },
    })),
  };
}
