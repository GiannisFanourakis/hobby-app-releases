'use strict';
// node tv/nhk-guide.cjs [--dry-run]  (Playwright Chromium, or CHROME_CHANNEL=msedge)
// Read the public programme grid only. The PWA loads this independent of its release.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const MINUTE = 60000, DAY = 1440 * MINUTE, JST = 540 * MINUTE;
const source = 'https://nhkworldpremium.com/ja/schedules';

// Runs in the page. A programme can occupy many rows. row.cells[i] is therefore
// NOT the i-th day. Keep the next empty minute of each dated column.
function readTable() {
  const headers = [...document.querySelectorAll('table.timetable__header.active th.d')];
  const table = document.querySelector('table.timetable__body.active');
  if (!document.querySelector('select')?.value.includes('Tokyo, Japan (JST)') ||
      headers.length !== 7 || table?.rows.length !== 1440) {
    throw Error('Expected a complete seven-day grid in Japan time');
  }
  const days = headers.map(h => ({label: h.innerText.trim(), cells: []}));
  const free = days.map(() => 0);
  for (const row of table.rows) {
    const minute = row.rowIndex;
    for (const cell of row.cells) {
      if (cell.matches('.t')) continue; // left-hand hour labels
      const col = free.indexOf(minute);
      if (col === -1 || cell.colSpan !== 1 || cell.rowSpan < 1 || !cell.matches('.p')) {
        throw Error('Invalid timetable cell at minute ' + minute);
      }
      free[col] += cell.rowSpan;
      const title = cell.querySelector('.title')?.cloneNode(true);
      title?.querySelectorAll('.min').forEach(el => el.remove());
      const text = sel => cell.querySelector(sel)?.textContent.trim() || '';
      days[col].cells.push({
        minute, until: free[col], shown: text('.timetable__min .min'),
        before: text('.title .min'), after: text('.timetable__text > .min'),
        title: title?.textContent.replace(/\s+/gu, ' ').trim() || ''
      });
    }
    if (free.some(n => n <= minute || n > 1440)) throw Error('Incomplete grid at minute ' + minute);
  }
  return days;
}

function label(midnight) {
  const d = new Date(midnight + JST);
  return (d.getUTCMonth() + 1) + '月' + d.getUTCDate() + '日（' + '日月火水木金土'[d.getUTCDay()] + '）';
}

function minutes(value) {
  const parts = /^(\d\d?):([0-5]\d)$/.exec(value.replace(/^（|）$/gu, ''));
  assert(parts && Number(parts[1]) < 24, 'Invalid NHK time: ' + value);
  return Number(parts[1]) * 60 + Number(parts[2]);
}

function parseGuide(days, now) {
  // The headings have no year. Anchor on the actual JST date and then verify
  // every date and weekday, including weeks spanning December and January.
  const today = Math.floor((now + JST) / DAY) * DAY - JST;
  const index = days.slice(0, 7).findIndex(d => d.label === label(today));
  assert(index >= 0, 'NHK current week does not include today in Japan');
  const first = today - index * DAY;
  const entries = [];
  let gapMinutes = 0;
  days.forEach(({label: heading, cells}, i) => {
    const midnight = first + i * DAY;
    assert.equal(heading, label(midnight), 'Unexpected date or weekday: ' + heading);
    for (const {minute, until, shown, before, after, title} of cells) {
      if (!title) {
        gapMinutes += until - minute;
        continue; // never extend a programme into an empty slot
      }
      let start = midnight + minute * MINUTE, end = midnight + until * MINUTE;
      if (before) {
        assert(minute === 0 && !shown, 'Unexpected carry-over time');
        start = midnight - DAY + minutes(before) * MINUTE;
      } else {
        assert.equal(minutes(shown), minute, 'Mismatch between time and grid row');
      }
      if (after) {
        assert.equal(until, 1440, 'Unexpected overnight end time');
        end += minutes(after) * MINUTE;
      }
      const last = entries.at(-1);
      // Midnight continuations repeat the full start/end pair on adjacent days.
      if (before && last?.start === start && last.end === end && last.title === title) continue;
      assert(Number.isSafeInteger(start) && Number.isSafeInteger(end) && end > start &&
        (!last || start >= last.end), 'Invalid or overlapping programme: ' + heading + ' ' + title);
      entries.push({start, end, title});
    }
  });
  assert(entries.length && entries[0].start <= now && entries.at(-1).end > now, 'Stale or empty guide');
  if (gapMinutes) console.warn('NHK has ' + gapMinutes + ' unlisted minutes');
  return {schema: 1, entries};
}

async function fetchGuide() {
  const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
  const browser = await chromium.launch({channel: process.env.CHROME_CHANNEL || undefined, headless: true});
  try {
    const page = await browser.newPage({
      timezoneId: 'Asia/Tokyo', locale: 'ja-JP', viewport: {width: 1600, height: 960}
    });
    await page.goto(source, {waitUntil: 'domcontentloaded'});
    await page.locator('table.timetable__body.this_week.active td.p .title').first().waitFor();
    const days = await page.evaluate(readTable);
    const next = page.locator('.schedules__tab [data-target="this_week"] + li[data-target]');
    if (await next.isVisible()) {
      await next.click();
      await page.locator('table.timetable__body.active:not(.this_week) td.p .title').first().waitFor();
      days.push(...await page.evaluate(readTable));
    }
    return parseGuide(days, Date.now());
  } finally {
    await browser.close();
  }
}

if (require.main === module) {
  fetchGuide().then(guide => {
    const entries = guide.entries;
    if (!process.argv.includes('--dry-run')) {
      fs.writeFileSync(path.join(__dirname, 'nhk-guide.json'), JSON.stringify(guide) + '\n');
    }
    console.log('NHK World Premium:', entries.length, 'programmes',
      new Date(entries[0].start).toISOString(), 'to', new Date(entries.at(-1).end).toISOString());
  }).catch(error => { console.error(error); process.exitCode = 1; });
}
module.exports = {fetchGuide, parseGuide};
