// Whether an offer has ended is decided twice: by the site (site/lib/access.js) and by the Worker
// (src/catalog.ts), which is deployed without the site's files. This holds both to one rule, on the
// real catalog.

import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { bundle, loadCatalog } from '../../scripts/catalog.mjs';
import { accessRowsFor } from '../../site/lib/access.js';
import { compactCatalog, parseCatalog } from '../src/catalog';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const KINDS = ['free_routes', 'discounts'];
const nextDay = (day) => new Date(Date.parse(day) + 86_400_000).toISOString().slice(0, 10);

/** The catalog without the offers the site marks as expired on `today`. */
function withoutExpired(catalog, today) {
  const copy = structuredClone(catalog);
  for (const { access } of copy.certifications) {
    const expired = accessRowsFor(access, today).filter((row) => row.expired).map((row) => row.offer);
    for (const kind of KINDS) if (access?.[kind]) access[kind] = access[kind].filter((offer) => !expired.includes(offer));
  }
  return copy;
}

describe('the site and the advisor', () => {
  it('agree on which offers have ended, on the last day of each and the day after', async () => {
    const catalog = bundle(await loadCatalog(root), '2026-12-24');
    const offers = catalog.certifications.flatMap((c) => KINDS.flatMap((kind) => c.access?.[kind] ?? []));
    const lastDays = [...new Set(offers.map((offer) => offer.until).filter(Boolean))];
    for (const today of ['2026-12-24', ...lastDays, ...lastDays.map(nextDay)]) {
      const ended = (text) => [...text.matchAll(/\(until (\d{4}-\d{2}-\d{2})\)/g)].filter(([, until]) => until < today).length;
      const text = compactCatalog(parseCatalog(catalog), today);
      expect(ended(text), `ended offers in the prompt on ${today}`).toBe(0);
      expect(text === compactCatalog(parseCatalog(withoutExpired(catalog, today)), today), `same offers as the site on ${today}`).toBe(true);
    }
  });
});
