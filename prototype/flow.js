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

  // Same word family: equal stems, a long shared beginning (subside / subsidence), or same synonym group.
  const kinBase = (a, b) => {
    const x = base(a), y = base(b);
    if (x === y) return true;
    let i = 0;
    while (i < x.length && x[i] === y[i]) i++;
    return i >= 6 && i / Math.max(x.length, y.length) >= 0.6;
  };
  const kin = (a, b, synonyms = []) => {
    if (kinBase(a, b)) return true;
    for (const g of synonyms || []) {
      const ws = g.flatMap(words);
      if (ws.some(w => kinBase(a, w)) && ws.some(w => kinBase(b, w))) return true;
    }
    return false;
  };

  const terms = t => words(t).filter(w => w.length > 2 && !STOP.has(w) && !STOP.has(stem(w)));

  const ABBR = /(?:\b(?:et al|fig|figs|eq|eqs|e\.g|i\.e|vs|cf|approx|ca|no|dr|prof|st|sec|ref|refs|tab|resp|etc)|\b[A-Z])\.$/i;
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

  const uniq = a => [...new Set(a)];
  const carried = (a, b, synonyms = []) => {
    const A = terms(a);
    return uniq(terms(b).filter(w => A.some(x => kin(x, w, synonyms))));
  };

  // How sentence b is attached to sentence a. state: holds | check | cut
  const join = (a, b, synonyms = []) => {
    const shared = carried(a, b, synonyms), all = words(b);
    const cue = (b.match(CONNECT) || [''])[0].replace(/[,\s]+$/, '');
    const rest = b.replace(CONNECT, '');
    const early = shared.filter(w => all.indexOf(w) < Math.max(7, Math.ceil(all.length * 0.45)));
    if (early.length) return { state: 'holds', words: shared, note: `Picks up ${list(early)}.` };
    const p = rest.match(POINT);
    if (p) {
      const pointer = p[1].toLowerCase(), noun = p[2];
      if (/^(this|these|that|those)$/.test(pointer) && (!noun || VERB.test(noun)))
        return { state: 'check', words: shared, note: `“${p[1]}” stands alone. ${/^th(is|at)$/.test(pointer) ? 'This what?' : 'These what?'} Add the noun.` };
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

  // How paragraph b is attached to paragraph a, given the planned relation.
  const seam = (a, b, rel, synonyms = []) => {
    const A = sentences(a), B = sentences(b);
    if (!A.length || !B.length) return { state: 'empty', words: [], note: !B.length ? 'The next paragraph is not written yet.' : 'This paragraph is not written yet.' };
    const first = B[0];
    let r = join(A.slice(-2).join(' '), first, synonyms);
    if (r.state === 'cut' || (r.state === 'check' && !r.words.length)) {
      const far = carried(a, first, synonyms);
      if (far.length) r = { state: 'check', words: far, note: `Picks up ${list(far)} from earlier in the paragraph, not from its end.` };
      else if (r.state === 'cut') r = { ...r, note: 'Hard cut. The new paragraph picks up nothing from the one before.' };
    }
    if (rel && SIGNAL[rel] && !SIGNAL[rel].test(first))
      r = { ...r, state: r.state === 'holds' ? 'check' : r.state, note: r.note + ' The first sentence does not yet signal the relation you planned.', unsignalled: true };
    return r;
  };

  // Numbers that carry meaning: citations, years, figure numbers, Quarto cross-refs/citekeys and names like Sentinel-1 are left out.
  const numbers = t => {
    const s = String(t).replace(/−/g, '-')
      .replace(/\([^()]*\b(19|20)\d\d[a-z]?\b[^()]*\)/g, m => /\p{Lu}/u.test(m) ? ' ' : m)
      .replace(/\[@[^\]]+\]/g, ' ')
      .replace(/@(?:fig|tbl|eq|sec|lst)-[\w-]+/gi, ' ')
      .replace(/@[a-zA-Z][\w:-]*\d[\w:-]*/g, ' ')
      .replace(/\b(fig(ure)?s?|tables?|eqs?|equations?|sections?|step|chapter)\.?\s*\d+/gi, ' ');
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
    const who = surname(cite), text = String(draft || '');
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

  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

  // Everything worth a look inside one card. slips: [{kind,text,cite}]
  const checks = (draft, slips, needs = []) => {
    const out = [], S = sentences(draft);
    if (!S.length) return out;
    if (slips.length) {
      const evidence = numbers(slips.map(s => s.text).join(' \n '));
      const loose = numbers(draft).filter(n => !evidence.includes(n));
      if (loose.length) out.push({ type: 'Number', note: `${loose.join(', ')} ${loose.length > 1 ? 'are' : 'is'} in the text but on no slip in this card.` });
    }
    for (const s of slips.filter(s => s.kind === 'source')) {
      const who = surname(s.cite), o = overlap(draft, s.text);
      if (who && !cited(draft, s.cite)) out.push({ type: 'Citation', note: `${s.cite} is on this card but is not cited.` });
      if (o) out.push({ type: 'Too close', note: `“${o}” is word for word from ${s.cite || 'a source'}. Quote it or rewrite it.` });
    }
    const have = new Set(slips.map(s => s.kind)), miss = needs.filter(k => !have.has(k));
    if (miss.length) out.push({ type: 'Evidence', note: `This kind of paragraph usually needs a slip marked ${miss.join(' and ')}.` });
    for (const [re, note] of HABITS) { const m = draft.match(re); if (m) out.push({ type: 'Grammar', note, at: m[0].length > 60 ? m[0].slice(0, 57) + '…' : m[0] }); }
    S.forEach((s, i) => { const n = words(s).length; if (n > 35) out.push({ type: 'Length', note: `Sentence ${i + 1} has ${plural(n, 'word')}. Consider cutting it in two.` }); });
    const cues = S.map(s => (s.match(CONNECT) || [])[1]?.toLowerCase());
    cues.forEach((c, i) => { if (c && c === cues[i - 1]) out.push({ type: 'Repeats', note: `Two sentences in a row start with “${c}”.` }); });
    return out;
  };

  // What a rewrite added or lost, so that it can be checked before it is used.
  const drift = (before, after) => {
    const a = numbers(before), b = numbers(after), cites = t => uniq([
      ...(String(t).match(/\p{Lu}[\p{L}'’-]+(?: and \p{Lu}[\p{L}'’-]+| et al\.?)?,? \(?(?:19|20)\d\d[a-z]?/gu) || []).map(c => c.replace(/[,(]/g, '')),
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
  const STD_SEC = /^(abstract|introduction|background|literature review|materials? and methods?|data and methods?|methods?|methodology|results?|results? and discussion|discussion|limitations?|conclusions?|acknowledg(?:e)?ments?)$/i;
  const guessMove = sec => {
    const s = String(sec || '').toLowerCase();
    if (/\b(data|method|material)/.test(s)) return 'method';
    if (/\bresult/.test(s)) return 'result';
    if (/\blimit/.test(s)) return 'limit';
    if (/\bdiscussion/.test(s)) return 'meaning';
    if (/\bconclusion/.test(s)) return 'end';
    return '';
  };
  const parseDraft = text => {
    const blocks = String(text || '').replace(/\r\n?/g, '\n').trim().split(/\n\s*\n+/).map(b => b.trim()).filter(Boolean);
    let title = '';
    const sections = [];
    const cur = name => { if (!sections.length || name) sections.push({ name: name || 'Draft', cards: [] }); return sections.at(-1); };
    const addCard = (sec, draft) => sec.cards.push({ draft, move: guessMove(sec.name) });
    for (const raw of blocks) {
      const lines = raw.split('\n').map(l => l.trim()).filter(Boolean);
      if (lines.length === 1) {
        const h1 = lines[0].match(/^#\s+(.+)$/);
        if (h1 && !title && !sections.length) { title = h1[1].trim(); continue; }
        const h2 = lines[0].match(/^#{2,6}\s+(.+)$/);
        if (h2) { cur(h2[1].trim()); continue; }
        if (STD_SEC.test(lines[0])) { cur(lines[0]); continue; }
      }
      // Handle a heading directly above a paragraph with a single newline
      const firstH = lines[0].match(/^#{1,6}\s+(.+)$/);
      if (lines.length > 1 && (firstH || STD_SEC.test(lines[0]))) {
        const rest = lines.slice(1).join(' ').replace(/\s+/g, ' ').trim();
        if (firstH && lines[0].startsWith('# ') && !title && !sections.length) { title = firstH[1].trim(); addCard(cur(), rest); }
        else { addCard(cur((firstH ? firstH[1] : lines[0]).trim()), rest); }
        continue;
      }
      addCard(cur(), lines.join(' ').replace(/\s+/g, ' ').trim());
    }
    return { title, sections: sections.filter(s => s.cards.length) };
  };

  return { sentences, words, terms, carried, kin, join, seam, numbers, overlap, cited, checks, drift, diff, parseDraft };
})();
if (typeof module !== 'undefined') module.exports = Flow;
