#!/usr/bin/env node
/**
 * Pages used to publish the repository root, which also served tests, scripts,
 * package metadata and the dev server. This stages the same public URLs from
 * what is actually meant to be downloaded:
 *
 *   - dist/, the built app: pages, assets, icons, the stamped sw.js and
 *     status.json (written last by build.mjs)
 *   - docs/screenshots/, which the README embeds and the live check fetches
 *   - REVIEW.html and the REVIEW.md it links to, which must keep answering
 *   - LICENSE
 *
 * Run after `npm run build`: `npm run build && node scripts/stage-pages.mjs`.
 */
import { cp, mkdir, rm } from 'node:fs/promises'

const OUT = '_site'

await rm(OUT, { recursive: true, force: true })
await mkdir(OUT, { recursive: true })

await cp('dist', OUT, { recursive: true })
await cp('docs/screenshots', `${OUT}/docs/screenshots`, { recursive: true })
await cp('REVIEW.html', `${OUT}/REVIEW.html`)
await cp('REVIEW.md', `${OUT}/REVIEW.md`)
await cp('LICENSE', `${OUT}/LICENSE`)

console.log('Staged _site/: the build, docs/screenshots, REVIEW.html, REVIEW.md and LICENSE.')
