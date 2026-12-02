# Spherical Graph

[![CI](https://github.com/Pavel-mik/obsidian-spherical-graph/actions/workflows/ci.yml/badge.svg)](https://github.com/Pavel-mik/obsidian-spherical-graph/actions/workflows/ci.yml)
[![Latest release](https://img.shields.io/github/v/release/Pavel-mik/obsidian-spherical-graph?label=release)](https://github.com/Pavel-mik/obsidian-spherical-graph/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-2ea44f.svg)](LICENSE)

Turn your Obsidian vault into a world you can navigate. Folders become
continents, subfolders become countries, notes become cities, and links become
roads. Start with the lightweight atlas or switch to sculpted terrain in
Living cartography.

![A vault mapped as continents and countries on an interactive globe](docs/screenshots/spherical-graph-globe.png)

- **A map you can remember.** Notes stay in place while you search, rotate,
  zoom, filter, and read. Update the layout only when you choose.
- **Your folders, made visible.** Follow coastlines, country borders, and
  labels to find your way through a vault.
- **Search in context.** Find a note by name, or highlight native Obsidian
  Search results and the connections between them.
- **Follow a thought.** Route Finder reveals every shortest path between
  two notes, including equally short alternatives.
- **Local and private.** No account, cloud service, telemetry, or changes to
  your note contents.

## Map styles

**Efficient atlas** is the default on desktop, tablet and phone. It uses a flat, shaded globe with coloured territories, coastlines, country borders and fine curved links. For sculpted terrain and atmospheric effects, select **Map controls → Globe → Map style → Living cartography**. Both styles share the same positions, camera and pins.

## Living cartography

Layered mineral terrain, softly lit coastlines, and a pale atmospheric rim
bring depth to the globe. Countries share their continent's palette with
slightly different hues. Ivory cities stay readable over the terrain; select
one to reveal a coral marker, gold connections, and a compact note preview.
Violet map pins mark favourites without changing a city's meaning.

![Mental maps selected on the sculpted globe, with gold connections and note details](docs/screenshots/spherical-graph-selection.png)

Your saved map stays in place when you upgrade. No Refresh or Renew is needed
for the new look.

## Folders become continents. Subfolders become countries.

Each immediate subfolder becomes a country; deeper folders stay in that country. Notes directly in a top-level folder share a **Common** territory. Folder notes without links belong on land too; root notes stay outside the continents.

The visual update keeps existing maps in place. Older maps without saved countries receive a display-only subdivision around their current notes. Choose **Renew layout** only when you want to generate new, persisted country allocations; it changes the layout.

Warm borders, subtle country colours, and smaller country names appear on the globe. Use **Map controls → Globe → Country borders** to hide the borders and country labels independently of graph links. Names appear when zoomed in.

**Refresh** preserves country boundaries and inserts notes into existing countries. New country folders, moves between countries, or changes that cannot fit the saved map require **Renew layout**. Same-country renames preserve positions. Existing maps keep their current layout until Renew succeeds.

![Subtle country colours and warm borders inside the Knowledge continent](docs/screenshots/spherical-graph-countries.png)

## Search in the graph

![Native Obsidian Search results highlighted in wine on the same saved map](docs/screenshots/spherical-graph-search.png)

The toolbar has one row with a search-mode selector. **Find a note** searches
note names, paths and tags. **Obsidian search** opens the built-in Search pane
and follows its results. The same toolbar space then shows the query, the number
of matching notes in the graph, and an **×** button to clear highlights. Click
the query to return to Search; hover over the count to see the total files found.

Matching notes get wine-colored centers and fine rings. Existing links between two
matching notes get thin wine-colored lines surrounded by a soft, fading halo.
Selection and Route Finder remain independent; the camera and saved layout
stay unchanged. Graph filters still apply, and files missing from the saved
map are not added automatically.

Selection uses a filled coral city marker and warm gold connections. Route Finder
uses amber strokes and soft local halos. Selecting a note hides unrelated ordinary links completely.
**Map controls → Globe → Edges** toggles ordinary links and remembers the choice;
selection, Search and route highlights remain independent. Selection and route
links still respect the edge zoom threshold. Selected, hovered and route nodes
retain their own center colors when they also match Search; the wine ring stays visible.

The graph follows the most recently selected Search pane. **×** stops following
and removes highlights without changing the native query; **Show search results**
resumes it. Switching back to **Find a note** also clears Search highlights and
restores the previous note-finder query. Clearing the native Search clears
highlights. Closing the followed pane pauses until another Search pane is selected.
Keep Search visible until its search finishes; Obsidian can pause work in a
hidden pane. New graph views start in **Find a note** mode.

Results use Obsidian's search syntax and case/diacritic behavior. This optional
integration reads undocumented Search state, checked against desktop Obsidian
1.14.4 and 1.14.5, and can stop working after an Obsidian update. If that state is unavailable,
Follow Search stops with a status message; the rest of the graph still works.

## Trace the connections between ideas

Select a starting note, choose **Map controls → Explore → Find route**, then
select a destination. The map highlights all shortest paths and lists their
notes in the details panel. Click a listed note to open it.

![Route Finder highlighting connections from Mental maps to Feedback](docs/screenshots/spherical-graph-route.png)

## Keep the view as quiet as you need

Hide ordinary links, country borders, tags, or atmosphere independently.
Search, selection, and route highlights remain available with ordinary links
hidden. The compact search toolbar leaves more room for the globe.

![Map controls with independent Edges and Country borders switches](docs/screenshots/spherical-graph-filters.png)

*Screenshots show Living cartography in a fictional 150-note desktop vault. The
same saved map is shown throughout; only the view and display options change.
Captured directly in the plugin, without compositing or generated artwork.*

## Requirements

- Obsidian 1.7.2 or later.
- Desktop, Android phone, or Android tablet. iPhone and iPad use the same
  mobile profile but still require device testing before they are considered
  fully supported.
- No account, API key, internet connection, or paid service is required.

## Mobile behavior

The globe keeps the same saved layout on desktop and mobile. Automatic mobile
profiles reduce GPU pixel density, label budgets, road/land tessellation, and
continuous-frame rate without moving a city. While a touch gesture is active,
ordinary labels and base roads are temporarily hidden; selections and routes
remain visible. Phone mode disables hover, Auto rotate, and the normal
atmosphere control. Tablet mode keeps Fullscreen, Auto rotate, and atmosphere.

Touch input supports drag rotation, pinch zoom, and tap selection with a larger
tap tolerance. Controls use 44 px targets and safe-area insets. Map controls
has a pinned close button, scrolls independently, and stops above Obsidian's
bottom navigation. Only one graph view is retained on mobile, rendering stops
when Obsidian moves to the background, and an active layout calculation is
cancelled to avoid an Android background freeze. Expensive Refresh and Renew
actions remain available in the Map controls menu.

## Why a sphere?

This is not a conventional 3D force graph with important notes near the center
and other notes floating in a volume. Every node is represented internally by
a unit vector \(u \in S^2\), and its rendered point is \(R u\). The solver uses
geodesic angular distance, tangent-plane forces, and exponential-map updates
directly on the sphere. Edges are sampled as shortest geodesic arcs on the
surface rather than drawn as straight chords through the globe.

The result has no left/right map seam. Notes near longitudes \(+180^\circ\) and
\(-180^\circ\) are genuinely close because longitude is not a layout
coordinate.

## Fixed-layout lifecycle

Spherical Graph has three finite layout operations:

- **Initialize** runs automatically the first time the graph opens without a
  usable saved layout. The plugin first indexes the current vault, then shows
  calculation progress until one complete map is validated and saved. Later
  openings restore that saved map without regenerating it.
- **Refresh layout** incorporates pending vault changes while preserving the
  existing mental map. New nodes warm up while old nodes are fixed; then only a
  local affected set may relax under geodesic anchors and a maximum angular
  displacement. It is also the explicit way to scan for changes made while
  Obsidian was closed; when topology is unchanged, metadata is refreshed and
  no layout operation starts.
- **Renew layout** is an explicit, confirmed, whole-map regeneration. It uses a
  new deterministic effective seed and does not use old positions as anchors.

While Refresh or Renew runs, the last committed map remains visible and
interactive. Progress messages contain diagnostics only. The renderer receives
new coordinates once, after the complete result passes operation-ID, graph
signature, length, finiteness, unit-norm, and Refresh-displacement checks. A
validated final buffer becomes immutable input to the post-layout geographic
analysis before the complete snapshot is saved atomically. A cancelled, stale,
invalid, or failed operation leaves the previous snapshot untouched.

Cancel remains available through the final geographic analysis and validation.
It is disabled only when the final save begins; loading another map is blocked
until the complete operation finishes.

Vault changes never start a solver automatically. Instead the view reports a
pending state such as:

```text
Changes detected · +7 / -2 notes · 11 link changes
```

New notes without committed positions remain pending; deleted notes disappear;
and a reliable rename keeps the old position under the new path. Select
**Refresh layout** when you want to incorporate the pending graph.

## Features

- Dedicated `Spherical Graph` ItemView, ribbon action, and command-palette
  commands.
- Intrinsic, seam-free spherical layout with deterministic exact and sampled
  repulsion modes.
- Territory-first Initialize/Renew placement directly on \(S^2\): every
  top-level folder containing notes receives a connected irregular raster region,
  different owners remain separated by sea, and approximately 52% of the
  surface remains ocean.
- Cities use deterministic farthest-point/blue-noise seeding across their
  territory. Internal links retain full spring weight; cross-folder links are
  reduced to a weak macro/port influence and cannot manufacture land arms.
- Bounded graph-distance landmark stress breaks hub rings, while a final
  marker-aware S² collision projection prevents visible node overlap without
  moving hard-fixed Refresh nodes.
- Relatively strong, directionally coherent inter-continent endpoints become
  port cities and can reach the coastline on the side of their strongest roads.
- Post-layout cartography consumes the committed owner raster directly and
  only adds sub-cell coast detail, relief, beaches, and root-note islands.
- Folder notes, including notes without links, stay inside their country.
  Linked root notes receive island patches; root orphans remain over water.
  Older saved maps retain their previous geography until Renew.
- Membership matching preserves stable continent identity and color across
  compatible Refreshes. Country-enabled maps require Renew after moving notes
  between countries or renaming a country or continent.
- Incremental Refresh with a new-node warm-up, graph-neighborhood affected set,
  hard-fixed remote nodes, anchors, and a displacement cap.
- Transactional committed snapshot, schema migrations, stable camera state,
  saved graph metadata, exact continent territory raster, tags, auxiliary nodes, pins, and safe
  rename/prune handling. The complete `data.json` map can be carried by
  Obsidian Sync and restored with **Load map**. When the optional derived graph
  cache is compacted for Sync safety, the vault is indexed again while the
  canonical layout and geography remain unchanged.
- Short-lived inline Web Workers isolate layout solving, live-vault graph
  indexing, post-layout continental analysis, and detailed land meshing from
  Obsidian's UI thread. Large maps use an adaptive land-detail ceiling.
- Three.js rendering with a matte ocean, batched topology-derived land,
  deterministic organic coastlines supported by actual member cities and
  short internal roads, an irregular sand beach band, sea carved by neighboring
  regions, islands, cartographic region labels, instanced tangent city markers,
  batched geodesic roads, a restrained dashed graticule, smoothly fading
  labels, responsive narrow-pane framing, and invalidation-based frames.
- Hover details, selection, linked-neighbor and same-subfolder emphasis,
  active-note emphasis,
  search/focus, open-note actions, camera reset, keyboard controls, and a
  translucent selection panel with clickable direct neighbors.
- A persistent **Auto rotate** switch in the bottom rail starts or stops a
  slow camera orbit. Manual camera interaction pauses it and resumes it three
  seconds after the last adjustment. The globe always turns about its fixed
  north-south axis, retaining the user's viewing angle and screen tilt.
  Phones enable rotation only in Fullscreen and omit the normal-view switch.
- A procedural cloud atmosphere appears only at wider zoom levels while Auto
  rotate is enabled. The cloud-only shell has an irregular limb, rotates once
  every 7.5 minutes relative to the globe in the same apparent direction,
  and can be hidden independently.
- Persistent map pins mark favourite note cities. Pins, the committed layout,
  camera, and settings share one versioned plugin-data envelope with automatic
  and explicit **Save map** persistence. Renew keeps pins attached to their
  notes at the new positions on every device.
- A control-free **Fullscreen** presentation mode forces atmosphere and Auto
  rotate on temporarily, then restores the previous rotation state on exit.
  Phone atmosphere visibility still follows its quality profile. Desktop shows
  an Escape hint for three seconds; Android phones use the system Back action,
  and tablets keep an **Exit fullscreen** button.
- Searchable excluded-folder picker in settings. Selecting a folder excludes
  its entire subtree after an explicit Refresh without moving the current map
  immediately.
- Offline route finding that highlights every shortest path between two notes
  over the existing links, including all equally short alternatives, explicit
  `Start` and `Dest` markers, and clickable route details.
- Intrinsically packed, polished-silver tag satellites on an adjustable,
  invisible concentric orbit. Their size and contrast recede with perspective,
  and their positions are anchored to the final locations of the notes that
  carry them.
  Thin silver spherical spirals connect tags to the selected note, every note
  in the active shortest-path union, or every note carrying a selected tag.
  Satellites and link segments hidden behind the globe are culled geometrically.
- Configurable zoom thresholds independently reveal labels and roads only when
  the camera is close enough, reducing clutter in large vaults.
- Solid, transparent, and hidden sphere-surface modes.
- Render-only visibility filters for tags, attachments, unresolved links, and
  orphan notes. Filters hide markers and incident links without moving the map.
- Theme-aware colors, resize handling, pop-out owner-window awareness, and
  explicit resource cleanup.
- No telemetry, runtime network calls, external keys, or note-content writes.

## Controls

| Action | Control |
| --- | --- |
| Rotate | Drag empty canvas space |
| Rotate on touch | Drag with one finger |
| Zoom on touch | Pinch with two fingers |
| Start or stop automatic rotation | Toggle **Auto rotate** in the bottom status rail |
| Zoom | Wheel or supported pinch gesture |
| Inspect | Hover a node |
| Select | Click a node |
| Pin or unpin a favourite city | Select a note, then use **Pin note** / **Unpin note** in Selection details |
| Select a tag and show its links | Click a silver tag satellite |
| Clear selection | Click empty canvas space or press `Escape` |
| Open note | Double-click a node or press `Enter` on a selected search result |
| Open in new tab | `Ctrl`/`Cmd` + click |
| Browse a district | Click or tap the land between cities to open the note picker in the upper-left corner of the map. Scroll over the picker to move one note per wheel notch. Scroll over the globe to zoom. You can also swipe the list or use the arrow keys when the list has focus. |
| Preview a district note | Rest the pointer on the picker for half a second, or touch and hold the centered row. The globe highlights that note, its direct links and their other endpoints. Its outline appears in the Selection details area. |
| Open a district note | Click or tap the centered row, or press `Enter`, to open a new tab. Select any heading in the outline to open the note at that exact heading. |
| Open from selection details | Click a selected, linked, endpoint, or route note; hold `Ctrl`/`Cmd` for a new tab |
| Hide or show selection details | Select the **Selection details** header |
| Find and focus | Type in **Find a note or tag…** and choose a result; click elsewhere to dismiss results while keeping the query |
| Find all shortest routes | Select an origin, then choose **Map controls → Explore → Find route** and select a destination |
| Clear a route | Choose the active route control in **Map controls → Explore** |
| Hide categories without moving the map | Use **Map controls → Visible content** |
| Hide or show geography | Toggle **Continents** in **Map controls → Globe** |
| Hide or show the cloud layer | Toggle **Atmosphere** in **Map controls → Globe** |
| Save the complete map state now | Choose **Map controls → Saved map → Save map** |
| Reload the last saved or synced map | Choose **Map controls → Saved map → Load map** |
| Enter the control-free presentation globe | Choose **Map controls → Explore → Fullscreen**; exit with `Escape` on desktop, system Back on Android phones, or **Exit fullscreen** on tablets |
| Change globe surface | Use **Map controls → Globe** |
| Include pending changes | Choose **Map controls → Layout → Refresh layout** |
| Build a new world | Choose **Map controls → Layout → Renew layout**, then confirm |
| Stop a calculation | Choose **Map controls → Layout → Cancel calculation** |
| Restore view | Choose **Map controls → Explore → Reset camera** |

Manual or automatic rotation changes only the camera and never a node position.

## Settings

### Data

- searchable excluded-folder picker with subtree semantics and removable paths
- graph-change debounce
- pending-diff detail limit

### Appearance

- separate **Phone render quality** and **Tablet render quality** profiles:
  Automatic (recommended), Battery saver, and High quality; reopen the graph
  view after changing a profile
- relative **Globe size** and degree scaling; a larger Globe value makes city
  markers and the coral selection frame smaller without moving the layout.
  Initialize and Renew automatically choose this value from the vault's note
  count; Refresh preserves the current value
- tag-orbit height as a percentage of the globe radius (75% by default on
  desktop, tablet and phone; existing saved heights are preserved),
  plus an optional camera-axis protection guard, disabled by default
- edge opacity and an independent zoom-in visibility threshold (50% by
  default)
- labels, maximum pooled labels, and a zoom-in threshold (80% by default);
  note and tag labels fade and scale smoothly around that threshold
- continent, coastline, island, cartographic-label, and atmosphere visibility;
  atmosphere height is expressed as a percentage of the globe radius
- sphere surface mode and opacity
- theme-following background
- focus-animation duration

### Layout

- deterministic base seed
- spring, repulsion, centroid, and isotropy strengths
- damping, step, angular-speed cap, convergence, and iteration budget
- exact-repulsion threshold and sampled negative count
- progress-report interval

### Refresh preservation

- new-node warm-up budget
- affected graph-neighborhood depth
- anchor strength and directly affected multiplier
- maximum old-node angular displacement
- large-change warning ratio

Visual settings apply without running a solver. The graph-menu filters for
tags, attachments, unresolved links, and orphan notes are also render-only.
Data exclusions can create pending changes. Layout settings apply to the next
relevant explicit operation; changing them alone does not move the current
map.

## Saving and Obsidian Sync

Completed layouts are saved automatically. Settings are debounced and pin
changes are committed immediately. Camera movement stays device-local until
**Map controls → Saved map → Save map** stores the current viewpoint together
with the complete layout, settings, and pins. Avoiding background camera writes
also prevents an inactive device from rolling a newer synchronized map back.

The only authoritative state file is Obsidian's standard
`.obsidian/plugins/spherical-graph/data.json`. To carry the same layout and
pins between devices, enable community-plugin data in
[Obsidian Sync settings](https://obsidian.md/help/sync/settings) for the vault.
No extra file is written into the vault root. If Sync updates plugin data while
Obsidian is already running, choose **Load map** after Sync finishes; the
command re-reads `data.json`, invalidates any older local graph scan, and
restores the synchronized positions, continents, camera, and pins as one map.
Partial settings, cache, or pin writes first preserve newer fields already
delivered by Sync.

New maps store full-precision positions and weighted links in a losslessly compressed block. Each note path is stored once in the layout. Existing maps can be opened immediately. To convert, update the plugin on each device, then choose **Save map → Convert and save** once. The plugin verifies the converted map before writing. Earlier versions can only read the old format.

The limit is measured on the complete, indented UTF-8 file. To stay below the 5 MB per-file ceiling of the Standard Sync plan, persistence
uses a 4.5 MB safety budget. At the budget boundary it discards only the
rebuildable graph cache; committed positions, continent ownership, camera,
settings, and pins remain authoritative. If those canonical fields alone
exceed the budget, the save is rejected instead of writing an unsyncable or
partial state.

## Installation

Install **Spherical Graph** from **Settings → Community
plugins → Browse**.

For a manual or beta installation:

1. Build the plugin or download a release.
2. Place these files directly in
   `<vault>/.obsidian/plugins/spherical-graph/`:

   - `main.js`
   - `manifest.json`
   - `styles.css`

3. Restart or reload Obsidian after the first install or an ID/manifest change.
4. Open **Settings → Community plugins**, enable **Spherical Graph**, and run
   **Spherical Graph: Open graph** from the command palette.

Do not create an extra nested repository directory; `manifest.json` must be
directly inside `.obsidian/plugins/spherical-graph/`.

## Development

Use a dedicated disposable development vault.

```powershell
npm ci
npm run dev
```

Quality and utility commands:

```powershell
npm run lint
npm run typecheck
npm run test
npm run test:coverage
npm run build
npm run validate:release
npm run check
npm run benchmark:layout
npm run generate:test-vault -- --output ./tmp/test-vault --nodes 500 --edges 1500 --seed 42 --pattern clustered

# Stress continent allocation with many root folders and cross-folder roads
npm run generate:test-vault -- --output ./tmp/territory-vault --nodes 480 --edges 2800 --seed 20260805 --pattern territories --folders 24
```

The production build writes the release artifacts to the repository root. The
layout worker source is embedded into `main.js`; no separate worker file is
required.

See [ARCHITECTURE.md](ARCHITECTURE.md), [ALGORITHM.md](ALGORITHM.md),
[MANUAL_TEST_PLAN.md](MANUAL_TEST_PLAN.md), and [VALIDATION.md](VALIDATION.md).
The complete implementation specification is preserved in
[docs/CODEX_TASK.md](docs/CODEX_TASK.md).

## Privacy and safety

Spherical Graph is designed for private, offline vault use:

- It reads Markdown file metadata, tags, and Obsidian's resolved-link index.
- It never modifies note contents and never accesses files outside the vault.
- It stores plugin settings, vault-relative note paths, normalized layout
  positions, graph descriptors, post-layout continent membership, diagnostic
  centers/extents, camera state, and pinned-note paths through Obsidian's
  plugin-data API. Tag satellites, atmosphere clouds, and analytical
  spherical-grid cells are derived at runtime and are not persisted.
- It performs no runtime network requests, telemetry, remote-code loading,
  advertising, or automatic plugin updates.
- It requires no account, payment, external key, or remote service.

## Support and security

- Report bugs and request features through
  [GitHub Issues](https://github.com/Pavel-mik/obsidian-spherical-graph/issues).
- Follow [CONTRIBUTING.md](CONTRIBUTING.md) before submitting a change.
- Report security problems using the private process in
  [SECURITY.md](SECURITY.md), not a public issue.

## Known limitations

- Android uses adaptive phone/tablet profiles, but final release QA is still
  required on representative low-memory phones and tablets. Very large vaults
  are intentionally outside the phone use case and must fail gracefully.
- Arbitrary non-planar graphs can still have crossing edges on a sphere.
- Labels are intentionally capped and fade with zoom, so not every visible
  note is labelled at every camera distance. Narrow panes can lower the
  on-screen label budget further without changing the configured maximum.
- Every tag has an instanced satellite marker, while visible tag text labels
  are capped at 96. Tags behind the globe are hidden; optional camera-axis
  fading can additionally protect the center of the view.
- Route highlighting shows the union of all shortest paths. When alternatives
  overlap, their shared sections are intentionally drawn once.
- Very large graphs use deterministic sampled global repulsion; this is an
  approximation rather than exact all-pairs force evaluation.
- The plugin stores one committed layout snapshot and has no layout undo
  history, edge bundling, overlapping/fuzzy continent membership, manual
  country editing, ghost nodes, or image export.
- Actual GUI verification performed for a release is recorded in
  [VALIDATION.md](VALIDATION.md); automated checks do not imply a manual GUI
  pass.

## Release

1. Run `npm ci` and `npm run check` from a clean checkout.
2. Update `manifest.json`, `package.json`, `versions.json`, and
   [CHANGELOG.md](CHANGELOG.md).
3. Push a tag exactly equal to the manifest version, without a leading `v`.
   The release workflow repeats the full check, verifies the tag/version,
   attests the build, and creates a draft release containing `main.js`,
   `manifest.json`, and `styles.css`.
4. Review and publish the draft GitHub release.
5. For the first directory submission, make the repository public, link GitHub
   at [community.obsidian.md](https://community.obsidian.md), choose
   **Plugins → New plugin**, and submit the repository URL.

The complete maintainer procedure is in
[docs/RELEASE_CHECKLIST.md](docs/RELEASE_CHECKLIST.md).

## License

[MIT](LICENSE). Third-party attributions are in
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
