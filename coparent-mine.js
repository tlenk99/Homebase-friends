/* Co-parenting: the Mine tab. Work, plans and bills that only the person looking can see (data/users/<id>/…).
 *   CoParent.openWork({ id?, date? }) · openPlan({ id?, date? }) · openBill({ id? })   the add and edit sheets */
(() => {
'use strict';
const CP = window.CoParent, { screen, h, icon, go, ui, sheet, toast, save } = CP, B = CP.bits;
const cx = () => CP.ctx;
const still = k => { if (cx().store.state.loaded[k]) return false; toast('Still loading. Try again in a moment.'); return true; };
const gone = () => toast('That isn’t there any more.');
const dateBox = d => h('span', { class: 'cp-date' }, h('i', { text: cx().core.fmtDay(d).slice(0, 3) }), h('b', { text: String(+d.slice(8)) }));
/** A shared row with one more line under it for a clash, and maybe a date where the picture goes. */
function line(o, clashes = [], date) {
  const r = ui.row(o.icon || !date ? o : { ...o, icon: 'plan' });
  if (date) r.querySelector('.cp-ico').replaceWith(dateBox(date));
  if (clashes.length) r.querySelector('.cp-row-text').append(...clashes.map(t => h('span', { class: 'cp-clash' }, ui.ic('info'), h('span', { text: t }))));
  return r;
}
const link = (text, onclick, name) => { const b = ui.btn(text, onclick, 'text', name); b.classList.add('cp-mn-link'); return b; };

/* ---------- work ---------- */
/** "8 hours 30 minutes, ends the next morning" */
function lengthText(start, end) {
  const C = cx().core; if (!C.isTime(start) || !C.isTime(end)) return '';
  if (start === end) return 'That’s a full 24 hours, ending the next day.';
  const w = C.expandWork([{ date: '2026-01-01', start, end }], '2026-01-01', '2026-01-01')[0], H = Math.floor(w.minutes / 60), m = w.minutes % 60;
  const long = [H ? `${H} hour${H === 1 ? '' : 's'}` : '', m ? `${m} minute${m === 1 ? '' : 's'}` : ''].filter(Boolean).join(' ');
  return long + (w.overnight ? `, ends the next ${end <= '12:00' ? 'morning' : 'day'}` : '');
}
/** Shows how long a shift is while the times are typed. */
function wireLength(f, s, e) {
  const out = h('p', { class: 'cp-hint cp-mn-long', role: 'status' }), say = () => { const t = lengthText(f.value[s], f.value[e]); if (out.textContent !== t) out.textContent = t; };
  B.wrapOf(f, e).after(out); for (const n of [s, e]) for (const ev of ['input', 'change']) f.el.querySelector('#cp-i-' + n).addEventListener(ev, say); say();
}
/** What a shift runs into: kids' things that are mine to get to, my plans, a hand-off, or a night with the kids. */
function shiftClashes(st, w) {
  const C = cx().core, me = cx().me.side, out = [];
  for (const d of w.overnight ? [w.date, w.endDate] : [w.date]) {
    const key = `work:${w.id}:${w.date}`, ho = C.handoffOn(st, d);
    const see = state => C.agenda(state, d).overlaps.filter(x => x.a === key || x.b === key).forEach(x => { const t = B.cap(x.text); if (!out.includes(t)) out.push(t); });
    see(st);
    if (ho && ho.time) see({ ...st, events: [], bills: [], plans: [{ id: 'handoff', title: 'the hand-off', date: d, time: ho.time, end: ho.time }] });
  }
  if (w.overnight && w.end !== '00:00' && C.sideOn(st, w.date) === me) out.push('You work overnight and ' + B.withWhom(me));
  return out;
}
const shiftName = w => `${cx().core.fmtTime(w.start)} to ${cx().core.fmtTime(w.end)}`;
function shiftRow(st, w) {
  const C = cx().core, who = B.withWhom(C.sideOn(st, w.date)).replace(/^the /, '').replace(/ (is|are) with /, ' with '), r = C.daysBetween(C.today(), w.date);
  const sub = [w.title, w.overnight ? (w.start === w.end ? 'ends the next day' : w.end === '00:00' ? '' : `ends the next ${w.end <= '12:00' ? 'morning' : 'day'}`) : '', who && who + (r === 0 ? ' tonight' : ' that night')].filter(Boolean).join(', ');
  return line({ title: shiftName(w), sub: B.cap(sub), label: null, onclick: () => tapShift(w) }, shiftClashes(st, w), w.date);
}
const TYPE = { work: 'work', plans: 'plan' };
/** A tap on a shift or plan: straight to its form, or first which days when it repeats. */
async function tapOne(k, w, title, open, off) {
  const row = cx().store.state[k].find(x => x.id === w.id), S = cx().store; if (!row) return gone();
  if (!row.repeat) return open({ id: w.id });
  const C = cx().core, day = C.fmtDay(w.date);
  const a = await B.choose(title, [['skip', off + day], ...B.scopes(row, w.date).map(([v, t]) => [v, 'Change ' + t.charAt(0).toLowerCase() + t.slice(1)])], `${B.repeatText(row.repeat)}. ${B.untilWords(row.repeat)}.`);
  if (a === 'skip') save(() => S[k === 'work' ? 'skipWorkOnce' : 'skipPlanOnce'](w.id, w.date), `${day} is off`, () => B.unskip(k, w.id, w.date));
  else if (a) open({ id: w.id, date: w.date, which: a });
}
const tapShift = w => tapOne('work', w, shiftName(w), openWork, 'Not working ');
/** The delete button for the days that were chosen. */
function removal(k, old, date, which, words) {
  const S = cx().store, [skip, all, back] = k === 'work' ? ['skipWorkOnce', 'removeWork', 'saveWork'] : ['skipPlanOnce', 'removePlan', 'savePlan']; let ended;
  if (which === 'one') return { text: words[0], done: 'That day is off', run: () => S[skip](old.id, date), undo: () => B.unskip(k, old.id, date) };
  if (which === 'later') return { text: words[1], done: 'Stopped from that day on', run: async () => { ended = await S.endFrom(TYPE[k], old.id, date); }, undo: () => S.undoFrom(ended) };
  return { text: old.repeat ? 'Delete all of them' : 'Delete', ask: old.repeat ? words[2] : null, more: 'Past ones go too.', run: () => S[all](old.id), undo: () => S[back](B.bare(old)) };
}
/** Saves a changed shift or plan for the days that were chosen, with Undo. */
async function saveScope(k, old, date, which, v) {
  const S = cx().store;
  if (which === 'one') { const { repeats, repeat, every, until, skip, ...doc } = v, r = await B.splitOne(k, old, date, B.bare(doc)); return toast('Saved for that day', { undo: r.undo }); }
  if (which === 'later') { const r = await S.changeFrom(TYPE[k], old.id, date, B.readRepeat(v)); return toast('Saved from that day on', { undo: () => S.undoFrom(r) }); }
  const put = S[k === 'work' ? 'saveWork' : 'savePlan'];
  await put(B.readRepeat(v)); toast('Saved', { undo: () => put({ title: null, time: null, end: null, place: null, note: null, repeat: null, skip: null, ...old }) });
}
const scopeTitle = (old, date, which, plain) => !old.repeat ? plain : which === 'one' ? `Change ${cx().core.fmtDay(date)}` : which === 'later' ? `Change from ${cx().core.fmtDay(date)} on` : 'Change all of them';
const EVERY = [[1, 'Every week'], [2, 'Every 2 weeks'], [3, 'Every 3 weeks'], [4, 'Every 4 weeks']];
/** Hours typed before, newest first, so a usual shift is one tap. */
function usedHours(st) { const m = new Map(); for (const w of [...st.work].reverse()) m.set(w.start + w.end, m.get(w.start + w.end) || w); return [...m.values()].slice(0, 4); }

async function openWork(o = {}) {
  if (still('work')) return;
  const c = cx(), C = c.core, st = c.store.state;
  if (!o.id) return addWork(o);
  const old = st.work.find(w => w.id === o.id); if (!old) return gone();
  const date = o.date || old.date; let which = o.which || 'all';
  if (old.repeat && !o.which) { which = await B.askWhich('Change which ones?', date, old); if (!which) return; }
  const one = !!old.repeat && which === 'one', rep = old.repeat || {};
  return ui.formSheet({ title: scopeTitle(old, date, which, 'Change this shift'),
    fields: [{ name: 'start', label: 'Start', type: 'time', half: true }, { name: 'end', label: 'End', type: 'time', half: true }, { name: 'date', label: 'Day', type: 'date' },
      ...(one ? [] : B.repeatFields([{ name: 'every', label: 'How often', type: 'select', options: EVERY, show: v => v.repeats }])),
      { name: 'title', label: 'Name (if you like)', placeholder: 'Work', max: 60 }, { name: 'note', label: 'Note', type: 'long', rows: 2, max: 500 }],
    value: { ...old, date: which === 'all' ? old.date : date, repeats: !!old.repeat, repeat: rep.days || [], every: rep.every || 1, until: rep.until },
    onform: f => { wireLength(f, 'start', 'end'); if (!one) B.wireRepeat(f, date); },
    save: async v => { await saveScope('work', old, date, which, v); },
    remove: removal('work', old, date, which, ['Not working this day', 'Stop these shifts from this day on', 'Delete all of these shifts?']) });
}

/** One set of hours in the add sheet, with the days it's on. */
function shiftBlock(n, seed, onremove) {
  const c = cx(), C = c.core, st = c.store.state, N = k => k + n, picked = new Set(seed.date ? [seed.date] : []);
  let ym = C.monthOf(seed.date || C.today());
  const weekly = v => v[N('how')] === 'week', cal = h('div', { class: 'cp-field cp-mn-cal' });
  const f = ui.form([{ name: N('start'), label: 'Start', type: 'time', half: true }, { name: N('end'), label: 'End', type: 'time', half: true },
    { name: N('how'), label: 'Which days?', type: 'pick', options: [['days', 'Pick the days'], ['week', 'Same days each week']], onset: x => { cal.hidden = x !== 'days'; } },
    { name: N('repeat'), label: 'On these days', type: 'days', show: weekly }, { name: N('every'), label: 'How often', type: 'select', options: EVERY, show: weekly },
    { name: N('date'), label: 'Starts on', type: 'date', half: true, show: weekly }, { name: N('until'), label: 'Last day', type: 'date', half: true, show: weekly },
    { name: N('title'), label: 'Name (if you like)', placeholder: 'Work', max: 60 }],
  { [N('how')]: seed.how || 'days', [N('every')]: 1, [N('date')]: C.today() });
  B.wrapOf(f, N('until')).append(h('p', { class: 'cp-hint', text: 'Empty means it keeps going' }));
  wireLength(f, N('start'), N('end'));
  function paint(focus) {
    const from = C.monthStart(ym), to = C.monthEnd(ym), marks = {}; C.expandWork(st.work, from, to).forEach(w => { marks[w.date] = ['work']; });
    const step = (k, name, label) => h('button', { type: 'button', class: 'cp-x', 'aria-label': label, onclick: () => { ym = C.monthOf(C.addMonths(from, k)); paint(); cal.querySelectorAll('.cp-x')[k < 0 ? 0 : 1].focus(); } }, ui.ic(name));
    cal.replaceChildren(h('div', { class: 'cp-mn-nav' }, h('b', { text: C.fmtMonth(from) }), step(-1, 'prev', 'Month before'), step(1, 'next', 'Next month')),
      ui.month(c, ym, { marks, picked, onpick: d => { if (picked.has(d)) picked.delete(d); else picked.add(d); paint(d); } }),
      h('p', { class: 'cp-hint', role: 'status', text: picked.size ? `${picked.size} ${picked.size === 1 ? 'day' : 'days'} picked` : 'Tap each day you work these hours.' }), C.sideOn(st, from) ? ui.key(c) : '');
    if (focus) cal.querySelectorAll('button.cp-day')[+focus.slice(8) - 1].focus({ preventScroll: true });
  }
  B.wrapOf(f, N('how')).after(cal); cal.hidden = seed.how === 'week'; paint();
  const used = usedHours(st);
  const el = h('section', { class: 'cp-mn-block' }, n > 1 ? h('div', { class: 'cp-sec-head' }, h('h3', { text: 'Another shift' }), h('button', { type: 'button', class: 'cp-link', text: 'Remove', onclick: onremove })) : null,
    used.length ? h('div', { class: 'cp-field' }, h('span', { class: 'cp-lab', text: 'Hours you’ve used' }), h('div', { class: 'cp-seg' }, used.map(w => h('button', { type: 'button', text: B.hours(w.start, w.end), onclick: () => {
      for (const k of ['start', 'end']) f.set(N(k), w[k]); if (w.title) f.set(N('title'), w.title); f.el.querySelector('#cp-i-' + N('end')).dispatchEvent(new Event('change')); } })))) : null, f.el);
  return { el, how: () => f.value[N('how')],
    /** The rows to add, checked, or null after showing what's missing. */
    docs() {
      const v = f.read(), g = k => v[N(k)], base = { title: g('title'), start: g('start'), end: g('end') };
      const list = g('how') === 'week' ? [{ ...base, date: g('date'), repeat: { days: g('repeat'), every: +g('every'), until: g('until') } }] : [...picked].sort().map(date => ({ ...base, date }));
      f.error('');
      for (const d of list.length ? list : [{ ...base, date: C.today() }]) { const r = C.check('work', d); if (!r.ok) { f.error({ message: r.error, fields: Object.fromEntries(Object.entries(r.errors).map(([k, t]) => [N(k), t])) }); return null; } }
      if (!list.length) { f.error('Tap the days you work these hours.'); return null; }
      return list;
    } };
}
function addWork(o) {
  let n = 0; const blocks = [], box = h('div');
  const more = seed => { const b = shiftBlock(++n, seed, () => { blocks.splice(blocks.indexOf(b), 1); b.el.remove(); addBtn.focus(); }); blocks.push(b); box.append(b.el); return b; };
  const addBtn = ui.btn('Add a shift with other hours', () => { const b = more({ how: blocks.length ? blocks[blocks.length - 1].how() : 'days' }); b.el.scrollIntoView({ block: 'start' }); b.el.querySelector('input').focus({ preventScroll: true }); }, 'soft', 'plus');
  addBtn.classList.add('wide'); more({ date: o.date });
  return sheet({ title: 'Add work', body: h('div', null, box, addBtn), actions: [{ text: 'Save', kind: 'main', run: async () => {
    const all = blocks.map(b => b.docs()); if (all.some(x => !x)) return false;
    const docs = all.flat(), undo = await B.addAll('work', docs);
    toast(docs.length === 1 ? 'Shift added' : `${docs.length} shifts added`, { undo });
  } }] });
}
const monday = d => cx().core.addDays(d, -((cx().core.weekday(d) + 6) % 7));
/** Copy the shifts of one week to the week after. Ones already there are left out. */
function copyWeek() {
  if (still('work')) return;
  const c = cx(), C = c.core, st = c.store.state, now = monday(C.today());
  const find = from => { const there = C.expandWork(st.work, C.addDays(from, 7), C.addDays(from, 13));
    return C.expandWork(st.work, from, C.addDays(from, 6)).map(w => ({ title: w.title, start: w.start, end: w.end, note: w.note, date: C.addDays(w.date, 7) })).filter(w => !there.some(x => x.date === w.date && x.start === w.start && x.end === w.end)); };
  const last = C.addDays(now, -7), box = h('div'); let from = find(last).length || !find(now).length ? last : now, list, on;
  const paint = () => {
    list = find(from); on = new Set(list);
    box.replaceChildren(...(list.length ? list.map(w => { const i = h('input', { type: 'checkbox', checked: true, onchange: e => { if (e.target.checked) on.add(w); else on.delete(w); } });
      return h('label', { class: 'cp-switch cp-mn-copy' }, h('span', null, h('b', { text: C.fmtDay(w.date) }), h('small', { text: [shiftName(w), w.title].filter(Boolean).join(', ') })), i, h('i', { 'aria-hidden': 'true' })); })
      : [h('p', { class: 'cp-empty', text: C.expandWork(st.work, from, C.addDays(from, 6)).length ? 'Everything from that week is already there.' : 'You had no shifts that week.' })]));
  };
  paint();
  sheet({ title: 'Copy a week', body: h('div', null, h('div', { class: 'cp-field' }, ui.seg([[last, 'Last week to this week'], [now, 'This week to next week']], from, x => { from = x; paint(); }, 'Which week')), box),
    actions: [{ text: 'Copy', kind: 'main', run: async () => {
      const docs = list.filter(w => on.has(w)); if (!docs.length) { toast('Nothing to copy.'); return false; }
      const undo = await B.addAll('work', docs); toast(docs.length === 1 ? '1 shift copied' : `${docs.length} shifts copied`, { undo }); } }] });
}

/* ---------- plans ---------- */
const PLANS = ['Dinner', 'Coffee', 'Movie', 'Gym', 'Date night', 'Haircut'];
async function openPlan(o = {}) {
  if (still('plans')) return;
  const c = cx(), C = c.core, old = o.id ? c.store.state.plans.find(p => p.id === o.id) : null; if (o.id && !old) return gone();
  const date = o.date || (old ? old.date : C.today()); let which = o.which || 'all';
  if (old && old.repeat && o.date && !o.which) { which = await B.askWhich('Change which ones?', date, old); if (!which) return; }
  const one = !!old && !!old.repeat && which === 'one', rep = (old && old.repeat) || {};
  return ui.formSheet({ title: old ? scopeTitle(old, date, which, 'Change this plan') : 'Add a plan', saveText: old ? 'Save' : 'Add',
    fields: [{ name: 'title', label: 'What is it?', placeholder: 'Dinner with Sam' }, { name: 'date', label: 'Day', type: 'date' }, { name: 'time', label: 'Starts', type: 'time', half: true }, { name: 'end', label: 'Ends', type: 'time', half: true },
      ...(one ? [] : B.repeatFields()), { name: 'place', label: 'Place' }, { name: 'note', label: 'Note', type: 'long', rows: 2 }],
    value: old ? { ...old, date: which === 'all' ? old.date : date, repeats: !!old.repeat, repeat: rep.days || [], until: rep.until } : { date, repeats: false, repeat: [C.weekday(date)] },
    onform: f => { if (!old) B.quick(f, 'title', () => PLANS, 'Common plans');
      const out = h('p', { class: 'cp-hint', role: 'status' }), say = () => { const d = f.value.date, t = C.isDate(d) ? B.withWhom(C.sideOn(c.store.state, d)) : ''; out.textContent = t ? B.cap(t) + ' that night.' : ''; };
      B.wrapOf(f, 'date').append(out); f.el.querySelector('#cp-i-date').addEventListener('change', say); say();
      const late = h('p', { class: 'cp-hint cp-mn-long', role: 'status' }), tell = () => { const { time: a, end: z } = f.value; late.textContent = a && z && z < a ? nextDay(z) : ''; };
      B.wrapOf(f, 'end').after(late); for (const n of ['time', 'end']) f.el.querySelector('#cp-i-' + n).addEventListener('change', tell); tell();
      if (!one) B.wireRepeat(f, old && date); },
    save: async v => { if (old) return void await saveScope('plans', old, date, which, v); const id = await c.store.savePlan(B.readRepeat(v)); toast(`${v.title} added`, { undo: () => c.store.removePlan(id) }); },
    remove: old ? removal('plans', old, date, which, ['Skip this day', 'Stop from this day on', `Delete every ${old.title}?`]) : null });
}
const nextDay = end => `Ends the next ${end <= '12:00' ? 'morning' : 'day'}`;
function planRow(st, p) {
  const C = cx().core, key = `plan:${p.id}:${p.date}`, hit = [...new Set((p.overnight ? [p.date, p.endDate] : [p.date]).flatMap(d => C.agenda(st, d).overlaps).filter(x => x.a === key || x.b === key).map(x => B.cap(x.text)))];
  const near = Math.abs(C.daysBetween(C.today(), p.date)) < 7, day = B.cap(near ? C.relDay(p.date) : C.fmtDay(p.date, C.today())), me = cx().me.side;
  return line({ icon: 'plan', tone: 'pink', title: p.title, sub: [day + (p.time ? ' at ' + C.sayTime(p.time) : ''), p.overnight ? nextDay(p.end).toLowerCase() : '', p.place, C.sideOn(st, p.date) === me ? B.withWhom(me) : ''].filter(Boolean).join(', '), onclick: () => tapOne('plans', p, p.title, openPlan, 'Skip ') }, hit);
}
/** One-off plans still to come, and the repeating ones for the next 60 days (or their first day, if that is later). */
function nextPlans(st) {
  const C = cx().core, d = C.today(), t = C.nowTime(), y = C.addDays(d, -1), z = C.addDays(d, 60);
  return st.plans.flatMap(p => C.expandPlans([p], ...(p.date > z ? [p.date, C.addDays(p.date, p.repeat ? 6 : 0)] : [y, z])).slice(0, p.date > z ? 1 : undefined))
    .filter(p => p.date > d || (p.date === d ? !p.time || p.overnight || (p.end || p.time) >= t : p.overnight && p.end > t)).sort((a, b) => (a.date + (a.time || '') < b.date + (b.time || '') ? -1 : 1));
}
/** Core's free evenings, without the ones where a late shift starts afterwards. */
const freeOnes = st => { const C = cx().core; return C.freeEvenings(st, C.today(), 14).filter(d => !C.expandWork(st.work, d, d).some(w => w.overnight)); };
/** Evenings with no kids, no work and no plans in the next two weeks. Tap one to plan something. */
function freeHint(st) {
  const C = cx().core, free = freeOnes(st).slice(0, 6);
  return free.length ? ui.section('Free evenings', null, h('p', { class: 'cp-hint cp-mn-hint', text: `${B.cap(B.withWhom(cx().otherSide))} and you’re not working.` }),
    h('div', { class: 'cp-seg cp-mn-free' }, free.map(d => h('button', { type: 'button', 'aria-label': `Plan something for ${C.fmtDay(d)}`, text: d === C.today() ? 'Tonight' : C.fmtDay(d), onclick: () => openPlan({ date: d }) })))) : null;
}

/* ---------- bills ---------- */
const BILLS = ['Rent', 'Electric', 'Water', 'Phone', 'Internet', 'Car payment', 'Insurance'];
const OFTEN = [['', 'Just once'], ['week', 'Every week'], ['2week', 'Every 2 weeks'], ['month', 'Every month'], ['year', 'Every year']];
function openBill(o = {}) {
  if (still('bills')) return;
  const c = cx(), old = o.id ? c.store.state.bills.find(b => b.id === o.id) : null; if (o.id && !old) return gone();
  return ui.formSheet({ title: old ? 'Change this bill' : 'Add a bill', saveText: old ? 'Save' : 'Add',
    fields: [{ name: 'title', label: 'What is it for?', placeholder: 'Type a name, or tap one', max: 60 }, { name: 'cents', label: 'Amount', type: 'money', half: true }, { name: 'due', label: old && old.repeat ? 'First due' : 'Due', type: 'date', half: true },
      { name: 'repeat', label: 'How often', type: 'select', options: OFTEN }, { name: 'autopay', label: 'Autopay', type: 'toggle', hint: 'It pays itself on the due date' }],
    value: old || { due: cx().core.today(), repeat: 'month' },
    onform: f => { if (!old) B.quick(f, 'title', () => BILLS, 'Common bills'); },
    save: async v => { const id = await c.store.saveBill(v); toast(old ? 'Saved' : `${v.title} added`, { undo: () => (old ? c.store.saveBill({ repeat: null, autopay: null, paid: null, ...old }) : c.store.removeBill(id)) }); },
    remove: old ? { text: 'Delete', ask: old.repeat ? `Delete ${old.title}?` : null, more: 'Every date goes, also the ones you’ve paid.', run: () => c.store.removeBill(old.id), undo: () => c.store.saveBill(B.bare(old)) } : null });
}
function billRow(b) {
  const c = cx(), C = c.core, today = C.today(), n = C.daysBetween(today, b.date), on = Math.abs(n) < 2 ? C.relDay(b.date) : n > 0 && n < 7 ? C.relDay(b.date) : C.fmtDay(b.date, today);
  const sub = b.state === 'paid' ? `Paid, due ${on}` : b.state === 'auto' ? `Autopay, ${on}` : b.state === 'late' ? `Was due ${on}` : b.autopay ? `Pays itself ${on}` : `Due ${on}`, paid = b.state === 'paid';
  const mark = (v, undo) => save(() => c.store.markBillPaid(b.id, b.date, v), v ? `${b.title} is paid` : `${b.title} isn’t paid yet`, undo);
  const tick = b.state === 'auto' ? h('span', { class: 'cp-tick auto', role: 'img', 'aria-label': 'Paid by autopay' }, ui.ic('check'))
    : h('button', { type: 'button', class: 'cp-tick', 'aria-pressed': String(paid), 'aria-label': `${b.title}, ${on}, paid`, onclick: async e => { const t = e.currentTarget; t.disabled = true; await mark(!paid, () => c.store.markBillPaid(b.id, b.date, paid)); t.disabled = false; } }, h('i', null, ui.ic('check')));
  return ui.row({ icon: 'bill', tone: b.state === 'late' ? 'orange' : 'green', title: b.title, sub, onclick: () => openBill({ id: b.id }), right: h('span', { class: 'cp-mn-pay' }, h('span', { class: 'cp-amt', text: C.fmtMoney(b.cents).replace(/\.00$/, '') }), tick) });
}
const cash = n => cx().core.fmtMoney(n).replace(/\.00$/, '');
/** Not paid from the two months before this one. */
const older = st => { const C = cx().core, m = C.monthStart(C.today()); return C.expandBills(st.bills, C.addMonths(m, -2), C.addDays(m, -1)).filter(b => b.state === 'late'); };

/* ---------- the page ---------- */
let view = 'all', weeks = 4, shown = 12, ym = null;
const VIEWS = [['all', 'Everything'], ['work', 'Work'], ['plans', 'Plans'], ['bills', 'Bills']];
const START = {
  work: ['Put in your shifts, with any start and end time. You’ll see which nights the kids are with you.', 'Add work', () => openWork()],
  plans: ['Dinners, friends, the gym. Put them in and see which evenings are free.', 'Add a plan', () => openPlan()],
  bills: ['Rent, phone, insurance. See what’s due and tap when it’s paid.', 'Add a bill', () => openBill()],
};
const start = (k, kind = 'main') => ui.empty(START[k][0], ui.btn(START[k][1], START[k][2], kind, 'plus'));
const wide = b => { b.classList.add('wide'); return b; };
const sees = v => { view = v; CP.refresh(); window.scrollTo(0, 0); };

function drawWork(st) {
  const C = cx().core, today = C.today(), out = [];
  if (!st.work.length) return [start('work')];
  out.push(h('div', { class: 'cp-btns cp-mn-top' }, ui.btn('Add work', () => openWork(), 'main', 'plus'), ui.btn('Copy a week', copyWeek)));
  const first = monday(today); let any = false;
  for (let i = 0; i < weeks; i++) {
    const a = C.addDays(first, i * 7), z = C.addDays(a, 6), list = C.expandWork(st.work, a > today ? a : today, z);
    if (list.length) any = true; else if (i > 1) continue;
    out.push(ui.section(i === 0 ? 'This week' : i === 1 ? 'Next week' : C.fmtRange(a, z), null, list.length ? list.map(w => shiftRow(st, w)) : h('p', { class: 'cp-hint', text: i ? 'No shifts yet.' : 'No more shifts this week.' })));
  }
  if (weeks < 26 && C.expandWork(st.work, C.addDays(first, weeks * 7), C.addDays(first, 370)).length) out.push(link('Show later weeks', () => { weeks += 4; drawNow(); }));
  else if (!any) out.push(h('p', { class: 'cp-hint', text: 'Nothing later on either.' }));
  return out;
}
function drawPlans(st) {
  const C = cx().core, list = nextPlans(st), past = st.plans.filter(p => (p.repeat ? p.repeat.until && p.repeat.until < C.today() : p.date <= C.today()) && !list.some(x => x.id === p.id)).slice(-3).reverse(), out = [];
  if (!st.plans.length) return [start('plans'), freeHint(st)];
  out.push(h('div', { class: 'cp-btns cp-mn-top' }, ui.btn('Add a plan', () => openPlan(), 'main', 'plus')), freeHint(st));
  out.push(ui.section('Coming up', null, list.length ? list.slice(0, shown).map(p => planRow(st, p)) : h('p', { class: 'cp-hint', text: 'Nothing planned.' }), list.length > shown ? link('Show more', () => { shown += 15; drawNow(); }) : null));
  if (past.length) out.push(ui.section('Earlier', null, past.map(p => ui.row({ icon: 'plan', tone: 'pink', title: p.title, sub: C.fmtDay(p.date, C.today()), onclick: () => openPlan({ id: p.id }) }))));
  return out;
}
function drawBills(st) {
  const C = cx().core, now = C.monthOf(C.today()), m = ym || now, b = C.billsMonth(st.bills, m), old = m === now ? older(st) : [], out = [];
  if (!st.bills.length) return [start('bills')];
  const step = (k, name, label) => h('button', { type: 'button', class: 'cp-x', 'aria-label': label, onclick: () => { ym = C.monthOf(C.addMonths(C.monthStart(m), k)); drawNow(); const x = document.querySelectorAll('.cp-mn-nav .cp-x')[k < 0 ? 0 : 1]; if (x) x.focus(); } }, ui.ic(name));
  const month = C.fmtMonth(m).split(' ')[0];
  out.push(h('div', { class: 'cp-mn-nav' }, h('b', { text: C.fmtMonth(m) }), step(-1, 'prev', 'Month before'), step(1, 'next', 'Next month')),
    h('div', { class: 'cp-mn-sum', role: 'status' }, h('strong', { text: b.total ? (b.left ? `${cash(b.left)} left to pay` : 'All paid') : 'No bills' }), h('span', { text: b.total ? `${cash(b.total)} in all for ${month}, ${cash(b.paid)} paid` : `Nothing is due in ${month}` })));
  if (old.length) out.push(ui.section('From before', null, old.map(billRow)));
  const open = b.items.filter(x => x.state === 'late' || x.state === 'due'), done = b.items.filter(x => x.state === 'paid' || x.state === 'auto');
  if (open.length) out.push(ui.section('To pay', null, open.map(billRow)));
  if (done.length) out.push(ui.section('Paid', null, done.map(billRow)));
  out.push(h('div', { class: 'cp-btns' }, ui.btn('Add a bill', () => openBill(), 'soft', 'plus')));
  return out;
}
function drawAll(st) {
  const C = cx().core, today = C.today(), out = [];
  if (!st.work.length && !st.plans.length && !st.bills.length) return [h('p', { class: 'cp-mn-hello', text: `A place for your own life. ${cx().sideName(cx().otherSide)} and the kids never see it.` }),
    ...['work', 'plans', 'bills'].map(k => ui.section(VIEWS.find(v => v[0] === k)[1], null, start(k, 'soft')))];
  const part = (k, all, list, none, extra) => ui.section(VIEWS.find(v => v[0] === k)[1], st[k].length ? { text: all, label: `${VIEWS.find(v => v[0] === k)[1]}, ${all}`, onclick: () => sees(k) } : null,
    !st[k].length ? start(k, 'soft') : [extra || null, list.length ? list : h('p', { class: 'cp-hint', text: none })]);
  out.push(part('work', 'See all', C.expandWork(st.work, today, C.addDays(today, 60)).slice(0, 4).map(w => shiftRow(st, w)), 'No shifts coming up.'));
  const free = freeOnes(st).length;
  out.push(part('plans', free ? `${free} free ${free === 1 ? 'evening' : 'evenings'}` : 'See all', nextPlans(st).slice(0, 3).map(p => planRow(st, p)), 'Nothing planned.'));
  const month = C.billsMonth(st.bills, C.monthOf(today)), due = [...older(st), ...C.expandBills(st.bills, C.monthStart(today), C.addDays(today, 31)).filter(b => b.state === 'late' || b.state === 'due')];
  out.push(part('bills', month.left ? `${cash(month.left)} left` : 'See all', due.slice(0, 4).map(billRow), 'Nothing to pay for a month.'));
  return out;
}
let drawNow = () => {};
const ADD = { work: () => openWork(), plans: () => openPlan(), bills: () => openBill() };
screen('mine', { title: 'Mine', who: 'parent', sky: 'night', icon: ui.ICONS.lock, sub: () => 'Only you can see this page',
  add: { label: 'Add', run: async () => { const k = view !== 'all' ? view : await B.choose('Add to Mine', [['work', 'Work'], ['plans', 'A plan'], ['bills', 'A bill']]); if (k) ADD[k](); } },
  render(root, c, p) {
    if (p.view && VIEWS.some(v => v[0] === p.view)) view = p.view;
    weeks = 4; shown = 12; ym = null;
    const box = h('div', { class: 'cp-mn' }), draw = { all: drawAll, work: drawWork, plans: drawPlans, bills: drawBills };
    root.append(ui.seg(VIEWS, view, v => { view = v; drawNow(); }, 'What to show'), box);
    drawNow = () => { const st = c.store.state; if (B.loadedAll(st, ['work', 'plans', 'bills', 'events', 'kids', 'nights', 'settings', 'holidays'])) box.replaceChildren(...draw[view](st).filter(Boolean)); };
    c.live(() => drawNow());
  } });
Object.assign(CP, { openWork, openPlan, openBill });
})();
