// ---------------------------------------------------------------------------
// Browser smoke test — starts Vite preview + headless Chrome/Edge via CDP.
// Requires a prior `npm run build`; run with `npm run smoke`.
// ---------------------------------------------------------------------------
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const PORT = Number(process.env.SMOKE_PORT || 4173);
const DEBUG_PORT = Number(process.env.SMOKE_DEBUG_PORT || 9333);
const BASE = `http://127.0.0.1:${PORT}`;

const BROWSER_CANDIDATES = [
  process.env.CHROME_PATH,
  process.env.BROWSER_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor(fn, timeoutMs, label) {
  const deadline = Date.now() + timeoutMs;
  let lastError = null;
  while (Date.now() < deadline) {
    try {
      const value = await fn();
      if (value) return value;
    } catch (err) {
      lastError = err;
    }
    await sleep(120);
  }
  throw new Error(`Timed out waiting for ${label}${lastError ? `: ${lastError.message}` : ''}`);
}

function createCdp(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    const pending = new Map();
    const events = [];
    let nextId = 0;
    ws.addEventListener('open', () => {
      const send = (method, params = {}) =>
        new Promise((res, rej) => {
          const id = ++nextId;
          pending.set(id, { resolve: res, reject: rej });
          ws.send(JSON.stringify({ id, method, params }));
        });
      const evaluate = async (expression) => {
        const out = await send('Runtime.evaluate', {
          expression,
          returnByValue: true,
          awaitPromise: true,
        });
        if (out.exceptionDetails) {
          throw new Error(out.exceptionDetails.exception?.description || out.exceptionDetails.text);
        }
        return out.result?.value;
      };
      resolve({
        send,
        evaluate,
        events,
        close: () => ws.close(),
      });
    });
    ws.addEventListener('message', (event) => {
      let msg;
      try {
        msg = JSON.parse(typeof event.data === 'string' ? event.data : String(event.data));
      } catch {
        return;
      }
      if (msg.id && pending.has(msg.id)) {
        const { resolve: res, reject: rej } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) rej(new Error(msg.error.message || 'CDP command failed'));
        else res(msg.result);
      } else if (msg.method) {
        events.push(msg);
      }
    });
    ws.addEventListener('error', () => reject(new Error('Could not connect to browser CDP.')));
  });
}

async function main() {
  if (!existsSync(path.join(ROOT, 'dist', 'index.html'))) {
    throw new Error('dist/index.html is missing — run `npm run build` first.');
  }
  const browserPath = BROWSER_CANDIDATES.find((p) => existsSync(p));
  if (!browserPath) {
    throw new Error('No Chrome/Edge browser found. Set CHROME_PATH to run browser smoke tests.');
  }

  const userDataDir = mkdtempSync(path.join(os.tmpdir(), 'raidbound-smoke-'));
  const preview = spawn(
    process.execPath,
    [path.join(ROOT, 'node_modules/vite/bin/vite.js'), 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'],
    { cwd: ROOT, stdio: 'ignore' },
  );
  let browser = null;
  let cdp = null;
  try {
    await waitFor(async () => (await fetch(BASE)).ok, 15000, 'Vite preview server');
    const offlineRes = await fetch(`${BASE}/offline.html`);
    if (!offlineRes.ok) throw new Error('offline.html was not served');
    browser = spawn(
      browserPath,
      [
        '--headless=new',
        '--disable-gpu',
        '--no-sandbox',
        '--no-first-run',
        '--no-default-browser-check',
        '--disable-extensions',
        '--disable-background-networking',
        '--mute-audio',
        `--remote-debugging-port=${DEBUG_PORT}`,
        `--user-data-dir=${userDataDir}`,
        'about:blank',
      ],
      { stdio: 'ignore' },
    );
    await waitFor(
      async () => {
        const res = await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/version`);
        return res.ok;
      },
      15000,
      'browser debug endpoint',
    );
    const targetRes = await fetch(
      `http://127.0.0.1:${DEBUG_PORT}/json/new?${encodeURIComponent(`${BASE}/`)}`,
      { method: 'PUT' },
    );
    const target = await targetRes.json();
    cdp = await createCdp(target.webSocketDebuggerUrl);
    await cdp.send('Runtime.enable');
    await cdp.send('Page.enable');
    await cdp.send('Log.enable');

    const waitForApp = async () => {
      await waitFor(
        async () =>
          cdp.evaluate(
            `document.readyState === 'complete' && !!document.querySelector('.nav__brand') && !!document.querySelector('.menu__title')`,
          ),
        15000,
        'Raidbound app shell',
      );
    };
    // First run: the guided tutorial battle opens immediately (before the app shell).
    await waitFor(
      async () => cdp.evaluate(`!!document.querySelector('.guided-battle')`),
      15000,
      'first-run guided tutorial battle',
    );
    const firstRunGuided = await cdp.evaluate(
      `!!document.querySelector('.guided-battle') && !document.querySelector('.nav__brand')`,
    );
    const exitedGuided = await cdp.evaluate(`(() => {
      const btn = [...document.querySelectorAll('.guided-battle .topbar__actions .btn')].find((b) => b.textContent.includes('Enter the Raid'));
      if (!btn) return false;
      btn.click();
      return true;
    })()`);
    await waitFor(
      async () => cdp.evaluate(`!!document.querySelector('.tutorial-modal')`),
      8000,
      'post-tutorial recap modal',
    );
    const recap = await cdp.evaluate(`(() => {
      const modal = document.querySelector('.tutorial-modal');
      const title = modal?.querySelector('.modal__title')?.textContent || '';
      return { titleOk: /Ready to Raid/i.test(title), hasStart: !!modal?.querySelector('.btn--primary') };
    })()`);
    await cdp.evaluate(
      `(() => { const btn = document.querySelector('.tutorial-modal .btn--primary'); if (btn) btn.click(); return true; })()`,
    );
    await sleep(200);
    await waitForApp();

    const checks = [];
    const check = (name, ok, detail = '') => {
      checks.push({ name, ok: !!ok, detail });
      if (!ok) console.error(`✖ ${name}${detail ? ` — ${detail}` : ''}`);
      else console.log(`✓ ${name}`);
    };
    const clickSection = async (sectionLabel) => {
      const clicked = await cdp.evaluate(`(() => {
        const btn = [...document.querySelectorAll('.nav__section-btn')].find((b) => b.textContent.includes(${JSON.stringify(sectionLabel)}));
        if (!btn) return false;
        btn.click();
        return true;
      })()`);
      if (!clicked) throw new Error(`Nav section not found: ${sectionLabel}`);
    };
    const clickMenu = async (sectionLabel, itemLabel) => {
      const opened = await cdp.evaluate(`(() => {
        const btn = [...document.querySelectorAll('.nav__section-btn')].find((b) => b.textContent.includes(${JSON.stringify(sectionLabel)}));
        if (!btn) return false;
        btn.click();
        return true;
      })()`);
      if (!opened) throw new Error(`Nav section not found: ${sectionLabel}`);
      await sleep(120);
      const clicked = await cdp.evaluate(`(() => {
        const item = [...document.querySelectorAll('.nav__menu-item')].find((b) => b.textContent.includes(${JSON.stringify(itemLabel)}));
        if (!item) return false;
        item.click();
        return true;
      })()`);
      if (!clicked) throw new Error(`Nav item not found: ${itemLabel}`);
    };

    check(
      'First run opens the guided tutorial battle immediately',
      firstRunGuided && exitedGuided,
    );
    check(
      'Short recap modal appears after the tutorial and dismisses',
      recap.titleOk &&
        recap.hasStart &&
        (await cdp.evaluate(`!document.querySelector('.tutorial-modal')`)),
    );
    check(
      'Battle hub renders',
      await cdp.evaluate(`document.querySelector('.menu__title')?.textContent.includes('Raidbound')`),
    );
    check(
      'Cloud sync chip visible',
      await cdp.evaluate(`!!document.querySelector('.nav .sync-chip')`),
    );
    check(
      'Skip link and main landmark present',
      await cdp.evaluate(`!!document.querySelector('.skip-link') && !!document.querySelector('#main-content')`),
    );

    await clickMenu('Collection', 'Decks');
    await waitFor(() => cdp.evaluate(`!!document.querySelector('.analysis-hands')`), 8000, 'Deck Builder opening-hand simulator');
    check(
      'Deck Builder opening-hand simulator renders stats + samples',
      await cdp.evaluate(
        `!!document.querySelector('.analysis-hands__stats') && document.querySelectorAll('.analysis-hands__sample').length >= 1`,
      ),
    );
    const dupClicked = await cdp.evaluate(`(() => {
      const btn = [...document.querySelectorAll('.builder-actions button')].find((b) => b.textContent.trim() === 'Duplicate');
      if (!btn) return false;
      btn.click();
      return true;
    })()`);
    await sleep(250);
    check(
      'Deck Duplicate button creates a copy',
      dupClicked && (await cdp.evaluate(`document.querySelector('.builder-actions') && !!document.querySelector('.toast')`)),
    );

    const deckLab = await cdp.evaluate(`(() => {
      const search = [...document.querySelectorAll('.builder input[type="search"]')].some((i) => i.placeholder.includes('Search cards'));
      const lab = !!document.querySelector('.analysis-matchup');
      const btn = [...document.querySelectorAll('.analysis-matchup button')].find((b) => b.textContent.includes('Simulate'));
      if (btn) btn.click();
      return { search, lab, clicked: !!btn };
    })()`);
    await waitFor(() => cdp.evaluate(`!!document.querySelector('.analysis-matchup__result')`), 10000, 'Matchup Lab result');
    check(
      'Deck Builder card search + Matchup Lab simulation work',
      deckLab.search && deckLab.lab && deckLab.clicked,
    );

    await clickMenu('Collection', 'Cards');
    await waitFor(() => cdp.evaluate(`!!document.querySelector('.collection-screen')`), 8000, 'Collection screen');
    check(
      'Collection has Owned/Missing filters and owned sort',
      await cdp.evaluate(`(() => {
        const text = document.querySelector('.collection-screen')?.textContent || '';
        const sort = [...document.querySelectorAll('.collection-select')].some((s) => [...s.options].some((o) => o.value === 'ownedDesc'));
        return text.includes('✓ Owned') && text.includes('Missing') && sort;
      })()`),
    );

    const collectionExtras = await cdp.evaluate(`(() => {
      const rarityRows = document.querySelectorAll('.collection-rarity__row').length;
      const initialBossCards = document.querySelectorAll('.collection-grid .col-card').length;
      const hasLoadMore = !!document.querySelector('.collection-sentinel');
      const kindButtons = [...document.querySelectorAll('.kind-filter button')];
      const spellsBtn = kindButtons.find((b) => b.textContent.trim() === 'Spells');
      if (spellsBtn) spellsBtn.click();
      const hasMastered = [...document.querySelectorAll('.collection-toolbar .filter-chip')].some((b) => b.textContent.includes('Mastered'));
      const hasSort = [...document.querySelectorAll('.collection-select')].some((s) => [...s.options].some((o) => o.value === 'rarity'));
      return { rarityRows, hasKindFilter: kindButtons.length >= 4, hasMastered, hasSort, initialBossCards, hasLoadMore };
    })()`);
    await sleep(250);
    const spellsOnly = await cdp.evaluate(`(() => {
      const result = !document.querySelector('.collection-grid') && !!document.querySelector('.spell-grid');
      const allBtn = [...document.querySelectorAll('.kind-filter button')].find((b) => b.textContent.trim() === 'All cards');
      if (allBtn) allBtn.click();
      return result;
    })()`);
    await sleep(200);
    check(
      'Collection rarity breakdown + card-kind filter work',
      collectionExtras.rarityRows === 4 && collectionExtras.hasKindFilter && collectionExtras.hasMastered && collectionExtras.hasSort && collectionExtras.initialBossCards > 0 && collectionExtras.initialBossCards <= 60 && collectionExtras.hasLoadMore && spellsOnly,
    );

    await sleep(200);
    const beforeAutoLoad = await cdp.evaluate(`document.querySelectorAll('.collection-grid .col-card').length`);
    await cdp.evaluate(`(() => {
      const sentinel = document.querySelector('.collection-sentinel');
      if (sentinel) sentinel.scrollIntoView({ block: 'center' });
      return !!sentinel;
    })()`);
    await sleep(500);
    const afterAutoLoad = await cdp.evaluate(`document.querySelectorAll('.collection-grid .col-card').length`);
    check(
      'Collection infinite scroll loads the next batch automatically',
      afterAutoLoad > beforeAutoLoad,
    );

    // Legendary foil treatment check in Collection.
    await cdp.evaluate(`(() => {
      const sel = [...document.querySelectorAll('.collection-select')].find((s) =>
        [...s.options].some((o) => o.value === 'legendary'),
      );
      if (!sel) return false;
      const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
      setter.call(sel, 'legendary');
      sel.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    })()`);
    await sleep(250);
    const legendaryCards = await cdp.evaluate(`(() => {
      const cards = [...document.querySelectorAll('.col-card.is-legendary')];
      if (!cards.length) return 0;
      cards[0].click();
      return cards.length;
    })()`);
    await sleep(200);
    check(
      'Legendary cards render foil treatment in Collection + preview',
      legendaryCards > 0 && (await cdp.evaluate(`!!document.querySelector('.builder-preview-card .card--legendary .card__foil')`)),
    );

    await clickSection('Packs');
    await waitFor(() => cdp.evaluate(`!!document.querySelector('.packs-screen')`), 8000, 'Packs screen');
    check(
      'Packs screen shows weekly quests, login calendar, claim-all and pity meter',
      await cdp.evaluate(`!!document.querySelector('.weekly-panel') && !!document.querySelector('.pity-meter') && document.querySelectorAll('.quest-claim-all').length >= 2 && document.querySelectorAll('.login-day').length === 7 && document.body.textContent.includes('Login streak')`),
    );

    const openPackClicked = await cdp.evaluate(`(() => {
      const btn = [...document.querySelectorAll('.pack-zone__buttons button')].find((b) => b.textContent.includes('Open Pack'));
      if (!btn) return false;
      btn.click();
      return true;
    })()`);
    await waitFor(() => cdp.evaluate(`!!document.querySelector('.pack-open')`), 8000, 'Pack reveal');
    await cdp.evaluate(`document.querySelector('.pack-skip-btn')?.click(); true`);
    await sleep(250);
    const packCardsOk = await cdp.evaluate(`(() => {
      const slots = document.querySelectorAll('.pack-reveal .pack-slot').length;
      const inners = [...document.querySelectorAll('.pack-card__inner')];
      const backs = [...document.querySelectorAll('.pack-card__back')];
      const flatFilter = inners.some((el) => getComputedStyle(el).filter !== 'none');
      const hiddenBack = backs.every((el) => getComputedStyle(el).backfaceVisibility === 'hidden');
      return slots === 10 && !flatFilter && hiddenBack;
    })()`);
    check(
      'Pack reveal shows 10 cards with proper 3D faces (no flat filter artifact)',
      openPackClicked && packCardsOk,
    );

    await clickMenu('Collection', 'Trade Post');
    await waitFor(() => cdp.evaluate(`!!document.querySelector('.trade-screen')`), 8000, 'Trade Post');
    check(
      'Trade Post renders create / redeem / caravan panels',
      await cdp.evaluate(`!!document.querySelector('.trade-panel') && document.body.textContent.includes('Trade Caravan')`),
    );

    await clickMenu('Multiplayer', 'PvP Duel');
    await waitFor(() => cdp.evaluate(`!!document.querySelector('.pvp-screen')`), 8000, 'PvP Duel screen');
    check(
      'PvP Duel screen renders from nav menu',
      await cdp.evaluate(`document.body.textContent.includes('PvP Duel') && !!document.querySelector('.pvp-screen')`),
    );

    await clickMenu('Collection', 'Awards');
    await waitFor(() => cdp.evaluate(`!!document.querySelector('.awards-screen .ach-toolbar')`), 8000, 'Awards screen');
    check(
      'Awards screen renders achievement filters and Claim All',
      await cdp.evaluate(`!!document.querySelector('.ach-toolbar') && [...document.querySelectorAll('.ach-toolbar button')].some((b) => b.textContent.includes('Claim All Ready'))`),
    );

    // Mobile viewport layout smoke check.
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 390,
      height: 844,
      deviceScaleFactor: 1,
      mobile: true,
    });
    const mobileOpened = await cdp.evaluate(`(() => {
      const btn = [...document.querySelectorAll('.bottom-nav__tab')].find((b) => b.textContent.includes('Battle'));
      if (!btn) return false;
      btn.click();
      return true;
    })()`);
    await sleep(150);
    const mobileQuickBattle = await cdp.evaluate(`(() => {
      const item = [...document.querySelectorAll('.mobile-menu .nav__menu-item')].find((b) => b.textContent.includes('Quick Battle'));
      if (!item) return false;
      item.click();
      return true;
    })()`);
    await sleep(300);
    check(
      'Mobile bottom nav visible with no horizontal overflow',
      mobileOpened &&
        mobileQuickBattle &&
        (await cdp.evaluate(`(() => {
          const nav = document.querySelector('.bottom-nav');
          const vis = nav && getComputedStyle(nav).display !== 'none';
          const overflow = document.documentElement.scrollWidth <= window.innerWidth + 2;
          return vis && overflow;
        })()`)),
    );

    const exceptions = cdp.events.filter((e) => e.method === 'Runtime.exceptionThrown');
    check('No uncaught page exceptions', exceptions.length === 0, exceptions.map((e) => e.params?.exceptionDetails?.text).join('; '));
    check(
      'Error boundary not triggered',
      await cdp.evaluate(`!document.querySelector('.error-boundary')`),
    );

    const failed = checks.filter((c) => !c.ok);
    console.log(`\nBrowser smoke: ${checks.length - failed.length}/${checks.length} checks passed.`);
    if (failed.length > 0) process.exitCode = 1;
  } finally {
    try {
      cdp?.close();
    } catch {}
    try {
      browser?.kill();
    } catch {}
    try {
      preview.kill();
    } catch {}
    await sleep(300);
    if (process.platform === 'win32') {
      try {
        if (browser?.pid) {
          spawn('taskkill', ['/pid', String(browser.pid), '/T', '/F'], { stdio: 'ignore' });
        }
        if (preview?.pid) {
          spawn('taskkill', ['/pid', String(preview.pid), '/T', '/F'], { stdio: 'ignore' });
        }
      } catch {}
    }
    try {
      rmSync(userDataDir, { recursive: true, force: true });
    } catch {}
  }
}

main().catch((err) => {
  console.error(`Browser smoke failed: ${err.message}`);
  process.exit(1);
});
