# UI Patterns

How the screens behave. For the components and styling, see [component-library.md](component-library.md).

## Phone and desktop

The breakpoint is 768px: `useIsDesktop()` in code and `max-width: 767px` in CSS. The server doesn't know the screen size and renders the desktop version, so hide what doesn't belong on a phone with CSS too.

| | Desktop | Phone |
|---|---|---|
| List and map | Side by side | One at a time, with a button to switch |
| Place details | Panel to the right | Drawer. Opens halfway with the map usable, swipe up for all of it, down to close |
| Filters | Panel to the right | Drawer with a button that shows the number of matches |
| Search, feedback | Centered dialog | Sheet, swipe down to close |

The map is never `display: none`, since Leaflet then loses its size. The list slides over it, and whatever is hidden gets `visibility: hidden` or `inert`, so Tab and screen readers skip it.

## Events

Use `onClick`. It works with the keyboard and screen readers, and lets people change their mind by sliding off. `touch-action: manipulation` in `base.css` already removes the tap delay. Do not use `onPointerDown` for this: it opens things while people are trying to scroll or swipe.

A place in the list is a link, so it can be opened in a new tab.

## Escape

Closes one thing at a time, topmost first: menu or dialog, then filters, then place details. UI SDK handles popups and drawers, `PeekSheet` the place details on phones. `_map.tsx` handles the desktop panels.

## Layers

Popups and drawers (except `PeekSheet`) use the browser's top layer and need no z-index. The rest use the `--z-*` tokens in `src/ui/styles/tokens.css`.

## Map

- The map only renders in the browser, inside `ClientOnly`, because Leaflet needs `window`.
- Selecting a place pans the map so the marker lands in the part a panel or drawer doesn't cover (the `covered` prop).
- Clicking a cluster zooms in on it.
- Leaflet creates its own elements, so their styles are ordinary classes in `src/components/Map.css`.
