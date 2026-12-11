/**
 * Production build: copies only public files into dist/, then stamps the
 * service-worker cache name with a hash of everything it ships.
 *
 * The cache name used to be a number edited by hand next to a guard that failed
 * CI when someone forgot it. Hashing the output removes the step: a different
 * build is a different cache, the old one becomes unreachable and the activate
 * handler deletes it.
 *
 * Usage: node scripts/build.mjs
 */
import { createHash } from 'node:crypto';
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';

const root = process.cwd();
const dist = join(root, 'dist');
const PLACEHOLDER = '__BUILD_HASH__';

const files = ['index.html', 'app.html', 'science.html', 'guide.html', '404.html', 'manifest.webmanifest', 'sw.js', 'og.jpg'];
const dirs = ['assets', 'icons'];

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });

for (const f of files) await cp(join(root, f), join(dist, f));
for (const d of dirs) await cp(join(root, d), join(dist, d), { recursive: true });

async function listFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map((entry) => {
      const path = join(dir, entry.name);
      return entry.isDirectory() ? listFiles(path) : Promise.resolve([path]);
    }),
  );
  return nested.flat();
}

const shipped = (await listFiles(dist)).filter((file) => !file.endsWith('sw.js') && !file.endsWith('.map'));

const hash = createHash('sha256');
for (const file of shipped.sort()) {
  hash.update(relative(dist, file).split('\\').join('/'));
  hash.update(await readFile(file));
}
const version = hash.digest('hex').slice(0, 12);

const swPath = join(dist, 'sw.js');
const source = await readFile(swPath, 'utf8');
if (!source.includes(PLACEHOLDER)) {
  throw new Error(`dist/sw.js does not contain ${PLACEHOLDER}: the cache name cannot be set, so returning visitors would keep the old cache.`);
}

await writeFile(swPath, source.split(PLACEHOLDER).join(version));

// Written last, so it is not part of the cache hash: the hub fetches this to
// show which build a visitor is looking at.
const { version: appVersion } = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
await writeFile(
  join(dist, 'status.json'),
  `${JSON.stringify(
    {
      name: 'SokeriSport',
      title: 'SokeriSport',
      url: 'https://erdalbirinci.github.io/SokeriSport/',
      version: appVersion,
    },
    null,
    2,
  )}\n`,
);

console.log('dist/ ready:', [...files, ...dirs].join(', '));
console.log(`service worker cache name: sokerisport-${version}`);
