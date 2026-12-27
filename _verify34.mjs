import puppeteer from 'puppeteer-core';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.evaluateOnNewDocument(() => { try { localStorage.setItem('raidbound-tutorial-v1', '1'); } catch {} });
await page.goto('http://localhost:4173/?deck=' + encodeURIComponent('RB1:fyrakk.helya.cenarius.denathrius.algalon.mannoroth.potion.potion.intellect.shadowbolt.bloodlust.molten-core'), { waitUntil: 'networkidle0' });
await sleep(550);
console.log('url deck import modal:', await page.evaluate(() => ({
  title: document.querySelector('.deck-code-modal .modal__title')?.textContent,
  valueStart: document.querySelector('.deck-code-modal textarea')?.value.slice(0, 30),
  tab: document.querySelector('.nav__tab.is-active')?.textContent.trim(),
  url: location.search,
})));
console.log('ERRORS', errors.length ? errors : 'none');
await browser.close();
