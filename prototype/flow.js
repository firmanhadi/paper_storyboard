// Language checks for the paper storyboard. Pure functions, no DOM, no network.
// They are simple word-matching rules: they point at places to look, they do not judge the science.
const Flow = (() => {
  const STOP = new Set(`a an the and or but nor so yet if then than that this these those it its they them their we our us i my you your he she his her
    is are was were be been being am do does did done has have had having can could may might must shall should will would
    of in on at by for from to into onto with without within over under between among across through during before after above below about against along around near per via
    as not no only also both each every any all some many much more most less least few several other another same such own very too just even still already often usually rarely
    which who whom whose what when where why how there here while whereas although though because since until unless despite however therefore thus hence moreover furthermore meanwhile
    first second third next finally one two three four five six seven eight nine ten
    use used using uses show shows showed shown study studies paper papers work found find finds based general generally well new
    up down out off again once ask et al fig figure table section e.g i.e whether
    example instance addition contrast result consequence fact order case`.split(/\s+/));

  const STOP_ID = new Set(`yang dan atau tetapi tapi namun sedangkan melainkan lalu kemudian sehingga karena sebab maka agar supaya untuk bagi dengan tanpa pada di ke dari dalam atas bawah antara terhadap tentang oleh sebagai secara serta yaitu yakni adalah ialah merupakan telah sudah sedang akan dapat bisa boleh harus perlu ingin belum tidak bukan tak hanya juga pun pula lagi masih sangat amat lebih paling kurang cukup terlalu semua seluruh setiap tiap beberapa banyak sedikit sebagian lain lainnya sendiri sama seperti bagai ini itu tersebut hal halnya sini situ sana kami kita saya aku mereka ia dia beliau nya para sang si satu dua tiga empat lima enam tujuh delapan sembilan sepuluh pertama kedua ketiga selanjutnya akhirnya berdasarkan umum umumnya baru baik digunakan menggunakan menunjukkan penelitian studi kajian makalah tulisan hasil temuan gambar tabel bagian bab dkk misalnya contohnya`.split(/\s+/));

  const words = t => (String(t).toLowerCase().replace(/[’]/g, "'").match(/[\p{L}][\p{L}\p{N}'-]*/gu) || []).map(w => w.replace(/'s$|'$/, ''));

  const stem = w => {
    if (w.length > 4 && w.endsWith('ies')) return w.slice(0, -3) + 'y';
    if (w.length > 5 && w.endsWith('ing')) return undouble(w.slice(0, -3));
    if (w.length > 4 && w.endsWith('ed')) return undouble(w.slice(0, -2));
    if (w.length > 4 && /(ss|sh|ch|x|z)es$/.test(w)) return w.slice(0, -2);
    if (w.length > 3 && w.endsWith('s') && !/(ss|us|is)$/.test(w)) return w.slice(0, -1);
    return w;
  };
  const undouble = w => /([bdgmnprt])\1$/.test(w) ? w.slice(0, -1) : w;
  const base = w => stem(w).replace(/e$/, '');

  // Light Indonesian root candidates (handles me-/pe- nasal assimilation, di-/ber-/ter-/ke-/se-, -kan/-an/-i/-nya).
  const rootsId = w => {
    let s = w;
    if (s.length > 5) s = s.replace(/(nya|lah|kah|pun)$/, '');
    const stripped = [s];
    if (s.length > 5 && /(kan|an|i)$/.test(s)) stripped.push(s.replace(/(kan|an|i)$/, ''));
    const out = new Set();
    for (const x of stripped) {
      out.add(x);
      let m;
      if ((m = x.match(/^(?:me|pe)ny([aiueo].{2,})$/))) { out.add('s' + m[1]); out.add('ny' + m[1]); }
      else if ((m = x.match(/^(?:me|pe)ng([aiueo].{2,})$/))) { out.add(m[1]); out.add('k' + m[1]); }
      else if ((m = x.match(/^(?:me|pe)ng(.{3,})$/))) { out.add(m[1]); }
      else if ((m = x.match(/^(?:me|pe)m([aiueo].{2,})$/))) { out.add('p' + m[1]); out.add('m' + m[1]); }
      else if ((m = x.match(/^(?:me|pe)m(.{3,})$/))) { out.add(m[1]); }
      else if ((m = x.match(/^(?:me|pe)n([aiueo].{2,})$/))) { out.add('t' + m[1]); out.add('n' + m[1]); }
      else if ((m = x.match(/^(?:me|pe)n(.{3,})$/))) { out.add(m[1]); }
      else if ((m = x.match(/^(?:ber|ter|per|di|ke|se|me|pe)(.{3,})$/))) { out.add(m[1]); }
    }
    return [...out].filter(r => r.length >= 3);
  };

  // Same word family: equal stems, a long shared beginning (subside / subsidence), or same synonym group.
  const kinBase = (a, b, lang = 'en') => {
    if (lang === 'id') {
      const ra = rootsId(a), rb = rootsId(b);
      if (ra.some(x => rb.includes(x))) return true;
    }
    const x = base(a), y = base(b);
    if (x === y) return true;
    let i = 0;
    while (i < x.length && x[i] === y[i]) i++;
    return i >= 6 && i / Math.max(x.length, y.length) >= 0.6;
  };
  const kin = (a, b, synonyms = [], lang = 'en') => {
    if (kinBase(a, b, lang)) return true;
    for (const g of synonyms || []) {
      const ws = g.flatMap(words);
      if (ws.some(w => kinBase(a, w, lang)) && ws.some(w => kinBase(b, w, lang))) return true;
    }
    return false;
  };

  const terms = (t, lang = 'en') => {
    const stop = lang === 'id' ? STOP_ID : STOP;
    return words(t).filter(w => w.length > 2 && !stop.has(w) && (lang === 'id' || !stop.has(stem(w))));
  };

  const ABBR = /(?:\b(?:et al|dkk|fig|figs|gbr|gb|eq|eqs|e\.g|i\.e|vs|cf|approx|ca|no|dr|prof|st|sec|ref|refs|tab|resp|etc|hlm|hal|vol|dsb|dll)|\b[A-Z])\.$/i;
  const sentences = text => {
    const out = [];
    for (const para of String(text).split(/\n+/)) {
      let cur = '';
      for (const bit of para.split(/(?<=[.!?]["”')\]]*)\s+/)) {
        cur = cur ? cur + ' ' + bit : bit;
        if (ABBR.test(cur.trim())) continue;
        if (cur.trim()) out.push(cur.trim());
        cur = '';
      }
      if (cur.trim()) out.push(cur.trim());
    }
    return out;
  };

  const CONNECT = /^(however|therefore|thus|hence|moreover|furthermore|in addition|additionally|meanwhile|nevertheless|nonetheless|consequently|as a result|in contrast|by contrast|on the other hand|for example|for instance|similarly|likewise|finally|then|next|instead|also|still|yet|but|so|because of this|for this reason|even so|in turn|overall|together|taken together|more broadly)\b[,\s]*/i;
  const POINT = /^(this|these|that|those|such|both|it|they|its|their|the former|the latter|here)\b\s*([\p{L}'-]*)/iu;
  const VERB = /^(is|are|was|were|be|has|have|had|do|does|did|can|could|may|might|must|will|would|should|shows?|showed|suggests?|suggested|indicates?|indicated|means?|meant|implies|imply|implied|makes?|made|leads?|led|confirms?|confirmed|demonstrates?|demonstrated|allows?|allowed|explains?|explained|causes?|caused|helps?|helped|gives?|gave|agrees?|agreed|supports?|supported|proves?|proved|happens?|happened|occurs?|occurred|creates?|created|leaves?|left|highlights?|highlighted|reveals?|revealed|produces?|produced|requires?|required|prevents?|prevented|reduces?|reduced|increases?|increased|remains?|remained|becomes?|became|raises?|raised|poses?|posed|drives?|drove|limits?|limited|reflects?|reflected|challenges?|challenged|contradicts?|contradicted|complicates?|complicated|underscores?|underscored|illustrates?|illustrated|motivates?|motivated|warrants?|warranted|yields?|yielded|triggers?|triggered|accelerates?|accelerated|alters?|altered|affects?|affected|depends?|depended|differs?|differed|varies?|varied|compares?|compared|follows?|followed|stems?|stemmed|arises?|arose|tends?|tended|appears?|appeared|seems?|seemed|fails?|failed|lacks?|lacked|needs?|needed|enables?|enabled|ensures?|ensured|provides?|provided|offers?|offered|presents?|presented|represents?|represented|also|not|therefore|clearly|often|usually|rarely|never|still|only|further)$/i;

  const CONNECT_ID = /^(namun|akan tetapi|tetapi|oleh karena itu|oleh sebab itu|dengan demikian|sehingga|akibatnya|selain itu|di samping itu|lebih lanjut|selanjutnya|kemudian|sementara itu|meskipun demikian|walaupun demikian|sebaliknya|di sisi lain|sebagai contoh|misalnya|contohnya|demikian pula|serupa dengan itu|akhirnya|pertama|kedua|ketiga|karena itu|sebab itu|secara keseluruhan|secara umum|secara lebih luas)\b[,\s]*/i;
  const POINT_ID = /^(hal ini|hal tersebut|kondisi ini|fenomena ini|hasil ini|temuan ini|data ini|metode ini|pendekatan ini|ini|itu|tersebut|keduanya|mereka|di sini)\b\s*([\p{L}'-]*)/iu;
  const VERB_ID = /^(adalah|ialah|merupakan|menunjukkan|mengindikasikan|membuktikan|menyebabkan|mengakibatkan|menjelaskan|menggambarkan|menandakan|menciptakan|menimbulkan|memengaruhi|mempengaruhi|berarti|terjadi|muncul|dapat|bisa|akan|telah|sudah|tidak|belum|juga|sangat|lebih|tetap|menjadi|membuat|memberikan|memerlukan|membutuhkan|menghasilkan|mengurangi|meningkatkan|membatasi|mendorong|memicu|berbeda|bergantung|berasal|mencerminkan|memperlihatkan|memungkinkan|memastikan|menawarkan)$/i;

  const uniq = a => [...new Set(a)];
  const carried = (a, b, synonyms = [], lang = 'en') => {
    const A = terms(a, lang);
    return uniq(terms(b, lang).filter(w => A.some(x => kin(x, w, synonyms, lang))));
  };

  // How sentence b is attached to sentence a. state: holds | check | cut
  const join = (a, b, synonyms = [], lang = 'en') => {
    const isId = lang === 'id', shared = carried(a, b, synonyms, lang), all = words(b);
    const conn = isId ? CONNECT_ID : CONNECT, ptr = isId ? POINT_ID : POINT, vb = isId ? VERB_ID : VERB;
    const cue = (b.match(conn) || [''])[0].replace(/[,\s]+$/, '');
    const rest = b.replace(conn, '');
    const early = shared.filter(w => all.indexOf(w) < Math.max(7, Math.ceil(all.length * 0.45)));
    if (early.length) return { state: 'holds', words: shared, note: `Picks up ${list(early)}.` };
    const p = rest.match(ptr);
    if (p) {
      const pointer = p[1].toLowerCase(), noun = p[2];
      if ((isId ? /^(ini|itu)$/ : /^(this|these|that|those)$/).test(pointer) && (!noun || vb.test(noun)))
        return { state: 'check', words: shared, note: isId ? `“${p[1]}” stands alone. Ini apa? Add the noun (e.g. “Temuan ini …”).` : `“${p[1]}” stands alone. ${/^th(is|at)$/.test(pointer) ? 'This what?' : 'These what?'} Add the noun.` };
      return { state: 'holds', words: shared, note: `Points back with “${(p[1] + ' ' + noun).trim()}”.` };
    }
    if (shared.length) return { state: 'check', words: shared, note: `${list(shared, true)} comes late. Try moving it to the front of the sentence.` };
    if (cue) return { state: 'check', words: [], note: `“${cue}” promises a link, but no word is carried over.` };
    return { state: 'cut', words: [], note: 'Hard cut. Nothing from the sentence before is picked up.' };
  };

  const list = (a, cap) => {
    const s = a.slice(0, 3).map(w => `“${w}”`);
    return s.length < 2 ? s.join('') : s.slice(0, -1).join(', ') + ' and ' + s[s.length - 1];
  };

  const SIGNAL = {
    but: /\b(but|however|yet|although|though|whereas|while|despite|unlike|in contrast|by contrast|even so|nevertheless|nonetheless|instead|rarely|not|no|few|little)\b/i,
    so: /\b(so|therefore|thus|hence|consequently|as a result|for this reason|this means|accordingly)\b/i,
    why: /\b(because|since|due to|explains?|explained|reason|caused?|owing to|results? from)\b/i,
    eg: /\b(for example|for instance|such as|in particular|one case|specifically|in our case|consider)\b/i,
    add: /\b(also|in addition|moreover|furthermore|similarly|likewise|another|second|besides|both|too)\b/i,
    then: /\b(then|next|after|once|first|second|finally|before|following)\b/i,
    wide: /\b(overall|together|more broadly|in general|beyond|these (results|findings)|taken together|in sum)\b/i
  };

  const SIGNAL_ID = {
    but: /\b(namun|tetapi|tapi|akan tetapi|meskipun|walaupun|kendati|sedangkan|sebaliknya|di sisi lain|berbeda dengan|tidak|bukan|belum|jarang|sedikit)\b/i,
    so: /\b(sehingga|oleh karena itu|oleh sebab itu|karena itu|dengan demikian|maka|akibatnya|dampaknya|hasilnya)\b/i,
    why: /\b(karena|sebab|disebabkan|diakibatkan|faktor|alasan|dipicu|berasal dari|akibat)\b/i,
    eg: /\b(misalnya|contohnya|sebagai contoh|seperti|antara lain|khususnya|dalam kasus|salah satu)\b/i,
    add: /\b(selain itu|di samping itu|juga|pula|serta|lebih lanjut|demikian pula|serupa|kedua|tambahan)\b/i,
    then: /\b(kemudian|selanjutnya|setelah itu|berikutnya|tahap selanjutnya|pertama|kedua|akhirnya|sebelumnya)\b/i,
    wide: /\b(secara keseluruhan|secara umum|secara lebih luas|dengan demikian|secara garis besar|temuan ini|hasil-hasil ini|ringkasnya|singkatnya)\b/i
  };

  // How paragraph b is attached to paragraph a, given the planned relation.
  const seam = (a, b, rel, synonyms = [], lang = 'en') => {
    const A = sentences(a), B = sentences(b), sig = lang === 'id' ? SIGNAL_ID : SIGNAL;
    if (!A.length || !B.length) return { state: 'empty', words: [], note: !B.length ? 'The next paragraph is not written yet.' : 'This paragraph is not written yet.' };
    const first = B[0];
    let r = join(A.slice(-2).join(' '), first, synonyms, lang);
    if (r.state === 'cut' || (r.state === 'check' && !r.words.length)) {
      const far = carried(a, first, synonyms, lang);
      if (far.length) r = { state: 'check', words: far, note: `Picks up ${list(far)} from earlier in the paragraph, not from its end.` };
      else if (r.state === 'cut') r = { ...r, note: 'Hard cut. The new paragraph picks up nothing from the one before.' };
    }
    if (rel && sig[rel] && !sig[rel].test(first))
      r = { ...r, state: r.state === 'holds' ? 'check' : r.state, note: r.note + ' The first sentence does not yet signal the relation you planned.', unsignalled: true };
    return r;
  };

  // Numbered citations: [3], [2, 5], [4–6].
  const BRACKET = /\[(\d{1,3}(?:\s*[-–—,;]\s*\d{1,3})*)\]/g;
  const bracketNums = t => {
    const out = [];
    for (const m of String(t).matchAll(BRACKET)) for (const part of m[1].split(/\s*[,;]\s*/)) {
      const [a, b] = part.split(/\s*[-–—]\s*/).map(Number);
      if (b > a && b - a < 80) for (let i = a; i <= b; i++) out.push(i); else out.push(a);
    }
    return uniq(out).filter(n => n > 0);
  };

  // Numbers that carry meaning: citations, years, figure numbers, Quarto cross-refs/citekeys and names like Sentinel-1 are left out.
  const numbers = t => {
    const s = String(t).replace(/−/g, '-')
      .replace(/\([^()]*\b(19|20)\d\d[a-z]?\b[^()]*\)/g, m => /\p{Lu}/u.test(m) ? ' ' : m)
      .replace(/\[@[^\]]+\]/g, ' ')
      .replace(BRACKET, ' ')
      .replace(/@(?:fig|tbl|eq|sec|lst)-[\w-]+/gi, ' ')
      .replace(/@[a-zA-Z][\w:-]*\d[\w:-]*/g, ' ')
      .replace(/\b(fig(ure)?s?|tables?|gambar|gbr|tabel|persamaan|eqs?|equations?|sections?|bagian|step|chapter|bab)\.?\s*\d+/gi, ' ');
    return uniq((s.match(/(?<![\p{L}\p{N}.-])-?\d+(?:[.,\u202f\u00a0 ]\d{3}(?!\d))*(?:\.\d+)?/gu) || [])
      .map(n => n.replace(/[,\s\u202f\u00a0]/g, '')).filter(n => !/^(19|20)\d\d$/.test(n)));
  };

  // Longest run of words shared with a source, ignoring anything already in quotation marks.
  const overlap = (draft, source, min = 7) => {
    const d = words(String(draft).replace(/["“][^"”]*["”]/g, ' | ')), s = words(source);
    let best = 0, end = 0;
    let prev = new Array(s.length + 1).fill(0);
    for (let i = 1; i <= d.length; i++) {
      const row = new Array(s.length + 1).fill(0);
      for (let j = 1; j <= s.length; j++) if (d[i - 1] === s[j - 1]) {
        row[j] = prev[j - 1] + 1;
        if (row[j] > best) { best = row[j]; end = i; }
      }
      prev = row;
    }
    return best >= min ? d.slice(end - best, end).join(' ') : '';
  };

  const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const surname = cite => {
    const s = String(cite || '').trim();
    const m = s.match(/(?:(?:de|del|della|der|di|du|la|le|van|von|al|el|bin|binti)\s+)*\p{Lu}[\p{L}'’-]+/u) || s.match(/\p{L}[\p{L}'’-]+/u);
    return m ? m[0] : '';
  };
  // Checks whether a citation (e.g. "Park 2020", "Okoro and Lind 2020", or Quarto "@park2020...") appears in draft without false-matching common words like "park".
  const cited = (draft, cite) => {
    const who = surname(cite), text = String(draft || ''), num = String(cite || '').trim().match(/^\[(\d{1,3})\]$/);
    if (num) return bracketNums(text).includes(+num[1]);
    if (!who) return false;
    const yr = (String(cite).match(/\b(1[5-9]|20)\d\d\b/) || [''])[0], name = escRe(who);
    const keyStem = escRe(who.replace(/[^\p{L}\p{N}]/gu, ''));
    if (keyStem && new RegExp(`@${keyStem}[\\w-]*${yr}`, 'iu').test(text)) return true;
    if (yr) return new RegExp(`(?<![\\p{L}])${name}(?![\\p{L}])[^\\n;]{0,45}\\b${yr}[a-z]?\\b`, 'u').test(text)
      || new RegExp(`\\([^()\\n]*?(?<![\\p{L}])${name}(?![\\p{L}])[^()\\n]{0,45}\\b${yr}[a-z]?\\b[^()\\n]*?\\)`, 'iu').test(text);
    return new RegExp(`(?<![\\p{L}])${name}(?![\\p{L}])`, 'u').test(text);
  };

  const HABITS = [
    [/\balthough\b[^.;]*,\s*but\b/i, '“Although … but” doubles the contrast. Keep one of them.'],
    [/\bbecause\b[^.;]*,\s*so\b/i, '“Because … so” doubles the cause. Keep one of them.'],
    [/\bdespite of\b/i, 'Write “despite” or “in spite of”.'],
    [/\bdiscuss(es|ed)? about\b/i, '“Discuss” takes no “about”.'],
    [/\bin the other hand\b/i, 'Write “on the other hand”.'],
    [/\bconsists? from\b/i, 'Write “consists of”.'],
    [/\b(informations|researches|datas|equipments|evidences|literatures)\b/i, 'This noun has no plural form: information, research, data, equipment, evidence, literature.'],
    [/\b(results|data|figures|values|rates|studies)\s+(shows|indicates|suggests|is|was|has)\b/i, 'Plural subject with a singular verb.'],
    [/\b(result|figure|value|rate|study)\s+(show|indicate|suggest|are|were|have)\b/i, 'Singular subject with a plural verb.'],
    [/\bthis\s+(results|values|rates|studies|figures|areas|methods)\b/i, '“This” with a plural noun. Write “these”.'],
    [/\bthese\s+(result|value|rate|study|figure|area|method)\b/i, '“These” with a singular noun. Write “this”.'],
    [/\b(can|could) be able to\b/i, 'Use “can” or “is able to”, not both.'],
    [/\bmore (better|higher|lower|faster|larger|smaller|easier)\b/i, 'Drop “more”: the word is already comparative.'],
    [/\baccording to\b[^.]*,\s*(it )?(shows?|stated?|said|says)\b/i, 'After “according to X”, state the fact directly.']
  ];

  const HABITS_ID = [
    [/\b(meskipun|walaupun|kendati)\b[^.;]*,\s*(tetapi|namun|tapi)\b/i, '“Meskipun/walaupun … tetapi/namun” menggandakan pertentangan. Pilih salah satu.'],
    [/\b(karena|sebab)\b[^.;]*,\s*(sehingga|maka)\b/i, '“Karena … sehingga/maka” menggandakan sebab-akibat. Pilih salah satu.'],
    [/\bdi\s*mana\b/i, 'Hindari “di mana” sebagai kata hubung; gunakan “yang”, “tempat”, atau ubah susunan kalimat.'],
    [/\b(diatas|dibawah|didalam|diluar|disini|disana|disamping|dibagian)\b/i, 'Kata depan “di” penunjuk tempat ditulis terpisah (di atas, di bawah, di dalam, di luar, di sini, di samping).'],
    [/\b(analisa|hipotesa|sintesa|metoda|sistim|aktifitas|kwalitas|kwantitas|resiko|praktek|obyek|subyek|tehnik|frekwensi|jadual|effektif|propinsi|standart|karna)\b/i, 'Bentuk tidak baku (KBBI): gunakan analisis, hipotesis, metode, sistem, aktivitas, kualitas, risiko, praktik, objek, subjek, teknik, frekuensi, jadwal, efektif, provinsi, standar, atau karena.'],
    [/\b(sangat|amat)\s+\p{L}+\s+sekali\b/iu, 'Pleonasme (“sangat … sekali”). Pilih salah satu.'],
    [/\b(para|banyak|beberapa|berbagai|semua|seluruh)\s+(\p{L}+)-\2\b/iu, 'Bentuk jamak ganda (“banyak/para/beberapa …-…”). Cukup gunakan bentuk tunggal setelah kata bilangan.'],
    [/\b(agar supaya|demi untuk)\b/i, 'Kata hubung ganda (“agar supaya” / “demi untuk”). Pilih salah satu.'],
    [/\b(membahas|menjelaskan|menguraikan)\s+tentang\b/i, 'Kata kerja transitif ini tidak perlu diikuti “tentang”.']
  ];

  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

  // Everything worth a look inside one card. slips: [{kind,text,cite}]
  const checks = (draft, slips, needs = [], lang = 'en') => {
    const out = [], S = sentences(draft), habits = lang === 'id' ? HABITS_ID : HABITS, conn = lang === 'id' ? CONNECT_ID : CONNECT;
    if (!S.length) return out;
    if (slips.length) {
      const evidence = numbers(slips.map(s => s.text).join(' \n '));
      const loose = numbers(draft).filter(n => !evidence.includes(n));
      if (loose.length) out.push({ type: 'Number', note: `${loose.join(', ')} ${loose.length > 1 ? 'are' : 'is'} in the text but on no slip in this card.` });
    }
    for (const s of slips.filter(s => s.kind === 'source')) {
      const who = surname(s.cite), o = s.own ? '' : overlap(draft, s.text);
      if (who && !cited(draft, s.cite)) out.push({ type: 'Citation', note: `${s.cite} is on this card but is not cited.` });
      if (o) out.push({ type: 'Too close', note: `“${o}” is word for word from ${s.cite || 'a source'}. Quote it or rewrite it.` });
    }
    const have = new Set(slips.map(s => s.kind)), miss = needs.filter(k => !have.has(k));
    if (miss.length) out.push({ type: 'Evidence', note: `This kind of paragraph usually needs a slip marked ${miss.join(' and ')}.` });
    for (const [re, note] of habits) { const m = draft.match(re); if (m) out.push({ type: 'Grammar', note, at: m[0].length > 60 ? m[0].slice(0, 57) + '…' : m[0] }); }
    S.forEach((s, i) => { const n = words(s).length; if (n > 35) out.push({ type: 'Length', note: `Sentence ${i + 1} has ${plural(n, 'word')}. Consider cutting it in two.` }); });
    const cues = S.map(s => (s.match(conn) || [])[1]?.toLowerCase());
    cues.forEach((c, i) => { if (c && c === cues[i - 1]) out.push({ type: 'Repeats', note: `Two sentences in a row start with “${c}”.` }); });
    return out;
  };

  // What a rewrite added or lost, so that it can be checked before it is used.
  const drift = (before, after) => {
    const a = numbers(before), b = numbers(after), cites = t => uniq([
      ...(String(t).match(/\p{Lu}[\p{L}'’-]+(?: (?:and|dan) \p{Lu}[\p{L}'’-]+| (?:et al|dkk)\.?)?,? \(?(?:19|20)\d\d[a-z]?/gu) || []).map(c => c.replace(/[,(]/g, '')),
      ...(String(t).match(/@(?!fig-|tbl-|eq-|sec-|lst-)[a-zA-Z][\w:-]*\d[\w:-]*/gi) || [])
    ]);
    const c = cites(before), d = cites(after), out = [];
    const say = (x, t) => x.length && out.push(`${t}: ${x.join(', ')}`);
    say(b.filter(n => !a.includes(n)), 'New number'); say(a.filter(n => !b.includes(n)), 'Lost number');
    say(d.filter(n => !c.includes(n)), 'New citation'); say(c.filter(n => !d.includes(n)), 'Lost citation');
    return out;
  };

  // Word-level diff between two versions of a paragraph.
  const diff = (before, after) => {
    const A = String(before || '').match(/\S+|\s+/g) || [], B = String(after || '').match(/\S+|\s+/g) || [];
    const m = A.length, n = B.length;
    const dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));
    for (let i = m - 1; i >= 0; i--)
      for (let j = n - 1; j >= 0; j--)
        dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    const out = [], push = (type, text) => { if (out.length && out.at(-1).type === type) out.at(-1).text += text; else out.push({ type, text }); };
    let i = 0, j = 0;
    while (i < m && j < n) {
      if (A[i] === B[j]) { push('same', A[i]); i++; j++; }
      else if (dp[i + 1][j] >= dp[i][j + 1]) { push('del', A[i]); i++; }
      else { push('add', B[j]); j++; }
    }
    while (i < m) push('del', A[i++]);
    while (j < n) push('add', B[j++]);
    return out;
  };

  // Turns an existing Markdown or plain-text draft into sections and paragraph cards.
  const STD_SEC = /^(abstract|abstrak|introduction|pendahuluan|background|latar belakang|literature review|tinjauan pustaka|materials? and methods?|data and methods?|bahan dan metode|data dan metode|metode(?: penelitian)?|metodologi|methods?|methodology|results?|hasil|results? and discussion|hasil dan pembahasan|discussion|pembahasan|limitations?|keterbatasan|conclusions?|kesimpulan|simpulan|acknowledg(?:e)?ments?|ucapan terima kasih)$/i;
  const guessMove = sec => {
    const s = String(sec || '').toLowerCase();
    if (/\b(data|method|material|metode|metodologi|bahan)/.test(s)) return 'method';
    if (/\b(result|hasil)/.test(s)) return 'result';
    if (/\b(limit|keterbatasan)/.test(s)) return 'limit';
    if (/\b(discussion|pembahasan)/.test(s)) return 'meaning';
    if (/\b(conclusion|kesimpulan|simpulan)/.test(s)) return 'end';
    return '';
  };
  const REF_SEC = /^(references?(?: cited)?|reference list|bibliography|works cited|literature cited|daftar pustaka|pustaka|referensi|daftar referensi|daftar rujukan|rujukan)$/i;
  const NAME = "(?:(?:de|del|della|der|di|du|la|le|van|von|al|el|bin|binti)\\s+)*\\p{Lu}[\\p{L}'’-]+";
  const YEAR = '(?:1[5-9]|20)\\d\\d[a-z]?';
  const YEAR_RE = new RegExp(`\\b${YEAR}\\b`);
  // A heading without its number or final colon: "2.1 Study area:" is "Study area".
  const bare = h => h.replace(/^(?:\d+(?:\.\d+)*\.?|[IVXLC]+\.)\s+/, '').replace(/[:.]\s*$/, '').trim();
  const entryStart = l => /^(?:\[\d{1,3}\]|\d{1,3}[.)])\s/.test(l);
  const parseDraft = text => {
    const blocks = String(text || '').replace(/\r\n?/g, '\n').trim().split(/\n\s*\n+/).map(b => b.split('\n').map(l => l.trim()).filter(Boolean)).filter(b => b.length);
    let title = '', inRefs = false;
    const sections = [], refs = [];
    const cur = name => { if (!sections.length || name) sections.push({ name: name || 'Draft', cards: [] }); return sections.at(-1); };
    const addCard = (sec, draft) => sec.cards.push({ draft, move: guessMove(sec.name) });
    // One reference per line, or per numbered item. A line that only continues the one before is joined to it.
    const addRefs = lines => {
      const numbered = lines.some(entryStart); let e = '';
      for (const l of lines) {
        if (e && (numbered ? entryStart(l) : YEAR_RE.test(e) && /^(?:\p{Lu}|(?:de|van|von|al)[ -])/u.test(l))) { refs.push(e); e = l; }
        else e = e ? e + ' ' + l : l;
      }
      if (e) refs.push(e);
    };
    for (const lines of blocks) {
      const md = lines[0].match(/^(#{1,6})\s+(.+)$/), plain = !md && (STD_SEC.test(bare(lines[0])) || REF_SEC.test(bare(lines[0])));
      const rest = lines.slice(md || plain ? 1 : 0);
      if (md || plain) {
        const name = md ? bare(md[2]) || md[2].trim() : bare(lines[0]);
        if (md && md[1] === '#' && !title && !sections.length && !REF_SEC.test(name)) title = md[2].trim();
        else { inRefs = REF_SEC.test(name); if (!inRefs) cur(name); }
      }
      if (!rest.length) continue;
      if (inRefs) addRefs(rest); else addCard(cur(), rest.join(' ').replace(/\s+/g, ' ').trim());
    }
    return { title, sections: sections.filter(s => s.cards.length), refs };
  };

  /* ---------- taking an existing draft apart: which sources and results each paragraph was built from ---------- */
  const DOI_RE = /\b10\.\d{4,9}\/[^\s"<>]+/g;
  const dois = text => uniq((String(text || '').match(DOI_RE) || []).map(d => {
    d = d.replace(/&amp;/g, '&');
    for (;;) { // punctuation that belongs to the sentence, not to the DOI
      const c = d.at(-1), n = x => d.split(x).length - 1;
      if (/[.,;:'’”]/.test(c) || (c === ')' && n(')') > n('(')) || (c === ']' && n(']') > n('[')) || (c === '}' && n('}') > n('{'))) d = d.slice(0, -1); else break;
    }
    return d.toLowerCase();
  }).filter(d => d.length > 8));

  // Capitalised words that open a sentence or a date and are not authors.
  const NOT_NAMES = new Set(`january february march april may june july august september october november december januari februari maret mei juni juli agustus oktober desember
    see around circa early late mid year tahun pada sejak hingga sampai period periode version versi vol copyright recently later earlier similarly previously notably indeed
    spring summer autumn fall winter equation eq persamaan section bagian chapter bab appendix lampiran supplementary`.split(/\s+/));
  const notName = n => { const w = n.toLowerCase(); return STOP.has(w) || STOP_ID.has(w) || NOT_NAMES.has(w); };
  const AUTH = `${NAME}(?:(?:,\\s+${NAME})+,\\s+(?:and|dan|&)\\s+${NAME}|\\s+(?:and|dan|&)\\s+${NAME}|,?\\s+(?:et al|dkk)\\.?)?`;
  const IN_PAREN = new RegExp(`(${AUTH}),?\\s+(${YEAR}(?:\\s*,\\s*${YEAR})*)`, 'gu');
  const IN_TEXT = new RegExp(`(${AUTH})\\s+\\((${YEAR}(?:\\s*[,;]\\s*${YEAR})*)`, 'gu');
  const QUARTO = /(?<![\w.])@((?!fig-|tbl-|eq-|sec-|lst-)[a-zA-Z][\w:-]*\d[\w:-]*)/gi;
  // Every citation in a piece of text: (Okoro and Lind, 2020), Park et al. (2019), [3], [4–6], [@key].
  const citesIn = text => {
    const t = String(text || ''), out = new Map();
    const add = (m, years) => {
      const local = /\s(?:dan|dkk)\b/.test(m), etal = /\s(?:et al|dkk)\.?$/.test(m);
      let names = m.replace(/,?\s+(?:et al|dkk)\.?$/, '').split(/\s*,\s*|\s+(?:and|dan|&)\s+/).map(n => n.trim().replace(/['’]s$/, '')).filter(Boolean);
      while (names.length > 1 && notName(names[0])) names.shift();
      if (!names.length || notName(names[0])) return;
      const who = names.length > 2 || etal ? `${names[0]} ${local ? 'dkk.' : 'et al.'}` : names.join(local ? ' dan ' : ' and ');
      for (const year of years.split(/\s*[,;]\s*/)) { const label = `${who} ${year}`; if (!out.has(label)) out.set(label, { label, who: names[0], year }); }
    };
    for (const g of t.matchAll(/\(([^()]*)\)/g)) for (const item of g[1].split(';')) for (const m of item.matchAll(IN_PAREN)) add(m[1], m[2]);
    for (const m of t.matchAll(IN_TEXT)) add(m[1], m[2]);
    for (const n of bracketNums(t)) out.set(`[${n}]`, { label: `[${n}]`, n });
    for (const m of t.matchAll(QUARTO)) out.set('@' + m[1], { label: '@' + m[1], key: m[1] });
    return [...out.values()];
  };

  const refOf = (raw, i) => {
    const m = raw.match(/^(?:\[(\d{1,3})\]|(\d{1,3})[.)])\s+/), body = m ? raw.slice(m[0].length) : raw, doi = dois(body)[0] || '';
    const plain = body.replace(/https?:\/\/\S+/g, ' ').replace(DOI_RE, ' ');
    const who = (plain.match(new RegExp(NAME, 'u')) || [''])[0].replace(/['’]s$/, '');
    const paren = plain.match(new RegExp(`\\((${YEAR})\\)`)), yrs = plain.match(new RegExp(`\\b${YEAR}\\b`, 'g')) || [];
    return { raw: body, n: m ? +(m[1] || m[2]) : i + 1, doi, who, year: (paren ? paren[1] : m ? yrs.at(-1) : yrs[0]) || '' };
  };
  const lastWord = w => String(w || '').toLowerCase().split(/\s+/).at(-1);
  // The entry of the reference list that a citation points to: same first author and year, or same number.
  const entryFor = (c, refs) => {
    if (c.n) return refs.find(r => r.n === c.n);
    if (!c.who) return undefined;
    const yr = c.year.slice(0, 4), who = lastWord(c.who), has = (r, y) => new RegExp(`\\b${y}\\b`).test(r.raw);
    const mine = refs.filter(r => lastWord(r.who) === who);
    return mine.find(r => has(r, c.year)) || mine.find(r => has(r, yr))
      || refs.find(r => has(r, yr) && new RegExp(`(?<![\\p{L}])${escRe(c.who)}(?![\\p{L}])`, 'iu').test(r.raw.split(new RegExp(`\\b${yr}`))[0]));
  };

  const ID_MARK = new Set('yang dan dengan untuk pada dari ini itu adalah dalam tidak oleh sebagai atau tersebut karena di ke juga telah akan dapat lebih secara belum sudah'.split(' '));
  const EN_MARK = new Set('the of and is in to that with for was are this by from a an as on at be were has have which it we'.split(' '));
  const guessLang = t => { let id = 0, en = 0; for (const w of words(t).slice(0, 4000)) { if (ID_MARK.has(w)) id++; else if (EN_MARK.has(w)) en++; } return id > en ? 'id' : 'en'; };

  const FIGURE = /\b(?:fig(?:ure)?s?\.?|tables?|gambar|gbr\.?|tabel)\s*\d+/i;
  const AIM = /\b(this (study|paper|work|article|research)|in this (study|paper|work|article)|we (aim|propose|present|investigate|examine|develop|ask)|the (aim|objective|purpose|goal) of|penelitian ini|studi ini|makalah ini|artikel ini|kajian ini|tujuan (penelitian|studi|kajian))\b/i;
  const GAP = /\b(few|little|no (study|studies|research|attention|work)|not (yet )?been|remains? (unclear|unknown|limited|poorly|unexplored)|lack(s|ing)?|rarely|scarce|unclear|unknown|gap|belum (ada|banyak|pernah|diketahui|dikaji|diteliti)|masih (terbatas|jarang|sedikit|minim)|jarang|kesenjangan)\b/i;
  const LIMIT = /\b(limitations?|cannot (show|tell|resolve|distinguish)|could not|caveat|keterbatasan|tidak dapat (menunjukkan|membedakan))\b/i;
  const OPENS = [
    ['but', /^(however|nevertheless|nonetheless|in contrast|by contrast|on the other hand|yet|but|even so|instead|still|namun|akan tetapi|tetapi|meskipun demikian|walaupun demikian|sebaliknya|di sisi lain)\b/i],
    ['so', /^(therefore|thus|hence|consequently|as a result|for this reason|because of this|oleh karena itu|oleh sebab itu|dengan demikian|akibatnya|karena itu|sebab itu)\b/i],
    ['add', /^(moreover|furthermore|in addition|additionally|similarly|likewise|also|selain itu|di samping itu|lebih lanjut|demikian pula|serupa dengan itu)\b/i],
    ['eg', /^(for example|for instance|sebagai contoh|misalnya|contohnya)\b/i],
    ['then', /^(then|next|finally|meanwhile|selanjutnya|kemudian|sementara itu|akhirnya)\b/i],
    ['wide', /^(overall|together|taken together|more broadly|in sum|secara keseluruhan|secara umum|secara lebih luas)\b/i]
  ];
  // A guess at the job of a paragraph, from its section and its wording. The author can change it.
  const jobOf = (sec, i, draft, nCites, was) => {
    const s = String(sec || '').toLowerCase();
    if (/\b(introduction|pendahuluan|background|latar belakang)\b/.test(s)) return AIM.test(draft) ? 'aim' : GAP.test(draft) && i ? 'gap' : !i ? 'why' : nCites > 1 ? 'known' : '';
    if (/\b(discussion|pembahasan)\b/.test(s) && !/\b(result|hasil)/.test(s)) return LIMIT.test(draft) ? 'limit' : nCites > 1 ? 'compare' : 'meaning';
    return was;
  };
  // Returns the board that the draft implies: paragraphs as cards, each with the sources it cites and the results it
  // reports, the reference list matched to the citations, and what does not match.
  const takeApart = (text, lang) => {
    const p = parseDraft(text), refs = p.refs.map(refOf), missing = new Set(), labels = new Set();
    let results = 0, paragraphs = 0;
    lang ||= guessLang(p.sections.flatMap(s => s.cards.map(c => c.draft)).join(' ')); // the reference list says nothing about the language of the paper
    const sections = p.sections.map(sec => ({ name: sec.name, cards: sec.cards.map((c, i) => {
      const by = new Map(), slips = []; paragraphs++;
      const move = jobOf(sec.name, i, c.draft, citesIn(c.draft).filter(x => !x.n || refs.length).length, c.move);
      for (const s of sentences(c.draft)) {
        const cs = citesIn(s);
        for (const x of cs) { if (!by.has(x.label)) by.set(x.label, { ...x, said: [] }); by.get(x.label).said.push(s); }
        if (!cs.length && (numbers(s).length || FIGURE.test(s))) { results++; slips.push({ kind: 'result', mine: s, cite: '', ref: -1, note: ['why', 'known', 'gap'].includes(move) ? 'No source is cited for this number.' : '' }); }
      }
      const sources = [...by.values()].map(x => {
        const r = entryFor(x, refs), ref = r ? refs.indexOf(r) : -1; labels.add(x.label);
        if (r) r.cited = true; else if (refs.length) missing.add(x.label);
        return { kind: 'source', mine: x.said.join(' '), cite: x.label, ref, note: !r && refs.length ? 'No entry for this in the reference list.' : '' };
      });
      // The author's own step in the argument: the gap or the aim (an idea), or what a result means (an analysis).
      const own = { gap: ['idea', GAP], aim: ['idea', AIM], meaning: ['analysis'], limit: ['analysis', LIMIT] }[move];
      if (own) {
        const free = sentences(c.draft).filter(s => !citesIn(s).length && !numbers(s).length && !FIGURE.test(s)), s = (own[1] && free.find(x => own[1].test(x))) || free[0];
        if (s) slips.push({ kind: own[0], mine: s, cite: '', ref: -1, note: '' });
      }
      return { draft: c.draft, move, bridge: '', slips: [...sources, ...slips] };
    }) }));
    // The relation to the next paragraph, when its first word announces one.
    sections.forEach(sec => sec.cards.forEach((c, i) => { const first = sentences(sec.cards[i + 1]?.draft || '')[0] || ''; c.bridge = (OPENS.find(([, re]) => re.test(first)) || [''])[0]; }));
    refs.forEach(r => { r.cited = !!r.cited; r.cite = r.who ? `${r.who} ${r.year || 'n.d.'}` : `[${r.n}]`; });
    return { title: p.title, lang, sections, refs, report: { paragraphs, sections: sections.length, sources: labels.size, results, list: refs.length, missing: [...missing], unused: refs.filter(r => !r.cited).map(r => r.cite), withDoi: refs.filter(r => r.doi).length } };
  };

  /* ---------- Word files: a .docx is a zip with the text in word/document.xml ---------- */
  const unxml = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&amp;/g, '&');
  const docxText = xml => {
    let x = xml.replace(/<mc:Fallback>[\s\S]*?<\/mc:Fallback>/g, '');
    for (let was = ''; was !== x;) { was = x; x = x.replace(/<w:tbl>(?:(?!<w:tbl>)[\s\S])*?<\/w:tbl>/g, ''); } // tables are not paragraphs of prose
    const out = [];
    for (const m of x.matchAll(/<w:p(?:\s[^>]*)?>([\s\S]*?)<\/w:p>/g)) {
      const t = unxml([...m[1].matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<w:(tab|br|cr)\b[^>]*\/>|<w:noBreakHyphen\/>/g)].map(k => k[1] ?? (k[2] ? ' ' : '-')).join('')).replace(/\s+/g, ' ').trim();
      if (!t) continue;
      const style = (m[1].match(/<w:pStyle w:val="([^"]+)"/) || ['', ''])[1], level = m[1].match(/<w:outlineLvl w:val="(\d)"/);
      const head = /^(?:heading|judul|berschrift|titre|ttulo|titolo|kop|rubrik)\s*[1-6]$/i.test(style) || level;
      out.push(/^(?:title|judul)$/i.test(style) ? '# ' + t : head ? '## ' + t : t);
    }
    return out.join('\n\n');
  };
  const docx = async bytes => {
    const u = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), v = new DataView(u.buffer, u.byteOffset, u.byteLength), td = new TextDecoder();
    let e = u.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('not a Word file');
    let p = v.getUint32(e + 16, true);
    for (let i = v.getUint16(e + 10, true); i > 0 && p + 46 <= u.length && v.getUint32(p, true) === 0x02014b50; i--) {
      const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), at = v.getUint32(p + 42, true);
      if (td.decode(u.subarray(p + 46, p + 46 + nl)) === 'word/document.xml') {
        const from = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), data = u.subarray(from, from + size);
        if (method === 0) return docxText(td.decode(data));
        if (method !== 8) break;
        return docxText(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text());
      }
      p += 46 + nl + xl + cl;
    }
    throw new Error('not a Word file');
  };

  return { sentences, words, terms, carried, kin, join, seam, numbers, overlap, cited, checks, drift, diff, parseDraft, takeApart, citesIn, dois, docx, guessLang };
})();
if (typeof module !== 'undefined') module.exports = Flow;
