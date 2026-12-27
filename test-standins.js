// Stand-ins for Ollama and Zotero, used only by the tests.
const http = require('node:http'), seen = [];
const serve = (port, fn) => new Promise(ok => { const s = http.createServer((q, r) => { let t = ''; q.on('data', b => t += b); q.on('end', () => { const v = fn(q, t && JSON.parse(t)); r.writeHead(v ? 200 : 404); r.end(JSON.stringify(v ?? {})); }); }); s.listen(port, '127.0.0.1', () => ok(s)); });
const ollama = port => serve(port, (q, b) => {
  if (q.url === '/api/tags') return { models: [{ name: 'big:cloud' }, { name: 'other', remote_host: 'https://ollama.com' }, { name: 'tiny:1b' }, { name: 'gemma4:12b' }] };
  if (q.url === '/api/show') return { capabilities: b.model === 'gemma4:12b' ? ['completion', 'vision'] : ['completion'] };
  if (q.url === '/api/chat') { seen.push(b); const p = b.messages[0].content; return { done_reason: 'stop', message: { content: b.messages[0].images ? '{"original":"The delta sank 21 mm per year.","figure":false,"mine":"Delta ground dropped 21 mm yearly."}' : b.format ? '{"items":["Point one.","Point two."]}' : p.includes('MATERIAL') ? 'Floods follow sinking ground.' : 'A proposed sentence.' } }; }
});
const item = (key, data) => ({ key, data });
const zotero = port => serve(port, q => {
  if (q.url.startsWith('/api/users/0/collections/CCCC1111/items/top')) return [item('AAAA1111', { itemType: 'journalArticle', title: 'Radar & ground', date: '2020-05-01', publicationTitle: 'Journal of Ground', volume: '4', pages: '1-9', DOI: '10.1/x', creators: [{ creatorType: 'author', firstName: 'Ada B.', lastName: 'Okoro' }, { creatorType: 'author', firstName: 'Per', lastName: 'Lind' }] })];
  if (q.url.startsWith('/api/users/0/collections')) return [item('CCCC1111', { name: 'Subsidence paper', parentCollection: false })];
  if (q.url.startsWith('/api/users/0/groups')) return [{ id: 99, data: { name: 'Coast Lab' } }];
  if (q.url.startsWith('/api/groups/99/items/top')) return [item('GGGG1111', { itemType: 'journalArticle', title: 'Group coast study', date: '2022', creators: [{ creatorType: 'author', firstName: 'Bo', lastName: 'Kim' }] })];
  if (q.url.startsWith('/api/users/0/items/top')) return [item('AAAA1111', { itemType: 'journalArticle', title: 'Radar & ground', date: '2020-05-01', publicationTitle: 'Journal of Ground', volume: '4', pages: '1-9', DOI: '10.1/x', creators: [{ creatorType: 'author', firstName: 'Ada B.', lastName: 'Okoro' }, { creatorType: 'author', firstName: 'Per', lastName: 'Lind' }] }), item('NNNN1111', { itemType: 'note' })];
  if (q.url.startsWith('/api/users/0/items/AAAA1111/children')) return [item('PDFF1111', { itemType: 'attachment' })];
  if (q.url.startsWith('/api/users/0/items/PDFF1111/children')) return [item('H2', { itemType: 'annotation', annotationText: 'Rates cover a whole city.', annotationComment: 'use in gap', annotationPageLabel: '11', annotationSortIndex: '00010' }), item('H1', { itemType: 'annotation', annotationText: 'Radar sees 5 mm.', annotationPageLabel: '3', annotationSortIndex: '00002' })];
});
const lmstudio = port => serve(port, (q, b) => {
  if (q.url === '/api/v0/models') return { data: [{ id: 'qwen3.5-14b', type: 'llm', state: 'loaded' }, { id: 'text-embedding-nomic', type: 'embeddings', state: 'not-loaded' }] };
  if (q.url === '/v1/chat/completions') { seen.push(b); return { choices: [{ finish_reason: 'stop', message: { content: '<think>reasoning</think>Clean local answer.' } }] }; }
});
module.exports = { ollama, lmstudio, zotero, seen };
