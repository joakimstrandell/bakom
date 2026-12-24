# Bakom – Sveriges Bästa Restauranger & Hotell

Interactive map of Swedish restaurants and hotels aggregating data from 6 sources: White Guide, Krogguiden, Guide Michelin, SvD, DN, and DI Weekend – enriched with Google Places. Features the **Bakom Score** – a 0–100 weighted rating combining expert reviews and crowd ratings.

**Regions**: Stockholm, Göteborg, Malmö, and rest of Sweden – each with per-region rankings.

## Getting Started

```bash
pnpm install
pnpm dev           # Start dev server at http://localhost:3000
```

## Data

The venue data is collected and scored in a separate private repository, [bakom-data](https://github.com/joakimstrandell/bakom-data). It writes the files in `pipeline/.data/optimized/` and `public/sitemap.xml`; run `pnpm pipeline:publish` there to update them here, then commit them to deploy.

## Bakom Score

The **Bakom Score** (0–100) aggregates ratings from Michelin, White Guide, SvD, DN, DI Weekend, Krogguiden, and Google with source-appropriate weighting, prestige-aware averaging, diversity dampening, time decay, and prestige ceilings.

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

- **Frontend**: TanStack Start, React 19, Leaflet, Tailwind CSS, Radix UI
- **Analytics**: Vercel Analytics + Speed Insights
- **Build**: Vite, Nitro
