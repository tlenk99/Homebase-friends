/* Co-parenting: the kids' sports, appointments, school things and the rest.
 *   CoParent.openEvent({ id?, kid?, date?, kind? })  the add and edit sheet, for parents and for the kid
 *   page `event` { id, date }                        one of them: when, where, what to bring, who's driving
 *   tab `sports`                                     the kid's own list
 * CoParent.bits has the parts coparent-mine.js uses too (that file loads after this one). */
(() => {
'use strict';
const CP = window.CoParent, { screen, h, go, ui, sheet, confirm, toast, save, back } = CP;
const cx = () => CP.ctx;
const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

/* ---------- words ---------- */
/** "5:15 to 6:30 PM", "11:00 AM to 1:00 PM" or "5:15 PM" */
function hours(from, to) {
  const { fmtTime } = cx().core; if (!from) return '';
  if (!to) return fmtTime(from);
  const a = fmtTime(from), b = fmtTime(to);
  return `${a.slice(-2) === b.slice(-2) && to > from ? a.slice(0, -3) : a} to ${b}`;
}
/** "Today", "Tomorrow", else "Fri, Dec 25" */
function dayName(date) { const C = cx().core, n = C.daysBetween(C.today(), date); return Math.abs(n) < 2 ? cap(C.relDay(date)) : C.fmtDay(date, C.today()); }
function repeatText(r) {
  const days = [1, 2, 3, 4, 5, 6, 0].filter(d => r.days.includes(d)), every = r.every || 1;
  const which = days.length === 7 ? 'day' : days.join() === '1,2,3,4,5' ? 'weekday' : cx().core.listWords(days.map(d => DAY[d]));
  return every > 1 ? `${/day$/.test(which) && which.length < 8 && !DAY.includes(which) ? 'Every ' + which : which}, every ${every} weeks` : 'Every ' + which;
}
const untilWords = r => r.until ? 'Until ' + cx().core.fmtDay(r.until, cx().core.today()) : 'No end date';
const nameIn = side => cx().sideName(side).replace(/^The other parent$/, 'the other parent');
const kidsWord = () => { const k = ui.kids(cx()); return k.length === 1 ? k[0].name : 'the kids'; };
/** "the kids are with you", or '' when nobody is set for that night */
function withWhom(side) { return side ? `${kidsWord()} ${ui.kids(cx()).length === 1 ? 'is' : 'are'} with ${side === cx().me.side ? 'you' : nameIn(side)}` : ''; }

/* ---------- one day out of a repeating one ---------- */
const KINDS = { events: ['saveEvent', 'skipEventOnce', 'removeEvent'], work: ['saveWork', 'skipWorkOnce', 'removeWork'], plans: ['savePlan', 'skipPlanOnce', 'removePlan'] };
const act = (k, i) => cx().store[KINDS[k][i]];
const bare = ({ id, first, ...x }) => x;
/** Put a skipped day back. */
const unskip = (k, id, date) => { const x = cx().store.state[k].find(r => r.id === id); return act(k, 0)({ id, skip: ((x && x.skip) || []).filter(d => d !== date) }); };
/** Give one day of a repeating row its own row, with `change` in it. onid runs before the old day goes. Gives back { id, undo }. */
async function splitOne(k, x, date, change, onid) {
  const id = await act(k, 0)({ ...bare(x), date, repeat: null, skip: null, ...change });
  if (onid) onid(id);
  try { await act(k, 1)(x.id, date); }
  catch (e) { if (onid) onid(null); await act(k, 2)(id).catch(() => {}); throw e; }
  return { id, undo: async () => { await unskip(k, x.id, date); if (onid) onid(null); await act(k, 2)(id); } };
}
/** Add several rows, or none: if one fails the ones before it are taken out again. Gives back an undo. */
async function addAll(k, docs) {
  const ids = [], undo = async () => { for (const id of ids.splice(0)) await act(k, 2)(id); };
  try { for (const d of docs) ids.push(await act(k, 0)(d)); } catch (e) { await undo().catch(() => {}); throw e; }
  return undo;
}

/* ---------- small sheets and form helpers ---------- */
/** A question with big answers: choose('Which ones?', [[value, text, kind], …], text) → Promise(value or undefined) */
const choose = (title, options, text) => sheet({ title, body: s => h('div', { class: 'cp-choose' }, text ? h('p', { text }) : null,
  options.map(([v, t, kind]) => h('button', { type: 'button', class: 'cp-btn wide ' + (kind || ''), text: t, onclick: () => s.close(v) }))) }).done;
/** The choices for something that repeats. On its very first day "and later" would be all of them, so it's left out. */
function scopes(x, date) {
  const C = cx().core, first = C.dates(x, x.first || x.date, date)[0] === date;
  return [['one', `Just ${C.fmtDay(date)}`], ...(first ? [] : [['later', 'This day and later']]), ['all', 'All of them']];
}
const askWhich = (title, date, x, text) => choose(title, scopes(x, date), text);

const wrapOf = (f, name) => { const e = f.el.querySelector('#cp-i-' + name) || f.el.querySelector(`[aria-labelledby="cp-i-${name}-l"]`); return e.closest('.cp-field'); };
/** Pills over a text field that fill it in. list() is asked again on paint(). */
function quick(f, name, list, label) {
  const box = h('div', { class: 'cp-seg cp-quick', role: 'group', 'aria-label': label }), input = f.el.querySelector('#cp-i-' + name);
  const mark = () => box.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.textContent === input.value.trim())));
  const paint = () => { box.replaceChildren(...list().map(t => h('button', { type: 'button', text: t, onclick: () => { f.set(name, input.value.trim() === t ? null : t); mark(); } }))); mark(); };
  input.addEventListener('input', mark); wrapOf(f, name).append(box); paint();
  return { paint };
}
/** The four fields of a weekly repeat. `more` goes between the days and the last date. */
const repeatFields = more => [{ name: 'repeats', label: 'Repeats every week', type: 'toggle' }, { name: 'repeat', label: 'On these days', type: 'days', show: v => v.repeats },
  ...(more || []), { name: 'until', label: 'Last day', type: 'date', hint: 'Leave it empty if it keeps going.', show: v => v.repeats }];
function setDays(f, name, want) {
  wrapOf(f, name).querySelectorAll('button').forEach((b, i) => { if ((b.getAttribute('aria-pressed') === 'true') !== want.includes((i + 1) % 7)) b.click(); });
}
/** Keeps the picked weekday in step with the date until someone picks days themselves. once: the date to use when a repeat is switched off. */
function wireRepeat(f, once) {
  const C = cx().core, day = f.el.querySelector('#cp-i-date'), tick = f.el.querySelector('#cp-i-repeats'), first = f.value.date;
  let last = f.value.date ? C.weekday(f.value.date) : null;
  const words = () => { wrapOf(f, 'date').querySelector('label').textContent = tick.checked ? 'Starts on' : 'Day'; };
  day.addEventListener('change', () => { const d = f.value.date; if (!C.isDate(d)) return; const w = C.weekday(d), v = f.value.repeat; if (!v.length || (v.length === 1 && v[0] === last)) setDays(f, 'repeat', [w]); last = w; });
  tick.addEventListener('change', () => { words(); if (once && once !== first) { if (!tick.checked && f.value.date === first) f.set('date', once); else if (tick.checked && f.value.date === once) f.set('date', first); }
    if (tick.checked && !f.value.repeat.length && C.isDate(f.value.date)) setDays(f, 'repeat', [C.weekday(f.value.date)]); });
  words();
}
/** What the form gave, as a row: the repeat goes back into one field. */
function readRepeat({ repeats, repeat, until, every, ...v }) { return { ...v, repeat: repeats ? { days: repeat, until, ...(every ? { every: +every } : {}) } : null }; }
/** Back one page, once a sheet that just closed has taken its own step of history out. */
const leave = () => { if (history.state && history.state.sheet) setTimeout(leave, 30); else back(); };

/* ---------- adding and changing ---------- */
const QUICK = {
  sport: ['Soccer', 'Basketball', 'Baseball', 'Swimming', 'Dance', 'Gymnastics', 'Wrestling', 'Track'],
  appt: ['Checkup', 'Dentist', 'Orthodontist', 'Eye doctor', 'Therapy', 'Haircut'],
  school: ['Field trip', 'Picture day', 'Class show', 'Teacher meeting', 'No school'],
  other: ['Birthday party', 'Sleepover', 'Playdate', 'Lesson'],
};
const isKid = () => cx().me.role === 'kid';
const mayChange = e => !isKid() || e.kid === cx().me.kidId;
const find = id => cx().store.state.events.find(e => e.id === id);

/** For a kid: who put this in, when it wasn't them. */
function addedBy(e) {
  if (!isKid() || e.by === cx().me.id) return '';
  const m = cx().platform.members().find(x => x.id === e.by && x.role !== 'kid'); return `${m ? m.name : 'A parent'} added this.`;
}
async function removeEvent(e, date, which) {
  const k = 'events', st = cx().store;
  if (which === 'later') { let r; return save(async () => { r = await st.endFrom('event', e.id, date); }, `${e.title} stops from ${cx().core.fmtDay(date)}`, () => st.undoFrom(r)); }
  if (which === 'one') return save(() => act(k, 1)(e.id, date), `${e.title} is off for ${cx().core.fmtDay(date)}`, () => unskip(k, e.id, date));
  return save(() => act(k, 2)(e.id), `${e.title} deleted`, () => act(k, 0)(bare(e)));
}
async function openEvent(o = {}) {
  const c = cx(), C = c.core, st = c.store.state, kids = ui.kids(c), old = o.id ? find(o.id) : null;
  if (!st.loaded.events || !st.loaded.kids) return toast('Still loading. Try again in a moment.');
  if (o.id && !old) return toast('That isn’t there any more.');
  if (old && !mayChange(old)) return toast('You can only change your own things.');
  if (!isKid() && !kids.length) { if (await confirm({ title: 'Add a kid first', text: 'Then you can add their sports and appointments.', yes: 'Add a kid', no: 'Not now' })) (CP.openKid || CP.setup)(); return; }
  const date = o.date || (old ? C.dates(old, C.today(), C.addDays(C.today(), 400))[0] || old.date : C.today());
  let which = o.which || 'all';
  if (old && old.repeat && !o.which) { which = await askWhich('Change which ones?', date, old); if (!which) return; }
  const one = !!old && !!old.repeat && which === 'one', later = !!old && !!old.repeat && which === 'later';
  const value = old ? { ...old, date: one || later ? date : old.date, repeats: !!old.repeat, repeat: old.repeat ? old.repeat.days : [], until: old.repeat && old.repeat.until }
    : { kind: o.kind || 'sport', kid: o.kid || (kids.length === 1 ? kids[0].id : undefined), date, repeats: false, repeat: [C.weekday(date)], driver: null };
  let picks, ended;
  const fields = [
    { name: 'kind', label: 'What is it?', type: 'pick', options: [['sport', 'Sport'], ['appt', 'Appointment'], ['school', 'School'], ['other', 'Other']], onset: () => picks && picks.paint() },
    ...(!isKid() && (kids.length > 1 || (old && !kids.some(k => k.id === old.kid))) ? [{ name: 'kid', label: 'Who is it for?', type: 'kid' }] : []),
    { name: 'title', label: 'Name', placeholder: old ? 'Soccer practice' : 'Type a name, or tap one' },
    { name: 'date', label: 'Day', type: 'date' }, { name: 'time', label: 'Starts', type: 'time', half: true }, { name: 'end', label: 'Ends', type: 'time', half: true },
    ...(one ? [] : repeatFields()),
    { name: 'place', label: 'Place', placeholder: 'The park, field 2' },
    { name: 'bring', label: 'What to bring', type: 'list', hint: 'One thing on each line.' },
    ...(isKid() ? [] : [{ name: 'driver', label: 'Who’s driving?', type: 'side', none: 'Not sure yet' }]),
    { name: 'note', label: 'Note', type: 'long', rows: 2 }];
  const removeOne = one || later || !old || !old.repeat, from = old ? addedBy(old) : '';
  return ui.formSheet({ title: !old ? 'Add for ' + (isKid() ? 'me' : kids.length === 1 ? kids[0].name : 'the kids') : one ? `Change ${C.fmtDay(date)}` : later ? `Change from ${C.fmtDay(date)} on` : old.repeat ? 'Change all of them' : 'Change it',
    fields, value, saveText: old ? 'Save' : 'Add',
    onform: f => { if (!old) picks = quick(f, 'title', () => QUICK[f.value.kind] || [], 'Common names'); if (!one) wireRepeat(f, old && date); },
    save: async v => {
      const doc = one ? (({ repeats, repeat, until, skip, ...x }) => x)(v) : readRepeat(v);
      if (one) { const r = await splitOne('events', old, date, bare(doc), id => move(old.id, date, id && { id, date: doc.date })); toast('Saved for that day', { undo: r.undo }); return; }
      if (later) {
        hold = { e: old, date };
        try {
          const r = await c.store.changeFrom('event', old.id, date, doc), stays = doc.date === date && (!doc.repeat || doc.repeat.days.includes(C.weekday(date)));
          move(old.id, date, r.id !== old.id || !stays ? { id: r.id, date: stays ? date : null } : null);
          toast('Saved from that day on', { undo: async () => { move(old.id, date, null); await c.store.undoFrom(r); } });
        } finally { hold = null; CP.refresh(); }
        return;
      }
      const id = await act('events', 0)(doc);
      if (old) { const now = find(id); if (now && !C.dates(now, date, date).length) move(id, date, { id, date: null }); toast('Saved', { undo: () => { move(id, date, null); return act('events', 0)({ repeat: null, skip: null, time: null, end: null, place: null, bring: null, driver: null, note: null, ...bare(old), id }); } }); }
      else toast(`${doc.title} added`, { undo: () => act('events', 2)(id) });
    },
    remove: old && !o.page ? { text: one ? 'Take off this day' : later ? 'Stop from this day on' : old.repeat ? 'Delete all of them' : 'Delete', ask: !removeOne ? `Delete every ${old.title}?` : from ? `Delete ${old.title}?` : null, more: [from, removeOne ? '' : 'Past ones go too.'].filter(Boolean).join(' '), done: 'Deleted',
      run: async () => { if (later) ended = await c.store.endFrom('event', old.id, date); else await (one ? act('events', 1)(old.id, date) : act('events', 2)(old.id)); }, undo: () => (later ? c.store.undoFrom(ended) : one ? unskip('events', old.id, date) : act('events', 0)(bare(old))) } : null });
}

/* ---------- one of them ---------- */
// When a single day gets its own row, the open page follows it there. Kept by "id date" of the page that was opened.
const moved = new Map();
let hold = null;   // what the page keeps showing while a series is being cut in two
const move = (id, date, to) => { if (to) moved.set(id + ' ' + date, to); else moved.delete(id + ' ' + date); };
/** The row and day a page is about: { e, date }, or null once it's gone. */
function resolve(p) {
  const C = cx().core; let { id, date } = p;
  for (let i = 0; i < 20 && moved.has(id + ' ' + date); i++) { const to = moved.get(id + ' ' + date); if (to.id === id && to.date === date) break; ({ id, date } = to); }
  if (hold && hold.e.id === id && hold.date === date) return hold;
  const e = find(id); if (!e) return null;
  if (!date) date = C.dates(e, C.today(), C.addDays(C.today(), 400))[0] || e.date;
  else if (!C.dates(e, date, date).length) { if (e.repeat) return null; date = e.date; }
  return { e, date };
}
/** What of the looking parent's own work and plans is on at that time. The kid's thing is taken as theirs to get to, whoever drives. */
function ownClash(e, date) {
  const c = cx(), st = c.store.state, key = `event:${e.id}:${date}`;
  return c.core.agenda({ ...st, events: [{ ...e, driver: c.me.side }], bills: [] }, date).overlaps.filter(x => x.a === key || x.b === key).map(x => cap(x.text));
}
const loadedAll = (st, ks) => ks.every(k => st.loaded[k] || st.errors[k]);

screen('event', { title: 'Details', tab: false,
  heading: (c, p) => { const r = c.store.state.loaded.events && resolve(p); return r ? r.e.title : ''; },
  sub: (c, p) => { const r = c.store.state.loaded.events && resolve(p); return r ? [dayName(r.date), hours(r.e.time, r.e.end)].filter(Boolean).join(', ') : ''; },
  render(root, c, p) {
    const C = c.core, box = h('div', { class: 'cp-ev' }); root.append(box);
    c.live(st => {
      if (!loadedAll(st, ['events', 'kids'])) return;
      CP.paintTop();
      const r = resolve(p);
      if (!r) { box.replaceChildren(ui.empty('This one isn’t on the calendar any more.', ui.btn('Go back', back))); return; }
      const { e, date } = r, kid = ui.kids(c).find(k => k.id === e.kid), me = c.me.side, own = !isKid();
      const out = [], side = C.sideAt(st, date, e.time);
      if (kid) out.push(ui.row({ icon: ui.face(kid, 42), title: kid.name, sub: side ? `With ${side === me && own ? 'you' : nameIn(side)} ${e.time ? 'then' : 'that night'}` : '' }));
      if (e.place) out.push(ui.row({ icon: 'pin', tone: 'blue', title: e.place, sub: own ? 'Open in Maps' : '', onclick: own ? () => window.open('https://maps.apple.com/?q=' + encodeURIComponent(e.place), '_blank', 'noopener') : null }));
      if (e.repeat) out.push(ui.row({ icon: 'repeat', tone: 'violet', title: repeatText(e.repeat), sub: untilWords(e.repeat) }));

      const drive = every => async ev => {
        const b = ev.currentTarget; b.disabled = true;
        const was = e.driver || null, to = every === 'off' ? null : me, text = to ? 'You’re driving' : 'No one is driving yet';
        try {
          if (e.repeat && every !== true) { const s = await splitOne('events', e, date, { driver: to }, id => move(e.id, date, id && { id, date })); toast(`${text} ${dayName(date).replace(/^T(oday|omorrow)$/, 't$1')}`, { undo: s.undo }); }
          else { await act('events', 0)({ id: e.id, driver: to }); toast(every === true ? text + ' every time' : text, { undo: () => act('events', 0)({ id: e.id, driver: was }) }); }
        } catch (x) { CP.fail(x); }
        b.disabled = false;
      };
      const mine = own && e.driver === me;
      out.push(ui.section('Who’s driving', null,
        ui.row({ icon: e.driver ? ui.dot(e.driver, 42) : 'car', tone: 'orange', title: !e.driver ? 'Not decided yet' : mine ? 'You’re driving' : `${c.sideName(e.driver)} is driving`,
          right: own && !mine ? ui.btn(e.driver ? 'I’ll drive instead' : 'I’ll drive', drive(), 'main') : mine ? ui.btn('I can’t', drive('off')) : null }),
        own && e.repeat ? (mine ? null : h('div', { class: 'cp-ev-every' }, ui.btn('I’ll drive every time', drive(true), 'text'))) : null));
      if (own && e.time && (st.work.length || st.plans.length)) {
        const hit = ownClash(e, date);
        out.push(h('div', { class: 'cp-ev-own' + (hit.length ? ' hit' : '') }, ui.note(`${hit.length ? hit.join('. ') : 'You have nothing of your own on then'}. Only you can see this.`, hit.length ? 'clock' : 'lock')));
      }
      if ((e.bring || []).length) out.push(ui.section('What to bring', null, h('ul', { class: 'cp-ev-bring' }, e.bring.map(t => h('li', { text: t })))));
      if (e.note) out.push(ui.section('Note', null, h('p', { class: 'cp-ev-note', text: e.note })));
      const by = c.platform.members().find(m => m.id === e.by);
      if (mayChange(e)) out.push(h('div', { class: 'cp-btns cp-ev-end' }, ui.btn('Change', () => openEvent({ id: e.id, date, page: true }), 'soft', 'edit'),
        ui.btn('Delete', async () => {
          const which = e.repeat ? await askWhich('Delete which ones?', date, e, addedBy(e)) : (await confirm({ title: `Delete ${e.title}?`, text: `${addedBy(e)} It goes away for everyone.`.trim(), yes: 'Delete', danger: true })) && 'all';
          if (which && await removeEvent(e, date, which)) leave();
        }, 'text-danger', 'trash')));
      if (by && by.id !== c.me.id) out.push(h('p', { class: 'cp-hint cp-ev-by', text: `Added by ${by.name}` }));
      box.replaceChildren(...out);
    });
  } });

/* ---------- the kid's own tab ---------- */
/** Each thing once, on the next day it happens. */
function upcoming(st, kidId) {
  const C = cx().core, today = C.today(), t = C.nowTime();
  return st.events.filter(e => e.kid === kidId).map(e => { const d = C.dates(e, today, C.addDays(today, 400)).find(x => x > today || !e.time || (e.end || e.time) >= t); return d && { ...e, date: d }; })
    .filter(Boolean).sort((a, b) => (a.date + (a.time || '') < b.date + (b.time || '') ? -1 : 1));
}
const ICON = '<path d="M6 9H4.500a2.500 2.500 0 0 1 0-5H6M18 9h1.500a2.500 2.500 0 0 0 0-5H18M4 22h16M10 14.700V17c0 .6-.5 1-1 1.200-1.200.6-2 2-2 3.800M14 14.700V17c0 .6.5 1 1 1.200 1.200.6 2 2 2 3.800M18 2H6v7a6 6 0 0 0 12 0z"/>';
screen('sports', { title: 'Sports', who: 'kid', icon: ICON,
  sub: c => { const n = c.store.state.loaded.events && upcoming(c.store.state, c.me.kidId)[0]; return n ? `Next: ${n.title} ${c.core.relDay(n.date)}${n.time ? ' at ' + c.core.sayTime(n.time) : ''}` : ''; },
  render(root, c) {
    const C = c.core, box = h('div', { class: 'cp-ev' }); let all = false; root.append(box);
    const addBtn = () => { const b = ui.btn('Add a sport or appointment', () => openEvent({}), 'main', 'plus'); b.classList.add('wide', 'cp-ev-add'); return b; };
    const draw = st => {
      if (!loadedAll(st, ['events', 'kids'])) return;
      const list = upcoming(st, c.me.kidId), today = C.today(), out = [];
      if (!list.length) out.push(ui.empty('Put in your practices, games and appointments. Both homes will see them.', addBtn()));
      else {
        out.push(addBtn(), ui.section('Coming up', null, (all ? list : list.slice(0, 6)).map(e => ui.row({ icon: ui.KIND[e.kind] ? ui.KIND[e.kind][0] : 'star', tone: (ui.KIND[e.kind] || ui.KIND.other)[1], title: e.title,
          sub: [cap(C.relDay(e.date)) + (e.time ? ' at ' + C.sayTime(e.time) : ''), e.driver ? `${c.sideName(e.driver)} is driving` : e.place].filter(Boolean).join(', '), onclick: () => go('event', { id: e.id, date: e.date }) })),
          !all && list.length > 6 ? ui.btn(`Show all ${list.length}`, () => { all = true; draw(c.store.state); }, 'text') : null));
        const reg = list.filter(e => e.repeat);
        if (reg.length) out.push(ui.section('Every week', null, h('ul', { class: 'cp-list cp-ev-week' }, [1, 2, 3, 4, 5, 6, 0].map(d => [d, reg.filter(e => e.repeat.days.includes(d)).sort((a, b) => ((a.time || '') < (b.time || '') ? -1 : 1))]).filter(x => x[1].length)
          .map(([d, es]) => h('li', { class: d === C.weekday(today) ? 'today' : null }, h('b', { text: DAY[d] }), h('span', null, es.map(e => h('span', null, h('span', { text: e.title }), e.time ? h('span', { class: 'cp-ev-t', text: hours(e.time, e.end) }) : null))))))));
      }
      box.replaceChildren(...out);
    };
    c.live(draw);
  } });

CP.openEvent = openEvent;
CP.bits = { cap, hours, dayName, repeatText, untilWords, nameIn, withWhom, splitOne, unskip, addAll, choose, scopes, askWhich, quick, repeatFields, wireRepeat, readRepeat, wrapOf, loadedAll, bare };
})();
