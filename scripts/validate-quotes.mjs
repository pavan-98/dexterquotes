#!/usr/bin/env node
// Checks data/quotes.json so a pull request can't break the site.
// Run: node scripts/validate-quotes.mjs
import { readFile } from 'node:fs/promises';

const file = new URL('../data/quotes.json', import.meta.url);
const errors = [];
let quotes;

try {
  quotes = JSON.parse(await readFile(file, 'utf8'));
} catch (err) {
  console.error(`✖ data/quotes.json is not valid JSON: ${err.message}`);
  process.exit(1);
}

if (!Array.isArray(quotes) || quotes.length === 0) errors.push('Expected a non-empty array.');

const ids = new Set();
const texts = new Map();
const normalize = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

for (const [i, q] of (quotes ?? []).entries()) {
  const where = `Entry ${i} (id ${q?.id ?? '?'})`;
  const keys = Object.keys(q ?? {});
  for (const k of ['id', 'text', 'author']) if (!keys.includes(k)) errors.push(`${where}: missing "${k}".`);
  for (const k of keys) if (!['id', 'text', 'author', 'source'].includes(k)) errors.push(`${where}: unknown field "${k}".`);
  if (!Number.isInteger(q.id) || q.id < 1) errors.push(`${where}: "id" must be a positive whole number.`);
  else if (ids.has(q.id)) errors.push(`${where}: id ${q.id} is used more than once. Use the next free number.`);
  ids.add(q.id);

  for (const field of ['text', 'author', 'source']) {
    const v = q[field];
    if (field === 'source' && v === undefined) continue;
    if (typeof v !== 'string' || !v.trim()) errors.push(`${where}: "${field}" must be a non-empty string.`);
    else if (v !== v.trim()) errors.push(`${where}: "${field}" has leading or trailing spaces.`);
    else if (/\s{2,}/.test(v)) errors.push(`${where}: "${field}" has double spaces.`);
  }

  if (typeof q.text === 'string') {
    const key = normalize(q.text);
    if (texts.has(key)) errors.push(`${where}: duplicate of id ${texts.get(key)}.`);
    texts.set(key, q.id);
    if (q.text.length > 600) errors.push(`${where}: over 600 characters. Keep quotes short enough to share.`);
  }
}

if (errors.length) {
  console.error(`✖ ${errors.length} problem(s) in data/quotes.json:\n  - ${errors.join('\n  - ')}`);
  process.exit(1);
}
console.log(`✔ ${quotes.length} quotes look good. Next free id: ${Math.max(...ids) + 1}`);
