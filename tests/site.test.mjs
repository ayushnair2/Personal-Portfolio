/* Rules for the built pages. Run `npm run build` first; `npm test` does. */
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const files = readdirSync(dist, { recursive: true }).filter((f) => statSync(join(dist, f)).isFile());
const pages = files.filter((f) => f.endsWith('.html')).map((f) => [f, readFileSync(join(dist, f), 'utf8')]);
const words = (html) => html.replace(/<(script|style)\b[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ');

test('the pages are all there', () => { assert.deepEqual(pages.map(([f]) => f).sort(), ['404.html', 'credits/index.html', 'farm/index.html', 'index.html', 'projects/gridiron-warehouse/index.html', 'projects/teachly/index.html', 'projects/trade-superstars/index.html', 'quick/index.html']); });

test('every page has a title, a description, a language and one main heading', () => {
  for (const [f, html] of pages) { assert.match(html, /<html[^>]* lang="en/, f); assert.match(html, /<title>[^<]+<\/title>/, f); assert.match(html, /<meta name="description" content="[^"]+/, f); assert.equal(html.match(/<h1\b/g)?.length, 1, f); }
});

test('no email address, phone number or em dash on any page', () => {
  for (const [f, html] of pages) { assert.doesNotMatch(html, /mailto:|tel:|[\w.]+@[\w-]+\.\w{2,}/, f); assert.doesNotMatch(words(html), /\(?\d{3}\)?[ .-]\d{3}[ .-]\d{4}/, f); assert.doesNotMatch(words(html), /\u2014|&mdash;/, f); }
});

test('the art credit is on the credits page only', () => { for (const [f, html] of pages) assert.equal(/ConcernedApe/.test(html), f === 'credits/index.html', f); });

test('every address inside the site leads somewhere', () => {
  for (const [f, html] of pages) for (const [, url] of html.matchAll(/(?:href|src|poster)="(\/[^"#?]*)/g)) assert.ok(existsSync(join(dist, url, url.endsWith('/') ? 'index.html' : '')) || existsSync(join(dist, url, 'index.html')), `${f}: ${url}`);
  const parts = files.filter((f) => /\.(css|js)$/.test(f)).map((f) => [f, readFileSync(join(dist, f), 'utf8')]);
  for (const [f, text] of parts) for (const [, url] of text.matchAll(/url\(["']?(\/[^"')]+)/g)) assert.ok(existsSync(join(dist, url)), `${f}: ${url}`);
});

test('nothing loads from another site by itself', () => {
  for (const [f, html] of pages) { assert.doesNotMatch(html, /<(?:script|img|iframe|source|video|audio)\b[^>]*\ssrc(?:set)?="https?:/, f); for (const [tag] of html.matchAll(/<link\b[^>]*>/g)) if (!/rel="canonical"/.test(tag)) assert.doesNotMatch(tag, /href="https?:/, `${f}: ${tag}`); }
});

test('links to other sites are https, and pictures have alternative text', () => {
  for (const [f, html] of pages) { assert.doesNotMatch(html, /href="http:/, f); for (const [tag] of html.matchAll(/<img\b[^>]*>/g)) assert.match(tag, /\salt(=|\s|>)/, `${f}: ${tag}`); }
});

test('no raw game files, keys or source maps are shipped', () => { for (const f of files) assert.doesNotMatch(f, /\.(xnb|tbin|tmx|tsx|map|env)$|art-source/, f); });

test('the villager maker stays on this computer', () => { for (const f of files) { assert.doesNotMatch(f, /villager/, f); if (/\.(html|js|css|json)$/.test(f)) assert.doesNotMatch(readFileSync(join(dist, f), 'utf8'), /villager\/save|Villager maker/, f); } });
