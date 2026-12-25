# Bakom – Sveriges Bästa Restauranger & Hotell

Interactive map of Swedish restaurants and hotels aggregating data from 6 sources: White Guide, Krogguiden, Guide Michelin, SvD, DN, and DI Weekend – enriched with Google Places. Every place has two scores from 0 to 100: one from critics and one from people.

**Regions**: Stockholm, Göteborg, Malmö, and rest of Sweden – each with per-region rankings.

## Getting Started

```bash
pnpm install
pnpm dev           # Start dev server at http://localhost:3000
```

## Data

Venues are collected and scored in a separate private repository, [bakom-data](https://github.com/joakimstrandell/bakom-data), which saves them to the database that the app reads. Without `DATABASE_URL`, the app shows a few invented places, so it runs without any setup. See [docs/data-loading.md](docs/data-loading.md).

## Scores

- **Critics**: guides and newspapers (Michelin, White Guide, Falstaff, SvD, DN, DI Weekend).
- **People**: visitors on Google, Thatsup and Krogguiden. The more people who like a place, the higher it ranks.

A switch above the list and on the map chooses which one sets the order, the colors and the score filter (`src/lib/sides.ts`). Critics have rated only some places, so their list is shorter. How the scores are calculated is described in `docs/pipeline.md` in bakom-data.

## URL Structure

```
/              Restaurants (default)
/r/:id         Restaurant detail
/h             Hotels
/h/:id         Hotel detail
```

## Documentation

- [docs/i18n.md](docs/i18n.md) – Internationalization (Swedish/English)
- [docs/ui-patterns.md](docs/ui-patterns.md) – Frontend UI conventions

## Tech Stack

- **Frontend**: TanStack Start, React 19, Leaflet, UI SDK, CSS Modules
- **Analytics**: Vercel Analytics + Speed Insights
- **Build**: Vite, Nitro
