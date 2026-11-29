/**
 * The doc pages are committed, not rendered: the Pages workflow uploads the
 * repository tree instead of running Jekyll. Each page records the SHA-256 of
 * the markdown it was generated from, so this fails when the source moves ahead
 * of the page, which would otherwise leave a stale public URL.
 *
 * Usage: node scripts/check-doc-pages.mjs
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const pairs = [['REVIEW.md', 'REVIEW.html']];

const sha256 = (path) =>
  createHash('sha256')
    .update(readFileSync(path, 'utf8').replace(/\r\n/g, '\n'))
    .digest('hex');

let stale = 0;

for (const [source, page] of pairs) {
  const recorded = readFileSync(page, 'utf8').match(/source-sha256:\s*([0-9a-f]{64})/);
  const actual = sha256(source);

  if (!recorded) {
    console.error(`${page}: no source-sha256 marker. Regenerate it from ${source}.`);
    stale += 1;
  } else if (recorded[1] !== actual) {
    console.error(`${page} is stale: ${source} changed since it was generated.`);
    console.error(`  recorded ${recorded[1]}`);
    console.error(`  actual   ${actual}`);
    console.error(`Regenerate ${page} from ${source} and update the marker.`);
    stale += 1;
  } else {
    console.log(`${page} is current with ${source}`);
  }
}

process.exit(stale === 0 ? 0 : 1);
