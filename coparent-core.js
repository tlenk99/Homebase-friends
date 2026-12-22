/* Homebase co-parenting: everything the screens need that isn't a screen (docs/COPARENT.md is the contract).
 * Dates, nights, repeats, money, checks on what people type, and CP.store, a thin live layer over the db API.
 * No page code in here. Exposes CP on window, and on globalThis for the tests.
 *   Dates are 'YYYY-MM-DD', times 'HH:MM' (24 h), money is whole cents, a side is 'a' or 'b'.
 *   `st` below is the store's state, or any object with the same parts: { settings, nights, holidays, handoffs, … }.
 */
(function () {
'use strict';

/* ---------- dates: plain day numbers, so time zones and clock changes can't move them ---------- */
const pad = n => String(n).padStart(2, '0');
const ymd = (y, m, d) => `${String(y).padStart(4, '0')}-${pad(m)}-${pad(d)}`;
const parts = s => s.split('-').map(Number);
const dayNo = s => { const [y, m, d] = parts(s); return Math.round(Date.UTC(y, m - 1, d) / 864e5); };
const fromNo = n => { const t = new Date(n * 864e5); return ymd(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()); };
const mod = (n, k) => ((n % k) + k) % k;
const daysInMonth = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const isDate = s => { if (typeof s !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(s)) return false; const [y, m, d] = parts(s); return y > 1899 && m > 0 && m < 13 && d > 0 && d <= daysInMonth(y, m); };
const isTime = s => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
const addDays = (s, n) => fromNo(dayNo(s) + n);
const daysBetween = (a, b) => dayNo(b) - dayNo(a);
const weekday = s => mod(dayNo(s) + 4, 7);                       // 0 is Sunday
const weekNo = s => Math.floor((dayNo(s) + 3) / 7);              // weeks start on Monday, so a Saturday and Sunday stay together
/** The same day k months on, or the last day of a month that is too short. */
const addMonths = (s, k) => { const [y, m, d] = parts(s), t = y * 12 + m - 1 + k, Y = Math.floor(t / 12), M = mod(t, 12) + 1; return ymd(Y, M, Math.min(d, daysInMonth(Y, M))); };
const addYears = (s, k) => addMonths(s, k * 12);
const monthOf = s => s.slice(0, 7);
const monthStart = ym => ym.slice(0, 7) + '-01';
const monthEnd = ym => { const [y, m] = parts(ym); return ymd(y, m, daysInMonth(y, m)); };
const datesIn = (from, to) => { const out = []; for (let n = dayNo(from), z = dayNo(to); n <= z; n++) out.push(fromNo(n)); return out; };
const today = (now = new Date()) => ymd(now.getFullYear(), now.getMonth() + 1, now.getDate());
const nowTime = (now = new Date()) => pad(now.getHours()) + ':' + pad(now.getMinutes());
const age = (birthday, on = today()) => { const [y, m, d] = parts(birthday), [Y, M, D] = parts(on); return Y - y - (M < m || (M === m && D < d) ? 1 : 0); };

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const monDay = s => { const [, m, d] = parts(s); return MONTHS[m - 1].slice(0, 3) + ' ' + d; };
/** "Tue, Jan 12", with the year added when `on` is given and it's a different one. */
const fmtDay = (s, on) => DAYS[weekday(s)].slice(0, 3) + ', ' + monDay(s) + (on && on.slice(0, 4) !== s.slice(0, 4) && Math.abs(daysBetween(on, s)) > 180 ? ', ' + s.slice(0, 4) : '');
const fmtMonth = s => { const [y, m] = parts(s); return MONTHS[m - 1] + ' ' + y; };
const fmtRange = (a, b) => a === b ? monDay(a) : monthOf(a) === monthOf(b) ? `${monDay(a)} to ${parts(b)[2]}` : `${monDay(a)} to ${monDay(b)}`;
/** "3:30 PM" */
const fmtTime = t => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${pad(m)} ${h < 12 ? 'AM' : 'PM'}`; };
/** For sentences: "3:30", "6", "7 AM", "noon". Mornings keep their AM so 7 is never a guess. */
const sayTime = t => {
  if (t === '12:00') return 'noon';
  if (t === '00:00') return 'midnight';
  const [h, m] = t.split(':').map(Number);
  return (h % 12 || 12) + (m ? ':' + pad(m) : '') + (h < 12 ? ' AM' : '');
};
/** "today", "tomorrow", "yesterday", "Friday" within the week, else "Tue, Jan 12". */
const relDay = (s, on = today()) => {
  const n = daysBetween(on, s);
  return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n === -1 ? 'yesterday' : n > 1 && n < 7 ? DAYS[weekday(s)] : fmtDay(s, on);
};
/** "Until Friday at 3:30" */
const untilText = (h, on = today()) => h ? `Until ${relDay(h.date, on)}${h.time ? ' at ' + sayTime(h.time) : ''}` : '';
/** When a message was sent, short: "3:30 PM", "Yesterday", "Dec 3". */
const fmtWhen = (iso, now = new Date()) => {
  const at = new Date(iso), d = today(at), n = daysBetween(d, today(now));
  return n <= 0 ? fmtTime(nowTime(at)) : n === 1 ? 'Yesterday' : n < 7 ? DAYS[weekday(d)] : monDay(d);
};
const listWords = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
const mins = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };

/* ---------- people ---------- */
const other = side => side === 'a' ? 'b' : side === 'b' ? 'a' : null;
/** A parent's name, or "You" for the person looking (pass { plain: true } for the name itself). */
function nameOf(st, side, { plain } = {}) {
  if (!plain && st.me && st.me.role !== 'kid' && st.me.side === side) return 'You';
  const n = (st.names && st.names[side]) || (st.settings && st.settings.names && st.settings.names[side]);   // their own name first
  return n || (side === 'a' ? 'Parent 1' : 'Parent 2');
}
const kidName = (st, id) => { const k = (st.kids || []).find(x => x.id === id); return k ? k.name : ''; };

/* ---------- nights ---------- */
const PATTERNS = {
  2255: { name: '2-2-5-5', days: 'aabbaaaaabbbbb', about: 'Two nights each, then five nights each. The same weekdays every week.' },
  223: { name: '2-2-3', days: 'aabbaaabbaabbb', about: 'Two, two, then a three night weekend that switches every week.' },
  week: { name: 'Week on, week off', days: 'aaaaaaabbbbbbb', about: 'Seven nights with one parent, then seven with the other.' },
  eow: { name: 'Every other weekend', days: 'aaaabbaaaaaaaa', about: 'Mostly one home, with Friday and Saturday night at the other every second week.' },
};
/** A pattern ready to save. `first` is who starts (for every other weekend: who has the kids most). */
function makePattern(kind, start, first = 'a', days) {
  let s = kind === 'custom' ? String(days || '') : PATTERNS[kind].days;
  if (kind === 'eow') { const fri = mod(5 - weekday(start), 7); s = Array.from({ length: 14 }, (x, i) => i === fri || i === fri + 1 ? 'b' : 'a').join(''); }
  if (first === 'b' && kind !== 'custom') s = [...s].map(other).join('');
  return { kind, days: s, start };
}
const patternSide = (p, date) => p && p.days && p.start ? p.days[mod(daysBetween(p.start, date), p.days.length)] : null;
/** The pattern that counts on a date: each one from its own start until the next one's. Before them all, the first. */
function patternOn(settings, date) {
  const all = [...((settings && settings.past) || []), settings && settings.pattern].filter(p => p && p.start);
  return all.filter(p => p.start <= date).pop() || all[0] || null;
}
/** { pattern, past } after a change: the old one is kept for the nights it covered. Any that would start on or after the new one go. */
function changePattern(settings, pattern) {
  const { past = [], pattern: old } = settings || {};
  return { pattern, past: [...(past || []), old].filter(p => p && p.start < pattern.start) };
}

/** Who has a holiday on this date, or null if the date isn't in it. "alternate" comes back every year. */
function holidaySide(h, date) {
  const first = h.firstYearSide || 'a';
  if (h.side !== 'alternate') {
    if (date < h.from || date > h.to) return null;
    if (h.side !== 'split') return h.side;
    const n = daysBetween(h.from, h.to) + 1;                      // an odd night goes to the first half
    return daysBetween(h.from, date) < Math.ceil(n / 2) ? first : other(first);
  }
  const y0 = parts(h.from)[0], base = h.year || y0, y = parts(date)[0];
  for (const year of [y, y - 1]) {                                // y - 1: a break that runs over New Year
    if (year < Math.min(base, y0)) continue;
    if (date >= addYears(h.from, year - y0) && date <= addYears(h.to, year - y0)) return mod(year - base, 2) ? other(first) : first;
  }
  return null;
}
/** The holiday that counts on a date. When two cover it, the shorter one wins. */
function holidayOn(st, date) {
  return (st.holidays || []).map(h => ({ h, side: holidaySide(h, date), n: daysBetween(h.from, h.to) })).filter(x => x.side)
    .sort((x, y) => x.n - y.n || (String(x.h.id) < String(y.h.id) ? -1 : 1)).map(x => ({ ...x.h, side: x.side }))[0] || null;
}
/** One night: { date, side, why: 'set'|'swap'|'holiday'|'pattern'|null, name?, note? }. side is null with no schedule yet. */
function nightOn(st, date) {
  const n = st.nights && st.nights[date];
  if (n && n.side) return { date, side: n.side, why: n.why || 'set', ...(n.note ? { note: n.note } : {}) };
  const h = holidayOn(st, date);
  if (h) return { date, side: h.side, why: 'holiday', name: h.name };
  const side = patternSide(patternOn(st.settings, date), date);
  return { date, side, why: side ? 'pattern' : null };
}
const sideOn = (st, date) => nightOn(st, date).side;
const range = (st, from, n) => Array.from({ length: n }, (x, i) => nightOn(st, addDays(from, i)));

const DEFAULT_HANDOFF = '15:30';                                  // only used to decide who has the kids in the daytime
function handoffInfo(st, date) {
  const usual = (st.settings && st.settings.handoff) || {}, own = (st.handoffs && st.handoffs[date]) || {};
  return { time: own.time || usual.time || null, place: own.place || usual.place || null };
}
/** The hand-off on a date, or null: { date, time, place, from, to }. It happens on the day the new side's first night starts. */
function handoffOn(st, date) {
  const before = nightOn(st, addDays(date, -1)), from = before.side, to = sideOn(st, date), p = patternOn(st.settings, date);
  // The day the first schedule ever starts: nobody said where the kids slept the night before, so don't make up a hand-off.
  if (before.why === 'pattern' && p && p.start === date && patternOn(st.settings, before.date) === p) return null;
  return from && to && from !== to ? { date, ...handoffInfo(st, date), from, to } : null;
}
/** The night that counts at a clock time: until the hand-off, the kids are still where they slept. */
function nightAt(st, date, time) {
  const h = time ? handoffOn(st, date) : null;
  return h && time < (h.time || DEFAULT_HANDOFF) ? addDays(date, -1) : date;
}
const sideAt = (st, date, time) => sideOn(st, nightAt(st, date, time));
const LOOK = 400;                                                 // days to search before saying "no hand-off"
function nextHandoff(st, date = today(), time) {
  for (let i = 0; i < LOOK; i++) {
    const h = handoffOn(st, addDays(date, i));
    if (h && (i > 0 || !time || time < (h.time || DEFAULT_HANDOFF))) return h;
  }
  return null;
}
/** The run of nights around a moment: { side, from, to, nights, left, handoff }. `left` counts the nights still to come. */
function stretch(st, date = today(), time) {
  const at = nightAt(st, date, time), side = sideOn(st, at);
  if (!side) return null;
  let from = at, to = at;
  for (let i = 0; i < LOOK && sideOn(st, addDays(from, -1)) === side; i++) from = addDays(from, -1);
  for (let i = 0; i < LOOK && sideOn(st, addDays(to, 1)) === side; i++) to = addDays(to, 1);
  return { side, from, to, nights: daysBetween(from, to) + 1, left: Math.max(0, daysBetween(date, to) + 1), handoff: nextHandoff(st, date, time) };
}
function count(st, from, to) {
  const out = { a: 0, b: 0, none: 0 };
  for (const d of datesIn(from, to)) out[sideOn(st, d) || 'none']++;
  return out;
}
const countMonth = (st, ym) => count(st, monthStart(ym), monthEnd(ym));
const countYear = (st, y) => count(st, `${y}-01-01`, `${y}-12-31`);
/** The two week rail: runs of nights with one side, { side, from, to, nights, at } where `at` is the offset in days. */
function rail(st, from = today(), n = 14) {
  const out = [];
  range(st, from, n).forEach((x, i) => {
    const last = out[out.length - 1];
    if (last && last.side === x.side) { last.to = x.date; last.nights++; } else out.push({ side: x.side, from: x.date, to: x.date, nights: 1, at: i });
  });
  return out;
}
const nightsWord = n => n === 1 ? '1 night' : n + ' nights';
/** Dates in words, with three or more in a row said as one stretch. */
function sayDates(list) {
  const runs = [];
  for (const d of list) { const r = runs[runs.length - 1]; if (r && addDays(r[r.length - 1], 1) === d) r.push(d); else runs.push([d]); }
  return listWords(runs.flatMap(r => r.length > 2 ? [fmtRange(r[0], r[r.length - 1])] : r.map(d => fmtDay(d))));
}
/** Two versions of the schedule side by side on some dates. Counts cover the whole months they touch. */
function compare(st, next, dates) {
  const all = dates.map(date => ({ date, before: sideOn(st, date), after: sideOn(next, date) }));
  const changes = all.filter(x => x.before !== x.after), same = all.filter(x => x.before === x.after).map(x => x.date);
  const from = monthStart(dates[0]), to = monthEnd(dates[dates.length - 1]);
  const before = count(st, from, to), after = count(next, from, to), diff = { a: after.a - before.a, b: after.b - before.b };
  const got = side => sayDates(changes.filter(x => x.after === side).map(x => x.date));
  const say = side => { const who = nameOf(st, side); return got(side) && `${who} ${who === 'You' ? 'get' : 'gets'} ${got(side)}.`; };
  const up = diff.a > 0 ? 'a' : diff.b > 0 ? 'b' : null, who = up && nameOf(st, up);
  const sum = !changes.length ? 'No nights change.' : diff.a + diff.b ? '' : up ? `${who} ${who === 'You' ? 'have' : 'has'} ${nightsWord(diff[up]).replace(' ', ' more ')} in all.` : 'The number of nights stays the same.';
  return { changes, same, count: { from, to, before, after, diff }, text: [say('a'), say('b'), got(null) && `No one is set for ${got(null)}.`, sum].filter(Boolean).join(' ') };
}
/** What a swap would do, without changing anything. nights = { date: side }. */
function previewSwap(st, nights) {
  const dates = Object.keys(nights || {}).sort();
  if (!dates.length) return { changes: [], same: [], count: null, text: 'Pick the nights to change.' };
  const next = { ...st, nights: { ...st.nights } };
  for (const d of dates) next.nights[d] = { side: nights[d], why: 'swap' };
  return compare(st, next, dates);
}
const changeHoliday = (list, { id, doc }) => [...(list || []).filter(h => h.id !== id), ...(doc ? [{ ...doc, id }] : [])];
/** The dates of a holiday. For one that takes turns, the time it comes round next. */
function holidayDates(h, on) {
  let k = 0;
  if (h.side === 'alternate') while (addYears(h.to, k) < on || parts(h.from)[0] + k < (h.year || 0)) k++;
  return datesIn(addYears(h.from, k), addYears(h.to, k));
}
/** What adding, changing or (doc: null) removing a holiday would do. Same shape as previewSwap. */
function previewHoliday(st, { id, doc }, on = today()) {
  const both = [(st.holidays || []).find(h => h.id === id), doc].filter(Boolean);
  const dates = [...new Set(both.flatMap(h => holidayDates(h, on)))].sort();
  if (!dates.length) return { changes: [], same: [], count: null, text: 'No nights change.' };
  return compare(st, { ...st, holidays: changeHoliday(st.holidays, { id, doc }) }, dates);
}
/** How a new pattern would look: { days: [{ date, side, before, why }], count, before, share: { a, b } in percent }. */
function previewPattern(st, pattern, from = today(), n = 28) {
  const next = { ...st, settings: { ...st.settings, ...changePattern(st.settings, pattern) } };
  const days = range(next, from, n).map(x => ({ ...x, before: sideOn(st, x.date) }));
  const a = [...pattern.days].filter(x => x === 'a').length, pct = Math.round(a / pattern.days.length * 100), to = addDays(from, n - 1);
  return { days, count: count(next, from, to), before: count(st, from, to), share: { a: pct, b: 100 - pct } };
}

/** The preview that fits a request: previewSwap, previewHoliday or previewPattern. */
const previewRequest = (st, s, on = today()) => s.kind === 'pattern' ? previewPattern(st, s.pattern, s.pattern.start > on ? s.pattern.start : on)
  : s.kind === 'holiday' ? previewHoliday(st, s.holiday, on) : previewSwap(st, s.nights);
/** One sentence for a request, whatever its answer: "Jordan asked to add Winter break, Dec 24 to 28." */
function requestText(st, s) {
  const mine = s.by === st.me.id, who = mine ? 'You' : nameOf(st, other(st.me.side), { plain: true });
  if (s.kind === 'pattern') return `${who} asked for a new schedule${PATTERNS[s.pattern.kind] ? ` (${PATTERNS[s.pattern.kind].name})` : ''} from ${fmtDay(s.pattern.start)}.`;
  if (s.kind === 'holiday') {
    const { id, doc } = s.holiday, old = (st.holidays || []).find(h => h.id === id);
    if (!doc) return `${who} asked to remove ${old ? old.name : 'a holiday'}.`;
    return `${who} asked to ${old && s.status === 'asked' ? 'change' : s.status === 'asked' ? 'add' : 'set'} ${doc.name}, ${fmtRange(doc.from, doc.to)}.`;
  }
  return `${who} asked to change ${sayDates(Object.keys(s.nights || {}).sort())}.`;
}

/* ---------- repeats ---------- */
const lower = (a, b) => a < b ? a : b, higher = (a, b) => a > b ? a : b;
/** The dates an event, plan or shift starts on, from..to included. */
function dates(x, from, to) {
  const skip = new Set(x.skip || []), r = x.repeat;
  if (!r || !(r.days || []).length) return x.date >= from && x.date <= to && !skip.has(x.date) ? [x.date] : [];
  const every = r.every || 1, wk = weekNo(x.date);
  const end = r.until ? lower(to, r.until) : to;
  return datesIn(higher(from, x.date), end).filter(d => r.days.includes(weekday(d)) && !skip.has(d) && mod(weekNo(d) - wk, every) === 0);
}
const byTime = (x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0) || ((x.time || '') < (y.time || '') ? -1 : (x.time || '') > (y.time || '') ? 1 : 0);
const spread = (list, from, to, more = () => ({})) => (list || []).flatMap(x => dates(x, from, to).map(date => ({ ...x, first: x.date, date, ...more(x, date) }))).sort(byTime);
/** cp_events over a range. Each one keeps its row, with `date` the day it lands on and `first` the row's own date. */
const expandEvents = (list, from, to) => spread(list, from, to);
/** Plans over a range, like events, with overnight and endDate. A plan that ends earlier than it starts ends the next morning. */
const expandPlans = (list, from, to) => spread(list, from, to, (x, date) => {
  const overnight = !!(x.time && x.end && x.end < x.time);
  return { overnight, endDate: overnight ? addDays(date, 1) : date };
});
/** Shifts over a range: adds time, endDate, overnight and minutes. The same start and end is a full 24 hours. */
const expandWork = (list, from, to) => spread(list, from, to, (x, date) => {
  const overnight = x.end <= x.start;
  return { time: x.start, overnight, endDate: overnight ? addDays(date, 1) : date, minutes: mins(x.end) - mins(x.start) + (overnight ? 1440 : 0) };
});
/** The days a bill is due. Counted from the first one each time, so the 31st stays the 31st after a short month. */
function billDates(b, from, to) {
  if (!b.repeat) return b.due >= from && b.due <= to ? [b.due] : [];
  const out = [], [y, m] = parts(b.due), [Y, M] = parts(from);
  const step = { week: k => addDays(b.due, k * 7), '2week': k => addDays(b.due, k * 14), month: k => addMonths(b.due, k), year: k => addYears(b.due, k) }[b.repeat];
  const jump = { week: daysBetween(b.due, from) / 7, '2week': daysBetween(b.due, from) / 14, month: (Y - y) * 12 + M - m, year: Y - y }[b.repeat];
  for (let k = Math.max(0, Math.floor(jump)); ; k++) { const d = step(k); if (d > to) return out; if (d >= from) out.push(d); }
}
/** Bills over a range, each with its date and state: 'paid', 'auto' (autopay has taken it), 'late' or 'due'. */
const expandBills = (list, from, to, on = today()) => (list || []).flatMap(b => billDates(b, from, to).map(date => ({ ...b, date,
  state: b.paid && b.paid[date] ? 'paid' : b.autopay && date <= on ? 'auto' : date < on ? 'late' : 'due' }))).sort(byTime);
/** A month of bills: { items, total, paid, left, late } in cents. */
function billsMonth(list, ym, on = today()) {
  const items = expandBills(list, monthStart(ym), monthEnd(ym), on), sum = f => items.filter(f).reduce((n, x) => n + x.cents, 0);
  return { items, total: sum(() => true), paid: sum(x => x.state === 'paid' || x.state === 'auto'), left: sum(x => x.state === 'due' || x.state === 'late'), late: sum(x => x.state === 'late') };
}

/* ---------- a person's day ---------- */
/** Is this kid event the viewer's to get to? The driver decides; with no driver, whoever has the kids then. */
function isMine(st, e) {
  const me = st.me || {};
  if (me.role === 'kid') return e.kid === me.kidId;
  return e.driver ? e.driver === me.side : sideAt(st, e.date, e.time) === me.side;
}
/** Minutes from midnight of the day. Something with no end is taken to last an hour. */
const span = x => x.time ? { s: x.carry ? 0 : mins(x.time), e: x.carry ? mins(x.end) : x.overnight ? mins(x.end) + 1440 : x.end ? mins(x.end) : mins(x.time) + 60 } : null;
const startsText = x => x.type === 'work' ? `${/^work$/i.test(x.title) ? 'work' : x.title} starts at ${sayTime(x.time)}` : `${x.title} is at ${sayTime(x.time)}`;
function overlapText(x, y) {
  const until = x.end ? sayTime(x.end) + (x.overnight && !x.carry ? ' the next day' : '') : '';
  const head = x.type === 'work' ? `You work until ${until}` : until ? `${x.title} goes until ${until}` : startsText(x);
  return `${head} and ${startsText(y)}`;
}
/** What clashes among one day's items. Only things that are the viewer's own to do count. */
function overlaps(items) {
  const own = items.filter(x => x.mine && x.time && x.type !== 'bill' && x.type !== 'handoff').map(x => ({ x, ...span(x) })).sort((p, q) => p.s - q.s), out = [];
  own.forEach((p, i) => own.slice(i + 1).forEach(q => { if (q.s < p.e && !(p.x.carry && q.x.carry)) out.push({ a: p.x.key, b: q.x.key, text: overlapText(p.x, q.x) }); }));
  return out;
}
/** Everything on one day for the person looking: { date, night, handoff, items, overlaps }.
 *  Items have type ('event'|'work'|'plan'|'bill'|'handoff'), key, title, time?, end?, mine, and clash (true when something overlaps).
 *  A night shift or late plan from the day before shows up again with carry: true. */
function agenda(st, date, on = today()) {
  const ev = expandEvents(st.events, date, date).map(e => ({ ...e, type: 'event', mine: isMine(st, e) }));
  const own = (list, type) => list.filter(x => x.date === date || (x.overnight && x.end !== '00:00')).map(x => ({ ...x, type, title: x.title || 'Work', mine: true, carry: x.date !== date }));
  const wk = own(expandWork(st.work, addDays(date, -1), date), 'work'), pl = own(expandPlans(st.plans, addDays(date, -1), date), 'plan');
  const bl = expandBills(st.bills, date, date, on).map(b => ({ ...b, type: 'bill', mine: true }));
  const h = handoffOn(st, date), ho = h ? [{ ...h, type: 'handoff', id: date, title: 'Hand-off', mine: true }] : [];
  const items = [...ev, ...wk, ...pl, ...bl, ...ho].map(x => ({ ...x, key: `${x.type}:${x.id}:${x.date}` }));
  const at = x => x.carry ? -1 : x.time ? mins(x.time) : -2;
  items.sort((x, y) => at(x) - at(y) || (x.title < y.title ? -1 : 1));
  const clashes = overlaps(items), hit = new Set(clashes.flatMap(c => [c.a, c.b]));
  items.forEach(x => { x.clash = hit.has(x.key); });
  return { date, night: nightOn(st, date), handoff: h, items, overlaps: clashes };
}
const agendaRange = (st, from, n, on = today()) => Array.from({ length: n }, (x, i) => agenda(st, addDays(from, i), on));
/** Nights the kids are with the other parent. */
const freeNights = (st, from = today(), n = 14, side = st.me && st.me.side) => range(st, from, n).filter(x => x.side && x.side !== side).map(x => x.date);
/** Of those, the ones with nothing of your own between 5 (or the hand-off, if later) and 10 in the evening. */
function freeEvenings(st, from = today(), n = 14) {
  return freeNights(st, from, n).filter(date => {
    const day = agenda(st, date), h = day.handoff, s = Math.max(1020, h && h.time ? mins(h.time) : 0), e = 1320;
    return !day.items.some(x => { const p = x.mine && x.type !== 'bill' && x.type !== 'handoff' && span(x); return p && p.s < e && p.e > s; });
  });
}

/* ---------- money ---------- */
/** Whole cents from what someone typed ("$1,234.5"), or null. */
function toCents(v) {
  const m = String(v == null ? '' : v).trim().replace(/^\$\s*/, '').match(/^(\d{1,3}(?:,\d{3})+|\d+)?(?:\.(\d{0,2}))?$/);
  if (!m || (!m[1] && !m[2])) return null;
  const c = Number((m[1] || '0').replace(/,/g, '')) * 100 + Number((m[2] || '').padEnd(2, '0'));
  return Number.isSafeInteger(c) ? c : null;
}
const fmtMoney = c => { const n = Math.abs(c); return (c < 0 ? '-' : '') + '$' + String(Math.floor(n / 100)).replace(/\B(?=(\d{3})+$)/g, ',') + '.' + pad(n % 100); };
/** Each side's part of a cost. b gets what is left after a, so the two always add up. */
const split = c => { const a = Math.round(c.cents * c.share / 100); return { a, b: c.cents - a }; };
/** { owes: 'a'|'b'|null, to, cents }. `settled` on a cost is only a label: the payment itself is what brings this down. */
function balance(costs, settles) {
  let n = 0;                                                      // what b owes a
  for (const c of costs || []) { const p = split(c); n += c.paidBy === 'a' ? p.b : -p.a; }
  for (const s of settles || []) n += s.from === 'a' ? s.cents : -s.cents;
  return n === 0 ? { owes: null, to: null, cents: 0 } : { owes: n > 0 ? 'b' : 'a', to: n > 0 ? 'a' : 'b', cents: Math.abs(n) };
}
function balanceText(st) {
  const b = balance(st.costs, st.settles);
  if (!b.owes) return "You're all even.";
  const who = nameOf(st, b.owes), to = nameOf(st, b.to);
  return `${who} ${who === 'You' ? 'owe' : 'owes'} ${to === 'You' ? 'you' : to} ${fmtMoney(b.cents)}.`;
}

/* ---------- checking what people type ---------- */
/** Collects a clean document and plain-word problems. Only known fields make it into the document. */
function form(input) {
  const x = input && typeof input === 'object' ? input : {}, doc = {}, errors = {};
  const bad = (f, msg) => { if (!errors[f]) errors[f] = msg; };
  const has = v => v !== undefined && v !== null && v !== '';
  const f = {
    x, doc, bad, has, errors,
    text(k, need, max = 120) {
      const v = has(x[k]) ? String(x[k]).trim() : '';
      if (!v) { if (need) bad(k, need); } else if (v.length > max) bad(k, `That's a bit long. Keep it under ${max} letters.`); else doc[k] = v;
    },
    date(k, need) { if (!has(x[k])) { if (need) bad(k, need); } else if (!isDate(x[k])) bad(k, "That date doesn't look right."); else doc[k] = x[k]; },
    time(k, need) { if (!has(x[k])) { if (need) bad(k, need); } else if (!isTime(x[k])) bad(k, "That time doesn't look right."); else doc[k] = x[k]; },
    pick(k, list, msg, need = true) { if (!has(x[k])) { if (need) bad(k, msg); } else if (!list.includes(x[k])) bad(k, msg); else doc[k] = x[k]; },
    cents(k = 'cents') { if (!has(x[k])) bad(k, 'How much was it?'); else if (!Number.isSafeInteger(x[k])) bad(k, "That amount doesn't look right."); else if (x[k] <= 0) bad(k, 'The amount needs to be more than zero.'); else if (x[k] > 1e9) bad(k, 'That amount looks too big.'); else doc[k] = x[k]; },
    list(k, max = 60) {
      if (!has(x[k])) return;
      if (!Array.isArray(x[k])) return bad(k, "That list doesn't look right.");
      const v = [...new Set(x[k].map(t => String(t).trim()).filter(Boolean))];
      if (v.length > max || v.some(t => t.length > 80)) return bad(k, `Keep it to ${max} short items.`);
      doc[k] = v;
    },
    who() { for (const p of ['by', 'at']) if (has(x[p])) doc[p] = x[p]; },
    done() { const m = Object.values(errors); return { ok: !m.length, doc, errors, error: m[0] || null }; },
  };
  return f;
}
const SIDES = ['a', 'b'];
function checkTimes(f, what, overnight) {
  f.time('time'); f.time('end');
  const { time, end } = f.doc;
  if (end && !f.has(f.x.time)) f.bad('time', 'Add a start time too.');
  if (overnight && time && end === time) f.bad('end', `This ${what} starts and ends at the same time. Check the times.`);
  else if (!overnight && time && end && end <= time) f.bad('end', `This ${what} ends before it starts. Check the times.`);
}
/** Weekly repeats. Moves the first date on to a day that is really in the repeat. */
function checkRepeat(f, withEvery) {
  const r = f.x.repeat;
  if (!r) return;
  const days = [...new Set(r.days || [])].sort((p, q) => p - q);
  if (!days.length) return f.bad('repeat', 'Pick at least one day of the week.');
  if (days.some(d => !Number.isInteger(d) || d < 0 || d > 6)) return f.bad('repeat', "Those days don't look right.");
  if (f.has(r.until) && !isDate(r.until)) return f.bad('until', "That last date doesn't look right.");
  const every = r.every == null ? 1 : r.every;
  if (withEvery && ![1, 2, 3, 4].includes(every)) return f.bad('every', 'It can repeat every 1, 2, 3 or 4 weeks.');
  f.doc.repeat = { days, ...(withEvery ? { every } : {}), until: r.until || null };
  if (!f.doc.date) return;
  if (r.until && r.until < f.doc.date) return f.bad('until', 'The last day is before the first day.');
  while (!days.includes(weekday(f.doc.date))) f.doc.date = addDays(f.doc.date, 1);
  if (r.until && r.until < f.doc.date) f.bad('until', 'It would end before it ever happens. Check the days and the last date.');
}
const checkSkip = f => { if (f.doc.repeat && Array.isArray(f.x.skip) && f.x.skip.length) f.doc.skip = [...new Set(f.x.skip.filter(isDate))].sort(); };
function checkNights(f, nights) {
  const list = Object.entries(nights || {});
  if (!list.length) f.bad('nights', 'Pick at least one night.');
  else if (list.length > 60) f.bad('nights', 'That is a lot of nights at once. Keep it to 60.');
  else if (list.some(([d, s]) => !isDate(d) || !SIDES.includes(s))) f.bad('nights', "One of those nights doesn't look right.");
  else f.doc.nights = Object.fromEntries(list.sort());
}
const CHECKS = {
  pattern(x) {
    const f = form(x);
    f.pick('kind', [...Object.keys(PATTERNS), 'custom'], 'Pick a schedule.');
    f.date('start', 'Pick the day it starts.');
    const d = String(f.x.days || '');
    if (!d) f.bad('days', 'Fill in at least one night.'); else if (!/^[ab]+$/.test(d)) f.bad('days', 'Every night needs a parent.'); else if (d.length > 56) f.bad('days', 'A schedule can be up to 56 nights (8 weeks) before it repeats.'); else f.doc.days = d;
    return f.done();
  },
  /** Only the parts you pass: { names?, handoff?, pack? }. The pattern has its own way in (setPattern). */
  settings(x) {
    const f = form(x);
    if (f.x.names) { f.doc.names = {}; for (const s of SIDES) { const n = String(f.x.names[s] || '').trim(); if (n.length > 40) f.bad('names', 'That name is a bit long.'); else if (n) f.doc.names[s] = n; } }
    if (f.x.handoff) { const h = form(f.x.handoff); h.time('time'); h.text('place', null, 80); const r = h.done(); if (!r.ok) f.bad('handoff', r.error); f.doc.handoff = r.doc; }
    f.list('pack');
    return f.done();
  },
  kid(x) {
    const f = form(x);
    f.text('name', "What's your child's name?", 40); f.date('birthday');
    if (f.doc.birthday && f.doc.birthday > today()) f.bad('birthday', 'That birthday is in the future.');
    for (const k of ['grade', 'school', 'teacher', 'doctor']) f.text(k);
    f.text('allergies', null, 500); f.text('notes', null, 2000); f.text('photo', null, 300);
    if (f.x.sizes) { const z = form(f.x.sizes); for (const k of ['shoe', 'top', 'bottom']) z.text(k, null, 20); const r = z.done(); if (!r.ok) f.bad('sizes', 'Keep sizes short, like 6 or 7-8.'); else if (Object.keys(r.doc).length) f.doc.sizes = r.doc; }
    return f.done();
  },
  night(x) { const f = form(x); f.pick('side', SIDES, 'Pick who has the kids that night.'); f.pick('why', ['set', 'swap', 'holiday'], "That doesn't look right."); f.text('note', null, 300); f.who(); return f.done(); },
  swap(x) {
    const f = form(x), kind = f.x.kind || (f.x.pattern ? 'pattern' : f.x.holiday ? 'holiday' : 'swap');
    f.doc.kind = kind;
    if (kind === 'pattern') { const p = CHECKS.pattern(f.x.pattern); if (p.ok) f.doc.pattern = p.doc; else f.bad('pattern', p.error); } else if (kind === 'holiday') {
      const { id, doc } = f.x.holiday || {}, h = doc ? CHECKS.holiday(doc) : null;
      if (typeof id !== 'string' || !/^[\w-]{1,64}$/.test(id) || doc === undefined) f.bad('holiday', "That holiday doesn't look right."); else if (h && !h.ok) f.bad('holiday', h.error); else f.doc.holiday = { id, doc: h && h.doc };
    } else if (kind === 'swap') checkNights(f, f.x.nights); else f.bad('kind', "That request doesn't look right.");
    f.text('note', null, 500); f.who(); f.doc.status = f.x.status || 'asked';
    if (!['asked', 'yes', 'no', 'cancelled'].includes(f.doc.status)) f.bad('status', "That answer doesn't look right.");
    for (const k of ['answeredBy', 'answeredAt']) if (f.x[k]) f.doc[k] = f.x[k];
    return f.done();
  },
  holiday(x) {
    const f = form(x);
    f.text('name', 'Give it a name, like Winter break.', 60); f.date('from', 'Pick the first night.'); f.date('to', 'Pick the last night.');
    f.pick('side', ['a', 'b', 'split', 'alternate'], 'Pick who has the kids.');
    if (f.doc.from && f.doc.to) { if (f.doc.to < f.doc.from) f.bad('to', 'The last night is before the first night.'); else if (daysBetween(f.doc.from, f.doc.to) > 120) f.bad('to', 'That is a very long holiday. Keep it under four months.'); }
    if (f.doc.side === 'split' && f.doc.from && f.doc.from === f.doc.to) f.bad('side', "One night can't be split. Pick a parent, or take turns each year.");
    if (f.doc.side === 'split' || f.doc.side === 'alternate') f.doc.firstYearSide = SIDES.includes(f.x.firstYearSide) ? f.x.firstYearSide : 'a';
    if (f.doc.side === 'alternate' && f.doc.from) f.doc.year = Number.isInteger(f.x.year) ? f.x.year : parts(f.doc.from)[0];
    return f.done();
  },
  event(x, { kids } = {}) {
    const f = form(x);
    f.pick('kind', ['sport', 'appt', 'school', 'other'], 'Pick what kind of thing it is.');
    f.text('kid', 'Pick which child this is for.');
    if (f.doc.kid && kids && !kids.some(k => k.id === f.doc.kid)) f.bad('kid', "That child isn't in this home any more. Pick another.");
    f.text('title', 'Give it a name, like Soccer practice.'); f.date('date', 'Pick a day.'); checkTimes(f, 'event');
    f.text('place'); checkRepeat(f); checkSkip(f); f.list('bring', 30);
    f.pick('driver', SIDES, 'Pick who is driving.', false); f.text('note', null, 1000); f.who();
    return f.done();
  },
  handoff(x) {
    const f = form(x), p = f.x.packed;
    f.doc.packed = p && typeof p === 'object' && !Array.isArray(p) ? Object.fromEntries(Object.entries(p).map(([k, v]) => [k, !!v])) : {};
    f.time('time'); f.text('place', null, 80); f.text('note', null, 1000); f.list('extra', 40);
    return f.done();
  },
  message(x) { const f = form(typeof x === 'string' ? { text: x } : x); f.text('text', 'Write something first.', 4000); f.who(); return f.done(); },
  cost(x) {
    const f = form(x);
    f.text('title', 'What was it for?'); f.cents(); f.pick('paidBy', SIDES, 'Pick who paid.');
    const s = f.x.share == null ? 50 : f.x.share;
    if (!Number.isInteger(s) || s < 0 || s > 100) f.bad('share', 'The split needs to be between 0 and 100 percent.'); else f.doc.share = s;
    f.date('date', 'Pick the day it was paid.'); f.text('note', null, 500); f.who(); if (f.x.settled) f.doc.settled = f.x.settled;
    return f.done();
  },
  settle(x) { const f = form(x); f.pick('from', SIDES, 'Pick who paid back.'); f.cents(); f.text('how', null, 60); f.who(); return f.done(); },
  gift(x, { kids } = {}) {
    const f = form(x);
    f.text('kid', 'Pick which child this is for.'); f.text('title', "What's the gift?"); f.text('note', null, 500); f.pick('claimedBy', SIDES, 'Pick who is getting it.', false);
    if (f.doc.kid && kids && !kids.some(k => k.id === f.doc.kid)) f.bad('kid', "That child isn't in this home any more. Pick another.");
    return f.done();
  },
  work(x) {
    const f = form(x);
    f.text('title', null, 60); f.date('date', 'Pick the day you work.'); f.time('start', 'When do you start?'); f.time('end', 'When do you finish?');
    checkRepeat(f, true); checkSkip(f); f.text('note', null, 500);
    return f.done();
  },
  plan(x) { const f = form(x); f.text('title', 'Give it a name, like Dinner with Sam.'); f.date('date', 'Pick a day.'); checkTimes(f, 'plan', true); f.text('place'); checkRepeat(f); checkSkip(f); f.text('note', null, 1000); return f.done(); },
  bill(x) {
    const f = form(x);
    f.text('title', 'What is the bill for?', 60); f.cents(); f.date('due', 'When is it due?');
    f.pick('repeat', ['week', '2week', 'month', 'year'], 'Pick how often it comes.', false);
    if (f.x.autopay) f.doc.autopay = true;
    const paid = Object.entries(f.x.paid || {}).filter(([d, v]) => isDate(d) && v); if (paid.length) f.doc.paid = Object.fromEntries(paid);
    return f.done();
  },
};
/** Check and tidy one document: { ok, doc, errors: { field: message }, error: the first message or null }. */
const check = (type, input, ctx) => CHECKS[type](input, ctx);

/* ---------- the live store ---------- */
// key in the state -> [collection, what a kid may do with it]. Private ones live under data/users/<uid>/.
const COLLS = {
  settings: ['cp_settings', 'read'], kids: ['cp_kids', 'read'], nights: ['cp_nights', 'read'], holidays: ['cp_holidays', 'read'],
  events: ['cp_events', 'own'], handoffs: ['cp_handoff', 'write'],
  swaps: ['cp_swaps', null], messages: ['cp_messages', null], reads: ['cp_reads', null], costs: ['cp_costs', null], settles: ['cp_settles', null], gifts: ['cp_gifts', null],
  work: ['cp_work', 'write', true], plans: ['cp_plans', 'write', true], bills: ['cp_bills', 'write', true],
};
/** May this person read ('read') or change ('write') a part of the state? Changing is checked again by the database. */
function can(me, key, what = 'read') {
  const kid = COLLS[key][1];
  return me.role !== 'kid' || (what === 'read' ? !!kid : kid === 'write' || kid === 'own');
}
const BY_ID = ['nights', 'handoffs', 'reads'];                    // kept as { id: row }; the rest are lists
const when = x => Date.parse(x && x.at) || 0;
const SORT = { messages: (x, y) => when(x) - when(y), swaps: (x, y) => when(y) - when(x), costs: (x, y) => x.date < y.date ? 1 : x.date > y.date ? -1 : when(y) - when(x), settles: (x, y) => when(y) - when(x),
  events: byTime, work: byTime, plans: byTime, bills: (x, y) => x.due < y.due ? -1 : 1, holidays: (x, y) => x.from < y.from ? -1 : 1 };

const unread = st => { const seen = when(st.reads && st.me && st.reads[st.me.id]); return (st.messages || []).filter(m => m.by !== st.me.id && when(m) > seen).length; };
/** Requests waiting for the viewer's answer. */
const toAnswer = st => (st.swaps || []).filter(s => s.status === 'asked' && s.by !== st.me.id);
/** The bag list for a hand-off: the usual things and this time's extras, [{ text, done, extra }]. */
function packList(st, date) {
  const h = (st.handoffs || {})[date] || {}, usual = (st.settings && st.settings.pack) || [];
  return [...new Set([...usual, ...(h.extra || [])])].map(text => ({ text, done: !!(h.packed && h.packed[text]), extra: !usual.includes(text) }));
}

const oops = (code, message, more) => Object.assign(new Error(message), { code }, more);
const NET = /fetch|network|load failed|timed? ?out|connection|offline/i;
/** The db API's { code, message } with words for a person. The code stays, and the original words are kept in `detail`. */
function friendly(e, offline) {
  if (e instanceof Error && e.code && 'friendly' in e) return e;
  const code = (e && e.code) || 'unavailable', detail = String((e && e.message) || e || '');
  // The database writes some refusals for people ("Only a parent can do that."); those go through as they are.
  const plain = /^[A-Z].*[.!?]$/.test(detail) && !/violates|column|relation|function|TypeError/.test(detail) && !NET.test(detail);
  const message = plain ? detail
    : code === 'invalid_argument' || code === '42501' ? "That didn't save. You may not be allowed to change it, or it isn't there any more."
    : code === 'quota_exceeded' ? "That didn't save because this home is out of space."
    : offline || NET.test(detail) ? "That didn't go through. You look offline. Try again when you have signal."
    : "That didn't go through. Try again in a moment.";
  return oops(code, message, { detail, friendly: true });
}
const stop = msg => { throw oops('form', msg, { friendly: true }); };
const refuse = msg => { throw oops('not_allowed', msg, { friendly: true }); };
const quiet = t => { if (t && t.unref) t.unref(); return t; };

/** Live data and actions for one person.
 *  me = { id, role: 'parent'|'kid', side, kidId (or kid_id), bothIn, names }. names: { a?, b? }, what the people who joined
 *  call themselves; a missing one comes from the settings. bothIn: are both parents in this home? Pass it, and keep it
 *  right with setMe; left out, only side b is taken to have company.
 *  opts = { answer(id, yes), isOffline(), now() }: pass platform.answer and platform.isOffline; all are optional in the app.
 *  store.on('change', (state, keys) => …), store.on('error', ({ where, error }) => …). Both give back a function that stops listening. */
function store(db, me, opts = {}) {
  const hb = () => (typeof window !== 'undefined' && window.homebase) || {};
  const isOffline = opts.isOffline || (() => !!(hb().isOffline && hb().isOffline()));
  const now = opts.now || (() => new Date());
  const answer = opts.answer || (async (id, yes) => {
    if (!hb().client) throw oops('unavailable', 'No connection');
    const { error } = await hb().client.rpc('cp_answer', { p_id: id, p_yes: yes });
    if (error) throw error;
  });
  const setSelf = p => { me = { ...me, ...p, names: { ...me.names, ...(p.names || {}) } }; me.role = me.role || 'parent'; me.kidId = me.kidId || me.kid_id || null; if (me.bothIn == null) me.bothIn = me.side === 'b'; };
  setSelf({});

  const raw = {}, held = new Map(), subs = {}, timers = {}, waits = {}, first = {}, listeners = { change: new Set(), error: new Set() };
  const keys = Object.keys(COLLS).filter(k => can(me, k));
  let dead = false;
  let state = { me, names: me.names, settings: null, ready: false, offline: isOffline(), loaded: {}, errors: {} };
  for (const k of Object.keys(COLLS)) if (k !== 'settings') state[k] = BY_ID.includes(k) ? {} : [];

  const emit = (type, ...args) => { for (const fn of [...listeners[type]]) { try { fn(...args); } catch (e) { console.error(e); } } };
  const path = k => COLLS[k][2] ? `data/users/${me.id}/${COLLS[k][0]}` : COLLS[k][0];
  const coll = k => db.collection(path(k));

  /* After an answer, the database changes nights, pattern and request together, and the news arrives a moment
     later. Until a row really changes, `held` shows what it is about to be. */
  const same = (x, y) => JSON.stringify(x === undefined ? null : x) === JSON.stringify(y === undefined ? null : y);
  const hold = (k, id, was, value) => held.set(k + '/' + id, { k, id, was, value });
  function rows(k) {
    const m = new Map(raw[k] || []);
    for (const [key, h] of held) { if (h.k !== k) continue; if (!same(m.get(h.id), h.was)) held.delete(key); else if (h.value) m.set(h.id, h.value); else m.delete(h.id); }
    return m;
  }
  function build(k) {
    const m = rows(k);
    if (k === 'settings') return m.get('main') || null;
    if (BY_ID.includes(k)) return Object.fromEntries(m);
    return [...m].map(([id, d]) => ({ ...d, id })).sort(SORT[k] || ((x, y) => (x.name || x.title || '') < (y.name || y.title || '') ? -1 : 1));
  }
  function refresh(ks) {
    const next = { ...state, me, names: me.names, offline: isOffline(), ready: keys.every(k => first[k]) };
    for (const k of ks) next[k] = build(k);
    state = next; emit('change', state, ks);
  }

  /* loading: a collection that fails to load is reported and tried again, a little slower each time */
  let allIn; const ready = new Promise(r => { allIn = r; });
  const arrived = k => { first[k] = true; if (keys.every(x => first[x])) allIn(); };
  function listen(k) {
    if (dead) return;
    if (subs[k]) subs[k]();
    subs[k] = coll(k).onSnapshot(s => {
      raw[k] = new Map(s.docs.map(d => [d.id, d.data()])); waits[k] = 0;
      const { [k]: gone, ...errors } = state.errors; state = { ...state, errors, loaded: { ...state.loaded, [k]: true } };
      arrived(k); refresh([k]);
    }, e => {
      const error = friendly(e, isOffline()), denied = error.code === 'invalid_argument';
      error.message = denied ? "You can't open that part." : "Some things couldn't load. " + (isOffline() || NET.test(error.detail) ? 'You look offline.' : 'Trying again.');
      state = { ...state, errors: { ...state.errors, [k]: error } };
      arrived(k); refresh([]); emit('error', { where: 'load ' + k, error });
      if (denied) return;                                         // asking again won't help
      waits[k] = Math.min(60000, (waits[k] || 2000) * 2);
      clearTimeout(timers[k]); timers[k] = quiet(setTimeout(() => listen(k), waits[k]));
    });
  }
  /** Try again now whatever hasn't loaded. */
  const retry = () => { for (const k of Object.keys(state.errors)) { clearTimeout(timers[k]); listen(k); } };
  keys.forEach(listen);
  if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('online', retry);

  /* actions: each gives back a promise. If it rejects, nothing was kept, and the same error went to 'error' listeners. */
  const act = (where, fn) => async (...args) => {
    try { return await fn(...args); }
    catch (e) { const error = friendly(e, isOffline()); if (state.offline !== isOffline()) refresh([]); emit('error', { where, error }); throw error; }
  };
  const stampNow = () => now().toISOString();
  const day = () => today(now());
  const may = k => { if (!can(me, k, 'write')) refuse('Only a parent can change that.'); };
  const parent = () => { if (me.role === 'kid') refuse('Only a parent can do that.'); };
  // Changing something that hasn't loaded could write over it, so wait for it.
  const loaded = k => { if (!state.loaded[k]) throw oops('unavailable', "That hasn't loaded yet. Try again in a moment.", { friendly: true }); };
  const find = (k, id) => { loaded(k); const x = state[k].find(r => r.id === id); if (!x) stop("That isn't there any more."); return x; };
  const good = (type, input, ctx) => { const r = check(type, input, ctx); if (!r.ok) throw oops('form', r.error, { fields: r.errors, friendly: true }); return r.doc; };
  async function put(k, id, doc) { const ref = id ? coll(k).doc(id) : coll(k).doc(); await ref.set(doc); return ref.id; }
  /** Add to a row, or start it. An update keeps what the other parent may be changing in the same row right now. */
  function patch(k, id, change) {
    loaded(k);
    const ref = coll(k).doc(id);
    return rows(k).has(id) ? ref.update(change) : ref.set(change);
  }
  /** An update can't take a field out, so one the person emptied is sent as null. */
  const emptied = (input, doc) => { const out = { ...doc }; for (const f of Object.keys(input || {})) if (!(f in doc) && !input[f]) out[f] = null; return out; };
  /** save: new without an id; with one, the changes go on top of the row as it is now. '' or null clears a field. */
  const saver = (k, type, more = () => ({})) => async input => {
    may(k);
    const { id, ...rest } = input || {}, old = id ? find(k, id) : null;
    return put(k, id, good(type, { ...old, ...rest, ...more(old, rest) }, { kids: k === 'events' || k === 'gifts' ? (state.loaded.kids ? state.kids : undefined) : undefined }));
  };
  const remover = (k, before = () => {}) => async id => { may(k); before(find(k, id)); await coll(k).doc(id).delete(); };
  const mine = old => ({ by: old ? old.by : me.id, at: old ? old.at : stampNow() });
  const kidOnly = kid => { if (me.role === 'kid' && kid !== me.kidId) refuse('You can only change your own things.'); };
  const skipper = k => async (id, date) => {
    may(k);
    const x = find(k, id); if (k === 'events') kidOnly(x.kid);
    if (!x.repeat) stop('That only happens once. Remove it instead.');
    if (!isDate(date) || !dates(x, date, date).length) stop("It doesn't happen on that day.");
    await coll(k).doc(id).update({ skip: [...new Set([...(x.skip || []), date])].sort() });
  };

  const saveEvent = saver('events', 'event', (old, rest) => {
    const kid = rest.kid || (old && old.kid) || (me.role === 'kid' ? me.kidId : undefined);
    if (old) kidOnly(old.kid); if (kid) kidOnly(kid);
    return { kid, ...mine(old) };
  });
  const saveWork = saver('work', 'work'), savePlan = saver('plans', 'plan');

  /* "This day and later" for something that repeats: the old row ends the day before and a new one takes over.
     Both give back { type, id, old, was, added }: `id` is the row that now holds `date`, `old` and `was` the row
     before and what was in it, `added` the new row's id or null. Hand the whole thing to undoFrom to put it back. */
  const SERIES = { event: ['events', saveEvent], work: ['work', saveWork], plan: ['plans', savePlan] };
  const bare = ({ id, ...doc }) => doc;
  function series(type, id, date) {
    if (!SERIES[type]) stop("That can't be changed this way.");
    const [k, save] = SERIES[type]; may(k);
    const x = find(k, id); if (type === 'event') kidOnly(x.kid);
    if (!isDate(date) || !dates(x, date, date).length) stop("It doesn't happen on that day.");
    return { k, save, x, was: bare(x), whole: dates(x, x.date, date)[0] === date };
  }
  const endBefore = (k, id, date) => coll(k).doc(id).update({ repeat: { until: addDays(date, -1) } });
  async function changeFrom(type, id, date, changes = {}) {
    const { k, save, x, was, whole } = series(type, id, date), given = bare(changes || {});
    if (whole) { await save({ ...given, id }); return { type, id, old: id, was, added: null }; }
    // A form may hand back the row's own first day; that isn't a move.
    if (given.date && given.date < date && given.date !== x.date) stop("The change can't start before the day you picked.");
    const start = given.date > date ? given.date : date, repeat = given.repeat === undefined ? x.repeat : given.repeat && { ...x.repeat, ...given.repeat };
    const next = { ...was, ...given, repeat, date: start, skip: (given.skip || x.skip || []).filter(d => d >= start) };
    if (repeat && (repeat.days || []).length) {                   // the first real day, in the same every-other-week rhythm
      next.date = dates({ date: start, repeat }, start, addDays(start, 7 * (repeat.every || 1) + 6))[0];
      if (!next.date) stop('It would end before it ever happens. Check the days and the last date.');
    }
    const added = await save(next);
    try { await endBefore(k, id, date); }
    catch (e) {                                                   // half done would show it twice, so take the new one out again
      try { await coll(k).doc(added).delete(); }
      catch (e2) { const err = friendly(e, isOffline()); throw oops(err.code, `This was only half saved, so it may show twice. ${err.message}`, { detail: err.detail, added, friendly: true }); }
      throw e;
    }
    return { type, id: added, old: id, was, added };
  }
  async function endFrom(type, id, date) {
    const { k, was, whole } = series(type, id, date);
    if (whole) await coll(k).doc(id).delete(); else await endBefore(k, id, date);
    return { type, id, old: id, was, added: null };
  }
  /** Put back what changeFrom or endFrom did. Safe to try again if it fails. */
  async function undoFrom(r) {
    if (!r || !SERIES[r.type] || !r.was || !r.old) stop("There's nothing to undo.");
    const k = SERIES[r.type][0]; may(k); loaded(k); if (r.type === 'event') kidOnly(r.was.kid);
    await coll(k).doc(r.old).set(r.was);
    if (r.added) await coll(k).doc(r.added).delete();
  }
  const saveKid = async input => {
    parent(); loaded('kids');
    if (!(input && input.id) && state.kids.length >= 6) stop('A home can have up to six kids.');
    return saver('kids', 'kid')(input);
  };
  /** Ask for one of nights, pattern or holiday ({ id, doc }, doc null to remove). Gives back the request's id. */
  async function askSwap({ nights, pattern, holiday, note } = {}) {
    parent(); loaded('swaps');
    if (!me.bothIn) stop("The other parent hasn't joined yet, so there's no one to ask. You can change it yourself.");
    const doc = good('swap', { nights, pattern, holiday, note, by: me.id, at: stampNow() });
    const waiting = state.swaps.filter(s => s.status === 'asked');
    if (doc.pattern && waiting.some(s => s.kind === 'pattern')) stop("There's already a new schedule waiting for an answer.");
    if (doc.holiday) {
      loaded('holidays');
      const { id, doc: want } = doc.holiday, old = state.holidays.find(h => h.id === id);
      if (waiting.some(s => s.kind === 'holiday' && (s.holiday.id === id || (want && same(s.holiday.doc, want))))) stop("There's already a request waiting for that holiday.");
      if (!want && !old) stop("That isn't there any more.");
      if (want && old && same(check('holiday', old).doc, want)) stop('Nothing is different yet.');
    }
    if (doc.nights) {
      loaded('nights'); loaded('settings'); loaded('holidays');
      const taken = Object.keys(doc.nights).find(d => waiting.some(s => s.nights && s.nights[d]));
      if (taken) stop(`There's already a request waiting for ${fmtDay(taken)}.`);
      if (!previewSwap(state, doc.nights).changes.length) stop('Those nights are already that way.');
    }
    return put('swaps', null, doc);
  }
  /** nights = { date: side }, or null for a date to go back to the usual schedule. { saved: [dates] } or { asked: id }. */
  async function setNights(nights, note) {
    parent(); loaded('nights'); loaded('settings'); loaded('holidays');
    const usual = d => sideOn({ ...state, nights: {} }, d), want = {}, clear = [];
    for (const [d, s] of Object.entries(nights || {})) {
      if (s !== null) want[d] = s;
      else if (!isDate(d)) stop("One of those nights doesn't look right.");
      else if (me.bothIn) { want[d] = usual(d); if (!want[d]) stop("There's no usual schedule to go back to yet."); }
      else clear.push(d);
    }
    if (me.bothIn) return { asked: await askSwap({ nights: want, note }) };
    if (!clear.length || Object.keys(want).length) good('swap', { nights: want, note });
    const saved = [];
    try {
      for (const d of clear) { if (state.nights[d]) await coll('nights').doc(d).delete(); saved.push(d); }
      for (const d of Object.keys(want).sort()) { await put('nights', d, good('night', { side: want[d], why: 'set', note, by: me.id })); saved.push(d); }
    } catch (e) {
      if (!saved.length) throw e;
      const err = friendly(e, isOffline());
      throw oops(err.code, `Only ${nightsWord(saved.length)} saved (${listWords(saved.map(d => fmtDay(d)))}). ${err.message}`, { saved, detail: err.detail, friendly: true });
    }
    return { saved };
  }
  async function setPattern(pattern, note) {
    parent(); loaded('settings');
    const doc = good('pattern', pattern);
    if (me.bothIn) return { asked: await askSwap({ pattern: doc, note }) };
    await patch('settings', 'main', changePattern(state.settings, doc));
    return { saved: true };
  }
  /** { saved: id }, or { asked: request id } with both parents in. removeHoliday gives back the same. */
  async function saveHoliday(input, note) {
    parent(); loaded('holidays');
    const { id, ...rest } = input || {}, old = id ? find('holidays', id) : null, doc = good('holiday', { ...old, ...rest });
    if (me.bothIn) return { asked: await askSwap({ holiday: { id: id || coll('holidays').doc().id, doc }, note }) };
    return { saved: await put('holidays', id, doc) };
  }
  async function removeHoliday(id, note) {
    parent(); find('holidays', id);
    if (me.bothIn) return { asked: await askSwap({ holiday: { id, doc: null }, note }) };
    await coll('holidays').doc(id).delete();
    return { saved: id };
  }
  async function cancelSwap(id) {
    parent();
    const s = find('swaps', id);
    if (s.by !== me.id) refuse('Only the parent who asked can take it back.');
    if (s.status !== 'asked') stop('That request already has an answer.');
    await coll('swaps').doc(id).update({ status: 'cancelled' });
  }
  async function answerSwap(id, yes) {
    parent();
    const s = find('swaps', id);
    if (s.by === me.id) refuse('The other parent answers this one.');
    if (s.status !== 'asked') stop('That request already has an answer.');
    const was = (k, i) => (raw[k] || new Map()).get(i);
    const plan = [['swaps', id, was('swaps', id), { ...was('swaps', id), status: yes ? 'yes' : 'no', answeredBy: me.id, answeredAt: stampNow() }]];
    if (yes && s.pattern) plan.push(['settings', 'main', was('settings', 'main'), { ...was('settings', 'main'), ...changePattern(was('settings', 'main'), s.pattern) }]);
    if (yes) for (const [d, side] of Object.entries(s.nights || {})) plan.push(['nights', d, was('nights', d), { side, why: 'swap', by: s.by }]);
    if (yes && s.holiday) plan.push(['holidays', s.holiday.id, was('holidays', s.holiday.id), s.holiday.doc]);
    await answer(id, !!yes);
    plan.forEach(p => hold(...p)); refresh(['swaps', 'nights', 'settings', 'holidays']);
  }
  async function markRead() {
    parent(); loaded('messages'); loaded('reads');
    const last = state.messages[state.messages.length - 1];
    if (!last || when(last) <= when(state.reads[me.id])) return;
    await put('reads', me.id, { at: last.at });
  }
  async function addCost(input) {
    parent(); loaded('costs');
    const old = input && input.id ? find('costs', input.id) : null;
    if (old && old.settled) stop("That one is already settled, so it can't be changed.");
    return saver('costs', 'cost', o => ({ paidBy: input.paidBy || (o && o.paidBy) || me.side, date: input.date || (o && o.date) || day(), ...mine(o) }))(input);
  }
  /** Record a payment back. Leave cents out for the whole amount. { id, cents, warning? }. */
  async function settleUp({ cents, how } = {}) {
    parent(); loaded('costs'); loaded('settles');
    const b = balance(state.costs, state.settles), open = state.costs.filter(c => !c.settled);
    if (!b.owes) stop("You're all even. There's nothing to settle.");
    const doc = good('settle', { from: b.owes, cents: cents == null ? b.cents : cents, how, by: me.id, at: stampNow() });
    if (doc.cents > b.cents) stop(`That's more than what is owed (${fmtMoney(b.cents)}).`);
    const id = await put('settles', null, doc), out = { id, cents: doc.cents };
    if (doc.cents < b.cents) return out;
    // The payment is saved and the balance is right; marking the costs is only a label, so a miss is a warning.
    const miss = (await Promise.allSettled(open.map(c => coll('costs').doc(c.id).update({ settled: id })))).filter(r => r.status === 'rejected');
    if (miss.length) { out.warning = `The payment is saved, but ${miss.length === 1 ? '1 cost' : miss.length + ' costs'} couldn't be marked as settled.`; emit('error', { where: 'settleUp', error: oops('partial', out.warning, { friendly: true, detail: String(miss[0].reason && miss[0].reason.message) }) }); }
    return out;
  }
  async function markBillPaid(id, date, paid = true) {
    may('bills');
    const b = find('bills', id);
    if (!isDate(date) || !billDates(b, date, date).length) stop("That bill isn't due on that day.");
    await coll('bills').doc(id).update({ paid: { [date]: !!paid } });
  }
  const okDate = d => { if (!isDate(d)) stop("That date doesn't look right."); };
  async function packItem(date, text, done = true) {
    okDate(date); const t = String(text || '').trim(); if (!t) stop('What should go in the bag?');
    await patch('handoffs', date, { packed: { [t]: !!done } });
  }
  async function addPackItem(date, text) {
    okDate(date); loaded('handoffs'); const t = String(text || '').trim(); if (!t) stop('What should go in the bag?');
    const old = (state.handoffs[date] || {}).extra || [];
    const doc = good('handoff', { extra: [...old, t] });
    await patch('handoffs', date, state.handoffs[date] ? { extra: doc.extra } : doc);
  }
  /** Change time, place, note or extra for one hand-off. An empty one goes back to the usual. */
  async function saveHandoff(date, input) {
    okDate(date); loaded('handoffs');
    const { packed, ...doc } = good('handoff', input);            // ticks have their own way in (packItem)
    const { packed: p, ...given } = input || {}, change = emptied(given, doc);
    await patch('handoffs', date, state.handoffs[date] ? change : { packed: {}, ...change });
  }
  async function saveSettings(input) {
    parent(); loaded('settings');
    if (input && input.pattern) stop('The schedule is changed on its own, so the other parent can agree.');
    const doc = good('settings', input);
    if (doc.handoff) doc.handoff = emptied(input.handoff, doc.handoff);
    await patch('settings', 'main', doc);
  }
  /** Say you're getting a gift, or (yes: false) that you aren't after all. */
  async function claimGift(id, yes = true) {
    parent(); find('gifts', id);
    const ref = coll('gifts').doc(id), row = await ref.get();      // the row as it is right now, not as it was when the list was drawn
    if (!row.exists) stop("That isn't there any more.");
    const has = row.data().claimedBy || null;
    if (has && has !== me.side) stop(`${nameOf(state, has)} is already getting that one.`);
    if (has !== (yes ? me.side : null)) await ref.update({ claimedBy: yes ? me.side : null });
  }
  async function sendMessage(text) {
    parent();
    // The database sets the real time. Until it answers, a phone with a slow clock must not file this above older messages.
    const last = when(state.messages[state.messages.length - 1]), at = new Date(Math.max(+now(), last + 1)).toISOString();
    return put('messages', null, good('message', { text, by: me.id, at }));
  }

  const actions = {
    saveEvent, skipEventOnce: skipper('events'), removeEvent: remover('events', x => kidOnly(x.kid)),
    saveWork, skipWorkOnce: skipper('work'), removeWork: remover('work'),
    savePlan, skipPlanOnce: skipper('plans'), removePlan: remover('plans'), changeFrom, endFrom, undoFrom,
    saveBill: saver('bills', 'bill'), removeBill: remover('bills'), markBillPaid,
    setNight: (date, side, note) => setNights({ [date]: side }, note), setNights, setPattern, askSwap, cancelSwap, answerSwap,
    sendMessage, markRead, packItem, addPackItem, saveHandoff,
    addCost, removeCost: remover('costs', c => { if (c.settled) stop("That one is already settled, so it can't be removed."); }), settleUp,
    saveKid, removeKid: remover('kids'), saveHoliday, removeHoliday,
    saveGift: saver('gifts', 'gift'), removeGift: remover('gifts'), claimGift, saveSettings,
  };
  for (const k of ['removeKid', 'saveGift', 'removeGift', 'removeCost']) { const fn = actions[k]; actions[k] = async (...a) => { parent(); return fn(...a); }; }
  for (const k of Object.keys(actions)) actions[k] = act(k, actions[k]);

  return {
    ...actions, retry,
    ready: ready.then(() => state),
    get state() { return state; },
    on(type, fn) { listeners[type].add(fn); return () => listeners[type].delete(fn); },
    /** When the second parent joins (or leaves): setMe({ bothIn: true }). */
    setMe(p) { setSelf(p); refresh([]); },
    stop() { dead = true; Object.values(subs).forEach(off => off && off()); Object.values(timers).forEach(clearTimeout); if (typeof window !== 'undefined' && window.removeEventListener) window.removeEventListener('online', retry); },
  };
}

const CP = {
  isDate, isTime, addDays, addMonths, addYears, daysBetween, weekday, datesIn, monthOf, monthStart, monthEnd, today, nowTime, age,
  fmtDay, fmtMonth, fmtRange, fmtTime, sayTime, relDay, untilText, fmtWhen, listWords,
  other, nameOf, kidName,
  PATTERNS, makePattern, patternOn, changePattern, holidaySide, holidayOn, nightOn, sideOn, sideAt, range, handoffOn, nextHandoff, stretch, count, countMonth, countYear, rail, previewSwap, previewPattern, previewHoliday, previewRequest, requestText, nightsWord,
  dates, expandEvents, expandPlans, expandWork, billDates, expandBills, billsMonth, agenda, agendaRange, freeNights, freeEvenings,
  toCents, fmtMoney, split, balance, balanceText,
  check, can, unread, toAnswer, packList, store,
};
if (typeof window !== 'undefined') window.CP = CP;
if (typeof globalThis !== 'undefined') globalThis.CP = CP;
if (typeof module !== 'undefined' && module.exports) module.exports = CP;
})();
