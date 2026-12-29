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
test('citations of every common form are found, and sentence openers are not taken for authors', () => {
  const labels = t => F.citesIn(t).map(c => c.label);
  eq(labels('Rates reach 48 mm (Okoro and Lind, 2020; Park et al., 2019a, 2021).'), ['Okoro and Lind 2020', 'Park et al. 2019a', 'Park et al. 2021']);
  eq(labels('However, Okoro and Lind (2020) and de Vries (2019) disagree.'), ['Okoro and Lind 2020', 'de Vries 2019']);
  eq(labels('Recently, Park (2020) revisited Okoro’s (2018) map.'), ['Park 2020', 'Okoro 2018']);
  eq(labels('Three teams agree (Okoro, Lind, and Park, 2020).'), ['Okoro et al. 2020']);
  eq(labels('Laju penurunan meningkat (Abidin dkk., 2023; Sari dan Putra, 2021).'), ['Abidin dkk. 2023', 'Sari dan Putra 2021']);
  eq(labels('Floods grew (In 2020 alone) after the storm (March 2019) in Figure 3 (see Fig. 2).'), []);
  eq(labels('Radar is common [1], [3–5] and cheap [2, 7].'), ['[1]', '[3]', '[4]', '[5]', '[2]', '[7]']);
  eq(labels('Radar covers the city [@okoro2020radar; @vesely2021] as in @fig-2.'), ['@okoro2020radar', '@vesely2021']);
  eq(F.numbers('Rates reach 48 mm [12], [3–5].'), ['48']);
  ok(F.cited('Radar is common [3–5].', '[4]')); ok(!F.cited('Radar is common [3–5].', '[6]'));
});
test('DOIs are picked out of links and reference lists without their punctuation', () => {
  eq(F.dois('See https://doi.org/10.1371/journal.pone.0000308. Also (doi:10.1016/S0140-6736(05)12345-6), and 10.5194/NHESS-21-1-2021;'), ['10.1371/journal.pone.0000308', '10.1016/s0140-6736(05)12345-6', '10.5194/nhess-21-1-2021']);
  eq(F.dois('Version 10.2 of the tool, 10.5 mm per year.'), []);
});
const DRAFT = `# Sinking port

## 1. Introduction

Coastal cities are sinking (Okoro and Lind, 2020). The port of Tanjung lost 48 cm in a decade.

However, few studies map a whole city (Park et al., 2019; Vesely 2021). Semarang remains unmapped.

In this study we map the port with radar.

## Results

We processed 62 images. Rates reach 48 mm per year in the north (Figure 2).

Therefore, the drains no longer work at high tide.

## Discussion

Our rates agree with Okoro and Lind (2020) and exceed those of Park et al. (2019).

References

Okoro, A. B., & Lind, C. (2020). Radar and ground. Journal of Ground, 4, 1-9. https://doi.org/10.1234/JG.2020.5
Park, J., Kim, B., & Lee, S. (2019). Mapping a delta. Delta Letters, 2(1), 3-8.
Sato, K. (2018). An unused paper. Coast Notes, 1, 1-2.`;
test('a draft is taken apart into cards, the sources and results behind them, and a checked reference list', () => {
  const p = F.takeApart(DRAFT), cards = p.sections.flatMap(s => s.cards);
  eq(p.title, 'Sinking port'); eq(p.lang, 'en'); eq(p.sections.map(s => s.name), ['Introduction', 'Results', 'Discussion']);
  eq(cards.map(c => c.move), ['why', 'gap', 'aim', 'result', 'result', 'compare']);
  eq(cards.map(c => c.bridge), ['but', '', '', 'so', '', '']);
  eq(cards[0].slips.map(s => [s.kind, s.cite]), [['source', 'Okoro and Lind 2020'], ['result', '']]);
  eq(cards[0].slips[0].mine, 'Coastal cities are sinking (Okoro and Lind, 2020).'); eq(cards[0].slips[1].note, 'No source is cited for this number.');
  eq(cards[1].slips.map(s => [s.kind, s.cite || s.mine]), [['source', 'Park et al. 2019'], ['source', 'Vesely 2021'], ['idea', 'Semarang remains unmapped.']]);
  eq(cards[2].slips.map(s => [s.kind, s.mine]), [['idea', 'In this study we map the port with radar.']]);
  eq(cards[3].slips.map(s => s.kind), ['result', 'result']); eq(cards[5].slips.map(s => p.refs[s.ref]?.who), ['Okoro', 'Park']);
  eq(p.refs.map(r => [r.who, r.year, r.doi, r.cited]), [['Okoro', '2020', '10.1234/jg.2020.5', true], ['Park', '2019', '', true], ['Sato', '2018', '', false]]);
  eq(p.report.missing, ['Vesely 2021']); eq(p.report.unused, ['Sato 2018']); eq(p.report.withDoi, 1); eq(p.report.sources, 3); eq(p.report.paragraphs, 6);
  // a source slip made from the author's own sentence is not "too close" to a source
  ok(!F.checks(cards[0].draft, cards[0].slips.map(s => ({ ...s, text: s.mine, own: true })), [], 'en').some(k => k.type === 'Too close' || k.type === 'Number' || k.type === 'Citation'));
});
test('a numbered reference list is matched by number, and Indonesian drafts are recognised', () => {
  const p = F.takeApart('Pendahuluan\n\nPenurunan muka tanah terjadi di pesisir [1], [2]. Laju ini belum dipetakan untuk seluruh kota [3].\n\nDaftar Pustaka\n\n[1] A. B. Okoro and C. Lind, "Radar and ground," J. Ground, vol. 4, pp. 1-9, 2020, doi: 10.1234/jg.2020.5.\n[2] J. Park, "Mapping a delta," Delta Lett., 2019.');
  eq(p.lang, 'id'); eq(p.refs.map(r => [r.n, r.who, r.year]), [[1, 'Okoro', '2020'], [2, 'Park', '2019']]);
  eq(p.sections[0].cards[0].slips.map(s => [s.cite, s.ref]), [['[1]', 0], ['[2]', 1], ['[3]', -1]]); eq(p.report.missing, ['[3]']);
});
test('a Word file is read: headings, paragraphs, citation fields, without tables or deleted text', async () => {
  const zlib = require('node:zlib'), xml = `<?xml version="1.0"?><w:document xmlns:w="x"><w:body>
    <w:p><w:pPr><w:pStyle w:val="Title"/></w:pPr><w:r><w:t>Sinking port</w:t></w:r></w:p>
    <w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Introduction</w:t></w:r></w:p>
    <w:p><w:r><w:t xml:space="preserve">Cities sink </w:t></w:r><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText>ADDIN ZOTERO_ITEM {"x":1}</w:instrText></w:r><w:r><w:t>(Okoro &amp; Lind, 2020)</w:t></w:r><w:r><w:t>.</w:t></w:r><w:del><w:r><w:delText>Old words.</w:delText></w:r></w:del></w:p>
    <w:tbl><w:tr><w:tc><w:p><w:r><w:t>cell</w:t></w:r></w:p></w:tc></w:tr></w:tbl><w:p/>
    <w:p><w:pPr><w:outlineLvl w:val="0"/></w:pPr><w:r><w:t>Results</w:t></w:r></w:p><w:p><w:r><w:t>Rates reach 48</w:t><w:tab/><w:t>mm.</w:t></w:r></w:p></w:body></w:document>`;
  const zip = (name, text, method) => {
    const raw = Buffer.from(text), data = method ? zlib.deflateRawSync(raw) : raw, n = Buffer.from(name), local = Buffer.alloc(30), central = Buffer.alloc(46), end = Buffer.alloc(22);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(method, 8); local.writeUInt32LE(data.length, 18); local.writeUInt32LE(raw.length, 22); local.writeUInt16LE(n.length, 26);
    central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(method, 10); central.writeUInt32LE(data.length, 20); central.writeUInt32LE(raw.length, 24); central.writeUInt16LE(n.length, 28); central.writeUInt32LE(0, 42);
    end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(1, 8); end.writeUInt16LE(1, 10); end.writeUInt32LE(46 + n.length, 12); end.writeUInt32LE(30 + n.length + data.length, 16);
    return new Uint8Array(Buffer.concat([local, n, data, central, n, end]));
  };
  const want = '# Sinking port\n\n## Introduction\n\nCities sink (Okoro & Lind, 2020).\n\n## Results\n\nRates reach 48 mm.';
  eq(await F.docx(zip('word/document.xml', xml, 8)), want); eq(await F.docx(zip('word/document.xml', xml, 0)), want);
  const fails = require('node:assert/strict').rejects; await fails(F.docx(new Uint8Array(40))); await fails(F.docx(zip('other.xml', xml, 8)));
});
