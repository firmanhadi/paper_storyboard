// Run: node --test prototype/learn.test.js
const test = require('node:test'), eq = require('node:assert/strict').deepEqual, ok = require('node:assert/strict').ok;
const L = require('./learn.js');
const TEXT = 'Radar and ground stations differed by less than 4 mm per year at 19 sites. The “quiet” sites were left out of the comparison.';
const turn = (step, a = 'An answer.') => ({ step, q: 'Q?', a, done: true });

test('without an AI the steps follow each other, in both languages, and then end', () => {
  const turns = [turn('claim')], seen = ['claim'];
  for (let n; (n = L.after(turns, 'en')); turns.push(turn(n.step))) { eq(n.q, L.question(n.step, 'en')); seen.push(n.step); }
  eq(seen, L.ORDER); eq(L.progress(turns), L.ORDER.length);
  for (const s of L.ORDER) for (const lang of ['en', 'id']) ok(L.question(s, lang).endsWith('?') && L.hint(s, lang).endsWith('?'), s + lang);
  ok(L.after([turn('claim')], 'id').q.startsWith('Apa'));
});
test('the AI can stay on a step, but not for ever', () => {
  const again = { ready: false, question: 'Which sites?' };
  eq(L.after([turn('claim')], 'en', again), { step: 'claim', q: 'Which sites?' });
  eq(L.after([turn('claim')], 'en', { ready: false, question: '' }), { step: 'claim', q: L.hint('claim', 'en') });
  eq(L.after([turn('claim'), turn('claim'), turn('claim')], 'en', again).step, 'proof');
  eq(L.after([turn('claim')], 'en', { ready: true, question: 'Which sites?' }), { step: 'proof', q: L.question('proof', 'en') });
  eq(L.after([turn('again')], 'en', again), null);
});
test('a skipped step does not count as progress', () => eq(L.progress([turn('claim', ''), turn('proof'), turn('proof')]), 1));
test('a quotation is kept only if it stands in the source', () => {
  eq(L.quoted('"differed by less than 4 mm per year"', TEXT), 'differed by less than 4 mm per year');
  eq(L.quoted('The "quiet" sites\nwere left out', TEXT), 'The "quiet" sites\nwere left out');
  eq(L.quoted('differed by less than 9 mm per year', TEXT), ''); eq(L.quoted('radar', TEXT), ''); eq(L.quoted('', TEXT), '');
});
test('an AI reply is tidied, and an empty one refused', () => {
  eq(L.tidy({ reply: ' Vague\non where. ', question: 'Where?', quote: 'invented words here', ready: 'yes' }, TEXT), { say: 'Vague on where.', question: 'Where?', quote: '', ready: false });
  eq(L.tidy({ reply: 'Fits.', question: 'Tell me more.', ready: true }, TEXT), { say: 'Fits.', question: '', quote: '', ready: true });
  for (const bad of [null, {}, [], 'text', { items: ['Point one.'] }, { reply: 5 }]) eq(L.tidy(bad, TEXT), null);
});
test('the prompt holds the source and the answers, within limits, and forbids giving the answer', () => {
  const turns = [turn('claim', 'They agree.'), { step: 'proof', q: 'How do they know?', a: '', done: false }];
  const p = L.prompt({ cite: 'Vesely et al. 2021', text: TEXT + 'x'.repeat(50000), turns, answer: 'At 19 sites.', lang: 'id' });
  for (const s of ['Vesely et al. 2021', TEXT, 'A: They agree.', 'LAST QUESTION: How do they know?', 'LAST ANSWER: At 19 sites.', 'Never give the answer', 'Indonesian']) ok(p.includes(s), s);
  ok(p.length < L.ROOM + 4000); ok(L.chat({ cite: 'V', text: TEXT, lang: 'en' }).includes('one question at a time'));
});
test('a title alone is too little to judge an answer by', () => { ok(!L.enough('Radar and ground')); ok(L.enough(TEXT)); });
