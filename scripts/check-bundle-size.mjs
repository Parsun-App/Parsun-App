import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const dir = process.env['DIST_DIR'] ?? 'dist/cashly-app/browser';
const limits = {
  initialKb: Number(process.env['MAX_INITIAL_KB'] ?? 400),
  totalKb: Number(process.env['MAX_TOTAL_KB'] ?? 1400),
  largestKb: Number(process.env['MAX_CHUNK_KB'] ?? 220),
};

if (!existsSync(dir)) {
  console.error(`Bundle directory not found: ${dir}`);
  process.exit(1);
}

const files = readdirSync(dir).filter((file) => file.endsWith('.js'));
const gzipSize = new Map(
  files.map((file) => [file, gzipSync(readFileSync(join(dir, file))).length]),
);
const main = files.find((file) => /^main.*\.js$/.test(file));

if (!main) {
  console.error('main bundle not found');
  process.exit(1);
}

const initial = new Set();
const pending = [main];
while (pending.length > 0) {
  const file = pending.pop();
  if (!file || initial.has(file) || !gzipSize.has(file)) continue;
  initial.add(file);
  const source = readFileSync(join(dir, file), 'utf8');
  const pattern = /(?:from|import)\s*"\.\/(chunk-[A-Z0-9]+\.js)"/g;
  let match;
  while ((match = pattern.exec(source)) !== null) pending.push(match[1]);
}

const initialKb = [...initial].reduce((sum, file) => sum + gzipSize.get(file), 0) / 1024;
const totalKb = [...gzipSize.values()].reduce((sum, size) => sum + size, 0) / 1024;
const largest = [...gzipSize.entries()].sort((a, b) => b[1] - a[1])[0];
const largestKb = largest[1] / 1024;

console.log(`initial=${initialKb.toFixed(1)}KB (max ${limits.initialKb}KB)`);
console.log(`total=${totalKb.toFixed(1)}KB (max ${limits.totalKb}KB)`);
console.log(`largest=${largest[0]} ${largestKb.toFixed(1)}KB (max ${limits.largestKb}KB)`);

const failures = [];
if (initialKb > limits.initialKb) failures.push('initial');
if (totalKb > limits.totalKb) failures.push('total');
if (largestKb > limits.largestKb) failures.push('largest');

if (failures.length > 0) {
  console.error(`Budget exceeded: ${failures.join(', ')}`);
  process.exit(1);
}
