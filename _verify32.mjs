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
await page.evaluateOnNewDocument(() => { try { localStorage.setItem('raidbound-tutorial-v1', '1'); localStorage.setItem('raidbound-speed-v1', 'fast'); } catch {} });
await page.goto('http://localhost:4173/', { waitUntil: 'networkidle0' });
await page.evaluate(() => { localStorage.clear(); localStorage.setItem('raidbound-tutorial-v1', '1'); localStorage.setItem('raidbound-speed-v1', 'fast'); });
await page.reload({ waitUntil: 'networkidle0' });
await sleep(450);

// PlayScreen new features
console.log('play config:', await page.evaluate(() => ({
  tutorialBtns: [...document.querySelectorAll('.play-tutorial-btn')].map((b) => b.textContent.trim()),
  modifierBtn: document.querySelector('.play-modifier-btn')?.textContent.trim(),
  wishlistBlock: [...document.querySelectorAll('.play-config__block')].map((b) => b.querySelector('h3')?.textContent.trim()),
  coins: document.querySelector('.nav__right .coin-chip')?.textContent.trim(),
})));
await page.evaluate(() => [...document.querySelectorAll('.difficulty-toggle .btn')].find((b) => b.textContent.trim() === 'Hard')?.click());
await sleep(200);
await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent.includes('Enter the Raid'))?.click());
await sleep(450);
console.log('setup overlay:', await page.evaluate(() => ({
  mulliganBtn: [...document.querySelectorAll('.overlay .btn')].map((b) => b.textContent.replace(/\s+/g, ' ').trim()),
  cards: document.querySelectorAll('.overlay .card').length,
})));
// test mulligan
const handBefore = await page.evaluate(() => [...document.querySelectorAll('.overlay .overlay__cards .card__name')].map((e) => e.textContent));
await page.evaluate(() => [...document.querySelectorAll('.overlay .btn')].find((b) => b.textContent.includes('Mulligan'))?.click());
await sleep(350);
const handAfter = await page.evaluate(() => [...document.querySelectorAll('.overlay .overlay__cards .card__name')].map((e) => e.textContent));
console.log('mulligan:', { before: handBefore, after: handAfter, disabled: await page.evaluate(() => [...document.querySelectorAll('.overlay .btn')].find((b) => b.textContent.includes('Mulligan'))?.disabled) });
await page.evaluate(() => document.querySelector('.overlay .card')?.click());
await sleep(250);
console.log('vs splash:', await page.evaluate(() => ({
  present: !!document.querySelector('.vs-splash'),
  names: [...document.querySelectorAll('.vs-splash b')].map((b) => b.textContent),
})));
await sleep(800);
console.log('battle hard AI:', await page.evaluate(() => ({
  aiDeck: document.querySelector('.side--ai .meta-chip--name')?.textContent,
  vsGone: !document.querySelector('.vs-splash'),
  ambient: document.querySelector('.game')?.style.getPropertyValue('--amb-a'),
})));
// Keyboard shortcut M -> attach mode, Esc cancel
await sleep(500);
await page.keyboard.press('m');
await sleep(200);
console.log('shortcut M attach:', await page.evaluate(() => ({
  hint: document.querySelector('.action-bar__hint')?.textContent,
  cancel: !!document.querySelector('.action-bar .btn--ghost'),
})));
await page.keyboard.press('Escape');
await sleep(150);
await clickText('.topbar .btn', 'Menu');
await sleep(350);

// Packs features
await clickText('.nav__tab', 'Packs');
await sleep(400);
console.log('packs new:', await page.evaluate(() => ({
  shop: document.querySelector('.daily-shop-card')?.textContent.replace(/\s+/g, ' ').trim().slice(0, 140),
  prefBtns: [...document.querySelectorAll('.pack-pref-btn')].map((b) => b.textContent.trim()),
  buttons: [...document.querySelectorAll('.pack-zone__buttons .btn')].map((b) => b.textContent.replace(/\s+/g, ' ').trim()),
})));
// buy shop offer
await page.evaluate(() => document.querySelector('.daily-shop-card__btn')?.click());
await sleep(350);
console.log('after shop buy:', await page.evaluate(() => ({
  toast: document.querySelector('.toast')?.textContent,
  btn: document.querySelector('.daily-shop-card__btn')?.textContent.trim(),
  coins: document.querySelector('.nav__right .coin-chip')?.textContent.trim(),
})));
// toggle duplicate protection
await page.evaluate(() => [...document.querySelectorAll('.pack-pref-btn')].find((b) => b.textContent.includes('Duplicate'))?.click());
await sleep(250);
console.log('dup toggle:', await page.evaluate(() => ({
  label: [...document.querySelectorAll('.pack-pref-btn')].find((b) => b.textContent.includes('Duplicate'))?.textContent.trim(),
  stored: JSON.parse(localStorage.getItem('raidbound-save-v1')).settings.duplicateProtection,
})));
// open 10 packs
await page.evaluate(() => [...document.querySelectorAll('.pack-zone__buttons .btn')].find((b) => b.textContent.includes('Open 10'))?.click());
await sleep(500);
console.log('open 10:', await page.evaluate(() => ({
  groups: document.querySelectorAll('.pack-reveal-group').length,
  cards: document.querySelectorAll('.pack-reveal .pack-card').length,
  coins: document.querySelector('.nav__right .coin-chip')?.textContent.trim(),
})));
await page.evaluate(() => document.querySelector('.pack-actions .btn:last-child')?.click());
await sleep(250);

// Collection: wishlist + exchange + mastery injection
await clickText('.nav__tab', 'Collection');
await sleep(400);
await page.evaluate(() => {
  const input = document.querySelector('input[type="search"]');
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
  setter.call(input, 'Ragnaros'); input.dispatchEvent(new Event('input', { bubbles: true }));
});
await sleep(300);
await page.evaluate(() => document.querySelector('.collect-btn--wish')?.click());
await sleep(250);
console.log('wishlist add:', await page.evaluate(() => ({
  stored: JSON.parse(localStorage.getItem('raidbound-save-v1')).wishlist,
  icon: document.querySelector('.collect-btn--wish')?.textContent.trim(),
  exchangeBtn: document.querySelector('.collection-exchange-btn')?.textContent.trim(),
})));
await page.evaluate(() => document.querySelector('.collection-exchange-btn')?.click());
await sleep(350);
console.log('after exchange:', await page.evaluate(() => ({
  coins: document.querySelector('.nav__right .coin-chip')?.textContent.trim(),
  dust: document.querySelector('.nav__right .dust-chip')?.textContent.trim(),
  toast: document.querySelector('.toast')?.textContent,
})));
// master Ragnaros via injection after reload; we'll do later with replay.

// Deck builder share link button
await clickText('.nav__tab', 'Decks');
await sleep(400);
await clickText('.builder-actions .btn', 'Share');
await sleep(250);
console.log('share modal buttons:', await page.evaluate(() => [...document.querySelectorAll('.deck-code-actions .btn')].map((b) => b.textContent.trim())));
await clickText('.deck-code-actions .btn', 'Done');
await sleep(150);

// Modes: Brawl rotation, Puzzles weekly rush
await clickText('.nav__tab', 'Modes');
await sleep(300);
await clickText('.modes-tab', 'Tavern Brawl');
await sleep(350);
console.log('brawl rotation:', await page.evaluate(() => document.querySelector('.brawl-rotation')?.textContent.replace(/\s+/g, ' ').trim()));
await clickText('.modes-tab', 'Puzzles');
await sleep(350);
console.log('puzzle screen:', await page.evaluate(() => ({
  cards: document.querySelectorAll('.puzzle-card').length,
  weekly: document.querySelector('.weekly-rush-banner')?.textContent.replace(/\s+/g, ' ').trim().slice(0, 140),
})));

// Inject profile history + lastReplay + mastery; reload then Stats
await page.evaluate(() => {
  const p = JSON.parse(localStorage.getItem('raidbound-save-v1'));
  p.mastery = { ...(p.mastery || {}), ragnaros: 10 };
  p.history = [{
    mode:'casual', won:true, turns:5, deckName:'Starter Deck', opponentName:'Hard Elite Raid',
    maxHit:65, deckId:p.decks[0].id, playerType:'fire', opponentType:'frost',
    log:['You lead with Ragnaros.','Ragnaros uses Sulfuras Smash for 70 damage.'],
    timestamp:'2026-12-27T12:00:00Z'
  }];
  const mkPlayer = () => ({ hand:[], deck:[], discard:[], active:null, bench:[], mightAttached:false, attacked:false, spellPlayed:false, retreated:false, bloodlust:false, leaderUsed:false, mulliganUsed:false });
  p.lastReplay = {
    initial: {
      phase:'battle', turn:2, activePlayer:'player', firstPlayer:'player', winner:null, pending:null,
      log:[], logSeq:0, hitSeq:0, lastHit:null,
      rules:{ player:{hpBonus:0,attackBonus:0,startMight:0}, ai:{hpBonus:0,attackBonus:0,startMight:0} },
      terrain:{ player:null, ai:null }, leaders:{player:'ragnaros',ai:'jaina'},
      players:{
        player:{ ...mkPlayer(), active:{ uid:1, cardId:'ragnaros', damage:0, might:0 } },
        ai:{ ...mkPlayer(), active:{ uid:2, cardId:'jaina', damage:0, might:0 } },
      },
    },
    actions:[{ type:'attach', side:'player', bossUid:1 }],
  };
  localStorage.setItem('raidbound-save-v1', JSON.stringify(p));
});
await page.reload({ waitUntil: 'networkidle0' });
await sleep(400);
await clickText('.nav__tab', 'Awards');
await sleep(300);
await clickText('.profile-tab', 'Stats, Cosmetics');
await sleep(350);
console.log('stats display controls:', await page.evaluate(() => ({
  displayLabels: [...document.querySelectorAll('.awards-titles .btn')].map((b) => b.textContent.trim()),
  replayBtn: [...document.querySelectorAll('.btn')].find((b) => b.textContent.includes('Watch Last Replay'))?.textContent.trim(),
})));
// open history row
await page.evaluate(() => document.querySelector('.history-row')?.click());
await sleep(250);
console.log('history detail:', await page.evaluate(() => ({
  detail: document.querySelector('.history-detail')?.textContent.replace(/\s+/g, ' ').trim().slice(0, 120),
})));
// replay viewer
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
await page.evaluate(() => document.querySelector('.replay-modal .modal__head .btn')?.click());
await sleep(200);
// display toggles
await page.evaluate(() => [...document.querySelectorAll('.awards-titles .btn')].find((b) => b.textContent.includes('High Contrast'))?.click());
await sleep(200);
await page.evaluate(() => [...document.querySelectorAll('.awards-titles .btn')].find((b) => b.textContent.includes('Larger Text'))?.click());
await sleep(250);
console.log('display applied:', await page.evaluate(() => ({
  htmlClass: document.documentElement.className,
  stored: JSON.parse(localStorage.getItem('raidbound-save-v1')).settings,
})));
await page.screenshot({ path: '_shots/stats3.png' });

// Update banner
await page.evaluate(() => window.dispatchEvent(new CustomEvent('raidbound:update')));
await sleep(250);
console.log('update banner:', await page.evaluate(() => document.querySelector('.update-banner')?.textContent.replace(/\s+/g, ' ').trim()));

// Deck share URL auto-import
await page.goto('http://localhost:4173/?deck=' + encodeURIComponent('RB1:fyrakk.helya.cenarius.denathrius.algalon.mannoroth.potion.potion.intellect.shadowbolt.bloodlust.molten-core'), { waitUntil: 'networkidle0' });
await sleep(500);
console.log('url deck import modal:', await page.evaluate(() => ({
  title: document.querySelector('.deck-code-modal .modal__title')?.textContent,
  valueStart: document.querySelector('.deck-code-modal textarea')?.value.slice(0, 30),
  tab: document.querySelector('.nav__tab.is-active')?.textContent.trim(),
})));
await page.evaluate(() => document.querySelector('.deck-code-modal .modal__head .btn')?.click());
await sleep(200);

// Mobile bottom nav
await page.setViewport({ width: 390, height: 844 });
await page.goto('http://localhost:4173/', { waitUntil: 'networkidle0' });
await sleep(400);
console.log('mobile bottom nav:', await page.evaluate(() => ({
  display: getComputedStyle(document.querySelector('.bottom-nav')).display,
  topTabsDisplay: getComputedStyle(document.querySelector('.nav__tabs')).display,
  tabs: [...document.querySelectorAll('.bottom-nav__tab')].map((b) => b.textContent.trim()),
  docW: document.documentElement.scrollWidth,
  winW: innerWidth,
})));
await page.screenshot({ path: '_shots/mobile-bottomnav.png' });
console.log('ERRORS:', errors.length ? errors.slice(0, 12) : 'none');
await browser.close();
