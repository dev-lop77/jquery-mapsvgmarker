# Changelog

## 1.2.1 — 2026-03-17

- Fixed: edit modal no longer opens after dragging a marker (added `_wasDragging` guard to SVG click handler)
- Fixed: marker no longer jumps/snaps to cursor on drag start (grab offset is now computed and applied)

## 1.2.0 — 2026-03-17

- Drag-to-move markers: mousedown + move > 5px enters drag mode, repositions marker in real-time
- Touch support for marker dragging (touchstart/touchmove/touchend)
- New options: `draggable` (default `true`), `dragThreshold` (default `5` px)
- New event: `markerDrag.mapSvgMarker` fired after a marker is repositioned
- Marker drag takes priority over viewport pan (no accidental panning)
- Click-without-move still opens the edit modal (unchanged behavior)

## 1.1.0 — 2026-03-17

- Replaced `markerShape`/`markerSize`/`markerColor` options with `defaultMarker` object (`{ shape, size, color }`)
- Per-marker shape/size/color overrides: loaded markers can include `shape`, `size`, `color` properties
- New public method `loadMarkers(data)` for programmatic bulk loading
- Updated example: sample JSON data, Load/Save/Clear action buttons, debug output div

## 1.0.0 — 2026-03-17

- Initial release
- SVG marker overlay on static images (floor plans, site maps)
- Marker shapes: circle, square, pin, custom SVG template
- Configurable modal with data schema (text, select, textarea fields)
- Zoom (mousewheel + buttons) and pan (drag)
- Counter-scaled markers (constant visual size at any zoom level)
- Filter bar for data-driven marker filtering
- Persistence via async `load()` / `save()` callbacks
- Public API: getMarkers, addMarker, updateMarker, removeMarker, setFilter, clearFilter, zoomTo, resetView, refresh, destroy
- jQuery custom events (namespaced `.mapSvgMarker`)
- Responsive: SVG viewBox-based coordinate system
