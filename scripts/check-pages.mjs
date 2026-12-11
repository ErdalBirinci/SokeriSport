#!/usr/bin/env node
/**
 * stage-pages.mjs copies the build and three repository files into _site/, and
 * deploy.yml uploads exactly that. A future edit could quietly widen it — a
 * `cp -r .`, a new asset directory, a stray log — and the repository's tests,
 * scripts or package metadata would be downloadable again.
 *
 * This guard states the artifact as an allowlist instead: the top level may
 * only contain the files the site serves, docs/ may only contain screenshots,
 * and no source, test or build-tool file may appear anywhere. It runs in CI
 * after staging and again in the deploy job.
 */
import { readdir, stat } from 'node:fs/promises'
import { extname, join, relative } from 'node:path'

const SITE = '_site'

const ALLOWED_TOP = new Set([
  '404.html',
  'LICENSE',
  'REVIEW.html',
  'REVIEW.md',
  'app.html',
  'assets',
  'docs',
  'guide.html',
  'icons',
  'index.html',
  'manifest.webmanifest',
  'og.jpg',
  'science.html',
  'status.json',
  'sw.js',
])

const REQUIRED = [
  '404.html',
  'app.html',
  'assets',
  'docs/screenshots',
  'guide.html',
  'icons',
  'index.html',
  'manifest.webmanifest',
  'og.jpg',
  'science.html',
  'status.json',
  'sw.js',
]

// Names that belong to the repository or its tooling, never to a visitor.
const FORBIDDEN_NAMES = new Set([
  '.gitignore',
  'README.md',
  'package.json',
  'package-lock.json',
  'playwright.config.mjs',
  'server.mjs',
  'tests',
  'e2e',
  'scripts',
  'node_modules',
])
const FORBIDDEN_EXTENSIONS = new Set(['.mjs', '.ts', '.tsx', '.map'])

const failures = []
const fail = (message) => failures.push(message)
const toPosix = (path) => path.split('\\').join('/')

async function exists(path) {
  try {
    await stat(path)
    return true
  } catch {
    return false
  }
}

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true })
  const nested = await Promise.all(
    entries.map((entry) => {
      const path = join(dir, entry.name)
      return entry.isDirectory() ? walk(path) : Promise.resolve([path])
    }),
  )
  return nested.flat()
}

if (!(await exists(SITE))) {
  console.error(`No ${SITE}/ directory. Run \`npm run build && node scripts/stage-pages.mjs\` first.`)
  process.exit(1)
}

const top = (await readdir(SITE, { withFileTypes: true })).map((entry) => entry.name)
for (const name of top) {
  if (!ALLOWED_TOP.has(name)) fail(`${SITE}/${name} is not part of the published site`)
}
for (const required of REQUIRED) {
  if (!(await exists(join(SITE, required)))) fail(`${SITE}/${required} is missing`)
}

const docs = await readdir(join(SITE, 'docs'), { withFileTypes: true }).catch(() => [])
for (const entry of docs) {
  if (entry.name !== 'screenshots') fail(`${SITE}/docs/${entry.name} is not published on purpose`)
}

const files = await walk(SITE)
for (const file of files) {
  const name = toPosix(relative(SITE, file))
  const base = name.split('/').pop()
  if (FORBIDDEN_NAMES.has(base)) {
    fail(`${name} is a repository or tooling file`)
  }
  if (FORBIDDEN_EXTENSIONS.has(extname(name))) fail(`${name} is a source or map file`)
}

if (failures.length) {
  console.error('The Pages artifact contains files that are not meant to be public:')
  for (const failure of failures.sort()) console.error(`  - ${failure}`)
  process.exit(1)
}

const bytes = (await Promise.all(files.map((file) => stat(file).then((info) => info.size)))).reduce(
  (total, size) => total + size,
  0,
)
console.log(`${SITE}/ is the intended artifact: ${files.length} files, ${(bytes / 1024 / 1024).toFixed(2)} MiB.`)
