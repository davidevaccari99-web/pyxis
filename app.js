/* Pyxis — hub personale. PWA senza server: tutti i dati restano in localStorage su questo dispositivo. */
'use strict';

const STORE_KEY = 'pyxis.v1';
const AREAS = ['Personale', 'Casa', 'Lavoro', 'Burocrazia', 'Auto', 'Salute'];
const REPEATS = [['', 'Non si ripete'], ['1d', 'Ogni giorno'], ['1w', 'Ogni settimana'], ['2w', 'Ogni 2 settimane'],
  ['1m', 'Ogni mese'], ['3m', 'Ogni 3 mesi'], ['6m', 'Ogni 6 mesi'], ['1y', 'Ogni anno']];
const DAYS = ['Domenica', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato'];
const DAYS_SHORT = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];
const MONTHS = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const IDEA_TAGS = ['Creativa', 'Casa', 'Regalo', 'Coppia', 'Lavoro', 'Altro'];
const SUGGESTED_PLAN = { 1: 't-spinta', 2: 't-skill', 3: 't-trazione', 4: '', 5: 't-gambe', 6: 't-bici', 0: '' };

/* ---------------------------------------------------------------- utilità */
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = (p = 'id') => p + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const pad = (n) => String(n).padStart(2, '0');
const isoOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const todayISO = () => isoOf(new Date());
const parseISO = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (iso, n) => { const d = parseISO(iso); d.setDate(d.getDate() + n); return isoOf(d); };
const diffDays = (a, b) => Math.round((parseISO(b) - parseISO(a)) / 86400000);
const weekStart = (iso = todayISO()) => { const d = parseISO(iso); const wd = (d.getDay() + 6) % 7; d.setDate(d.getDate() - wd); return isoOf(d); };
const fmtDay = (iso) => { const d = parseISO(iso); return `${DAYS_SHORT[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`; };
const fmtRel = (iso) => {
  const n = diffDays(todayISO(), iso);
  if (n === 0) return 'oggi'; if (n === 1) return 'domani'; if (n === -1) return 'ieri';
  if (n < 0) return `${-n} giorni fa`; if (n < 7) return DAYS[parseISO(iso).getDay()].toLowerCase();
  return fmtDay(iso);
};
const num = (v) => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : null; };
const fmtNum = (n, d = 1) => (n == null ? '–' : (Math.round(n * 10 ** d) / 10 ** d).toLocaleString('it-IT'));
const e1rm = (w, r) => (w > 0 && r > 0 ? w * (1 + Math.min(r, 12) / 30) : 0); // formula di Epley

/* ---------------------------------------------------------------- stato */
function emptyState() {
  return {
    version: 1, inbox: [], tasks: [], shopping: [], pantry: [], mealPlan: {}, favRecipes: [],
    templates: JSON.parse(JSON.stringify(TEMPLATES)), weekPlan: {}, sessions: [], activeSession: null,
    skills: {}, skillLog: [], challengeLog: [], body: [], books: [], ideas: [], savedNews: [],
    settings: { theme: 'auto', restSec: 120 }, lastExport: null, lastReview: null,
  };
}
function normalizeState(s) {
  const base = emptyState();
  const st = { ...base, ...(s || {}) };
  for (const k of Object.keys(base)) if (Array.isArray(base[k]) && !Array.isArray(st[k])) st[k] = base[k];
  st.settings = { ...base.settings, ...(st.settings || {}) };
  if (!st.templates.length) st.templates = base.templates;
  st.mealPlan = st.mealPlan || {}; st.weekPlan = st.weekPlan || {}; st.skills = st.skills || {};
  return st;
}
function load() {
  try { const raw = localStorage.getItem(STORE_KEY); return normalizeState(raw ? JSON.parse(raw) : null); }
  catch (e) { console.warn('Dati non leggibili', e); return emptyState(); }
}
let state = load();
function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
  catch (e) { toast('Spazio esaurito: esporta un backup'); console.error(e); }
}
const hasData = () => state.tasks.length + state.sessions.length + state.shopping.length + state.inbox.length + state.books.length > 0;

/* stato dell'interfaccia (non salvato) */
const ui = {
  tab: 'oggi', sub: { fare: 'elenco', cucina: 'piano', allena: 'settimana', perte: 'news' },
  areaFilter: '', showDone: false, recipeFilter: { season: true, kind: '', canMake: false, q: '' },
  planWeek: weekStart(), progressEx: '', newsTopic: '', news: null, newsError: false, sheet: null, timer: null,
};

/* ---------------------------------------------------------------- toast e foglio modale */
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2600);
}
function openSheet(name, data = {}) { ui.sheet = { name, ...data }; renderSheet(); }
function closeSheet() { ui.sheet = null; renderSheet(); }

/* ---------------------------------------------------------------- cose da fare */
function taskBucket(t) {
  if (!t.due) return 'nodate';
  const n = diffDays(todayISO(), t.due);
  if (n < 0) return 'late'; if (n === 0) return 'today'; if (n <= 7) return 'week'; return 'later';
}
function nextDue(due, rep) {
  const n = parseInt(rep, 10); const u = rep.slice(-1); const d = parseISO(due || todayISO());
  if (u === 'd') d.setDate(d.getDate() + n); if (u === 'w') d.setDate(d.getDate() + 7 * n);
  if (u === 'm') d.setMonth(d.getMonth() + n); if (u === 'y') d.setFullYear(d.getFullYear() + n);
  let iso = isoOf(d); while (iso < todayISO()) iso = nextDue(iso, rep); // se era molto in ritardo, salta al prossimo futuro
  return iso;
}
function completeTask(id) {
  const t = state.tasks.find((x) => x.id === id); if (!t) return;
  if (t.repeat && !t.done) {
    t.due = nextDue(t.due, t.repeat); t.lastDone = todayISO();
    toast(`Fatto! Prossima volta: ${fmtRel(t.due)}`);
  } else { t.done = !t.done; t.doneAt = t.done ? todayISO() : null; }
  save(); render();
}
function icsFor(t) {
  const d = t.due.replace(/-/g, '');
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const rr = t.repeat ? `RRULE:FREQ=${{ d: 'DAILY', w: 'WEEKLY', m: 'MONTHLY', y: 'YEARLY' }[t.repeat.slice(-1)]};INTERVAL=${parseInt(t.repeat, 10)}\r\n` : '';
  let when;
  if (t.time) { const [h, m] = t.time.split(':'); when = `DTSTART:${d}T${h}${m}00\r\nDURATION:PT30M\r\n`; }
  else when = `DTSTART;VALUE=DATE:${d}\r\nDTEND;VALUE=DATE:${addDays(t.due, 1).replace(/-/g, '')}\r\n`;
  const text = (s) => String(s).replace(/[\\;,]/g, (c) => '\\' + c).replace(/\n/g, '\\n');
  return `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Pyxis//IT\r\nBEGIN:VEVENT\r\nUID:${t.id}@pyxis\r\nDTSTAMP:${stamp}\r\n${when}${rr}SUMMARY:${text(t.title)}\r\n${t.notes ? `DESCRIPTION:${text(t.notes)}\r\n` : ''}END:VEVENT\r\nEND:VCALENDAR\r\n`;
}
function download(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1500);
}

/* ---------------------------------------------------------------- cucina */
const recipeById = (id) => RECIPES.find((r) => r.id === id);
const inSeason = (r, month = new Date().getMonth() + 1) => !r.m.length || r.m.includes(month);
const norm = (s) => String(s).toLowerCase().replace(/[’']/g, ' ').replace(/\s+/g, ' ').trim();
function pantryHas(ingName) {
  const n = norm(ingName); const key = n.split(' ').filter((w) => w.length > 3)[0] || n;
  return state.pantry.some((p) => { const pn = norm(p.name); return pn.includes(key) || n.includes(pn); });
}
const PANTRY_STAPLES = /^(sale|pepe|acqua|olio extravergine|q\.b\.)/;
function missingFor(r) { return r.ing.filter(([n]) => !PANTRY_STAPLES.test(norm(n)) && !pantryHas(n)); }
function addShopping(name, qty = '') {
  const n = name.trim(); if (!n) return false;
  if (state.shopping.some((s) => !s.done && norm(s.name) === norm(n))) return false;
  state.shopping.push({ id: uid('s'), name: n, qty, aisle: guessAisle(n), done: false }); return true;
}
function mealLabel(v) { if (!v) return ''; const r = recipeById(v); return r ? r.name : v; }

/* ---------------------------------------------------------------- allenamento */
const tplById = (id) => state.templates.find((t) => t.id === id);
const repRange = (r) => { const m = String(r).match(/(\d+)(?:\s*-\s*(\d+))?/); return m ? [+m[1], +(m[2] || m[1])] : [0, 0]; };
function historyFor(exId) {
  return state.sessions.filter((s) => s.items && s.items.some((i) => i.ex === exId))
    .map((s) => ({ date: s.date, sets: s.items.filter((i) => i.ex === exId).flatMap((i) => i.sets).filter((x) => x.done || num(x.r)) }))
    .filter((h) => h.sets.length).sort((a, b) => a.date.localeCompare(b.date));
}
function bestOf(sets) {
  let best = { e: 0, w: 0, r: 0 };
  for (const x of sets) { const w = num(x.w) || 0; const r = num(x.r) || 0; const e = w > 0 ? e1rm(w, r) : r; if (e > best.e) best = { e, w, r }; }
  return best;
}
function suggestion(item) {
  const h = historyFor(item.ex); const last = h[h.length - 1]; if (!last) return '';
  const [, max] = repRange(item.r);
  const w = num(last.sets[0].w) || 0;
  const allTop = max > 0 && last.sets.length >= Math.min(item.s, last.sets.length) && last.sets.every((x) => (num(x.r) || 0) >= max);
  if (!allTop) return `Mantieni ${w ? fmtNum(w) + ' kg' : 'il carico'} e prova a fare 1 ripetizione in più`;
  if (!w) return 'Hai chiuso tutte le serie: aggiungi zavorra o passa a una variante più difficile';
  const step = ['squat', 'stacco', 'rdl', 'leg-press'].includes(item.ex) ? 5 : 2.5;
  return `Tutte le serie al massimo: sali a ${fmtNum(w + step)} kg`;
}
function startSession(tplId, date = todayISO()) {
  const t = tplById(tplId); if (!t) return;
  const items = t.items.map((it) => {
    const h = historyFor(it.ex); const last = h[h.length - 1];
    const sets = Array.from({ length: it.s }, (_, i) => {
      const prev = last && (last.sets[i] || last.sets[last.sets.length - 1]);
      return { w: prev ? prev.w : '', r: '', done: false };
    });
    return { ex: it.ex, r: it.r, s: it.s, sets };
  });
  state.activeSession = { id: uid('w'), date, tplId, name: t.name, type: t.type, items, bike: { km: '', min: '', dplus: '' }, skillNotes: {}, notes: '', start: Date.now() };
  save(); ui.tab = 'allena'; ui.sub.allena = 'sessione'; render(); window.scrollTo(0, 0);
}
function finishSession() {
  const s = state.activeSession; if (!s) return;
  s.items = s.items.map((i) => ({ ...i, sets: i.sets.filter((x) => num(x.r) || x.done) })).filter((i) => i.sets.length);
  const prs = [];
  for (const it of s.items) {
    const before = bestOf(historyFor(it.ex).flatMap((h) => h.sets)).e; const now = bestOf(it.sets).e;
    if (now > before && before > 0) prs.push(EX[it.ex] ? EX[it.ex].name : it.ex);
  }
  s.durationMin = Math.round((Date.now() - s.start) / 60000);
  delete s.start; state.sessions.push(s); state.activeSession = null; ui.timer = null;
  save(); ui.sub.allena = 'settimana'; render();
  toast(prs.length ? `🏆 Nuovo record: ${prs.join(', ')}` : 'Allenamento salvato 💪');
}
function doneOn(date) { return state.sessions.filter((s) => s.date === date); }

/* timer di recupero (bip con WebAudio: niente notifiche) */
let audioCtx = null;
function beep() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.25, 0.5].forEach((t) => { const o = audioCtx.createOscillator(); const g = audioCtx.createGain(); o.frequency.value = 880; o.connect(g); g.connect(audioCtx.destination); g.gain.setValueAtTime(0.25, audioCtx.currentTime + t); o.start(audioCtx.currentTime + t); o.stop(audioCtx.currentTime + t + 0.15); });
  } catch { /* audio non disponibile */ }
  if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
}
function startTimer(sec) { audioCtx = audioCtx || (window.AudioContext ? new AudioContext() : null); ui.timer = { end: Date.now() + sec * 1000, sec }; tickTimer(); }
function tickTimer() {
  const el = $('#timer'); if (!ui.timer) { if (el) el.hidden = true; return; }
  const left = Math.max(0, Math.round((ui.timer.end - Date.now()) / 1000));
  if (el) { el.hidden = false; $('#timer-t').textContent = `${Math.floor(left / 60)}:${pad(left % 60)}`; }
  if (left === 0 && !ui.timer.rang) { ui.timer.rang = true; beep(); setTimeout(() => { ui.timer = null; tickTimer(); }, 4000); }
}
setInterval(tickTimer, 500);

/* ---------------------------------------------------------------- grafici */
function lineChart(points, color, unit = '') {
  if (points.length < 2) return '<p class="empty small">Servono almeno 2 allenamenti per il grafico</p>';
  const W = 340, H = 150, P = 28; const ys = points.map((p) => p.y); const min = Math.min(...ys), max = Math.max(...ys); const span = max - min || 1;
  const xy = points.map((p, i) => [P + (i * (W - 2 * P)) / (points.length - 1), H - P - ((p.y - min) / span) * (H - 2 * P)]);
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Andamento da ${fmtNum(points[0].y)} a ${fmtNum(points[points.length - 1].y)} ${unit}">
    <line x1="${P}" x2="${W - P}" y1="${H - P}" y2="${H - P}" class="axis"/>
    <polyline fill="none" stroke="${color}" stroke-width="3" stroke-linejoin="round" points="${xy.map((p) => p.join(',')).join(' ')}"/>
    ${xy.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="${color}"/>`).join('')}
    <text x="${P}" y="${H - 8}" class="lbl">${esc(fmtDay(points[0].x))}</text><text x="${W - P}" y="${H - 8}" class="lbl" text-anchor="end">${esc(fmtDay(points[points.length - 1].x))}</text>
    <text x="4" y="${P - 8}" class="lbl">max ${fmtNum(max)}${unit}</text><text x="${W - 4}" y="${P - 8}" class="lbl" text-anchor="end">min ${fmtNum(min)}${unit}</text></svg>`;
}

/* ---------------------------------------------------------------- news */
async function loadNews(force) {
  if (ui.news && !force) return;
  try {
    const r = await fetch('news.json', { cache: 'no-cache' }); if (!r.ok) throw new Error(r.status);
    ui.news = await r.json(); ui.newsError = false;
  } catch { ui.newsError = true; }
  if (ui.tab === 'perte' || ui.tab === 'oggi') render();
}

/* ================================================================ VISTE */
const card = (cls, inner) => `<section class="card ${cls}">${inner}</section>`;
const subtabs = (tab, items) => `<nav class="subtabs" role="tablist">${items.map(([id, label]) =>
  `<button role="tab" aria-selected="${ui.sub[tab] === id}" class="${ui.sub[tab] === id ? 'on' : ''}" data-a="sub" data-tab="${tab}" data-id="${id}">${label}</button>`).join('')}</nav>`;
const empty = (t) => `<p class="empty">${t}</p>`;

function taskRow(t) {
  const late = t.due && t.due < todayISO() && !t.done;
  return `<li class="task ${t.done ? 'done' : ''}">
    <button class="check" data-a="task-done" data-id="${t.id}" aria-label="${t.done ? 'Segna da fare' : 'Segna come fatto'}: ${esc(t.title)}">${t.done ? '✓' : ''}</button>
    <div class="grow" data-a="task-edit" data-id="${t.id}"><div class="title">${esc(t.title)}</div>
      <div class="meta"><span class="chip area">${esc(t.area)}</span>${t.due ? `<span class="${late ? 'late' : ''}">${late ? '⚠ ' : ''}${fmtRel(t.due)}${t.time ? ' · ' + t.time : ''}</span>` : ''}${t.repeat ? '<span title="Ricorrente">↻</span>' : ''}</div></div>
    ${t.due ? `<button class="icon" data-a="task-ics" data-id="${t.id}" aria-label="Aggiungi al calendario">📅</button>` : ''}</li>`;
}

/* ---------------- OGGI */
function viewOggi() {
  const today = todayISO(); const h = new Date().getHours();
  const hello = h < 12 ? 'Buongiorno' : h < 18 ? 'Buon pomeriggio' : 'Buonasera';
  const d = new Date();
  let out = `<header class="hero"><p class="muted">${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}</p><h1>${hello} 👋</h1></header>`;

  const reviewDue = !state.lastReview || diffDays(state.lastReview, today) >= 6 || (d.getDay() === 0 && state.lastReview !== today);
  if (reviewDue) out += card('accent', `<h2>🧭 Revisione della settimana</h2><p class="muted">10 minuti per svuotare l'inbox, decidere allenamenti, pasti e cose da fare.</p><button class="btn" data-a="review">Inizia la revisione</button>`);

  // allenamento
  const planned = tplById(state.weekPlan[d.getDay()]); const done = doneOn(today);
  let w = '<h2>💪 Allenamento</h2>';
  if (state.activeSession) w += `<p>In corso: <strong>${esc(state.activeSession.name)}</strong></p><button class="btn" data-a="go" data-tab="allena" data-sub="sessione">Riprendi</button>`;
  else if (done.length) w += `<p>✅ Fatto oggi: ${done.map((s) => esc(s.name)).join(', ')}</p>`;
  else if (planned) w += `<p>Oggi tocca: <strong>${esc(planned.name)}</strong></p><button class="btn" data-a="start" data-id="${planned.id}">Inizia</button>`;
  else w += `<p class="muted">Giorno di riposo${Object.keys(state.weekPlan).length ? '' : ' (piano settimanale non ancora impostato)'}.</p><button class="btn sec" data-a="go" data-tab="allena" data-sub="settimana">Scegli un allenamento</button>`;
  out += card('allena', w);

  // cose da fare
  const open = state.tasks.filter((t) => !t.done);
  const urgent = open.filter((t) => t.due && t.due <= today).sort((a, b) => a.due.localeCompare(b.due));
  const soon = open.filter((t) => taskBucket(t) === 'week').length;
  out += card('fare', `<h2>✅ Da fare oggi</h2>${urgent.length ? `<ul class="list">${urgent.map(taskRow).join('')}</ul>` : empty('Niente in scadenza oggi 🎉')}
    <button class="link" data-a="go" data-tab="fare">${soon ? `+ ${soon} nei prossimi 7 giorni · ` : ''}Apri l'elenco →</button>`);

  // pasti
  const plan = state.mealPlan[today] || {};
  out += card('cucina', `<h2>🍽 Pasti di oggi</h2><ul class="meals">${SLOTS.map((s) => `<li><button class="meal" data-a="pick-meal" data-date="${today}" data-slot="${s.id}">
    <span class="slot">${s.icon} ${s.label}</span><span class="${plan[s.id] ? '' : 'muted'}">${plan[s.id] ? esc(mealLabel(plan[s.id])) : 'scegli…'}</span></button></li>`).join('')}</ul>`);

  // inbox, dispensa, news
  if (state.inbox.length) out += card('inbox', `<h2>📥 Inbox</h2><p>${state.inbox.length} ${state.inbox.length === 1 ? 'cosa da smistare' : 'cose da smistare'}</p><button class="btn sec" data-a="go" data-tab="fare" data-sub="inbox">Smista</button>`);
  const expiring = state.pantry.filter((p) => p.exp && diffDays(today, p.exp) <= 3).sort((a, b) => a.exp.localeCompare(b.exp));
  if (expiring.length) out += card('cucina', `<h2>⏳ In scadenza</h2><ul class="plain">${expiring.map((p) => `<li>${esc(p.name)} · <span class="${p.exp < today ? 'late' : ''}">${fmtRel(p.exp)}</span></li>`).join('')}</ul>`);
  if (ui.news && ui.news.topics) {
    const top = ui.news.topics.flatMap((t) => t.items.slice(0, 1).map((i) => ({ ...i, topic: t.name }))).slice(0, 3);
    if (top.length) out += card('perte', `<h2>📰 Per te</h2><ul class="plain news-mini">${top.map((i) => `<li><a href="${esc(i.link)}" target="_blank" rel="noopener">${esc(i.title)}</a><span class="muted small"> · ${esc(i.topic)}</span></li>`).join('')}</ul><button class="link" data-a="go" data-tab="perte">Tutte le notizie →</button>`);
  }
  if (hasData() && (!state.lastExport || diffDays(state.lastExport.slice(0, 10), today) > 14)) out += card('warn', `<p>💾 L'ultimo backup ha più di 2 settimane.</p><button class="btn sec" data-a="export">Esporta backup ora</button>`);
  return out;
}

/* ---------------- FARE */
function viewFare() {
  let out = subtabs('fare', [['elenco', 'Elenco'], ['inbox', `Inbox${state.inbox.length ? ` (${state.inbox.length})` : ''}`]]);
  if (ui.sub.fare === 'inbox') {
    out += card('inbox', `<h2>📥 Inbox</h2><p class="muted small">Tutto quello che scrivi col tasto ＋. Smistalo qui (o nella revisione della domenica).</p>
      ${state.inbox.length ? `<ul class="list">${state.inbox.map((i) => `<li class="inbox-item"><div class="grow">${esc(i.text)}<div class="meta">${fmtRel(i.at.slice(0, 10))}</div></div>
        <div class="row wrap">${[['task', '✅ Da fare'], ['shop', '🛒 Spesa'], ['book', '📚 Libro'], ['idea', '💡 Idea']].map(([k, l]) => `<button class="btn sm sec" data-a="inbox-move" data-id="${i.id}" data-to="${k}">${l}</button>`).join('')}
        <button class="btn sm ghost" data-a="inbox-del" data-id="${i.id}" aria-label="Elimina">✕</button></div></li>`).join('')}</ul>` : empty('Inbox vuota: mente libera ✨')}`);
    return out;
  }
  const f = ui.areaFilter;
  out += card('fare', `<form data-form="task-add" class="stack"><label class="fld"><span>Nuova cosa da fare</span><input name="title" required placeholder="es. Prenotare dentista" autocomplete="off"></label>
    <div class="row"><label class="fld"><span>Area</span><select name="area">${AREAS.map((a) => `<option ${a === (f || 'Personale') ? 'selected' : ''}>${a}</option>`).join('')}</select></label>
    <label class="fld"><span>Quando</span><input type="date" name="due"></label></div>
    <div class="row"><label class="fld"><span>Ripeti</span><select name="repeat">${REPEATS.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></label>
    <label class="fld"><span>Ora (facolt.)</span><input type="time" name="time"></label></div>
    <button class="btn">Aggiungi</button></form>`);
  out += `<div class="chips" role="group" aria-label="Filtra per area">${['', ...AREAS].map((a) => `<button class="chip ${f === a ? 'on' : ''}" data-a="area" data-id="${a}">${a || 'Tutte'}</button>`).join('')}</div>`;
  const list = state.tasks.filter((t) => !f || t.area === f);
  const groups = [['late', '⚠ In ritardo'], ['today', 'Oggi'], ['week', 'Prossimi 7 giorni'], ['later', 'Più avanti'], ['nodate', 'Senza data']];
  let any = false;
  for (const [k, label] of groups) {
    const items = list.filter((t) => !t.done && taskBucket(t) === k).sort((a, b) => (a.due || '').localeCompare(b.due || ''));
    if (!items.length) continue; any = true;
    out += `<h3 class="group ${k}">${label} <span class="muted">${items.length}</span></h3><ul class="list card-list">${items.map(taskRow).join('')}</ul>`;
  }
  if (!any) out += empty('Nessuna cosa da fare qui.');
  const done = list.filter((t) => t.done);
  if (done.length) {
    out += `<button class="link" data-a="toggle-done">${ui.showDone ? 'Nascondi' : 'Mostra'} completate (${done.length})</button>`;
    if (ui.showDone) out += `<ul class="list card-list">${done.sort((a, b) => (b.doneAt || '').localeCompare(a.doneAt || '')).map(taskRow).join('')}</ul><button class="btn ghost sm" data-a="clear-done">Elimina le completate</button>`;
  }
  return out;
}

/* ---------------- CUCINA */
function recipeCard(r) {
  const miss = missingFor(r).length;
  return `<li><button class="recipe" data-a="recipe" data-id="${r.id}"><span class="title">${state.favRecipes.includes(r.id) ? '★ ' : ''}${esc(r.name)}</span>
    <span class="meta">${r.kind.map((k) => k[0].toUpperCase() + k.slice(1)).join(' · ')} · ~${r.kcal} kcal · ${r.prot} g prot · ${r.min}′ ${miss ? `· <span class="muted">mancano ${miss}</span>` : '· <span class="ok">hai tutto ✓</span>'}</span></button></li>`;
}
function viewCucina() {
  let out = subtabs('cucina', [['piano', 'Piano'], ['spesa', `Spesa${state.shopping.filter((s) => !s.done).length ? ` (${state.shopping.filter((s) => !s.done).length})` : ''}`], ['ricette', 'Ricette'], ['dispensa', 'Dispensa']]);
  const sub = ui.sub.cucina;
  if (sub === 'piano') {
    const ws = ui.planWeek; const days = Array.from({ length: 7 }, (_, i) => addDays(ws, i));
    out += `<div class="row between weeknav"><button class="btn ghost sm" data-a="plan-week" data-n="-7" aria-label="Settimana precedente">‹</button><strong>Settimana del ${fmtDay(ws)}</strong><button class="btn ghost sm" data-a="plan-week" data-n="7" aria-label="Settimana successiva">›</button></div>`;
    out += days.map((dd) => { const p = state.mealPlan[dd] || {};
      return card(`cucina day ${dd === todayISO() ? 'is-today' : ''}`, `<h3>${DAYS[parseISO(dd).getDay()]} ${parseISO(dd).getDate()}</h3><ul class="meals compact">${SLOTS.map((s) => `<li><button class="meal" data-a="pick-meal" data-date="${dd}" data-slot="${s.id}"><span class="slot">${s.icon}</span><span class="${p[s.id] ? '' : 'muted'}">${p[s.id] ? esc(mealLabel(p[s.id])) : s.label}</span></button></li>`).join('')}</ul>`); }).join('');
    out += `<div class="stack sticky-actions"><button class="btn" data-a="plan-to-shop">🛒 Metti nella spesa ciò che manca</button><button class="btn sec" data-a="plan-auto">✨ Riempi i posti vuoti con ricette di stagione</button></div>`;
  }
  if (sub === 'spesa') {
    out += card('cucina', `<form data-form="shop-add" class="row"><label class="fld grow"><span>Aggiungi alla spesa</span><input name="name" required placeholder="es. uova, yogurt greco" autocomplete="off"></label><button class="btn">＋</button></form><p class="muted small">Puoi scrivere più cose separate da virgola. Vengono ordinate per reparto.</p>`);
    const open = state.shopping.filter((s) => !s.done); const got = state.shopping.filter((s) => s.done);
    if (!state.shopping.length) out += empty('Lista vuota. Dal Piano puoi generarla in automatico.');
    for (const a of AISLES) {
      const items = open.filter((s) => s.aisle === a); if (!items.length) continue;
      out += `<h3 class="group">${a}</h3><ul class="list card-list">${items.map((s) => `<li class="task"><button class="check" data-a="shop-toggle" data-id="${s.id}" aria-label="Preso: ${esc(s.name)}"></button><div class="grow">${esc(s.name)}${s.qty ? ` <span class="muted small">${esc(s.qty)}</span>` : ''}</div><button class="icon" data-a="shop-del" data-id="${s.id}" aria-label="Rimuovi">✕</button></li>`).join('')}</ul>`;
    }
    if (got.length) out += `<h3 class="group">Nel carrello <span class="muted">${got.length}</span></h3><ul class="list card-list">${got.map((s) => `<li class="task done"><button class="check" data-a="shop-toggle" data-id="${s.id}" aria-label="Togli dal carrello: ${esc(s.name)}">✓</button><div class="grow">${esc(s.name)}</div></li>`).join('')}</ul>
      <div class="stack"><button class="btn" data-a="shop-to-pantry">Fatto: sposta in dispensa</button><button class="btn ghost sm" data-a="shop-clear">Svuota senza salvare</button></div>`;
  }
  if (sub === 'ricette') {
    const rf = ui.recipeFilter; const m = new Date().getMonth() + 1;
    let list = RECIPES.filter((r) => (!rf.season || inSeason(r, m)) && (!rf.kind || r.kind.includes(rf.kind)) && (!rf.canMake || missingFor(r).length <= 1) && (!rf.q || norm(r.name + ' ' + r.ing.map((i) => i[0]).join(' ')).includes(norm(rf.q))));
    list = list.sort((a, b) => (state.favRecipes.includes(b.id) - state.favRecipes.includes(a.id)) || missingFor(a).length - missingFor(b).length);
    out += `<label class="fld"><span>Cerca ricetta o ingrediente</span><input type="search" data-a-input="recipe-q" value="${esc(rf.q)}" placeholder="es. zucca, ceci, pollo"></label>
      <div class="chips"><button class="chip ${rf.season ? 'on' : ''}" data-a="rf" data-k="season">🌱 Di stagione</button><button class="chip ${rf.canMake ? 'on' : ''}" data-a="rf" data-k="canMake">🧺 Con quello che ho</button>
      ${['colazione', 'spuntino', 'pranzo', 'cena'].map((k) => `<button class="chip ${rf.kind === k ? 'on' : ''}" data-a="rf" data-k="kind" data-v="${k}">${k[0].toUpperCase() + k.slice(1)}</button>`).join('')}</div>
      <p class="muted small">${list.length} ricette · porzioni abbondanti, pensate per mettere massa.${rf.canMake && !state.pantry.length ? ' La dispensa è vuota: aggiungi cosa hai in casa.' : ''}</p>
      <ul class="list recipes">${list.map(recipeCard).join('') || empty('Nessuna ricetta con questi filtri.')}</ul>`;
  }
  if (sub === 'dispensa') {
    const m = new Date().getMonth() + 1;
    out += card('cucina', `<h2>🌱 Di stagione a ${MONTHS[m - 1]}</h2><p>${esc(SEASON[m]).replace(' · ', '<br><strong>Verdura:</strong> ').replace(/^/, '<strong>Frutta:</strong> ')}</p>`);
    out += card('cucina', `<form data-form="pantry-add" class="stack"><label class="fld"><span>Cosa hai in casa</span><input name="name" required placeholder="es. riso, ceci, parmigiano" autocomplete="off"></label>
      <label class="fld"><span>Scadenza (facoltativa)</span><input type="date" name="exp"></label><button class="btn">Aggiungi</button></form>`);
    const items = [...state.pantry].sort((a, b) => (a.exp || '9999').localeCompare(b.exp || '9999') || a.name.localeCompare(b.name));
    out += items.length ? `<ul class="list card-list">${items.map((p) => `<li class="task"><div class="grow">${esc(p.name)}${p.exp ? `<div class="meta ${p.exp < todayISO() ? 'late' : ''}">scade ${fmtRel(p.exp)}</div>` : ''}</div>
      <button class="btn sm ghost" data-a="pantry-used" data-id="${p.id}" aria-label="Finito, rimetti in spesa">↺ spesa</button><button class="icon" data-a="pantry-del" data-id="${p.id}" aria-label="Rimuovi">✕</button></li>`).join('')}</ul>` : empty('Dispensa vuota. Quando chiudi la spesa le cose arrivano qui da sole.');
  }
  return out;
}

/* ---------------- ALLENA */
function viewAllena() {
  const tabs = [['settimana', 'Settimana'], ...(state.activeSession ? [['sessione', '● In corso']] : []), ['progressi', 'Progressi'], ['skill', 'Skill e sfide'], ['esercizi', 'Esercizi']];
  if (ui.sub.allena === 'sessione' && !state.activeSession) ui.sub.allena = 'settimana';
  let out = subtabs('allena', tabs); const sub = ui.sub.allena;

  if (sub === 'settimana') {
    const ws = weekStart(); const days = Array.from({ length: 7 }, (_, i) => addDays(ws, i));
    const doneWeek = state.sessions.filter((s) => s.date >= ws && s.date <= addDays(ws, 6));
    out += card('allena', `<h2>Questa settimana · ${doneWeek.length} ${doneWeek.length === 1 ? 'allenamento' : 'allenamenti'}</h2>
      <ul class="week">${days.map((dd) => { const wd = parseISO(dd).getDay(); const did = doneOn(dd);
        return `<li class="${dd === todayISO() ? 'is-today' : ''}"><span class="d">${DAYS_SHORT[wd]}</span>
          <select data-a-change="week-plan" data-wd="${wd}" aria-label="Allenamento di ${DAYS[wd]}"><option value="">Riposo</option>${state.templates.map((t) => `<option value="${t.id}" ${state.weekPlan[wd] === t.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select>
          <span class="st">${did.length ? '✅' : (state.weekPlan[wd] && dd < todayISO() ? '–' : '')}</span></li>`; }).join('')}</ul>
      ${Object.keys(state.weekPlan).length ? '' : '<button class="btn sec" data-a="plan-suggest">Usa il piano consigliato (3 palestra + skill + bici)</button>'}`);
    out += card('allena', `<h2>Inizia un allenamento</h2><div class="stack">${state.templates.map((t) => `<div class="row between"><button class="btn grow" data-a="start" data-id="${t.id}" ${state.activeSession ? 'disabled' : ''}>${esc(t.name)}</button><button class="icon" data-a="tpl-edit" data-id="${t.id}" aria-label="Modifica scheda ${esc(t.name)}">✎</button></div>`).join('')}
      <button class="btn ghost sm" data-a="tpl-new">＋ Nuova scheda</button></div>`);
    const recent = [...state.sessions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
    if (recent.length) out += card('', `<h2>Ultimi allenamenti</h2><ul class="list">${recent.map((s) => `<li class="task"><div class="grow"><div class="title">${esc(s.name)}</div><div class="meta">${fmtDay(s.date)}${s.durationMin ? ` · ${s.durationMin}′` : ''}${s.bike && s.bike.km ? ` · ${s.bike.km} km` : ''}${s.items && s.items.length ? ` · ${s.items.length} esercizi` : ''}</div></div><button class="icon" data-a="session-del" data-id="${s.id}" aria-label="Elimina allenamento">✕</button></li>`).join('')}</ul>`);
  }

  if (sub === 'sessione' && state.activeSession) {
    const s = state.activeSession;
    out += `<div class="row between"><h2>${esc(s.name)}</h2><label class="fld inline"><input type="date" value="${s.date}" data-a-change="sess-date" aria-label="Data allenamento"></label></div>
      <div class="chips"><span class="muted small">Recupero:</span>${[60, 90, 120, 180].map((sec) => `<button class="chip ${state.settings.restSec === sec ? 'on' : ''}" data-a="rest" data-v="${sec}">${sec < 120 ? sec + 's' : sec / 60 + ' min'}</button>`).join('')}</div>`;
    if (s.type === 'bike') {
      out += card('allena', `<h3>🚴 Giro in bici</h3><div class="row">${[['km', 'Km'], ['min', 'Minuti'], ['dplus', 'Dislivello (m)']].map(([k, l]) => `<label class="fld"><span>${l}</span><input inputmode="decimal" value="${esc(s.bike[k])}" data-bind="bike.${k}"></label>`).join('')}</div>`);
    }
    if (s.type === 'skill') {
      out += SKILLS.map((sk) => { const lv = state.skills[sk.id] || 0; const st = sk.steps[Math.min(lv, sk.steps.length - 1)];
        return card('allena', `<h3>${sk.icon} ${sk.name} · livello ${lv + 1}/${sk.steps.length}</h3><p>${esc(st[0])} — obiettivo <strong>${esc(st[1])}</strong></p><label class="fld"><span>Risultato di oggi</span><input value="${esc(s.skillNotes[sk.id] || '')}" data-bind="skillNotes.${sk.id}" placeholder="es. 3 × 20 s"></label>`); }).join('');
    }
    s.items.forEach((it, i) => {
      const e = EX[it.ex] || { name: it.ex, mus: '' }; const h = historyFor(it.ex); const last = h[h.length - 1]; const sug = suggestion(it);
      out += card('allena ex-card', `<div class="row ex-head">${e.img ? `<img src="${IMG_BASE}${e.img}/0.jpg" alt="" loading="lazy" class="thumb" data-a="ex-info" data-id="${it.ex}">` : ''}
        <div class="grow"><h3 data-a="ex-info" data-id="${it.ex}">${esc(e.name)}</h3><div class="meta">${it.s} × ${esc(it.r)}${last ? ` · ultima: ${last.sets.map((x) => `${x.w ? fmtNum(num(x.w)) + '×' : ''}${x.r}`).join(', ')}` : ''}</div></div>
        <button class="icon" data-a="ex-remove" data-i="${i}" aria-label="Togli esercizio">✕</button></div>
        ${sug ? `<p class="tip">💡 ${esc(sug)}</p>` : ''}
        <table class="sets"><thead><tr><th>#</th><th>kg</th><th>rip.</th><th></th></tr></thead><tbody>${it.sets.map((x, j) => `<tr class="${x.done ? 'done' : ''}"><td>${j + 1}</td>
          <td><input inputmode="decimal" value="${esc(x.w)}" data-bind="items.${i}.sets.${j}.w" aria-label="Peso serie ${j + 1}" placeholder="–"></td>
          <td><input inputmode="numeric" value="${esc(x.r)}" data-bind="items.${i}.sets.${j}.r" aria-label="Ripetizioni serie ${j + 1}" placeholder="${esc(String(it.r).split('-').pop())}"></td>
          <td><button class="check" data-a="set-done" data-i="${i}" data-j="${j}" aria-label="Serie ${j + 1} fatta">${x.done ? '✓' : ''}</button></td></tr>`).join('')}</tbody></table>
        <button class="btn ghost sm" data-a="set-add" data-i="${i}">＋ serie</button>`);
    });
    out += card('', `<label class="fld"><span>Aggiungi esercizio</span><select data-a-change="ex-add"><option value="">Scegli…</option>${EXERCISES.filter((e) => e.where !== 'bike').map((e) => `<option value="${e.id}">${esc(e.name)}</option>`).join('')}</select></label>
      <label class="fld"><span>Note</span><textarea data-bind="notes" rows="2" placeholder="Come è andata, dolori, sensazioni…">${esc(s.notes)}</textarea></label>`);
    out += `<div class="stack sticky-actions"><button class="btn" data-a="finish">✔ Salva allenamento</button><button class="btn ghost sm" data-a="discard">Annulla allenamento</button></div>`;
  }

  if (sub === 'progressi') {
    const used = [...new Set(state.sessions.flatMap((s) => (s.items || []).map((i) => i.ex)))];
    if (!ui.progressEx || !used.includes(ui.progressEx)) ui.progressEx = used[0] || '';
    // frequenza ultime 8 settimane
    const weeks = Array.from({ length: 8 }, (_, i) => addDays(weekStart(), -7 * (7 - i)));
    const counts = weeks.map((w) => state.sessions.filter((s) => s.date >= w && s.date <= addDays(w, 6)).length); const mx = Math.max(3, ...counts);
    out += card('allena', `<h2>Costanza · ultime 8 settimane</h2><div class="bars" role="img" aria-label="Allenamenti per settimana: ${counts.join(', ')}">${counts.map((c, i) => `<div class="bar"><div style="height:${(c / mx) * 100}%"></div><span>${c}</span><small>${parseISO(weeks[i]).getDate()}/${parseISO(weeks[i]).getMonth() + 1}</small></div>`).join('')}</div>`);
    if (used.length) {
      const h = historyFor(ui.progressEx); const pts = h.map((x) => ({ x: x.date, y: bestOf(x.sets).e || bestOf(x.sets).r }));
      const best = bestOf(h.flatMap((x) => x.sets)); const isBW = !best.w;
      out += card('allena', `<h2>Progressi per esercizio</h2><label class="fld"><span>Esercizio</span><select data-a-change="progress-ex">${used.map((id) => `<option value="${id}" ${id === ui.progressEx ? 'selected' : ''}>${esc(EX[id] ? EX[id].name : id)}</option>`).join('')}</select></label>
        <p class="muted small">${isBW ? 'Ripetizioni migliori per allenamento' : 'Massimale stimato (1RM, formula di Epley) per allenamento'}</p>${lineChart(pts, 'var(--allena)', isBW ? '' : ' kg')}
        <p>🏆 Record: <strong>${isBW ? `${best.r} ripetizioni` : `${fmtNum(best.w)} kg × ${best.r} (1RM stimato ${fmtNum(best.e)} kg)`}</strong></p>`);
      const recs = used.map((id) => ({ id, b: bestOf(historyFor(id).flatMap((x) => x.sets)) })).filter((x) => x.b.w).sort((a, b) => b.b.e - a.b.e);
      if (recs.length) out += card('', `<h2>Tutti i record</h2><table class="tbl"><tbody>${recs.map((r) => `<tr><td>${esc(EX[r.id] ? EX[r.id].name : r.id)}</td><td>${fmtNum(r.b.w)} × ${r.b.r}</td><td class="muted">1RM ~${fmtNum(r.b.e, 0)}</td></tr>`).join('')}</tbody></table>`);
    } else out += empty('Salva il primo allenamento per vedere grafici e record.');
    const yr = String(new Date().getFullYear()); const bikes = state.sessions.filter((s) => s.bike && num(s.bike.km));
    if (bikes.length) out += card('allena', `<h2>🚴 Bici</h2><p>Quest'anno: <strong>${fmtNum(bikes.filter((s) => s.date.startsWith(yr)).reduce((a, s) => a + num(s.bike.km), 0), 0)} km</strong> in ${bikes.filter((s) => s.date.startsWith(yr)).length} uscite · dislivello ${fmtNum(bikes.filter((s) => s.date.startsWith(yr)).reduce((a, s) => a + (num(s.bike.dplus) || 0), 0), 0)} m</p>`);
    const body = [...state.body].sort((a, b) => a.date.localeCompare(b.date));
    out += card('allena', `<h2>⚖️ Peso corporeo</h2><form data-form="body-add" class="row"><label class="fld"><span>Peso (kg)</span><input name="kg" inputmode="decimal" required placeholder="es. 74,5"></label><label class="fld"><span>Data</span><input type="date" name="date" value="${todayISO()}"></label><button class="btn">＋</button></form>
      ${lineChart(body.map((b) => ({ x: b.date, y: b.kg })), 'var(--allena)', ' kg')}${body.length ? `<p class="muted small">Ultimo: ${fmtNum(body[body.length - 1].kg)} kg (${fmtRel(body[body.length - 1].date)})${body.length > 1 ? ` · da inizio: ${body[body.length - 1].kg - body[0].kg >= 0 ? '+' : ''}${fmtNum(body[body.length - 1].kg - body[0].kg)} kg` : ''}</p>` : ''}
      <p class="muted small">Per la massa punta a +0,25–0,5 kg a settimana: se il peso è fermo da 2 settimane aggiungi uno spuntino.</p>`);
  }

  if (sub === 'skill') {
    out += SKILLS.map((sk) => { const lv = state.skills[sk.id] || 0;
      return card('allena', `<h2>${sk.icon} ${sk.name}</h2><ol class="steps">${sk.steps.map((st, i) => `<li class="${i < lv ? 'ok' : i === lv ? 'now' : ''}">${esc(st[0])} <span class="muted">· ${esc(st[1])}</span></li>`).join('')}</ol>
        <div class="row wrap"><button class="btn sm" data-a="skill-up" data-id="${sk.id}" ${lv >= sk.steps.length ? 'disabled' : ''}>✓ Livello superato</button>${lv ? `<button class="btn sm ghost" data-a="skill-down" data-id="${sk.id}">Torna indietro</button>` : ''}
        <a class="btn sm sec" href="${ytSearch(sk.name + ' progressione tutorial')}" target="_blank" rel="noopener">▶ Video</a></div>`); }).join('');
    out += `<h2 class="section-title">🔥 Sfide</h2>`;
    out += CHALLENGES.map((c) => { const logs = state.challengeLog.filter((l) => l.id === c.id).sort((a, b) => b.date.localeCompare(a.date));
      const best = logs.length ? logs.reduce((b, l) => (c.unit === 'tempo' ? (l.sec < b.sec ? l : b) : (l.val > b.val ? l : b))) : null;
      return card('', `<h3>${esc(c.name)}</h3><p class="small">${esc(c.desc)}</p>${best ? `<p>🏆 Record: <strong>${c.unit === 'tempo' ? fmtSec(best.sec) : best.val + ' ' + c.unit}</strong> (${fmtRel(best.date)}) · ${logs.length} tentativi</p>` : ''}
        <form data-form="challenge" data-id="${c.id}" class="row"><label class="fld"><span>${c.unit === 'tempo' ? 'Tempo (mm:ss)' : c.unit[0].toUpperCase() + c.unit.slice(1)}</span><input name="v" required ${c.unit === 'tempo' ? 'placeholder="12:30"' : 'inputmode="numeric"'}></label><button class="btn sm">Registra</button></form>`); }).join('');
  }

  if (sub === 'esercizi') {
    out += `<p class="muted small">Immagini dall'archivio libero free-exercise-db. Tocca un esercizio per consigli e video.</p>`;
    for (const [w, label] of [['gym', 'Palestra'], ['both', 'Palestra e casa'], ['home', 'Corpo libero a casa']]) {
      out += `<h3 class="group">${label}</h3><ul class="exgrid">${EXERCISES.filter((e) => e.where === w).map((e) => `<li><button data-a="ex-info" data-id="${e.id}"><img src="${IMG_BASE}${e.img}/0.jpg" alt="" loading="lazy"><span>${esc(e.name)}</span></button></li>`).join('')}</ul>`;
    }
  }
  return out;
}
function fmtSec(s) { return `${Math.floor(s / 60)}:${pad(s % 60)}`; }

/* ---------------- PER TE */
function viewPerte() {
  let out = subtabs('perte', [['news', 'Notizie'], ['libri', 'Libri'], ['idee', 'Idee']]);
  const sub = ui.sub.perte;
  if (sub === 'news') {
    loadNews();
    if (!ui.news) return out + (ui.newsError ? empty('Notizie non disponibili: si aggiornano quando l\'app è pubblicata online (ogni mattina).') : empty('Carico…'));
    const topics = ui.news.topics || [];
    if (!topics.length) return out + empty('Le prime notizie arrivano domattina (si aggiornano da sole ogni giorno alle 6). Per averle subito: su GitHub → Actions → “Notizie del mattino” → Run workflow.');
    out += `<p class="muted small">Aggiornate ${ui.news.updated ? fmtRel(ui.news.updated.slice(0, 10)) : ''} · solo gli argomenti che hai scelto</p>
      <div class="chips">${['', ...topics.map((t) => t.name)].map((n) => `<button class="chip ${ui.newsTopic === n ? 'on' : ''}" data-a="news-topic" data-id="${esc(n)}">${n || 'Tutto'}</button>`).join('')}${state.savedNews.length ? `<button class="chip ${ui.newsTopic === '★' ? 'on' : ''}" data-a="news-topic" data-id="★">★ Salvate</button>` : ''}</div>`;
    const showItems = (items) => `<ul class="list news">${items.map((i) => { const saved = state.savedNews.some((s) => s.link === i.link);
      return `<li class="task"><div class="grow"><a href="${esc(i.link)}" target="_blank" rel="noopener">${esc(i.title)}</a><div class="meta">${esc(i.source || '')}${i.date ? ' · ' + fmtRel(i.date.slice(0, 10)) : ''}</div></div><button class="icon" data-a="news-save" data-link="${esc(i.link)}" aria-label="${saved ? 'Togli dalle salvate' : 'Salva'}">${saved ? '★' : '☆'}</button></li>`; }).join('')}</ul>`;
    if (ui.newsTopic === '★') out += showItems(state.savedNews);
    else for (const t of topics) { if (ui.newsTopic && ui.newsTopic !== t.name) continue; if (!t.items.length) continue; out += `<h3 class="group">${esc(t.name)}</h3>` + showItems(t.items.slice(0, ui.newsTopic ? 30 : 5)); }
    out += `<p class="muted small">Gli argomenti si cambiano nel file <code>news-config.json</code> del repository.</p>`;
  }
  if (sub === 'libri') {
    out += card('perte', `<form data-form="book-add" class="stack"><label class="fld"><span>Libro</span><input name="title" required placeholder="Titolo"></label><label class="fld"><span>Autore</span><input name="author" placeholder="facoltativo"></label><button class="btn">Aggiungi</button></form>`);
    for (const [st, label] of [['reading', '📖 In lettura'], ['todo', '📚 Da leggere'], ['done', '✅ Letti']]) {
      const items = state.books.filter((b) => b.status === st); if (!items.length) continue;
      out += `<h3 class="group">${label} <span class="muted">${items.length}</span></h3><ul class="list card-list">${items.map((b) => `<li class="task"><div class="grow"><div class="title">${esc(b.title)}</div><div class="meta">${esc(b.author || '')}${b.doneAt ? ' · finito ' + fmtDay(b.doneAt) : ''}</div></div>
        ${st !== 'done' ? `<button class="btn sm sec" data-a="book-next" data-id="${b.id}">${st === 'todo' ? 'Inizia' : 'Finito'}</button>` : ''}<button class="icon" data-a="book-del" data-id="${b.id}" aria-label="Elimina">✕</button></li>`).join('')}</ul>`;
    }
    if (!state.books.length) out += empty('Nessun libro. Le notizie "Libri" ti daranno spunti.');
  }
  if (sub === 'idee') {
    out += card('perte', `<form data-form="idea-add" class="stack"><label class="fld"><span>Idea</span><textarea name="text" required rows="2" placeholder="Un progetto, un regalo, una cosa da fare insieme…"></textarea></label>
      <label class="fld"><span>Tipo</span><select name="tag">${IDEA_TAGS.map((t) => `<option>${t}</option>`).join('')}</select></label><button class="btn">Salva idea</button></form>`);
    for (const tag of IDEA_TAGS) { const items = state.ideas.filter((i) => i.tag === tag); if (!items.length) continue;
      out += `<h3 class="group">${tag}</h3><ul class="list card-list">${items.map((i) => `<li class="task"><div class="grow">${esc(i.text)}</div><button class="btn sm ghost" data-a="idea-task" data-id="${i.id}">→ da fare</button><button class="icon" data-a="idea-del" data-id="${i.id}" aria-label="Elimina">✕</button></li>`).join('')}</ul>`; }
    if (!state.ideas.length) out += empty('Nessuna idea salvata.');
  }
  return out;
}

/* ================================================================ FOGLI (modali) */
function sheetContent() {
  const s = ui.sheet; if (!s) return '';
  if (s.name === 'capture') return `<h2>📥 Scrivi al volo</h2><form data-form="capture" class="stack"><label class="fld"><span>Cosa ti è venuto in mente?</span><textarea name="text" rows="3" required autofocus placeholder="es. comprare lampadina bagno"></textarea></label>
    <div class="row wrap">${[['inbox', '📥 Inbox'], ['task', '✅ Da fare'], ['shop', '🛒 Spesa'], ['idea', '💡 Idea']].map(([k, l], i) => `<label class="radio"><input type="radio" name="to" value="${k}" ${i === 0 ? 'checked' : ''}> ${l}</label>`).join('')}</div>
    <button class="btn">Salva</button></form><p class="muted small">Nel dubbio lascia "Inbox": lo smisti con calma.</p>`;
  if (s.name === 'task') {
    const t = state.tasks.find((x) => x.id === s.id); if (!t) return '';
    return `<h2>Modifica</h2><form data-form="task-save" data-id="${t.id}" class="stack"><label class="fld"><span>Titolo</span><input name="title" value="${esc(t.title)}" required></label>
      <div class="row"><label class="fld"><span>Area</span><select name="area">${AREAS.map((a) => `<option ${a === t.area ? 'selected' : ''}>${a}</option>`).join('')}</select></label><label class="fld"><span>Quando</span><input type="date" name="due" value="${t.due || ''}"></label></div>
      <div class="row"><label class="fld"><span>Ripeti</span><select name="repeat">${REPEATS.map(([v, l]) => `<option value="${v}" ${v === (t.repeat || '') ? 'selected' : ''}>${l}</option>`).join('')}</select></label><label class="fld"><span>Ora</span><input type="time" name="time" value="${t.time || ''}"></label></div>
      <label class="fld"><span>Note</span><textarea name="notes" rows="3">${esc(t.notes || '')}</textarea></label>
      <button class="btn">Salva</button><button type="button" class="btn ghost" data-a="task-del" data-id="${t.id}">Elimina</button></form>`;
  }
  if (s.name === 'recipe') {
    const r = recipeById(s.id); const fav = state.favRecipes.includes(r.id); const miss = missingFor(r);
    return `<h2>${esc(r.name)}</h2><p class="muted">~${r.kcal} kcal · ${r.prot} g proteine · ${r.min} minuti · ${r.m.length ? 'stagione: ' + r.m.map((m) => MONTHS[m - 1].slice(0, 3)).join(' ') : 'tutto l\'anno'}</p>
      <h3>Ingredienti (1 porzione)</h3><ul class="plain ing">${r.ing.map(([n, q]) => `<li class="${pantryHas(n) ? 'ok' : ''}">${pantryHas(n) ? '✓' : '•'} ${esc(n)} <span class="muted">${esc(q)}</span></li>`).join('')}</ul>
      <h3>Procedimento</h3><p>${esc(r.steps)}</p>
      <div class="stack">${miss.length ? `<button class="btn" data-a="recipe-shop" data-id="${r.id}">🛒 Aggiungi i ${miss.length} ingredienti mancanti</button>` : ''}
      <button class="btn sec" data-a="recipe-fav" data-id="${r.id}">${fav ? '★ Tra i preferiti' : '☆ Aggiungi ai preferiti'}</button>
      <a class="btn ghost" href="${ytSearch(r.name + ' ricetta')}" target="_blank" rel="noopener">▶ Cerca un video</a></div>`;
  }
  if (s.name === 'meal') {
    const kind = slotKind(s.slot); const cur = (state.mealPlan[s.date] || {})[s.slot] || '';
    const m = parseISO(s.date).getMonth() + 1;
    const list = RECIPES.filter((r) => r.kind.includes(kind) && inSeason(r, m)).sort((a, b) => (state.favRecipes.includes(b.id) - state.favRecipes.includes(a.id)));
    return `<h2>${SLOTS.find((x) => x.id === s.slot).label} · ${fmtDay(s.date)}</h2>
      <form data-form="meal-text" class="row"><label class="fld grow"><span>Scrivi tu</span><input name="text" value="${recipeById(cur) ? '' : esc(cur)}" placeholder="es. avanzi di ieri"></label><button class="btn">OK</button></form>
      <h3>Oppure scegli (di stagione)</h3><ul class="list">${list.map((r) => `<li><button class="recipe ${cur === r.id ? 'sel' : ''}" data-a="meal-set" data-id="${r.id}"><span class="title">${state.favRecipes.includes(r.id) ? '★ ' : ''}${esc(r.name)}</span><span class="meta">~${r.kcal} kcal · ${r.prot} g prot</span></button></li>`).join('')}</ul>
      ${cur ? '<button class="btn ghost" data-a="meal-clear">Svuota</button>' : ''}`;
  }
  if (s.name === 'ex') {
    const e = EX[s.id];
    return `<h2>${esc(e.name)}</h2><div class="exphotos"><img src="${IMG_BASE}${e.img}/0.jpg" alt="${esc(e.name)}: posizione iniziale"><img src="${IMG_BASE}${e.img}/1.jpg" alt="${esc(e.name)}: posizione finale"></div>
      <p><strong>Muscoli:</strong> ${esc(e.mus)}</p><p class="tip">💡 ${esc(e.tip)}</p>
      <div class="stack"><a class="btn sec" href="${ytSearch(e.name + ' esecuzione corretta')}" target="_blank" rel="noopener">▶ Video in italiano</a><a class="btn ghost" href="${ytSearch(EXERCISES.find((x) => x.id === s.id).img.replace(/_/g, ' ') + ' form tutorial')}" target="_blank" rel="noopener">▶ Video in inglese</a></div>`;
  }
  if (s.name === 'tpl') {
    const t = s.draft;
    return `<h2>Scheda</h2><form data-form="tpl-save" class="stack"><label class="fld"><span>Nome</span><input name="name" value="${esc(t.name)}" required></label>
      <label class="fld"><span>Tipo</span><select name="type">${[['gym', 'Palestra'], ['home', 'Casa'], ['bike', 'Bici'], ['skill', 'Skill']].map(([v, l]) => `<option value="${v}" ${t.type === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <ul class="list">${t.items.map((it, i) => `<li class="tpl-item"><select data-a-change="tpl-ex" data-i="${i}" aria-label="Esercizio ${i + 1}">${EXERCISES.map((e) => `<option value="${e.id}" ${e.id === it.ex ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}</select>
        <input class="mini" inputmode="numeric" value="${it.s}" data-a-input="tpl-s" data-i="${i}" aria-label="Serie"> × <input class="mini" value="${esc(it.r)}" data-a-input="tpl-r" data-i="${i}" aria-label="Ripetizioni">
        <button type="button" class="icon" data-a="tpl-up" data-i="${i}" aria-label="Sposta su">↑</button><button type="button" class="icon" data-a="tpl-rm" data-i="${i}" aria-label="Togli">✕</button></li>`).join('')}</ul>
      <button type="button" class="btn ghost sm" data-a="tpl-add">＋ Esercizio</button><button class="btn">Salva scheda</button>
      ${state.templates.some((x) => x.id === t.id) ? `<button type="button" class="btn ghost" data-a="tpl-del">Elimina scheda</button>` : ''}</form>`;
  }
  if (s.name === 'review') {
    const ws = weekStart(addDays(todayISO(), new Date().getDay() === 0 ? 1 : 0));
    const steps = [
      ['📥 Svuota l\'inbox', `${state.inbox.length} cose da smistare`, 'fare', 'inbox'],
      ['✅ Cose da fare', `${state.tasks.filter((t) => !t.done && t.due && t.due < addDays(ws, 7)).length} in scadenza nei prossimi 7 giorni. Dai una data a quelle importanti senza data.`, 'fare', 'elenco'],
      ['💪 Allenamenti', `Controlla il piano della settimana (palestra, casa, bici).`, 'allena', 'settimana'],
      ['🍽 Pasti', 'Riempi il piano, poi genera la spesa.', 'cucina', 'piano'],
      ['🛒 Spesa', `${state.shopping.filter((x) => !x.done).length} cose in lista.`, 'cucina', 'spesa'],
      ['⚖️ Peso', 'Pesati e segna il peso (stessa ora, a digiuno).', 'allena', 'progressi'],
    ];
    s.done = s.done || {};
    return `<h2>🧭 Revisione della settimana</h2><p class="muted">Un passo alla volta: tocca "Vai", poi torna qui con il tasto 🧭 in alto.</p>
      <ol class="review">${steps.map(([t, d, tab, sub], i) => `<li class="${s.done[i] ? 'ok' : ''}"><button class="check" data-a="rev-check" data-i="${i}" aria-label="Fatto: ${esc(t)}">${s.done[i] ? '✓' : ''}</button><div class="grow"><strong>${t}</strong><div class="meta">${d}</div></div><button class="btn sm sec" data-a="rev-go" data-tab="${tab}" data-sub="${sub}" data-i="${i}">Vai</button></li>`).join('')}</ol>
      <button class="btn" data-a="rev-finish">Revisione completata</button>`;
  }
  if (s.name === 'settings') {
    return `<h2>⚙️ Impostazioni</h2><div class="stack"><label class="fld"><span>Tema</span><select data-a-change="theme">${[['auto', 'Automatico'], ['light', 'Chiaro'], ['dark', 'Scuro']].map(([v, l]) => `<option value="${v}" ${state.settings.theme === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <h3>Backup</h3><p class="muted small">I dati sono solo su questo telefono. Ultimo export: ${state.lastExport ? fmtRel(state.lastExport.slice(0, 10)) : 'mai'}.</p>
      <button class="btn" data-a="export">💾 Esporta backup</button><label class="btn sec">📂 Importa backup<input type="file" accept="application/json,.json" data-a-change="import" hidden></label>
      <h3>Privacy</h3><p class="small muted">Nessun server, nessun account, nessuna notifica. Il codice è pubblico, i tuoi dati no: restano nel telefono finché non esporti un backup.</p>
      <button class="btn ghost" data-a="wipe">Cancella tutti i dati</button></div>`;
  }
  return '';
}
function renderSheet() {
  const el = $('#sheet'); const inner = sheetContent();
  if (!inner) { el.hidden = true; el.innerHTML = ''; document.body.classList.remove('noscroll'); return; }
  el.hidden = false; document.body.classList.add('noscroll');
  el.innerHTML = `<div class="sheet-bg" data-a="close"></div><div class="sheet" role="dialog" aria-modal="true"><button class="icon close" data-a="close" aria-label="Chiudi">✕</button>${inner}</div>`;
  const af = el.querySelector('[autofocus]'); if (af) setTimeout(() => af.focus(), 50);
}

/* ================================================================ RENDER */
const TABS = [['oggi', 'Oggi', '☀️'], ['fare', 'Da fare', '✅'], ['cucina', 'Cucina', '🍽'], ['allena', 'Allena', '💪'], ['perte', 'Per te', '📰']];
function render() {
  document.documentElement.dataset.theme = state.settings.theme;
  document.body.dataset.tab = ui.tab;
  const views = { oggi: viewOggi, fare: viewFare, cucina: viewCucina, allena: viewAllena, perte: viewPerte };
  $('#main').innerHTML = views[ui.tab]();
  $('#tabs').innerHTML = TABS.map(([id, label, icon]) => `<button class="tab t-${id} ${ui.tab === id ? 'on' : ''}" data-a="tab" data-id="${id}" aria-current="${ui.tab === id ? 'page' : 'false'}"><span aria-hidden="true">${icon}</span>${label}${id === 'fare' && state.inbox.length ? '<i class="dot" aria-label="inbox da smistare"></i>' : ''}</button>`).join('');
  $('#title').textContent = TABS.find((t) => t[0] === ui.tab)[1] === 'Oggi' ? 'Pyxis' : TABS.find((t) => t[0] === ui.tab)[1];
  renderSheet(); tickTimer();
}

/* ================================================================ AZIONI */
function setPath(obj, path, val) { const ks = path.split('.'); let o = obj; for (const k of ks.slice(0, -1)) o = o[k]; o[ks[ks.length - 1]] = val; }
function exportBackup() {
  state.lastExport = new Date().toISOString(); save();
  download(`pyxis-backup-${todayISO()}.json`, JSON.stringify({ app: 'pyxis', exportedAt: state.lastExport, data: state }, null, 1), 'application/json');
  toast('Backup esportato'); render();
}

const actions = {
  tab: (el) => { ui.tab = el.dataset.id; window.scrollTo(0, 0); render(); },
  sub: (el) => { ui.sub[el.dataset.tab] = el.dataset.id; render(); },
  go: (el) => { ui.tab = el.dataset.tab; if (el.dataset.sub) ui.sub[ui.tab] = el.dataset.sub; window.scrollTo(0, 0); render(); },
  close: () => closeSheet(),
  capture: () => openSheet('capture'),
  settings: () => openSheet('settings'),
  review: () => openSheet('review', { done: (ui.reviewDone = ui.reviewDone || {}) }),
  'rev-check': (el) => { ui.reviewDone[el.dataset.i] = !ui.reviewDone[el.dataset.i]; renderSheet(); },
  'rev-go': (el) => { ui.reviewDone[el.dataset.i] = true; ui.tab = el.dataset.tab; ui.sub[ui.tab] = el.dataset.sub; ui.sheet = null; document.body.classList.add('reviewing'); render(); window.scrollTo(0, 0); },
  'rev-finish': () => { state.lastReview = todayISO(); ui.reviewDone = {}; document.body.classList.remove('reviewing'); save(); closeSheet(); render(); toast('Settimana pianificata 🧭'); },
  'task-done': (el) => completeTask(el.dataset.id),
  'task-edit': (el) => openSheet('task', { id: el.dataset.id }),
  'task-del': (el) => { state.tasks = state.tasks.filter((t) => t.id !== el.dataset.id); save(); closeSheet(); render(); },
  'task-ics': (el) => { const t = state.tasks.find((x) => x.id === el.dataset.id); download(`${t.title.slice(0, 40).replace(/[^\w\- ]+/g, '')}.ics`, icsFor(t), 'text/calendar'); },
  area: (el) => { ui.areaFilter = el.dataset.id; render(); },
  'toggle-done': () => { ui.showDone = !ui.showDone; render(); },
  'clear-done': () => { if (confirm('Eliminare tutte le cose completate?')) { state.tasks = state.tasks.filter((t) => !t.done); save(); render(); } },
  'inbox-del': (el) => { state.inbox = state.inbox.filter((i) => i.id !== el.dataset.id); save(); render(); },
  'inbox-move': (el) => {
    const i = state.inbox.find((x) => x.id === el.dataset.id); if (!i) return; const to = el.dataset.to;
    if (to === 'task') state.tasks.push({ id: uid('t'), title: i.text, area: 'Personale', due: null, repeat: '', done: false });
    if (to === 'shop') i.text.split(',').forEach((n) => addShopping(n));
    if (to === 'book') state.books.push({ id: uid('b'), title: i.text, author: '', status: 'todo' });
    if (to === 'idea') state.ideas.push({ id: uid('i'), text: i.text, tag: 'Altro' });
    state.inbox = state.inbox.filter((x) => x !== i); save(); render(); toast('Spostato ✓');
  },
  // cucina
  'pick-meal': (el) => openSheet('meal', { date: el.dataset.date, slot: el.dataset.slot }),
  'meal-set': (el) => { const { date, slot } = ui.sheet; (state.mealPlan[date] = state.mealPlan[date] || {})[slot] = el.dataset.id; save(); closeSheet(); render(); },
  'meal-clear': () => { const { date, slot } = ui.sheet; if (state.mealPlan[date]) delete state.mealPlan[date][slot]; save(); closeSheet(); render(); },
  'plan-week': (el) => { ui.planWeek = addDays(ui.planWeek, +el.dataset.n); render(); },
  'plan-to-shop': () => {
    let n = 0; const days = Array.from({ length: 7 }, (_, i) => addDays(ui.planWeek, i));
    for (const d of days) for (const v of Object.values(state.mealPlan[d] || {})) { const r = recipeById(v); if (r) for (const [ing, q] of missingFor(r)) if (addShopping(ing, q)) n++; }
    save(); toast(n ? `${n} ingredienti aggiunti alla spesa` : 'Niente da aggiungere: hai già tutto (o il piano è vuoto)'); if (n) { ui.sub.cucina = 'spesa'; render(); }
  },
  'plan-auto': () => {
    const days = Array.from({ length: 7 }, (_, i) => addDays(ui.planWeek, i)); let n = 0;
    for (const d of days) { const m = parseISO(d).getMonth() + 1; const p = (state.mealPlan[d] = state.mealPlan[d] || {});
      for (const s of SLOTS) { if (p[s.id]) continue; const opts = RECIPES.filter((r) => r.kind.includes(slotKind(s.id)) && inSeason(r, m));
        const fav = opts.filter((r) => state.favRecipes.includes(r.id)); const pool = fav.length && Math.random() < 0.5 ? fav : opts;
        if (pool.length) { p[s.id] = pool[Math.floor(Math.random() * pool.length)].id; n++; } } }
    save(); render(); toast(`${n} pasti proposti: toccali per cambiarli`);
  },
  'shop-toggle': (el) => { const s = state.shopping.find((x) => x.id === el.dataset.id); s.done = !s.done; save(); render(); },
  'shop-del': (el) => { state.shopping = state.shopping.filter((x) => x.id !== el.dataset.id); save(); render(); },
  'shop-to-pantry': () => {
    const got = state.shopping.filter((s) => s.done);
    for (const g of got) if (!state.pantry.some((p) => norm(p.name) === norm(g.name)) && g.aisle !== 'Casa e igiene') state.pantry.push({ id: uid('p'), name: g.name, exp: '' });
    state.shopping = state.shopping.filter((s) => !s.done); save(); render(); toast(`${got.length} cose in dispensa`);
  },
  'shop-clear': () => { state.shopping = state.shopping.filter((s) => !s.done); save(); render(); },
  'pantry-del': (el) => { state.pantry = state.pantry.filter((p) => p.id !== el.dataset.id); save(); render(); },
  'pantry-used': (el) => { const p = state.pantry.find((x) => x.id === el.dataset.id); addShopping(p.name); state.pantry = state.pantry.filter((x) => x !== p); save(); render(); toast(`${p.name} rimesso nella spesa`); },
  recipe: (el) => openSheet('recipe', { id: el.dataset.id }),
  'recipe-fav': (el) => { const id = el.dataset.id; state.favRecipes = state.favRecipes.includes(id) ? state.favRecipes.filter((x) => x !== id) : [...state.favRecipes, id]; save(); render(); },
  'recipe-shop': (el) => { const r = recipeById(el.dataset.id); let n = 0; for (const [i, q] of missingFor(r)) if (addShopping(i, q)) n++; save(); toast(`${n} ingredienti in lista`); render(); },
  rf: (el) => { const rf = ui.recipeFilter; const k = el.dataset.k; if (k === 'kind') rf.kind = rf.kind === el.dataset.v ? '' : el.dataset.v; else rf[k] = !rf[k]; render(); },
  // allenamento
  start: (el) => { if (state.activeSession) { toast('Hai già un allenamento in corso'); ui.tab = 'allena'; ui.sub.allena = 'sessione'; render(); return; } startSession(el.dataset.id); },
  'plan-suggest': () => { state.weekPlan = { ...SUGGESTED_PLAN }; save(); render(); },
  'set-done': (el) => { const x = state.activeSession.items[el.dataset.i].sets[el.dataset.j]; x.done = !x.done;
    if (x.done && !x.r) x.r = String(repRange(state.activeSession.items[el.dataset.i].r)[1] || '');
    save(); render(); if (x.done) startTimer(state.settings.restSec); },
  'set-add': (el) => { const it = state.activeSession.items[el.dataset.i]; const last = it.sets[it.sets.length - 1]; it.sets.push({ w: last ? last.w : '', r: '', done: false }); save(); render(); },
  'ex-remove': (el) => { if (!confirm('Togliere questo esercizio dall\'allenamento?')) return; state.activeSession.items.splice(+el.dataset.i, 1); save(); render(); },
  'ex-info': (el) => openSheet('ex', { id: el.dataset.id }),
  rest: (el) => { state.settings.restSec = +el.dataset.v; save(); render(); },
  finish: () => finishSession(),
  discard: () => { if (confirm('Annullare l\'allenamento in corso? I dati inseriti andranno persi.')) { state.activeSession = null; ui.timer = null; save(); render(); } },
  'timer-stop': () => { ui.timer = null; tickTimer(); },
  'timer-add': () => { if (ui.timer) ui.timer.end += 30000; tickTimer(); },
  'session-del': (el) => { if (confirm('Eliminare questo allenamento?')) { state.sessions = state.sessions.filter((s) => s.id !== el.dataset.id); save(); render(); } },
  'skill-up': (el) => { const sk = SKILLS.find((x) => x.id === el.dataset.id); state.skills[sk.id] = Math.min((state.skills[sk.id] || 0) + 1, sk.steps.length); state.skillLog.push({ id: sk.id, level: state.skills[sk.id], date: todayISO() }); save(); render(); toast(state.skills[sk.id] >= sk.steps.length ? `🏆 ${sk.name} completata!` : 'Livello superato 🎉'); },
  'skill-down': (el) => { state.skills[el.dataset.id] = Math.max(0, (state.skills[el.dataset.id] || 0) - 1); save(); render(); },
  'tpl-edit': (el) => openSheet('tpl', { draft: JSON.parse(JSON.stringify(tplById(el.dataset.id))) }),
  'tpl-new': () => openSheet('tpl', { draft: { id: uid('t'), name: 'Nuova scheda', type: 'gym', items: [{ ex: 'panca', s: 3, r: '8-10' }] } }),
  'tpl-add': () => { ui.sheet.draft.items.push({ ex: 'pushup', s: 3, r: '8-12' }); renderSheet(); },
  'tpl-rm': (el) => { ui.sheet.draft.items.splice(+el.dataset.i, 1); renderSheet(); },
  'tpl-up': (el) => { const i = +el.dataset.i; if (i > 0) { const a = ui.sheet.draft.items; [a[i - 1], a[i]] = [a[i], a[i - 1]]; renderSheet(); } },
  'tpl-del': () => { const id = ui.sheet.draft.id; if (!confirm('Eliminare la scheda?')) return; state.templates = state.templates.filter((t) => t.id !== id); for (const k of Object.keys(state.weekPlan)) if (state.weekPlan[k] === id) state.weekPlan[k] = ''; save(); closeSheet(); render(); },
  // per te
  'news-topic': (el) => { ui.newsTopic = el.dataset.id; render(); },
  'news-save': (el) => {
    const link = el.dataset.link; const ex = state.savedNews.find((s) => s.link === link);
    if (ex) state.savedNews = state.savedNews.filter((s) => s !== ex);
    else { const it = (ui.news.topics || []).flatMap((t) => t.items).find((i) => i.link === link); if (it) state.savedNews.unshift(it); }
    save(); render();
  },
  'book-next': (el) => { const b = state.books.find((x) => x.id === el.dataset.id); if (b.status === 'todo') b.status = 'reading'; else { b.status = 'done'; b.doneAt = todayISO(); toast('📚 Un altro libro finito!'); } save(); render(); },
  'book-del': (el) => { state.books = state.books.filter((b) => b.id !== el.dataset.id); save(); render(); },
  'idea-del': (el) => { state.ideas = state.ideas.filter((i) => i.id !== el.dataset.id); save(); render(); },
  'idea-task': (el) => { const i = state.ideas.find((x) => x.id === el.dataset.id); state.tasks.push({ id: uid('t'), title: i.text, area: i.tag === 'Casa' ? 'Casa' : 'Personale', due: null, repeat: '', done: false }); state.ideas = state.ideas.filter((x) => x !== i); save(); render(); toast('Ora è nelle cose da fare'); },
  // impostazioni
  export: () => exportBackup(),
  wipe: () => { if (confirm('Cancellare TUTTI i dati di Pyxis da questo telefono?') && confirm('Sicuro? Senza backup non si recuperano.')) { state = emptyState(); save(); closeSheet(); render(); } },
};

const forms = {
  capture: (f, fd) => {
    const text = fd.get('text').trim(); const to = fd.get('to'); if (!text) return;
    if (to === 'inbox') state.inbox.unshift({ id: uid('in'), text, at: new Date().toISOString() });
    if (to === 'task') state.tasks.push({ id: uid('t'), title: text, area: 'Personale', due: null, repeat: '', done: false });
    if (to === 'shop') text.split(',').forEach((n) => addShopping(n));
    if (to === 'idea') state.ideas.push({ id: uid('i'), text, tag: 'Altro' });
    save(); closeSheet(); render(); toast('Salvato ✓');
  },
  'task-add': (f, fd) => {
    state.tasks.push({ id: uid('t'), title: fd.get('title').trim(), area: fd.get('area'), due: fd.get('due') || null, time: fd.get('time') || '', repeat: fd.get('repeat') || '', done: false });
    if (fd.get('repeat') && !fd.get('due')) state.tasks[state.tasks.length - 1].due = todayISO();
    save(); render(); toast('Aggiunto ✓'); setTimeout(() => { const i = $('[data-form="task-add"] input[name=title]'); if (i) i.focus(); }, 30);
  },
  'task-save': (f, fd) => {
    const t = state.tasks.find((x) => x.id === f.dataset.id);
    Object.assign(t, { title: fd.get('title').trim(), area: fd.get('area'), due: fd.get('due') || null, time: fd.get('time') || '', repeat: fd.get('repeat') || '', notes: fd.get('notes') });
    if (t.repeat && !t.due) t.due = todayISO();
    save(); closeSheet(); render();
  },
  'shop-add': (f, fd) => { let n = 0; fd.get('name').split(',').forEach((x) => { if (addShopping(x)) n++; }); save(); render(); if (!n) toast('Già in lista'); setTimeout(() => $('[data-form="shop-add"] input').focus(), 30); },
  'pantry-add': (f, fd) => { fd.get('name').split(',').map((x) => x.trim()).filter(Boolean).forEach((name) => state.pantry.push({ id: uid('p'), name, exp: fd.get('exp') || '' })); save(); render(); },
  'meal-text': (f, fd) => { const { date, slot } = ui.sheet; const v = fd.get('text').trim(); const p = (state.mealPlan[date] = state.mealPlan[date] || {}); if (v) p[slot] = v; else delete p[slot]; save(); closeSheet(); render(); },
  'body-add': (f, fd) => { const kg = num(fd.get('kg')); if (!kg) return toast('Peso non valido'); const date = fd.get('date') || todayISO(); state.body = state.body.filter((b) => b.date !== date).concat({ date, kg }); save(); render(); },
  challenge: (f, fd) => {
    const c = CHALLENGES.find((x) => x.id === f.dataset.id); const v = fd.get('v').trim(); let rec;
    if (c.unit === 'tempo') { const m = v.match(/^(\d+)(?:[:.,](\d{1,2}))?$/); if (!m) return toast('Scrivi il tempo come 12:30'); rec = { id: c.id, date: todayISO(), sec: +m[1] * 60 + +(m[2] || 0) }; }
    else { const n = parseInt(v, 10); if (!n) return toast('Numero non valido'); rec = { id: c.id, date: todayISO(), val: n }; }
    state.challengeLog.push(rec); save(); render(); toast('Registrato 🔥');
  },
  'tpl-save': (f, fd) => {
    const d = ui.sheet.draft; d.name = fd.get('name').trim() || 'Scheda'; d.type = fd.get('type');
    d.items = d.items.map((it) => ({ ex: it.ex, s: Math.max(1, parseInt(it.s, 10) || 3), r: String(it.r || '8-12') }));
    const i = state.templates.findIndex((t) => t.id === d.id); if (i >= 0) state.templates[i] = d; else state.templates.push(d);
    save(); closeSheet(); render(); toast('Scheda salvata');
  },
  'book-add': (f, fd) => { state.books.push({ id: uid('b'), title: fd.get('title').trim(), author: fd.get('author').trim(), status: 'todo' }); save(); render(); },
  'idea-add': (f, fd) => { state.ideas.push({ id: uid('i'), text: fd.get('text').trim(), tag: fd.get('tag') }); save(); render(); },
};

const changes = {
  'week-plan': (el) => { state.weekPlan[el.dataset.wd] = el.value; save(); render(); },
  'sess-date': (el) => { if (el.value) { state.activeSession.date = el.value; save(); } },
  'ex-add': (el) => { if (!el.value) return; state.activeSession.items.push({ ex: el.value, r: '8-12', s: 3, sets: [{ w: '', r: '', done: false }, { w: '', r: '', done: false }, { w: '', r: '', done: false }] }); save(); render(); },
  'progress-ex': (el) => { ui.progressEx = el.value; render(); },
  'tpl-ex': (el) => { ui.sheet.draft.items[+el.dataset.i].ex = el.value; },
  theme: (el) => { state.settings.theme = el.value; save(); render(); },
  import: async (el) => {
    try {
      const obj = JSON.parse(await el.files[0].text());
      if (!obj || obj.app !== 'pyxis' || !obj.data) throw new Error('Questo file non è un backup di Pyxis');
      if (!confirm('Sostituire i dati attuali con quelli del backup?')) return;
      state = normalizeState(obj.data); save(); closeSheet(); render(); toast('Backup importato ✓');
    } catch (e) { toast(e.message); } finally { el.value = ''; }
  },
};
const inputs = {
  'recipe-q': (el) => { ui.recipeFilter.q = el.value; clearTimeout(inputs._t); inputs._t = setTimeout(() => { const pos = el.selectionStart; render(); const n = $('[data-a-input="recipe-q"]'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }, 300); },
  'tpl-s': (el) => { ui.sheet.draft.items[+el.dataset.i].s = el.value; },
  'tpl-r': (el) => { ui.sheet.draft.items[+el.dataset.i].r = el.value; },
};

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-a]'); if (!el || el.disabled) return;
  const fn = actions[el.dataset.a]; if (fn) { e.preventDefault(); fn(el); }
});
document.addEventListener('submit', (e) => {
  const f = e.target.closest('[data-form]'); if (!f) return; e.preventDefault();
  const fn = forms[f.dataset.form]; if (fn) fn(f, new FormData(f));
});
document.addEventListener('change', (e) => { const el = e.target.closest('[data-a-change]'); if (el && changes[el.dataset.aChange]) changes[el.dataset.aChange](el); });
document.addEventListener('input', (e) => {
  const el = e.target;
  if (el.dataset.bind && state.activeSession) { setPath(state.activeSession, el.dataset.bind, el.value); save(); return; }
  if (el.dataset.aInput && inputs[el.dataset.aInput]) inputs[el.dataset.aInput](el);
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && ui.sheet) closeSheet(); });

/* avvio */
render();
loadNews();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
