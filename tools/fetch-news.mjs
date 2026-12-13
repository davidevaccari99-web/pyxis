// Scarica le notizie per gli argomenti di news-config.json e scrive news.json.
// Gira ogni mattina con GitHub Actions (.github/workflows/news.yml). Nessun dato personale coinvolto.
import { readFile, writeFile } from 'node:fs/promises';

const cfg = JSON.parse(await readFile(new URL('../news-config.json', import.meta.url), 'utf8'));
const lang = cfg.lang || 'it';
const exclude = (cfg.exclude || []).map((w) => w.toLowerCase());

const decode = (s) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).trim();
const tag = (xml, name) => { const m = xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`)); return m ? decode(m[1]) : ''; };

function parseRss(xml) {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, it]) => {
    let title = tag(it, 'title'); const source = tag(it, 'source');
    if (source && title.endsWith(' - ' + source)) title = title.slice(0, -(source.length + 3));
    const d = new Date(tag(it, 'pubDate'));
    return { title, link: tag(it, 'link'), source, date: Number.isNaN(+d) ? '' : d.toISOString() };
  }).filter((i) => i.title && i.link);
}

async function search(q, l) {
  const hl = l === 'en' ? 'en-US&gl=US&ceid=US:en' : 'it&gl=IT&ceid=IT:it';
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(q + ' when:7d')}&hl=${hl}`;
  const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (personal news reader)' } });
  if (!r.ok) throw new Error(`${r.status} per "${q}"`);
  return parseRss(await r.text());
}

const norm = (t) => t.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').replace(/\s+/g, ' ').trim();
const out = { updated: new Date().toISOString(), topics: [] };
for (const t of cfg.topics) {
  const seen = new Set(); let items = [];
  for (const q of t.queries) {
    try { items.push(...await search(q, t.lang || lang)); } catch (e) { console.warn('Salto:', e.message); }
  }
  const keep = (t.keep || []).map((w) => w.toLowerCase());
  items = items.filter((i) => {
    const low = i.title.toLowerCase(); const k = norm(i.title).slice(0, 60);
    if (seen.has(k) || seen.has(i.link)) return false; seen.add(k); seen.add(i.link);
    if (exclude.some((w) => low.includes(w))) return false;
    return !keep.length || keep.some((w) => low.includes(w));
  }).sort((a, b) => b.date.localeCompare(a.date)).slice(0, t.perTopic || cfg.perTopic || 12);
  out.topics.push({ name: t.name, items });
  console.log(`${t.name}: ${items.length} notizie`);
}
const total = out.topics.reduce((a, t) => a + t.items.length, 0);
if (!total) { console.error('Nessuna notizia scaricata: tengo il news.json precedente'); process.exit(0); }
await writeFile(new URL('../news.json', import.meta.url), JSON.stringify(out, null, 1) + '\n');
