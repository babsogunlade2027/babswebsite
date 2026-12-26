import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const base = (process.env.PREVIEW_URL || '').replace(/\/$/, '');
const outDir = 'artifacts/preview-qa';
fs.mkdirSync(outDir, { recursive: true });
const results = [];
const add = (name, ok, detail = '') => results.push({ name, ok, detail });
const fail = (name, error) => add(name, false, String(error?.message || error));

async function request(url, options = {}) {
  const response = await fetch(url, { redirect: 'manual', ...options });
  return response;
}

async function httpChecks() {
  const routes = [
    '/', '/gallery', '/engage', '/privacy', '/contact',
    '/news/taking-the-message-to-the-grassroots-ward-1-ibarapa-east'
  ];
  for (const route of routes) {
    try {
      const response = await request(base + route);
      add(`HTTP 200 ${route}`, response.status === 200, `status=${response.status}`);
      if (route === '/') {
        const cache = response.headers.get('cache-control') || '';
        add('HTML cache policy', /max-age=0/.test(cache) && /must-revalidate/.test(cache), cache || 'Cache-Control missing');
      }
    } catch (error) { fail(`HTTP ${route}`, error); }
  }

  for (const legacy of ['/gallery.html', '/gallery/']) {
    try {
      const first = await request(base + legacy);
      const location = first.headers.get('location') || '';
      const target = new URL(location, base);
      const final = await fetch(target, { redirect: 'manual' });
      const secondLocation = final.headers.get('location');
      add(`301 redirect ${legacy}`, first.status === 301 && !secondLocation && final.status === 200,
        `first=${first.status}; location=${location}; final=${final.status}; second-location=${secondLocation || 'none'}`);
      add(`No redirect loop ${legacy}`, first.status === 301 && final.status === 200 && !secondLocation);
    } catch (error) { fail(`Redirect ${legacy}`, error); }
  }

  const assets = [
    ['/assets/styles.css', 'text/css', /max-age=3600/],
    ['/assets/site.js', 'javascript', /max-age=3600/],
    ['/news/index.json', 'application/json', /max-age=300/],
    ['/favicon.svg', 'image/svg+xml', /max-age=300/]
  ];
  for (const [route, expectedMime, cachePattern] of assets) {
    try {
      const response = await request(base + route);
      const mime = (response.headers.get('content-type') || '').toLowerCase();
      const cache = response.headers.get('cache-control') || '';
      add(`MIME ${route}`, response.status === 200 && mime.includes(expectedMime),
        `status=${response.status}; content-type=${mime || 'missing'}`);
      add(`Cache ${route}`, cachePattern.test(cache), cache || 'Cache-Control missing');
    } catch (error) { fail(`Asset headers ${route}`, error); }
  }
}

function checkMetadata(page, url) {
  return page.evaluate((expectedUrl) => {
    const get = (selector) => document.querySelector(selector)?.getAttribute('content')?.trim() || '';
    const canonical = document.querySelector('link[rel="canonical"]')?.href || '';
    const ogTitle = get('meta[property="og:title"]');
    const ogDescription = get('meta[property="og:description"]');
    const ogUrl = get('meta[property="og:url"]');
    const ogImage = get('meta[property="og:image"]');
    const twTitle = get('meta[name="twitter:title"]');
    const twDescription = get('meta[name="twitter:description"]');
    const twImage = get('meta[name="twitter:image"]');
    const absoluteHttp = (value) => { try { const u = new URL(value); return ['http:', 'https:'].includes(u.protocol); } catch { return false; } };
    const checks = {
      canonical: absoluteHttp(canonical),
      'OpenGraph title': !!ogTitle,
      'OpenGraph description': !!ogDescription,
      'OpenGraph URL': absoluteHttp(ogUrl) && ogUrl === canonical,
      'OpenGraph image': absoluteHttp(ogImage),
      'Twitter title': !!twTitle,
      'Twitter description': !!twDescription,
      'Twitter image': absoluteHttp(twImage)
    };
    return { checks, canonical, page: expectedUrl };
  }, url);
}

async function browserChecks() {
  const browser = await chromium.launch({ headless: true });
  const routes = [
    '/', '/gallery', '/engage', '/privacy', '/contact',
    '/news/taking-the-message-to-the-grassroots-ward-1-ibarapa-east'
  ];
  for (const viewport of [
    { name: 'desktop', width: 1440, height: 1000, isMobile: false },
    { name: 'mobile', width: 390, height: 844, isMobile: true }
  ]) {
    const context = await browser.newContext({
      viewport: { width: viewport.width, height: viewport.height },
      isMobile: viewport.isMobile,
      deviceScaleFactor: viewport.isMobile ? 2 : 1
    });
    const page = await context.newPage();
    const consoleErrors = [];
    const pageErrors = [];
    page.on('console', msg => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });
    page.on('pageerror', error => pageErrors.push(error.message));
    await page.addInitScript(() => {
      window.__qaUnhandled = [];
      window.addEventListener('unhandledrejection', event => {
        window.__qaUnhandled.push(String(event.reason?.message || event.reason));
      });
    });

    for (const route of routes) {
      try {
        const response = await page.goto(base + route, { waitUntil: 'networkidle', timeout: 45000 });
        add(`${viewport.name} page ${route}`, response?.status() === 200, `status=${response?.status()}`);
        const metadata = await checkMetadata(page, route);
        for (const [name, ok] of Object.entries(metadata.checks)) add(`${viewport.name} ${route} ${name}`, ok, metadata.canonical);
        if (route === '/' && viewport.name === 'desktop') {
          await page.screenshot({ path: path.join(outDir, 'desktop-homepage.png'), fullPage: true });
        }
        if (route === '/' && viewport.name === 'mobile') {
          const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
          add('Mobile homepage no horizontal overflow', !overflow);
          await page.screenshot({ path: path.join(outDir, 'mobile-homepage.png'), fullPage: true });
        }
      } catch (error) { fail(`${viewport.name} page ${route}`, error); }
    }

    if (viewport.name === 'desktop') {
      // Mock the API response so this QA never writes synthetic records to the live CRM.
      let apiRequests = 0;
      await page.route('**/api/public/constituency-contact', async route => {
        if (route.request().method() === 'POST') apiRequests += 1;
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ ok: true, message: 'QA receipt confirmed' })
        });
      });
      try {
        await page.goto(base + '/engage', { waitUntil: 'networkidle' });
        await page.locator('#contact-name').fill('GitHub Actions Preview QA');
        await page.locator('#contact-email').fill('preview-qa@example.invalid');
        await page.locator('#contact-phone').fill('08000000000');
        await page.locator('#contact-community').fill('Automated QA');
        await page.locator('#contact-message').fill('Synthetic preview-only form submission.');
        await page.locator('input[name="consentContact"]').check();
        await page.locator('#contact-form button[type="submit"]').click();
        await page.locator('#contact-result').filter({ hasText: 'QA receipt confirmed' }).waitFor({ state: 'visible', timeout: 15000 });
        add('Valid engagement form receipt', apiRequests === 1, `mocked POST count=${apiRequests}`);

        await page.reload({ waitUntil: 'networkidle' });
        await page.locator('#contact-name').fill('GitHub Actions Honeypot QA');
        await page.locator('#contact-message').fill('Synthetic honeypot test.');
        await page.locator('input[name="consentContact"]').check();
        await page.locator('#contact-website').evaluate(el => { el.value = 'bot-filled-field'; });
        await page.locator('#contact-form button[type="submit"]').click();
        await page.locator('#contact-result').filter({ hasText: 'Thank you. Your information has been received.' }).waitFor({ state: 'visible', timeout: 10000 });
        add('Honeypot generic thank-you', apiRequests === 1, `POST count remained ${apiRequests}`);
      } catch (error) { fail('Engagement form and honeypot', error); }
    }

    await page.waitForTimeout(300);
    const unhandled = await page.evaluate(() => window.__qaUnhandled || []);
    add(`${viewport.name} zero console errors`, consoleErrors.length === 0, consoleErrors.slice(0, 5).join(' | '));
    add(`${viewport.name} zero page errors`, pageErrors.length === 0, pageErrors.slice(0, 5).join(' | '));
    add(`${viewport.name} zero unhandled rejections`, unhandled.length === 0, unhandled.join(' | '));
    await context.close();
  }
  await browser.close();
}

await fs.promises.writeFile(path.join(outDir, 'summary.md'), '# Preview live QA results\n\nQA started.\n');
if (!base) {
  add('Preview URL configured', false, 'PREVIEW_URL is empty');
} else {
  try { new URL(base); await httpChecks(); } catch (error) { fail('Preview URL / HTTP QA', error); }
  try { await browserChecks(); } catch (error) { fail('Playwright browser QA', error); }
}
const passed = results.filter(x => x.ok).length;
const failed = results.length - passed;
const lines = [
  '# Preview live QA results',
  '',
  `- Preview: ${base || '(not configured)'}`,
  `- Result: **${failed === 0 ? 'PASS' : 'FAIL'}** — ${passed}/${results.length} checks passed; ${failed} failed.`,
  '',
  '| Check | Result | Detail |',
  '|---|---:|---|',
  ...results.map(x => `| ${x.name.replace(/\|/g, '\\|')} | ${x.ok ? 'PASS' : 'FAIL'} | ${(x.detail || '').replace(/\|/g, '\\|').replace(/\n/g, ' ')} |`)
];
const summary = lines.join('\n');
await fs.promises.writeFile(path.join(outDir, 'summary.md'), summary + '\n');
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary + '\n');
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `passed=${passed}\nfailed=${failed}\n`);
console.log(summary);
if (failed) process.exitCode = 1;
