// Claude Haiku 5.5 charges five times as much for a request whose prompt passes 100,000 tokens, cached or
// not, and the catalog is nearly all of the prompt. This holds the real catalog under that line, with
// room for a conversation.

import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { bundle, loadCatalog } from '../../scripts/catalog.mjs';
import { compileCatalog } from '../src/catalog';
import { TOOLS } from '../src/tools';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
/** Measured in production on 2026-12-23: 202,048 characters of prompt and tools were 70,900 tokens. */
const CHARS_PER_TOKEN = 2.85;
const LIMIT = 90_000;

it('keeps the real catalog in the lower price of Claude Haiku', async () => {
  const today = new Date().toISOString().slice(0, 10);
  const { system, count } = compileCatalog(bundle(await loadCatalog(root), today));
  const tokens = Math.round((system(today).length + JSON.stringify(TOOLS).length) / CHARS_PER_TOKEN);
  expect(tokens, `about ${tokens} tokens with ${count} certifications: shorten the text of each (CAPS and certBlock in src/catalog.ts)`).toBeLessThan(LIMIT);
});
