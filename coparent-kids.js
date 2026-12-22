/* Co-parenting: everything about the kids. The Kids tab ("where are they?"), the hand-off page with its packing list,
 * a page for each kid, gift ideas, and the first tab on a kid's own phone.
 *   CoParent.openKid(id?) opens the sheet to add (no id) or change a kid; returns the sheet. */
(() => {
'use strict';
const CO = window.CoParent, { screen, h, go, ui, toast, save } = CO;
const store = () => CO.ctx.store;
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const own = n => n + '’s';
const join = (...a) => a.filter(Boolean).join(', ');
const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`;
/** A place in the middle of a line: "The park" becomes "the park", a real name stays as it is. */
const place = p => (p || '').replace(/^(The|A|An|After|Before|At|In|On|By|Near|Outside|Upstairs|Downstairs|Our)\b/, w => w.toLowerCase());
/** Nights are only sure once all three parts are in. */
const known = st => st.loaded.settings && st.loaded.nights && st.loaded.holidays;
const hasPlan = st => !!(st.settings && st.settings.pattern) || Object.keys(st.nights).length > 0 || st.holidays.length > 0;
const next = c => (known(c.store.state) ? c.core.nextHandoff(c.store.state, c.core.today(), c.core.nowTime()) : null);
const sideNow = c => (known(c.store.state) ? c.core.sideAt(c.store.state, c.core.today(), c.core.nowTime()) : null);
const theSide = (c, side) => c.sideName(side) === 'The other parent' ? 'the other parent' : c.sideName(side);
/** Everything that starts with one of these is worth redrawing for. */
const WHERE = ['settings', 'nights', 'holidays'];

/** Draw now, when the data changes, and when the day or the quarter hour turns (a phone opened again the next morning). */
function keep(c, fn, keys) {
  const slot = () => { const [a, b] = c.core.nowTime().split(':'); return c.core.today() + a + Math.floor(b / 15); };
  let at = slot(); c.live(fn, keys);
  const look = () => { if (!document.hidden && slot() !== at) { at = slot(); fn(c.store.state); } };
  const t = setInterval(look, 20000); document.addEventListener('visibilitychange', look);
  c.onLeave(() => { clearInterval(t); document.removeEventListener('visibilitychange', look); });
}
/** Swap what's in a box, leaving the keyboard focus on the same thing. */
function put(box, ...kids) {
  const a = document.activeElement, k = box.contains(a) && a.dataset.k;
  box.replaceChildren(...kids.flat(3).filter(Boolean));
  if (k) { const n = [...box.querySelectorAll('[data-k]')].find(x => x.dataset.k === k); if (n) n.focus({ preventScroll: true }); }
}
const key = (e, k) => { const b = e.matches('button,input') ? e : e.querySelector('button'); b.dataset.k = k; return e; };

/* ---------- one planned thing in a line ---------- */
const over = (c, e, t) => !!e.time && (e.end || e.time) < t;
const driving = (c, e) => !e.driver ? '' : e.driver === c.me.side ? 'you’re driving' : `${theSide(c, e.driver)} is driving`;
function eventRow(c, e, o = {}) {
  const [icon, tone] = ui.KIND[e.kind] || ui.KIND.other, C = c.core;
  return ui.row({ icon, tone, title: e.time ? `${e.title} at ${C.sayTime(e.time)}` : e.title,
    sub: join(o.day && C.relDay(e.date), o.kid && C.kidName(c.store.state, e.kid), driving(c, e), place(e.place)) + (o.bring && e.bring && e.bring.length ? `. Bring: ${e.bring.join(', ')}` : ''),
    onclick: () => go('event', { id: e.id, date: e.date }) });
}
/** What a kid (or everyone) has from today on, without what is already over. */
function upcoming(c, days, kid) {
  const C = c.core, st = c.store.state, today = C.today(), t = C.nowTime();
  return C.expandEvents(st.events, today, C.addDays(today, days - 1)).filter(e => (!kid || e.kid === kid) && !(e.date === today && over(c, e, t)));
}
/** "Jordan picks up", in the past once it has happened. */
function pickup(c, ho, kidView) {
  const C = c.core, was = ho.date < C.today() || (ho.date === C.today() && C.nowTime() >= (ho.time || '15:30')), me = !kidView && ho.to === c.me.side;
  return `${me ? 'You' : cap(theSide(c, ho.to))} ${was ? 'picked' : me ? 'pick' : 'picks'} ${kidView ? 'you ' : ''}up`;
}
const whenText = (c, ho) => c.core.relDay(ho.date) + (ho.time ? ' at ' + c.core.sayTime(ho.time) : '');

/* ---------- birthdays ---------- */
function birthday(c, kid) {
  if (!kid.birthday) return null;
  const C = c.core, today = C.today(), age = C.age(kid.birthday), isToday = C.addYears(kid.birthday, age) === today, date = C.addYears(kid.birthday, age + 1), days = isToday ? 0 : C.daysBetween(today, date);
  return { age, turns: isToday ? age : age + 1, date: isToday ? today : date, days, near: days <= 45 };
}
const inDays = n => n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`;

/* ---------- the Kids tab ---------- */
const ICON = '<circle cx="12" cy="12" r="10"/><path d="M8 14s1.500 2 4 2 4-2 4-2M9 9h.01M15 9h.01"/>';
function heading(c) {
  const st = c.store.state, kids = ui.kids(c), side = sideNow(c);
  if (!st.loaded.kids || !known(st)) return st.ready ? 'Kids' : ' ';
  if (!kids.length) return 'Add your kids';
  const many = kids.length > 1;
  if (!side) return `Set ${many ? 'their' : own(kids[0].name)} nights`;
  return `${kids.length > 3 ? 'The kids' : c.core.listWords(kids.map(k => k.name))} ${many ? 'are' : 'is'} with ${side === c.me.side ? 'you' : theSide(c, side)}`;
}
function requestRow(c, s) {
  const C = c.core, st = c.store.state, who = c.sideName(c.otherSide), hol = s.kind === 'holiday' && s.holiday, old = hol && st.holidays.find(x => x.id === hol.id), doc = hol && (hol.doc || old);
  const nights = Object.keys(s.nights || {}).sort();
  return ui.row({ icon: 'swap', tone: 'violet',
    title: s.kind === 'pattern' ? `${who} asks for a new schedule` : hol ? `${who} asks about ${doc ? doc.name : 'a holiday'}` : `${who} asks for a swap`,
    sub: s.kind === 'pattern' ? `From ${C.fmtDay(s.pattern.start)}` : hol ? (doc ? `${hol.doc ? '' : 'Remove it, '}${C.fmtRange(doc.from, doc.to)}` : '') : nights.length > 3 ? plural(nights.length, 'night') : C.listWords(nights.map(d => C.fmtDay(d))),
    right: ui.btn('Answer', () => go('swap', { id: s.id }), 'main') });
}
function handoffRow(c, ho) {
  const C = c.core, list = C.packList(c.store.state, ho.date), done = list.filter(x => x.done).length;
  return ui.row({ icon: 'car', tone: 'orange', title: `${pickup(c, ho)} ${C.relDay(ho.date)}`,
    sub: join(ho.time && C.sayTime(ho.time), place(ho.place), list.length && (done === list.length ? 'all packed' : `${done} of ${list.length} packed`)) || 'Time, place and packing list',
    onclick: () => go('handoff', { date: ho.date }) });
}
screen('kids', { title: 'Kids', who: 'parent', hero: 'tall', icon: ICON, heading,
  sub: c => (ui.kids(c).length ? c.core.untilText(next(c)) : ''),
  render(root, c) {
    const C = c.core;
    keep(c, st => {
      if (!st.loaded.kids || !known(st)) return;
      const today = C.today(), t = C.nowTime(), kids = ui.kids(c), many = kids.length > 1, out = [];
      if (!kids.length) { put(root, ui.empty('Start with the kids, then set whose nights are whose.', ui.btn('Add a kid', () => openKid(), 'main', 'plus'))); return; }
      if (!sideNow(c)) out.push(ui.row({ icon: 'moon', tone: 'blue', title: 'Choose whose nights are whose', sub: 'Pick a repeating schedule or make your own', onclick: () => go('pattern') }));
      C.toAnswer(st).forEach(s => out.push(requestRow(c, s)));
      // what the other home wrote, on the day the kids arrive and the day after
      const now = C.stretch(st, today, t), got = now && now.side === c.me.side && C.daysBetween(now.from, today) <= 1 && C.handoffOn(st, now.from), note = got && (st.handoffs[now.from] || {}).note;
      if (note) out.push(ui.row({ icon: 'heart', tone: 'pink', title: `Note from ${c.sideName(got.from)}`, sub: note, onclick: () => go('handoff', { date: now.from }) }));
      // today, then the next hand-off, then the days after
      const all = upcoming(c, 7), first = all.filter(e => e.date === today), later = all.filter(e => e.date !== today).slice(0, Math.max(0, 4 - first.length)), ho = next(c), soon = ho && C.daysBetween(today, ho.date) <= 6;
      first.slice(0, first.length > 5 ? 4 : 5).forEach(e => out.push(eventRow(c, e, { kid: many })));
      if (first.length > 5) out.push(ui.row({ icon: 'plan', title: `${first.length - 4} more today`, sub: 'See the whole day', onclick: () => go('schedule') }));
      // up front when it's close enough to pack for, otherwise in its place by date
      const near = soon && C.daysBetween(today, ho.date) <= 3, before = !soon || near ? 0 : later.filter(e => e.date < ho.date).length, rows = later.map(e => eventRow(c, e, { day: true, kid: many }));
      if (soon) rows.splice(before, 0, handoffRow(c, ho));
      out.push(...rows);
      if (st.loaded.events && !all.length) out.push(h('p', { class: 'kd-quiet' }, soon ? 'Nothing else planned this week.' : 'Nothing planned this week.'));
      if (sideNow(c)) out.push(ui.section('Next 7 nights', { text: 'Schedule', onclick: () => go('schedule') }, ui.week(c, today, 7), h('div', { class: 'kd-key' }, ui.key(c))));
      out.push(ui.section(many ? 'About the kids' : `About ${kids[0].name}`, kids.length < 6 ? { text: 'Add a kid', onclick: () => openKid() } : null,
        kids.map(k => { const b = birthday(c, k); return ui.row({ icon: ui.face(k, 42), title: k.name, sub: b && b.days <= 14 ? `turns ${b.turns} ${inDays(b.days)}` : join(k.grade, k.school) || 'School, doctor, sizes', onclick: () => go('kid', { id: k.id }) }); }),
        ui.row({ icon: 'gift', tone: 'pink', title: 'Gift ideas', sub: 'So nobody buys the same thing', onclick: () => go('gifts') }),
        c.me.bothIn ? null : ui.row({ icon: 'send', tone: 'blue', title: `${cap(theSide(c, c.otherSide))} hasn’t joined yet`, sub: 'Send an invite', onclick: () => go('account') })));
      put(root, out);
    }, [...WHERE, 'kids', 'events', 'swaps', 'handoffs']);
  } });

/* ---------- the packing list, on the hand-off page and on the kid's own tab ---------- */
/** → { el, draw() }. date(): which hand-off it is for right now (or null). */
function packing(c, date, title) {
  const C = c.core, kidView = c.me.role === 'kid', head = h('div'), list = h('ul', { class: 'cp-list kd-pack' }), said = h('div', { role: 'status' });
  const input = h('input', { type: 'text', id: 'kd-add', class: 'kd-add-in', maxlength: 80, autocomplete: 'off', autocapitalize: 'sentences', enterkeyhint: 'done', placeholder: kidView ? 'Add your own thing' : 'Add something', 'aria-label': 'Add something to the list' });
  const plus = h('button', { type: 'submit', class: 'cp-btn', text: 'Add' });
  const formEl = h('form', { class: 'kd-add', onsubmit: async e => {
    e.preventDefault(); const d = date(), t = input.value.trim(); if (!d) return; if (!t) { input.focus(); return; }
    if (C.packList(c.store.state, d).some(x => x.text.toLowerCase() === t.toLowerCase())) { toast(`“${t}” is already on the list`); return; }
    plus.disabled = true; if (await save(() => store().addPackItem(d, t))) { input.value = ''; input.focus(); } plus.disabled = false; } }, ui.ic('plus'), input, plus);
  const drop = (d, x) => save(async () => { const extra = () => ((c.store.state.handoffs[d] || {}).extra || []);
    if (x.done) await store().packItem(d, x.text, false); await store().saveHandoff(d, { extra: extra().filter(t => t !== x.text) }); }, `Took off “${x.text}”`,
  async () => { await store().addPackItem(d, x.text); if (x.done) await store().packItem(d, x.text, true); });
  function draw() {
    const d = date(), st = c.store.state, items = d ? C.packList(st, d) : [], done = items.filter(x => x.done).length, all = items.length > 0 && done === items.length;
    put(head, h('div', { class: 'cp-sec-head' }, h('h2', { text: title() }), kidView ? null : h('button', { type: 'button', class: 'cp-link', text: 'Usual list', 'aria-label': 'Change the usual list', onclick: usualList })));
    const line = all ? (kidView ? 'You’re all packed!' : 'Everything’s packed') : items.length ? `${done} of ${items.length} packed` : kidView ? 'What do you want to take with you?' : 'Nothing on the list yet. Add it here for this time, or put it on the usual list to see it every time.';
    if (said.dataset.t !== line) { said.dataset.t = line; said.replaceChildren(h('p', { class: all ? 'kd-done' : 'kd-count' }, all ? ui.ic('check') : null, line)); }
    put(list, items.map(x => {
      const box = h('input', { type: 'checkbox', checked: x.done, 'data-k': 'tick ' + x.text, onchange: async e => { const on = e.target.checked; if (!await save(() => store().packItem(d, x.text, on))) e.target.checked = !on; } });
      return h('li', { class: 'kd-item' }, h('label', { class: 'kd-tick' }, box, h('i', { 'aria-hidden': 'true' }, ui.ic('check')), h('span', { text: x.text })),
        x.extra ? h('button', { type: 'button', class: 'cp-x kd-off', 'aria-label': `Take ${x.text} off the list`, onclick: () => drop(d, x) }, ui.ic('<path d="M6 6l12 12M18 6 6 18"/>')) : null);
    }));
  }
  return { el: h('section', { class: 'cp-sec kd-packing' }, head, said, list, formEl), draw };
}
const usualList = () => ui.formSheet({ title: 'The usual list', value: { pack: (store().state.settings || {}).pack || [] },
  fields: [{ name: 'pack', label: 'Goes along every time', type: 'list', rows: 9, max: 4000, hint: 'One thing on each line. Both homes use this list.', placeholder: 'Backpacks\nWater bottles\nFavorite stuffed animal' }],
  save: async v => { await store().saveSettings({ pack: v.pack }); toast('Saved'); } });

/* ---------- one hand-off ---------- */
const dateOf = (c, p) => p.date || (next(c) || {}).date || null;
const handoffFor = (c, p) => { const d = dateOf(c, p); return d && known(c.store.state) ? c.core.handoffOn(c.store.state, d) : null; };
function changeWhen(c, ho) {
  const usual = (c.store.state.settings || {}).handoff || {}, C = c.core, said = join(usual.time && C.fmtTime(usual.time), usual.place), day = C.relDay(ho.date);
  ui.formSheet({ title: 'Time and place', intro: h('p', { class: 'cp-hint kd-intro', text: `Just for ${day}. The other days stay the same.` }), value: { time: ho.time, place: ho.place },
    fields: [{ name: 'time', label: 'Time', type: 'time' }, { name: 'place', label: 'Place', type: 'text', max: 80, placeholder: 'After school pickup', hint: said ? `Leave these empty for the usual: ${said}.` : null }],
    save: async v => { await store().saveHandoff(ho.date, { time: v.time === usual.time ? null : v.time, place: v.place === usual.place ? null : v.place }); toast('Saved'); } });
}
function writeNote(c, ho) {
  const old = (c.store.state.handoffs[ho.date] || {}).note || null, other = theSide(c, ho.to);
  ui.formSheet({ title: ho.to === c.me.side ? 'Note' : `Note for ${other}`, value: { note: old },
    fields: [{ name: 'note', label: 'How were the days?', type: 'long', rows: 5, placeholder: 'Slept well. The library book is in the front pocket.', hint: 'Sleep, food, medicine, or anything good to know.' }],
    save: async v => { if (v.note === old) return; await store().saveHandoff(ho.date, { note: v.note }); toast(v.note ? 'Note saved' : 'Note removed', v.note ? {} : { undo: () => store().saveHandoff(ho.date, { note: old }) }); } });
}
screen('handoff', { title: 'Hand-off', tab: false,
  heading: (c, p) => { const ho = handoffFor(c, p); return ho ? cap(whenText(c, ho)) : ''; },
  sub: (c, p) => { const ho = handoffFor(c, p); return ho ? pickup(c, ho, c.me.role === 'kid') : ''; },
  render(root, c, p) {
    const C = c.core, kidView = c.me.role === 'kid', info = h('div'), noteBox = h('div'), pack = packing(c, () => dateOf(c, p), () => 'Packing list');
    let on = null;
    keep(c, st => {
      if (!known(st) || !st.loaded.handoffs) return;
      const ho = handoffFor(c, p);
      if (!ho) { const n = next(c), d = dateOf(c, p); on = false;
        put(root, ui.empty(d ? `There’s no hand-off ${Math.abs(C.daysBetween(C.today(), d)) > 1 ? 'on ' : ''}${C.relDay(d)} anymore.` : 'No hand-offs yet. They show up once the nights are set.', n ? ui.btn(`See the next one, ${C.relDay(n.date)}`, () => go('handoff', { date: n.date })) : null)); return; }
      if (!on) { root.replaceChildren(info, pack.el, noteBox); on = true; }
      const mine = st.handoffs[ho.date] || {}, usual = (st.settings || {}).handoff || {}, changed = (mine.time && mine.time !== usual.time) || (mine.place && mine.place !== usual.place);
      put(info, ui.row({ icon: 'pin', tone: 'orange', title: ho.place || (ho.time ? 'No place set' : 'No time or place set'),
        sub: changed ? join('changed for this day', (usual.time || usual.place) && `usually ${join(usual.time && C.sayTime(usual.time), place(usual.place))}`) : ho.time || ho.place ? 'the usual time and place' : 'so you both know where to be',
        right: kidView ? null : key(h('button', { type: 'button', class: 'cp-btn', 'aria-label': 'Change time or place', text: 'Change', onclick: () => changeWhen(c, ho) }), 'when') }));
      pack.draw();
      // The one packing writes; the other reads. A parent on their own can do both.
      const mayWrite = !kidView && (ho.from === c.me.side || !c.me.bothIn);
      put(noteBox, kidView || (!mine.note && !mayWrite) ? null : ui.section(ho.from === c.me.side ? `Note for ${theSide(c, ho.to)}` : `Note from ${theSide(c, ho.from)}`, mine.note && mayWrite ? { text: 'Edit', label: 'Edit the note', onclick: () => writeNote(c, ho) } : null,
        mine.note ? h('p', { class: 'kd-words', text: mine.note }) : [h('p', { class: 'kd-quiet', text: 'How the days went, or anything good to know.' }), ui.btn('Write a note', () => writeNote(c, ho), 'soft', 'edit')]));
    }, [...WHERE, 'handoffs']);
  } });

/* ---------- a kid's page ---------- */
const kidOf = (c, p) => ui.kids(c).find(k => k.id === p.id) || (p.id ? null : ui.kids(c)[0]) || null;
const PHONE = /(?:\+?\d[\d\s().-]{7,}\d)/;
const signedIn = (c, id) => c.platform.members().some(m => m.role === 'kid' && m.kidId === id);
function photoPart(c, kid) {
  const pick = h('input', { type: 'file', accept: 'image/*', hidden: true, 'aria-hidden': 'true', onchange: async () => {
    const file = pick.files && pick.files[0]; if (!file) return;
    const old = kid.photo; b.disabled = true; b.textContent = 'Saving…';
    const ok = await save(async () => {
      let path; try { path = await c.platform.photoUpload('kids', file); }
      catch (e) { if (e && e.code === 'invalid_request') throw { friendly: true, message: 'That photo couldn’t be opened. Try another one.' }; throw e; }
      try { await store().saveKid({ id: kid.id, photo: path }); } catch (e) { c.platform.photoRemove(path).catch(() => {}); throw e; }
    }, 'Photo saved');
    if (ok && old) c.platform.photoRemove(old).catch(() => {});
    b.disabled = false; b.textContent = words; pick.value = ''; } });
  const words = kid.photo ? 'Change photo' : 'Add a photo', b = key(h('button', { type: 'button', class: 'cp-link kd-photo-btn', text: words, onclick: () => pick.click() }), 'photo');
  const off = kid.photo ? h('button', { type: 'button', class: 'cp-link kd-photo-btn', text: 'Remove', 'aria-label': 'Remove photo', onclick: () => { let back = false; const path = kid.photo;
    // the picture itself goes a little later, so Undo has something to bring back
    save(() => store().saveKid({ id: kid.id, photo: null }), 'Photo removed', async () => { back = true; await store().saveKid({ id: kid.id, photo: path }); }).then(ok => { if (ok) setTimeout(() => { if (!back) c.platform.photoRemove(path).catch(() => {}); }, 9500); }); } }) : null;
  return h('div', { class: 'kd-photo-btns' }, pick, b, off);
}
screen('kid', { title: 'About', tab: false, who: 'parent',
  heading: (c, p) => { const k = kidOf(c, p); return k ? k.name : c.store.state.loaded.kids ? 'Not here anymore' : ' '; },
  sub: (c, p) => { const k = kidOf(c, p), b = k && birthday(c, k); return k ? join(b && `${plural(b.age, 'year')} old`, k.grade) : ''; },
  render(root, c, p) {
    const C = c.core, top = h('div'), about = h('div'), soon = h('div'), phone = h('div'); root.append(top, about, soon, phone);
    c.live(st => {
      if (!st.loaded.kids) return;
      const k = kidOf(c, p), edit = () => openKid(k.id);
      if (!k) { put(top, ui.empty('This page was deleted.', ui.btn('Back to the kids', () => go('kids')))); put(about); return; }
      const b = birthday(c, k), z = k.sizes || {}, sizes = [['Shoes', z.shoe], ['Tops', z.top], ['Bottoms', z.bottom]].filter(x => x[1]), none = /^(none|no|nope|nothing|n\/a|no (known )?allergies|none known)[.!]?$/i.test(k.allergies || ''), num = (PHONE.exec(k.doctor || '') || [])[0];
      put(top, h('div', { class: 'kd-who' }, ui.face(k, 84), h('div', { class: 'kd-who-text' },
        b ? h('b', { text: b.days === 0 ? `Turns ${b.turns} today!` : b.near ? `Turns ${b.turns} ${inDays(b.days)}` : `Born ${C.fmtDay(k.birthday).slice(5)}, ${k.birthday.slice(0, 4)}` }) : null, photoPart(c, k)), key(ui.btn('Edit', edit, 'soft', 'edit'), 'edit')));
      const missing = [!k.birthday && 'birthday', !k.school && 'school', !k.teacher && 'teacher', !k.doctor && 'doctor', !sizes.length && 'sizes'].filter(Boolean);
      put(about,
        none ? ui.row({ icon: 'check', tone: 'green', title: 'No allergies', sub: 'allergies and health' }) : k.allergies ? h('div', { class: 'kd-alert' }, ui.ic('<path d="M10.300 3.900 1.800 18a2 2 0 0 0 1.700 3h17a2 2 0 0 0 1.700-3L13.700 3.900a2 2 0 0 0-3.400 0zM12 9v4M12 17h.01"/>'), h('div', null, h('h2', { text: 'Allergies and health' }), h('p', { text: k.allergies })))
          : ui.row({ icon: 'info', title: 'No allergies written down', sub: 'Add them, or write “None” so both homes know', onclick: edit }),
        k.doctor ? ui.row({ icon: 'doctor', tone: 'orange', title: k.doctor, sub: 'doctor', right: num ? h('a', { class: 'cp-btn main kd-call', href: 'tel:' + num.replace(/[^\d+]/g, ''), 'aria-label': `Call ${k.doctor}` }, ui.ic('<path d="M22 16.900v3a2 2 0 0 1-2.200 2A19.800 19.800 0 0 1 2.100 4.200 2 2 0 0 1 4.100 2h3a2 2 0 0 1 2 1.700l.7 2.800a2 2 0 0 1-.5 2.100L8.100 9.900a16 16 0 0 0 6 6l1.300-1.300a2 2 0 0 1 2.100-.4l2.800.7a2 2 0 0 1 1.700 2z"/>'), 'Call') : null }) : null,
        k.school ? ui.row({ icon: 'school', tone: 'violet', title: k.school, sub: k.grade || 'school' }) : null,
        k.teacher ? ui.row({ icon: 'star', tone: 'yellow', title: k.teacher, sub: 'teacher' }) : null,
        missing.length ? ui.row({ icon: 'plus', title: `Add ${C.listWords(missing)}`, sub: 'Both homes see the same page', onclick: edit }) : null,
        sizes.length ? ui.section('Sizes', null, h('dl', { class: 'kd-sizes' }, sizes.map(([n, v]) => h('div', null, h('dt', { text: n }), h('dd', { text: v }))))) : null,
        k.notes ? ui.section('Good to know', null, h('p', { class: 'kd-words', text: k.notes })) : null);
    }, ['kids']);
    keep(c, st => {
      const k = kidOf(c, p); if (!k || !st.loaded.events) { put(soon); return; }
      const seen = new Set(), list = upcoming(c, 28, k.id).filter(e => !seen.has(e.id) && seen.add(e.id)).slice(0, 5);
      const add = CO.openEvent ? { text: 'Add', label: `Add something for ${k.name}`, onclick: () => CO.openEvent({ kid: k.id }) } : null;
      put(soon, ui.section('Coming up', add, list.length ? list.map(e => eventRow(c, e, { day: true })) : h('p', { class: 'kd-quiet', text: 'Nothing in the next four weeks.' })));
      const on = signedIn(c, k.id);
      put(phone, ui.section(`${own(k.name)} phone`, null, ui.row({ icon: 'phone', tone: on ? 'green' : 'plain', title: on ? 'Signed in' : 'No sign-in yet', sub: on ? 'New code, or turn it off' : `Make a code so ${k.name} can see the schedule and pack`, onclick: () => go('account') }),
        h('p', { class: 'cp-hint', text: 'A kid never sees messages, money, requests or gifts.' })));
    }, ['kids', 'events']);
  } });

/* ---------- add or change a kid ---------- */
function openKid(id) {
  const c = CO.ctx, st = store().state, k = id ? st.kids.find(x => x.id === id) : null, z = (k && k.sizes) || {};
  if (id && !k) { toast('That page isn’t there anymore.'); return null; }
  const things = k ? st.events.filter(e => e.kid === id) : [], gifts = k ? st.gifts.filter(g => g.kid === id) : [];
  const s = ui.formSheet({ title: k ? `Edit ${k.name}` : 'Add a kid', value: { ...k, shoe: z.shoe, top: z.top, bottom: z.bottom },
    fields: [{ name: 'name', label: 'Name', max: 40 }, { name: 'birthday', label: 'Birthday', type: 'date', half: true }, { name: 'grade', label: 'Grade', half: true, placeholder: '4th grade' },
      { name: 'allergies', label: 'Allergies and health', type: 'long', rows: 2, max: 500, placeholder: 'Peanuts. Inhaler for sports. Or “None”.' },
      { name: 'doctor', label: 'Doctor', placeholder: 'Name and phone number', hint: 'With a number here, you can call from their page.' },
      { name: 'school', label: 'School' }, { name: 'teacher', label: 'Teacher', placeholder: 'Name, room' },
      { name: 'shoe', label: 'Shoes', max: 20 }, { name: 'top', label: 'Tops', max: 20 }, { name: 'bottom', label: 'Bottoms', max: 20 },
      { name: 'notes', label: 'Good to know', type: 'long', rows: 4, max: 2000, placeholder: 'Bedtime, favorite foods, what helps on a hard day' }],
    onform: f => ['shoe', 'top', 'bottom'].forEach(n => f.el.querySelector('#cp-i-' + n).closest('.cp-field').classList.add('kd-third')),
    save: async ({ shoe, top, bottom, id: _, photo, ...v }) => {
      const at = await store().saveKid({ ...v, ...(k ? { id } : {}), sizes: { shoe, top, bottom } });
      if (k) toast('Saved'); else toast(`Added ${v.name}`, /^#kids?\b/.test(location.hash) ? { action: { text: 'Open their page', run: () => go('kid', { id: at }) } } : {}); },
    remove: k ? { text: `Delete ${k.name}`, ask: `Delete ${k.name}?`, yes: 'Delete for good', done: `Deleted ${k.name}`,
      more: `This removes ${c.core.listWords(['their page', things.length && plural(things.length, 'thing') + ' on the schedule', gifts.length && plural(gifts.length, 'gift idea')].filter(Boolean))} for both parents${signedIn(c, id) ? ', and signs their phone out' : ''}. You can’t undo this.`,
      run: async () => { for (const e of things) if (store().state.events.some(x => x.id === e.id)) await store().removeEvent(e.id); for (const g of gifts) if (store().state.gifts.some(x => x.id === g.id)) await store().removeGift(g.id);
        await store().removeKid(id); if (k.photo) c.platform.photoRemove(k.photo).catch(() => {}); } } : null });
  s.done.then(r => { if (r === 'removed' && /^#kid\b/.test(location.hash)) go('kids'); });
  return s;
}
CO.openKid = openKid;

/* ---------- gift ideas ---------- */
function openGift(c, g, kid) {
  ui.formSheet({ title: g ? 'Gift idea' : 'Add a gift idea', value: g ? { ...g } : { kid },
    fields: [...(ui.kids(c).length > 1 ? [{ name: 'kid', label: 'For', type: 'kid' }] : []), { name: 'title', label: 'What is it?', placeholder: 'Roller skates' }, { name: 'note', label: 'Note', type: 'long', rows: 2, max: 500, placeholder: 'Size, color, or where you saw it' },
      { name: 'claimedBy', label: 'Who’s getting it?', type: 'side', none: 'Nobody yet' }],
    save: async v => { await store().saveGift({ ...v, kid: v.kid || kid || (ui.kids(c)[0] || {}).id }); toast(g ? 'Saved' : 'Added'); },
    remove: g ? { text: 'Delete', run: () => store().removeGift(g.id), undo: () => { const { id, ...x } = g; return store().saveGift(x); } } : null });
}
screen('gifts', { title: 'Gift ideas', tab: false, who: 'parent',
  sub: c => { const kids = ui.kids(c); return kids.length ? `${c.core.listWords(kids.length > 2 ? ['The kids'] : kids.map(k => k.name))} can’t see this page` : ''; },
  add: { label: 'Add a gift idea', show: c => ui.kids(c).length > 0, run: c => openGift(c, null, ui.kids(c).length === 1 ? ui.kids(c)[0].id : undefined) },
  render(root, c) {
    c.live(st => {
      if (!st.loaded.kids || !st.loaded.gifts) return;
      const kids = ui.kids(c), me = c.me.side, other = cap(theSide(c, c.otherSide));
      if (!kids.length) { put(root, ui.empty('Add your kids first, then their gift ideas.', ui.btn('Add a kid', () => openKid(), 'main', 'plus'))); return; }
      put(root, kids.map(k => {
        const b = birthday(c, k), list = st.gifts.filter(g => g.kid === k.id);
        return ui.section(k.name, { text: 'Add', label: `Add an idea for ${k.name}`, onclick: () => openGift(c, null, k.id) },
          b && b.near ? h('p', { class: 'kd-count', text: b.days ? `Turns ${b.turns} ${inDays(b.days)}, ${c.core.fmtDay(b.date)}` : `Turns ${b.turns} today` }) : null,
          list.length ? list.map(g => {
            const mine = g.claimedBy === me, said = mine ? 'you’re getting this' : g.claimedBy ? `${other} is getting this` : '';
            const tap = on => save(() => store().claimGift(g.id, on), on ? 'Got it, this one is yours' : 'It’s open again');
            return ui.row({ icon: 'gift', tone: 'pink', title: g.title, sub: [said, g.note].filter(Boolean).join('. '), label: `${g.title}${said ? ', ' + said : ''}. Edit`, onclick: () => openGift(c, g),
              right: g.claimedBy && !mine ? h('span', { class: 'kd-dot' }, ui.dot(g.claimedBy, 34))
                : key(h('button', { type: 'button', class: 'cp-btn kd-claim' + (mine ? ' on' : ''), 'aria-pressed': String(mine), 'aria-label': `I’m getting ${g.title}`, onclick: () => tap(!mine) }, mine ? ui.ic('check') : null, mine ? 'Mine' : 'I’ll get it'), 'claim ' + g.id) });
          }) : h('p', { class: 'kd-quiet', text: 'No ideas yet.' }));
      }));
    }, ['kids', 'gifts']);
  } });

/* ---------- the first tab on a kid's own phone ---------- */
screen('me', { title: 'Me', who: 'kid', hero: 'tall', icon: ICON,
  heading: c => { const st = c.store.state, side = sideNow(c); return !known(st) ? (st.ready ? 'Hi!' : ' ') : side ? `You’re at ${own(theSide(c, side))}` : `Hi, ${c.me.name}`; },
  sub: c => { const ho = next(c), C = c.core; if (!ho) return known(c.store.state) && !hasPlan(c.store.state) ? 'Your nights aren’t set up yet' : ''; return C.daysBetween(C.today(), ho.date) < 2 ? `${pickup(c, ho, true)} ${whenText(c, ho)}` : C.untilText(ho); },
  add: { label: 'Add a sport or something else', show: () => !!CO.openEvent, run: c => CO.openEvent({ kid: c.me.kidId }) },
  render(root, c) {
    const C = c.core, plan = h('div'), nights = h('div'), near = () => { const ho = next(c); return ho && C.daysBetween(C.today(), ho.date) <= 6 ? ho : null; };
    const pack = packing(c, () => (near() || {}).date, () => `Pack for ${own(theSide(c, near().to))}`); let shape = '';
    keep(c, st => {
      if (!known(st)) return;
      const today = C.today(), t = C.nowTime(), ho = near(), all = upcoming(c, 2, c.me.kidId), left = ho ? C.daysBetween(today, ho.date) : 9;
      const day = d => all.filter(e => e.date === d).map(e => eventRow(c, e, { bring: true }));
      const car = d => ho && ho.date === d ? ui.row({ icon: 'car', tone: 'orange', title: `${pickup(c, ho, true)}${ho.time ? ' at ' + C.sayTime(ho.time) : ''}`, sub: place(ho.place) || `Then you’re at ${own(theSide(c, ho.to))}`, onclick: () => go('handoff', { date: d }) }) : null;
      const me = ui.kids(c).find(k => k.id === c.me.kidId), b = me && birthday(c, me), now = [car(today), day(today)].flat().filter(Boolean), then = [car(C.addDays(today, 1)), day(C.addDays(today, 1))].flat().filter(Boolean);
      const quiet = st.loaded.events ? text => h('p', { class: 'kd-quiet', text }) : () => null, had = C.expandEvents(st.events, today, today).some(e => e.kid === c.me.kidId && over(c, e, t));
      put(plan, b && b.days <= 14 ? ui.row({ icon: 'star', tone: 'yellow', title: b.days ? `Your birthday is ${inDays(b.days)}` : 'Happy birthday!', sub: b.days ? `You’re turning ${b.turns}` : `You’re ${b.turns} today` }) : null,
        ui.section('Today', null, now.length ? now : quiet(had || t >= '17:00' ? 'All done for today.' : 'Nothing planned. The day is yours.')),
        ui.section('Tomorrow', null, then.length ? then : quiet('Nothing planned yet.')));
      if (ho) pack.draw();
      put(nights, sideNow(c) ? ui.section('Where you sleep', { text: 'Schedule', onclick: () => go('schedule') }, ui.week(c, today, 7), h('div', { class: 'kd-key' }, ui.key(c))) : null);
      // packing moves to the top when it's time to do it
      const want = ho ? (left < 2 ? 'pack first' : 'pack later') : 'none';
      if (want !== shape) { shape = want; root.replaceChildren(...(want === 'none' ? [plan, nights] : want === 'pack first' ? [pack.el, plan, nights] : [plan, nights, pack.el])); }
    }, [...WHERE, 'kids', 'events', 'handoffs']);
  } });
})();
