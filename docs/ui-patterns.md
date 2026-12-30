# UI Patterns

How the screens behave. For the components and styling, see [component-library.md](component-library.md).

## Phone and desktop

The breakpoint is 768px: `useIsDesktop()` in code and `max-width: 767px` in CSS. The server doesn't know the screen size and renders the desktop version, so hide what doesn't belong on a phone with CSS too.

| | Desktop | Phone |
|---|---|---|
| List and map | Side by side | One at a time, with a button to switch |
| Place details | Panel to the right | Drawer. Opens halfway. Swipe up for all of it, down to close, or tap outside |
| Filters | Panel to the right | Drawer with a button that shows the number of matches |
| Search, feedback | Centered dialog | Sheet, swipe down to close |

The map is never `display: none`, since Leaflet then loses its size. The list slides over it, and whatever is hidden gets `visibility: hidden` or `inert`, so Tab and screen readers skip it.

## Header

Controls are grouped by what they do, in the same order everywhere:

1. What you are looking at: category, area, order, filter
2. Finding something else: search
3. The app itself: the "⋯" menu, with language and feedback

On a desktop the first group is to the left and the others to the right. The search is a round button where there is little room. On a phone, category, search and the menu are on the first row, and area, order and filter share the second. All controls use the `sm` size and the grey `soft` look. Put a new control in its group, and anything about the app in the menu.

## Events

Use `onClick`. It works with the keyboard and screen readers, and lets people change their mind by sliding off. `touch-action: manipulation` in `base.css` already removes the tap delay. Do not use `onPointerDown` for this: it opens things while people are trying to scroll or swipe.

A place in the list is a link, so it can be opened in a new tab.

## Escape

Closes one thing at a time, topmost first: menu or dialog, then filters, then place details. UI SDK handles all of it. The panels beside the map leave the page usable, so Escape closes them only while focus is inside.

## Layers

Popups and drawers use the browser's top layer and need no z-index. The rest use the `--z-*` tokens in `src/ui/styles/tokens.css`.

## Map

- The map only renders in the browser, inside `ClientOnly`, because Leaflet needs `window`.
- Selecting a place pans the map so the marker lands in the part a panel or drawer doesn't cover (the `covered` prop).
- Clicking a cluster zooms in on it.
- Leaflet creates its own elements, so their styles are ordinary classes in `src/components/Map.css`.
