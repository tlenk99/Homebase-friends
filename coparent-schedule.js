/* Co-parenting: the Schedule tab and its pages: nights, pattern (the repeating schedule), swap (requests), holidays.
 *
 *   CoParent.patternPicker({ value, handoff, onchange }) → element. First-time setup uses it too.
 *     value: the pattern to start from ({ kind, days, start }) or null. handoff: { time, place }; leave it out to hide those two fields.
 *     onchange(pattern, handoff) runs now and on every change. pattern is ready for store.setPattern, or null while it isn't complete;
 *     handoff is ready for store.saveSettings({ handoff }). */
(() => {
'use strict';
const CoParent = window.CoParent, { screen, h, go, back, toast, save, ui } = CoParent;
const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
const nights = n => n === 1 ? '1 night' : `${n} nights`;
const bothIn = c => !!c.store.state.me.bothIn;
const mySide = c => c.me.side || 'a';
const them = c => c.sideName(c.otherSide);
const kidsWord = c => { const k = ui.kids(c); return k.length ? c.core.listWords(k.map(x => x.name)) : 'the kids'; };
const withWho = (c, side) => side ? (side === c.me.side ? 'with you' : 'with ' + c.sideName(side)) : 'not set';
const noHoliday = (st, d, C) => C.sideOn({ ...st, nights: {} }, d);      // the usual schedule, before any single night was changed
const hasPattern = st => !!(st.settings && st.settings.pattern);
const patternName = (c, p) => !p ? '' : p.kind === 'custom' ? `Your own, repeats every ${nights(p.days.length)}` : c.core.PATTERNS[p.kind].name;
/** Redraw, and put the focus back on the same button. */
function redraw(box, ...els) {
  const a = document.activeElement, inside = a && box.contains(a), all = () => [...box.querySelectorAll('button')], at = inside ? all().indexOf(a) : -1, label = inside && (a.getAttribute('aria-label') || a.textContent);
  box.replaceChildren(...els.flat(3).filter(Boolean));
  if (inside) { const now = all(), to = now.find(b => (b.getAttribute('aria-label') || b.textContent) === label) || now[at]; if (to) to.focus({ preventScroll: true }); }
}
function monthHead(c, ym, move, title) {
  return h('div', { class: 'cps-mhead' }, title,
    h('button', { type: 'button', class: 'cps-arrow', 'aria-label': 'Month before, ' + c.core.fmtMonth(c.core.addMonths(ym + '-01', -1)), onclick: () => move(-1) }, ui.ic('prev')),
    h('button', { type: 'button', class: 'cps-arrow', 'aria-label': 'Next month, ' + c.core.fmtMonth(c.core.addMonths(ym + '-01', 1)), onclick: () => move(1) }, ui.ic('next')));
}
const step = (c, ym, n) => c.core.addMonths(ym + '-01', n).slice(0, 7);
/** "15 nights, was 14" for each home. */
function tally(c, before, after) {
  const line = s => h('p', null, h('i', { class: ui.tone(s), 'aria-hidden': 'true' }), h('span', { text: s === c.me.side ? 'With you' : c.sideName(s) }),
    h('b', { text: nights(after[s]) + (before[s] === after[s] ? ', no change' : `, was ${before[s]}`) }));
  return h('div', { class: 'cps-tally' }, line(mySide(c)), line(c.otherSide));
}
const spanWord = (C, from, to) => C.monthOf(from) === C.monthOf(to) ? C.fmtMonth(from) : `${C.fmtMonth(from)} to ${C.fmtMonth(to)}`;

/* ---------- rows used in more than one place ---------- */
function eventRow(c, e, onDay) {
  const C = c.core, st = c.store.state, k = ui.KIND[e.kind] || ui.KIND.other;
  const at = e.time ? (onDay ? `${C.sayTime(e.time)}${e.end ? ' to ' + C.sayTime(e.end) : ''}` : `${C.relDay(e.date)} at ${C.sayTime(e.time)}`) : onDay ? '' : C.relDay(e.date);
  const drive = e.driver ? (e.driver === c.me.side ? 'you’re driving' : `${c.sideName(e.driver)} is driving`) : '';
  return ui.row({ icon: k[0], tone: k[1], title: e.title, sub: [at, ui.kids(c).length > 1 ? C.kidName(st, e.kid) : '', drive || e.place].filter(Boolean).join(', '), onclick: () => go('event', { id: e.id, date: e.date }) });
}
function handoffRow(c, x, onDay) {
  const C = c.core, kid = c.me.role === 'kid', name = c.sideName(x.to);
  return ui.row({ icon: 'car', tone: 'orange', title: kid ? `You go to ${name}’s` : x.to === c.me.side ? 'You pick up' : `${name} picks up`,
    sub: [onDay ? (x.time ? cap(C.sayTime(x.time)) : '') : C.relDay(x.date) + (x.time ? ' at ' + C.sayTime(x.time) : ''), x.place].filter(Boolean).join(', '), onclick: () => go('handoff', { date: x.date }) });
}
const ASKS = { pattern: 'a new schedule', holiday: 'a holiday change', swap: 'a swap' };
function requestDates(c, s) {
  const C = c.core;
  if (s.kind === 'pattern') return `${patternName(c, s.pattern)}, from ${C.fmtDay(s.pattern.start)}`;
  if (s.kind === 'holiday') { const d = s.holiday.doc, old = c.store.state.holidays.find(x => x.id === s.holiday.id); return d ? `${d.name}, ${C.fmtRange(d.from, d.to)}` : `Remove ${old ? old.name : 'a holiday'}`; }
  const d = Object.keys(s.nights || {}).sort(); return d.length > 3 ? `${nights(d.length)} between ${C.fmtDay(d[0])} and ${C.fmtDay(d[d.length - 1])}` : C.listWords(d.map(x => C.fmtDay(x)));
}
function waitingRow(c, s) {
  const mine = s.by === c.me.id, open = () => go('swap', { id: s.id });
  return ui.row({ icon: 'swap', tone: 'violet', title: mine ? `Waiting for ${them(c)}` : `${them(c)} asks for ${ASKS[s.kind] || 'a change'}`, sub: requestDates(c, s),
    ...(mine ? { onclick: open } : { right: ui.btn('Answer', open, 'main') }) });
}
const waiting = (c, kind) => c.me.role === 'kid' ? [] : c.store.state.swaps.filter(s => s.status === 'asked' && (!kind || s.kind === kind)).sort((x, y) => (x.by === c.me.id) - (y.by === c.me.id));

/** One clear step before anything goes to the other parent: what it does, a note, and that they are asked first. */
function askSheet(c, { title, about, send, done }) {
  return ui.formSheet({ title, saveText: `Ask ${them(c)}`, value: {},
    intro: h('div', { class: 'cps-ask' }, about, ui.note(`${them(c)} will be asked to say yes. Nothing changes until then.`)),
    fields: [{ name: 'note', label: `Note to ${them(c)} (optional)`, type: 'long', max: 500, rows: 2 }],
    save: async v => { await send(v.note || undefined); toast(`Sent. ${them(c)} will be asked.`); setTimeout(done, 0); } });
}

/* ---------- painting: tap a night, or slide sideways across several ----------
   grid holds one button per night, in order. begin() keeps a copy, over(i, j) fills from the first to the current night,
   undo() goes back to the copy when the phone takes the finger for scrolling. */
function paintable(grid, { begin, over, undo }) {
  let from = -1, last = -1, moved = false;
  const cells = () => [...grid.querySelectorAll('button.cp-day')];
  grid.classList.add('cps-paint');
  grid.addEventListener('pointerdown', e => { const b = e.target.closest('button.cp-day'); grid.dragged = false; if (!b || e.button) return; from = last = cells().indexOf(b); moved = false; begin(); });
  grid.addEventListener('pointermove', e => {
    if (from < 0) return;
    const el = document.elementFromPoint(e.clientX, e.clientY), i = el ? cells().indexOf(el.closest('button.cp-day')) : -1;
    if (i < 0 || i === last) return;
    last = i; moved = grid.dragged = true; over(Math.min(from, i), Math.max(from, i));
  });
  const end = () => { from = -1; };
  grid.addEventListener('pointerup', end); window.addEventListener('pointerup', end); CoParent.ctx.onLeave(() => window.removeEventListener('pointerup', end));
  grid.addEventListener('pointercancel', () => { if (from >= 0 && moved) undo(); from = -1; });
  return grid;
}
/** Move the new look onto the buttons that are there, so a finger or the focus never loses its place. */
function sync(grid, fresh) {
  [...fresh.children].forEach((n, i) => { const o = grid.children[i]; if (o.className !== n.className) o.className = n.className;
    for (const a of ['aria-label', 'aria-pressed']) if (n.hasAttribute(a)) o.setAttribute(a, n.getAttribute(a)); });
}
function brushes(c, value, onpick, extra) {
  const list = [[mySide(c), c.me.side ? 'You' : c.sideName('a'), 'home'], [c.otherSide, them(c), 'home'], ...(extra ? [[null, extra, 'repeat']] : [])];
  const box = h('div', { class: 'cps-brush', role: 'group', 'aria-label': 'Paint nights for' });
  list.forEach(([v, text, ico]) => box.append(h('button', { type: 'button', class: v ? ui.tone(v) : 'usual', 'aria-pressed': String(v === value), onclick: e => { box.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); onpick(v); } }, ui.ic(ico), h('span', { text }))));
  return box;
}

/* ================= the tab ================= */
const view = { ym: null, day: null, on: null };
const CAL = '<path d="M8 2v4M16 2v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01"/><rect width="18" height="18" x="3" y="4" rx="2"/>';
function freshView(c) { const t = c.core.today(); if (view.on !== t) Object.assign(view, { ym: t.slice(0, 7), day: null, on: t }); return view; }
screen('schedule', { title: 'Schedule', icon: CAL,
  heading: c => { const v = freshView(c), m = c.core.fmtMonth(v.ym); return v.ym.slice(0, 4) === c.core.today().slice(0, 4) ? m.split(' ')[0] : m; },
  sub: c => { const n = c.core.nextHandoff(c.store.state, c.core.today(), c.core.nowTime()); return n ? `Next hand-off is ${c.core.relDay(n.date)}${n.time ? ' at ' + c.core.sayTime(n.time) : ''}` : ''; },
  badge: c => c.me.role === 'kid' ? 0 : c.core.toAnswer(c.store.state).length,
  add: { label: 'Add something for the kids', run: () => CoParent.openEvent && CoParent.openEvent({ date: view.day || undefined }) },
  render(root, c, params) {
    const C = c.core, kid = c.me.role === 'kid', top = h('div'), below = h('div', { class: 'cps-below' });
    freshView(c); if (C.isDate(params.date)) { view.day = params.date; view.ym = params.date.slice(0, 7); }
    root.append(top, below);
    const move = n => { view.ym = step(c, view.ym, n); view.day = null; paint(); CoParent.paintTop(); };
    const pick = d => { view.day = view.day === d ? null : d; paint();
      if (view.day) { const r = below.getBoundingClientRect(), room = innerHeight - 200; if (r.top > room) window.scrollBy({ top: r.top - room, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); } };
    const holidaysIn = (st, from, to) => { const out = []; for (const d of C.datesIn(from, to)) { const x = C.nightOn(st, d); if (x.why !== 'holiday') continue; const l = out[out.length - 1]; if (l && l.name === x.name && C.addDays(l.to, 1) === d) l.to = d; else out.push({ name: x.name, from: d, to: d, date: d, holiday: true }); } return out; };
    const holidayRow = x => ui.row({ icon: 'star', tone: 'yellow', title: x.name, sub: C.fmtRange(x.from, x.to), ...(kid ? {} : { onclick: () => go('holidays') }) });

    function dayPart(st, d) {
      const a = C.agenda(st, d), n = a.night, why = n.why === 'holiday' ? n.name : (n.why === 'swap' || n.why === 'set') && hasPattern(st) ? 'Different from the usual schedule' : '';
      const own = a.items.filter(x => ['work', 'plan', 'bill'].includes(x.type)), events = a.items.filter(x => x.type === 'event'), rel = C.relDay(d);
      const out = [ui.section(rel === C.fmtDay(d) ? rel : `${cap(rel)}, ${C.fmtRange(d, d)}`, { text: 'Show the week', onclick: () => pick(d) },
        n.side ? ui.row({ icon: 'moon', tone: ui.tone(n.side) === 'you' ? 'blue' : 'orange', title: n.side === c.me.side ? 'Your night' : `${c.sideName(n.side)}’s night`, sub: [why, n.note].filter(Boolean).join('. ') })
          : ui.row({ icon: 'moon', title: 'No one is set for this night yet' }),
        a.handoff ? handoffRow(c, a.handoff, true) : null, events.map(e => eventRow(c, e, true)),
        events.length ? null : h('p', { class: 'cps-quiet', text: 'Nothing planned for the kids.' }),
        CoParent.openEvent ? h('div', { class: 'cp-btns' }, ui.btn(kid ? 'Add something' : 'Add for the kids', () => CoParent.openEvent({ date: d }), 'soft', 'plus')) : null)];
      if (!kid && (own.length || a.overlaps.length)) out.push(ui.section('Only you can see this', null, h('p', { class: 'cp-hint', text: 'Your own work, plans and bills that day.' }),
        a.overlaps.map(o => ui.row({ icon: 'clock', tone: 'yellow', title: o.text, sub: 'These overlap' })), own.map(x => ownRow(c, x))));
      return out;
    }
    function weekPart(st) {
      const t = C.today(), here = view.ym === t.slice(0, 7), from = here ? t : view.ym + '-01', to = here ? C.addDays(t, 6) : C.monthEnd(from), late = C.nowTime();
      let list = C.expandEvents(st.events, from, to).filter(e => e.date !== t || !e.time || (e.end || e.time) >= late);
      const offs = here ? C.datesIn(from, to).map(d => C.handoffOn(st, d)).filter(x => x && (x.date !== t || !x.time || x.time >= late)).map(x => ({ ...x, off: true })) : [];
      const all = [...list, ...offs, ...holidaysIn(st, from, to)].sort((x, y) => x.date < y.date ? -1 : x.date > y.date ? 1 : (x.time || '') < (y.time || '') ? -1 : 1), max = here ? 14 : 8;
      return ui.section(here ? 'Coming week' : `In ${C.fmtMonth(from).split(' ')[0]}`, null,
        all.length ? all.slice(0, max).map(x => x.holiday ? holidayRow(x) : x.off ? handoffRow(c, x) : eventRow(c, x))
          : ui.empty(here ? 'Nothing planned for the next seven days.' : 'Nothing planned this month yet.'),
        all.length > max ? h('p', { class: 'cps-quiet', text: `And ${all.length - max} more. Tap a day to see it.` }) : null);
    }
    function paint() {
      const st = c.store.state; if (!st.ready) return;
      const marks = {}; for (const e of C.expandEvents(st.events, view.ym + '-01', C.monthEnd(view.ym))) (marks[e.date] = marks[e.date] || []).push(e.kind);
      const count = C.countMonth(st, view.ym), set = count.a + count.b > 0, now = C.today().slice(0, 7);
      redraw(top, waiting(c).length ? h('div', { class: 'cps-waiting' }, waiting(c).map(s => waitingRow(c, s))) : null,
        monthHead(c, view.ym, move, set ? ui.key(c, count) : h('p', { class: 'cp-key', text: 'Nights aren’t set yet' })),
        ui.month(c, view.ym, { marks, onpick: pick, picked: new Set(view.day ? [view.day] : []) }),
        !set && !hasPattern(st) ? (kid ? null : h('div', { class: 'cps-start' }, h('p', { text: `Whose nights are whose? Pick a schedule that repeats, or paint the nights yourself.` }), h('div', { class: 'cp-btns' }, ui.btn('Pick a schedule', () => go('pattern'), 'main'), ui.btn('Paint the nights', () => go('nights')))))
          : h('div', { class: 'cp-btns' }, kid ? null : ui.btn(view.day ? 'Change this night' : 'Change nights', () => go('nights', { date: view.day || (view.ym === now ? null : view.ym + '-01') }), 'soft', 'edit'),
            view.ym !== now ? ui.btn('Back to today', () => { view.ym = now; view.day = null; paint(); CoParent.paintTop(); }, 'text') : null));
      const past = kid ? 0 : st.swaps.filter(s => s.status !== 'asked').length, next = kid ? null : nextHolidays(c)[0];
      redraw(below, view.day ? dayPart(st, view.day) : weekPart(st),
        kid ? null : ui.section('How it repeats', null,
          ui.row({ icon: 'repeat', tone: 'blue', title: 'Repeating schedule', sub: hasPattern(st) ? patternName(c, st.settings.pattern) : 'Not picked yet', onclick: () => go('pattern') }),
          ui.row({ icon: 'star', tone: 'yellow', title: 'Holidays and breaks', sub: next ? `Next is ${next.name}, ${C.fmtRange(next.next.from, next.next.to)}` : 'Set who has them', onclick: () => go('holidays') }),
          past ? ui.row({ icon: 'swap', tone: 'violet', title: 'Past requests', sub: past === 1 ? '1 request' : `${past} requests`, onclick: () => go('swap') }) : null));
    }
    c.live(paint);
  } });
/** One of my own things on a day: work, a plan or a bill. */
function ownRow(c, x, more) {
  const C = c.core, k = ui.KIND[x.type], until = x.end ? C.sayTime(x.end) + (x.overnight && !x.carry ? ' the next day' : '') : '';
  const at = x.type === 'bill' ? { paid: 'Paid', auto: 'Paid by itself', late: 'Past its date', due: 'Due' }[x.state] : x.carry ? `Until ${until}, from the night before` : x.time ? cap(C.sayTime(x.time)) + (until ? ' to ' + until : '') : 'Any time';
  return ui.row({ icon: k[0], tone: k[1], title: x.title, sub: [more, at, x.place].filter(Boolean).join(', '), right: x.type === 'bill' ? C.fmtMoney(x.cents) : null, onclick: more ? null : () => go('mine') });
}

/* ================= put in or change nights ================= */
const draft = { nights: {}, mode: 'now', brush: undefined, ym: null };
const clearDraft = () => Object.assign(draft, { nights: {}, mode: 'now', brush: undefined, ym: null });
screen('nights', { title: 'Change nights', who: 'parent', tab: false, icon: CAL, sub: () => 'Pick a home, then tap or slide across nights',
  leave() { const n = Object.keys(draft.nights).length; if (n) setTimeout(() => { if (location.hash === '#nights' || location.hash === '#pattern' || !Object.keys(draft.nights).length) return; toast('Those nights aren’t saved yet.', { action: { text: 'Go back', run: () => go('nights') } }); }, 60); },
  render(root, c, params) {
    const C = c.core, box = h('div'); root.append(box);
    let grid = null, gridYm = '', copy = {}, bar, info, said, brushBox, ready = false;
    const st = () => c.store.state, cur = d => C.sideOn(st(), d), usual = d => noHoliday(st(), d, C);
    const open = () => draft.mode === 'blank' || !hasPattern(st());
    const eff = () => Object.fromEntries(Object.entries(draft.nights).map(([d, s]) => [d, s === null ? usual(d) : s]));
    const shown = d => d in draft.nights ? (draft.nights[d] === null ? usual(d) : draft.nights[d]) : draft.mode === 'blank' ? null : cur(d);
    const changes = () => C.previewSwap(st(), eff()).changes;
    const put = (d, s) => { const same = (s === null ? usual(d) : s) === cur(d); if (same && (draft.mode !== 'blank' || s === null)) { delete draft.nights[d]; return false; } draft.nights[d] = s; return true; };
    const dayAt = i => C.addDays(draft.ym + '-01', i);
    const tap = d => { if (grid.dragged) { grid.dragged = false; return; }
      if (d in draft.nights && draft.nights[d] === draft.brush) { delete draft.nights[d]; said.textContent = ''; }
      else { const did = put(d, draft.brush), now = shown(d); said.textContent = did ? '' : `${C.fmtDay(d)} is ${draft.brush === null ? 'as usual' : 'already ' + withWho(c, now)}.`; }
      paint(); };
    const cal = () => { const ch = new Set(changes().map(x => x.date)); return ui.month(c, draft.ym, { sideOn: shown, onpick: tap, picked: open() ? new Set() : ch, label: 'Nights in ' + C.fmtMonth(draft.ym) }); };
    /** Painted nights with no gaps can become a schedule that repeats. */
    const run = () => { const d = Object.keys(draft.nights).filter(x => draft.nights[x]).sort(); return d.length > 1 && d.length <= 56 && C.daysBetween(d[0], d[d.length - 1]) === d.length - 1 ? d : null; };

    function build() {
      const s = st(), d0 = C.isDate(params.date) ? params.date : C.today();
      if (!draft.ym) draft.ym = d0.slice(0, 7);
      if (draft.brush === undefined) { const at = C.isDate(params.date) ? cur(params.date) : null; draft.brush = at ? C.other(at) : mySide(c); }
      const single = Object.keys(s.nights).length, erase = hasPattern(s) ? 'Usual' : !bothIn(c) && single ? 'Clear' : null;
      if (draft.brush === null && !erase) draft.brush = mySide(c);
      info = h('div', { class: 'cps-info' }); bar = h('div', { class: 'cps-savebar', hidden: true }); said = h('p', { class: 'cp-hint cps-said', role: 'status' });
      brushBox = brushes(c, draft.brush, v => { draft.brush = v; said.textContent = ''; }, erase);
      const calBox = h('div');
      redraw(box, brushBox, hasPattern(s) ? h('div', { class: 'cps-from' }, h('span', { class: 'cp-lab', text: 'Start from' }), ui.seg([['now', 'The schedule now'], ['blank', 'Empty']], draft.mode, v => { draft.mode = v; if (v === 'now') for (const [d, x] of Object.entries(draft.nights)) put(d, x); paint(); }, 'Start from')) : null, calBox, said, info, bar);
      box.cal = calBox; grid = null; ready = true;
    }
    const move = n => { draft.ym = step(c, draft.ym, n); said.textContent = ''; paint(); };
    function paint() {
      if (gridYm !== draft.ym || !grid) {
        gridYm = draft.ym; grid = paintable(cal(), { begin: () => { copy = { ...draft.nights }; }, undo: () => { draft.nights = { ...copy }; paint(); },
          over: (i, j) => { draft.nights = { ...copy }; for (let k = i; k <= j; k++) put(dayAt(k), draft.brush); said.textContent = ''; paint(); } });
        redraw(box.cal, monthHead(c, draft.ym, move, h('h2', { text: C.fmtMonth(draft.ym) })), grid);
      } else sync(grid, cal());
      const p = C.previewSwap(st(), eff()), n = p.changes.length, gaps = open() ? C.datesIn(draft.ym + '-01', C.monthEnd(draft.ym)).filter(d => !shown(d)).length : 0, r = open() ? run() : null;
      info.replaceChildren(...[
        open() && gaps ? h('p', { class: 'cps-quiet', text: `${nights(gaps)} still open${hasPattern(st()) ? '. Those stay the way they are now.' : '.'}` }) : null,
        r ? ui.btn(`Repeat these ${nights(r.length)}`, () => go('pattern', { days: r.map(d => draft.nights[d]).join(''), start: r[0] }), 'soft', 'repeat') : null,
        n ? ui.section('What changes', { text: 'Start over', onclick: () => { draft.nights = {}; paint(); brushBox.querySelector('button').focus(); } }, h('p', { text: p.text }), tally(c, p.count.before, p.count.after), h('p', { class: 'cp-hint', text: `Nights in ${spanWord(C, p.count.from, p.count.to)}` })) : null].filter(Boolean));
      const was = document.activeElement && bar.contains(document.activeElement); bar.hidden = !n;
      if (n) { bar.replaceChildren(h('span', { text: `${nights(n)} changed` }), ui.btn(bothIn(c) ? `Ask ${them(c)}` : 'Save', send, 'main')); if (was) bar.querySelector('button').focus(); }
    }
    async function send() {
      const list = Object.fromEntries(changes().map(x => [x.date, draft.nights[x.date]])), p = C.previewSwap(st(), eff());
      const done = () => { clearDraft(); back(); };
      if (bothIn(c)) return askSheet(c, { title: `Ask to change ${nights(p.changes.length)}`, about: [h('p', { text: p.text }), tally(c, p.count.before, p.count.after), h('p', { class: 'cp-hint', text: `Nights in ${spanWord(C, p.count.from, p.count.to)}` })], send: note => c.store.setNights(list, note), done });
      const old = Object.fromEntries(Object.keys(list).map(d => [d, st().nights[d] || null]));
      const undo = async () => { const by = new Map(); for (const [d, x] of Object.entries(old)) { const k = (x && x.note) || ''; by.set(k, { ...by.get(k), [d]: x ? x.side : null }); } for (const [note, x] of by) await c.store.setNights(x, note || undefined); };
      const b = bar.querySelector('button'); b.disabled = true;
      if (await save(() => c.store.setNights(list), `${nights(p.changes.length)} saved`, undo)) done(); else b.disabled = false;
    }
    c.live(s => { if (!s.ready) return; if (!ready) build(); paint(); }, ['nights', 'holidays', 'settings']);
  } });

/* ================= the repeating schedule ================= */
const FIRST = { 2255: 1, 223: 1, week: 1 };
function mini(days, label) {
  const g = h('span', { class: 'cps-mini', role: label ? 'img' : null, 'aria-label': label || null, 'aria-hidden': label ? null : 'true' });
  [...days].forEach((s, i) => g.append(h('i', { class: `${s === '.' ? 'none' : ui.tone(s)}${i % 7 === 0 || days[i - 1] !== s ? ' l' : ''}${i % 7 === 6 || days[i + 1] !== s ? ' r' : ''}` })));
  return g;
}
function patternPicker({ value, handoff, onchange } = {}) {
  const c = CoParent.ctx, C = c.core, t = C.today(), box = h('div', { class: 'cps-picker' }), p = value && value.days ? value : null, say = onchange || (() => {});
  const v = { kind: p ? p.kind : null, first: mySide(c), start: (p && p.start) || (value && value.start) || t, days: Array(14).fill(null), brush: mySide(c) }, ho = { time: (handoff && handoff.time) || null, place: (handoff && handoff.place) || null };
  if (p) {
    if (p.kind === 'eow') v.first = [...p.days].filter(x => x === 'a').length * 2 >= p.days.length ? 'a' : 'b'; else if (FIRST[p.kind]) v.first = p.days[0];
    if (p.kind === 'custom' || C.makePattern(p.kind, p.start, v.first).days !== p.days) { v.kind = 'custom'; v.days = [...p.days]; }
  }
  let ym = (v.start > t ? v.start : t).slice(0, 7), touched = false, copy = [], grid = null;
  const made = () => !v.kind || !C.isDate(v.start) ? null : v.kind === 'custom' ? (v.days.every(Boolean) ? C.makePattern('custom', v.start, 'a', v.days.join('')) : null) : C.makePattern(v.kind, v.start, v.first);
  /** A changed schedule counts from today unless they pick a day, so nights already behind us stay as they were. */
  const changed = () => { if (!touched && p && v.start < t) { v.start = t; dates.set('start', t); } tell(); };
  const tell = () => { paintPreview(); say(made(), { ...ho }); };

  const kinds = h('div', { class: 'cps-kinds', role: 'group', 'aria-label': 'Schedules that repeat' }), own = h('div', { hidden: true }), who = h('div'), preview = h('div');
  function paintKinds() {
    const list = Object.entries(C.PATTERNS).map(([k, x]) => [k, x.name, x.about, C.makePattern(k, C.isDate(v.start) ? v.start : t, v.first).days]);
    list.sort((x, y) => ['2255', '223', 'week', 'eow'].indexOf(x[0]) - ['2255', '223', 'week', 'eow'].indexOf(y[0]));
    const shape = v.days.map(x => x || '.').join('').slice(0, 14).padEnd(14, '.');
    redraw(kinds, [...list, ['custom', 'Paint your own', 'Any number of nights, any way you like.', shape]].map(([k, name, about, days]) =>
      h('button', { type: 'button', class: 'cps-kind', 'aria-pressed': String(v.kind === k), 'aria-label': `${name}. ${about}`, onclick: () => { v.kind = k; paintKinds(); paintOwn(); paintWho(); changed(); } },
        h('span', { class: 'cps-kind-text' }, h('b', { text: name }), h('span', { class: 'cp-sub', text: about })), mini(days), h('span', { class: 'cps-tick' }, v.kind === k ? ui.ic('check') : null))));
  }
  const cell = (i) => { const s = v.days[i], n = v.days.length, d = C.isDate(v.start) ? C.addDays(v.start, i) : null;
    return h('button', { type: 'button', class: `cp-day ${ui.tone(s)}${i % 7 === 0 || v.days[i - 1] !== s ? ' l' : ''}${i % 7 === 6 || i === n - 1 || v.days[i + 1] !== s ? ' r' : ''}`, 'aria-label': `Night ${i + 1}${d ? ', ' + C.fmtDay(d).split(',')[0] : ''}, ${withWho(c, s)}`,
      onclick: () => { if (grid.dragged) { grid.dragged = false; return; } v.days[i] = v.days[i] === v.brush ? null : v.brush; painted(); } }, h('b', { text: String(i + 1) })); };
  const makeGrid = () => h('div', { class: 'cp-month cps-own', role: 'group', 'aria-label': 'The nights that repeat' }, Array.from({ length: 7 }, (_, i) => h('span', { class: 'cp-dow', 'aria-hidden': 'true', text: C.isDate(v.start) ? C.fmtDay(C.addDays(v.start, i))[0] : '' })), v.days.map((_, i) => cell(i)));
  const left = h('p', { class: 'cps-quiet' });
  const painted = () => { sync(grid, makeGrid()); const n = v.days.filter(x => !x).length; left.textContent = n ? `${nights(n)} still open` : 'All set. It starts over after the last night.'; paintKinds(); changed(); };
  function paintOwn() {
    own.hidden = v.kind !== 'custom'; if (own.hidden) return;
    grid = paintable(makeGrid(), { begin: () => { copy = [...v.days]; }, undo: () => { v.days = [...copy]; painted(); }, over: (i, j) => { v.days = copy.map((x, k) => k >= i && k <= j ? v.brush : x); painted(); } });
    const size = n => { n = Math.max(1, Math.min(56, n)); v.days = Array.from({ length: n }, (_, i) => v.days[i] || null); paintOwn(); paintKinds(); changed(); };
    const n = v.days.filter(x => !x).length; left.textContent = n ? `${nights(n)} still open` : 'All set. It starts over after the last night.';
    redraw(own, h('div', { class: 'cps-size' }, h('span', { class: 'cp-lab', text: `Repeats every ${nights(v.days.length)}` }),
      h('button', { type: 'button', class: 'cps-arrow', 'aria-label': 'One night shorter', disabled: v.days.length < 2, onclick: () => size(v.days.length - 1) }, ui.ic('<path d="M5 12h14"/>')), h('button', { type: 'button', class: 'cps-arrow', 'aria-label': 'One night longer', disabled: v.days.length > 55, onclick: () => size(v.days.length + 1) }, ui.ic('plus'))),
      ui.seg([[7, '1 week'], [14, '2 weeks'], [21, '3 weeks'], [28, '4 weeks']], v.days.length, size, 'How long before it repeats'), h('div', { style: 'height:14px' }), brushes(c, v.brush, x => { v.brush = x; }), grid, left);
  }
  function paintWho() {
    if (!v.kind || v.kind === 'custom') { who.replaceChildren(); return; }
    const label = v.kind === 'eow' ? 'Where do the kids live most of the time?' : 'Who has the first night?';
    who.replaceChildren(h('div', { class: 'cp-field', role: 'group', 'aria-label': label }, h('span', { class: 'cp-lab', text: label }), ui.seg([[mySide(c), v.kind === 'eow' ? 'With you' : 'You'], [c.otherSide, them(c)]], v.first, x => { v.first = x; paintKinds(); changed(); }, label)));
  }
  const dates = ui.form([{ name: 'start', label: 'Starts on', type: 'date', hint: p ? 'Nights before this day stay as they were.' : null }], { start: v.start });
  const ownDate = () => { const d = dates.read().start; if (d === v.start) return; touched = true; v.start = d; if (C.isDate(d)) { ym = d.slice(0, 7); } paintKinds(); if (v.kind === 'custom') paintOwn(); tell(); };
  dates.el.addEventListener('change', ownDate);
  const place = handoff ? ui.form([{ name: 'time', label: 'Usual hand-off time', type: 'time', half: true }, { name: 'place', label: 'Usual place', type: 'text', placeholder: 'After school', half: true, max: 80 }], ho) : null;
  if (place) for (const e of ['input', 'change']) place.el.addEventListener(e, () => { const x = place.read(); if (x.time === ho.time && x.place === ho.place) return; Object.assign(ho, x); say(made(), { ...ho }); });
  function paintPreview() {
    const x = made(); if (!x) { preview.replaceChildren(); return; }
    const from = ym + '-01', look = C.previewPattern(c.store.state, x, from, C.daysBetween(from, C.monthEnd(from)) + 1), on = Object.fromEntries(look.days.map(d => [d.date, d.side]));
    const each = s => [...x.days].filter(d => d === s).length, by = Object.keys(c.store.state.nights).filter(d => d >= x.start && d >= t).length;
    redraw(preview, ui.section('How it looks', null, monthHead(c, ym, n => { ym = step(c, ym, n); paintPreview(); }, h('h3', { text: C.fmtMonth(ym) })), ui.key(c, look.count),
      ui.month(c, ym, { sideOn: d => d in on ? on[d] : C.sideOn({ ...c.store.state, settings: { ...c.store.state.settings, ...C.changePattern(c.store.state.settings, x) } }, d), label: 'How it looks in ' + C.fmtMonth(ym) }),
      h('p', { class: 'cps-quiet', text: `Out of every ${nights(x.days.length)}, ${each(mySide(c))} ${withWho(c, mySide(c))} and ${each(c.otherSide)} ${withWho(c, c.otherSide)}.${by ? ` ${by === 1 ? 'The 1 night' : `The ${by} nights`} you changed one at a time ${by === 1 ? 'stays' : 'stay'} as ${by === 1 ? 'it is' : 'they are'}.` : ''}` })));
  }
  paintKinds(); paintOwn(); paintWho();
  box.append(kinds, own, h('div', { class: 'cps-when-who' }, who, dates.el, place ? place.el : null), preview); tell();
  return box;
}
CoParent.patternPicker = patternPicker;

screen('pattern', { title: 'Repeating schedule', who: 'parent', tab: false, icon: ui.ICONS.repeat, sub: c => { const p = (c.store.state.settings || {}).pattern; return p ? `Now: ${patternName(c, p)}` : 'Pick one, and the calendar fills itself in'; },
  render(root, c, params) {
    const C = c.core, same = (x, y) => JSON.stringify(x) === JSON.stringify(y); let built = false;
    c.live(st => {
      if (!st.ready || built) return; built = true;
      const old = hasPattern(st) ? st.settings.pattern : null, oldHo = { time: null, place: null, ...((st.settings || {}).handoff || {}) };
      const given = /^[ab]{1,56}$/.test(params.days || '') && C.isDate(params.start) ? { kind: 'custom', days: params.days, start: params.start } : null;
      const bar = h('div', { class: 'cps-savebar', hidden: true }), ask = waiting(c, 'pattern'); let now = null, ho = oldHo;
      const newPlan = () => now && !(old && old.days === now.days && (old.start === now.start) && old.kind === now.kind), newHo = () => (ho.time || null) !== (oldHo.time || null) || (ho.place || null) !== (oldHo.place || null);
      const send = async () => {
        const saveHo = async () => { if (newHo()) await c.store.saveSettings({ handoff: ho }); }, leave = () => { if (given) { clearDraft(); go('schedule'); } else back(); };
        if (newPlan() && bothIn(c)) {
          const look = C.previewPattern(c.store.state, now, now.start > C.today() ? now.start : C.today());
          return askSheet(c, { title: 'Ask for this schedule', about: [h('p', { text: `${patternName(c, now)}, from ${C.fmtDay(now.start, C.today())}.` }), tally(c, look.before, look.count), h('p', { class: 'cp-hint', text: `In the first four weeks${newHo() ? '. The hand-off time and place save right away.' : ''}` })], send: async note => { await saveHo(); await c.store.setPattern(now, note); }, done: leave });
        }
        const b = bar.querySelector('button'), plan = newPlan() ? now : null; b.disabled = true;
        // Undo only when going back really brings everything back: a later start keeps the old schedule's own past.
        const undo = plan && old && old.start < plan.start && !newHo() ? () => c.store.setPattern(old) : null;
        if (await save(async () => { await saveHo(); if (plan) await c.store.setPattern(plan); }, plan ? 'Schedule saved' : 'Hand-off saved', undo)) leave(); else b.disabled = false;
      };
      root.append(...ask.map(s => waitingRow(c, s)), patternPicker({ value: given || old, handoff: oldHo, onchange: (p, x) => { now = p; ho = x || ho;
        const plan = newPlan(), any = plan || newHo(); bar.hidden = !any; if (any) bar.replaceChildren(h('span', { text: plan ? patternName(c, now) : 'Hand-off changed' }), ui.btn(plan && bothIn(c) ? `Ask ${them(c)}` : 'Save', send, 'main')); } }), bar);
    }, ['settings', 'nights', 'swaps']);
  } });

/* ================= requests ================= */
/** The schedule as it would be after a yes, for looking only. */
function after(c, s) {
  const st = c.store.state;
  if (s.kind === 'pattern') return { ...st, settings: { ...st.settings, ...c.core.changePattern(st.settings, s.pattern) } };
  if (s.kind === 'holiday') return { ...st, holidays: [...st.holidays.filter(x => x.id !== s.holiday.id), ...(s.holiday.doc ? [{ ...s.holiday.doc, id: s.holiday.id }] : [])] };
  return { ...st, nights: { ...st.nights, ...Object.fromEntries(Object.entries(s.nights || {}).map(([d, side]) => [d, { side, why: 'swap' }])) } };
}
/** Seven nights, now and after, one above the other. */
function beforeAfter(c, next, from, changed) {
  const C = c.core, st = c.store.state, days = Array.from({ length: 7 }, (_, i) => C.addDays(from, i));
  const line = (x, word, letters) => [h('span', { class: 'cps-ba-word', text: word }), days.map((d, i) => { const s = C.sideOn(x, d), L = !i || C.sideOn(x, days[i - 1]) !== s, R = i === 6 || C.sideOn(x, days[i + 1]) !== s;
    return h('span', { class: `cp-day ${ui.tone(s)}${L ? ' l' : ''}${R ? ' r' : ''}${!letters && changed.has(d) ? ' picked' : ''}`, role: 'img', 'aria-label': `${word}, ${C.fmtDay(d)}, ${withWho(c, s)}` }, h('b', { text: String(+d.slice(8)) })); })];
  return h('div', { class: 'cps-ba' }, h('p', { class: 'cps-ba-title', text: C.fmtRange(days[0], days[6]) }), h('span'), days.map(d => h('span', { class: 'cp-dow', 'aria-hidden': 'true', text: C.fmtDay(d)[0] })), line(st, 'Now', true), line(next, 'After', false));
}
function pastRow(c, s) { return ui.row({ icon: s.status === 'yes' ? 'check' : 'swap', tone: s.status === 'yes' ? 'green' : 'plain', title: requestDates(c, s), sub: `${s.by === c.me.id ? 'You' : them(c)} asked ${c.core.fmtDay(c.core.today(new Date(s.at)), c.core.today())}. ${s.status === 'cancelled' ? 'Taken back' : `${s.by === c.me.id ? them(c) : 'You'} said ${s.status}`}`, onclick: () => go('swap', { id: s.id }) }); }
screen('swap', { title: 'Requests', who: 'parent', tab: false, icon: ui.ICONS.swap,
  heading: (c, p) => { const s = p.id && c.store.state.swaps.find(x => x.id === p.id); return !s ? 'Requests' : s.status !== 'asked' ? 'Past request' : s.by === c.me.id ? 'Your request' : `${them(c)} asks`; },
  render(root, c, params) {
    const C = c.core, main = h('div'), list = h('div'), message = ui.form([{ name: 'text', label: `Message to ${them(c)} (optional)`, type: 'long', rows: 2, max: 500, hint: 'It goes in Messages with your answer.' }]); let all = false;
    root.append(main, list);
    async function answer(s, yes, btns) {
      const text = message.read().text; btns.forEach(b => { b.disabled = true; });
      if (!await save(() => c.store.answerSwap(s.id, yes), yes ? 'Done. The schedule is updated.' : 'Answered. The nights stay as they were.')) { btns.forEach(b => { b.disabled = false; }); return; }
      if (text) try { await c.store.sendMessage(text); message.set('text', ''); } catch (e) { toast('Your answer is saved, but the message didn’t go through. Try it from Messages.', { error: true }); }
      window.scrollTo(0, 0);
    }
    function own(s, next, changes) {
      const mine = changes.filter(x => x.after === c.me.side).map(x => x.date).slice(0, 31), found = [];
      for (const d of mine) for (const x of C.agenda(next, d).items) if ((x.type === 'work' || x.type === 'plan') && !x.carry) found.push([d, x]);
      const hits = mine.flatMap(d => C.agenda(next, d).overlaps.map(o => [d, o.text]));
      if (!mine.length) return null;
      return ui.section('Your own days', null, h('p', { class: 'cp-hint cps-lock' }, ui.ic('lock'), h('span', { text: 'Only you can see this part.' })),
        found.length ? null : h('p', { class: 'cps-quiet', text: `You have no work or plans on the ${mine.length === 1 ? 'night' : 'nights'} you’d get.` }),
        hits.slice(0, 4).map(([d, t]) => ui.row({ icon: 'clock', tone: 'yellow', title: t, sub: `${C.fmtDay(d)}, these would overlap` })), found.slice(0, 6).map(([d, x]) => ownRow(c, x, C.fmtDay(d))), found.length > 6 ? h('p', { class: 'cps-quiet', text: `And ${found.length - 6} more on those days.` }) : null);
    }
    function one(st, s) {
      const mine = s.by === c.me.id, asked = s.status === 'asked', out = [h('div', { class: 'cps-asked' }, ui.dot(s.by === c.me.id ? c.me.side : c.otherSide, 46), h('div', null, h('h2', { text: C.requestText(st, s) }), s.note ? h('p', { class: 'cps-said-note', text: `“${s.note}”` }) : null))];
      if (!asked) {
        const when = s.answeredAt ? ` on ${C.fmtDay(C.today(new Date(s.answeredAt)), C.today())}` : '';
        out.push(ui.note(s.status === 'cancelled' ? 'This was taken back, so nothing changed.' : `${(s.answeredBy || (mine ? '' : c.me.id)) === c.me.id ? 'You' : them(c)} said ${s.status}${when}.${s.status === 'no' ? ' Nothing changed.' : ''}`, s.status === 'yes' ? 'check' : 'info'));
        if (s.kind === 'swap') out.push(ui.section('Nights in it', null, Object.entries(s.nights || {}).sort().map(([d, side]) => ui.row({ icon: 'moon', tone: ui.tone(side) === 'you' ? 'blue' : 'orange', title: C.fmtDay(d, C.today()), sub: cap(withWho(c, side)) }))));
        return out;
      }
      const p = C.previewRequest(st, s), next = after(c, s), pat = s.kind === 'pattern', changes = pat ? p.days.filter(d => d.side !== d.before).map(d => ({ date: d.date, before: d.before, after: d.side })) : p.changes, on = new Set(changes.map(x => x.date));
      const weeks = pat ? [p.days[0].date, C.addDays(p.days[0].date, 7)] : [...new Set(changes.map(x => C.addDays(x.date, -((C.weekday(x.date) + 6) % 7))))];
      out.push(ui.section(mine ? `If ${them(c)} says yes` : 'If you say yes', null, h('p', { text: pat ? (changes.length ? `${nights(changes.length)} would be different in the first four weeks.` : 'The first four weeks stay the same.') : p.text }),
        weeks.slice(0, 3).map(w => beforeAfter(c, next, w, on)), weeks.length > 3 ? h('p', { class: 'cps-quiet', text: `And ${weeks.length - 3} more ${weeks.length === 4 ? 'week' : 'weeks'}.` }) : null, h('div', { style: 'height:14px' }), ui.key(c)));
      if (pat || p.count) out.push(ui.section('Nights in all', null, tally(c, pat ? p.before : p.count.before, pat ? p.count : p.count.after), h('p', { class: 'cp-hint', text: pat ? 'In the first four weeks' : `In ${spanWord(C, p.count.from, p.count.to)}` })));
      out.push(own(s, next, changes));
      if (mine) out.push(h('div', { class: 'cps-answer' }, ui.note(`${them(c)} hasn’t answered yet. Nothing changes until then.`, 'clock'), ui.btn('Take it back', async () => { if (await CoParent.confirm({ title: 'Take this request back?', text: 'Nothing changes, and you can ask again any time.', yes: 'Take it back', no: 'Keep it' })) save(() => c.store.cancelSwap(s.id), 'Request taken back'); }, 'soft wide')));
      else { const btns = [ui.btn(pat ? 'Yes, use this' : s.kind === 'holiday' ? 'Yes, that works' : 'Yes, swap', () => answer(s, true, btns), 'main'), ui.btn('No', () => answer(s, false, btns))]; out.push(h('div', { class: 'cps-answer' }, message.el, h('div', { class: 'cps-yesno' }, btns))); }
      return out;
    }
    c.live(st => {
      if (!st.ready) return;
      const s = params.id ? st.swaps.find(x => x.id === params.id) : null, focus = message.el.contains(document.activeElement) ? document.activeElement : null;
      redraw(main, params.id ? (s ? one(st, s) : ui.empty('That request isn’t there any more.')) : waiting(c).map(x => waitingRow(c, x))); if (focus && focus.isConnected) focus.focus({ preventScroll: true });
      const past = st.swaps.filter(x => x.status !== 'asked' && x.id !== params.id), show = all ? past : past.slice(0, params.id ? 3 : 12);
      const others = params.id ? waiting(c).filter(x => x.id !== params.id) : [];
      redraw(list, others.length ? ui.section('Also waiting', null, others.map(x => waitingRow(c, x))) : null,
        past.length ? ui.section('Past requests', null, show.map(x => pastRow(c, x)), show.length < past.length ? ui.btn(`Show all ${past.length}`, () => { all = true; redraw(list, ui.section('Past requests', null, past.map(x => pastRow(c, x)))); }, 'text') : null)
          : params.id || waiting(c).length ? null : ui.empty(bothIn(c) ? 'No requests yet. When one of you wants to change a night, it shows up here.' : `No requests yet. Until ${them(c)} joins, your changes save right away.`, ui.btn('Change nights', () => go('nights'))));
    }, ['swaps', 'nights', 'settings', 'holidays', 'work', 'plans', 'events']);
  } });

/* ================= holidays ================= */
/** When a holiday is next, or was, as { from, to }: core works out the dates, this only reads them. */
function whenIs(c, x) { const { id, ...doc } = x, d = c.core.previewHoliday({ ...c.store.state, holidays: [x] }, { id, doc }).same; return { from: d[0], to: d[d.length - 1] }; }
const allHolidays = c => c.store.state.holidays.map(x => ({ ...x, next: whenIs(c, x) })).filter(x => x.next.from).sort((x, y) => x.next.from < y.next.from ? -1 : 1);
const nextHolidays = c => allHolidays(c).filter(x => x.next.to >= c.core.today());
const nth = (C, y, m, wd, n) => { const a = `${y}-${String(m).padStart(2, '0')}-01`; return C.addDays(a, (wd - C.weekday(a) + 7) % 7 + (n - 1) * 7); };
const lastOf = (C, y, m, wd) => { const z = C.monthEnd(`${y}-${String(m).padStart(2, '0')}`); return C.addDays(z, -((C.weekday(z) - wd + 7) % 7)); };
const easter = y => { const a = y % 19, b = Math.floor(y / 100), k = y % 100, d = Math.floor(b / 4), g = Math.floor((8 * b + 13) / 25), x = (19 * a + b - d - g + 15) % 30, l = (32 + 2 * (b % 4) + 2 * Math.floor(k / 4) - x - k % 4) % 7, m = Math.floor((a + 11 * x + 22 * l) / 451), n = x + l - 7 * m + 114; return `${y}-0${Math.floor(n / 31)}-${String(n % 31 + 1).padStart(2, '0')}`; };
// [name, date in a year, true when the date moves from year to year]
const USUAL = [['New Year’s Day', y => `${y}-01-01`], ['Martin Luther King Jr. Day', (y, C) => nth(C, y, 1, 1, 3), 1], ['Presidents’ Day', (y, C) => nth(C, y, 2, 1, 3), 1], ['Easter', y => easter(y), 1], ['Mother’s Day', (y, C) => nth(C, y, 5, 0, 2), 1], ['Memorial Day', (y, C) => lastOf(C, y, 5, 1), 1],
  ['Juneteenth', y => `${y}-06-19`], ['Father’s Day', (y, C) => nth(C, y, 6, 0, 3), 1], ['Fourth of July', y => `${y}-07-04`], ['Labor Day', (y, C) => nth(C, y, 9, 1, 1), 1], ['Columbus or Indigenous Peoples’ Day', (y, C) => nth(C, y, 10, 1, 2), 1], ['Halloween', y => `${y}-10-31`], ['Veterans Day', y => `${y}-11-11`],
  ['Thanksgiving', (y, C) => nth(C, y, 11, 4, 4), 1], ['Christmas Eve', y => `${y}-12-24`], ['Christmas Day', y => `${y}-12-25`], ['New Year’s Eve', y => `${y}-12-31`]];
const plain = s => String(s || '').toLowerCase().replace(/[’']/g, '');
const quick = { side: null, turns: false, more: false, old: false };

/** Add or edit. A yearly one shows the time it comes round next; saving keeps the years it already covered. */
function holidaySheet(c, x, start = {}) {
  const C = c.core, both = bothIn(c), me = mySide(c), o = c.otherSide, at = x ? whenIs(c, x) : null, sideThen = x && x.side === 'alternate' ? C.holidaySide(x, at.from) : null;
  const value = x ? { name: x.name, from: at.from, to: at.to, side: x.side, half: x.firstYearSide || 'a', turn: sideThen || x.firstYearSide || 'a' } : { side: me, half: me, turn: me, ...start };
  const doc = v => {
    const d = { name: v.name, from: v.from, to: v.to, side: v.side };
    if (v.side === 'split') d.firstYearSide = v.half;
    if (v.side === 'alternate') { d.firstYearSide = v.turn; if (C.isDate(v.from)) d.year = +v.from.slice(0, 4);
      if (x && x.side === 'alternate' && C.isDate(v.from) && C.isDate(v.to)) { const y0 = +x.from.slice(0, 4), base = x.year || y0, k = +v.from.slice(0, 4) - y0; if (k > 0) Object.assign(d, { from: C.addYears(v.from, -k), to: C.addYears(v.to, -k), year: base, firstYearSide: (+v.from.slice(0, 4) - base) % 2 ? C.other(v.turn) : v.turn }); } }
    return d;
  };
  const old = x && (({ id, next, ...r }) => r)(x);
  return ui.formSheet({ title: x ? 'Edit holiday' : 'Add a holiday or break', value, saveText: both ? `Ask ${them(c)}` : 'Save',
    intro: both ? h('div', { class: 'cps-ask' }, ui.note(`${them(c)} will be asked to say yes. Nothing changes until then.`)) : null,
    fields: [{ name: 'name', label: 'Name', placeholder: 'Spring break', max: 60 },
      { name: 'from', label: 'First night', type: 'date', half: true, onset: (d, f) => { const to = f.read().to; if (d && (!to || to < d)) f.set('to', d); } }, { name: 'to', label: 'Last night', type: 'date', half: true },
      { name: 'side', label: 'Who has the kids?', type: 'pick', options: [[me, 'You'], [o, them(c)], ['split', 'Split in half'], ['alternate', 'Take turns each year']] },
      { name: 'half', label: 'Who has the first half?', type: 'pick', options: [[me, 'You'], [o, them(c)]], show: v => v.side === 'split' },
      { name: 'turn', label: 'Who has it this time?', type: 'pick', options: [[me, 'You'], [o, them(c)]], show: v => v.side === 'alternate', hint: 'It comes back on the same dates every year, with the other home next.' },
      ...(both ? [{ name: 'note', label: `Note to ${them(c)} (optional)`, type: 'long', rows: 2, max: 500 }] : [])],
    save: async v => { await c.store.saveHoliday({ ...(x ? { id: x.id, firstYearSide: undefined, year: undefined } : {}), ...doc(v) }, v.note || undefined); toast(both ? `Sent. ${them(c)} will be asked.` : `${v.name} saved`); },
    remove: x ? { text: both ? `Ask to remove it` : 'Delete', ask: both ? `Ask ${them(c)} to remove ${x.name}?` : null, more: 'It stays until they say yes.', yes: 'Ask', done: both ? `Sent. ${them(c)} will be asked.` : `${x.name} deleted`,
      run: () => c.store.removeHoliday(x.id), undo: both ? null : () => c.store.saveHoliday(old) } : null });
}
screen('holidays', { title: 'Holidays and breaks', who: 'parent', tab: false, icon: ui.ICONS.star, add: { label: 'Add a holiday or break', run: c => holidaySheet(c) },
  render(root, c) {
    const C = c.core, box = h('div'); root.append(box); if (!quick.side) quick.side = mySide(c);
    const pill = side => h('span', { class: 'cps-pill ' + (side === 'split' ? 'both' : ui.tone(side)), text: side === 'split' ? 'Split' : ui.who(side) });
    const line = x => { const first = C.holidaySide(x, x.next.from), name = s => s === c.me.side ? 'you' : c.sideName(s);
      const how = x.side === 'split' ? `${name(first)} first, then ${name(C.other(first))}` : x.side === 'alternate' ? `${name(C.other(first))} next year` : '';
      const r = ui.row({ icon: 'star', tone: 'yellow', title: x.name, sub: [C.fmtRange(x.next.from, x.next.to) + (x.next.from.slice(0, 4) !== C.today().slice(0, 4) ? ', ' + x.next.from.slice(0, 4) : ''), cap(how)].filter(Boolean).join('. '), right: pill(x.side === 'split' ? 'split' : first), onclick: () => holidaySheet(c, x) }); return r; };
    const paint = () => {
      const st = c.store.state; if (!st.ready) return;
      const all = allHolidays(c), t = C.today(), soon = all.filter(x => x.next.to >= t), gone = all.filter(x => x.next.to < t).reverse(), both = bothIn(c), asks = waiting(c, 'holiday'), year = +t.slice(0, 4);
      const ideas = USUAL.map(([name, f, moves]) => { const y = f(year, C) >= t ? year : year + 1, date = f(y, C); return { name, date, moves, last: f(y - 1, C) }; }).sort((x, y) => x.date < y.date ? -1 : 1);
      const idea = i => {
        const has = st.holidays.some(x => plain(x.name) === plain(i.name) && C.holidaySide(x, i.date)), sent = asks.some(s => s.holiday.doc && plain(s.holiday.doc.name) === plain(i.name)), before = st.holidays.map(x => plain(x.name) === plain(i.name) && C.holidaySide(x, i.last)).find(Boolean);
        const add = async e => { const b = e.currentTarget; b.disabled = true; let r;
          const ok = await save(async () => { r = await c.store.saveHoliday({ name: i.name, from: i.date, to: i.date, ...(quick.turns && !i.moves ? { side: 'alternate', firstYearSide: quick.side, year: +i.date.slice(0, 4) } : { side: quick.side }) }); });
          if (ok) toast(both ? `Asked ${them(c)} about ${i.name}` : `${i.name} added, ${withWho(c, quick.side)}`, { undo: () => both ? c.store.cancelSwap(r.asked) : c.store.removeHoliday(r.saved) }); else b.disabled = false; };
        const b = ui.btn(both ? 'Ask' : 'Add', add); b.setAttribute('aria-label', `${both ? 'Ask about' : 'Add'} ${i.name}`);
        return ui.row({ title: i.name, sub: C.fmtDay(i.date) + (+i.date.slice(0, 4) !== year ? ', ' + i.date.slice(0, 4) : '') + (before && !has ? `, ${withWho(c, before)} last time` : ''), right: has || sent ? h('span', { class: 'cp-hint', text: has ? 'Added' : 'Asked' }) : b });
      };
      const shown = quick.more ? ideas : ideas.slice(0, 6);
      redraw(box, asks.length ? h('div', { class: 'cps-waiting' }, asks.map(s => waitingRow(c, s))) : null,
        soon.length ? h('section', { class: 'cp-sec', 'aria-label': 'Coming up' }, soon.map(line)) : ui.empty('No holidays yet. Say who has the kids once, and it goes on the calendar over the usual nights.'),
        gone.length ? (quick.old ? ui.section('Earlier', null, gone.map(line)) : ui.btn(`Show ${gone.length} earlier`, () => { quick.old = true; paint(); }, 'text')) : null,
        ui.section('School breaks', null, h('p', { class: 'cp-hint', text: 'Every school is different, so you pick the dates.' }), h('div', { class: 'cp-btns' }, ['Winter break', 'Spring break', 'Summer break'].map(n => ui.btn(n, () => holidaySheet(c, null, { name: n, side: 'split' }), 'soft', 'plus')))),
        ui.section('Add a common one', null, both ? h('p', { class: 'cp-hint', text: `Each one asks ${them(c)} to say yes first.` }) : null,
          h('div', { class: 'cps-quick' }, h('span', { class: 'cp-lab', text: 'Who has the kids?' }), ui.seg([[mySide(c), 'You'], [c.otherSide, them(c)]], quick.side, v => { quick.side = v; }, 'Who has the kids?'),
            h('label', { class: 'cp-switch' }, h('span', null, h('b', { text: 'Take turns each year' }), h('small', { text: 'Ones that move, like Thanksgiving, are added one year at a time.' })), h('input', { type: 'checkbox', checked: quick.turns, onchange: e => { quick.turns = e.target.checked; } }), h('i', { 'aria-hidden': 'true' }))),
          shown.map(idea), quick.more ? null : ui.btn(`Show all ${ideas.length}`, () => { quick.more = true; paint(); }, 'text')));
    };
    c.live(paint, ['holidays', 'swaps', 'settings']);
  } });
})();
