// Builds the site into a temporary folder and checks what the build writes: the offline cache list,
// the hints in index.html, the error page and the indexable pages' titles and structured data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { rmSync } from 'node:fs';
import { access, mkdtemp, readFile, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { runInNewContext } from 'node:vm';
import { TITLE_MAX } from '../scripts/pages.mjs';

const root = new URL('..', import.meta.url).pathname;
const dist = await mkdtemp(join(tmpdir(), 'pathfinder-build-'));
await promisify(execFile)(process.execPath, [join(root, 'scripts', 'build.mjs')], { env: { ...process.env, DIST: dist, SITE_URL: 'https://example.test/' } });
process.on('exit', () => rmSync(dist, { recursive: true, force: true }));

const read = (path) => readFile(join(dist, path), 'utf8');
const exists = (path) =>
  access(join(dist, path)).then(
    () => true,
    () => false,
  );
async function htmlFiles(dir = '') {
  const out = [];
  for (const entry of await readdir(join(dist, dir), { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await htmlFiles(path)));
    else if (entry.name.endsWith('.html')) out.push(path);
  }
  return out;
}
const ENTITY = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" };

test('every file the offline cache asks for is in the build', async () => {
  const sw = await read('sw.js');
  const version = sw.match(/const VERSION = '(\w+)';/)[1];
  assert.notEqual(version, 'dev');
  const precache = JSON.parse(sw.match(/const PRECACHE = (\[.*?\]);/s)[1]);
  assert.ok(precache.length > 10);
  for (const url of precache) assert.ok(await exists(url.endsWith('/') ? join(url, 'index.html') : url.split('?')[0]), url);
  // The shell in both languages: the root and the home in Spanish.
  for (const home of ['./', 'es/']) assert.ok(precache.includes(home), home);
  // Every module and stylesheet the page can load is cached, with this build's version.
  for (const f of ['app.js', 'chat.js', 'styles.css', 'lib/intent.js', 'vendor/fuse.js']) assert.ok(precache.includes(`${f}?v=${version}`), f);
});

test('index.html announces the module graph and the catalog the way the app asks for them', async () => {
  const html = await read('index.html');
  const v = html.match(/src="app\.js\?v=(\w+)"/)[1];
  const preloads = [...html.matchAll(/<link rel="modulepreload" href="([^"?]+)\?v=(\w+)">/g)].map((m) => (assert.equal(m[2], v), m[1]));
  for (const f of ['i18n.js', 'visuals.js', 'chat.js', 'lib/match.js', 'lib/chat.js']) assert.ok(preloads.includes(f), f);
  // Only what the first view needs: the on-device matcher loads later, by import().
  for (const f of ['lib/intent.js', 'app.js']) assert.ok(!preloads.includes(f), f);
  for (const f of preloads) assert.ok(await exists(f), f);
  assert.match(html, new RegExp(`<link rel="preload" href="catalog\\.json\\?v=${v}" as="fetch" crossorigin>`));
  // The preload is only used if the app's fetch() asks for the same URL with the default mode, credentials and cache.
  const app = await read('app.js');
  assert.ok(app.includes(`fetch(\`\${up}catalog.json?v=${v}\`)`));
  assert.match(await read('chat.js'), new RegExp(`import\\('\\./lib/intent\\.js\\?v=${v}'\\)`));
  assert.ok(!html.includes('pathfinder.legios.com.ar'), 'SITE_URL replaces the default address');
});

test('the home has an address in each language, and each names the other', async () => {
  // The root is the app in English and es/ the same app in Spanish. ?lang=es is neither canonical nor an alternate.
  for (const [file, lang, url] of [['index.html', 'en', 'https://example.test/'], ['es/index.html', 'es', 'https://example.test/es/']]) {
    const html = await read(file);
    assert.match(html, new RegExp(`<html lang="${lang}">`), file);
    assert.equal(html.match(/<link rel="canonical" href="([^"]+)">/)?.[1], url);
    assert.equal(html.match(/<meta property="og:url" content="([^"]+)">/)?.[1], url);
    assert.match(html, /hreflang="en" href="https:\/\/example\.test\/"/);
    assert.match(html, /hreflang="es" href="https:\/\/example\.test\/es\/"/);
    assert.match(html, /hreflang="x-default" href="https:\/\/example\.test\/"/);
    assert.doesNotMatch(html, /href="[^"]*\?lang=/, file);
    // Only the home's title is an h1 in the source; the other views' titles are h2.
    assert.equal(html.match(/<h1[\s>]/g).length, 1);
    const data = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);
    assert.deepEqual([data['@type'], data.url, data.inLanguage], ['WebSite', url, lang]);
    assert.equal(data.publisher['@id'], 'https://legios.com.ar/#organization');
    assert.ok(!html.includes('pathfinder.legios.com.ar'), 'SITE_URL replaces the default address');
  }
});

test('the home in Spanish loads the same build from the site root', async () => {
  const [root, es] = [await read('index.html'), await read('es/index.html')];
  const v = root.match(/src="app\.js\?v=(\w+)"/)[1];
  assert.match(es, new RegExp(`<script type="module" src="\\.\\./app\\.js\\?v=${v}"></script>`));
  assert.match(es, new RegExp(`<link rel="preload" href="\\.\\./catalog\\.json\\?v=${v}" as="fetch" crossorigin>`));
  // The same files as the root, one folder up, and every one of them is in the build.
  const loads = (html) => [...html.matchAll(/<(?:link|script)\b[^>]*\s(?:href|src)="(?!https?:)([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(loads(es), loads(root).map((url) => `../${url}`));
  assert.ok(loads(es).length > 15);
  for (const url of loads(es)) assert.ok(await exists(join('es', url.split('?')[0])), url);
  // The app reads its address to stay in Spanish there, and asks the root for what it loads later.
  const app = await read('app.js');
  for (const text of ['fetch(`${up}practice/${id}.json`)', '.register(`${up}sw.js`)']) assert.ok(app.includes(text), text);
  assert.ok((await read('chat.js')).includes('fetch(`${up}catalog.json`'));
  assert.match(await read('sitemap.xml'), /<loc>https:\/\/example\.test\/es\/<\/loc>/);
});

test('robots.txt and llms.txt are written for the site address', async () => {
  const robots = await read('robots.txt');
  assert.match(robots, /^Content-Signal: search=yes, ai-input=yes, ai-train=yes$/m);
  assert.match(robots, /^Sitemap: https:\/\/example\.test\/sitemap\.xml$/m);
  const llms = await read('llms.txt');
  // It opens with the home's own description.
  const description = (await read('index.html')).match(/<meta name="description" content="([^"]*)">/)[1].replace(/&(amp|lt|gt|quot|#39);/g, (m) => ENTITY[m]);
  assert.ok(llms.startsWith(`# pathfinder\n\n> ${description}\n`));
  assert.ok(llms.includes('](https://example.test/c/aws-saa/)'));
  assert.ok(!llms.includes('pathfinder.legios.com.ar'), 'SITE_URL replaces the default address');
});

test('every indexable page has a short title and structured data that parses', async () => {
  const files = (await htmlFiles()).filter((file) => file !== '404.html');
  assert.ok(files.length > 200);
  for (const file of files) {
    const html = await read(file);
    const title = html.match(/<title>(.*?)<\/title>/s)?.[1].replace(/&(amp|lt|gt|quot|#39);/g, (m) => ENTITY[m]);
    assert.ok(title && title.length <= TITLE_MAX, `${file}: "${title}" (${title?.length})`);
    const blocks = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)];
    assert.ok(blocks.length, `${file}: no structured data`);
    for (const [, json] of blocks) assert.equal(JSON.parse(json)['@context'], 'https://schema.org', file);
  }
  for (const page of ['c/vs/aws-saa-vs-microsoft-az-104/index.html', 'es/c/vs/aws-saa-vs-microsoft-az-104/index.html', 'p/index.html', 'p/cloud-aws/index.html', 'es/p/cloud-aws/index.html']) assert.ok(files.includes(page), page);
  const sitemap = await read('sitemap.xml');
  assert.ok(sitemap.includes('<loc>https://example.test/c/vs/aws-saa-vs-microsoft-az-104/</loc>'));
  assert.ok(sitemap.includes('<loc>https://example.test/es/p/cloud-aws/</loc>'));
});

test('the 404 page gives visitors working recovery links from a nested URL', async () => {
  const html = await read('404.html');
  assert.match(html, /<meta name="robots" content="noindex">/);
  assert.match(html, /<h1>Page not found<\/h1>/);
  assert.match(html, /<h1>Página no encontrada<\/h1>/);
  for (const path of ['/', '/es/', '/c/', '/es/c/', '/p/', '/es/p/']) {
    assert.ok(html.includes(`href="${path}"`), path);
    assert.ok(await exists(`${path.slice(1)}index.html`), path);
  }
  assert.match(html, /href="\/styles\.css\?v=\w+"/);
  assert.doesNotMatch(await read('sitemap.xml'), /404\.html/);
});

test('uncached study path links open the study path offline', async () => {
  const scope = 'https://example.test/sub/';
  let onFetch;
  runInNewContext(await read('sw.js'), {
    self: {
      location: new URL(scope),
      registration: { scope },
      addEventListener(name, handler) {
        if (name === 'fetch') onFetch = handler;
      },
    },
    URL,
    Response,
    caches: { open: async () => ({ match: async () => undefined }), match: async (url) => ({ saved: url }) },
    fetch: async () => { throw new Error('offline'); },
    setTimeout() {},
  });
  const ask = (path) => {
    let response;
    onFetch({
      request: { method: 'GET', mode: 'navigate', url: scope + path },
      waitUntil() {},
      respondWith(result) { response = result; },
    });
    return response;
  };
  // English pages open the app at the root; Spanish ones at es/, the home in Spanish.
  for (const [path, target] of [
    ['p/', '#paths'],
    ['es/p/', 'es/#paths'],
    ['p/cloud-aws/', '#path?id=cloud-aws'],
    ['es/p/cloud-aws/', 'es/#path?id=cloud-aws'],
    ['c/aws-saa/', '#cert?id=aws-saa'],
    ['es/c/vs/aws-saa-vs-microsoft-az-104/', 'es/#compare?ids=aws-saa,microsoft-az-104'],
    ['es', 'es/'],
  ]) {
    const result = await ask(path);
    assert.equal(result.status, 302, path);
    assert.equal(result.headers.get('location'), scope + target, path);
  }
  // The two homes themselves come from the saved copy, never from a redirect to themselves.
  for (const path of ['', 'es/']) assert.deepEqual(await ask(path), { saved: scope + path }, path);
});
