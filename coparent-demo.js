/* A made-up co-parenting home for the demo. HB_COPARENT_DEMO() gives back a fresh one, built around today:
 *   { me, partner, home, members, docs: [[path, data], …] }
 * demo.js can hand every pair in `docs` to its put(path, data). Alex (side a) is the one looking. */
(function () {
'use strict';
function HB_COPARENT_DEMO(now = new Date()) {
  const ME = 'demo-alex', PARTNER = 'demo-jordan', LEO = 'leo', MIA = 'mia';
  const pad = n => String(n).padStart(2, '0');
  const at = k => new Date(now.getFullYear(), now.getMonth(), now.getDate() + k, 12);
  const ymd = x => x.getFullYear() + '-' + pad(x.getMonth() + 1) + '-' + pad(x.getDate());
  const day = k => ymd(at(k)), wd = k => at(k).getDay();
  const ago = h => new Date(+now - h * 36e5).toISOString();
  const born = (years, k) => { const x = at(k), y = x.getFullYear() - years, m = x.getMonth(); return y + '-' + pad(m + 1) + '-' + pad(Math.min(x.getDate(), new Date(y, m + 1, 0).getDate())); };
  const week = (...k) => [...new Set(k.map(wd))].sort();
  const docs = [], put = (path, data) => docs.push([path, data]);

  /* Night 7 of the two weeks is today: the kids are with Alex, and the hand-off to Jordan is in three days. */
  put('cp_settings/main', { names: { a: 'Alex', b: 'Jordan' }, pattern: { kind: '2255', days: 'aabbaaaaabbbbb', start: day(-6) },
    handoff: { time: '15:30', place: 'After school pickup' }, pack: ['Backpacks', 'Water bottles', 'Leo\'s inhaler', 'Mia\'s stuffed rabbit', 'Tablet and charger', 'Homework folder'] });
  put('cp_kids/' + LEO, { name: 'Leo', birthday: born(9, -120), grade: '4th grade', school: 'The elementary school', teacher: 'Ms. K, room 12', allergies: 'Peanuts. Inhaler for sports.', doctor: 'The kids\' clinic', sizes: { shoe: '4', top: '10', bottom: '10' }, notes: 'Reads best after a snack. Likes the hall light on.' });
  put('cp_kids/' + MIA, { name: 'Mia', birthday: born(7, 24), grade: '1st grade', school: 'The elementary school', teacher: 'Mr. B, room 3', doctor: 'The kids\' clinic', sizes: { shoe: '13', top: '6', bottom: '6X' }, notes: 'Two stories at bedtime. No tags in shirts, please.' });

  // a swap they agreed on last week, and one waiting for Alex
  put('cp_nights/' + day(-10), { side: 'a', why: 'swap', by: PARTNER });
  put('cp_swaps/s1', { kind: 'swap', nights: { [day(-10)]: 'a' }, note: 'Work trip, back the next day', by: PARTNER, at: ago(24 * 15), status: 'yes', answeredBy: ME, answeredAt: ago(24 * 15 - 3) });
  put('cp_swaps/s2', { kind: 'swap', nights: { [day(4)]: 'a', [day(8)]: 'b' }, note: 'My sister is in town and would love to see the kids. Trade you a night?', by: PARTNER, at: ago(5), status: 'asked' });
  put('cp_holidays/h1', { name: 'Long weekend', from: day(19), to: day(22), side: 'split', firstYearSide: 'b' });

  // sports, appointments, school
  put('cp_events/e1', { kind: 'sport', kid: LEO, title: 'Soccer practice', date: day(-13), time: '17:15', end: '18:30', place: 'The park, field 2', repeat: { days: week(1, 3), until: day(70) }, bring: ['Cleats', 'Shin guards', 'Water bottle', 'Inhaler'], driver: null, by: ME, at: ago(700) });
  put('cp_events/e2', { kind: 'sport', kid: LEO, title: 'Swimming', date: day(-9), time: '16:00', end: '16:45', place: 'The town pool', repeat: { days: week(5), until: null }, bring: ['Goggles', 'Towel'], driver: 'b', by: PARTNER, at: ago(690) });
  put('cp_events/e3', { kind: 'sport', kid: MIA, title: 'Dance class', date: day(-12), time: '16:15', end: '17:00', place: 'Upstairs studio', repeat: { days: week(2), until: day(90) }, bring: ['Ballet shoes', 'Hair ties'], driver: null, by: ME, at: ago(680) });
  put('cp_events/e4', { kind: 'appt', kid: MIA, title: 'Dentist', date: day(3), time: '10:30', end: '11:15', place: 'The dentist by the library', driver: 'a', note: 'Just a cleaning. She gets to pick a sticker.', by: ME, at: ago(300) });
  put('cp_events/e5', { kind: 'sport', kid: LEO, title: 'Soccer game', date: day(6), time: '09:30', end: '11:00', place: 'The park, field 1', bring: ['Blue shirt', 'Orange slices'], driver: 'b', note: 'We\'re both invited to cheer.', by: PARTNER, at: ago(60) });
  put('cp_events/e6', { kind: 'school', kid: MIA, title: 'Class show', date: day(9), time: '18:00', end: '19:00', place: 'The school gym', driver: null, note: 'She\'s a tree. The most important tree.', by: PARTNER, at: ago(50) });
  put('cp_events/e7', { kind: 'school', kid: LEO, title: 'Library books due', date: day(1), driver: null, by: ME, at: ago(40) });
  put('cp_events/e8', { kind: 'other', kid: LEO, title: 'Sleepover at Sam\'s', date: day(12), time: '18:30', driver: 'b', bring: ['Sleeping bag'], by: PARTNER, at: ago(30) });

  // the bag for the next hand-off
  put('cp_handoff/' + day(3), { packed: { Backpacks: true, 'Leo\'s inhaler': true }, extra: ['Mia\'s library book'], note: 'Mia may be sleepy after the dentist.' });
  put('cp_handoff/' + day(-2), { packed: { Backpacks: true, 'Water bottles': true, 'Leo\'s inhaler': true, 'Mia\'s stuffed rabbit': true, 'Tablet and charger': true, 'Homework folder': true }, note: 'Great couple of days. Leo lost a tooth!' });

  [[PARTNER, 76, 'Leo lost a tooth at breakfast! It\'s in the little box in his backpack.'],
   [ME, 75.5, 'No way! He\'s been wiggling that one for weeks. The tooth fairy is on it.'],
   [PARTNER, 74, 'He says the going rate is two dollars now.'],
   [ME, 73, 'He drives a hard bargain. Thanks for sending the box.'],
   [ME, 50, 'Mia\'s dentist visit is in a few days at 10:30. I can take her and drop her back at school.'],
   [PARTNER, 49, 'Perfect, thank you. She asked if she can bring the rabbit.'],
   [ME, 48.5, 'The rabbit is getting a checkup too.'],
   [PARTNER, 27, 'Leo\'s cleats are getting tight. I can look for a bigger pair this week.'],
   [ME, 26, 'That would be great. Add it to the costs and we\'ll split it.'],
   [PARTNER, 5, 'I just sent a swap request. My sister is visiting. No worries if it doesn\'t work.'],
   [PARTNER, 3, 'Also, Mia is a tree in the class show. She would like us both to know it is the most important tree.'],
   [PARTNER, 0.4, 'Found the missing library book. It was under the couch, of course.']]
    .forEach(([by, h, text], i) => put('cp_messages/m' + pad(i + 1), { text, by, at: ago(h) }));
  put('cp_reads/' + ME, { at: ago(5) });
  put('cp_reads/' + PARTNER, { at: ago(0.3) });

  // money: last month is settled, this month is open
  [['Winter coats', 8640, 'a', 50, -38, 'st1'], ['School photos', 3200, 'b', 50, -34, 'st1'],
   ['Soccer sign-up', 9500, 'a', 50, -20], ['Dance shoes', 3475, 'b', 50, -14], ['Clinic visit', 4000, 'a', 50, -9], ['Swim lessons', 12000, 'b', 60, -6], ['Mia\'s costume', 2199, 'a', 50, -2]]
    .forEach(([title, cents, paidBy, share, k, settled], i) => put('cp_costs/c' + (i + 1), { title, cents, paidBy, share, date: day(k), by: paidBy === 'a' ? ME : PARTNER, at: ago(-k * 24 + 1), ...(settled ? { settled } : {}) }));
  put('cp_settles/st1', { from: 'b', cents: 2720, at: ago(24 * 30), by: PARTNER, how: 'Bank transfer' });

  put('cp_gifts/g1', { kid: MIA, title: 'Roller skates', note: 'Shoe size 13. Purple if they have it.', claimedBy: 'a' });
  put('cp_gifts/g2', { kid: MIA, title: 'Big box of markers' });
  put('cp_gifts/g3', { kid: LEO, title: 'Book about sharks', note: 'He has the one about whales.', claimedBy: 'b' });
  put('cp_gifts/g4', { kid: LEO, title: 'Goalie gloves' });

  // Alex's own things: shifts at all hours, plans, bills
  const mine = (what, id, data) => put(`data/users/${ME}/${what}/${id}`, data);
  mine('cp_work', 'w1', { title: 'Early shift', date: day(-14), start: '06:45', end: '15:15', repeat: { days: week(0, 2), every: 1, until: null } });
  mine('cp_work', 'w2', { title: 'Work', date: day(-13), start: '09:45', end: '18:00', repeat: { days: week(1), every: 1, until: null } });
  mine('cp_work', 'w3', { title: 'Night shift', date: day(5), start: '22:30', end: '07:00', repeat: { days: week(5), every: 2, until: null }, note: 'Kids are with Jordan.' });
  mine('cp_work', 'w4', { title: 'Half day', date: day(4), start: '12:20', end: '16:50' });
  mine('cp_plans', 'p1', { title: 'Coffee with Sam', date: day(4), time: '09:00', end: '10:00', place: 'The corner cafe' });
  mine('cp_plans', 'p2', { title: 'Haircut', date: day(3), time: '13:15', end: '14:00' });
  mine('cp_plans', 'p3', { title: 'Movie night with friends', date: day(7), time: '19:30', end: '22:15', note: 'Snacks are on me.' });
  mine('cp_plans', 'p4', { title: 'Call Grandma', date: day(1) });
  mine('cp_bills', 'b1', { title: 'Rent', cents: 145000, due: day(-25), repeat: 'month', paid: { [day(-25)]: true } });
  mine('cp_bills', 'b2', { title: 'Electric', cents: 8842, due: day(4), repeat: 'month' });
  mine('cp_bills', 'b3', { title: 'Phone', cents: 4500, due: day(-4), repeat: 'month', autopay: true });
  mine('cp_bills', 'b4', { title: 'After-school care', cents: 6000, due: day(-12), repeat: '2week', paid: { [day(-12)]: true } });
  mine('cp_bills', 'b5', { title: 'Car insurance', cents: 64000, due: day(16), repeat: 'year' });

  return { me: ME, partner: PARTNER,
    home: { id: 'demo-coparent', name: 'Leo and Mia', mode: 'coparent' },
    members: [{ user_id: ME, name: 'Alex', color: '#0E7469', role: 'parent', side: 'a', kid_id: null }, { user_id: PARTNER, name: 'Jordan', color: '#C93D62', role: 'parent', side: 'b', kid_id: null }],
    docs };
}
if (typeof window !== 'undefined') window.HB_COPARENT_DEMO = HB_COPARENT_DEMO;
if (typeof globalThis !== 'undefined') globalThis.HB_COPARENT_DEMO = HB_COPARENT_DEMO;
})();
