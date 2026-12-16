import type { APIRoute } from 'astro';
import { getCollection, type CollectionKey } from 'astro:content';
import { formatDateRange, formatTimeRange, isPast, sortByStart, todayInTenerife } from '../data/events';

// /llms.txt (https://llmstxt.org): a plain-Markdown map of the site for AI assistants.
// Built from the content collections, so new listings and events appear on the next build.

type ListingCollection = Exclude<CollectionKey, 'events' | 'siteConfig'>;

const SITE = 'https://losgigantesguide.com';

// Frontmatter descriptions are sometimes folded YAML (`>-`): collapse to one line.
const oneLine = (s: string) => s.replace(/\s+/g, ' ').trim();

const link = (title: string, path: string, note?: string) =>
  `- [${title}](${SITE}${path})${note ? `: ${oneLine(note)}` : ''}`;

const sections: { collection: ListingCollection; heading: string; path: string; intro: string }[] = [
  { collection: 'activities', heading: 'Things to do', path: '/activities/', intro: 'Boat trips, walks, water sports, fitness and classes.' },
  { collection: 'food', heading: 'Food and drink', path: '/food/', intro: 'Restaurants, cafés and bars.' },
  { collection: 'accommodation', heading: 'Where to stay', path: '/accommodation/', intro: 'Apartments and places to stay.' },
  { collection: 'services', heading: 'Local services', path: '/services/', intro: 'Tradespeople, photographers and other professionals.' },
];

async function listingSection({ collection, heading, path, intro }: (typeof sections)[number]) {
  const entries = await getCollection(collection);
  if (entries.length === 0) return [];
  const lines = entries
    .sort((a, b) => Number(b.data.featured) - Number(a.data.featured) || a.data.title.localeCompare(b.data.title))
    .map((e) => {
      const { title, description, status, seasonNote } = e.data;
      const flag = status === 'closed' ? ' (now closed)' : status === 'seasonal' ? ` (seasonal${seasonNote ? `: ${oneLine(seasonNote)}` : ''})` : '';
      return link(title, `${path}${e.id}/`, `${description}${flag}`);
    });
  return [`## ${heading}`, '', `${intro} Index: ${SITE}${path}`, '', ...lines, ''];
}

async function eventsSection() {
  const upcoming = (await getCollection('events', (e) => !e.data.draft && !isPast(e))).sort(sortByStart);
  const lines = upcoming.map((e) => {
    const { title, description, status, venue, price } = e.data;
    const when = [formatDateRange(e), formatTimeRange(e)].filter(Boolean).join(', ');
    const details = [when, venue, price, status !== 'scheduled' ? status.toUpperCase() : undefined].filter(Boolean).join(' · ');
    return link(title, `/events/${e.id}/`, `${details}. ${description}`);
  });
  return [
    '## Events',
    '',
    `Upcoming events in Los Gigantes, Puerto de Santiago, Alcalá and the rest of the Santiago del Teide area, as of ${todayInTenerife()}. Times are local Canary Islands time. The current list is always at ${SITE}/events/`,
    '',
    ...(lines.length ? lines : ['- No upcoming events listed right now.']),
    '',
  ];
}

export const GET: APIRoute = async () => {
  const [config] = await getCollection('siteConfig');

  const body = [
    '# Los Gigantes Guide',
    '',
    '> An independent local guide to Los Gigantes, a cliffside town on the west coast of Tenerife, Canary Islands (municipality of Santiago del Teide). Honest, specific recommendations for things to do, food and drink, local services, places to stay and upcoming events.',
    '',
    'Listings say what something costs, when it runs and what to skip, and are marked when a business is seasonal or has closed. Prices are in euros. The guide is written in English for visitors and residents.',
    '',
    '## Start here',
    '',
    link('Home', '/', 'Overview of the town and every section of the guide.'),
    link('Just on a day trip?', '/day-trip/', 'How to spend one day: the cliffs viewpoint, a boat trip, lunch near the marina, the coastal path, and what to skip.'),
    link('Staying longer?', '/staying-longer/', 'For visitors staying a week or more: routines, trips beyond the town, regular spots and practical tips.'),
    '',
    ...(await Promise.all(sections.map(listingSection))).flat(),
    ...(await eventsSection()),
    '## Optional',
    '',
    link('Photo credits', '/credits/', 'Attribution for the photos used on the site.'),
    `- [Sitemap](${SITE}/sitemap-index.xml): every indexable page.`,
    `- Contact: ${config.data.email}${config.data.instagramUrl ? ` · Instagram: ${config.data.instagramUrl}` : ''}`,
    '',
  ].join('\n');

  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
