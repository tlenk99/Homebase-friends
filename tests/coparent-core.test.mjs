// Run with: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import '../coparent-core.js';
import '../coparent-demo.js';
const { CP, HB_COPARENT_DEMO } = globalThis;
const eq = assert.deepEqual, is = assert.equal;

const names = { a: 'Alex', b: 'Jordan' };
const ALEX = { id: 'u-alex', role: 'parent', side: 'a' }, JORDAN = { id: 'u-jordan', role: 'parent', side: 'b' }, KID = { id: 'u-leo', role: 'kid', kidId: 'leo' };
const sched = (pattern, more = {}) => ({ me: ALEX, settings: { names, pattern, handoff: { time: '15:30', place: 'School' } }, nights: {}, holidays: [], ...more });
const run = (st, from, n) => CP.range(st, from, n).map(x => x.side || '-').join('');
const MON = '2027-01-04';                                        // a Monday

/* ---------- dates ---------- */
test('dates: strict, and across year ends and leap days', () => {
  for (const ok of ['2027-01-01', '2028-02-29', '2000-02-29']) assert.ok(CP.isDate(ok), ok);
  for (const no of ['2027-02-29', '2100-02-29', '2027-13-01', '2027-04-31', '2027-1-1', '', null, 20270101]) assert.ok(!CP.isDate(no), String(no));
  is(CP.addDays('2026-12-31', 1), '2027-01-01'); is(CP.addDays('2027-01-01', -1), '2026-12-31');
  is(CP.addDays('2028-02-28', 1), '2028-02-29'); is(CP.addDays('2027-02-28', 1), '2027-03-01');
  is(CP.daysBetween('2026-12-22', '2027-12-22'), 365); is(CP.weekday('2026-12-22'), 2); is(CP.weekday('1969-12-28'), 0);
  is(CP.addMonths('2027-01-31', 1), '2027-02-28'); is(CP.addMonths('2027-01-31', -2), '2026-11-30'); is(CP.addYears('2028-02-29', 1), '2029-02-28');
  is(CP.monthEnd('2028-02'), '2028-02-29');
});
test('dates: clock changes never skip or repeat a day, in any time zone', () => {
  const was = process.env.TZ;
  for (const tz of ['America/New_York', 'Europe/London', 'Pacific/Auckland', 'America/Sao_Paulo', 'Pacific/Kiritimati']) {
    process.env.TZ = tz;
    const days = CP.datesIn('2027-01-01', '2027-12-31');
    is(new Set(days).size, 365, tz); is(days[364], '2027-12-31');
    days.forEach((d, i) => { if (i) is(CP.weekday(d), (CP.weekday(days[i - 1]) + 1) % 7); });
    is(CP.today(new Date(2027, 2, 14, 23, 59)), '2027-03-14'); is(CP.today(new Date(2027, 2, 14, 0, 1)), '2027-03-14');
    is(run(sched(CP.makePattern('2255', '2027-03-08')), '2027-03-08', 14), 'aabbaaaaabbbbb');
  }
  if (was === undefined) delete process.env.TZ; else process.env.TZ = was;
});
test('friendly formats', () => {
  is(CP.fmtDay('2027-01-12'), 'Tue, Jan 12'); is(CP.fmtDay('2027-01-12', '2026-12-22'), 'Tue, Jan 12'); is(CP.fmtDay('2028-01-12', '2026-12-22'), 'Wed, Jan 12, 2028');
  is(CP.fmtTime('15:30'), '3:30 PM'); is(CP.fmtTime('00:05'), '12:05 AM'); is(CP.fmtTime('12:00'), '12:00 PM');
  eq(['18:00', '17:15', '07:00', '12:00', '00:00', '12:30', '00:30'].map(CP.sayTime), ['6', '5:15', '7 AM', 'noon', 'midnight', '12:30', '12:30 AM']);
  const on = '2026-12-29';
  eq([0, 1, -1, 3, 6, 7].map(n => CP.relDay(CP.addDays(on, n), on)), ['today', 'tomorrow', 'yesterday', 'Friday', 'Monday', 'Tue, Jan 5']);
  is(CP.untilText({ date: '2027-01-01', time: '15:30' }, on), 'Until Friday at 3:30'); is(CP.untilText({ date: '2027-01-01', time: null }, on), 'Until Friday'); is(CP.untilText(null, on), '');
  is(CP.fmtRange('2027-01-12', '2027-01-15'), 'Jan 12 to 15'); is(CP.fmtRange('2026-12-30', '2027-01-02'), 'Dec 30 to Jan 2');
  const now = new Date(2027, 0, 10, 9);
  is(CP.fmtWhen(new Date(2027, 0, 10, 8, 5).toISOString(), now), '8:05 AM'); is(CP.fmtWhen(new Date(2027, 0, 9, 23).toISOString(), now), 'Yesterday');
  is(CP.age('2018-02-28', '2027-02-27'), 8); is(CP.age('2018-02-28', '2027-02-28'), 9);
});

/* ---------- nights ---------- */
test('each pattern repeats as named', () => {
  const p = (k, first) => run(sched(CP.makePattern(k, MON, first)), MON, 28);
  is(p('2255'), 'aabbaaaaabbbbb'.repeat(2)); is(p('2255', 'b'), 'bbaabbbbbaaaaa'.repeat(2));
  is(p('223'), 'aabbaaabbaabbb'.repeat(2)); is(p('week'), 'aaaaaaabbbbbbb'.repeat(2)); is(p('eow'), 'aaaabbaaaaaaaa'.repeat(2));
  for (const [k, v] of Object.entries(CP.PATTERNS)) { is(v.days.length, 14); assert.ok(CP.check('pattern', CP.makePattern(k, MON)).ok); }
  is(run(sched(CP.makePattern('custom', MON, 'a', 'aab')), MON, 7), 'aabaaba');
});
test('every other weekend lands on Friday and Saturday whatever day it starts', () => {
  for (let i = 0; i < 7; i++) {
    const start = CP.addDays(MON, i), nights = CP.range(sched(CP.makePattern('eow', start)), start, 28).filter(x => x.side === 'b');
    is(nights.length, 4); nights.forEach(x => assert.ok([5, 6].includes(CP.weekday(x.date))));
    is(CP.daysBetween(nights[0].date, nights[2].date), 14);
  }
});
test('a pattern holds over a year end, a leap day and before its start', () => {
  const st = sched(CP.makePattern('week', '2027-12-27'));
  is(run(st, '2027-12-27', 14), 'aaaaaaabbbbbbb'); is(run(st, '2028-02-28', 3), 'bbb'); is(CP.sideOn(st, '2027-12-26'), 'b');
  is(run(sched(null), MON, 3), '---'); is(CP.stretch(sched(null), MON), null); is(CP.nextHandoff(sched(null), MON), null);
});
test('a new pattern leaves the nights before it alone', () => {
  const p1 = CP.makePattern('week', MON), p2 = CP.makePattern('custom', '2027-01-18', 'a', 'ab'), p3 = CP.makePattern('custom', '2027-01-22', 'a', 'b');
  const old = { names, pattern: p1 }, two = { ...old, ...CP.changePattern(old, p2) }, three = { ...two, ...CP.changePattern(two, p3) };
  eq(two.past, [p1]); eq(three.past, [p1, p2]); eq(old, { names, pattern: p1 });
  is(run({ settings: three }, MON, 20), 'aaaaaaabbbbbbbababbb'); is(run({ settings: three }, '2027-01-01', 3), 'bbb', 'before them all: the first one');
  eq(CP.countMonth({ settings: three }, '2027-01'), { a: 9, b: 22, none: 0 });
  eq(CP.changePattern(three, { ...p1, start: '2027-01-18' }).past, [p1]); eq(CP.changePattern(three, { ...p2, start: MON }).past, []); eq(CP.changePattern(null, p1).past, []);
  const pre = CP.previewPattern(sched(p1), p2, '2027-01-16', 4); eq(pre.days.map(x => [x.before, x.side].join('')), ['bb', 'bb', 'aa', 'ab']);
});
test('a night row beats a holiday, which beats the pattern', () => {
  const st = sched(CP.makePattern('week', MON), { holidays: [{ id: 'h', name: 'Break', from: MON, to: '2027-01-06', side: 'b' }], nights: { '2027-01-05': { side: 'a', why: 'swap' } } });
  is(run(st, MON, 4), 'baba'); eq(CP.range(st, MON, 4).map(x => x.why), ['holiday', 'swap', 'holiday', 'pattern']);
});
test('holidays: split, alternate over New Year, shorter one wins', () => {
  const split = { from: MON, to: '2027-01-08', side: 'split', firstYearSide: 'b' };
  is(CP.datesIn(MON, '2027-01-08').map(d => CP.holidaySide(split, d)).join(''), 'bbbaa');
  const alt = { from: '2026-12-28', to: '2027-01-02', side: 'alternate', firstYearSide: 'a', year: 2026 };
  eq(['2026-12-28', '2027-01-02', '2027-01-03', '2027-12-28', '2028-01-02', '2028-12-30', '2026-01-01'].map(d => CP.holidaySide(alt, d)), ['a', 'a', null, 'b', 'b', 'a', null]);
  const st = sched(null, { holidays: [{ id: 'long', name: 'L', from: MON, to: '2027-01-20', side: 'a' }, { id: 'short', name: 'S', from: '2027-01-06', to: '2027-01-06', side: 'b' }] });
  is(run(st, MON, 4), 'aaba');
});
test('hand-offs, the current stretch and who has the kids at a time', () => {
  const st = sched(CP.makePattern('2255', MON), { handoffs: { '2027-01-08': { packed: {}, time: '08:15', place: 'Bus stop' } } });
  eq(CP.nextHandoff(st, '2027-01-05', '12:00'), { date: '2027-01-06', time: '15:30', place: 'School', from: 'a', to: 'b' });
  eq(CP.nextHandoff(st, '2027-01-06', '15:30'), { date: '2027-01-08', time: '08:15', place: 'Bus stop', from: 'b', to: 'a' });
  is(CP.nextHandoff(st, '2027-01-06', '15:29').date, '2027-01-06');
  is(CP.sideAt(st, '2027-01-06', '10:00'), 'a'); is(CP.sideAt(st, '2027-01-06', '16:00'), 'b'); is(CP.sideAt(st, '2027-01-07', '10:00'), 'b');
  const s = CP.stretch(st, '2027-01-10', '12:00');
  eq([s.side, s.from, s.to, s.nights, s.left, s.handoff.date], ['a', '2027-01-08', '2027-01-12', 5, 3, '2027-01-13']);
  eq([CP.stretch(st, '2027-01-06', '09:00').side, CP.stretch(st, '2027-01-06', '09:00').left], ['a', 0]);
  is(CP.nextHandoff(sched({ kind: 'custom', days: 'a', start: MON }), MON), null);
});
test('counts and the two week rail', () => {
  const st = sched(CP.makePattern('2255', MON));
  eq(CP.countYear(st, 2028), { a: 182, b: 184, none: 0 });   // 26 rounds and two of Jordan's nights
  const m = CP.countMonth(st, '2027-02'); is(m.a + m.b, 28);
  eq(CP.rail(st, MON).map(x => [x.side, x.nights, x.at]), [['a', 2, 0], ['b', 2, 2], ['a', 5, 4], ['b', 5, 9]]);
  is(CP.rail(st, '2027-01-05').reduce((n, x) => n + x.nights, 0), 14);
});
test('a swap preview shows before and after and leaves everything alone', () => {
  const st = Object.freeze(sched(CP.makePattern('2255', MON))); Object.freeze(st.nights);
  const p = CP.previewSwap(st, { '2027-01-06': 'a', '2027-01-04': 'a' });
  eq(p.changes, [{ date: '2027-01-06', before: 'b', after: 'a' }]); eq(p.same, ['2027-01-04']); eq(p.count.diff, { a: 1, b: -1 });
  is(p.text, 'You get Wed, Jan 6. You have 1 more night in all.');
  is(CP.previewSwap(st, { '2027-01-06': 'a', '2027-01-08': 'b' }).text, 'You get Wed, Jan 6. Jordan gets Fri, Jan 8. The number of nights stays the same.');
  is(CP.previewSwap(st, { '2027-01-13': 'a', '2027-01-08': 'b', '2027-01-09': 'b' }).text, 'You get Wed, Jan 13. Jordan gets Fri, Jan 8 and Sat, Jan 9. Jordan has 1 more night in all.');
  const over = CP.previewSwap(st, { '2027-01-31': 'a', '2027-02-01': 'a' }); eq([over.count.from, over.count.to], ['2027-01-01', '2027-02-28']);
});
test('a holiday preview: add, change, remove, and turns', () => {
  const st = sched(CP.makePattern('week', MON), { nights: { '2027-01-05': { side: 'a', why: 'swap' } } }), doc = { name: 'Break', from: MON, to: '2027-01-08', side: 'b' };
  const p = CP.previewHoliday(st, { id: 'h', doc }, MON); eq(p.changes.map(x => x.date), [MON, '2027-01-06', '2027-01-07', '2027-01-08']); eq(p.same, ['2027-01-05']); eq(p.count.diff, { a: -4, b: 4 });
  is(p.text, 'Jordan gets Mon, Jan 4 and Jan 6 to 8. Jordan has 4 more nights in all.'); is(st.holidays.length, 0);
  st.holidays = [{ id: 'h', ...doc }]; eq(CP.previewHoliday(st, { id: 'h', doc: null }, MON).count.diff, { a: 4, b: -4 });
  eq(CP.previewHoliday(st, { id: 'h', doc: { ...doc, to: '2027-01-07' } }, MON).changes, [{ date: '2027-01-08', before: 'b', after: 'a' }]); is(CP.previewHoliday(st, { id: 'h', doc: { ...doc, name: 'Trip' } }, MON).text, 'No nights change.');
  const alt = { name: 'Turns', from: '2025-12-24', to: '2025-12-25', side: 'alternate', firstYearSide: 'a', year: 2025 };
  eq(CP.previewHoliday(sched(null), { id: 'x', doc: alt }, '2026-12-26').changes.map(x => [x.date, x.after]), [['2027-12-24', 'a'], ['2027-12-25', 'a']]);
  is(CP.previewHoliday(sched(null, { holidays: [{ id: 'x', ...alt }] }), { id: 'x', doc: null }, '2026-01-01').text, 'No one is set for Thu, Dec 24 and Fri, Dec 25.');
  is(CP.previewHoliday(st, { id: 'gone', doc: null }).count, null);
});
test('requests in one sentence, each with its own preview', () => {
  const st = sched(CP.makePattern('week', MON), { holidays: [{ id: 'h', name: 'Break', from: MON, to: '2027-01-08', side: 'b' }] }), s = { by: 'u-jordan', status: 'asked' }, doc = { name: 'Trip', from: '2027-01-12', to: '2027-01-15', side: 'a' };
  const t = x => CP.requestText(st, { ...s, ...x });
  is(t({ kind: 'swap', nights: { '2027-01-12': 'a' } }), 'Jordan asked to change Tue, Jan 12.'); is(t({ kind: 'pattern', by: 'u-alex', pattern: CP.makePattern('223', MON) }), 'You asked for a new schedule (2-2-3) from Mon, Jan 4.');
  is(t({ kind: 'holiday', holiday: { id: 'n', doc } }), 'Jordan asked to add Trip, Jan 12 to 15.'); is(t({ kind: 'holiday', holiday: { id: 'h', doc } }), 'Jordan asked to change Trip, Jan 12 to 15.'); is(t({ kind: 'holiday', holiday: { id: 'h', doc: null } }), 'Jordan asked to remove Break.'); is(t({ kind: 'holiday', status: 'yes', holiday: { id: 'zz', doc: null } }), 'Jordan asked to remove a holiday.');
  is(CP.previewRequest(st, { kind: 'holiday', holiday: { id: 'n', doc } }, MON).changes.length, 4); is(CP.previewRequest(st, { kind: 'swap', nights: { '2027-01-12': 'a' } }).changes.length, 1); is(CP.previewRequest(st, { kind: 'pattern', pattern: CP.makePattern('223', MON) }, MON).days.length, 28);
  eq([1, 2].map(CP.nightsWord), ['1 night', '2 nights']); assert.match(CP.check('swap', { kind: 'holiday', holiday: { id: 'h', doc: { name: 'x' } } }).error, /first night/); assert.match(CP.check('swap', { kind: 'holiday', holiday: {} }).error, /look right/);
});
test('a pattern preview', () => {
  const p = CP.previewPattern(sched(CP.makePattern('2255', MON)), CP.makePattern('eow', MON), MON);
  eq(p.count, { a: 24, b: 4, none: 0 }); eq(p.before, { a: 14, b: 14, none: 0 }); eq(p.share, { a: 86, b: 14 }); is(p.days.length, 28);
});

/* ---------- repeats ---------- */
test('weekly events: days, skipped dates and an end', () => {
  const e = { date: '2026-12-29', repeat: { days: [2, 4], until: '2027-01-12' }, skip: ['2027-01-05'] };
  eq(CP.dates(e, '2026-01-01', '2028-01-01'), ['2026-12-29', '2026-12-31', '2027-01-07', '2027-01-12']);
  eq(CP.dates({ date: MON }, MON, MON), [MON]); eq(CP.dates({ date: MON }, '2027-01-05', '2027-01-09'), []);
});
test('shifts every 1 to 4 weeks, weekends kept together, clock-change weeks included', () => {
  for (const every of [1, 2, 3, 4]) {
    const got = CP.dates({ date: '2027-02-27', repeat: { days: [0, 6], every, until: null } }, '2027-02-01', '2027-05-31');
    is(got[1], '2027-02-28'); is(CP.daysBetween(got[0], got[2]), every * 7); got.forEach(d => assert.ok([0, 6].includes(CP.weekday(d))));
  }
});
test('odd hours, past midnight and a full day', () => {
  const one = (start, end) => CP.expandWork([{ id: 'w', date: '2026-12-31', start, end }], '2026-12-31', '2026-12-31')[0];
  eq([one('06:45', '15:15').minutes, one('06:45', '15:15').overnight], [510, false]);
  eq([one('22:30', '07:00').minutes, one('22:30', '07:00').endDate], [510, '2027-01-01']); is(one('07:00', '07:00').minutes, 1440); is(one('16:00', '00:00').minutes, 480);
});
test('bills: the 31st, Feb 29, weeks, and month totals', () => {
  eq(CP.billDates({ due: '2027-12-31', repeat: 'month' }, '2028-01-01', '2028-05-31'), ['2028-01-31', '2028-02-29', '2028-03-31', '2028-04-30', '2028-05-31']);
  eq(CP.billDates({ due: '2028-02-29', repeat: 'year' }, '2028-01-01', '2032-12-31'), ['2028-02-29', '2029-02-28', '2030-02-28', '2031-02-28', '2032-02-29']);
  eq(CP.billDates({ due: '2026-12-25', repeat: '2week' }, '2027-01-01', '2027-01-31'), ['2027-01-08', '2027-01-22']);
  is(CP.billDates({ due: '2026-12-25', repeat: 'week' }, '2020-01-01', '2027-01-31').length, 6);
  eq(CP.billDates({ due: '2027-01-05' }, '2027-02-01', '2027-02-28'), []); eq(CP.billDates({ due: '2027-01-31', repeat: 'month' }, '2027-02-28', '2027-02-28'), ['2027-02-28']);
  const m = CP.billsMonth([{ cents: 100, due: '2027-01-02', repeat: 'month', paid: { '2027-01-02': true } }, { cents: 20, due: '2027-01-03', autopay: true }, { cents: 3, due: '2027-01-04' }, { cents: 7, due: '2027-01-30' }], '2027-01', '2027-01-10');
  eq([m.total, m.paid, m.left, m.late], [130, 120, 10, 3]); eq(m.items.map(x => x.state), ['paid', 'auto', 'late', 'due']);
});
const busy = more => sched(CP.makePattern('week', MON), { kids: [], events: [], work: [], plans: [], bills: [], ...more });
test('a day: overlaps are spelled out', () => {
  const st = busy({ work: [{ id: 'w', title: 'Work', date: MON, start: '09:45', end: '18:00' }], events: [{ id: 'e', kid: 'leo', title: 'Practice', date: MON, time: '17:15' }], nights: { '2027-01-03': { side: 'b' } } });
  const d = CP.agenda(st, MON); eq(d.items.map(x => [x.type, x.clash]), [['work', true], ['handoff', false], ['event', true]]);
  eq(d.overlaps.map(x => x.text), ['You work until 6 and Practice is at 5:15']);
  st.events[0].driver = 'b'; is(CP.agenda(st, MON).overlaps.length, 0);
  st.events[0].driver = null; st.events[0].time = '18:00'; is(CP.agenda(st, MON).overlaps.length, 0);
  st.events[0].time = '17:15'; st.nights = { [MON]: { side: 'b' }, '2027-01-03': { side: 'b' } }; is(CP.agenda(st, MON).overlaps.length, 0);
});
test('a day: a night shift carries into the next morning', () => {
  const st = busy({ work: [{ id: 'w', date: MON, start: '22:30', end: '07:00' }], plans: [{ id: 'p', title: 'Run', date: '2027-01-05', time: '06:30' }, { id: 'q', title: 'Call', date: MON, time: '23:00' }] });
  eq(CP.agenda(st, '2027-01-05').overlaps.map(x => x.text), ['You work until 7 AM and Run is at 6:30 AM']);
  eq(CP.agenda(st, MON).overlaps.map(x => x.text), ['You work until 7 AM the next day and Call is at 11']);
  const late = busy({ work: [{ id: 'w', date: MON, start: '16:00', end: '00:00' }] }); is(CP.agenda(late, '2027-01-05').items.length, 0);
});
test('plans past midnight and plans that repeat', () => {
  const st = busy({ plans: [{ id: 'p', title: 'Party', date: '2027-01-11', time: '21:00', end: '01:30', repeat: { days: [1], until: null }, skip: ['2027-01-25'] }], work: [{ id: 'w', date: '2027-01-12', start: '01:00', end: '05:00' }, { id: 'n', date: '2027-01-11', start: '23:00', end: '03:00' }] });
  const [a, b] = CP.agendaRange(st, '2027-01-11', 2); eq(a.overlaps.map(x => x.text), ['Party goes until 1:30 AM the next day and work starts at 11']);
  eq(b.items.filter(x => x.type === 'plan').map(x => [x.carry, x.date, x.endDate]), [[true, '2027-01-11', '2027-01-12']]);
  eq(b.overlaps.map(x => x.text).sort(), ['Party goes until 1:30 AM and work starts at 1 AM', 'You work until 3 AM and work starts at 1 AM']);
  eq(CP.expandPlans(st.plans, MON, '2027-02-02').map(x => x.date), ['2027-01-11', '2027-01-18', '2027-02-01']);
  const free = CP.freeEvenings({ ...st, work: [] }, '2027-01-11', 21); assert.ok(!free.includes('2027-01-11') && free.includes('2027-01-12') && free.includes('2027-01-25'));
  eq(CP.expandPlans([{ date: MON, time: '20:00', end: '00:00' }, { date: MON }], MON, MON).map(x => x.overnight).sort(), [false, true]);
});
test('free nights and evenings', () => {
  const st = busy({ work: [{ id: 'w', date: '2027-01-12', start: '16:00', end: '23:00' }, { id: 'n', date: '2027-01-13', start: '22:30', end: '07:00' }], plans: [{ id: 'p', title: 'Dinner', date: '2027-01-14', time: '19:00' }, { id: 'l', title: 'Lunch', date: '2027-01-15', time: '12:00' }] });
  is(CP.freeNights(st, MON, 14).length, 7); eq(CP.freeEvenings(st, MON, 14), ['2027-01-11', '2027-01-13', '2027-01-15', '2027-01-16', '2027-01-17']);
});

/* ---------- money ---------- */
test('typed money', () => {
  eq(['12.5', '$1,234.50', '.99', '0', '7.', ' $3 '].map(CP.toCents), [1250, 123450, 99, 0, 700, 300]);
  for (const no of ['', 'abc', '1.234', '-5', '1,23', '.', null]) is(CP.toCents(no), null, String(no));
  eq([0, 5, 123456789, -250].map(CP.fmtMoney), ['$0.00', '$0.05', '$1,234,567.89', '-$2.50']);
});
test('no penny is lost, at any split', () => {
  for (let cents = 1; cents < 400; cents += 7) for (let share = 0; share <= 100; share++) { const p = CP.split({ cents, share }); is(p.a + p.b, cents); assert.ok(p.a >= 0 && p.b >= 0 && Number.isInteger(p.a)); }
  eq(CP.split({ cents: 999, share: 50 }), { a: 500, b: 499 });
});
test('who owes whom', () => {
  const costs = [{ cents: 1000, paidBy: 'a', share: 50 }, { cents: 999, paidBy: 'b', share: 33 }];      // b owes 500, a owes 330
  eq(CP.balance(costs, []), { owes: 'b', to: 'a', cents: 170 }); eq(CP.balance(costs, [{ from: 'b', cents: 170 }]).cents, 0);
  eq(CP.balance([], [{ from: 'a', cents: 5 }]), { owes: 'b', to: 'a', cents: 5 });
  const st = { me: ALEX, settings: { names }, costs, settles: [] };
  is(CP.balanceText(st), 'Jordan owes you $1.70.'); is(CP.balanceText({ ...st, me: JORDAN }), 'You owe Alex $1.70.'); is(CP.balanceText({ ...st, costs: [] }), "You're all even.");
});

/* ---------- checks ---------- */
test('mistakes come back in plain words', () => {
  const err = (t, x, ctx) => CP.check(t, x, ctx).error;
  is(err('event', { kind: 'sport', kid: 'leo', title: 'Game', date: MON, time: '19:00', end: '18:00' }), 'This event ends before it starts. Check the times.');
  is(err('plan', { title: 'Party', date: MON, time: '21:00', end: '01:30' }), null); is(err('plan', { title: 'x', date: MON, time: '19:00', end: '19:00' }), 'This plan starts and ends at the same time. Check the times.'); is(err('plan', { title: 'x', date: MON, repeat: { days: [] } }), 'Pick at least one day of the week.');
  is(err('plan', { date: MON }), 'Give it a name, like Dinner with Sam.'); is(err('plan', { title: 'x', date: '2027-02-30' }), "That date doesn't look right.");
  is(err('event', { kind: 'sport', kid: 'gone', title: 'x', date: MON }, { kids: [{ id: 'leo' }] }), "That child isn't in this home any more. Pick another.");
  is(err('work', { date: MON, start: '22:00', end: '06:00' }), null); is(err('work', { date: MON, start: '22:00' }), 'When do you finish?');
  is(err('work', { date: MON, start: '22:00', end: '06:00', repeat: { days: [] } }), 'Pick at least one day of the week.');
  is(err('work', { date: MON, start: '22:00', end: '06:00', repeat: { days: [1], every: 5 } }), 'It can repeat every 1, 2, 3 or 4 weeks.');
  is(err('work', { date: MON, start: '22:00', end: '06:00', repeat: { days: [3], until: '2027-01-05' } }), 'It would end before it ever happens. Check the days and the last date.');
  is(err('bill', { title: 'Rent', cents: 0, due: MON }), 'The amount needs to be more than zero.'); is(err('cost', { title: 'x', cents: 10.5, paidBy: 'a', date: MON }), "That amount doesn't look right.");
  is(err('cost', { title: 'x', cents: 10, paidBy: 'a', date: MON, share: 101 }), 'The split needs to be between 0 and 100 percent.');
  is(err('holiday', { name: 'x', from: MON, to: '2027-01-01', side: 'a' }), 'The last night is before the first night.');
  is(err('swap', { nights: {} }), 'Pick at least one night.'); is(err('pattern', { kind: 'custom', start: MON, days: 'a'.repeat(57) }), 'A schedule can be up to 56 nights (8 weeks) before it repeats.');
  is(err('pattern', { kind: 'custom', start: MON, days: 'aXb' }), 'Every night needs a parent.'); is(err('message', '  '), 'Write something first.');
  is(err('kid', {}), "What's your child's name?"); is(err('gift', { kid: 'leo' }), "What's the gift?"); is(err('settle', { from: 'a' }), 'How much was it?'); is(err('handoff', { time: '25:00' }), "That time doesn't look right.");
  eq(Object.keys(CP.check('event', {}).errors), ['kind', 'kid', 'title', 'date']);
});
test('cleaning keeps known fields and starts a repeat on a real day', () => {
  const r = CP.check('event', { kind: 'sport', kid: 'leo', title: ' Soccer ', date: MON, junk: 1, repeat: { days: [4, 2, 2] }, bring: ['Ball', ' Ball', ''], skip: ['nope', '2027-01-07'], driver: null });
  eq(r.doc, { kind: 'sport', kid: 'leo', title: 'Soccer', date: '2027-01-05', repeat: { days: [2, 4], until: null }, bring: ['Ball'], skip: ['2027-01-07'] });
  eq(CP.check('holiday', { name: 'Break', from: MON, to: MON, side: 'alternate' }).doc, { name: 'Break', from: MON, to: MON, side: 'alternate', firstYearSide: 'a', year: 2027 });
});

/* ---------- the store, over a small pretend db ---------- */
function fakeDb(seed = {}) {
  const docs = new Map(Object.entries(seed)), subs = new Set(), db = { docs, writes: [], fail: null, loadFail: {} };
  const collOf = p => p.slice(0, p.lastIndexOf('/')), idOf = p => p.slice(p.lastIndexOf('/') + 1), copy = v => JSON.parse(JSON.stringify(v));
  const merge = (a, b) => { const r = { ...a }; for (const [k, v] of Object.entries(b)) r[k] = v && typeof v === 'object' && !Array.isArray(v) && r[k] && typeof r[k] === 'object' ? merge(r[k], v) : v; return r; };
  const tell = c => { for (const s of [...subs]) if (s.c === c) s.run(); };
  let n = 0;
  const write = async (op, path, data, fn) => { await null; const f = db.fail && db.fail(op, path); if (f) throw f; db.writes.push([op, path, data]); fn(); tell(collOf(path)); };
  db.put = (path, data) => { docs.set(path, data); tell(collOf(path)); };
  db.collection = c => ({
    doc(id = 'new' + ++n) { const path = c + '/' + id; return { id,
      set: d => write('set', path, d, () => docs.set(path, copy(d))),
      update: d => write('update', path, d, () => { if (!docs.has(path)) throw { code: 'invalid_argument', message: 'document does not exist' }; docs.set(path, merge(docs.get(path), copy(d))); }),
      get: async () => ({ exists: docs.has(path), data: () => docs.get(path) }),
      delete: () => write('delete', path, null, () => docs.delete(path)) }; },
    onSnapshot(next, error) {
      const s = { c, run: () => next({ docs: [...docs].filter(([p]) => collOf(p) === c).map(([p, d]) => ({ id: idOf(p), data: () => d })) }) };
      queueMicrotask(() => { if (db.loadFail[c]) return error(db.loadFail[c]); subs.add(s); s.run(); });
      return () => subs.delete(s);
    },
  });
  db.subs = subs;
  return db;
}
const NOW = new Date(2027, 0, 4, 12), BASE = { 'cp_settings/main': { names, pattern: CP.makePattern('2255', MON), handoff: { time: '15:30', place: 'School' }, pack: ['Backpack'] }, 'cp_kids/leo': { name: 'Leo' }, 'cp_kids/mia': { name: 'Mia' } };
async function open(me = ALEX, seed = {}, opts = {}) {
  const db = fakeDb({ ...structuredClone(BASE), ...seed }), s = CP.store(db, me, { now: () => NOW, isOffline: () => false, ...opts });
  await s.ready; return { db, s, errors: (() => { const out = []; s.on('error', e => out.push(e)); return out; })() };
}
const no = (p, msg, code) => assert.rejects(p, e => { assert.match(e.message, msg); if (code) is(e.code, code); return true; });

test('store: loads, stays live, and stops', async () => {
  const { db, s } = await open(); assert.ok(s.state.ready); eq(s.state.kids.map(k => k.name), ['Leo', 'Mia']);
  const seen = []; const off = s.on('change', (st, keys) => seen.push(keys[0]));
  db.put('cp_costs/x', { title: 'x', cents: 100, paidBy: 'a', share: 50, date: MON }); eq(seen, ['costs']); is(s.state.costs[0].id, 'x');
  off(); db.put('cp_costs/y', { title: 'y', cents: 100, paidBy: 'a', share: 50, date: MON }); is(seen.length, 1); is(s.state.costs.length, 2);
  s.stop(); is(db.subs.size, 0);
});
test('store: events save, change, skip once and go away', async () => {
  const { db, s } = await open();
  const id = await s.saveEvent({ kind: 'sport', kid: 'leo', title: 'Soccer', date: MON, place: 'Park', repeat: { days: [1], until: null } });
  is(db.docs.get('cp_events/' + id).by, 'u-alex');
  await s.saveEvent({ id, title: 'Football', place: '' }); const d = db.docs.get('cp_events/' + id); is(d.title, 'Football'); assert.ok(!('place' in d) && d.at === NOW.toISOString());
  await s.skipEventOnce(id, '2027-01-11'); eq(CP.dates(s.state.events[0], MON, '2027-01-18'), [MON, '2027-01-18']);
  await no(s.skipEventOnce(id, '2027-01-12'), /doesn't happen on that day/, 'form'); await no(s.saveEvent({ title: 'x' }), /what kind/, 'form');
  await s.removeEvent(id); is(s.state.events.length, 0); await no(s.removeEvent(id), /isn't there/);
});
test('store: private things go under my own id', async () => {
  const { db, s } = await open();
  await s.saveWork({ date: MON, start: '22:30', end: '07:00' }); await s.savePlan({ title: 'Run', date: MON }); const b = await s.saveBill({ title: 'Rent', cents: 5, due: '2027-01-31', repeat: 'month' });
  assert.ok(db.writes.every(w => w[1].startsWith('data/users/u-alex/cp_')));
  await s.markBillPaid(b, '2027-02-28'); is(CP.billsMonth(s.state.bills, '2027-02').left, 0); await s.markBillPaid(b, '2027-02-28', false); is(CP.billsMonth(s.state.bills, '2027-02').left, 5);
  await no(s.markBillPaid(b, '2027-02-27'), /isn't due/);
});
const rowsAt = (db, path) => Object.fromEntries([...db.docs].filter(([p]) => p.startsWith(path)));
test('store: this day and later, for events, work and plans, and back again', async () => {
  const { db, s } = await open(), rep = { days: [1, 3], until: '2027-03-01' };
  const make = { event: ['saveEvent', 'events', 'cp_events/', { kind: 'sport', kid: 'leo', title: 'Soccer', time: '17:00' }], plan: ['savePlan', 'plans', 'data/users/u-alex/cp_plans/', { title: 'Class', time: '22:00', end: '01:00' }], work: ['saveWork', 'work', 'data/users/u-alex/cp_work/', { start: '09:00', end: '17:00' }] };
  for (const [type, [save, k, path, doc]] of Object.entries(make)) {
    const id = await s[save]({ ...doc, date: MON, repeat: rep, skip: ['2027-01-06', '2027-01-20'] }), before = structuredClone(rowsAt(db, path)), find = i => s.state[k].find(x => x.id === i);
    const all = () => s.state[k].flatMap(x => CP.dates(x, MON, '2027-01-31')).sort(), was = all();
    const r = await s.changeFrom(type, id, '2027-01-13', { title: 'New', date: MON });
    is(find(id).repeat.until, '2027-01-12'); eq([find(r.id).title, find(r.id).date, find(r.id).repeat.until, find(r.id).skip], ['New', '2027-01-13', '2027-03-01', ['2027-01-20']]); assert.notEqual(find(id).title, 'New'); eq(all(), was);
    await s.undoFrom(JSON.parse(JSON.stringify(r))); eq(rowsAt(db, path), before);
    const e = await s.endFrom(type, id, '2027-01-13'); eq(all(), [MON, '2027-01-11']); await s.undoFrom(e); eq(rowsAt(db, path), before);
    const w = await s.changeFrom(type, id, MON, { title: 'All' }); eq([w.id, w.added, s.state[k].length, find(id).title, find(id).date], [id, null, 1, 'All', MON]); await s.undoFrom(w); eq(rowsAt(db, path), before);
    const gone = await s.endFrom(type, id, MON); is(s.state[k].length, 0); await s.undoFrom(gone); eq(rowsAt(db, path), before);
    await no(s.changeFrom(type, id, '2027-01-20', {}), /doesn't happen/); await no(s.endFrom(type, id, '2027-01-12'), /doesn't happen/); await no(s.changeFrom(type, id, '2027-01-13', { repeat: { days: [] } }), /at least one day/); await no(s.changeFrom(type, id, '2027-01-13', { date: '2027-01-12' }), /can't start before/); eq(rowsAt(db, path), before);
    const one = await s.changeFrom(type, id, '2027-01-13', { repeat: null }); eq(all(), [MON, '2027-01-11', '2027-01-13']); await s.undoFrom(one);
  }
  await no(s.changeFrom('bill', 'x', MON, {}), /can't be changed/); await no(s.undoFrom(null), /nothing to undo/);
  const p = await s.savePlan({ title: 'Once', date: MON }); await s.changeFrom('plan', p, MON, { title: 'Twice' }); is(s.state.plans.find(x => x.id === p).title, 'Twice');
  const q = await s.savePlan({ title: 'Yoga', date: MON, repeat: { days: [1], until: null } }); await s.skipPlanOnce(q, MON); is(CP.agenda(s.state, MON).items.filter(x => x.id === q).length, 0);
  const again = await s.changeFrom('plan', q, '2027-01-11', { title: 'Run' }); is(again.added, null, 'only skipped days come before it, so it is all of it');
});
test('store: every other week keeps its rhythm when changed from a day on', async () => {
  const { s } = await open(), id = await s.saveWork({ date: '2027-01-07', start: '22:00', end: '06:00', repeat: { days: [4], every: 2, until: null } });
  const r = await s.changeFrom('work', id, '2027-01-21', { repeat: { days: [2] } }); eq(CP.dates(s.state.work.find(x => x.id === r.id), MON, '2027-02-28'), ['2027-02-02', '2027-02-16']);
});
test('store: a change that fails halfway is taken back, and kids keep to their own', async () => {
  const { db, s } = await open(), id = await s.savePlan({ title: 'Yoga', date: MON, repeat: { days: [1], until: null } }), before = structuredClone(rowsAt(db, 'data/')), net = { code: 'unavailable', message: 'Failed to fetch' };
  db.fail = op => op === 'update' && net; await no(s.changeFrom('plan', id, '2027-01-11', { title: 'Run' }), /offline/, 'unavailable'); eq(rowsAt(db, 'data/'), before);
  db.fail = op => op !== 'set' && net; await no(s.changeFrom('plan', id, '2027-01-11', { title: 'Run' }), /half saved/, 'unavailable');
  const ev = kid => ({ kind: 'other', kid, title: 'Chess', date: MON, repeat: { days: [1], until: null } }), k = await open(KID, { 'cp_events/l': ev('leo'), 'cp_events/m': ev('mia') });
  await no(k.s.changeFrom('event', 'm', '2027-01-11', { title: 'x' }), /own things/, 'not_allowed'); await no(k.s.endFrom('event', 'm', '2027-01-11'), /own things/, 'not_allowed'); await no(k.s.changeFrom('event', 'l', '2027-01-11', { kid: 'mia' }), /own things/, 'not_allowed'); await no(k.s.undoFrom({ type: 'event', old: 'm', was: ev('mia') }), /own things/, 'not_allowed');
  await k.s.undoFrom(await k.s.changeFrom('event', 'l', '2027-01-11', { title: 'Club' })); is(k.s.state.events.length, 2); is(k.db.writes.length, 4);
});
test('store: alone, a parent changes nights and the pattern directly', async () => {
  const { db, s } = await open();
  eq(await s.setNight('2027-01-06', 'a', 'Trip'), { saved: ['2027-01-06'] }); eq(db.docs.get('cp_nights/2027-01-06'), { side: 'a', why: 'set', note: 'Trip', by: 'u-alex' });
  await s.setNight('2027-01-06', null); is(CP.sideOn(s.state, '2027-01-06'), 'b');
  eq(await s.setPattern(CP.makePattern('week', MON)), { saved: true }); is(s.state.settings.pattern.kind, 'week'); is(s.state.settings.names.a, 'Alex');
  await no(s.askSwap({ nights: { [MON]: 'b' } }), /hasn't joined yet/);
  db.fail = (op, p) => p.endsWith('01-13') && { code: 'unavailable', message: 'TypeError: Failed to fetch' };
  await no(s.setNights({ '2027-01-12': 'a', '2027-01-13': 'a' }), /Only 1 night saved \(Tue, Jan 12\).*offline/, 'unavailable');
});
test('store: a new pattern keeps the old one, set alone or agreed', async () => {
  const p2 = CP.makePattern('week', '2027-01-18'), p3 = CP.makePattern('223', '2027-02-01'), first = BASE['cp_settings/main'].pattern;
  const { db, s } = await open(); const was = CP.countMonth(s.state, '2027-01');
  await s.setPattern(p3); eq(db.docs.get('cp_settings/main').past, [first]); eq(CP.countMonth(s.state, '2027-01'), was);
  await s.setPattern(p2); eq(db.docs.get('cp_settings/main').past, [first], 'the later one is dropped'); is(s.state.settings.pattern.kind, 'week');
  const both = await open({ ...ALEX, bothIn: true }, { 'cp_swaps/p': { kind: 'pattern', pattern: p2, by: 'u-jordan', at: NOW.toISOString(), status: 'asked' } }, { answer: async () => {} });
  await both.s.answerSwap('p', true); eq(both.s.state.settings.past, [first]); is(CP.sideOn(both.s.state, '2027-01-06'), 'b');
});
test('store: with both parents in, holidays are asked for and applied on a yes', async () => {
  const db = fakeDb(structuredClone(BASE)), mk = (me, answer) => CP.store(db, { ...me, bothIn: true }, { now: () => NOW, isOffline: () => false, answer }), s = mk(ALEX), j = mk(JORDAN, async () => {}); await s.ready; await j.ready;
  const h = { name: 'Break', from: '2027-01-06', to: '2027-01-07', side: 'a' }, r = await s.saveHoliday(h, 'Please'); eq(Object.keys(r), ['asked']);
  const row = db.docs.get('cp_swaps/' + r.asked); is(row.kind, 'holiday'); is(row.note, 'Please'); eq(row.holiday.doc, h); assert.ok(row.holiday.id); is(s.state.holidays.length, 0);
  await no(s.saveHoliday(h), /already a request waiting for that holiday/);
  await j.answerSwap(r.asked, true); eq(j.state.holidays, [{ ...h, id: row.holiday.id }]); eq([CP.sideOn(j.state, '2027-01-06'), CP.nightOn(j.state, '2027-01-06').why], ['a', 'holiday']);
  db.put('cp_swaps/' + r.asked, { ...row, status: 'yes' }); db.put('cp_holidays/' + row.holiday.id, h);
  await no(s.saveHoliday({ id: row.holiday.id }), /Nothing is different/); const x = await s.removeHoliday(row.holiday.id); is(db.docs.get('cp_swaps/' + x.asked).holiday.doc, null); is(s.state.holidays.length, 1);
  await no(s.saveHoliday({ id: row.holiday.id, name: 'New' }), /already a request/); await j.answerSwap(x.asked, true); is(j.state.holidays.length, 0); is(CP.sideOn(j.state, '2027-01-06'), 'b');
});
test('store: the first settings can be made from nothing', async () => {
  const db = fakeDb(), s = CP.store(db, ALEX, { now: () => NOW, isOffline: () => false }); await s.ready; is(s.state.settings, null);
  await s.setPattern(CP.makePattern('223', MON)); await s.saveSettings({ names, pack: ['Shoes'], handoff: { time: '08:00', place: 'School' } });
  await s.saveSettings({ handoff: { place: '' } }); eq(s.state.settings.handoff, { time: '08:00', place: null }); is(s.state.settings.pattern.kind, '223');
  await no(s.saveSettings({ pattern: {} }), /other parent can agree/);
});
test('store: with both parents in, changes become requests', async () => {
  const { db, s } = await open({ ...ALEX, bothIn: true });
  const { asked } = await s.setNights({ '2027-01-06': 'a' }, 'Please'); is(db.docs.get('cp_swaps/' + asked).status, 'asked'); is(CP.sideOn(s.state, '2027-01-06'), 'b');
  assert.ok(![...db.docs.keys()].some(p => p.startsWith('cp_nights/')));
  await no(s.setNight('2027-01-06', 'a'), /already a request waiting for Wed, Jan 6/); await no(s.setNight(MON, 'a'), /already that way/); await no(s.answerSwap(asked, true), /other parent answers/, 'not_allowed');
  await s.cancelSwap(asked); is(s.state.swaps[0].status, 'cancelled'); await no(s.cancelSwap(asked), /already has an answer/);
  const p = await s.setPattern(CP.makePattern('week', MON)); is(db.docs.get('cp_swaps/' + p.asked).kind, 'pattern'); is(s.state.settings.pattern.kind, '2255'); await no(s.setPattern(CP.makePattern('223', MON)), /new schedule waiting/);
  assert.ok((await open(JORDAN)).s.state.me.bothIn, 'the second parent always asks');
});
test('store: answering yes shows at once and then follows the database', async () => {
  const swap = { kind: 'swap', nights: { '2027-01-06': 'a' }, note: 'Private', by: 'u-jordan', at: NOW.toISOString(), status: 'asked' }, calls = [];
  const { db, s } = await open({ ...ALEX, bothIn: true }, { 'cp_swaps/s': swap, 'cp_swaps/p': { ...swap, kind: 'pattern', nights: undefined, pattern: CP.makePattern('week', MON) }, 'cp_swaps/n': swap }, { answer: async (id, yes) => { calls.push([id, yes]); } });
  is(CP.toAnswer(s.state).length, 3); await s.answerSwap('s', true); eq(calls, [['s', true]]); eq(CP.nightOn(s.state, '2027-01-06'), { date: '2027-01-06', side: 'a', why: 'swap' }); is(CP.toAnswer(s.state).length, 2);
  db.put('cp_nights/2027-01-06', { side: 'b', why: 'set' }); is(CP.sideOn(s.state, '2027-01-06'), 'b', 'the real row wins');
  await s.answerSwap('p', true); is(s.state.settings.pattern.kind, 'week'); await s.answerSwap('n', false); is(s.state.swaps.find(x => x.id === 'n').status, 'no'); is(CP.sideOn(s.state, '2027-01-06'), 'b');
});
test('store: a refused answer changes nothing and is passed on', async () => {
  const { s, errors } = await open({ ...ALEX, bothIn: true }, { 'cp_swaps/s': { kind: 'swap', nights: { '2027-01-06': 'a' }, by: 'u-jordan', status: 'asked' } }, { answer: async () => { throw { code: 'form', message: 'That request was taken back.' }; } });
  await no(s.answerSwap('s', true), /^That request was taken back\.$/, 'form'); is(CP.sideOn(s.state, '2027-01-06'), 'b'); is(errors[0].where, 'answerSwap');
});
test('store: messages and what has been read', async () => {
  const { db, s } = await open(ALEX, { 'cp_messages/m': { text: 'Hi', by: 'u-jordan', at: '2027-01-04T10:00:00.5+00:00' } });
  is(CP.unread(s.state), 1); await s.markRead(); is(CP.unread(s.state), 0); const n = db.writes.length; await s.markRead(); is(db.writes.length, n);
  await s.sendMessage(' Hello '); is(s.state.messages[1].text, 'Hello'); await no(s.sendMessage(' '), /Write something/); is(CP.unread(s.state), 0);
});
test('store: packing and hand-off notes keep each other', async () => {
  const { s } = await open(), d = '2027-01-06';
  await s.packItem(d, 'Backpack'); await s.addPackItem(d, 'Kite'); await s.saveHandoff(d, { note: 'Good week', time: '16:00' }); await s.packItem(d, 'Kite'); await s.packItem(d, 'Backpack', false);
  eq(CP.packList(s.state, d), [{ text: 'Backpack', done: false, extra: false }, { text: 'Kite', done: true, extra: true }]); is(CP.handoffOn(s.state, d).time, '16:00');
  await s.saveHandoff(d, { time: '' }); is(CP.handoffOn(s.state, d).time, '15:30'); is(s.state.handoffs[d].note, 'Good week');
});
test('store: costs and settling up', async () => {
  const { db, s, errors } = await open(); await no(s.settleUp(), /all even/);
  const id = await s.addCost({ title: 'Shoes', cents: 3001 }); eq([s.state.costs[0].paidBy, s.state.costs[0].date], ['a', MON]);
  await no(s.settleUp({ cents: 9999 }), /more than what is owed/); eq((await s.settleUp({ cents: 500 })).cents, 500); assert.ok(!s.state.costs[0].settled);
  db.fail = (op, p) => p.startsWith('cp_costs') && { code: 'unavailable', message: 'x' };
  const r = await s.settleUp({ how: 'Cash' }); is(r.cents, 1000); assert.match(r.warning, /payment is saved/); is(errors.at(-1).error.code, 'partial'); is(CP.balance(s.state.costs, s.state.settles).cents, 0); await no(s.settleUp(), /all even/);
  db.fail = null; const id2 = await s.addCost({ title: 'Hat', cents: 200, paidBy: 'b' }); await s.settleUp(); await no(s.addCost({ id: id2, cents: 1 }), /already settled/); await no(s.removeCost(id), /already settled/);
});
test('store: kids, holidays and gifts', async () => {
  const { db, s } = await open(); await s.saveKid({ id: 'leo', birthday: '2018-02-28' }); is(db.docs.get('cp_kids/leo').name, 'Leo');
  for (const n of 'abcd') await s.saveKid({ name: n }); await no(s.saveKid({ name: 'e' }), /six kids/);
  const { saved: h } = await s.saveHoliday({ name: 'Break', from: '2027-01-06', to: '2027-01-06', side: 'a' }); is(CP.nightOn(s.state, '2027-01-06').name, 'Break'); eq(await s.removeHoliday(h), { saved: h }); is(CP.nightOn(s.state, '2027-01-06').why, 'pattern');
  const g = await s.saveGift({ kid: 'leo', title: 'Kite' }); await s.claimGift(g); is(s.state.gifts[0].claimedBy, 'a'); await s.claimGift(g, false); is(s.state.gifts[0].claimedBy, null); await s.saveGift({ id: g, note: 'Red' }); is(s.state.gifts[0].note, 'Red');
});
test("store: a gift the other parent has can't be taken, even when this phone hasn't noticed yet", async () => {
  const { db, s } = await open(ALEX, { 'cp_gifts/g': { kid: 'leo', title: 'Kite' } }); const row = { kid: 'leo', title: 'Kite', claimedBy: 'b' };
  db.docs.set('cp_gifts/g', row); is(s.state.gifts[0].claimedBy, undefined); const n = db.writes.length;
  await no(s.claimGift('g'), /^Jordan is already getting that one\.$/, 'form'); await no(s.claimGift('g', false), /already getting/); is(db.writes.length, n); eq(db.docs.get('cp_gifts/g'), row);
});
test("store: people's own names win over the ones in the settings", async () => {
  const { s } = await open({ ...ALEX, names: { a: 'Al' } }, { 'cp_costs/c': { title: 'x', cents: 200, paidBy: 'a', share: 50, date: MON } });
  is(CP.nameOf(s.state, 'a', { plain: true }), 'Al'); is(CP.nameOf(s.state, 'b'), 'Jordan'); s.setMe({ names: { b: 'Jo' } }); eq(s.state.names, { a: 'Al', b: 'Jo' });
  is(CP.balanceText(s.state), 'Jo owes you $1.00.'); is(CP.requestText(s.state, { kind: 'swap', by: 'x', nights: { [MON]: 'b' } }), 'Jo asked to change Mon, Jan 4.'); assert.match(CP.previewSwap(s.state, { [MON]: 'b' }).text, /^Jo gets/);
  s.setMe({ names: { b: '' } }); is(CP.nameOf(s.state, 'b'), 'Jordan'); is(CP.nameOf({ settings: null }, 'b'), 'Parent 2');
});
test('store: a kid only sees and changes what the contract allows', async () => {
  const { db, s } = await open(KID, { 'cp_messages/m': { text: 'secret' }, 'cp_costs/c': {}, 'cp_events/m': { kind: 'other', kid: 'mia', title: 'Dance', date: MON }, 'cp_events/l': { kind: 'other', kid: 'leo', title: 'Chess', date: MON } });
  eq([...db.subs].map(x => x.c).sort(), ['cp_events', 'cp_handoff', 'cp_holidays', 'cp_kids', 'cp_nights', 'cp_settings', 'data/users/u-leo/cp_bills', 'data/users/u-leo/cp_plans', 'data/users/u-leo/cp_work']);
  is(s.state.messages.length, 0); is(s.state.events.length, 2); assert.ok(!CP.can(KID, 'costs') && CP.can(KID, 'nights') && !CP.can(KID, 'nights', 'write'));
  const id = await s.saveEvent({ kind: 'sport', title: 'Practice', date: MON }); is(db.docs.get('cp_events/' + id).kid, 'leo'); await s.removeEvent(id); await s.packItem(MON, 'Backpack'); await s.savePlan({ title: 'Read', date: MON });
  const before = db.writes.length, bad = [s.saveEvent({ kind: 'sport', kid: 'mia', title: 'x', date: MON }), s.saveEvent({ id: 'm', title: 'x' }), s.saveEvent({ id: 'l', kid: 'mia' }), s.removeEvent('m'), s.setNight(MON, 'b'), s.setPattern({}), s.askSwap({}), s.cancelSwap('x'), s.answerSwap('x', true), s.sendMessage('x'), s.markRead(),
    s.addCost({}), s.removeCost('c'), s.settleUp(), s.saveKid({}), s.removeKid('leo'), s.saveHoliday({}), s.removeHoliday('x'), s.saveGift({}), s.removeGift('x'), s.claimGift('x'), s.saveSettings({})];
  for (const p of bad) p.catch(() => {});
  for (const p of bad) await no(p, /./, 'not_allowed'); is(db.writes.length, before);
});
test('store: errors come through in plain words with their code, and nothing is silent', async () => {
  let off = false; const { db, s, errors } = await open(ALEX, {}, { isOffline: () => off });
  const plan = { title: 'x', date: MON };
  for (const [e, msg, code] of [[{ code: 'unavailable', message: 'TypeError: Failed to fetch' }, /look offline/, 'unavailable'], [{ code: 'invalid_argument', message: 'new row violates row-level security policy' }, /not be allowed/, 'invalid_argument'], [{ code: 'quota_exceeded', message: 'disk' }, /out of space/, 'quota_exceeded'], [{ code: 'unavailable', message: 'Only a parent can do that.' }, /^Only a parent can do that\.$/, 'unavailable']]) {
    db.fail = () => e; await no(s.savePlan(plan), msg, code); is(errors.at(-1).error.detail, e.message);
  }
  is(errors.length, 4); is(s.state.plans.length, 0); off = true; await no(s.savePlan(plan), /./); is(s.state.offline, true);
});
test('store: a part that fails to load is reported, guarded and can be tried again', async () => {
  const db = fakeDb(structuredClone(BASE)); db.loadFail = { cp_costs: { code: 'unavailable', message: 'Failed to fetch' }, cp_gifts: { code: 'invalid_argument', message: 'no' } };
  const s = CP.store(db, ALEX, { isOffline: () => false }), errors = []; s.on('error', e => errors.push(e.where)); await s.ready;
  eq(errors.sort(), ['load costs', 'load gifts']); assert.match(s.state.errors.costs.message, /couldn't load.*offline/); is(s.state.kids.length, 2); await no(s.addCost({ title: 'x', cents: 5 }), /hasn't loaded yet/);
  db.loadFail = {}; s.retry(); await new Promise(r => setTimeout(r, 5)); eq(s.state.errors, {}); await s.addCost({ title: 'x', cents: 5 }); s.stop();
});

/* ---------- the demo ---------- */
test('demo: every row passes its own check and the day looks alive, whatever today is', async () => {
  const type = { cp_settings: 'settings', cp_kids: 'kid', cp_nights: 'night', cp_swaps: 'swap', cp_holidays: 'holiday', cp_events: 'event', cp_handoff: 'handoff', cp_messages: 'message', cp_costs: 'cost', cp_settles: 'settle', cp_gifts: 'gift', cp_work: 'work', cp_plans: 'plan', cp_bills: 'bill' };
  for (const now of [new Date(2026, 11, 22, 10), new Date(2028, 1, 29, 8), new Date(2027, 2, 13, 23, 30), new Date(2026, 11, 31, 0, 10)]) {
    const d = HB_COPARENT_DEMO(now), today = CP.today(now);
    for (const [path, data] of d.docs) { const t = type[path.split('/').at(-2)]; if (!t) continue; const r = CP.check(t, data, { kids: [{ id: 'leo' }, { id: 'mia' }] }); is(r.error, null, path); if (t === 'event' || t === 'work') is(r.doc.date, data.date, path); }
    const s = CP.store(fakeDb(Object.fromEntries(d.docs)), { id: d.me, ...d.members[0], bothIn: true }, { now: () => now, isOffline: () => false }), st = await s.ready;
    is(CP.toAnswer(st).length, 1); is(CP.unread(st), 2); is(st.messages.length, 12); eq(st.kids.map(k => CP.age(k.birthday, today)), [9, 6]);
    is(CP.sideOn(st, today), 'a'); is(CP.nextHandoff(st, today).date, CP.addDays(today, 3)); assert.ok(CP.previewSwap(st, CP.toAnswer(st)[0].nights).changes.length === 2);
    eq(CP.agenda(st, CP.addDays(today, 1)).overlaps.map(o => o.text), ['You work until 6 and Soccer practice is at 5:15']); assert.ok(CP.balance(st.costs, st.settles).cents > 0); assert.ok(CP.freeEvenings(st, today).length);
    is(CP.balance(st.costs.filter(c => c.settled), st.settles).cents, 0); s.stop();
  }
});

test('the day the first schedule starts has no made-up hand-off', () => {
  const st = sched(CP.makePattern('2255', '2026-12-22', 'a'));
  is(CP.handoffOn(st, '2026-12-22'), null); is(CP.sideAt(st, '2026-12-22', '07:00'), 'a'); is(CP.handoffOn(st, '2026-12-24').to, 'b');
  const set = { ...st, nights: { '2026-12-21': { side: 'b', why: 'set' } } };
  is(CP.handoffOn(set, '2026-12-22').from, 'b');                 // a night someone did put in counts
});
