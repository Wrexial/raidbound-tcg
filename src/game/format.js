// ---------------------------------------------------------------------------
// Raidbound TCG — human-friendly date and week labels
// ---------------------------------------------------------------------------

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/** Convert a YYYY-MM-DD key to e.g. "Tue, Dec 29". Falls back to the key. */
export function formatDateKey(key) {
  if (!key || typeof key !== 'string') return '';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!match) return key;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12);
  if (Number.isNaN(date.getTime())) return key;
  return `${WEEKDAYS[date.getDay()]}, ${MONTHS[date.getMonth()]} ${date.getDate()}`;
}

/** Convert an ISO week key (YYYY-Www) to e.g. "Week 53 · Dec 28 – Jan 3". */
export function formatWeekKey(key) {
  if (!key || typeof key !== 'string') return '';
  const match = /^(\d{4})-W(\d{2})$/.exec(key);
  if (!match) return key;
  const year = Number(match[1]);
  const week = Number(match[2]);
  if (!Number.isFinite(year) || !Number.isFinite(week)) return key;

  // ISO week 1 always contains January 4th; find its Monday in UTC.
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const jan4Day = jan4.getUTCDay() || 7;
  const week1Monday = new Date(jan4.getTime() - (jan4Day - 1) * 86400000);
  const start = new Date(week1Monday.getTime() + (week - 1) * 7 * 86400000);
  const end = new Date(start.getTime() + 6 * 86400000);

  const startLabel = `${MONTHS[start.getUTCMonth()]} ${start.getUTCDate()}`;
  const endLabel = `${MONTHS[end.getUTCMonth()]} ${end.getUTCDate()}`;
  return `Week ${week} · ${startLabel} – ${endLabel}`;
}

/** Short week label without the date range, e.g. "Week 53". */
export function formatWeekShort(key) {
  const match = /^(\d{4})-W(\d{2})$/.exec(String(key || ''));
  return match ? `Week ${Number(match[2])}` : String(key || '');
}
