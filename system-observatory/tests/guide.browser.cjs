// Optional UI check with Node.js 20+, Playwright and Chromium.
// node system-observatory/tests/guide.browser.cjs
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');
const url = pathToFileURL(resolve(__dirname, '../index.html'));

async function check(browser, width, lang) {
  const page = await browser.newPage({
    viewport: { width, height: width < 500 ? 760 : 860 },
    reducedMotion: 'reduce',
    hasTouch: width < 500
  });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(7000);
  const next = () => page.click('#guideNext');
  const text = id => page.locator('#' + id).innerText();
  const fit = async () => {
    const [actual, available] = await page.evaluate(() => [
      document.documentElement.scrollWidth, window.innerWidth
    ]);
    assert.ok(actual <= available + 1, 'Unexpected horizontal scrolling');
  };
  try {
    // A long product lookup previously won the guide at this instant.
    await page.clock.install({ time: new Date('2026-12-27T01:00:00Z') });
    await page.clock.pauseAt(new Date('2026-12-27T01:00:02Z'));
    await page.goto(url + '?lang=' + lang + '#guide');
    assert.equal(await page.locator('html').getAttribute('lang'), lang);
    for (const scenario of ['query', 'queue', 'cache', 'canary']) {
      if (scenario !== 'query') {
        await page.click('#reset');
        await page.click('#guideToggle');
        await page.selectOption('#scenario', scenario);
      } else {
        assert.match(await text('guideText'), lang === 'en' ? /Placing an order/ : /下單緩慢/);
      }
      await fit();
      await next();
      await fit();
      await next();
      await fit();
      const captured = await text('guideText');
      if (scenario === 'query') assert.match(captured, /^POST \/v1\/orders · /);
      await next();
      const summary = await page.locator('#content .summary').innerText();
      const spans = page.locator('#content .drawerline strong');
      assert.ok(summary.includes(captured.split(' · ')[0]));
      if (scenario === 'query') assert.match(summary, /POST \/v1\/orders/);
      if (scenario === 'queue' || scenario === 'canary') {
        assert.match(summary, /503/);
        assert.equal(await spans.count(), 2);
      }
      if (scenario === 'canary') assert.match(summary, /1\.1/);
      const total = parseInt(await spans.first().innerText(), 10);
      await page.click('#selfOnly');
      const self = (await spans.allInnerTexts()).map(s => parseInt(s, 10));
      assert.equal(self.reduce((a, b) => a + b, 0), total);
      await page.click('#guideContinue');
      await next();
      assert.match(await text('guideText'), /Gateway P95/);
      await fit();
      await next();
      assert.match(await text('dialogTitle'), lang === 'en' ? /Replay/ : /重播/);
      await page.click('#dismiss');
      console.log('PASS', width, lang, scenario, summary.split('\n')[0]);
    }
    await page.goto(url + '?lang=' + lang + '#waterfall');
    await page.locator('#overlay[open] .summary').waitFor();
    assert.match(await page.locator('#overlay .summary').innerText(), /POST \/v1\/orders/);
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
  try {
    for (const width of [1366, 390, 320]) {
      await Promise.all(['en', 'zh-Hant'].map(lang => check(browser, width, lang)));
    }
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
