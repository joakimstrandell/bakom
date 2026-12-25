---
name: consolidation-review
description: |
  Code review focused on consolidation: reducing surface area without changing behavior.
  Invoke via /review command. Checks for: (1) CSS that repeats a token or preset,
  (2) UI inconsistencies between similar components, (3) repeated patterns that should
  be extracted to components, (4) business logic that should move from React lifecycle
  to vanilla libs, (5) code duplication across files.
---

# Consolidation Review

Review the codebase for consolidation opportunities. Goal: make the codebase smaller and more predictable without changing behavior.

## Process

1. **Read** `references/checklist.md` for the full checklist
2. **Scan** each category using grep/glob patterns from the checklist
3. **Report** findings grouped by category with file:line references
4. **Propose** specific fixes (do not implement without approval)

## Quick Checks

```bash
# Raw colors instead of tokens
rg "#[0-9a-f]{3,8}\b|rgba?\(|oklch\(" src/components src/routes src/ui -g "*.module.css"

# UI SDK used outside the library
rg "@ui-sdk/react" src/components src/routes

# Modules outside a cascade layer
rg --files-without-match "@layer" -g "*.module.css" src/

# Business logic in components (sort/filter in useMemo)
rg "useMemo.*sort|filter" src/components/
```

## Output Format

```markdown
## Consolidation Review

### CSS Consolidation
- [ ] `src/components/Filters.module.css:45` - `.apply` repeats `Button`, use `<Button>`

### UI Consistency
- [ ] Divider color: raw value in Filters.module.css → `var(--color-divider)`

### Component Extraction
- [ ] Icon button pattern repeated in `_map.tsx:12`, `Header.tsx:8`, `Sidebar.tsx:22`

### React Lifecycle
- [ ] Sorting logic in `RestaurantList.tsx:65-89` could move to `src/lib/sort.ts`

### Duplication
- [ ] `isRangeActive` defined in both `useFilters.ts:117` and `filters.ts:45`
```

## Project Conventions

- `src/ui/` = the component library, see `docs/component-library.md`
- App components in `src/components/*.tsx`
- Business logic in `src/lib/`
- Hooks as thin wrappers in `src/hooks/`
- Colors, spacing and radii come from `src/ui/styles/tokens.css`
