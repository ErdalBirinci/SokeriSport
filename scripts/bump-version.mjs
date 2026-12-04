#!/usr/bin/env node
/**
 * Bumps the version everywhere it is written by hand, in one step.
 *
 * The published `status.json` is generated from `package.json` by
 * scripts/build.mjs, and `tests/version.test.mjs` keeps `assets/js/version.js`
 * on the same number. `npm version` would update only the package, leaving the
 * diagnostics screen on the old number and failing that guard, so the bump
 * lives here instead.
 *
 * Usage: npm run bump -- patch|minor|major|1.8.0
 */
import { readFileSync, writeFileSync } from 'node:fs'

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')
const write = (file, text) => writeFileSync(new URL(`../${file}`, import.meta.url), text)

const pkg = JSON.parse(read('package.json'))
const current = pkg.version
if (!/^\d+\.\d+\.\d+$/.test(current)) {
  console.error(`package.json version is not x.y.z: ${current}`)
  process.exit(1)
}

const request = process.argv[2]
const [major, minor, patch] = current.split('.').map(Number)
const next =
  request === 'major'
    ? `${major + 1}.0.0`
    : request === 'minor'
      ? `${major}.${minor + 1}.0`
      : request === 'patch'
        ? `${major}.${minor}.${patch + 1}`
        : request

if (!/^\d+\.\d+\.\d+$/.test(next) || next === current) {
  console.error(`Give patch, minor, major or an explicit version above ${current}; got "${request}"`)
  process.exit(1)
}

pkg.version = next
write('package.json', `${JSON.stringify(pkg, null, 2)}\n`)

// The lockfile carries the same number twice; npm ci does not check it, but a
// stale one is a lie in every diff that follows.
const lock = JSON.parse(read('package-lock.json'))
lock.version = next
if (lock.packages?.['']) lock.packages[''].version = next
write('package-lock.json', `${JSON.stringify(lock, null, 2)}\n`)

const versionSource = read('assets/js/version.js')
const updated = versionSource.replace(
  /(APP_VERSION = ')[^']+(')/,
  `$1${next}$2`,
)
if (updated === versionSource) {
  console.error('assets/js/version.js has no APP_VERSION constant to update')
  process.exit(1)
}
write('assets/js/version.js', updated)

console.log(`Version ${current} -> ${next}`)
console.log('Updated package.json, package-lock.json and assets/js/version.js.')
console.log('Run `node scripts/build.mjs` so dist/status.json carries it.')
