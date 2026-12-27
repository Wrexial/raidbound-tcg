import puppeteer from 'puppeteer-core';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox','--hide-scrollbars'] });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
await page.setViewport({ width: 1440, height: 900 });
await page.evaluateOnNewDocument(() => { try { localStorage.setItem('raidbound-tutorial-v1', '1'); } catch {} });
await page.goto('http://localhost:4173/', { waitUntil: 'networkidle0' });
await page.evaluate(() => { localStorage.clear(); localStorage.setItem('raidbound-tutorial-v1', '1'); });
await page.reload({ waitUntil: 'networkidle0' });
await sleep(400);
const clickText = async (selector, text) => page.evaluate(({ selector, text }) => {
  const el = [...document.querySelectorAll(selector)].find((e) => e.textContent.replace(/\s+/g, ' ').includes(text));
  if (!el) return false; el.click(); return true;
}, { selector, text });
// inject history/replay/mastery
await page.evaluate(() => {
  const p = JSON.parse(localStorage.getItem('raidbound-save-v1'));
  p.mastery = { ragnaros: 10 };
  p.history = [{
    mode:'casual', won:true, turns:5, deckName:'Starter Deck', opponentName:'Hard Elite Raid',
    maxHit:65, deckId:p.decks[0].id, playerType:'fire', opponentType:'frost',
    log:['You lead with Ragnaros.','Ragnaros uses Sulfuras Smash for 70 damage.'],
    timestamp:'2026-12-27T12:00:00Z'
  }];
  const mk = () => ({ hand:[], deck:[], discard:[], active:null, bench:[], mightAttached:false, attacked:false, spellPlayed:false, retreated:false, bloodlust:false, leaderUsed:false, mulliganUsed:false });
  p.lastReplay = {
    initial: {
      phase:'battle', turn:2, activePlayer:'player', firstPlayer:'player', winner:null, pending:null,
      log:[], logSeq:0, hitSeq:0, lastHit:null,
      rules:{ player:{hpBonus:0,attackBonus:0,startMight:0}, ai:{hpBonus:0,attackBonus:0,startMight:0} },
      terrain:{ player:null, ai:null }, leaders:{player:'ragnaros',ai:'jaina'},
      players:{
        player:{ ...mk(), active:{ uid:1, cardId:'ragnaros', damage:0, might:0 } },
        ai:{ ...mk(), active:{ uid:2, cardId:'jaina', damage:0, might:0 } },
      },
    },
    actions:[{ type:'attach', side:'player', bossUid:1 }],
  };
  localStorage.setItem('raidbound-save-v1', JSON.stringify(p));
});
await page.reload({ waitUntil: 'networkidle0' });
await sleep(400);
// collection mastery + wishlist screenshot
await clickText('.nav__tab', 'Collection');
await sleep(350);
await page.evaluate(() => {
  const input = document.querySelector('input[type="search"]');
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
  setter.call(input, 'Ragnaros'); input.dispatchEvent(new Event('input', { bubbles: true }));
});
await sleep(300);
console.log('mastery badge:', await page.evaluate(() => ({
  cardClass: document.querySelector('.col-card')?.className,
  masteryBadge: document.querySelector('.col-mastery')?.textContent,
  wishlistBtn: document.querySelector('.collect-btn--wish')?.textContent.trim(),
})));
await page.screenshot({ path: '_shots/mastery.png' });
// Awards stats
await clickText('.nav__tab', 'Awards');
await sleep(300);
await clickText('.profile-tab', 'Stats, Cosmetics');
await sleep(350);
console.log('stats display controls:', await page.evaluate(() => ({
  displayLabels: [...document.querySelectorAll('.awards-titles .btn')].map((b) => b.textContent.trim()),
  replayBtn: [...document.querySelectorAll('.btn')].find((b) => b.textContent.includes('Watch Last Replay'))?.textContent.trim(),
})));
await page.evaluate(() => document.querySelector('.history-row')?.click());
await sleep(250);
console.log('history detail:', await page.evaluate(() => document.querySelector('.history-detail')?.textContent.replace(/\s+/g, ' ').trim().slice(0, 120)));
await page.evaluate(() => [...document.querySelectorAll('.btn')].find((b) => b.textContent.includes('Watch Last Replay'))?.click());
await sleep(300);
console.log('replay modal step0:', await page.evaluate(() => ({
  title: document.querySelector('.replay-modal .modal__title')?.textContent,
  step: document.querySelector('.replay-step-label')?.textContent,
  log: document.querySelector('.replay-log__entries')?.textContent,
})));
await page.evaluate(() => [...document.querySelectorAll('.replay-controls .btn')].find((b) => b.textContent.includes('Next'))?.click());
await sleep(300);
console.log('replay step1:', await page.evaluate(() => ({
  step: document.querySelector('.replay-step-label')?.textContent,
  side: document.querySelector('.replay-side')?.textContent.replace(/\s+/g, ' ').trim().slice(0, 90),
})));
await page.screenshot({ path: '_shots/replay.png' });
await page.evaluate(() => document.querySelector('.replay-modal .modal__head .btn')?.click());
await sleep(200);
await page.evaluate(() => [...document.querySelectorAll('.awards-titles .btn')].find((b) => b.textContent.includes('High Contrast'))?.click());
await sleep(200);
await page.evaluate(() => [...document.querySelectorAll('.awards-titles .btn')].find((b) => b.textContent.includes('Larger Text'))?.click());
await sleep(250);
console.log('display applied:', await page.evaluate(() => ({
  htmlClass: document.documentElement.className,
  stored: JSON.parse(localStorage.getItem('raidbound-save-v1')).settings,
})));
// update banner
await page.evaluate(() => window.dispatchEvent(new CustomEvent('raidbound:update')));
await sleep(250);
console.log('update banner:', await page.evaluate(() => document.querySelector('.update-banner')?.textContent.replace(/\s+/g, ' ').trim()));
// URL deck import
await page.goto('http://localhost:4173/?deck=' + encodeURIComponent('RB1:fyrakk.helya.cenarius.denathrius.algalon.mannoroth.potion.potion.intellect.shadowbolt.bloodlust.molten-core'), { waitUntil: 'networkidle0' });
await sleep(500);
console.log('url deck import modal:', await page.evaluate(() => ({
  title: document.querySelector('.deck-code-modal .modal__title')?.textContent,
  valueStart: document.querySelector('.deck-code-modal textarea')?.value.slice(0, 30),
  tab: document.querySelector('.nav__tab.is-active')?.textContent.trim(),
  url: location.search,
})));
console.log('ERRORS:', errors.length ? errors.slice(0, 10) : 'none');
await browser.close();
