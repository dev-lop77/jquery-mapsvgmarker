# jquery-mapsvgmarker

Interactive SVG marker editor overlay for static images (floor plans, site maps, etc.).

Single-file jQuery plugin — no build step required, no dependencies beyond jQuery.

## Quick Start

```html
<link rel="stylesheet" href="src/jquery-mapsvgmarker.css">
<script src="https://code.jquery.com/jquery-3.7.1.min.js"></script>
<script src="src/jquery-mapsvgmarker.js"></script>

<div id="map"></div>

<script>
$('#map').mapSvgMarker({
  imageSrc: 'floorplan.png',
  defaultMarker: {
    shape: 'pin',
    size: 28,
    color: '#e74c3c'
  },
  fields: [
    { key: 'name',     label: 'Name',     type: 'text' },
    { key: 'category', label: 'Category', type: 'select', options: ['Office', 'Meeting'] },
    { key: 'notes',    label: 'Notes',    type: 'textarea' }
  ],
  load: () => JSON.parse(localStorage.getItem('markers') || '[]'),
  save: (markers) => localStorage.setItem('markers', JSON.stringify(markers))
});
</script>
```

## Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `imageSrc` | `string` | `null` | URL of the background image. If omitted, uses the first `<img>` child of the container. |
| `defaultMarker` | `object` | `{ shape: 'pin', size: 24, color: '#e74c3c' }` | Default marker appearance (see below) |
| `fields` | `array` | `[]` | Modal field schema: `[{ key, label, type, options? }]` |
| `load` | `function` | `null` | `() => Array` or `() => Promise<Array>` — load markers on init |
| `save` | `function` | `null` | `(markers) => void` — called after every change |
| `zoomEnabled` | `boolean` | `true` | Enable mousewheel zoom |
| `zoomMin` | `number` | `0.5` | Minimum zoom level |
| `zoomMax` | `number` | `5` | Maximum zoom level |
| `zoomStep` | `number` | `0.25` | Zoom increment per step |
| `zoomControls` | `boolean` | `true` | Show +/−/reset buttons |
| `panEnabled` | `boolean` | `true` | Enable drag-to-pan |
| `draggable` | `boolean` | `true` | Enable drag-to-move markers |
| `dragThreshold` | `number` | `5` | Pixels of movement before drag mode activates (distinguishes click from drag) |
| `filterKey` | `string` | `null` | Data field key to use for the filter bar |

### `defaultMarker` Object

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `shape` | `string` | `'pin'` | `'circle'`, `'square'`, `'pin'`, or a custom SVG string `'<svg>…</svg>'` |
| `size` | `number` | `24` | Marker size in pixels |
| `color` | `string` | `'#e74c3c'` | Marker fill color |

### Per-Marker Overrides

Each marker can optionally include `shape`, `size`, and `color` properties to override the defaults:

```js
{
  x: 450, y: 100,
  data: { name: 'Board Room', category: 'Meeting' },
  color: '#2ecc71',
  shape: 'square',
  size: 20
}
```

### Field Types

- `text` — text input
- `textarea` — multi-line text
- `select` — dropdown; provide `options: ['A', 'B', ...]`

### Callbacks

| Callback | Signature | When |
|----------|-----------|------|
| `onMarkerClick` | `(marker)` | Marker clicked |
| `onModalOpen` | `(markerId)` | Modal opens (`null` for new) |
| `onModalClose` | `()` | Modal closes |
| `onSave` | `(markers)` | After save |
| `onDelete` | `(id)` | After delete |

## Methods

Call methods via jQuery:

```js
var markers = $('#map').mapSvgMarker('getMarkers');
```

| Method | Description |
|--------|-------------|
| `getMarkers()` | Returns a deep copy of all markers |
| `getMarker(id)` | Returns a single marker by ID |
| `addMarker({ x, y, data, color?, shape?, size? })` | Programmatically add a marker; returns the new ID |
| `updateMarker(id, { data, color?, shape?, size? })` | Update marker data and/or appearance |
| `removeMarker(id)` | Remove a marker by ID |
| `loadMarkers(array)` | Replace all markers with the given array |
| `setFilter(key, value)` | Filter markers by a data field |
| `clearFilter()` | Remove active filter |
| `zoomTo(level)` | Set zoom to a specific level |
| `resetView()` | Reset zoom and pan to defaults |
| `refresh()` | Re-render all markers |
| `destroy()` | Remove the plugin and clean up events |

## Events

Events are triggered on the container element, namespaced `.mapSvgMarker`:

```js
$('#map').on('markerSave.mapSvgMarker', function(e, data) {
  console.log('Saved', data.markers.length, 'markers');
});
```

| Event | Data |
|-------|------|
| `markerClick.mapSvgMarker` | `{ marker }` |
| `modalOpen.mapSvgMarker` | `{ markerId }` |
| `modalClose.mapSvgMarker` | — |
| `markerSave.mapSvgMarker` | `{ markers }` |
| `markerDelete.mapSvgMarker` | `{ id }` |
| `markerDrag.mapSvgMarker` | `{ marker }` |
| `viewChange.mapSvgMarker` | `{ zoom, panX, panY }` |

## Marker Data Format

```js
{
  id: 'msm-1-abc123',
  x: 420,              // image-native pixel X
  y: 180,              // image-native pixel Y
  data: {              // matches your field schema
    name: 'Room A',
    category: 'Office',
    notes: 'Corner office'
  },
  // optional per-marker overrides
  color: '#2ecc71',
  shape: 'square',
  size: 20
}
```

## Building Minified Files

```bash
npx terser src/jquery-mapsvgmarker.js --compress --mangle -o dist/jquery-mapsvgmarker.min.js
npx clean-css-cli src/jquery-mapsvgmarker.css -o dist/jquery-mapsvgmarker.min.css
```

## License

MIT
