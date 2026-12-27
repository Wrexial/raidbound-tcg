import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import puppeteer from 'puppeteer-core';
const targets = [
  ['rukhmar-world', 'Rukhmar'],
  ['aggregation-of-horrors-world', 'Aggregation of Horrors'],
  ['cragpine-world', 'Cragpine'],
  ['luashal-world', "Lu'ashal"],
  ['predaxas-world', 'Predaxas'],
];
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox','--disable-blink-features=AutomationControlled'] });
const page = await browser.newPage();
await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36');
page.setDefaultTimeout(45000);
const found = {};
for (const [id, name] of targets) {
  try {
    await page.goto('https://www.wowhead.com/search?q=' + encodeURIComponent(name), { waitUntil: 'domcontentloaded' });
    await new Promise((r) => setTimeout(r, 3000));
    const npcs = await page.evaluate(() => [...new Set([...document.querySelectorAll('a[href*="npc="]')].map((a) => a.getAttribute('href')))].slice(0, 6));
    console.log(name, '=> npcs', npcs);
    for (const href of npcs) {
      if (!href.includes('npc=')) continue;
      const url = href.startsWith('http') ? href : 'https://www.wowhead.com' + href;
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      await new Promise((r) => setTimeout(r, 2300));
      const info = await page.evaluate(() => ({
        heading: document.querySelector('h1')?.innerText?.trim(),
        thumbs: [...new Set([...document.querySelectorAll('img')].map((i) => i.currentSrc || i.src).filter((u) => /modelviewer.*webthumbs/.test(u)))],
      }));
      console.log('  ', url, JSON.stringify(info));
      if (info.thumbs.length && info.heading && info.heading.toLowerCase().includes(name.toLowerCase().split(',')[0].toLowerCase().slice(0, 5))) {
        const res = await fetch(info.thumbs[0], { headers: { 'User-Agent': 'RaidboundTCG-fan-project/1.0' } });
        if (res.ok) {
          const tmp = `_wb_${id}.webp`;
          fs.writeFileSync(tmp, Buffer.from(await res.arrayBuffer()));
          execFileSync('magick', [tmp, '-background', '#2a2144', '-alpha', 'remove', '-alpha', 'off', '-resize', '400x400', '-quality', '86', `public/portraits/${id}.jpg`]);
          fs.unlinkSync(tmp);
          found[id] = info.thumbs[0];
          break;
        }
      }
    }
  } catch (e) { console.log(name, 'ERR', e.message); }
}
console.log('FOUND', found);
await browser.close();
