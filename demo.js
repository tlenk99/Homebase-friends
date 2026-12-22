/* Homebase demo (?demo): a pretend database with a made-up home, so anyone can try the app
   without an account. It stands in for vendor/supabase.js. Nothing leaves this browser tab and
   nothing is saved: reloading starts the demo fresh. */
(() => {
'use strict';
const ME = 'demo-alex', PARTNER = 'demo-jordan', HH = 'demo-home';
/* ?demo=coparent shows a co-parenting home instead (its made-up data is in coparent-demo.js); &as=jordan or &as=leo looks at it as them. */
const Q = new URLSearchParams(location.search), CO = Q.get('demo') === 'coparent';
const VIEW = CO && { jordan: PARTNER, leo: 'demo-leo' }[Q.get('as')] || ME;
if (CO) document.write('<script src="coparent-demo.js"><\/script>');
const T = new Date();
const pad = n => String(n).padStart(2, '0');
const day = k => { const x = new Date(T); x.setDate(x.getDate() + k); return x.getFullYear() + '-' + pad(x.getMonth() + 1) + '-' + pad(x.getDate()); };
const ago = h => new Date(Date.now() - h * 36e5).toISOString();
/** Today at a clock time, or half an hour ago if that hasn't happened yet. */
const todayAt = (hh, mm) => { const x = new Date(); x.setHours(hh, mm, 0, 0); return new Date(Math.min(+x, Date.now() - 18e5)).toISOString(); };
const thisWeek = day(-((T.getDay() + 6) % 7));
const nextFri = day((5 - T.getDay() + 7) % 7 || 7);

/* ---------- photos for the memories, painted here so the demo needs no image files ---------- */
function photo(c1, c2, emoji) {
  try {
    const cv = document.createElement('canvas'); cv.width = 480; cv.height = 360;
    const g = cv.getContext('2d'), gr = g.createLinearGradient(0, 0, 480, 360);
    gr.addColorStop(0, c1); gr.addColorStop(1, c2); g.fillStyle = gr; g.fillRect(0, 0, 480, 360);
    g.globalAlpha = .18; g.fillStyle = '#fff';
    for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(60 + i * 80, 300 - (i % 3) * 40, 50 + (i % 2) * 30, 0, 7); g.fill(); }
    g.globalAlpha = 1; g.font = '120px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(emoji, 240, 170);
    return cv.toDataURL('image/jpeg', .8);
  } catch (e) { return null; }
}

/* ---------- the made-up home ---------- */
const docs = new Map();
let tick = 0;
const stamp = () => new Date(Date.UTC(2026, 0, 1) + (++tick) * 1000).toISOString();
const put = (path, data) => docs.set(path, { coll: path.slice(0, path.lastIndexOf('/')), data, ts: stamp() });

// to-dos and chores
put('tasks/d1', { title: 'Take out the trash', list: 'todo', due: day(0), anchor: day(0), repeat: 'weekly', who: ME, done: false, createdBy: PARTNER, createdAt: ago(200) });
put('tasks/d2', { title: 'Clean the bathroom', list: 'todo', due: day(-1), anchor: day(-1), repeat: 'weekly', who: 'both', done: false, lastDoneAt: ago(24 * 8), lastDoneBy: PARTNER, createdBy: ME, createdAt: ago(300) });
put('tasks/d3', { title: 'Make the bed', list: 'todo', due: day(0), anchor: day(0), repeat: 'daily', who: 'both', done: false, createdBy: ME, createdAt: ago(300) });
put('tasks/d4', { title: 'Schedule an oil change', list: 'todo', due: day(3), anchor: day(3), repeat: 'none', who: ME, done: false, createdBy: PARTNER, createdAt: ago(20) });
put('tasks/d5', { title: 'Return library books', list: 'todo', due: day(1), anchor: day(1), repeat: 'none', who: PARTNER, done: false, createdBy: PARTNER, createdAt: ago(30) });
put('tasks/d6', { title: 'Water the plants', list: 'todo', due: day(2), anchor: day(2), repeat: 'weekly', who: PARTNER, done: false, lastDoneAt: ago(24 * 5), lastDoneBy: PARTNER, createdBy: PARTNER, createdAt: ago(400) });
put('tasks/d7', { title: 'Book flights for the holidays', list: 'todo', due: '', repeat: 'none', who: 'both', done: false, createdBy: ME, createdAt: ago(50) });
// a routine: a short checklist that repeats every evening (Dec 18)
put('routines/r1', { name: 'Evening reset', time: '21:30', who: 'both', steps: [{ id: 's1', title: 'Dishes in the dishwasher' }, { id: 's2', title: "Trash out if it's full" }, { id: 's3', title: 'Last walk for Biscuit' }, { id: 's4', title: 'Couch pillows, blanket folded' }, { id: 's5', title: 'Lock the door' }],
  lightRoutine: 'rt_1', lightName: 'Nightlights', createdBy: ME, createdAt: ago(100) });
put('routineruns/r1_' + day(0), { routine: 'r1', date: day(0), done: { s1: { by: PARTNER, at: ago(0.4) }, s2: { by: ME, at: ago(0.3) } }, startedAt: ago(0.4) });
put('trades/t1', { task: 'd6', title: 'Water the plants', due: day(2), from: PARTNER, to: ME, note: "I'm working late", at: ago(0.3), state: 'asked' });   // who's home and chore trade (Dec 11)
put('presence/p1', { by: PARTNER, state: 'heading', eta: 25, at: ago(0.15) });
// groceries
const groc = [['Milk', 'dairy'], ['Eggs', 'dairy'], ['Coffee', ''], ['Bananas', 'produce'], ['Spinach', 'produce'], ['Dog treats', ''], ['Pasta', ''], ['Tortillas', '']];
groc.forEach(([title], i) => put('tasks/g' + i, { title, list: 'grocery', who: 'both', done: i === 7, doneAt: i === 7 ? ago(2) : null, repeat: 'none', due: '', createdBy: i % 2 ? PARTNER : ME, createdAt: ago(10 + i) }));
put('grocerystats/all', { items: Object.fromEntries([['coffee', 'Coffee', 9], ['milk', 'Milk', 8], ['eggs', 'Eggs', 7], ['bananas', 'Bananas', 6], ['bread', 'Bread', 5], ['dog food', 'Dog food', 4], ['avocados', 'Avocados', 4], ['yogurt', 'Yogurt', 3]]
  .map(([k, name, n]) => [k, { name, n, last: ago(24 * n), gap: ({ bread: 5, 'dog food': 4, yogurt: 3 })[k] || 14 }])) });
// dinners this week, Monday to Sunday (Dec 18): who cooks and what to buy
{ const mon = k => day(-((T.getDay() + 6) % 7) + k);
  [[0, 'Tacos', ME, ['Tortillas', 'Ground beef', 'Salsa', 'Avocados', 'Limes'], []], [1, 'Leftovers', '', [], []],
   [2, 'Salmon and rice', PARTNER, ['Salmon', 'Rice', 'Broccoli', 'Lemons'], ['rice']], [3, 'Pasta night', ME, ['Pasta', 'Pasta sauce', 'Parmesan', 'Garlic bread'], []],
   [4, 'Homemade pizza', PARTNER, ['Pizza dough', 'Mozzarella', 'Tomatoes', 'Basil'], []], [5, 'Soup and bread', ME, ['Carrots', 'Celery', 'Chicken broth', 'Bread'], []]]
    .forEach(([k, name, cook, items, have]) => put('meals/' + mon(k), { date: mon(k), name, cook, items, have, createdBy: ME, createdAt: ago(60) })); }
// dinners from the weeks before, so Pick together has something to offer
[['Homemade pizza', PARTNER, 4], ['Tacos', ME, 7], ['Chicken curry', ME, 4], ['Burgers', PARTNER, 3], ['Pasta night', ME, 6], ['Stir fry', PARTNER, 5], ['Big salad', ME, 2], ['Sheet pan chicken', PARTNER, 3]]
  .forEach(([name, cook, n], i) => { for (let k = 0; k < n; k++) { const d = day(-(9 + i + k * 9)); put('meals/' + d, { date: d, name, cook, items: ['Onions', 'Garlic', 'Olive oil'].slice(0, 2 + i % 2), have: [], createdBy: ME, createdAt: ago(300) }); } });
// bills
const monthsAgo = (d, k) => { const [y, m, x] = d.split('-').map(Number), t = y * 12 + m - 1 - k; return Math.floor(t / 12) + '-' + pad(t % 12 + 1) + '-' + pad(Math.min(x, 28)); };
put('bills/b1', { name: 'Rent', amount: 1450, due: day(9), anchor: day(9), repeat: 'monthly', autopay: false, who: 'both', history: [{ due: day(-21), paidOn: day(-22), by: ME, amount: 1450 }] });
put('bills/b2', { name: 'Electric', amount: 112.4, due: day(5), anchor: day(5), repeat: 'monthly', autopay: false, who: PARTNER, history: [98.1, 86.4, 104.2, 137.5, 149.3, 142.6, 118.9, 92.3, 79.5, 83.8, 88.6].map((amount, k) => ({ due: monthsAgo(day(5), k + 1), paidOn: monthsAgo(day(5), k + 1), by: PARTNER, amount })) });
put('bills/b3', { name: 'Car payment', amount: 285, due: day(-1), anchor: day(-1), repeat: 'monthly', autopay: false, who: PARTNER, history: [] });
put('bills/b4', { name: 'Internet', amount: 70, due: day(12), anchor: day(12), repeat: 'monthly', autopay: true, who: ME, history: [{ due: day(-18), paidOn: day(-18), by: 'autopay', amount: 70 }] });
put('bills/b5', { name: 'Netflix', amount: 19.99, due: day(8), anchor: day(8), repeat: 'monthly', autopay: true, who: ME, sub: true, history: [] });
put('bills/b7', { name: 'Spotify', amount: 12.99, due: day(12), anchor: day(12), repeat: 'monthly', autopay: true, who: 'both', sub: true, history: [] });
put('bills/b8', { name: 'Gym', amount: 30, due: day(2), anchor: day(2), repeat: 'monthly', autopay: false, who: PARTNER, sub: true, history: [] });
put('bills/b9', { name: 'StreamMax', amount: 9.99, due: day(5), anchor: day(5), repeat: 'monthly', autopay: true, who: ME, sub: true, trialEnd: day(4), history: [] });
put('bills/b6', { name: 'Car insurance', amount: 640, due: day(40), anchor: day(40), repeat: 'quarterly', autopay: false, who: 'both', history: [] });
// calendar
put('events/e1', { title: 'Dentist', kind: 'event', date: day(2), time: '10:30', end: '11:30', repeat: 'none', who: ME });
put('events/e2', { title: 'Dinner at Lucia\'s', kind: 'date', date: nextFri, time: '19:00', repeat: 'none', who: 'both' });
put('events/e3', { title: 'Jordan\'s birthday', kind: 'birthday', date: '1996-' + day(16).slice(5), repeat: 'yearly', who: PARTNER });
put('events/e4', { title: 'Our anniversary', kind: 'anniversary', date: '2021-' + day(48).slice(5), repeat: 'yearly', who: 'both' });
put('events/e5', { title: 'Game night at Sam\'s', kind: 'event', date: day(4), time: '18:00', repeat: 'none', who: 'both' });
put('events/e6', { title: 'Biscuit to the vet', kind: 'event', date: day(6), time: '09:00', repeat: 'none', who: PARTNER });
put('events/w1', { kind: 'work', title: 'Office', who: ME, repeat: 'weekly', days: [1, 2, 3, 4, 5], date: day(-30), time: '09:00', end: '17:00', skip: [] });
put('events/w2', { kind: 'work', title: 'Hospital', who: PARTNER, repeat: 'weekly', days: [2, 3, 4, 6], date: day(-30), time: '13:00', end: '21:30', skip: [] });
// notes between the two of them
put('notes/n1', { text: 'Can you grab dog food on the way home? We\'re almost out 🐶', by: PARTNER, at: ago(3), likes: {} });
put('notes/n2', { text: 'Thank you for making dinner last night. It was so good!', by: ME, at: ago(26), likes: { [PARTNER]: ago(25) } });
put('notes/n3', { text: 'Plumber is coming Thursday between 1 and 3.', by: PARTNER, at: ago(50), likes: { [ME]: ago(49) } });
// the dog's day: Jordan walked and fed Biscuit this morning
put('mallie/' + day(0), { date: day(0), am: { walk: { by: PARTNER, at: todayAt(7, 5), pee: true, poop: true }, fed: { by: ME, at: todayAt(7, 20) } } });
const dayAt = (k, H, M) => { const x = new Date(T); x.setDate(x.getDate() - k); x.setHours(H, M, 0, 0); return x.toISOString(); };
for (let k = 1; k < 7; k++) put('mallie/' + day(-k), { date: day(-k),
  am: { walk: { by: k % 2 ? ME : PARTNER, at: dayAt(k, 7, (k * 17) % 60), pee: true, poop: k % 3 !== 0 }, fed: { by: ME, at: dayAt(k, 9, (k * 7) % 40) } },
  pm: { walk: { by: k % 2 ? PARTNER : ME, at: dayAt(k, 20 + k % 2, (k * 23) % 60), pee: true, poop: k !== 4 }, fed: { by: PARTNER, at: dayAt(k, 18, (k * 11) % 50) } } });
put('petcare/w1', { kind: 'weight', pet: 'mallie', lb: 61, date: day(-95), by: ME, at: ago(2280) }); put('petcare/w2', { kind: 'weight', pet: 'mallie', lb: 62, date: day(-6), by: PARTNER, at: ago(144) });
put('tasks/pm1', { title: 'Flea and tick pill', list: 'todo', pet: 'mallie', due: day(11), anchor: day(11), repeat: 'monthly', who: 'both', done: false, lastDoneAt: dayAt(19, 8, 0), lastDoneBy: ME, createdBy: ME, createdAt: ago(900) });
// chores by room: when each was last done and when it's next due
[['Wash the towels', 'weekly', 5, 2, PARTNER], ['Scrub the shower', 'biweekly', 4, 10, ME], ['Replace toothbrushes', 'quarterly', 11, 80, 'both'], ['Wipe the counters', 'daily', 0, 1, 'both'], ['Clean the fridge', 'monthly', 6, 24, PARTNER], ['Vacuum the living room', 'weekly', 4, 3, ME], ['Change the sheets', 'biweekly', 2, 12, 'both'], ['Change the AC filter', 'quarterly', 30, 61, ME]]
  .forEach(([title, repeat, k, n, who], i) => put('tasks/c' + i, { title, list: 'todo', due: day(n), anchor: day(n), repeat, who, turns: i < 2, done: false, lastDoneAt: dayAt(k, 9, 0), lastDoneBy: i % 2 ? ME : PARTNER, createdBy: ME, createdAt: ago(900) }));
// date ideas, check-ins, private list, teamwork this week
put('ideas/i1', { title: 'Picnic in the park', cost: '$', notes: 'Bring the big blanket', done: false, createdBy: PARTNER, createdAt: ago(80) });
put('ideas/i2', { title: 'Try the new taco place', cost: '$$', notes: '', done: false, createdBy: ME, createdAt: ago(40) });
put('ideas/i3', { title: 'Pottery class', cost: '$$$', notes: 'Saturdays at 2', done: false, createdBy: PARTNER, createdAt: ago(10) });
put(`checkins/${thisWeek}_${PARTNER}`, { week: thisWeek, by: PARTNER, plate: 'Three long shifts in a row', need: 'Could you handle dinner Wednesday?', thanks: 'Thanks for walking Biscuit every morning', at: ago(20) });
put(`data/users/${ME}/p1`, { kind: 'gift', text: 'Jordan wants the green running jacket (size M)', at: ago(100) });
put(`data/users/${ME}/p2`, { kind: 'mentioned', text: 'Mentioned wanting to see the lights downtown', at: ago(60) });
// habits and mood (private to Alex)
{ let r = 7; const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  const hab = (id, name, goal, p) => { const done = []; for (let k = 180; k >= 0; k--) if (k > 0 ? rnd() < p : id !== 'h3') done.push(day(-k)); put(`data/users/${ME}/me/habits/${id}`, { name, goal, done, sort: Number(id.slice(1)), created: ago(60 * 24 * 190) }); };
  hab('h1', 'Gym', 4, 0.55); hab('h2', 'Read 20 minutes', 7, 0.8); hab('h3', 'Stretch', 7, 0.6);
  for (let k = 1; k < 8; k++) put(`data/users/${ME}/me/mood/${day(-k)}`, { m: 2 + (k % 4), date: day(-k), at: ago(60 * 24 * k) }); }
[['task', 'Vacuumed the living room', ME, 30], ['task', 'Did the laundry', PARTNER, 28], ['task', 'Took out recycling', ME, 20], ['pet', 'Walked Biscuit', PARTNER, 3], ['task', 'Cleaned the kitchen', PARTNER, 12], ['task', 'Mowed the lawn', ME, 8]]
  .forEach(([kind, title, by, h], i) => put('activity/a' + i, { by, kind, title, at: ago(h), week: thisWeek }));
put('members/' + ME, { joinedAt: ago(2000) }); put('members/' + PARTNER, { joinedAt: ago(2000) });
put('uiprefs/' + ME, { today: { order: [], hidden: [] } });
if (!CO) setTimeout(() => {   // photos need the page's canvas, so paint them once it exists
  [['Beach day', day(-12), '#4FB3D9', '#F6D38B', '🏖️', 'Summer trip'], ['Biscuit\'s first snow', day(-40), '#AFC6E9', '#F4F7FB', '🐕', ''],
   ['Our first apartment', day(-365), '#E8A87C', '#C38D9E', '🏡', ''], ['Concert night', day(-70), '#41295A', '#2F0743', '🎶', ''],
   ['Sunset hike', day(-5), '#FF7E5F', '#FEB47B', '⛰️', 'Summer trip']].forEach(([caption, date, a, b, e, album], i) => {
    const p = photo(a, b, e); if (p) put('memories/m' + i, { caption, date, photo: p, album, by: i % 2 ? PARTNER : ME, at: ago(24 * (i + 1)) });
  });
}, 0);

/* ---------- lights ---------- */
const L = {
  providers: ['govee', 'hue'],
  layout: null,
  lights: [
    { id: 'govee:1', provider: 'govee', name: 'Floor lamp', room: 'Living room', caps: { color: true, brightness: [1, 100], white: [2000, 9000] }, is_on: true, brightness: 70, color: '2700K', reachable: true, sort: 0 },
    { id: 'govee:2', provider: 'govee', name: 'TV light strip', room: 'Living room', caps: { color: true, brightness: [1, 100], white: [2000, 9000] }, is_on: true, brightness: 40, color: '#8a2be2', reachable: true, sort: 1 },
    { id: 'govee:3', provider: 'govee', name: 'Bedside lamp', room: 'Bedroom', caps: { color: true, brightness: [1, 100], white: [2000, 9000] }, is_on: false, brightness: 30, color: '2700K', reachable: true, sort: 2 },
    { id: 'govee:4', provider: 'govee', name: 'Porch light', room: 'Outside', caps: { color: false, brightness: [1, 100] }, is_on: false, brightness: 100, color: null, reachable: true, sort: 3 },
    { id: 'hue:5', provider: 'hue', name: 'Island pendant', room: 'Kitchen', caps: { color: true, brightness: [1, 100], white: [2000, 9000] }, is_on: true, brightness: 80, color: '2700K', reachable: true, sort: 4 },
    { id: 'hue:6', provider: 'hue', name: 'Desk lamp', room: 'Office', caps: { color: true, brightness: [1, 100], white: [2000, 9000] }, is_on: false, brightness: 90, color: '#ffffff', reachable: true, sort: 5 }],
  buttons: [],
  routines: [
    { id: 'rt_1', name: 'Nightlights', icon: 'moon', action: 'lights', lights: { 'govee:3': { on: true, brightness: 15, color: '2700K' }, 'govee:2': { on: true, brightness: 10, color: '#ff7a00' } }, auto_off: 40, off_at: null, sort: 0 },
    { id: 'rt_2', name: 'Lights on', icon: 'bulb', action: 'lights', lights: { 'govee:1': { on: true, brightness: 100, color: '2700K' }, 'govee:2': { on: true, brightness: 60, color: '2700K' }, 'govee:3': { on: true, brightness: 80, color: '2700K' }, 'hue:5': { on: true, brightness: 100, color: '2700K' } }, auto_off: 0, off_at: null, sort: 1 },
    { id: 'rt_3', name: 'Lights off', icon: 'power', action: 'lights', lights: { 'govee:1': { on: false }, 'govee:2': { on: false }, 'govee:3': { on: false }, 'govee:4': { on: false }, 'hue:5': { on: false }, 'hue:6': { on: false } }, auto_off: 0, off_at: null, sort: 2 },
    { id: 'rt_4', name: 'Movie time', icon: 'film', action: 'alexa', lights: {}, auto_off: 0, off_at: null, sort: 3 }],
};
const snap = () => { const o = JSON.parse(JSON.stringify(L)); o.hidden = o.lights.filter(l => l.hidden).map(l => ({ id: l.id, name: l.name })); o.lights = o.lights.filter(l => !l.hidden); return { ...o, now: new Date().toISOString() }; };
function demoRun(r) {
  for (const [id, p] of Object.entries(r.lights || {})) { const l = L.lights.find(x => x.id === id); if (!l) continue; l.is_on = p.on !== false; if (p.brightness) l.brightness = p.brightness; if (p.color) l.color = p.color; }
  r.off_at = r.auto_off ? new Date(Date.now() + r.auto_off * 60000).toISOString() : null;
}
function lights(body) {
  const a = body.action, ok = d => ({ data: d, error: null });
  if (a === 'list' || a === 'refresh') return ok(snap());
  if (a === 'set') { const l = L.lights.find(x => x.id === body.id); if (l) { if ('on' in body) l.is_on = !!body.on; if (body.brightness) { l.brightness = body.brightness; l.is_on = true; } if (body.color) { l.color = body.color; l.is_on = true; } } return ok(snap()); }
  if (a === 'room') { L.lights.filter(l => body.room == null || l.room === body.room).forEach(l => { l.is_on = !!body.on; }); return ok({ ...snap(), errors: [] }); }
  if (a === 'hide') { const x = L.lights.find(y => y.id === body.id); if (x) x.hidden = !!body.hidden; return ok(snap()); }
  if (a === 'edit') { const x = [...L.lights, ...L.buttons].find(y => y.id === body.id); if (x) { x.name = String(body.name || x.name).slice(0, 40); x.room = String(body.room || '').slice(0, 40); } return ok(snap()); }
  if (a === 'button_run') return ok({ ok: true });
  if (a === 'routine_run') { const r = L.routines.find(x => x.id === body.id); if (r && r.action === 'lights') demoRun(r); return ok({ ...snap(), errors: [] }); }
  if (a === 'routine_off') { const r = L.routines.find(x => x.id === body.id); if (r) { Object.entries(r.lights || {}).forEach(([id, p]) => { const l = L.lights.find(x => x.id === id); if (l && p.on !== false) l.is_on = false; }); r.off_at = null; } return ok({ ...snap(), errors: [] }); }
  if (a === 'routine_del') { L.routines = L.routines.filter(x => x.id !== body.id); return ok(snap()); }
  if (a === 'routine_save') {
    const name = String(body.name || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    if (!name) return ok({ error: 'Give the routine a name, like Nightlights.' });
    const old = L.routines.find(x => x.id === body.id);
    if (!old && L.routines.length >= 24) return ok({ error: "That's the most routines a home can have (24). Delete one first." });
    const only = (body.only || []).filter(id => L.lights.some(l => l.id === id));
    if (body.does !== 'alexa' && !only.length) return ok({ error: 'Pick at least one light.' });
    if (body.does === 'alexa' && !old && !String(body.url || '').trim()) return ok({ error: 'Paste the trigger link for the Alexa routine.' });
    const cap = id => { const l = L.lights.find(x => x.id === id); return l.is_on ? { on: true, brightness: l.brightness, ...(l.caps.color && l.color ? { color: l.color } : {}) } : { on: false }; };
    const lights = body.does === 'alexa' ? {} : Object.fromEntries(only.map(id => [id, !body.recapture && old && old.lights[id] ? old.lights[id] : cap(id)]));
    const row = { name, icon: body.icon || 'sparkle', action: body.does === 'alexa' ? 'alexa' : 'lights', lights, auto_off: body.does === 'alexa' ? 0 : Number(body.autoOff) || 0, off_at: null };
    if (old) Object.assign(old, row); else L.routines.push({ id: 'rt_' + Date.now(), sort: L.routines.length, ...row });
    return ok(snap());
  }
  if (a === 'layout') { L.layout = body.layout || null; return ok({ ok: true }); }
  // the demo's floor plan reader always "reads" the sample plan (demo-plan.jpg)
  if (a === 'plan_read') return new Promise(r => setTimeout(() => r(ok({ width: 10.4, depth: 10.2, crop: { l: 70 / 1076, t: 70 / 1098, r: 1006 / 1076, b: 988 / 1098 }, rooms: [
    { name: 'Bedroom', x: 0, z: 0, w: 3.8, d: 3.6, outside: false }, { name: 'Bath', x: 0, z: 3.6, w: 2.4, d: 2.2, outside: false },
    { name: 'Hall', x: 2.4, z: 3.6, w: 1.4, d: 2.2, outside: false }, { name: 'Office', x: 0, z: 5.8, w: 3.8, d: 2.6, outside: false },
    { name: 'Living room', x: 3.8, z: 0, w: 4, d: 4.6, outside: false }, { name: 'Kitchen', x: 7.8, z: 0, w: 2.6, d: 4.6, outside: false },
    { name: 'Dining', x: 3.8, z: 4.6, w: 3.6, d: 3.8, outside: false }, { name: 'Laundry', x: 7.4, z: 4.6, w: 3, d: 1.8, outside: false },
    { name: 'Entry', x: 7.4, z: 6.4, w: 3, d: 2, outside: false }, { name: 'Outside', x: 3.8, z: 8.4, w: 3.6, d: 1.8, outside: true }] })), 1800));
  if (a === 'plan_save') { L.planImage = body.image || null; return ok({ ok: true }); }
  if (a === 'plan_get') return ok({ image: L.planImage || null });
  if (a === 'button_del') { L.buttons = L.buttons.filter(x => x.id !== body.id); return ok(snap()); }
  return ok({ error: 'This is the demo, so it can\'t connect real lights. Start your own Homebase to connect yours.' });
}

/* ---------- the pretend database client ---------- */
const HOME = { id: HH, name: 'The Demo House', features: [], has_pet: true, pet_name: 'Biscuit', pet_kind: 'dog', pets: [{ id: 'pluna', name: 'Luna', kind: 'cat' }], lights_mode: 'simple', solo: false,
  place: 'Austin, Texas', lat: 30.27, lon: -97.74, tz: Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Chicago' };
const MEMBERS = [{ user_id: ME, household: HH, name: 'Alex', color: '#0E7469' }, { user_id: PARTNER, household: HH, name: 'Jordan', color: '#C93D62' }];
const merge = (a, b) => { if (!a || typeof a !== 'object' || !b || typeof b !== 'object') return b; const r = { ...a };
  for (const [k, v] of Object.entries(b)) r[k] = v && typeof v === 'object' && !Array.isArray(v) && r[k] && typeof r[k] === 'object' ? merge(r[k], v) : v; return r; };
const session = { user: VIEW === ME ? { id: ME, email: 'alex@demo.homebase', user_metadata: { name: 'Alex' } } : { id: VIEW, email: VIEW.slice(5) + '@demo.homebase', user_metadata: {} }, access_token: 'demo' };
/* ---------- the co-parenting home: its data, and the same rules the database keeps (supabase/coparent.sql) ---------- */
const KID_READS = ['cp_settings', 'cp_kids', 'cp_nights', 'cp_holidays', 'cp_events', 'cp_handoff'];
const viewer = () => MEMBERS.find(m => m.user_id === VIEW) || {};
const bothIn = () => MEMBERS.filter(m => m.role !== 'kid').length > 1;
const mayRead = p => !CO || p === `alertprefs/${VIEW}` || (p.startsWith('data/users/') ? p.startsWith(`data/users/${VIEW}/`) : viewer().role !== 'kid' || KID_READS.includes(p.split('/')[0]));
function startCo() {
  const d = window.HB_COPARENT_DEMO();
  docs.clear(); Object.assign(HOME, { has_pet: false, pets: [], place: '', lat: null, lon: null }, d.home);
  MEMBERS.splice(0, MEMBERS.length, ...d.members.map(m => ({ ...m, household: HOME.id })));
  if (!MEMBERS.some(m => m.role === 'kid')) MEMBERS.push({ user_id: 'demo-leo', household: HOME.id, name: 'Leo', color: '#3F5BD0', role: 'kid', side: null, kid_id: 'leo' });
  d.docs.forEach(([p, x]) => put(p, x));
}
/** What would be saved for this write, or a refusal. data is null for a delete. */
function coWrite(path, data) {
  const no = (message, code = '42501') => { throw { code, message }; };
  const [top, id] = path.split('/'), old = (docs.get(path) || {}).data, kid = viewer().role === 'kid', by = VIEW, at = new Date().toISOString();
  if (top === 'data') { if (!path.startsWith(`data/users/${VIEW}/`)) no('That belongs to someone else.'); return data; }
  if (top === 'alertprefs') { if (id !== VIEW) no('That belongs to someone else.'); return data; }
  if (top === 'cp_holidays' && bothIn()) no('Ask the other parent first: they need to say yes.');
  if (top === 'cp_reads' ? id !== VIEW || kid : kid && !['cp_events', 'cp_handoff'].includes(top)) no('Only a parent can change this.');
  if (top === 'cp_events') {
    const mine = x => !x || x.kid === viewer().kid_id;
    if (kid && old && !(mine(old) && mine(data))) no('You can only change your own events.');
    return data && { ...data, by: old ? old.by : by, at: old ? old.at : at };
  }
  if (top === 'cp_messages' || top === 'cp_settles') { if (old || !data) no(top === 'cp_messages' ? 'Messages can\'t be changed or deleted.' : 'Payments can\'t be changed or deleted.'); return { ...data, by, at }; }
  if (top === 'cp_nights') { if (bothIn()) no('Ask the other parent first: they need to say yes.'); return data && { ...data, by }; }
  if (top === 'cp_settings' && (!data || JSON.stringify(data.pattern) !== JSON.stringify((old || {}).pattern) && bothIn())) no('Ask the other parent first: they need to say yes.');
  if (top === 'cp_swaps') {
    if (!data) no('A request can be cancelled, not deleted.');
    if (!old) return { ...data, by, at, status: 'asked' };
    if (old.by !== VIEW || data.status !== 'cancelled') no('Only the other parent can answer, and only the one who asked can cancel.');
    if (old.status !== 'asked') no('This request was already answered.', 'P0001');
    return { ...old, status: 'cancelled' };
  }
  if (top === 'cp_costs' && data) return { ...data, by: old ? old.by : by, at: old ? old.at : at };
  return data;
}
function coAnswer(id, yes) {
  const row = docs.get('cp_swaps/' + id), s = row && row.data;
  if (viewer().role === 'kid') throw { code: '42501', message: 'Only a parent can answer.' };
  if (!s) throw { code: 'P0002', message: 'That request is gone.' };
  if (s.by === VIEW) throw { code: '42501', message: 'The other parent has to answer this one.' };
  if (s.status !== 'asked') throw { code: 'P0001', message: 'This request was already answered.' };
  const set = (docs.get('cp_settings/main') || {}).data || {};
  if (yes && s.kind === 'pattern') put('cp_settings/main', { ...set, pattern: s.pattern, past: [...(set.past || []), ...(set.pattern ? [set.pattern] : [])].filter(p => p.start < s.pattern.start) });
  else if (yes && s.kind === 'holiday') { if (s.holiday.doc) put('cp_holidays/' + s.holiday.id, s.holiday.doc); else docs.delete('cp_holidays/' + s.holiday.id); }
  else if (yes) for (const [d, side] of Object.entries(s.nights)) put('cp_nights/' + d, { side, why: 'swap', by: s.by });
  put('cp_swaps/' + id, { ...s, status: yes ? 'yes' : 'no', answeredBy: VIEW, answeredAt: new Date().toISOString() });
  return yes ? 'yes' : 'no';
}
const coParent = () => { if (viewer().role !== 'parent') throw { code: '42501', message: 'Only a parent can do this.' }; };
const CO_RPC = {
  cp_answer: a => coAnswer(a.p_id, a.p_yes),
  make_kid_code: a => { coParent(); if (!docs.has('cp_kids/' + a.p_kid_id)) throw { code: 'P0001', message: 'That kid isn\'t in this home.' };
    const c = Array.from({ length: 8 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join(''); return c.slice(0, 4) + '-' + c.slice(4); },
  remove_kid_signin: a => { coParent(); const i = MEMBERS.findIndex(m => m.role === 'kid' && m.kid_id === a.p_kid_id); if (i >= 0) MEMBERS.splice(i, 1); return i >= 0; },
  kid_signins: () => { coParent(); return MEMBERS.filter(m => m.role === 'kid').map(m => ({ kid_id: m.kid_id, since: ago(200) })); },
};
const blobs = new Map();

window.supabase = { createClient: () => {
  if (CO) startCo();
  const from = table => {
    const st = { f: [] };
    const api = {
      select(c) { st.cols = c; return api; }, eq(k, v) { st.f.push([k, v]); return api; }, gte(k, v) { st.gte = v; return api; },
      in(k, v) { st.inPaths = v; return api; }, order() { return api; }, range() { return api; }, limit() { return api; },
      maybeSingle() { st.one = true; return api; }, single() { st.one = true; return api; },
      update(v) { st.upd = v; return api; }, upsert() { st.noop = true; return api; }, insert() { st.noop = true; return api; }, delete() { st.noop = true; return api; },
      then(res, rej) { return Promise.resolve(run()).then(res, rej); },
    };
    function run() {
      if (st.noop) return { data: null, error: null };
      if (table === 'households') {
        if (st.upd && CO && viewer().role === 'kid') return { data: null, error: { code: '42501', message: 'Only a parent can change this.' } };
        if (st.upd) { const bad = st.upd.solo === true; if (!bad) Object.assign(HOME, st.upd);
          return bad ? { data: null, error: { message: 'Only a home with one person can be set to "Just me".' } } : { data: null, error: null }; }
        return { data: { ...HOME }, error: null };
      }
      if (table === 'members') {
        if (st.upd) { const m = MEMBERS.find(x => st.f.every(([k, v]) => x[k] === v));
          if (m && st.upd.color && MEMBERS.some(x => x !== m && x.color.toLowerCase() === String(st.upd.color).toLowerCase())) return { data: null, error: { message: 'duplicate key value violates unique constraint' } };
          if (m) Object.assign(m, st.upd); return { data: null, error: null }; }
        const r = MEMBERS.filter(x => st.f.every(([k, v]) => x[k] === v)).map(x => CO ? { ...x, households: { mode: 'coparent' } } : { ...x });
        return st.one ? { data: r[0] || null, error: null } : { data: r, error: null };
      }
      if (table === 'docs') {
        const c = (st.f.find(f => f[0] === 'coll') || [])[1];
        const rows = [...docs].filter(([p, x]) => (st.inPaths ? st.inPaths.includes(p) : x.coll === c) && (!st.gte || x.ts >= st.gte) && mayRead(p));
        return { data: rows.map(([path, x]) => st.cols === 'path' ? { path } : { path, data: x.data, updated_at: x.ts }), error: null };
      }
      return { data: st.one ? null : [], error: null };
    }
    return api;
  };
  const rpcs = {
    is_site_admin: () => false,
    vapid_public_key: () => '',
    my_tokens: () => [{ cal: 'demo', quick: 'demo' }],
    make_join_code: () => 'DEM-012',
    make_reset_code: () => '000 000',
    host_homes: () => [], host_settings: () => true,
    leave_home: () => { location.href = './'; return null; },
    doc_set: a => { put(a.p_path, CO ? coWrite(a.p_path, a.p_data) : a.p_data); return null; },
    doc_update: a => { const x = docs.get(a.p_path); if (!x) throw { code: 'P0002', message: 'missing' }; const d = merge(x.data, a.p_patch); x.data = CO ? coWrite(a.p_path, d) : d; x.ts = stamp(); return null; },
    doc_delete: a => { if (CO) coWrite(a.p_path, null); docs.delete(a.p_path); return null; },
    ...(CO ? CO_RPC : {}),
    // Feedback from the demo is real: it goes to the person who runs this Homebase.
    send_feedback: async a => {
      const C = window.HOMEBASE_CONFIG || {};
      const r = await fetch(`${C.supabaseUrl}/rest/v1/rpc/send_feedback`, { method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: C.supabaseAnonKey, Authorization: `Bearer ${C.supabaseAnonKey}` }, body: JSON.stringify(a) });
      if (!r.ok) { let e = {}; try { e = await r.json(); } catch (x) { /* fine */ } throw { code: e.code || 'unavailable', message: e.message || `HTTP ${r.status}` }; }
      return true;
    },
  };
  return {
    auth: {
      getSession: async () => ({ data: { session } }), refreshSession: async () => ({ data: { session } }),
      getUser: async () => ({ data: { user: session.user } }),
      onAuthStateChange() { return { data: { subscription: { unsubscribe() {} } } }; },
      signOut: async () => { location.href = './'; return { error: null }; },
      signInWithPassword: async () => ({ data: { session }, error: null }), signUp: async () => ({ data: { session }, error: null }),
      verifyOtp: async () => ({ data: { session }, error: null }), updateUser: async () => ({ data: {}, error: null }),
    },
    from,
    rpc: async (fn, a) => { try { const f = rpcs[fn]; return { data: f ? await f(a || {}) : null, error: null }; } catch (e) { return { data: null, error: e }; } },
    channel() { const ch = { on() { return ch; }, subscribe() { return ch; }, unsubscribe() {} }; return ch; },
    removeChannel() {},
    storage: { from: () => ({
      upload: async (path, blob) => { blobs.set(path, URL.createObjectURL(blob)); return { error: null }; },
      createSignedUrl: async path => ({ data: { signedUrl: blobs.get(path) || '' }, error: null }),
      list: async () => ({ data: [], error: null }),
      remove: async paths => { (paths || []).forEach(p => blobs.delete(p)); return { error: null }; },
    }) },
    functions: { invoke: async (name, o) => name === 'lights' ? lights((o && o.body) || {}) : ({ data: { error: 'Not available in the demo.' }, error: null }) },
  };
} };

/* A strip across the top so nobody mistakes the demo for a real home. */
document.addEventListener('DOMContentLoaded', () => {
  const bar = document.createElement('div');
  bar.className = 'demo-bar'; bar.setAttribute('role', 'note');
  bar.innerHTML = '<span><b>Demo.</b> Made-up home. Try anything; nothing is saved.</span><a href="./">Start your own</a>';
  if (CO) bar.firstChild.innerHTML = '<b>Demo.</b> See it as ' + [[ME, 'Alex', ''], [PARTNER, 'Jordan', '&as=jordan'], ['demo-leo', 'Leo', '&as=leo']]
    .map(([id, n, q]) => id === VIEW ? `<b>${n}</b>` : `<a href="?demo=coparent${q}">${n}</a>`).join(', ') + '.';
  const css = document.createElement('style');
  css.textContent = '.demo-bar{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 16px;padding-top:calc(8px + env(safe-area-inset-top,0px));background:var(--accent);color:var(--accent-ink,#fff);font-size:13px;line-height:1.3}.demo-bar a{color:inherit;font-weight:700;white-space:nowrap;text-decoration:underline}';
  document.head.append(css); document.body.prepend(bar);
});
window.HB_DEMO_INFO = { me: VIEW, partner: PARTNER, mode: CO ? 'coparent' : 'home' };
})();
