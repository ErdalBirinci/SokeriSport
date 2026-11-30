import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

/**
 * The unit tests never load a page, so an unlabelled input, a skipped heading
 * level or an unreadable contrast pair can ship unnoticed. Every page a visitor
 * can open is scanned at the phone width the app is built for.
 */

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

const PAGES = ['/index.html', '/app.html', '/science.html', '/guide.html'];

// The app is designed for a phone, and reduced motion keeps the reveal
// animation out of the scan: a colour mid-fade is not one anyone reads.
test.use({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });

for (const path of PAGES) {
  test(`${path} has no WCAG A/AA violations`, async ({ page }) => {
    await page.goto(path);
    // Scan the settled page, not a frame of the reveal: fonts have loaded and
    // the config asks for reduced motion, so the colours are the ones a reader
    // ends up with.
    await page.evaluate(() => document.fonts.ready);
    const results = await new AxeBuilder({ page }).withTags(WCAG).analyze();
    const summary = results.violations.map(
      (violation) =>
        `${violation.id} (${violation.impact}): ${violation.help} — ${violation.nodes.length} node(s)`,
    );
    expect(summary, `axe violations on ${path}`).toEqual([]);
  });
}
