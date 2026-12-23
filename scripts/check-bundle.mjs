import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';

const DIST_DIR = path.resolve('client/dist');
const ASSETS_DIR = path.join(DIST_DIR, 'assets');
const IMAGES_DIR = path.join(DIST_DIR, 'images');

const MAX_INITIAL_JS_GZIP_BYTES = 150 * 1024;
const MAX_IMAGE_BYTES = 250 * 1024;

function formatKb(bytes) {
  return `${(bytes / 1024).toFixed(2)} KB`;
}

let failed = false;

if (!fs.existsSync(ASSETS_DIR)) {
  console.error('FAIL: Missing client/dist/assets — run "npm run build" first.');
  process.exit(1);
}

const assetFiles = fs.readdirSync(ASSETS_DIR);
const mainJs = assetFiles.find((f) => /^index-.*\.js$/.test(f));
const samLocJs = assetFiles.find((f) => /^sam-loc-.*\.js$/.test(f));
const splendorJs = assetFiles.find((f) => /^splendor-.*\.js$/.test(f));
const bangJs = assetFiles.find((f) => /^bang-.*\.js$/.test(f));

console.log('=== Bundle & Asset Optimization Gate ===');

if (!mainJs) {
  console.error('FAIL: Could not find initial bundle (index-*.js).');
  failed = true;
} else {
  const raw = fs.readFileSync(path.join(ASSETS_DIR, mainJs));
  const gzipSize = gzipSync(raw).length;
  const ok = gzipSize <= MAX_INITIAL_JS_GZIP_BYTES;
  console.log(
    `${ok ? 'PASS' : 'FAIL'} Initial JS (${mainJs}): ${formatKb(gzipSize)} gzip (budget <= ${formatKb(MAX_INITIAL_JS_GZIP_BYTES)})`,
  );
  if (!ok) failed = true;
}

for (const [label, file] of [
  ['sam-loc', samLocJs],
  ['splendor', splendorJs],
  ['bang', bangJs],
]) {
  if (!file) {
    console.error(`FAIL: Game chunk "${label}-*.js" missing — lazy loading may be broken.`);
    failed = true;
  } else {
    const raw = fs.readFileSync(path.join(ASSETS_DIR, file));
    const gzipSize = gzipSync(raw).length;
    console.log(`PASS Lazy Game Chunk (${file}): ${formatKb(gzipSize)} gzip`);
  }
}

function collectFiles(dir, base = dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(full, base));
    } else {
      results.push({ rel: path.relative(base, full).replace(/\\/g, '/'), full });
    }
  }
  return results;
}

if (fs.existsSync(IMAGES_DIR)) {
  const images = collectFiles(IMAGES_DIR);
  let totalImageBytes = 0;
  for (const { rel, full } of images) {
    const size = fs.statSync(full).size;
    totalImageBytes += size;
    const ok = size <= MAX_IMAGE_BYTES;
    console.log(
      `${ok ? 'PASS' : 'FAIL'} Image (${rel}): ${formatKb(size)} (budget <= ${formatKb(MAX_IMAGE_BYTES)})`,
    );
    if (!ok) failed = true;
  }
  console.log(`Total images (${images.length} files): ${formatKb(totalImageBytes)}`);
}

if (failed) {
  process.exit(1);
}

console.log('All optimization gates passed.');
