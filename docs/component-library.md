# Component Library

`src/ui/` holds the app's own components. Behavior and accessibility come from [UI SDK](https://ui-sdk.dev/), which has no styling of its own. The look comes from our CSS Modules.

```tsx
import { Button, Dialog, DialogContent, DialogHeader, DialogTrigger } from "../ui";
```

UI SDK is a beta, so its version is pinned in `package.json`. Its docs come with the package: start at `node_modules/@ui-sdk/react/docs/llms.txt`, then `docs/components/<name>.md`. Only `src/ui/` imports from `@ui-sdk/react`. The rest of the app imports from `src/ui`, so a UI SDK change stays in one folder.

## Components

| Component | Use for |
|---|---|
| `Button`, `IconButton` | Anything you press. `IconButton` requires a `label`. Pass `render={<a href="…" />}` for a link |
| `ChipGroup`, `Chip` | Picking any number of options |
| `SegmentedControl`, `Segment` | Picking exactly one of a few options |
| `SegmentedNav`, `SegmentLink` | The same look for links between pages |
| `Select` | Picking one from a list. A sheet on phones |
| `Menu`, `MenuItem` | A few actions behind one button. A sheet on phones |
| `HoverCard` | A preview while the pointer is on something that opens with a press |
| `RangeSlider` | A lowest and a highest value |
| `Dialog` and its parts | A task on top of the page. A sheet you can swipe away on phones |
| `Panel` and its parts | Content beside the page. A drawer you can swipe away on phones. `peek` opens it halfway |
| `SearchList` | A search field over a long list |
| `Field`, `FieldLabel`, `Input`, `Textarea` | Forms |
| `toast`, `Toasts` | A short message that goes away by itself. `Toasts` is placed once, in `_map.tsx` |
| `Section`, `Collapsible` | Dividing a panel |
| `Text`, `VisuallyHidden`, `Badge`, `Spinner` | Small parts |

## Styling

Three levels, each built on the one before:

1. **Tokens** (`styles/tokens.css`): color, space, type, shape, motion and control sizes. Components never use raw colors.
2. **Presets** (`presets/*.module.css`): looks that several components share, such as `control`, `field`, `sheet` and `title`.
3. **Components** (`<Name>.module.css`): compose a preset and add what is their own.

```css
@layer components {
  .button {
    composes: control from "./presets/control.module.css";
  }

  .solid {
    --control-bg: var(--color-accent);
    --control-fg: var(--color-text-on-accent);
  }
}
```

A variant sets the preset's `--control-*` tokens and does not repeat its rules. `composes` only works on a single plain class, not on `.a[data-open]` or `.a:hover`.

Cascade layers decide what wins, whatever order the files load in: `ui-sdk, tokens, base, presets, components, app`. Put a screen's own module in `@layer app`, and it can adjust any component through `className`:

```tsx
<Button className={styles.wide}>Spara</Button>
```

Leave a sheet's position and its backdrop's opacity to UI SDK, and add nothing that makes the sheet taller than its content, such as an `::after` below its edge. UI SDK dims the page by scroll position, so extra height makes the backdrop flicker.

Style states with the `data-*` attributes UI SDK sets, such as `data-open`, `data-pressed` and `data-highlighted`. For values from data, set a CSS variable in `style`.

## Accessibility

- All drawers and sheets use UI SDK with its default `driver`, which moves them with native scrolling on touch screens. Don't set `modalAbove` or `driver`: the first moves the drawer with script, which lags, and a scroll area with `pointer-events: none` can't be swiped on an iPhone ([WebKit bug 183870](https://bugs.webkit.org/show_bug.cgi?id=183870)).
- A sheet that is closing lets touches through to the page (`presets/surface.module.css`). Compose `sheet` and `backdrop` from there, so that the page can be used at once.
- Keep `scrollRestoration` off in `src/router.tsx`. A drawer is a scroll area too, so the router would put it where it was last time: open at full height, or back up while it closes.
- Focus with `preventScroll` when a press can also open a drawer. Safari scrolls to the focused element a moment later, and moves the drawer if that has the focus by then. `Map.tsx` does this for Leaflet.
- Every icon-only control has a label, every `Dialog` a title and every `Panel` a `PanelTitle`.
- Text is at least 4.5:1 against its background. Edges of fields are at least 3:1.
- Controls get bigger on touch screens through the `--control-*` size tokens.
- Swiping is a shortcut. There is always a button that does the same.
- Motion durations are zero when the person has asked for reduced motion.
- Keep the focus ring from `base.css`. If you must remove it, draw another.

## Adding a component

1. Look for a UI SDK part that has the behavior.
2. Reuse a preset. Make a new one once a second component needs the same look.
3. Take `className` and pass the other props on, using the `Styled` type.
4. Export it from `src/ui/index.ts` and add it to the table above.

A component that knows about venues, filters or translations belongs in `src/components/`, not here.
