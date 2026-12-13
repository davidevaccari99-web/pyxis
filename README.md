# Pyxis 🧭

Hub personale in italiano, installabile sulla schermata Home dell'iPhone (PWA). Funziona offline.
**I dati restano solo sul telefono** (localStorage): nessun server, nessun account, nessuna notifica, nessun costo.
Questo repository contiene solo codice: nessun dato personale.

## Sezioni

- **Oggi**: allenamento del giorno, cose in scadenza, pasti, inbox da smistare, cibi in scadenza, 3 notizie
- **＋ Scrivi al volo**: un tasto sempre visibile per annotare un'idea in 2 secondi (Inbox, Da fare, Spesa, Idea)
- **Da fare**: aree (Personale, Casa, Lavoro, Burocrazia, Auto, Salute), scadenze, ricorrenze (↻), esporta su Calendario (📅 → file .ics)
- **Cucina**: piano pasti settimanale con 6 pasti al giorno, ricette mediterranee di stagione orientate alla massa,
  spesa generata dal piano e ordinata per reparto, dispensa con scadenze, frutta e verdura di stagione del mese
- **Allena**: piano settimanale, schede compilabili (palestra, casa, bici, skill) che ricordano i pesi dell'ultima volta,
  suggerimenti di sovraccarico progressivo, timer di recupero, record e grafici (1RM stimato), costanza, peso corporeo,
  km in bici, progressioni (verticale, L-sit, trazioni, pistol, muscle-up), sfide con record, archivio esercizi con immagini e video
- **Per te**: notizie filtrate sugli argomenti scelti, libri (da leggere / in lettura / letti), idee
- **🧭 Revisione della settimana**: percorso guidato di 10 minuti (compare la domenica o dopo 6 giorni)
- **⚙️ Backup**: esporta/importa un file JSON; avviso se l'ultimo export ha più di 2 settimane

## Notizie

`.github/workflows/news.yml` gira ogni mattina, legge gli argomenti di `news-config.json`, cerca le notizie degli
ultimi 7 giorni, toglie doppioni e parole escluse, e aggiorna `news.json`. Per cambiare argomenti modifica `news-config.json`.
Per aggiornarle subito: **Actions → Notizie del mattino → Run workflow**.

## Sviluppo

```bash
npm install
npm test          # prove automatiche con Playwright
npm run serve     # http://127.0.0.1:4173
```

Immagini degli esercizi: [free-exercise-db](https://github.com/yuhonas/free-exercise-db) (pubblico dominio).
