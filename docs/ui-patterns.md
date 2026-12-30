# UI Patterns

How the screens behave. For the components and styling, see [component-library.md](component-library.md).

## Phone and desktop

The breakpoint is 768px: `useIsDesktop()` in code and `max-width: 767px` in CSS. The server doesn't know the screen size and renders the desktop version, so hide what doesn't belong on a phone with CSS too.

| | Desktop | Phone |
|---|---|---|
| List and map | Side by side, with the list to the right | One at a time, with a button to switch |
| Place details | Panel from the left | Drawer. Opens halfway. Swipe up for all of it, down to close, or tap outside |
| Filters | Panel from the left, below its button | Drawer with a button that shows the number of matches |
| Search, feedback | Centered dialog | Sheet, swipe down to close |

The map is never `display: none`, since Leaflet then loses its size. The list slides over it, and whatever is hidden gets `visibility: hidden` or `inert`, so Tab and screen readers skip it.

## Header

Controls are grouped by what they do:

1. The category, which matters most
2. Narrowing it down: area, order, filter
3. Finding something else: search
4. The app itself: the "⋯" menu, with language and feedback

On a desktop the category is in the center, area, order and filter to the left, and search and the menu to the right. If the left side needs more room, the category moves over a little. The search is a round button where there is little room. On a phone, category, search and the menu are on the first row, and area, order and filter share the second. All controls use the `sm` size and the grey `soft` look. Put a new control in its group, and anything about the app in the menu.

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
- Hovering a place shows a preview at once (`VenuePreview`): score, name, cuisine, price and whether it is open. It is one shared card that the map opens itself, since Leaflet makes the markers. Touch screens have no hover, so a tap opens the place directly.
- On a phone, an open place has a button that switches between the views: "Show on map" in the list and "Show in list" on the map. It brings the drawer back to half height, and the marker or the row shows above it. "Show in list" keeps the scroll position if the place was in view there before, and otherwise scrolls to it. It is left out when the filters keep the place out of the list.
- The open place always has a marker, also when the filters leave it out. The search finds such places.
- Closing a place never moves the map. Leaflet pans to any marker that gets the focus, so that is off (`autoPanOnFocus`), except when tabbing between markers.
- There are thousands of markers. `VenueMarker` is memoized so that opening a place only updates two of them. Keep its props the same between renders, or every click rebuilds all clusters.
- Clicking a cluster zooms in on it.
- Leaflet creates its own elements, so their styles are ordinary classes in `src/components/Map.css`.
