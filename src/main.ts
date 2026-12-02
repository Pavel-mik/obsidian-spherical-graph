import {
	getAllTags,
	MarkdownView,
	Modal,
	Notice,
	Plugin,
	TFile,
	TFolder,
	normalizePath,
	type WorkspaceLeaf,
} from 'obsidian';

import { VIEW_TYPE } from './constants';
import { DevelopmentLog } from './diagnostics/DevelopmentLog';
import {
	GraphChangeTracker,
	type GraphChangeObservation,
} from './graph/GraphChangeTracker';
import {
	createObsidianGraphDataSource,
	GraphDataService,
} from './graph/GraphDataService';
import { GraphDataWorkerClient } from './graph/GraphDataWorkerClient';
import { RenameJournal } from './graph/RenameJournal';
import { waitForGraphMetadata } from './graph/metadataReadiness';
import {
	diffGraphDescriptors,
	graphChangeRatio,
	type GraphDiff,
} from './graph/graphDiff';
import type { GraphData, GraphFilterOptions } from './graph/graphTypes';
import { GeographyWorkerClient } from './geography/GeographyWorkerClient';
import { UI_STRINGS } from './i18n';
import { createRenderGraphSnapshot } from './integration/renderSnapshot';
import {
	LayoutLifecycleController,
	type LayoutLifecycleView,
	type LayoutOperationRunner,
	type LayoutOperationSession,
} from './layout/LayoutLifecycleController';
import { SphericalLayoutPlanner } from './layout/SphericalLayoutPlanner';
import { LayoutSolverRunnerAdapter } from './layout/LayoutWorkerClient';
import {
	CURRENT_ALGORITHM_VERSION,
	CURRENT_SCHEMA_VERSION,
	DEFAULT_CAMERA_STATE,
	MINIMUM_LOADABLE_ALGORITHM_VERSION,
	type PersistedCameraState,
	type PersistedLayoutSnapshot,
	type PersistedPluginData,
} from './persistence/layoutState';
import { PluginDataStore } from './persistence/PluginDataStore';
import { restoreSavedGraph } from './persistence/graphCache';
import type {
	CameraState,
	RenderGraphSnapshot,
	RenderNode,
} from './render/renderTypes';
import {
	cloneSphericalGraphSettings,
	DEFAULT_SETTINGS,
	parseSphericalGraphSettings,
	SphericalGraphSettingTab,
	type SettingsChangeScope,
	type SphericalGraphSettings,
	type SurfaceMode,
} from './settings';
import {
	autoGlobeSizeForNodeCount,
	shouldAutoSizeGlobe,
} from './settings/autoGlobeSize';
import { SphericalGraphView } from './view/SphericalGraphView';
import type {
	ViewGraphDiffSummary,
	ViewLifecycleState,
	ViewStatusModel,
} from './view/viewTypes';
import {
	currentRuntimePlatformFlags,
	currentRuntimeRenderProfile,
} from './platform';

const COMMAND_IDS = {
	open: 'open-graph',
	refresh: 'refresh-layout',
	renew: 'renew-layout',
	cancel: 'cancel-calculation',
	resetCamera: 'reset-camera',
	search: 'focus-search',
	route: 'find-route',
	save: 'save-map',
	load: 'load-map',
	pin: 'toggle-pin',
	fullscreen: 'toggle-fullscreen',
} as const;

const CANCEL_NOTICE_DURATION_MS = 1_500;
function graphFilters(
	settings: SphericalGraphSettings,
): Partial<GraphFilterOptions> {
	return {
		excludedFolderPrefixes: settings.data.excludedFolderPrefixes,
		// Orphans always remain in the committed layout. The graph-view toggle
		// only changes renderer visibility and never starts a solver.
		includeOrphans: true,
	};
}

function cameraForView(camera: PersistedCameraState): CameraState {
	return {
		position: [...camera.position],
		up: [...camera.up],
		target: [...camera.target],
	};
}

function isMarkdownFile(file: unknown): file is TFile {
	return file instanceof TFile && file.extension.toLowerCase() === 'md';
}

/**
 * Composes graph observation, fixed-layout lifecycle, persistence, the
 * short-lived worker, and the Obsidian view. Vault events never invoke the
 * solver directly.
 */
export default class SphericalGraphPlugin extends Plugin {
	override settings: SphericalGraphSettings =
		cloneSphericalGraphSettings(DEFAULT_SETTINGS);
	private dataStore!: PluginDataStore<SphericalGraphSettings>;
	private graphService!: GraphDataService;
	private readonly graphWorker = new GraphDataWorkerClient();
	private readonly geographyWorker = new GeographyWorkerClient();
	private graphTracker: GraphChangeTracker | undefined;
	private readonly renameJournal = new RenameJournal();
	private graphTrackerGeneration = 0;
	private lifecycle: LayoutLifecycleController | undefined;
	private lifecycleView: LayoutLifecycleView = {
		state: { kind: 'no-layout' },
		activeWorkerCount: 0,
	};
	private unsubscribeLifecycle: (() => void) | undefined;
	private runtimePromise: Promise<void> | undefined;
	private readonly runtimeAbort = new AbortController();
	private graphScanAbort = new AbortController();
	private loadingMap = false;
	private currentGraph: GraphData | undefined;
	private currentDiff: GraphDiff | undefined;
	private renderSnapshot: RenderGraphSnapshot | undefined;
	private activeNodeId: string | undefined;
	private compatibilityMode = false;
	private transientCancelled = false;
	private cancelNoticeTimer: number | undefined;
	private runtimeFailure: string | undefined;
	private unloading = false;
	private developmentLog: DevelopmentLog | undefined;
	private syncBudgetNoticeShown = false;

	override async onload(): Promise<void> {
		const platformFlags = currentRuntimePlatformFlags();
		const pluginDirectory =
			this.manifest.dir ??
			`${this.app.vault.configDir}/plugins/${this.manifest.id}`;
		if (!platformFlags.isMobileApp) {
			this.developmentLog = new DevelopmentLog(
				this.app.vault.adapter,
				normalizePath(
					`${pluginDirectory}/spherical-graph-development.log`,
				),
			);
			this.developmentLog.startSession({
				pluginVersion: this.manifest.version,
				schemaVersion: CURRENT_SCHEMA_VERSION,
				algorithmVersion: CURRENT_ALGORITHM_VERSION,
			});
		}
		this.dataStore = new PluginDataStore(
			{
				loadData: () => this.loadData(),
				saveData: (data) => this.saveData(data),
			},
			{
				defaultSettings: DEFAULT_SETTINGS,
				parseSettings: parseSphericalGraphSettings,
				defaultCamera: DEFAULT_CAMERA_STATE,
				saveDebounceMs: 300,
				onAsyncError: (error) => {
					this.reportError(
						error,
						'Could not save Spherical Graph data.',
					);
				},
				onDiagnostic: (event, details) => {
					this.diagnostic(`persistence.${event}`, details);
					if (event === 'sync-budget') {
						this.showSyncBudgetNotice(details ?? {});
					}
				},
				createGeography: (graph, positions, seed, previous, territory, signal) =>
					this.geographyWorker.build(
						graph,
						positions,
						seed,
						previous,
						territory,
						signal,
					),
			},
		);
		const persisted = await this.dataStore.load();
		this.diagnostic('persistence.loaded', {
			hasCommittedLayout: persisted.committedLayout !== null,
			hasGraphCache: persisted.graphCache !== null,
			pinnedNoteCount: persisted.pinnedNotePaths.length,
		});
		this.settings = cloneSphericalGraphSettings(persisted.settings);
		this.graphService = new GraphDataService(
			createObsidianGraphDataSource(
				this.app.vault,
				this.app.metadataCache,
				(file) => {
					const cache =
						this.app.metadataCache.getFileCache(file);
					return cache === null
						? []
						: (getAllTags(cache) ?? []);
				},
			),
		);

		this.registerView(VIEW_TYPE, (leaf) => this.createView(leaf));
		this.addRibbonIcon('orbit', UI_STRINGS.openGraph, () => {
			void this.runAction(() => this.activateGraphView());
		});
		this.registerCommands();
		this.app.workspace.onLayoutReady(() => {
			if (!this.unloading) {
				this.registerGraphEvents();
				if (platformFlags.isMobileApp) {
					this.retainSingleMobileView();
				}
			}
		});
		this.addSettingTab(
			new SphericalGraphSettingTab(this.app, this, {
				getSettings: () => this.settings,
				updateSettings: (settings, scope) =>
					this.updateSettings(settings, scope),
			}),
		);
	}

	override onunload(): void {
		this.diagnostic('session.unloading');
		this.unloading = true;
		this.runtimeAbort.abort();
		if (this.cancelNoticeTimer !== undefined) {
			window.clearTimeout(this.cancelNoticeTimer);
			this.cancelNoticeTimer = undefined;
		}
		this.disposeGraphTracker();
		this.graphWorker.dispose();
		this.geographyWorker.dispose();
		this.unsubscribeLifecycle?.();
		this.unsubscribeLifecycle = undefined;
		this.lifecycle?.dispose();
		this.lifecycle = undefined;
		void this.dataStore
			.flushDebounced()
			.catch(() => undefined)
			.finally(() => {
				this.dataStore.dispose();
				void this.developmentLog?.flush();
			});
	}

	private createView(leaf: WorkspaceLeaf): SphericalGraphView {
		const runtimeProfile = currentRuntimeRenderProfile({
			phoneQuality: this.settings.appearance.phoneRenderQuality,
			tabletQuality: this.settings.appearance.tabletRenderQuality,
		});
		const view = new SphericalGraphView(leaf, {
			getSettings: () => this.settings,
			runtimeProfile,
			initialCamera: cameraForView(this.dataStore.state.camera),
			callbacks: {
				onRefresh: () =>
					this.runAction(async () => {
						await this.ensureRuntime();
						await this.scanVaultGraph();
						if (!this.lifecycle?.startRefresh()) {
							new Notice('There are no pending changes to refresh.');
						}
					}),
				onRenew: () =>
					this.runAction(async () => {
						await this.ensureRuntime();
						await this.scanVaultGraph();
						const started =
							this.lifecycle?.committedSnapshot === undefined
								? this.lifecycle?.startInitialize()
								: this.lifecycle?.startRenew();
						if (!started) {
							new Notice(
								'A layout calculation is already running.',
							);
						}
					}),
				onCancel: () => {
					if (this.lifecycle?.cancel()) {
						this.showCancelledNotice();
					}
				},
				onResetCamera: () => undefined,
				onOpenFile: (node, destination, headingLine) =>
					this.openFile(node, destination, headingLine),
				onCameraChange: () => undefined,
				onMapStyleChange: (style) => {
					const next = cloneSphericalGraphSettings(this.settings);
					next.appearance.mapStyle = style;
					return this.updateSettings(next, 'appearance');
				},
				onSurfaceModeChange: (mode) =>
					this.changeSurfaceMode(mode),
				onContinentsVisibilityChange: (visible) =>
					this.changeContinentsVisibility(visible),
				onCountryBordersVisibilityChange: (visible) =>
					this.changeCountryBordersVisibility(visible),
				onEdgesVisibilityChange: (visible) =>
					this.changeEdgesVisibility(visible),
				onAtmosphereVisibilityChange: (visible) =>
					this.changeAtmosphereVisibility(visible),
				onPinChange: (node, pinned) =>
					this.changePin(node, pinned),
				onManualSave: (camera) =>
					this.saveMap(camera),
				onManualLoad: () => this.loadMap(),
				onAppHidden: () => {
					if (
						runtimeProfile.isMobile &&
						this.lifecycle?.canCancel
					) {
						this.lifecycle?.cancel();
					}
				},
				onClose: () => {
					window.setTimeout(() => {
						if (
							!this.unloading &&
							this.graphViews().length === 0
						) {
							this.lifecycle?.cancel();
						}
					}, 0);
				},
			},
		});
		this.pushViewModel(view);
		void this.ensureRuntime()
			.then(() => this.pushViewModel(view))
			.catch(() => undefined);
		return view;
	}

	private registerCommands(): void {
		this.addCommand({
			id: COMMAND_IDS.open,
			name: UI_STRINGS.openGraph,
			callback: () => {
				void this.runAction(() => this.activateGraphView());
			},
		});
		this.addCommand({
			id: COMMAND_IDS.refresh,
			name: UI_STRINGS.refreshLayout,
			checkCallback: (checking) => {
				const canRun =
					this.lifecycle === undefined ||
					this.lifecycle.state.kind === 'fixed-clean' ||
					this.lifecycle.state.kind === 'fixed-dirty';
				if (!checking && canRun) {
					void this.runAction(async () => {
						await this.ensureRuntime();
						if (!this.lifecycle?.startRefresh()) {
							new Notice(
								'There are no pending changes to refresh.',
							);
						}
					});
				}
				return canRun;
			},
		});
		this.addCommand({
			id: COMMAND_IDS.renew,
			name: UI_STRINGS.renewLayout,
			callback: () => {
				void this.runAction(async () => {
					const view = await this.activateGraphView();
					view.promptRenew();
				});
			},
		});
		this.addCommand({
			id: COMMAND_IDS.cancel,
			name: UI_STRINGS.cancelCalculation,
			checkCallback: (checking) => {
				const canRun =
					this.lifecycle?.canCancel === true;
				if (!checking && canRun && this.lifecycle?.cancel()) {
					this.showCancelledNotice();
				}
				return canRun;
			},
		});
		this.addCommand({
			id: COMMAND_IDS.resetCamera,
			name: UI_STRINGS.resetCamera,
			checkCallback: (checking) => {
				const view = this.preferredView();
				if (!checking) {
					view?.resetCamera();
				}
				return view !== undefined;
			},
		});
		this.addCommand({
			id: COMMAND_IDS.search,
			name: 'Focus graph search',
			checkCallback: (checking) => {
				const view = this.preferredView();
				if (!checking) {
					view?.focusSearch();
				}
				return view !== undefined;
			},
		});
		this.addCommand({
			id: COMMAND_IDS.route,
			name: UI_STRINGS.findRoute,
			callback: () => {
				void this.runAction(async () => {
					const view = await this.activateGraphView();
					if (!view.toggleRouteSelection()) {
						new Notice(
							'At least two visible notes are required to find a route.',
						);
					}
				});
			},
		});
		this.addCommand({
			id: COMMAND_IDS.save,
			name: 'Save spherical map',
			checkCallback: (checking) => {
				const view = this.preferredView();
				if (!checking) {
					view?.saveMap();
				}
				return view !== undefined;
			},
		});
		this.addCommand({
			id: COMMAND_IDS.load,
			name: 'Load saved spherical map',
			callback: () => {
				void this.runAction(async () => {
					await this.ensureRuntime();
					await this.loadMap();
				});
			},
		});
		this.addCommand({
			id: COMMAND_IDS.pin,
			name: 'Pin or unpin selected note',
			checkCallback: (checking) => {
				const view = this.preferredView();
				const canRun = view?.canToggleSelectedPin() ?? false;
				if (!checking && canRun) {
					view?.toggleSelectedPin();
				}
				return canRun;
			},
		});
		this.addCommand({
			id: COMMAND_IDS.fullscreen,
			name: 'Toggle fullscreen globe',
			callback: () => {
				const activeView = this.preferredView();
				if (activeView !== undefined) {
					activeView.toggleFullscreen();
					return;
				}
				void this.runAction(async () => {
					const view = await this.activateGraphView();
					view.toggleFullscreen();
				});
			},
		});
	}

	private registerGraphEvents(): void {
		this.registerEvent(
			this.app.vault.on('create', (file) => {
				if (isMarkdownFile(file)) {
					this.graphTracker?.markVaultChanged('create');
				}
			}),
		);
		this.registerEvent(
			this.app.vault.on('delete', (file) => {
				if (isMarkdownFile(file)) {
					this.graphTracker?.markVaultChanged('delete');
					this.removeDeletedPin(file.path);
				}
			}),
		);
		this.registerEvent(
			this.app.vault.on('rename', (file, oldPath) => {
				if (file instanceof TFile) {
					this.migrateRenamedPins(oldPath, file.path, 'file');
				} else if (file instanceof TFolder) {
					this.migrateRenamedPins(oldPath, file.path, 'folder');
					this.graphTracker?.markRenamed(oldPath, file.path, 'folder');
				}
				if (isMarkdownFile(file)) {
					this.graphTracker?.markRenamed(oldPath, file.path);
				}
			}),
		);
		this.registerEvent(
			this.app.metadataCache.on('changed', (file) => {
				if (isMarkdownFile(file)) {
					this.graphTracker?.markVaultChanged('metadata');
				}
			}),
		);
		this.registerEvent(
			this.app.metadataCache.on('resolved', () => {
				this.graphTracker?.markVaultChanged('resolved-links');
			}),
		);
		this.registerEvent(
			this.app.workspace.on('file-open', (file) => {
				const path = isMarkdownFile(file) ? file.path : undefined;
				this.graphTracker?.markActiveFileChanged(path);
				if (this.graphTracker === undefined) {
					this.setActiveNode(path);
				}
			}),
		);
	}

	private async activateGraphView(): Promise<SphericalGraphView> {
		const activeView =
			this.app.workspace.getActiveViewOfType(SphericalGraphView);
		const existing =
			activeView?.leaf ??
			this.app.workspace.getLeavesOfType(VIEW_TYPE)[0];
		const leaf = existing ?? this.app.workspace.getLeaf('tab');
		if (existing === undefined) {
			await leaf.setViewState({
				type: VIEW_TYPE,
				active: true,
			});
		}
		await this.app.workspace.revealLeaf(leaf);
		await this.ensureRuntime();
		const view = leaf.view;
		if (!(view instanceof SphericalGraphView)) {
			throw new Error('Could not open the Spherical Graph view.');
		}
		this.pushViewModel(view);
		return view;
	}

	private firstView(): SphericalGraphView | undefined {
		return this.graphViews()[0];
	}

	private preferredView(): SphericalGraphView | undefined {
		return (
			this.app.workspace.getActiveViewOfType(SphericalGraphView) ??
			this.firstView()
		);
	}

	private graphViews(): SphericalGraphView[] {
		return this.app.workspace
			.getLeavesOfType(VIEW_TYPE)
			.map((leaf) => leaf.view)
			.filter(
				(view): view is SphericalGraphView =>
					view instanceof SphericalGraphView,
			);
	}

	private retainSingleMobileView(): void {
		const leaves = this.app.workspace.getLeavesOfType(VIEW_TYPE);
		for (const leaf of leaves.slice(1)) {
			leaf.detach();
		}
	}

	private ensureRuntime(): Promise<void> {
		this.runtimePromise ??= this.initializeRuntime().catch(
			(error: unknown) => {
				this.reportError(
					error,
					'Could not initialize Spherical Graph.',
					true,
				);
				throw error;
			},
		);
		return this.runtimePromise;
	}

	private async initializeRuntime(): Promise<void> {
		await this.waitForWorkspaceReady();
		if (this.unloading) {
			return;
		}
		const saved = this.dataStore.committedSnapshot;
		const canRestoreSavedGraph =
			saved !== undefined &&
			saved.algorithmVersion >= MINIMUM_LOADABLE_ALGORITHM_VERSION &&
			saved.algorithmVersion <= CURRENT_ALGORITHM_VERSION;
		this.currentGraph =
			canRestoreSavedGraph
				? await restoreSavedGraph(
						saved.graphDescriptor,
						saved.graphSignature,
						this.dataStore.graphCache,
						() => this.buildVaultGraph(graphFilters(this.settings)),
					)
				: await this.buildVaultGraph(graphFilters(this.settings));
		if (this.unloading) return;
		const planner = new SphericalLayoutPlanner(() => this.settings);
		const solverRunner = new LayoutSolverRunnerAdapter();
		const runner: LayoutOperationRunner = {
			start: (input, onMessage): LayoutOperationSession => {
				const handle = solverRunner.start(input, onMessage);
				this.compatibilityMode =
					handle.executionMode === 'fallback';
				queueMicrotask(() => this.broadcastStatus());
				return {
					cancel: (operationId) => handle.cancel(operationId),
					dispose: () => handle.dispose(),
				};
			},
			dispose: () => solverRunner.dispose(),
		};
		const sink = {
			restore: (
				snapshot: PersistedLayoutSnapshot,
				graph: GraphData,
			) => this.applyCommittedSnapshot(snapshot, graph),
			commit: (
				snapshot: PersistedLayoutSnapshot,
				graph: GraphData,
				diff?: GraphDiff,
			) => this.applyCommittedSnapshot(snapshot, graph, diff?.renamedNodes, true),
			updateVisibleGraph: (
				snapshot: PersistedLayoutSnapshot,
				graph: GraphData,
				diff?: GraphDiff,
			) =>
				this.applyCommittedSnapshot(
					snapshot,
					graph,
					diff?.renamedNodes,
				),
		};

		const lifecycle = new LayoutLifecycleController({
			planner,
			runner,
			persistence: this.dataStore,
			sink,
			getBaseSeed: () => this.settings.layout.baseSeed,
			getRenameHints: (descriptor) => this.renameJournal.hintsFor(descriptor),
			onDiagnostic: (event, details) => {
				this.diagnostic(`lifecycle.${event}`, details);
			},
		});
		this.lifecycle = lifecycle;
		this.unsubscribeLifecycle = lifecycle.subscribe((view) => {
			this.lifecycleView = view;
			if (view.state.kind === 'fixed-clean' &&
				this.renameJournal.hintsFor(view.committedSnapshot?.graphDescriptor).length === 0) {
				this.renameJournal.clear();
			}
			this.reconcileCurrentDiff();
			this.broadcastStatus();
		});
		this.createGraphTracker();
		const initializationStarted = lifecycle.open(
			this.currentGraph,
			saved,
		);
		if (!canRestoreSavedGraph) {
			this.dataStore.scheduleGraphCacheSave(this.currentGraph);
			this.diagnostic('layout.first-map', {
				initializationStarted,
				reason:
					saved === undefined
						? 'missing-snapshot'
						: 'incompatible-snapshot',
				nodeCount: this.currentGraph.nodes.length,
				edgeCount: this.currentGraph.edges.length,
			});
		}
		const active = this.app.workspace.getActiveFile();
		this.setActiveNode(active?.path);
	}

	private async waitForWorkspaceReady(): Promise<void> {
		if (this.app.workspace.layoutReady) {
			return;
		}
		await new Promise<void>((resolve) => {
			this.app.workspace.onLayoutReady(resolve);
		});
	}

	private createGraphTracker(): void {
		this.disposeGraphTracker();
		const generation = this.graphTrackerGeneration;
		this.graphTracker = new GraphChangeTracker({
			renameJournal: this.renameJournal,
			graphService: this.graphService,
			buildGraph: (filters) => this.buildVaultGraph(filters),
			getFilters: () => graphFilters(this.settings),
			getCommittedDescriptor: () =>
				this.lifecycle?.committedSnapshot?.graphDescriptor,
			getCommittedSignature: () =>
				this.lifecycle?.committedSnapshot?.graphSignature,
			onDiff: (observation) =>
				this.handleGraphObservation(observation, generation),
			onObservation: (observation) =>
				this.handleGraphObservation(observation, generation),
			onActiveFileChange: (path) => this.setActiveNode(path),
			debounceMs: this.settings.data.graphChangeDebounceMs,
			onError: (error) => {
				this.reportError(
					error,
					'Could not update the vault graph.',
				);
			},
		});
	}

	private disposeGraphTracker(): void {
		this.graphTrackerGeneration += 1;
		this.graphTracker?.dispose();
		this.graphTracker = undefined;
		this.graphScanAbort.abort();
		this.graphScanAbort = new AbortController();
		this.graphWorker.dispose();
	}

	private async buildVaultGraph(filters: Partial<GraphFilterOptions>): Promise<GraphData> {
		this.runtimeAbort.signal.throwIfAborted();
		const signal = this.graphScanAbort.signal;
		const metadata = this.app.metadataCache;
		await waitForGraphMetadata({
			isReady: () => this.app.vault.getMarkdownFiles().every((file) =>
				Object.prototype.hasOwnProperty.call(metadata.resolvedLinks, file.path)),
			onResolved: (callback) => {
				const event = metadata.on('resolved', callback);
				return () => metadata.offref(event);
			},
		}, signal);
		signal.throwIfAborted();
		return this.graphWorker.build(this.graphService.snapshotSource(), filters);
	}

	private async handleGraphObservation(
		observation: GraphChangeObservation,
		generation: number,
	): Promise<void> {
		if (generation !== this.graphTrackerGeneration) {
			return;
		}
		this.currentGraph = observation.graph;
		this.currentDiff = observation.diff;
		const committedSnapshot = this.lifecycle?.committedSnapshot;
		if (committedSnapshot !== undefined) {
			this.renderSnapshot = createRenderGraphSnapshot(
				committedSnapshot,
				observation.graph,
				observation.diff.renamedNodes,
			);
			for (const view of this.graphViews()) {
				view.setSnapshot(this.renderSnapshot);
			}
		}
		await this.lifecycle?.markGraphChanged(
			observation.graph,
			observation.diff,
		);
		if (generation !== this.graphTrackerGeneration) {
			return;
		}
		this.dataStore.scheduleGraphCacheSave(observation.graph);
		this.broadcastPinnedNotes();
		this.broadcastStatus();
	}

	private applyCommittedSnapshot(
		snapshot: PersistedLayoutSnapshot,
		graph: GraphData,
		renames: GraphDiff['renamedNodes'] = [],
		autoSize = false,
	): void {
		this.currentGraph = graph;
		if (
			autoSize &&
			shouldAutoSizeGlobe(snapshot.modeThatCreatedIt)
		) {
			const globeSize = autoGlobeSizeForNodeCount(
				graph.nodes.length,
			);
			if (globeSize !== this.settings.appearance.globeSize) {
				const next = cloneSphericalGraphSettings(this.settings);
				next.appearance.globeSize = globeSize;
				this.settings = parseSphericalGraphSettings(next);
				this.dataStore.scheduleSettingsSave(this.settings);
				for (const view of this.graphViews()) {
					view.updateSettings(this.settings);
				}
			}
		}
		this.renderSnapshot = createRenderGraphSnapshot(
			snapshot,
			graph,
			renames,
		);
		const frameGlobe =
			autoSize && shouldAutoSizeGlobe(snapshot.modeThatCreatedIt);
		this.reconcileCurrentDiff(snapshot);
		for (const view of this.graphViews()) {
			view.setSnapshot(this.renderSnapshot, { frameGlobe });
		}
		this.broadcastStatus();
	}

	private reconcileCurrentDiff(
		snapshot = this.lifecycle?.committedSnapshot,
	): void {
		const graph = this.currentGraph;
		if (snapshot === undefined || graph === undefined) {
			return;
		}
		if (
			this.lifecycleView.state.kind === 'fixed-clean' ||
			this.lifecycleView.state.kind === 'fixed-dirty'
		) {
			this.currentDiff = diffGraphDescriptors(
				snapshot.graphDescriptor,
				graph.descriptor,
				graph.signature,
				this.renameJournal.hintsFor(snapshot.graphDescriptor),
				snapshot.graphSignature,
			);
		}
	}

	private buildStatus(): ViewStatusModel {
		const graph = this.currentGraph;
		return {
			state: this.buildViewState(),
			nodeCount: graph?.nodes.length ?? 0,
			edgeCount: graph?.edges.length ?? 0,
			continentCount:
				this.renderSnapshot?.geography?.continents.length ?? 0,
			progress:
				this.lifecycleView.progress === undefined
					? undefined
					: {
							phase: this.lifecycleView.progress.phase,
							iteration:
								this.lifecycleView.progress.iteration,
							maxAngularDisplacement:
								this.lifecycleView.progress
									.maxAngularDisplacement,
							elapsedMs:
								this.lifecycleView.progress.elapsedMs,
						},
			compatibilityMode:
				this.compatibilityMode &&
				this.lifecycleView.activeWorkerCount === 1,
			canCancel: this.lifecycle?.canCancel ?? false,
			transientNotice: this.transientCancelled
				? 'cancelled'
				: undefined,
		};
	}

	private buildViewState(): ViewLifecycleState {
		const state = this.lifecycleView.state;
		if (state.kind !== 'fixed-dirty') {
			return state;
		}
		const summary: ViewGraphDiffSummary = {
			...state.diff,
			largeChangeWarning: this.isLargePendingChange(),
		};
		return {
			...state,
			diff: summary,
		};
	}

	private isLargePendingChange(): boolean {
		const graph = this.currentGraph;
		const diff = this.currentDiff;
		const snapshot = this.lifecycle?.committedSnapshot;
		if (
			graph === undefined ||
			diff === undefined ||
			snapshot === undefined
		) {
			return false;
		}
		return (
			graphChangeRatio(
				diff,
				snapshot.graphDescriptor,
				graph.descriptor,
			) >= this.settings.refresh.largeChangeWarningRatio
		);
	}

	private broadcastStatus(): void {
		const status = this.buildStatus();
		for (const view of this.graphViews()) {
			view.setStatus(status);
		}
	}

	private pushViewModel(view: SphericalGraphView): void {
		view.setModel({
			snapshot: this.renderSnapshot,
			status: this.runtimeFailure
				? {
						state: {
							kind: 'error',
							message: this.runtimeFailure,
						},
						nodeCount: this.currentGraph?.nodes.length ?? 0,
						edgeCount: this.currentGraph?.edges.length ?? 0,
					}
				: this.buildStatus(),
			activeNodeId: this.activeNodeId,
			pinnedNodeIds: this.dataStore.pinnedNotePaths,
		});
	}

	private setActiveNode(path: string | undefined): void {
		this.activeNodeId = path;
		for (const view of this.graphViews()) {
			view.setActiveNode(path);
		}
	}

	private async updateSettings(
		settings: SphericalGraphSettings,
		scope: SettingsChangeScope,
	): Promise<void> {
		this.settings = parseSphericalGraphSettings(settings);
		this.dataStore.scheduleSettingsSave(this.settings);
		for (const view of this.graphViews()) {
			view.updateSettings(this.settings);
		}
		if (scope === 'data' && this.lifecycle !== undefined) {
			this.createGraphTracker();
			this.graphTracker?.markVaultChanged('filter');
			await this.graphTracker?.flush();
		}
	}

	private changeSurfaceMode(mode: SurfaceMode): void {
		const next = cloneSphericalGraphSettings(this.settings);
		next.appearance.surfaceMode = mode;
		void this.updateSettings(next, 'appearance');
	}

	private changeCountryBordersVisibility(visible: boolean): void {
		const next = cloneSphericalGraphSettings(this.settings);
		next.appearance.showCountryBorders = visible;
		void this.updateSettings(next, 'appearance');
	}

	private changeEdgesVisibility(visible: boolean): void {
		const next = cloneSphericalGraphSettings(this.settings);
		next.appearance.showEdges = visible;
		void this.updateSettings(next, 'appearance');
	}

	private changeContinentsVisibility(visible: boolean): void {
		const next = cloneSphericalGraphSettings(this.settings);
		next.appearance.showContinents = visible;
		void this.updateSettings(next, 'appearance');
	}

	private changeAtmosphereVisibility(visible: boolean): void {
		const next = cloneSphericalGraphSettings(this.settings);
		next.appearance.showAtmosphere = visible;
		void this.updateSettings(next, 'appearance');
	}

	private async changePin(
		node: RenderNode,
		pinned: boolean,
	): Promise<void> {
		const file = this.app.vault.getAbstractFileByPath(node.path);
		if (!(file instanceof TFile) || file.extension.toLowerCase() !== 'md') {
			throw new Error(`The note "${node.path}" no longer exists.`);
		}
		await this.dataStore.setPinnedNotePath(file.path, pinned);
		this.broadcastPinnedNotes();
	}

	private async saveMap(camera: CameraState): Promise<void> {
		const convert = this.dataStore.needsStorageUpgrade;
		if (convert) {
			const approved = await new Promise<boolean>(resolve => {
				const modal = new Modal(this.app);
				modal.setTitle('Compact saved map?');
				modal.contentEl.createEl('p', { text: 'Update this plugin on your other devices before converting. Your map, note positions, borders and pins will be preserved.' });
				const buttons = modal.contentEl.createDiv({ cls: 'modal-button-container' });
				buttons.createEl('button', { text: 'Cancel' }).onclick = () => modal.close();
				buttons.createEl('button', { text: 'Convert and save', cls: 'mod-cta' }).onclick = () => { resolve(true); modal.close(); };
				modal.onClose = () => resolve(false);
				modal.open();
			});
			if (!approved) return;
		}
		this.dataStore.scheduleCameraSave(camera);
		await this.dataStore.saveNow(this.currentGraph, convert);
		new Notice('Spherical map saved.');
	}

	private async loadMap(): Promise<void> {
		if (this.loadingMap) return;
		this.loadingMap = true;
		try {
			await this.restoreMap();
		} finally {
			this.loadingMap = false;
			if (!this.unloading && this.graphTracker === undefined) {
				this.createGraphTracker();
			}
		}
	}

	private async restoreMap(): Promise<void> {
		if (this.lifecycle?.isBusy) {
			new Notice('Cancel the active layout calculation before loading a map.');
			return;
		}
		/* Invalidate an in-flight local vault scan before reading the Sync file.
		 * Otherwise its late callback can replace the just-restored graph with a
		 * device-local observation. */
		this.disposeGraphTracker();
		let persisted: PersistedPluginData<SphericalGraphSettings>;
		try {
			persisted = await this.dataStore.reload();
		} catch (error: unknown) {
			this.createGraphTracker();
			throw error;
		}
		const snapshot = persisted.committedLayout;
		if (snapshot === null) {
			this.createGraphTracker();
			new Notice('No saved spherical map was found.');
			return;
		}
		if (
			snapshot.algorithmVersion < MINIMUM_LOADABLE_ALGORITHM_VERSION ||
			snapshot.algorithmVersion > CURRENT_ALGORITHM_VERSION
		) {
			this.createGraphTracker();
			new Notice(
				'The synchronized map was created by an incompatible plugin version.',
			);
			return;
		}
		const graph = await restoreSavedGraph(
			snapshot.graphDescriptor,
			snapshot.graphSignature,
			this.dataStore.graphCache,
			() => this.buildVaultGraph(graphFilters(persisted.settings)),
		);
		if (this.unloading) return;
		this.settings = cloneSphericalGraphSettings(persisted.settings);
		this.currentGraph = graph;
		this.currentDiff = undefined;
		this.renderSnapshot = undefined;
		this.renameJournal.clear();
		this.createGraphTracker();
		this.lifecycle?.open(graph, snapshot);
		for (const view of this.graphViews()) {
			view.updateSettings(this.settings);
			view.setCameraState(cameraForView(persisted.camera));
		}
		this.broadcastPinnedNotes();
		this.broadcastStatus();
		new Notice('Saved spherical map loaded.');
	}

	private async scanVaultGraph(): Promise<void> {
		if (this.loadingMap) throw new Error('The saved map is still loading.');
		this.graphTracker?.markVaultChanged('filter');
		await this.graphTracker?.flush();
	}

	private broadcastPinnedNotes(): void {
		const pinned = this.dataStore.pinnedNotePaths;
		for (const view of this.graphViews()) {
			view.setPinnedNodeIds(pinned);
		}
	}

	private migrateRenamedPins(
		oldPath: string,
		newPath: string,
		scope: 'file' | 'folder',
	): void {
		void this.dataStore
			.renamePinnedNotePathsFromVault(oldPath, newPath, scope)
			.then(() => this.broadcastPinnedNotes())
			.catch((error: unknown) => {
				this.reportError(
					error,
					'Could not update pinned notes after rename.',
				);
			});
	}

	private removeDeletedPin(path: string): void {
		void this.dataStore
			.setPinnedNotePath(path, false)
			.then(() => this.broadcastPinnedNotes())
			.catch((error: unknown) => {
				this.reportError(
					error,
					'Could not update pinned notes after deletion.',
				);
			});
	}

	private async openFile(
		node: RenderNode,
		destination: boolean | 'tab',
		headingLine?: number,
	): Promise<void> {
		const file = this.app.vault.getAbstractFileByPath(node.path);
		if (!(file instanceof TFile)) {
			throw new Error(`The note "${node.path}" no longer exists.`);
		}
		const leaf = this.app.workspace.getLeaf(destination);
		await leaf.openFile(file);
		if (headingLine === undefined || !(leaf.view instanceof MarkdownView) || leaf.view.file !== file) return;
		if (leaf.view.getMode() === 'preview') {
			// Reading view lays out its blocks asynchronously. Use Obsidian's pending
			// navigation state so the exact line is revealed when those blocks exist.
			leaf.setEphemeralState({ line: headingLine });
		} else {
			const position = { line: headingLine, ch: 0 };
			leaf.view.editor.setCursor(position);
			leaf.view.editor.scrollIntoView({ from: position, to: position }, true);
		}
	}

	private showCancelledNotice(): void {
		this.transientCancelled = true;
		this.broadcastStatus();
		if (this.cancelNoticeTimer !== undefined) {
			window.clearTimeout(this.cancelNoticeTimer);
		}
		this.cancelNoticeTimer = window.setTimeout(() => {
			this.cancelNoticeTimer = undefined;
			this.transientCancelled = false;
			this.broadcastStatus();
		}, CANCEL_NOTICE_DURATION_MS);
	}

	private async runAction(
		action: () => unknown,
	): Promise<void> {
		try {
			await action();
		} catch (error: unknown) {
			this.reportError(error, 'Spherical Graph action failed.');
		}
	}

	private reportError(
		error: unknown,
		fallback: string,
		fatal = false,
	): void {
		const detail =
			error instanceof Error && error.message.length > 0
				? error.message
				: fallback;
		this.diagnostic('plugin.error', {
			fallback,
			detail,
			fatal,
			name: error instanceof Error ? error.name : typeof error,
		});
		if (fatal) {
			this.runtimeFailure = detail;
		}
		new Notice(`${fallback} ${detail === fallback ? '' : detail}`.trim());
		if (fatal) {
			for (const view of this.graphViews()) {
				this.pushViewModel(view);
			}
		}
	}

	private diagnostic(
		event: string,
		details: Readonly<Record<string, unknown>> = {},
	): void {
		this.developmentLog?.record(event, details);
	}

	private showSyncBudgetNotice(
		details: Readonly<Record<string, unknown>>,
	): void {
		if (this.syncBudgetNoticeShown) {
			return;
		}
		this.syncBudgetNoticeShown = true;
		const megabytes =
			typeof details.byteLength === 'number'
				? (details.byteLength / 1_000_000).toFixed(1)
				: undefined;
		const size = megabytes === undefined ? '' : ` (${megabytes} MB)`;
		new Notice(
			details.graphCacheDropped === true
				? `Spherical Graph kept the saved map Sync-safe${size} by rebuilding its optional graph cache when needed.`
				: `Spherical Graph data.json is approaching the Sync file limit${size}.`,
			8_000,
		);
	}
}
