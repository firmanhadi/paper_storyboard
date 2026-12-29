// Finds a published paper by its DOI and collects an open-access copy of its PDF.
// What goes out: the DOI, or, to find a missing DOI, the reference as it is printed in a reference list. Nothing else
// from a paper is sent. This file decides what to ask for; the requests themselves are made by online.js.
const text = s => String(s ?? '').replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const enc = doi => doi.split('/').map(encodeURIComponent).join('/');
const year = (...dates) => { for (const d of dates) { const y = d?.['date-parts']?.[0]?.[0]; if (y) return String(y); } return ''; };

// "https://doi.org/10.1234/Ab.5." and "doi:10.1234/ab.5" are both 10.1234/ab.5
const tidy = input => {
  let d = (String(input ?? '').match(/\b10\.\d{4,9}\/[^\s"<>]+/) || [''])[0];
  for (;;) {
    const c = d.at(-1), n = x => d.split(x).length - 1;
    if (/[.,;:'’”]/.test(c) || (c === ')' && n(')') > n('(')) || (c === ']' && n(']') > n('['))) d = d.slice(0, -1); else break;
  }
  return d.length > 8 && d.length <= 200 ? d.toLowerCase() : '';
};
const fromCrossref = m => ({
  doi: tidy(m.DOI), title: text([].concat(m.title || [])[0]), year: year(m.issued, m.published, m['published-print'], m['published-online'], m.created),
  authors: (m.author || []).map(a => ({ last: text(a.family || a.name), first: text(a.given) })).filter(a => a.last).slice(0, 100),
  where: text([].concat(m['container-title'] || [])[0] || (m.type === 'journal-article' ? '' : m.publisher)), volume: text(m.volume), issue: text(m.issue), pages: text(m.page || m['article-number']),
  abstract: text(m.abstract).replace(/^abstract:?\s+/i, '').slice(0, 6000)
});
const fromDataCite = a => ({
  doi: tidy(a.doi), title: text(a.titles?.[0]?.title), year: String(a.publicationYear || ''),
  authors: (a.creators || []).map(c => ({ last: text(c.familyName || c.name), first: text(c.givenName) })).filter(c => c.last).slice(0, 100),
  where: text(a.container?.title || a.publisher?.name || a.publisher), volume: text(a.container?.volume), issue: text(a.container?.issue), pages: '',
  abstract: text((a.descriptions || []).find(d => d.descriptionType === 'Abstract')?.description).slice(0, 6000)
});
// The address of the PDF that a journal's own page names for indexing services.
const pdfLink = (html, base) => {
  for (const m of html.matchAll(/<meta\b[^>]*>/gi)) {
    if (!/\bname\s*=\s*["']?citation_pdf_url["'\s>]/i.test(m[0])) continue;
    const c = m[0].match(/\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
    if (c) try { return new URL(text(c[1] ?? c[2] ?? c[3]), base).href; } catch {}
  }
  return '';
};

module.exports = ({ json, grab }) => {
  const lookup = async (doi, signal) => {
    const c = await json(`https://api.crossref.org/works/${enc(doi)}`, signal);
    if (c?.message) return { ...fromCrossref(c.message), doi };
    const d = await json(`https://api.datacite.org/dois/${enc(doi)}`, signal);
    return d?.data?.attributes ? { ...fromDataCite(d.data.attributes), doi } : null;
  };
  // A reference without a DOI: ask Crossref, and accept its answer only if author, year and title all agree.
  const find = async (ref, signal) => {
    const q = String(ref || '').replace(/\s+/g, ' ').trim().slice(0, 600), low = q.toLowerCase(); if (q.length < 20) return null;
    const v = await json(`https://api.crossref.org/works?rows=3&select=DOI,title,author,issued,container-title,volume,issue,page,type,publisher,abstract&query.bibliographic=${encodeURIComponent(q)}`, signal);
    for (const m of v?.message?.items || []) {
      const r = fromCrossref(m), words = r.title.toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) || [];
      const who = r.authors[0]?.last.toLowerCase();
      if (r.doi && who && low.includes(who) && r.year && low.includes(r.year) && words.length > 1 && words.filter(w => low.includes(w)).length / words.length >= 0.7) return r;
    }
    return null;
  };
  // Open-access copies are looked for in this order: arXiv, the OpenAlex index (which holds Unpaywall's data),
  // Europe PMC, the links the publisher gave Crossref, and last the article's own page.
  const pdf = async (doi, signal) => {
    const stop = AbortSignal.any([signal, AbortSignal.timeout(300000)].filter(Boolean)), seen = new Set(); let answered = 0, failed = 0;
    const ask = async url => { try { const v = await json(url, stop); answered++; return v; } catch (e) { if (stop.aborted) throw e; failed++; return null; } };
    const from = async (url, deep = 0) => {
      if (!url || seen.has(url)) return null; seen.add(url);
      const r = await grab(url, stop); if (r) answered++;
      if (r?.pdf) return { bytes: r.pdf, from: new URL(r.url).hostname };
      return r?.html && !deep ? from(pdfLink(r.html, r.url), 1) : null;
    };
    const first = async urls => { for (const u of urls) { const v = await from(u); if (v) return v; } return null; };
    const ax = doi.match(/^10\.48550\/arxiv\.(.+)$/);
    let got = ax ? await from(`https://arxiv.org/pdf/${ax[1]}`) : null; if (got) return got;
    const oa = await ask(`https://api.openalex.org/works/doi:${enc(doi)}?select=best_oa_location,locations,open_access`), open = (oa?.locations || []).filter(l => l?.is_oa);
    got = await first([oa?.best_oa_location?.pdf_url, ...open.map(l => l.pdf_url)]); if (got) return got;
    const offline = least => { if (!answered && failed >= least) throw Object.assign(new Error('no_internet'), { status: 503, code: 'no_internet' }); };
    const pmc = await ask(`https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=${encodeURIComponent(`DOI:"${doi}"`)}&resultType=core&format=json`);
    got = await first((pmc?.resultList?.result?.[0]?.fullTextUrlList?.fullTextUrl || []).filter(u => u.documentStyle === 'pdf' && ['OA', 'F'].includes(u.availabilityCode)).map(u => u.url)); if (got) return got;
    offline(2); // two services in a row out of reach: there is no connection, so do not keep the author waiting
    const cr = await ask(`https://api.crossref.org/works/${enc(doi)}`);
    got = await first((cr?.message?.link || []).filter(l => l['content-type'] === 'application/pdf').map(l => l.URL)); if (got) return got;
    got = await first([oa?.open_access?.oa_url, ...open.map(l => l.landing_page_url), `https://doi.org/${enc(doi)}`]); if (got) return got;
    offline(1);
    return null;
  };
  return { tidy, lookup, find, pdf };
};
module.exports.tidy = tidy; module.exports.pdfLink = pdfLink;
