# Bakom – Sveriges Bästa Restauranger & Hotell

Interactive map of Swedish restaurants and hotels aggregating data from 6 sources: White Guide, Krogguiden, Guide Michelin, SvD, DN, and DI Weekend – enriched with Google Places. Every place has a score from 0 to 100, which combines the views of critics and people.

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

The **total** score is the average of the two, but the people's score weighs less when few have voted. A place that only one side has rated gets a slightly lower total than that score, unless the score is low. It is what the app ranks by at first. The sort menu can rank by either side instead, which also changes the map colors and the score filter (`src/lib/sorting.ts`). Ranking by critics leaves out the many places they haven't rated. How the scores are calculated is described in `docs/pipeline.md` in bakom-data.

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
