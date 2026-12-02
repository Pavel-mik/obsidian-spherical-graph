import { LabelPlacement } from './LabelPlacement';
import {
	Group,
	Matrix4,
	PerspectiveCamera,
	Quaternion,
	Scene,
	Vector3,
	WebGLRenderer,
} from 'three';
import { ArcballControls } from 'three/examples/jsm/controls/ArcballControls.js';
import {
	DEFAULT_CAMERA_DISTANCE,
	MAX_CAMERA_DISTANCE,
	MIN_CAMERA_DISTANCE,
} from '../constants';
import { AppearanceSettings, SurfaceMode } from '../settings/settings';
import { CARTOGRAPHY as T } from './cartography';
import { EdgeLayer } from './EdgeLayer';
import { LabelLayer } from './LabelLayer';
import { NodeLayer } from './NodeLayer';
import { PickingController } from './PickingController';
import {
	CameraState,
	PreparedRenderSnapshot,
	RenderGraphSnapshot,
	RenderRouteState,
	RendererCallbacks,
	RendererOptions,
	RenderSelectionState,
	RenderTheme,
	prepareRenderSnapshot,
} from './renderTypes';
import { releaseTerrainForSnapshot } from './terrainSurface';
import { AtlasSphereLayer } from './AtlasSphereLayer';
import { countryTerritoryForDisplay } from './countryPresentation';
import { districtOwnerLookup } from './districtSelection';
import { SphereLayer } from './SphereLayer';
import { TagLayer } from './TagLayer';
import { PinLayer } from './PinLayer';
import { AtmosphereLayer } from './AtmosphereLayer';
import {
	DEFAULT_RENDER_FILTERS,
	renderNodeKind,
	type RenderFilterState,
} from './renderFilters';
import { focusDirectionWithContext, landContextForNode, verticalFovForAspect } from './cameraFraming';
import {
	AutoRotationPauseController,
	automaticRotationAngle,
} from './autoRotation';
import { cameraZoomInPercent } from './labelVisibility';
import type { RuntimeRenderProfile } from '../platform/runtimeProfile';

interface FocusAnimation {
	startedAt: number;
	durationMs: number;
	startPosition: Vector3;
	startUp: Vector3;
	rotation: Quaternion;
}

interface WindowWithObservers extends Window {
	ResizeObserver?: typeof ResizeObserver;
	MutationObserver?: typeof MutationObserver;
}

const CAMERA_TARGET = new Vector3(0, 0, 0);
const IDENTITY_QUATERNION = new Quaternion();
const NORTH_SOUTH_AXIS = new Vector3(0, 1, 0);
export const RENDERER_CAMERA_NEAR_PLANE = 0.25;
const ATMOSPHERE_MAX_OPACITY = 0.82;
const ATMOSPHERE_FADE_START_ZOOM_PERCENT = 64;
const ATMOSPHERE_FULL_OPACITY_ZOOM_PERCENT = 34;

export class SphericalGraphRenderer {
	private readonly ownerDocument: Document;
	private readonly ownerWindow: Window;
	private readonly canvas: HTMLCanvasElement;
	private readonly scene = new Scene();
	private readonly camera = new PerspectiveCamera(
		45,
		1,
		RENDERER_CAMERA_NEAR_PLANE,
		100,
	);
	private readonly graphGroup = new Group();
	private readonly webglRenderer: WebGLRenderer;
	private readonly controls: ArcballControls;
	private readonly nodeLayer: NodeLayer;
	private readonly edgeLayer: EdgeLayer;
	private sphereLayer: SphereLayer | AtlasSphereLayer;
	private readonly labelLayer: LabelLayer;
	private readonly tagLayer: TagLayer;
	private readonly pinLayer: PinLayer;
	private atmosphereLayer?: AtmosphereLayer;
	private readonly pickingController: PickingController;
	private readonly callbacks: RendererCallbacks;
	private readonly autoRotationPause: AutoRotationPauseController;
	private readonly profile: RuntimeRenderProfile;
	private appearance: AppearanceSettings;
	private theme: RenderTheme;
	private snapshot: PreparedRenderSnapshot | undefined;
	private selection: RenderSelectionState = {};
	private districtPreviewNodeId?: string;
	private selectedTagId: string | undefined;
	private selectedDistrictKey?: string;
	private districtKeys: readonly string[] = [];
	private ownerAt = districtOwnerLookup(undefined);
	private filters: RenderFilterState = DEFAULT_RENDER_FILTERS;
	private resizeObserver: ResizeObserver | undefined;
	private themeObserver: MutationObserver | undefined;
	private animationFrame: number | undefined;
	private detailFrame: number | undefined;
	private continuousTimer: number | undefined;
	private focusAnimation: FocusAnimation | undefined;
	private autoRotationRequested = false;
	private autoRotationActive = false;
	private presentationMode = false;
	private lastAutoRotationTimestamp: number | undefined;
	private readonly labelPlacement = new LabelPlacement();
	private width = 0;
	private height = 0;
	private pixelRatio = 0;
	private disposed = false;
	private contextLost = false;
	private suspended = false;

	constructor(
		private readonly container: HTMLElement,
		options: RendererOptions,
	) {
		this.ownerDocument = container.ownerDocument;
		const ownerWindow = this.ownerDocument.defaultView;
		if (ownerWindow === null) {
			throw new Error('The graph view is not attached to a window.');
		}
		this.ownerWindow = ownerWindow;
		this.callbacks = options.callbacks ?? {};
		this.profile = options.profile;
		this.appearance = this.profileAppearance(options.appearance);
		this.theme = this.readTheme();
		this.autoRotationPause = new AutoRotationPauseController({
			scheduler: {
				setTimeout: (callback, delayMs) =>
					this.ownerWindow.setTimeout(callback, delayMs),
				clearTimeout: (handle) => {
					this.ownerWindow.clearTimeout(handle as number);
				},
			},
			onActiveChange: (active) => {
				this.autoRotationActive = active;
				this.lastAutoRotationTimestamp = undefined;
				this.requestRender();
			},
		});

		this.canvas = this.container.createEl('canvas');
		this.canvas.className = 'spherical-graph-canvas';
		this.canvas.tabIndex = 0;
		this.canvas.setAttribute(
			'aria-label',
			this.profile.isMobile
				? 'Interactive spherical graph. Drag to rotate, pinch to zoom, and tap a city, satellite or district to select it.'
				: 'Interactive spherical graph. Drag to rotate, use the wheel to zoom, or click a district to browse its notes.',
		);

		this.webglRenderer = new WebGLRenderer({
			canvas: this.canvas,
			antialias: this.profile.antialias,
			alpha: true,
			powerPreference: this.profile.powerPreference,
		});
		this.webglRenderer.outputColorSpace = 'srgb';
		this.container.append(this.canvas);

		this.scene.add(this.graphGroup);
		this.applyCameraState(options.camera);
		this.controls = new ArcballControls(
			this.camera,
			this.canvas,
			this.scene,
		);
		this.controls.enablePan = false;
		this.controls.enableAnimations = false;
		this.controls.enableFocus = false;
		this.controls.minDistance = MIN_CAMERA_DISTANCE;
		this.controls.maxDistance = MAX_CAMERA_DISTANCE;
		this.controls.setGizmosVisible(false);
		this.controls.addEventListener('change', this.onControlsChange);
		this.controls.addEventListener('start', this.onControlsStart);
		this.controls.addEventListener('end', this.onControlsEnd);

		this.sphereLayer = this.createSphereLayer();
		this.edgeLayer = new EdgeLayer(
			this.graphGroup,
			this.appearance,
			this.theme,
			this.profile.edgeSegmentScale,
		);
		this.nodeLayer = new NodeLayer(
			this.graphGroup,
			this.appearance,
			this.theme,
		);
		this.pinLayer = new PinLayer(
			this.graphGroup,
			this.appearance,
			this.theme,
		);
		this.tagLayer = new TagLayer(
			this.graphGroup,
			this.appearance,
			this.theme,
			this.container,
			Math.min(T.performance.desktopLabelBudget, this.profile.maxLabels),
			this.labelPlacement,
			(camera,point)=>this.sphereLayer.isTerrainOccluded(camera,point),
		);
		this.labelLayer = new LabelLayer(
			this.container,
			this.graphGroup,
			this.appearance,
			this.labelPlacement,
			(camera,point)=>this.sphereLayer.isTerrainOccluded(camera,point),
		);
		this.pickingController = new PickingController(
			this.canvas,
			this.camera,
			this.nodeLayer,
			this.tagLayer,
			{
				onHover: (item) => {
					if (this.tagLayer.updateHoveredTag(item?.kind === 'tag' ? item.tag.id : undefined)) this.requestRender();
					const node =
						item?.kind === 'node'
							? item.node
							: undefined;
					this.setHoveredNode(node?.id);
					this.callbacks.onHover?.(node);
				},
				onSelect: (item) => {
					if (item?.kind === 'district') {
						this.callbacks.onSelectDistrict?.(item.key, item.pointer);
						return;
					}
					if (item?.kind === 'tag') {
						this.setSelectedNode(undefined);
						this.setSelectedTag(item.tag.id);
						this.callbacks.onSelectTag?.(item.tag);
						return;
					}
					const node =
						item?.kind === 'node'
							? item.node
							: undefined;
					this.setSelectedTag(undefined);
					this.setSelectedNode(node?.id);
					this.callbacks.onSelect?.(node);
				},
				onOpen: (node, openInNewLeaf) => {
					if (renderNodeKind(node) === 'unresolved') {
						return;
					}
					this.callbacks.onOpenNode?.(node, openInNewLeaf);
				},
			},
			{
				enableHover: this.profile.enableHoverPicking,
				pickDistrict: ray => {
					if (this.detailFrame !== undefined || !this.districtKeys.length || !this.appearance.showContinents || this.appearance.surfaceMode === 'hidden') return undefined;
					const localRay = ray.clone().applyMatrix4(new Matrix4().copy(this.graphGroup.matrixWorld).invert());
					const point = this.sphereLayer.districtPoint(localRay);
					return point ? this.districtKeys[this.ownerAt(point.toArray())] : undefined;
				},
				touchDragThresholdPx: 12,
				touchPickRadiusPx: 10,
				enableDoubleClick: !this.profile.isMobile,
				getSurfaceMode: () => this.appearance.surfaceMode,
				isTerrainOccluded:(camera,point)=>this.sphereLayer.isTerrainOccluded(camera,point),
				hasNodeLabel:nodeId=>this.labelLayer.hasVisibleNodeLabel(nodeId),
			},
		);

		this.canvas.addEventListener(
			'webglcontextlost',
			this.onContextLost,
		);
		this.canvas.addEventListener(
			'webglcontextrestored',
			this.onContextRestored,
		);
		this.installObservers();
		this.updateTheme();
		this.resize();
	}

	setSnapshot(snapshot: RenderGraphSnapshot): void {
		this.assertUsable();
		const prepared = prepareRenderSnapshot(snapshot);
		if (this.districtPreviewNodeId !== undefined && !prepared.nodeById.has(this.districtPreviewNodeId)) {
			this.districtPreviewNodeId = undefined;
		}
		const territory = countryTerritoryForDisplay(prepared);
		this.districtKeys = territory?.countries?.keys ?? [];
		this.ownerAt = districtOwnerLookup(territory);
		this.nodeLayer.setSnapshot(prepared);
		this.pinLayer.setSnapshot(prepared);
		this.snapshot = prepared;
		if (this.detailFrame !== undefined) {
			this.ownerWindow.cancelAnimationFrame(this.detailFrame);
			this.detailFrame = undefined;
		}
		const applyDetailLayers = (): void => {
			if (this.disposed || this.snapshot !== prepared) {
				return;
			}
			this.sphereLayer.setSnapshot(prepared);
			this.setSelectedDistrict(this.selectedDistrictKey);
			this.edgeLayer.setSnapshot(prepared);
			this.tagLayer.setSnapshot(prepared);
			this.labelLayer.setSnapshot(prepared);
			this.applySelection();
			this.requestRender();
		};
		if (this.profile.deferDecorativeLayers) {
			this.detailFrame = this.ownerWindow.requestAnimationFrame(() => {
				this.detailFrame = undefined;
				applyDetailLayers();
			});
		} else {
			applyDetailLayers();
		}

		if (
			this.selection.selectedNodeId !== undefined &&
			!prepared.nodeById.has(this.selection.selectedNodeId)
		) {
			this.selection.selectedNodeId = undefined;
		}
		if (
			this.selection.activeNodeId !== undefined &&
			!prepared.nodeById.has(this.selection.activeNodeId)
		) {
			this.selection.activeNodeId = undefined;
		}
		if (
			this.selectedTagId !== undefined &&
			!prepared.tagById.has(this.selectedTagId)
		) {
			this.selectedTagId = undefined;
		}
		this.applySelection();
		this.requestRender();
	}

	private createSphereLayer(): SphereLayer | AtlasSphereLayer {
		return this.appearance.mapStyle === 'living'
			? new SphereLayer(this.graphGroup, this.appearance, this.theme, () => this.requestRender(), this.profile.landDetailScale)
			: new AtlasSphereLayer(this.graphGroup, this.appearance, this.theme);
	}

	updateAppearance(appearance: AppearanceSettings): void {
		this.assertUsable();
		const styleChanged = this.appearance.mapStyle !== appearance.mapStyle;
		this.appearance = this.profileAppearance(appearance);
		if (styleChanged) {
			this.atmosphereLayer?.dispose();
			this.atmosphereLayer = undefined;
			this.sphereLayer.dispose();
			if (this.snapshot) releaseTerrainForSnapshot(this.snapshot);
			this.sphereLayer = this.createSphereLayer();
			if (this.snapshot) this.sphereLayer.setSnapshot(this.snapshot);
			this.setSelectedDistrict(this.selectedDistrictKey);
			this.resize();
		}
		this.nodeLayer.updateAppearance(this.appearance);
		this.pinLayer.updateAppearance(this.appearance);
		this.edgeLayer.updateAppearance(this.appearance);
		this.tagLayer.updateAppearance(this.appearance);
		this.sphereLayer.update(this.appearance, this.theme);
		this.atmosphereLayer?.setHeightPercent(
			this.appearance.atmosphereHeightPercent,
		);
		this.labelLayer.updateAppearance(this.appearance);
		this.updateClearColor();
		this.requestRender();
	}

	setSurfaceMode(surfaceMode: SurfaceMode): void {
		this.updateAppearance({ ...this.appearance, surfaceMode });
	}

	setSelectedDistrict(key: string | undefined): boolean {
		const index = key === undefined ? -1 : this.districtKeys.indexOf(key);
		this.selectedDistrictKey = index < 0 ? undefined : key;
		this.sphereLayer.setSelectedDistrict(index);
		this.requestRender();
		return index >= 0;
	}

	setActiveNode(nodeId: string | undefined): void {
		if (this.selection.activeNodeId === nodeId) {
			return;
		}
		this.selection.activeNodeId = nodeId;
		this.applySelection();
	}

	setSelectedNode(nodeId: string | undefined): void {
		if (this.selection.selectedNodeId === nodeId) {
			return;
		}
		this.selection.selectedNodeId = nodeId;
		this.applySelection();
		const node =
			nodeId === undefined ? undefined : this.snapshot?.nodeById.get(nodeId);
		this.pickingController.setSelectedNode(node);
	}

	setDistrictPreviewNode(nodeId: string | undefined): void {
		if (this.districtPreviewNodeId === nodeId) return;
		this.districtPreviewNodeId = nodeId;
		this.applySelection();
	}

	setSelectedTag(tagId: string | undefined): void {
		if (this.selectedTagId === tagId) {
			return;
		}
		this.selectedTagId = tagId;
		this.tagLayer.updateSelectedTag(tagId);
		this.requestRender();
	}

	setTagsVisible(visible: boolean): void {
		this.setFilters({ ...this.filters, showTags: visible });
	}

	setAutoRotation(enabled: boolean): void {
		enabled = enabled && this.profile.supportsAutoRotation &&
			(this.profile.deviceClass !== 'phone' || this.presentationMode);
		if (this.autoRotationRequested === enabled) {
			return;
		}
		this.autoRotationRequested = enabled;
		this.autoRotationPause.setEnabled(enabled);
		this.lastAutoRotationTimestamp = undefined;
		if (!enabled) {
			this.emitCameraChange();
		}
		this.requestRender();
	}

	setPinnedNodeIds(nodeIds: readonly string[]): void {
		this.pinLayer.setPinnedNodeIds(nodeIds);
		this.requestRender();
	}

	setPresentationMode(enabled: boolean): void {
		if (this.presentationMode === enabled) {
			return;
		}
		this.presentationMode = enabled;
		this.requestRender();
	}

	setSuspended(suspended: boolean): void {
		if (this.suspended === suspended) {
			return;
		}
		this.suspended = suspended;
		this.lastAutoRotationTimestamp = undefined;
		if (suspended) {
			if (this.animationFrame !== undefined) {
				this.ownerWindow.cancelAnimationFrame(this.animationFrame);
				this.animationFrame = undefined;
			}
			if (this.continuousTimer !== undefined) {
				this.ownerWindow.clearTimeout(this.continuousTimer);
				this.continuousTimer = undefined;
			}
			this.atmosphereLayer?.setVisible(false);
			return;
		}
		this.requestRender();
	}

	setFilters(filters: RenderFilterState): void {
		this.filters = { ...filters };
		this.nodeLayer.updateFilters(this.filters);
		this.pinLayer.updateFilters(this.filters);
		this.edgeLayer.updateFilters(this.filters);
		this.labelLayer.updateFilters(this.filters);
		this.tagLayer.setVisible(this.filters.showTags);
		this.requestRender();
	}

	setRoute(route: RenderRouteState | undefined): void {
		this.nodeLayer.updateRoute(route);
		this.edgeLayer.updateRoute(route);
		this.tagLayer.updateRoute(route);
		this.labelLayer.updateRoute(route);
		this.requestRender();
	}

	setSearchResults(paths: ReadonlySet<string>): void {
		this.nodeLayer.updateSearch(paths);
		this.labelLayer.updateSearch(paths);
		this.edgeLayer.updateSearch(paths);
		this.requestRender();
	}

	setHoveredNode(nodeId: string | undefined): void {
		if (this.selection.hoveredNodeId === nodeId) {
			return;
		}
		this.selection.hoveredNodeId = nodeId;
		this.applySelection();
	}

	focusNode(nodeId: string): boolean {
		const targetPosition = this.nodeLayer.positionForNode(
			nodeId,
			new Vector3(),
		);
		const node=this.snapshot?.nodeById.get(nodeId);
		if(targetPosition&&node&&this.snapshot){
			targetPosition.copy(focusDirectionWithContext(targetPosition,landContextForNode(this.snapshot,node.index)));
		}
		return this.focusPosition(targetPosition);
	}

	focusTag(tagId: string): boolean {
		const targetPosition = this.tagLayer.positionForTag(
			tagId,
			new Vector3(),
		);
		return this.focusPosition(targetPosition);
	}

	private focusPosition(targetPosition: Vector3 | undefined): boolean {
		if (targetPosition === undefined) {
			return false;
		}
		this.autoRotationPause.noteUserInteraction();
		const startDirection = this.camera.position.clone().normalize();
		const endDirection = targetPosition.normalize();
		const rotation = new Quaternion().setFromUnitVectors(
			startDirection,
			endDirection,
		);
		const durationMs = this.appearance.focusAnimationDurationMs;
		this.focusAnimation =
			durationMs <= 0
				? undefined
				: {
						startedAt: this.ownerWindow.performance.now(),
						durationMs,
						startPosition: this.camera.position.clone(),
						startUp: this.camera.up.clone(),
						rotation,
					};
		if (this.focusAnimation === undefined) {
			this.camera.position.applyQuaternion(rotation);
			this.camera.up.applyQuaternion(rotation).normalize();
			this.camera.lookAt(CAMERA_TARGET);
			this.syncControlsToCamera();
			this.emitCameraChange();
		} else {
			this.controls.enabled = false;
		}
		this.requestRender();
		return true;
	}

	resetCamera(): void {
		this.cancelFocus();
		this.autoRotationPause.noteUserInteraction();
		this.camera.position.set(0, 0, DEFAULT_CAMERA_DISTANCE);
		this.camera.up.set(0, 1, 0);
		this.camera.lookAt(CAMERA_TARGET);
		this.syncControlsToCamera();
		this.emitCameraChange();
		this.requestRender();
	}

	getCameraState(): CameraState {
		return {
			position: this.camera.position.toArray(),
			up: this.camera.up.toArray(),
			target: [0, 0, 0],
		};
	}

	setCameraState(camera: CameraState): void {
		this.cancelFocus();
		this.applyCameraState(camera);
		this.syncControlsToCamera();
		this.requestRender();
	}

	getPositionBufferCopy(): Float32Array | undefined {
		return this.snapshot === undefined
			? undefined
			: new Float32Array(this.snapshot.positions);
	}

	dispose(): void {
		if (this.disposed) {
			return;
		}
		this.disposed = true;
		this.cancelFocus();
		if (this.animationFrame !== undefined) {
			this.ownerWindow.cancelAnimationFrame(this.animationFrame);
			this.animationFrame = undefined;
		}
		if (this.detailFrame !== undefined) {
			this.ownerWindow.cancelAnimationFrame(this.detailFrame);
			this.detailFrame = undefined;
		}
		if (this.continuousTimer !== undefined) {
			this.ownerWindow.clearTimeout(this.continuousTimer);
			this.continuousTimer = undefined;
		}
		this.resizeObserver?.disconnect();
		this.resizeObserver = undefined;
		this.themeObserver?.disconnect();
		this.themeObserver = undefined;
		this.ownerWindow.removeEventListener('resize', this.onWindowResize);
		this.canvas.removeEventListener(
			'webglcontextlost',
			this.onContextLost,
		);
		this.canvas.removeEventListener(
			'webglcontextrestored',
			this.onContextRestored,
		);
		this.controls.removeEventListener('change', this.onControlsChange);
		this.controls.removeEventListener('start', this.onControlsStart);
		this.controls.removeEventListener('end', this.onControlsEnd);
		this.controls.dispose();
		this.pickingController.dispose();
		this.autoRotationPause.dispose();
		this.labelLayer.dispose();
		this.tagLayer.dispose();
		this.atmosphereLayer?.dispose();
		this.pinLayer.dispose();
		this.nodeLayer.dispose();
		this.edgeLayer.dispose();
		this.sphereLayer.dispose();
		this.scene.clear();
		this.webglRenderer.dispose();
		this.webglRenderer.forceContextLoss();
		this.canvas.remove();
		this.snapshot = undefined;
	}

	private readonly onControlsChange = (): void => {
		// Arcball can leave camera.up relative to its starting pose after a drag.
		// The quaternion is the frame actually displayed, including its roll.
		this.camera.up.set(0, 1, 0).applyQuaternion(this.camera.quaternion);
		this.requestRender();
	};

	private readonly onControlsStart = (): void => {
		this.cancelFocus();
		if (this.profile.hideBaseEdgesDuringInteraction) {
			this.edgeLayer.setInteractionActive(true);
		}
		if (this.profile.hideLabelsDuringInteraction) {
			this.labelLayer.setInteractionActive(true);
			this.tagLayer.setInteractionActive(true);
		}
		this.autoRotationPause.beginUserInteraction();
	};

	private readonly onControlsEnd = (): void => {
		this.edgeLayer.setInteractionActive(false);
		this.labelLayer.setInteractionActive(false);
		this.tagLayer.setInteractionActive(false);
		this.autoRotationPause.endUserInteraction();
		this.requestRender();
		this.emitCameraChange();
	};

	private readonly onContextLost = (event: Event): void => {
		event.preventDefault();
		this.contextLost = true;
		this.lastAutoRotationTimestamp = undefined;
		if (this.animationFrame !== undefined) {
			this.ownerWindow.cancelAnimationFrame(this.animationFrame);
			this.animationFrame = undefined;
		}
		this.callbacks.onContextError?.(
			'WebGL context was lost. The last saved layout is still safe.',
		);
	};

	private readonly onContextRestored = (): void => {
		this.contextLost = false;
		this.callbacks.onContextRestored?.();
		this.requestRender();
	};

	private readonly onWindowResize = (): void => {
		this.resize();
	};

	private installObservers(): void {
		const observerWindow = this.ownerWindow as WindowWithObservers;
		const ResizeObserverConstructor = observerWindow.ResizeObserver;
		if (ResizeObserverConstructor !== undefined) {
			const observer = new ResizeObserverConstructor(() => {
				this.resize();
			});
			observer.observe(this.container);
			this.resizeObserver = observer;
		} else {
			this.ownerWindow.addEventListener('resize', this.onWindowResize);
		}

		const MutationObserverConstructor = observerWindow.MutationObserver;
		if (
			MutationObserverConstructor !== undefined &&
			this.ownerDocument.body !== null
		) {
			const observer = new MutationObserverConstructor(() => {
				this.updateTheme();
			});
			observer.observe(this.ownerDocument.body, {
				attributes: true,
				attributeFilter: ['class'],
			});
			this.themeObserver = observer;
		}
	}

	private resize(): void {
		if (this.disposed) {
			return;
		}
		const width = Math.max(1, Math.floor(this.container.clientWidth));
		const height = Math.max(1, Math.floor(this.container.clientHeight));
		const pixelRatio = Math.min(
			this.ownerWindow.devicePixelRatio || 1,
			this.appearance.mapStyle === 'atlas' ? 1 : this.profile.pixelRatioCap,
		);
		if (
			width === this.width &&
			height === this.height &&
			pixelRatio === this.pixelRatio
		) {
			return;
		}
		this.width = width;
		this.height = height;
		this.pixelRatio = pixelRatio;
		this.webglRenderer.setPixelRatio(pixelRatio);
		this.webglRenderer.setSize(width, height, false);
		this.canvas.style.width = width + 'px';
		this.canvas.style.height = height + 'px';
		this.camera.aspect = width / height;
		this.camera.fov = verticalFovForAspect(this.camera.aspect);
		this.camera.updateProjectionMatrix();
		this.requestRender();
	}

	private requestRender(): void {
		if (
			this.disposed ||
			this.contextLost ||
			this.suspended ||
			this.animationFrame !== undefined
		) {
			return;
		}
		this.animationFrame = this.ownerWindow.requestAnimationFrame(
			this.renderFrame,
		);
	}

	private readonly renderFrame = (timestamp: number): void => {
		this.animationFrame = undefined;
		if (this.disposed || this.contextLost) {
			return;
		}
		const focusContinues = this.advanceFocusAnimation(timestamp);
		const autoRotationContinues =
			this.advanceAutoRotation(timestamp);
		const atmosphereContinues = this.advanceAtmosphere(timestamp);
		this.graphGroup.updateMatrixWorld(true);
		const cityTransition = this.nodeLayer.render(this.camera, this.width, this.height, this.profile.deviceClass === 'phone', timestamp, this.ownerWindow.matchMedia('(prefers-reduced-motion: reduce)').matches);
		this.sphereLayer.render(this.camera, this.width, this.height, this.profile.deviceClass === 'phone');
		this.edgeLayer.render(this.camera, this.width, this.height);
		this.labelPlacement.reset(this.width, this.height, this.appearance.maxLabels);
		this.labelLayer.render(this.camera, this.width, this.height);
		this.pickingController.syncHoverLabel();
		this.tagLayer.render(this.camera, this.width, this.height);
		this.webglRenderer.render(this.scene, this.camera);
		if (
			cityTransition ||
			focusContinues ||
			autoRotationContinues ||
			atmosphereContinues
		) {
			this.scheduleContinuousRender();
		}
	};

	private scheduleContinuousRender(): void {
		if (this.profile.continuousFrameIntervalMs <= 0) {
			this.requestRender();
			return;
		}
		if (this.continuousTimer !== undefined || this.suspended) {
			return;
		}
		this.continuousTimer = this.ownerWindow.setTimeout(() => {
			this.continuousTimer = undefined;
			this.requestRender();
		}, this.profile.continuousFrameIntervalMs);
	}

	private advanceAutoRotation(timestamp: number): boolean {
		if (!this.autoRotationActive) {
			return false;
		}
		if (this.focusAnimation !== undefined) {
			this.lastAutoRotationTimestamp = timestamp;
			return true;
		}
		const previous = this.lastAutoRotationTimestamp ?? timestamp;
		this.lastAutoRotationTimestamp = timestamp;
		const angle = automaticRotationAngle(timestamp - previous);
		if (angle > 0) {
			const rotation = new Quaternion().setFromAxisAngle(
				NORTH_SOUTH_AXIS,
				angle,
			);
			// Orbit the entire camera frame about the globe's fixed polar axis.
			// Rotating position AND up preserves the chosen viewing latitude and
			// roll: both poles stay fixed on screen while the surface turns.
			this.camera.position.applyQuaternion(rotation);
			this.camera.quaternion.premultiply(rotation).normalize();
			this.camera.up.set(0, 1, 0).applyQuaternion(this.camera.quaternion);
			this.camera.updateMatrixWorld();
		}
		return true;
	}

	private advanceAtmosphere(timestamp: number): boolean {
		const enabled =
			(this.presentationMode && this.profile.presentationUsesAtmosphere) ||
			(this.appearance.showAtmosphere &&
				this.autoRotationRequested);
		if (!enabled || this.appearance.mapStyle === 'atlas') {
			this.atmosphereLayer?.setVisible(false);
			return false;
		}
		this.atmosphereLayer ??= new AtmosphereLayer(this.graphGroup, {
			heightPercent: this.appearance.atmosphereHeightPercent, visible: false,
			widthSegments: this.profile.atmosphereWidthSegments, heightSegments: this.profile.atmosphereHeightSegments,
		});
		const opacity = this.presentationMode
			? ATMOSPHERE_MAX_OPACITY
			: atmosphereOpacityForCameraDistance(
					this.camera.position.length(),
				);
		this.atmosphereLayer.setOpacity(opacity);
		this.atmosphereLayer.setVisible(opacity > 0.004);
		return this.atmosphereLayer.render(timestamp);
	}

	private advanceFocusAnimation(timestamp: number): boolean {
		const animation = this.focusAnimation;
		if (animation === undefined) {
			return false;
		}
		const progress = Math.min(
			1,
			Math.max(
				0,
				(timestamp - animation.startedAt) / animation.durationMs,
			),
		);
		const eased = progress * progress * (3 - 2 * progress);
		const rotation = new Quaternion().slerpQuaternions(
			IDENTITY_QUATERNION,
			animation.rotation,
			eased,
		);
		this.camera.position
			.copy(animation.startPosition)
			.applyQuaternion(rotation);
		this.camera.up.copy(animation.startUp).applyQuaternion(rotation).normalize();
		this.camera.lookAt(CAMERA_TARGET);
		this.controls.update();
		if (progress >= 1) {
			this.focusAnimation = undefined;
			this.controls.enabled = true;
			this.syncControlsToCamera();
			this.emitCameraChange();
			this.autoRotationPause.noteUserInteraction();
			return false;
		}
		return true;
	}

	private cancelFocus(): void {
		if (this.focusAnimation !== undefined) {
			this.focusAnimation = undefined;
			this.controls.enabled = true;
			this.syncControlsToCamera();
		}
	}

	private syncControlsToCamera(): void {
		this.controls.setCamera(this.camera);
		this.controls.setGizmosVisible(false);
		this.controls.update();
	}

	private applySelection(): void {
		// Share the normal selection visuals while keeping map and keyboard actions
		// bound to the node the user actually clicked.
		const visual = this.districtPreviewNodeId === undefined
			? this.selection
			: { ...this.selection, selectedNodeId: this.districtPreviewNodeId };
		this.nodeLayer.updateSelection(visual);
		this.edgeLayer.updateSelection(visual.selectedNodeId);
		this.edgeLayer.updateHover(visual.hoveredNodeId);
		this.tagLayer.updateSelection(visual.selectedNodeId);
		this.tagLayer.updateSelectedTag(this.selectedTagId);
		this.labelLayer.updateSelection(visual);
		this.requestRender();
	}

	private applyCameraState(camera: CameraState | undefined): void {
		const position = toFiniteVector(camera?.position);
		const up = toFiniteVector(camera?.up);
		if (position === undefined || position.lengthSq() < 1e-8) {
			this.camera.position.set(0, 0, DEFAULT_CAMERA_DISTANCE);
		} else {
			const distance = Math.min(
				MAX_CAMERA_DISTANCE,
				Math.max(MIN_CAMERA_DISTANCE, position.length()),
			);
			this.camera.position.copy(position.normalize().multiplyScalar(distance));
		}
		if (up === undefined || up.lengthSq() < 1e-8) {
			this.camera.up.set(0, 1, 0);
		} else {
			this.camera.up.copy(up.normalize());
		}
		if (
			Math.abs(
				this.camera.position
					.clone()
					.normalize()
					.dot(this.camera.up),
			) > 0.999
		) {
			this.camera.up.set(0, 1, 0);
			if (
				Math.abs(
					this.camera.position
						.clone()
						.normalize()
						.dot(this.camera.up),
				) > 0.999
			) {
				this.camera.up.set(1, 0, 0);
			}
		}
		this.camera.lookAt(CAMERA_TARGET);
	}

	private emitCameraChange(): void {
		this.callbacks.onCameraChange?.(this.getCameraState());
	}

	private updateTheme(): void {
		this.theme = this.readTheme();
		this.nodeLayer.updateTheme(this.theme);
		this.pinLayer.updateTheme(this.theme);
		this.edgeLayer.updateTheme(this.theme);
		this.tagLayer.updateTheme(this.theme);
		this.sphereLayer.update(this.appearance, this.theme);
		this.updateClearColor();
		this.requestRender();
	}

	private updateClearColor(): void {
		this.webglRenderer.setClearColor(
			this.appearance.backgroundFollowsTheme
				? this.theme.background
				: T.colors.ui.void,
			1,
		);
	}

	private readTheme(): RenderTheme {
		const style = this.ownerWindow.getComputedStyle(
			this.container,
		);
		const css = (name: string, fallback: string): string => {
			const value = style.getPropertyValue(name).trim();
			return value.length > 0 ? value : fallback;
		};
		return {
			background: css('--sg-void', T.colors.ui.void),
			node: css('--sg-city', T.colors.node.base),
			nodeAttachment: css('--sg-attachment', T.colors.node.attachment),
			nodeUnresolved: css('--sg-unresolved', T.colors.node.unresolved),
			nodeNeighbor: css('--sg-city-neighbor', T.colors.node.neighbor),
			nodeDirectoryPeer: css('--sg-city-directory-peer', T.colors.node.directoryPeer),
			nodeActive: css('--sg-active', T.colors.node.active),
			nodeHovered: css('--sg-hover', T.colors.node.hover),
			nodeSelected: css('--sg-selection', T.colors.node.selected),
			nodeRoute: css('--sg-route', T.colors.node.route),
			nodeRouteStart: css('--sg-route-start', T.colors.node.routeStart),
			nodeRouteEnd: css('--sg-route-end', T.colors.node.routeEnd),
			edge: css('--sg-road', T.colors.edge.base),
			edgeSelected: css('--sg-road-selected', T.colors.edge.selected),
			edgeRoute: css('--sg-route', T.colors.edge.route),
			graticule: css('--sg-graticule', T.colors.globe.graticule),
			tag: css('--sg-tag', T.colors.satellite.base),
			tagSoft: css('--sg-tag-soft', T.colors.satellite.light),
			tagEdge: css('--sg-tag-edge', T.colors.edge.satellite),
			sphere: css('--sg-ocean', T.colors.globe.ocean),
			coast: css('--sg-coast', T.colors.globe.coast),
			land: T.land.map((land, index) => css('--sg-land-' + (index + 1), land.base)),
		};
	}

	private assertUsable(): void {
		if (this.disposed) {
			throw new Error('SphericalGraphRenderer has been disposed.');
		}
	}

	private profileAppearance(appearance: AppearanceSettings): AppearanceSettings {
		return {
			...appearance,
			maxLabels: Math.min(appearance.maxLabels, this.profile.maxLabels,
				this.profile.deviceClass === 'phone' ? T.performance.phoneLabelBudget : this.profile.deviceClass === 'tablet' ? T.performance.tabletLabelBudget : T.performance.desktopLabelBudget),
		};
	}
}

export function atmosphereOpacityForCameraDistance(
	cameraDistance: number,
): number {
	const zoomPercent = cameraZoomInPercent(cameraDistance);
	const amount = Math.max(
		0,
		Math.min(
			1,
			(ATMOSPHERE_FADE_START_ZOOM_PERCENT - zoomPercent) /
				(ATMOSPHERE_FADE_START_ZOOM_PERCENT -
					ATMOSPHERE_FULL_OPACITY_ZOOM_PERCENT),
		),
	);
	const eased = amount * amount * (3 - 2 * amount);
	return eased * ATMOSPHERE_MAX_OPACITY;
}

function toFiniteVector(
	value: readonly number[] | undefined,
): Vector3 | undefined {
	if (
		value === undefined ||
		value.length !== 3 ||
		value.some((component) => !Number.isFinite(component))
	) {
		return undefined;
	}
	const [x, y, z] = value;
	return x === undefined || y === undefined || z === undefined
		? undefined
		: new Vector3(x, y, z);
}
