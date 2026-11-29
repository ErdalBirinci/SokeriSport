import { expect, test } from '@playwright/test';

/**
 * The service worker decides what a returning visitor gets offline, so its two
 * rules are worth a browser test of their own:
 *
 *  - only a successful navigation may become the cached copy of a page, or a 404
 *    is later served as if it were the page itself;
 *  - a page is keyed by its path, or every cache-busting query string adds a
 *    second entry for a page that is already cached.
 *
 * The worker registers itself when the app boots; asking here keeps the test
 * independent of that timing.
 */

const CACHE_PREFIX = 'sokerisport-';

/** This app's shell cache entries, as { path, search }. */
function readCache(page) {
  return page.evaluate(async (prefix) => {
    const entries = [];
    for (const key of (await caches.keys()).filter((name) => name.startsWith(prefix))) {
      const cache = await caches.open(key);
      for (const request of await cache.keys()) {
        const url = new URL(request.url);
        entries.push({ cache: key, path: url.pathname, search: url.search });
      }
    }
    return entries;
  }, CACHE_PREFIX);
}

/** Loads the shell and waits until the worker controls the page. */
async function activateWorker(page) {
  await page.goto('/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.register('./sw.js');
    await navigator.serviceWorker.ready;
  });
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
}

test('a 404 is never cached as the offline copy of a route', async ({ page }) => {
  await activateWorker(page);

  const missing = `/never-a-page-${Date.now().toString(36)}.html`;
  const response = await page.goto(missing);
  expect(response?.status()).toBe(404);

  // 404.html is not in the precache: once it is stored, the 404 above has been
  // handled as well and had its chance to be kept
  await page.goto('/404.html?from=service-worker-test');
  await expect.poll(async () => (await readCache(page)).some((entry) => entry.path === '/404.html')).toBe(true);

  const cached = await readCache(page);
  expect(cached.filter((entry) => entry.path === missing)).toEqual([]);
  // and the fix must not stop real pages being cached: the shell is still there
  expect(cached.some((entry) => entry.path === '/')).toBe(true);
});

test('a cache-busting query string does not duplicate the page key', async ({ page }) => {
  await activateWorker(page);

  await page.goto('/app.html?from=first-visit');
  await page.goto('/app.html?from=second-visit');
  await expect
    .poll(async () => (await readCache(page)).filter((entry) => entry.path === '/app.html').length)
    .toBe(1);

  const cached = await readCache(page);
  expect(cached.filter((entry) => entry.search !== '')).toEqual([]);
});
