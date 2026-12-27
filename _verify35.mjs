import puppeteer from 'puppeteer-core';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox','--hide-scrollbars'] });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
page.on('response', (res) => { if (res.status() >= 400) errors.push('HTTP ' + res.status() + ' ' + res.url()); });
await page.setViewport({ width: 1440, height: 900 });
const clickText = async (selector, text) => page.evaluate(({ selector, text }) => {
  const el = [...document.querySelectorAll(selector)].find((e) => e.textContent.replace(/\s+/g, ' ').includes(text));
  if (!el) return false; el.click(); return true;
}, { selector, text });
await page.evaluateOnNewDocument(() => { try { localStorage.setItem('raidbound-tutorial-v1', '1'); localStorage.setItem('raidbound-speed-v1', 'instant'); } catch {} });
await page.goto('http://localhost:4173/', { waitUntil: 'networkidle0' });
await page.evaluate(() => { localStorage.clear(); localStorage.setItem('raidbound-tutorial-v1', '1'); localStorage.setItem('raidbound-speed-v1', 'instant'); });
await page.reload({ waitUntil: 'networkidle0' });
await sleep(450);
// modes tabs
await clickText('.nav__tab', 'Modes');
await sleep(300);
console.log('modes:', await page.evaluate(() => [...document.querySelectorAll('.modes-tab')].map((b) => b.textContent.trim())));
// Raid Crawl
await clickText('.modes-tab', 'Raid Crawl');
await sleep(350);
console.log('crawl intro:', await page.evaluate(() => ({
  title: document.querySelector('.crawl-screen .page-title')?.textContent,
  deckBtns: document.querySelectorAll('.crawl-screen .mode-deck').length,
  startDisabled: [...document.querySelectorAll('button')].find((b) => b.textContent.includes('Start Raid Crawl'))?.disabled,
})));
await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent.includes('Start Raid Crawl'))?.click());
await sleep(400);
console.log('crawl active:', await page.evaluate(() => ({
  title: document.querySelector('.crawl-screen .page-title')?.textContent,
  nodes: document.querySelectorAll('.rush-node').length,
  opp: document.querySelector('.rush-panel--enemy .rush-panel__title')?.textContent,
  roster: document.querySelector('.crawl-deck-list')?.textContent.slice(0, 70),
  fightBtn: [...document.querySelectorAll('button')].find((b) => b.textContent.includes('Fight 1 of'))?.textContent.trim(),
})));
await page.screenshot({ path: '_shots/crawl.png' });
await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent.includes('Fight 1 of'))?.click());
await sleep(500);
console.log('crawl battle:', await page.evaluate(() => ({
  label: document.querySelector('.turn-pill--mode')?.textContent,
  rules: [...document.querySelectorAll('.battle-rules .rule-chip')].map((r) => r.textContent.trim()),
})));
await clickText('.topbar .btn', 'Menu');
await sleep(350);
// Inject pending reward state to inspect reward UI
await page.evaluate(() => {
  const c = JSON.parse(localStorage.getItem('raidbound-crawl-run-v1'));
  c.cleared = 1;
  c.pendingReward = [
    { id:'boss-ragnaros', kind:'boss', cardId:'ragnaros', name:'Ragnaros', desc:'Add Ragnaros to your Raid Crawl deck.' },
    { id:'spell-pyroblast', kind:'spell', cardId:'pyroblast', name:'Pyroblast', desc:'Add Pyroblast to your Raid Crawl deck.' },
    { id:'boon-reinforced', kind:'boon', boonId:'reinforced', name:'Boon: Reinforced', desc:'Your bosses gain +10 max HP (stacks).' },
  ];
  localStorage.setItem('raidbound-crawl-run-v1', JSON.stringify(c));
});
await page.reload({ waitUntil: 'networkidle0' });
await sleep(450);
await clickText('.nav__tab', 'Modes'); await sleep(250);
await clickText('.modes-tab', 'Raid Crawl'); await sleep(350);
console.log('crawl reward screen:', await page.evaluate(() => ({
  title: document.querySelector('.crawl-screen .page-title')?.textContent,
  options: [...document.querySelectorAll('.crawl-reward-card')].map((c) => c.querySelector('b')?.textContent),
})));
await page.screenshot({ path: '_shots/crawl-reward.png' });
await page.evaluate(() => document.querySelector('.crawl-reward-card--boon')?.click());
await sleep(350);
console.log('after reward:', await page.evaluate(() => ({
  title: document.querySelector('.crawl-screen .page-title')?.textContent,
  rules: [...document.querySelectorAll('.rush-panel--payout .rule-chip')].map((r) => r.textContent.trim()),
  fight: [...document.querySelectorAll('button')].find((b) => b.textContent.includes('Fight 2 of'))?.textContent.trim(),
})));
// Sandbox
await clickText('.modes-tab', 'Sandbox');
await sleep(350);
console.log('sandbox screen:', await page.evaluate(() => ({
  title: document.querySelector('.sandbox-screen .page-title')?.textContent,
  sliders: document.querySelectorAll('.sandbox-slider').length,
  fields: document.querySelectorAll('.sandbox-field').length,
})));
// set player HP 20, AI attack 10, choose enemy deck, leader, terrain, start
await page.evaluate(() => {
  const inputs = [...document.querySelectorAll('.sandbox-slider input')];
  const setVal = (el, v) => {
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(el, String(v)); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
  };
  setVal(inputs[0], 20); // player HP
  setVal(inputs[3], 10); // enemy attack
  const selects = [...document.querySelectorAll('.sandbox-field select')];
  const setSel = (el, v) => { const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set; setter.call(el, v); el.dispatchEvent(new Event('change', { bubbles: true })); };
  setSel(selects[0], 'jaina'); // player leader
  setSel(selects[1], 'molten-core'); // player terrain
  setSel(selects[2], 'whispers'); // enemy deck
  setSel(selects[3], 'illidan'); // ai leader
});
await sleep(300);
await page.screenshot({ path: '_shots/sandbox.png' });
await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent.includes('Start Sandbox Battle'))?.click());
await sleep(500);
console.log('sandbox battle:', await page.evaluate(() => ({
  label: document.querySelector('.turn-pill--mode')?.textContent,
  rules: [...document.querySelectorAll('.battle-rules .rule-chip')].map((r) => r.textContent.trim()),
  aiDeck: document.querySelector('.side--ai .meta-chip--name')?.textContent,
  aiLeader: document.querySelector('.side--ai .meta-chip--leader')?.textContent.trim(),
  terrain: [...document.querySelectorAll('.arena-banner__name')].map((e) => e.textContent),
  leaderBtn: document.querySelector('.leader-btn')?.textContent.replace(/\s+/g, ' ').trim(),
})));
await page.screenshot({ path: '_shots/sandbox-battle.png' });
console.log('ERRORS:', errors.length ? errors.slice(0, 10) : 'none');
await browser.close();
