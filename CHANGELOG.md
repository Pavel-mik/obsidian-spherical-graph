# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/).

## [Unreleased]

## [1.13.0] - 2026-12-02

### Added

- Click or tap a district to highlight its territory and browse its notes alphabetically in the upper-left corner of the map. Each mouse-wheel notch over the picker moves one note. Scrolling over the globe zooms.
- Rest the pointer on the picker for half a second, or touch and hold the centered row, to see the note's outline and its direct connections on the globe. Select a heading to open a new tab at that section, even when two headings share a name.

### Fixed

- Auto rotate starts and resumes from the globe's current viewing angle after a manual rotation.
- Collapsing Selection details gives the space beneath it back to the globe.

## [1.12.0] - 2026-11-23

### Changed

- Efficient atlas is the default on desktop, tablet and phone. It draws the
  saved continents, countries and links with a lighter globe. Choose
  **Map controls → Globe → Map style → Living cartography** for sculpted
  terrain and an animated atmosphere. Both styles use the same map.
- Rotation, node picking and link highlighting reuse geometry in both styles.
  In a desktop test with 5,000 notes and 25,000 links, opening the indexed
  map took 0.83 seconds in Efficient atlas, down from 57.4 seconds in 1.11.1.
- New maps use lossless compression. The complete saved file for the same
  test vault shrank from 9,047,258 to 499,106 bytes, including tag metadata.

### Fixed

- Tapping a note keeps it selected when the inspector opens under the finger.

### Upgrade notes

- Existing maps open in place. To convert a map shared through Sync, update
  Spherical Graph on every device first. Then choose **Map controls → Saved
  map → Save map → Convert and save** once. Conversion verifies positions,
  weighted links and territories before writing. Older plugin versions can
  only read the earlier format.

## [1.11.1] - 2026-11-04

### Fixed

- Keep the tablet Map controls panel anchored to the full map instead of the
  short toolbar, so it opens at a usable height and scrolls to every control.

### Changed

- Default tag/satellite height is now 75% of the globe radius on desktop,
  tablet and phone. Explicit saved heights remain unchanged.

## [1.11.0] - 2026-11-03

### Changed

- Living Cartography: sculpted mineral terrain, irregular layered relief,
  richer continent colours, subtle country tints, gold coastlines and clearer
  country borders above a petrol ocean with optical bathymetry.
- Shared upper-left lighting and a soft atmospheric rim give the globe more
  depth. Cities have readable screen-size cores, local halos and filled coral
  selection; long context roads are quieter while explicit highlights remain.
- Gently curved surface roads and all cities, labels, pins and satellite links
  follow the same decorative terrain. Persistent pins have contrasting violet
  heads. Detailed terrain and its spatial index are built in the inline worker.
- Refreshed toolbar, map controls, selection details and responsive presentation,
  plus new screenshots from the fictional Atlas of ideas demo vault.

### Fixed

- Show a single node hover label with its name only. When map labels are
  disabled or unavailable, keep one basename-only fallback tooltip.
- Give legacy saved maps display-only country boundaries and tints without
  moving notes, regenerating geography or migrating their saved layout.

### Upgrade notes

- Existing maps, settings, pins, filters, Search and Route Finder are preserved.
  No Refresh or Renew is required to apply the visual update.
- The new terrain was checked on desktop and with automated mobile-profile
  checks. Very large vaults and physical mobile-device performance were not
  newly benchmarked for this release.

## [1.10.1] - 2026-10-28

### Fixed

- Use "native Search" in the short description to satisfy the Community
  directory's manifest requirements. Add that rule to local release validation.
  Features and screenshots are unchanged from 1.10.0.

## [1.10.0] - 2026-10-28

### Added

- Countries inside continents: immediate subfolders receive connected,
  non-overlapping territories, fine dashed borders, and zoom-aware labels.
  Deeper folders stay in their parent country; direct notes share Common.
- Optional Obsidian Search integration highlights matching notes and links
  between matches on the saved globe. A single-row mode selector switches
  between the note finder and native Search results.
- Independent, persistent Edges and Country borders switches in Map controls.

### Changed

- Wine-colored Search centers and rings, finer selection and route strokes,
  and soft edge halos keep highlights readable without heavy lines.
- Selecting a note completely hides unrelated ordinary links.
- Folder notes without links now belong on land in newly generated maps.
- Refreshed the plugin description and five real screenshots from a fictional
  demo vault, covering countries, Search, routes, and map controls.

### Fixed

- Retry native Search after a restored, deferred pane finishes opening instead
  of leaving the integration paused after an early unavailable read.
- Keep country membership and marker clearance through layout, validation,
  persistence, filtering, and compatible Refresh operations.
- Preserve saved country boundaries on Refresh. New countries and moves
  between countries request Renew instead of putting notes in a foreign state.
- Use monotone spherical growth around the allocated continent seed to avoid
  thin antipodal extensions on the finer country grid.

### Upgrade notes

- Existing maps keep their layout. Choose Renew layout once to add countries.
- Native Search integration is optional and uses guarded, read-only internal
  Search state. Compatibility was checked on desktop Obsidian 1.14.4/1.14.5;
  a future Obsidian update can pause this integration without affecting the map.

## [1.9.5] - 2026-10-07

### Fixed

- Keep automatic rotation and cloud drift on the globe's fixed north-south
  axis, preserving the user's viewing latitude and screen tilt after a drag.

## [1.9.4] - 2026-10-07

### Fixed

- Restrict the fullscreen exit button to tablet presentation, remove its
  malformed text prefix, and show a three-second Escape hint on desktop.
- Use Obsidian's public Modal history to exit phone presentation with Android
  Back, enable phone fullscreen rotation, and clear phone controls away from
  host navigation bars.
- Dismiss search results on blur or outside pointer/wheel interaction while
  retaining the search query.
- Resume automatic rotation around the user's current camera up axis and
  drift atmosphere in the same apparent direction at a 7.5-minute period.
- Add regression coverage for pins surviving Renew, synchronized pin changes,
  and note reordering in the new map.
- Preserve note identity across repeated scans, chained renames, folder moves,
  and renames made while Refresh is running.
- Allow cancellation during post-layout geography and validation, terminate the
  geography worker, and reject cancelled results before the final save begins.
- Prevent hover, selection, and opening of notes hidden behind the solid globe.
- Wait for the link index before the first layout and process completed link
  resolution even when the earlier metadata event has already been consumed.
- Rebuild missing or incompatible graph metadata caches at startup and Load map
  while preserving the saved topology and positions.
- Validate Refresh displacement caps and hard-fixed nodes independently of the
  worker, retaining the constraints before its input buffers are transferred.

## [1.9.3] - 2026-08-19

### Changed

- Settings are now declared for Obsidian 1.13+ search and rendering while the
  imperative settings tab remains available on older supported releases.
- Development types now track the Obsidian 1.13 settings API, without raising
  the plugin's runtime minimum version.

### Fixed

- Removed all Scorecard-reported `clip-path`, `!important`, and `:has()` CSS
  usage. Explicit state classes and higher-specificity selectors preserve the
  same controls, dialogs, fullscreen mode, and reduced-motion behavior.
- Added regression coverage for the CSS compatibility rules and declarative
  settings definitions.
- Updated vulnerable transitive development dependencies; `npm audit` reports
  no known vulnerabilities.

## [1.9.2] - 2026-08-11

### Changed

- Continuous camera gestures no longer rewrite the synchronized plugin-data
  envelope. The current viewpoint is persisted explicitly with **Save map**.

### Fixed

- Partial writes now merge against the latest `data.json`, preventing a stale
  phone or tablet camera/settings write from rolling back a newer synchronized
  layout, continent raster, or pin set.
- Pin actions merge with pins that arrived through Obsidian Sync after the
  device started, so favourites added on different devices are retained.
- **Load map** now invalidates in-flight local graph observations before it
  restores the synchronized state, preventing a late mobile vault scan from
  replacing the loaded globe or triggering a different layout.

## [1.9.1] - 2026-08-11

### Changed

- Newly initialized and renewed maps now open with the complete globe and its
  atmosphere comfortably framed instead of starting at maximum zoom.
- Continent names remain visible independently of note-label zoom thresholds
  and stay rendered during touch rotation.

### Fixed

- Fullscreen presentation now has a persistent, touch-friendly exit control in
  addition to the Escape key and native fullscreen controls.
- Map controls now include an explicit close button and a momentum-scrolling
  mobile/tablet panel that clears Obsidian's bottom navigation and safe area.

## [1.9.0] - 2026-08-11

### Added

- Adaptive Android phone and tablet renderer profiles with Automatic,
  Battery saver, and High quality settings.
- Touch-first picking with larger tap tolerance, pinch-compatible gesture
  handling, 44 px controls, mobile safe areas, and dynamic viewport fullscreen.
- A Sync-safe persistence budget that preserves the canonical layout,
  continents, camera, settings, and pins while dropping only the rebuildable
  graph cache when `data.json` approaches 4.5 MB.

### Changed

- Mobile rendering lowers pixel density and geometry budgets, defers decorative
  layers, temporarily hides labels/base roads during gestures, and throttles
  continuous frames. Desktop rendering retains its existing profile.
- Phones omit Auto rotate and the normal atmosphere control; tablets retain
  the presentation experience. Mobile views suspend rendering and cancel an
  active layout worker when Obsidian moves to the background.
- The plugin manifest now allows installation on mobile devices.

## [1.8.1] - 2026-08-07

### Added

- Opening Spherical Graph without a usable saved layout now indexes the current
  vault and starts the first Initialize operation automatically.

### Changed

- The graph menu is reorganized into task-oriented Layout, Explore, Saved map,
  Visible content, and Globe groups with concise intent hints and clearer
  tooltips.
- Community-facing copy now leads with folder continents, note cities, road
  links, orbiting tag satellites, and Route Finder.

## [1.8.0] - 2026-08-05

### Added

- **Load map** re-reads the complete saved state, including positions,
  continents, tags, attachments/unresolved nodes, camera, and pins. This makes
  a map delivered through Obsidian Sync reproducible across devices.
- Temporary, size-capped local JSONL diagnostics capture layout milestones and
  exact commit-validation failures in `spherical-graph-development.log`.
- A deterministic intrinsic territory raster is committed with each generated
  map, so exact continent ownership and coast placement survive restart and
  Obsidian Sync.

### Changed

- Startup is load-first: opening Obsidian or the graph view no longer scans the
  vault or automatically initializes a missing layout.
- Root-directory continents are packed by their expected surface area instead
  of assigning equal macro cells. Large directories therefore retain enough
  room while deterministic sea gaps separate neighbouring land masses.
- Directory regions now form a two-dimensional proximity scaffold rather than
  a latitude-ordered chain. A soft, area-scaled outer envelope reins in only
  spatial outliers and grants cross-directory port cities extra coastal reach,
  preserving irregular interiors without long interwoven land ribbons.
- Live graph indexing, post-layout continental analysis, and detailed land
  meshing now run in short-lived inline workers. Land mesh detail adapts to
  large node/edge counts to keep the Obsidian UI responsive.
- Metadata-cache startup resolution no longer schedules a redundant graph
  rebuild by itself.
- Continental generation is now territory-first. Simultaneous quota-based
  growth allocates one connected, disjoint landmass per top-level folder before
  cities are solved, retaining approximately half the globe as ocean.
- Folder cities are seeded with an irregular farthest-point distribution and
  constrained to their allocated land. Cross-folder roads have only a weak
  node-level spring effect and selected endpoints are projected to the existing
  coast rather than pulling new peninsulas across the sea.
- Land rendering consumes the saved owner raster directly; the former
  least-cost terminal connector is retained only for legacy snapshots without
  territory data.

### Fixed

- Large vaults no longer perform the heaviest graph, geography, and coastline
  loops synchronously on Obsidian's main UI thread.
- A first initialization no longer fails while committing a spatially wide
  continent whose diagnostic cap radius is between 1.2 and 1.55 radians.

## [1.7.0] - 2026-07-30

### Added

- Persistent map pins can mark favourite note cities directly on the globe.
  Pin state follows note renames and is stored with the committed layout,
  camera, and settings.
- A thin procedural cloud atmosphere appears at wider zoom levels while
  automatic rotation is enabled. Its irregular cloud-only limb avoids a glass
  shell, rotates independently once every ten minutes, and can be disabled.
- **Save map** immediately commits pending camera, settings, and pin changes;
  automatic saves continue for completed layouts, camera movement, settings,
  and pin changes.
- **Fullscreen** opens a control-free presentation globe with atmosphere and
  automatic rotation enabled. `Escape` restores the previous rotation state.
- Configurable edge visibility delays roads until a chosen zoom-in threshold.

### Changed

- Tag satellites and their spiral links now use a smaller polished-silver
  treatment with perspective-depth attenuation and explicit globe occlusion.
- **Auto rotate** is a persistent checkbox-style switch. User camera movement
  pauses rotation and resumes it three seconds after the last adjustment
  without clearing the switch.
- New-install defaults use an 80% label zoom-in threshold, a 50% edge zoom-in
  threshold, and a tag orbit one third of the globe radius above the surface.
- Plugin data schema version 3 stores pins inside the canonical
  `.obsidian/plugins/spherical-graph/data.json` envelope so Obsidian Sync can
  carry the map state when community-plugin data syncing is enabled.

### Fixed

- Concurrent pin actions from multiple graph views are serialized atomically
  instead of overwriting one another.
- Stale pin cleanup no longer runs during startup, avoiding accidental loss
  when Obsidian Sync delivers plugin data before the referenced notes.
- Tag spirals behind the globe no longer show through transparent or hidden
  surface modes, and the atmosphere no longer clips against the camera near
  plane at the closest supported zoom.

## [1.6.1] - 2026-07-30

### Changed

- Every top-level directory now receives a bounded local 3-nearest-neighbor
  mesh plus region bridges. Its targets use initialized geodesic distances,
  so the mesh preserves a two-dimensional irregular shape without pulling
  cities toward a common center or radius.
- Long-range repulsion inside one directory is reduced while marker-collision
  separation and repulsion between directories remain at full strength.
  Continents therefore stay compact without returning to concentric rings.
- Post-layout land generation builds a deterministic protected raster backbone
  for every directory, fills single-owner water pockets, and expands compact
  land before shoreline erosion. The result settles near 52% connected ocean
  without splitting one directory into beach-ringed islands.
- Coastal-port hints no longer create hard water disks beside their cities.
  They act only as a bounded preference on the frontier of the already
  connected ocean, so a port cannot manufacture an inland lake.
- Adaptive land bandwidth now uses a deterministic bounded spatial index
  instead of sorting every member against every other member.

### Fixed

- Inland cities no longer receive a false beach ring. Raster clearance is
  authoritative; a member-level Voronoi override is used only to resolve
  competing directory owners over existing land, never to turn water into a
  tiny island.
- Sparse or disconnected note communities inside one root directory remain one
  connected continent while the globe still reserves approximately 52% of its
  raster for a single ocean.
- Compact one-directory vaults and multi-directory vaults both grow coherent
  land toward the ocean target, while truly sparse notes remain small islands.
- Detached density fragments without a directory member are discarded instead
  of surviving as accidental islands.

### Notes

- The layout algorithm version is now 8. Existing maps receive one automatic
  Initialize so the directory scaffold and corrected continent support take
  effect.

## [1.6.0] - 2026-07-30

### Added

- A bounded sparse-stress layer adds deterministic graph-distance constraints
  inside directory regions. Hub-and-spoke and tree-like neighborhoods no longer
  force every equally distant note onto one concentric ring.
- Final layout validation now includes a deterministic intrinsic S² collision
  projection whose radii match the actual rendered marker size, current Globe
  size, and optional degree scaling.
- Cross-continent roads nominate a small relative set of coastal port cities.
  Port scoring uses per-continent percentiles, external-link share, destination
  diversity, and coherent outgoing direction rather than an absolute link
  threshold.

### Changed

- Directory membership now shapes only the deterministic multi-level starting
  state and macro coverage. Circular lobe barriers and hard territory clamps
  were removed, so topology and collision packing can produce irregular urban
  distributions without a uniform empty coastal inset.
- Coverage regularization operates on top-level folder centroids instead of
  treating every note as a separate global sample. Large folders therefore stay
  coherent rather than expanding into sphere-spanning circular discs.
- Coast generation places water pressure on the outgoing side of selected port
  cities and keeps only a small city footprint guaranteed as land. Ordinary
  cities may now sit naturally close to the beach.
- Orphan notes remain deterministic seeded ocean scatter and do not participate
  in continent stress or land support.

### Fixed

- Overlapping flat node markers are separated after force convergence while
  Refresh hard-fixed nodes and anchor displacement limits remain intact.
- Selected port bearings are recomputed from converged cross-folder neighbors
  immediately before coastward placement, so a rotated continent cannot use a
  stale world-space direction from initialization.
- Worker validation and transfer lists now cover hierarchy, explicit stress
  targets, render-aware collision radii, and coastal-port buffers.
- Large directory cohorts now use a linear strongest-road DFS sweep instead of
  retaining one whole-vault distance array per cohort. Refresh also computes
  new orphan positions without rebuilding every continental position, and
  root-island placement reuses adjacency with adaptive candidate budgets.

### Notes

- The layout algorithm version is now 7. Existing maps receive one automatic
  Initialize so the clamp-free geography and collision packing take effect.

## [1.5.1] - 2026-07-29

### Changed

- Notes inside directory lobes now start from seeded best-candidate cap samples
  instead of a visible radial sequence. Equal-weight links also receive small,
  deterministic target-length variation, preventing hub neighborhoods from
  settling into concentric rings.
- Very close nodes receive an additional smooth collision response, while a
  soft inward territory barrier prevents dense populations from accumulating
  directly on their hard lobe boundary.
- Orphan notes now use a seeded random ocean distribution with local
  separation. They remain fixed during Initialize and Renew instead of being
  regularized back into a uniform Fibonacci pattern.

### Notes

- The layout algorithm version is now 6. Existing maps receive one automatic
  Initialize so the organic spacing and orphan distribution take effect.

## [1.5.0] - 2026-07-29

### Added

- A directly accessible **Auto rotate** push button now lives in the bottom
  status rail. It starts a slow camera orbit without changing any committed
  note position, stops on a second press, and also stops when the user begins
  a manual camera gesture.

### Changed

- Large directory continents now use deterministic compound territories
  instead of filling one uniform circular cap. Subfolder cohorts occupy
  overlapping asymmetric lobes, and each node receives a varied intrinsic
  radial limit.
- Connected-ocean growth now includes smooth multi-scale spherical coastal
  bias. Weak shoreline sectors erode into broad bays while protected member
  cells remain land, producing headlands and irregular macro silhouettes in
  addition to the existing fine coastline detail.
- The connected-ocean target is 52%, still approximately half the globe but
  with enough coastal retreat to prevent a nearly hemispherical directory from
  reading as a perfect disk.

### Notes

- The layout algorithm version is now 5. Existing maps receive one automatic
  Initialize so the compound directory territories take effect.

## [1.4.0] - 2026-07-29

### Added

- Every non-orphan top-level vault folder now owns one deterministic continent.
  Notes in that folder remain inside its intrinsic spherical territory, while
  cross-folder links weakly pull only their endpoints toward useful ports.
- Linked notes stored directly in the vault root become standalone islands.
  Orphan notes anywhere remain interactive cities over open water and never
  manufacture land.
- Selecting a note now adds a restrained secondary highlight to notes in the
  same first-two-level directory region while preserving the existing selected,
  linked-neighbor, active-note, and Route Finder visual states.
- Settings now provide a searchable vault-folder picker with subtree exclusion,
  removable path chips, and preservation of missing legacy paths.

### Changed

- Initialize and Renew use a deterministic directory-aware S² initialization.
  Same-folder edges keep full spring weight, cross-folder edges are reduced, and
  hard geodesic territory boundaries prevent continental overlap.
- The connected external ocean now targets approximately 50% of the spherical
  raster, with deterministic compensation for the visible area of root-note
  islands.
- Degree-one and degree-two notes inside a folder are ordinary continent
  members. The previous rule that converted them into individual islands was
  removed.
- A cross-folder single-note move is treated as a semantic relocation during
  Refresh. Multi-note folder renames retain the previous map and geography
  identity through deterministic membership matching.

### Notes

- The layout algorithm version is now 4. Older committed layouts receive one
  automatic Initialize so directory territories and the new ocean budget are
  applied. The resulting layout is fixed again after that completed operation.

## [1.3.1] - 2026-07-28

### Changed

- Continental density, watershed population, and land support now use only
  notes with at least three links. Orphan notes remain interactive cities over
  water, while degree-one/two notes are eligible for separate island patches.
- The renderer deterministically expands only the already connected external
  ocean to a 34–46% coverage floor, widening river-like seams into readable
  seas while protecting continent-member cells.
- Legacy 1.3.0 geography receives the new degree-aware rendering immediately;
  existing committed node positions do not need to be regenerated or moved.

### Fixed

- Large, saturated vaults no longer allow continent support to cover nearly the
  entire globe with only one-cell channels between landmasses.
- Orphan and weakly linked notes no longer inflate continental density or close
  the visual ocean, and orphan notes no longer create unnecessary land patches.
- Connected-ocean expansion cannot manufacture inland lakes because it advances
  exclusively from the existing external sea.

## [1.3.0] - 2026-07-28

### Added

- Post-layout cartography on an intrinsic icosphere: locally adaptive
  fine/coarse density, deterministic watershed basins, exclusive spatial
  ownership, and one explicit connected ocean.
- Spatial continent recovery that can recognize a visually coherent dense
  region without graph-community support, split one graph community across
  distant landmasses, and retain unrelated notes as islands.
- Regression coverage for multi-cluster large vaults, conflicting soft priors,
  uniform backgrounds, connected ocean, deterministic ownership, and
  bit-for-bit preservation of completed node positions.

### Changed

- Initialize and Renew once again use the ordinary deterministic full-sphere
  layout. Continents no longer choose initial positions, apply forces, reserve
  circular caps, or clamp solver output.
- Graph communities are now only a soft marker prior over the finished map.
  Spatial density and visible separation decide final geography.
- Land rendering uses bounded adaptive density over fixed note positions,
  ignores long or structurally suspicious bridge roads, and derives the beach
  inset from signed distance to the connected external ocean.
- Artificial shelf islands were removed. Small irregularity is confined to the
  coastline band so interiors remain continuous.

### Fixed

- Dense but visually separate communities can no longer be transitively merged
  through a chain of small unsupported watershed basins.
- A wide watershed basin no longer claims every note in it. Only a supported
  core seeds land; dispersed notes join a continent only when they actually lie
  in its connected spatial mask.
- Conflicting graph priors no longer split one obvious spatial landmass, while
  distant clusters remain separated by ocean.
- Circular, self-confirming continents, unsupported cross-ocean land bridges,
  and accidental inland beach/lake holes are removed.

### Notes

- The layout algorithm version is now 3. A version-2 committed snapshot is
  treated as obsolete and is replaced by one automatic Initialize when the
  plugin first opens after updating. Later browsing remains fixed as before.
- The analytical grid, density field, watershed, and cell ownership are
  temporary; persisted snapshots retain only fixed positions and compact
  semantic geography.

## [1.2.5] - 2026-07-28

### Added

- Search now finds tags as well as notes, and Selection details lists linked
  tags alongside linked notes.
- Continents receive a textured sand-beach underlay and detailed coastline.

### Changed

- **Solid** now writes a fully opaque globe depth surface so cities and tags on
  the far side cannot show through.
- Tag labels and links respect solid-globe occlusion.

## [1.2.4] - 2026-07-28

### Fixed

- Prominent hub-and-spoke and core/periphery communities are no longer lost
  because one global consensus mixed coarse and fine CPM resolutions. Candidate
  regions are now formed per resolution before hierarchical reconciliation.
- Clearly affiliated boundary notes are added to a selected continent when at
  least two internal neighbors provide a dominant majority of their local link
  weight. This prevents otherwise coherent communities from being represented
  only partially.
- A single unassigned note embedded in supported land no longer cuts an
  isolated lake or bay. Competing accepted continents still carve sea, while
  free notes must form a locally connected, spatially coherent group before
  they can exclude land.
- A topology-cohesion gate continues to reject long sparse chains even at the
  new coarse detection scale.

### Notes

- Existing committed layouts remain fixed after updating. Use **Renew layout**
  to apply the revised continent detection and membership. The isolated-lake
  rendering correction applies immediately.

## [1.2.3] - 2026-07-28

### Fixed

- Continent coastlines now follow the actual member cities and their short
  internal roads instead of filling one broad radial cap around the persisted
  continent center.
- Empty gaps and neighboring foreign or island cities carve visible sea from a
  landmass, while every accepted member city seeds its own land support.
- Long internal links no longer create implausible land bridges across open
  water. The new render-only territory calculation preserves all committed
  node positions and applies immediately without **Renew layout**.

## [1.2.2] - 2026-07-27

### Fixed

- Large vaults no longer discard compact, unmistakable regions solely because
  they contain fewer than 24 notes. The automatic detector now uses a
  sublinear ordinary size threshold and a lower rescue threshold reserved for
  exceptionally stable communities with very few outward links.
- Sparse chains and loose archipelagos remain islands, explicit detection
  minimums remain absolute, and the seven-continent cap is unchanged.

### Notes

- Existing committed layouts remain fixed after updating. Use **Renew layout**
  to classify and place continents with the revised detector.

## [1.2.1] - 2026-07-27

### Fixed

- Large vaults no longer turn every note outside an accepted continent into a
  full land patch. The renderer now draws a deterministic, density-aware,
  spatially separated sample of at most 24 representative islands while all
  remaining notes stay visible as cities over open water.
- Representative islands shrink as vault size grows, avoid continent
  coastlines, and inherit the nearest continent palette, preserving readable
  oceans and coherent geography without changing layout, picking, routes, or
  persisted continent membership.

## [1.2.0] - 2026-07-27

### Added

- Topology-derived continents using deterministic multiresolution CPM
  consensus, stability and conductance filtering, disjoint selection, and
  explicit island nodes.
- Continent-aware Initialize/Renew placement, Refresh geography matching,
  compact worker constraints, and persisted semantic geography.
- Batched organic land, coastlines, islands, cartographic labels, a continent
  count in the status rail, and a render-only **Map → Continents** toggle.

### Changed

- Replaced the retired cyberpunk presentation with a restrained editorial
  atlas palette and removed additive selection/road glow.
- The toolbar disclosure is now named **Map**, and graph roads, graticule,
  ocean, land, coastlines, cities, routes, and tag satellites have deliberately
  distinct visual roles.
- Continents now use clipped multi-scale coast profiles with localized bays and
  headlands, irregular shelf islands, and offline procedural terrain, strata,
  and grain. The ocean has a separate subtle procedural depth texture.
- Narrow panes preserve the globe's horizontal framing and apply a
  viewport-area label budget below the user's `maxLabels` ceiling.

### Fixed

- Separated the ocean depth skin from the logical land/road surface and
  tightened the camera clipping range, preventing continent triangles from
  flickering or breaking into false holes on lower-precision depth buffers.
- Clipped mixed land/sea triangles at their computed ownership boundary,
  removing the regular polygon teeth produced by centroid-only classification.

## [1.1.0] - 2026-07-27

### Added

- Render-only graph filters for tags, attachments, unresolved links, and
  orphan notes. Toggling a filter never recalculates or moves the saved layout.
- Attachment and unresolved-link markers derived from their connected notes.

### Changed

- Note and tag labels now fade and scale smoothly with camera zoom.
- The compact top bar now keeps note search visible while grouping actions,
  filters, and appearance controls in an accessible dropdown menu.
- Tag satellites are intrinsically packed around directions derived from their
  linked notes. A tag unique to one note therefore orbits above that note
  instead of appearing on an unrelated hemisphere.
- Community-facing copy now presents the graph as a globe of cities, roads,
  and tag satellites, with Route Finder as a core navigation feature.

### Fixed

- Hidden categories and all incident links are consistently excluded from
  picking, labels, selection emphasis, and route searches.

## [1.0.0] - 2026-07-24

### Added

- Desktop Spherical Graph view, ribbon action, command-palette actions, search,
  settings, camera reset, clickable details, and fixed-layout status.
- Intrinsic seam-free spherical layout with deterministic Initialize, Refresh,
  and Renew transactions.
- Incremental Refresh with new-node warm-up, affected-neighborhood relaxation,
  anchors, and a maximum old-node displacement.
- Transactional persistence, migrations, stable camera state, rename handling,
  validation, cancellation, and a short-lived inline layout worker with a
  yielding compatibility fallback.
- Three.js rendering with tangent node discs, batched geodesic links, muted
  dashed graticule, label pooling, zoom thresholds, picking, and explicit
  resource cleanup.
- Distinct magenta selection links, acid-green all-shortest-route navigation,
  and green/amber route endpoint markers.
- Responsive, collapsible Selection details with active note links for node,
  route, and tag selections.
- Deterministic render-only tag satellites on an invisible concentric orbit,
  geometric globe occlusion, tag selection, spiral links, and an on-screen
  Tags toggle.
- Relative Globe size with automatic Initialize/Renew sizing and a configurable
  tag orbit height expressed as a percentage of globe radius.
- Synthetic test-vault generator, layout benchmark, complete automated test
  suite, CI, release validation, build attestations, architecture notes, and
  manual validation documentation.

### Security

- No telemetry, advertisements, runtime network calls, account requirement,
  remote code loading, external-file access, or note-content writes.

[Unreleased]: https://github.com/Pavel-mik/obsidian-spherical-graph/compare/1.13.0...HEAD
[1.13.0]: https://github.com/Pavel-mik/obsidian-spherical-graph/compare/1.12.0...1.13.0
[1.12.0]: https://github.com/Pavel-mik/obsidian-spherical-graph/compare/1.11.1...1.12.0
[1.11.1]: https://github.com/Pavel-mik/obsidian-spherical-graph/compare/1.11.0...1.11.1
[1.11.0]: https://github.com/Pavel-mik/obsidian-spherical-graph/compare/1.10.1...1.11.0
[1.10.1]: https://github.com/Pavel-mik/obsidian-spherical-graph/compare/1.10.0...1.10.1
[1.10.0]: https://github.com/Pavel-mik/obsidian-spherical-graph/compare/1.9.5...1.10.0
[1.9.5]: https://github.com/Pavel-mik/obsidian-spherical-graph/compare/1.9.4...1.9.5
[1.9.4]: https://github.com/Pavel-mik/obsidian-spherical-graph/compare/1.9.3...1.9.4
[1.9.3]: https://github.com/Pavel-mik/obsidian-spherical-graph/compare/1.9.2...1.9.3
[1.9.2]: https://github.com/Pavel-mik/obsidian-spherical-graph/compare/1.9.1...1.9.2
[1.9.1]: https://github.com/Pavel-mik/obsidian-spherical-graph/compare/1.9.0...1.9.1
[1.9.0]: https://github.com/Pavel-mik/obsidian-spherical-graph/compare/1.8.1...1.9.0
[1.8.1]: https://github.com/Pavel-mik/obsidian-spherical-graph/compare/1.8.0...1.8.1
[1.8.0]: https://github.com/Pavel-mik/obsidian-spherical-graph/compare/1.7.0...1.8.0
[1.7.0]: https://github.com/Pavel-mik/obsidian-spherical-graph/compare/1.6.1...1.7.0
[1.6.1]: https://github.com/Pavel-mik/obsidian-spherical-graph/compare/1.6.0...1.6.1
[1.6.0]: https://github.com/Pavel-mik/obsidian-spherical-graph/compare/1.5.1...1.6.0
[1.5.1]: https://github.com/Pavel-mik/obsidian-spherical-graph/compare/1.5.0...1.5.1
[1.5.0]: https://github.com/Pavel-mik/obsidian-spherical-graph/compare/1.4.0...1.5.0
[1.4.0]: https://github.com/Pavel-mik/obsidian-spherical-graph/compare/1.3.1...1.4.0
[1.3.1]: https://github.com/Pavel-mik/obsidian-spherical-graph/compare/1.3.0...1.3.1
[1.3.0]: https://github.com/Pavel-mik/obsidian-spherical-graph/compare/1.2.5...1.3.0
[1.2.5]: https://github.com/Pavel-mik/obsidian-spherical-graph/compare/1.2.4...1.2.5
[1.2.4]: https://github.com/Pavel-mik/obsidian-spherical-graph/compare/1.2.3...1.2.4
[1.2.3]: https://github.com/Pavel-mik/obsidian-spherical-graph/compare/1.2.2...1.2.3
[1.2.2]: https://github.com/Pavel-mik/obsidian-spherical-graph/compare/1.2.1...1.2.2
[1.2.1]: https://github.com/Pavel-mik/obsidian-spherical-graph/compare/1.2.0...1.2.1
[1.2.0]: https://github.com/Pavel-mik/obsidian-spherical-graph/compare/1.1.0...1.2.0
[1.1.0]: https://github.com/Pavel-mik/obsidian-spherical-graph/compare/1.0.0...1.1.0
[1.0.0]: https://github.com/Pavel-mik/obsidian-spherical-graph/releases/tag/1.0.0
