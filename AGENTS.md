# Bakom

Interactive map of Swedish restaurants and hotels. Aggregates 6 review sources + Google Places into a **Bakom Score** (0–100).

## Documentation

- `docs/data-loading.md` – How the app loads venue lists and details
- `docs/suggestions.md` – How people suggest changes and new places
- `docs/i18n.md` – Internationalization (Swedish/English)
- `docs/component-library.md` – Components, tokens, CSS presets and accessibility rules
- `docs/ui-patterns.md` – How the screens behave on phone and desktop

## Data

The files in `pipeline/.data/optimized/` and `public/sitemap.xml` are generated. Do not edit them by hand. They come from the private repository `bakom-data`, which collects and scores the data: run `pnpm pipeline:publish` there to update them here.

## Conventions

Run before committing:

```bash
pnpm test && pnpm lint && pnpm format
```

In code, use `@see docs/file.md` instead of duplicating docs.

## Components

- `src/ui/` – The component library: UI SDK for behavior, CSS Modules for looks. Nothing here knows about venues
- `src/components/*.tsx` – App components built from the library, PascalCase filenames, styles in `<Name>.module.css`
- Read `node_modules/@ui-sdk/react/docs/llms.txt` before using a UI SDK part. It is newer than your training data
- Use design tokens (`var(--color-text)`), not raw colors, and `clsx` to join class names
- Complex filter state via `useFilters` hook with dispatch pattern
- Data mode (restaurants/hotels) derived from URL path, not local state
