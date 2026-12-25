# Consolidation Review Checklist

## 1. CSS Consolidation

### Tokens and presets
- [ ] Raw colors, sizes or shadows where a token in `src/ui/styles/tokens.css` exists
- [ ] Rules in a component that repeat a preset in `src/ui/presets/` = use `composes`
- [ ] The same look in 2+ library components = make it a preset
- [ ] Every module is in a layer: `presets`, `components` or `app`
- [ ] Classes no component uses

### Inline styles
- [ ] Search for `style={{` - should rarely be needed
- [ ] Exception: dynamic values from data (transforms, positions)

## 2. UI Consistency

### Library use
- [ ] A bare `<button>`, `<input>` or `<select>` in `src/components/` = use the library
- [ ] `@ui-sdk/react` imported outside `src/ui/` = wrap it in the library
- [ ] The same styling added to a library component in 3+ places = add a variant

### Accessibility
- [ ] `onPointerDown` used for a press = `onClick`
- [ ] Icon-only controls without a label
- [ ] `outline: none` without another focus style

## 3. Component Extraction

### Extraction signals
- [ ] Same JSX structure with different content
- [ ] Components over 200 lines with extractable sections

### Folder conventions
- [ ] Reusable, knows nothing about venues = `src/ui/`
- [ ] App components go in `src/components/*.tsx`

## 4. React Lifecycle

### Business logic in components
- [ ] Sorting functions inside useMemo = candidate for `src/lib/`
- [ ] Filter functions inside useMemo = candidate for `src/lib/`
- [ ] Date/time calculations = candidate for `src/lib/`
- [ ] Distance/geo calculations = candidate for `src/lib/`

### Hook patterns
- [ ] Hooks should be thin wrappers around vanilla libs
- [ ] Heavy computation should be in `src/lib/`, memoized in hooks

### Pub/sub over prop drilling
- [ ] Deeply passed state (4+ levels) = consider vanilla pub/sub service
- [ ] Example: location state uses `src/lib/location.ts` with subscribers

## 5. Code Duplication

### Function duplication
- [ ] Same function defined in multiple files
- [ ] Consolidate to single source in `src/lib/`

### Type duplication
- [ ] Same type/interface in multiple files
- [ ] Consolidate to `src/types.ts` or `src/types/`

### Magic numbers
- [ ] Same numeric constants in multiple places
- [ ] Extract to named constants
