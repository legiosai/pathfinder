import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { homeAt, up } from '../site/i18n.js';

// A key written twice in an object literal silently keeps the last value, so the first meaning is
// lost (the result filter once read "Not this time…" instead of "Only mistakes"). Read the source.
const source = readFileSync(new URL('../site/i18n.js', import.meta.url), 'utf8');

/** Top-level keys of `const <name> = { … };`, one per line at two spaces of indent. */
function keysOf(name) {
  const start = source.indexOf(`const ${name} = {\n`);
  assert.ok(start >= 0, `const ${name} not found`);
  const end = source.indexOf('\n};', start);
  const body = source.slice(start, end).split('\n').slice(1);
  return body.map((line) => line.match(/^ {2}(?:'([^']+)'|([A-Za-z_$][\w$]*))\s*:/)).filter(Boolean).map((m) => m[1] || m[2]);
}

const dupes = (keys) => keys.filter((k, i) => keys.indexOf(k) !== i);

for (const name of ['en', 'es', 'ES_LABELS']) {
  test(`no key is defined twice in ${name}`, () => {
    const keys = keysOf(name);
    assert.ok(keys.length > 5, `read ${keys.length} keys from ${name}`);
    assert.deepEqual(dupes(keys), []);
  });
}

test('es/ is the home in Spanish, however a host spells it, and anything else follows the reader', () => {
  // The address after the site root's. The Spanish home sits one folder below what it loads.
  for (const rest of ['es/', 'es', 'es/index.html']) assert.deepEqual(homeAt(rest), { lang: 'es', up: '../' }, rest);
  for (const rest of ['', 'index.html', 'es/c/', 'es/c/aws-saa/', 'esp/', 'c/es/', 'es/index.htm']) assert.deepEqual(homeAt(rest), { lang: null, up: '' }, rest);
  // With no address to read (the build, these tests) the module is at the root.
  assert.equal(up, '');
});
