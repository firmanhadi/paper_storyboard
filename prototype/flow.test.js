// Run: node --test prototype/flow.test.js
const test = require('node:test'), eq = require('node:assert/strict').deepEqual, ok = require('node:assert/strict').ok;
const F = require('./flow.js');

test('sentences keep abbreviations and decimals whole', () => {
  eq(F.sentences('Rates agree (Vesely et al. 2021). See Fig. 2 for r = 0.71. Done?'), ['Rates agree (Vesely et al. 2021).', 'See Fig. 2 for r = 0.71.', 'Done?']);
  eq(F.sentences(''), []);
  eq(F.sentences('One line\nno full stop'), ['One line', 'no full stop']);
});
test('word families', () => {
  ok(F.kin('subsides', 'subsidence')); ok(F.kin('sinking', 'sinks')); ok(F.kin('rates', 'rate')); ok(F.kin('mapped', 'maps'));
  ok(!F.kin('contrast', 'control')); ok(!F.kin('station', 'state'));
});
test('join states', () => {
  eq(F.join('The land sinks quickly.', 'Sinking rates are measured by radar.').state, 'holds');
  eq(F.join('The land sinks quickly.', 'This rate worries engineers.').state, 'holds');
  eq(F.join('The land sinks quickly.', 'This is a problem.').state, 'check');
  eq(F.join('The land sinks quickly.', 'This creates a blind spot for engineers.').state, 'check');
  eq(F.join('The land sinks quickly.', 'However, budgets were small.').state, 'check');
  eq(F.join('The land sinks quickly.', 'Budgets were small.').state, 'cut');
  eq(F.join('We measured the rates.', 'Engineers who maintain old city drains have for many decades been asking for better rates.').state, 'check');
});
test('seam uses the planned relation', () => {
  eq(F.seam('Radar gives rates.', 'Rates are high.', 'but').state, 'check');
  eq(F.seam('Radar gives rates.', 'However, rates are high.', 'but').state, 'holds');
  eq(F.seam('Radar gives rates.', '', 'but').state, 'empty');
  eq(F.seam('Harbours sink. Radar is good. Clouds are white.', 'The harbour is old.', '').state, 'check');
});
test('numbers skip years, citations, names and figure numbers', () => {
  eq(F.numbers('Sentinel-1 scenes from 2017 (Lind 2020) in Fig. 3 gave 48 mm and −12.4 mm, 1,204 reports, r = 0.71.'), ['48', '-12.4', '1204', '0.71']);
});
test('overlap ignores quotes', () => {
  const src = 'flooding was worst where the ground had sunk the most since the drains were laid';
  ok(F.overlap('We saw that flooding was worst where the ground had sunk the most.', src).startsWith('flooding was worst'));
  eq(F.overlap('He wrote “flooding was worst where the ground had sunk the most”.', src), '');
  eq(F.overlap('Flooding was worst downtown.', src), '');
});
test('checks', () => {
  const slips = [{ kind: 'source', cite: 'Okoro and Lind 2020', text: 'Radar covers a city.' }, { kind: 'result', text: '48 mm per year' }];
  const t = F.checks('The port sinks 84 mm per year. Although it is fast, but it is old.', slips, ['result', 'analysis']).map(c => c.type);
  eq(t, ['Number', 'Citation', 'Evidence', 'Grammar']);
  eq(F.checks('The port sinks 48 mm per year (Okoro and Lind 2020).', slips, ['result']), []);
  eq(F.checks('', slips, ['analysis']), []);
  // Cards with no slips yet (e.g. freshly imported drafts) do not spam unbacked-number alerts.
  eq(F.checks('Across 212 streets, rates reach 48 mm per year.', [], []), []);
});
test('drift', () => {
  eq(F.drift('It is 48 mm (Lind 2020).', 'It is 49 mm (Lind 2020).'), ['New number: 49', 'Lost number: 48']);
  eq(F.drift('It is 48 mm (Lind 2020).', 'It is 48 mm.'), ['Lost citation: Lind 2020']);
});
test('synonym groups link different terms in joins and seams', () => {
  const syn = [['sinking', 'subsidence', 'settlement'], ['radar', 'InSAR']];
  eq(F.join('The land is sinking quickly.', 'Subsidence damages harbour drains.').state, 'cut');
  eq(F.join('The land is sinking quickly.', 'Subsidence damages harbour drains.', syn).state, 'holds');
  eq(F.seam('Satellite radar covers the coast.', 'InSAR also tracks seasonal uplift.', 'add', syn).state, 'holds');
});
test('citation matching avoids common-word false positives', () => {
  ok(!F.cited('The city park flooded in 2020.', 'Park 2020'));
  ok(F.cited('Flooding rose after 2010 (Park, 2020).', 'Park 2020'));
  ok(F.cited('Park et al. (2020) found the same pattern.', 'Park 2020'));
  ok(F.cited('As de Vries (2019) noted, clay compacts.', 'de Vries 2019'));
  ok(!F.cited('The port sinks 48 mm per year (Okoro and Lind 2019).', 'Okoro and Lind 2020'));
});
test('word-level diff', () => {
  const d = F.diff('The land sinks quickly.', 'The delta sinks slowly.');
  eq(d.filter(x => x.type === 'del').map(x => x.text.trim()), ['land', 'quickly.']);
  eq(d.filter(x => x.type === 'add').map(x => x.text.trim()), ['delta', 'slowly.']);
});
test('parseDraft turns markdown or plain drafts into sections and cards', () => {
  const p = F.parseDraft('# Port Flooding\n\n## Introduction\nFirst para.\n\nSecond para.\n\nResults\nWe measured 48 mm.');
  eq(p.title, 'Port Flooding');
  eq(p.sections.map(s => s.name), ['Introduction', 'Results']);
  eq(p.sections[0].cards.map(c => c.draft), ['First para.', 'Second para.']);
  eq(p.sections[1].cards.map(c => c.draft), ['We measured 48 mm.']);
  eq(p.sections[1].cards[0].move, 'result');
});
test('Quarto citations and cross-references work cleanly with checks and drift', () => {
  eq(F.numbers('Rates reach 48 mm in @fig-2022-rates and @tbl-3 [@okoro2020radar; @vesely2021].'), ['48']);
  ok(F.cited('Radar covers the city [@okoro2020radar].', 'Okoro and Lind 2020'));
  ok(F.cited('As @devries2019clay showed, clay compacts.', 'de Vries 2019'));
  eq(F.drift('Rates agree [@okoro2020radar] in @fig-2.', 'Rates agree in @fig-2.'), ['Lost citation: @okoro2020radar']);
});
test('Indonesian morphology, joins, seams, grammar checks, and draft import', () => {
  eq(F.sentences('Laju penurunan mencapai 48 mm per tahun (Abidin dkk. 2023). Lihat Gbr. 2.'), ['Laju penurunan mencapai 48 mm per tahun (Abidin dkk. 2023).', 'Lihat Gbr. 2.']);
  ok(F.kin('penurunan', 'menurun', [], 'id'));
  ok(F.kin('pemetaan', 'dipetakan', [], 'id'));
  ok(F.kin('pengukuran', 'diukur', [], 'id'));
  eq(F.join('Muka tanah pesisir terus menurun.', 'Penurunan tersebut merusak saluran drainase.', [], 'id').state, 'holds');
  eq(F.join('Muka tanah pesisir terus menurun.', 'Ini menyebabkan genangan rob.', [], 'id').state, 'check');
  eq(F.join('Muka tanah pesisir terus menurun.', 'Hal ini menyebabkan genangan rob.', [], 'id').state, 'holds');
  eq(F.seam('Radar memetakan laju penurunan.', 'Namun, pemerintah belum memakai peta tersebut.', 'but', [], 'id').state, 'holds');
  eq(F.seam('Radar memetakan laju penurunan.', 'Peta tersebut dipakai setiap tahun.', 'but', [], 'id').state, 'check');
  const g = F.checks('Meskipun saluran sudah diperbaiki, tetapi analisa diatas membahas tentang banyak faktor-faktor.', [], [], 'id').filter(x => x.type === 'Grammar');
  ok(g.length >= 4, 'expected Indonesian grammar checks');
  eq(F.numbers('Pada Gambar 2 dan Tabel 3 laju mencapai 48 mm (Abidin dkk. 2023).'), ['48']);
  const p = F.parseDraft('# Penurunan Muka Tanah\n\n## Pendahuluan\nParagraf satu.\n\n## Metode Penelitian\nKami mengukur 62 citra.\n\n## Kesimpulan\nSaluran perlu diperbaiki.');
  eq(p.sections.map(s => s.cards[0].move), ['', 'method', 'end']);
});
