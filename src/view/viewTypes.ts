import { RenderGraphSnapshot, RenderNode } from '../render/renderTypes';
import {
	CameraState,
} from '../render/renderTypes';
import {
	SettingsChangeScope,
	SphericalGraphSettings,
	MapStyle,
	SurfaceMode,
} from '../settings/settings';
import type { RuntimeRenderProfile } from '../platform/runtimeProfile';

export interface ViewGraphDiffSummary {
	addedNodeIds: readonly string[];
	removedNodeIds: readonly string[];
	renamedNodes: ReadonlyArray<{
		oldPath: string;
		newPath: string;
	}>;
	addedEdgeCount: number;
	removedEdgeCount: number;
	changedEdgeWeightCount: number;
	filterChanged: boolean;
	largeChangeWarning?: boolean;
}

export type ViewLifecycleState =
	| { kind: 'no-layout' }
	| { kind: 'initializing'; operationId: string }
	| { kind: 'fixed-clean'; snapshotId: string }
	| {
			kind: 'fixed-dirty';
			snapshotId: string;
			diff: ViewGraphDiffSummary;
	  }
	| {
			kind: 'refreshing';
			operationId: string;
			snapshotId: string;
	  }
	| {
			kind: 'renewing';
			operationId: string;
			snapshotId?: string;
	  }
	| {
			kind: 'error';
			previousSnapshotId?: string;
			message: string;
	  };

export interface ViewLayoutProgress {
	phase:
		| 'initial'
		| 'new-node-warmup'
		| 'anchored-relaxation'
		| 'finalizing';
	iteration: number;
	maxAngularDisplacement?: number;
	elapsedMs?: number;
}

export interface ViewStatusModel {
	state: ViewLifecycleState;
	nodeCount: number;
	edgeCount: number;
	continentCount?: number;
	progress?: ViewLayoutProgress;
	compatibilityMode?: boolean;
	canCancel?: boolean;
	transientNotice?: 'cancelled';
}

export interface SphericalGraphViewCallbacks {
	onRefresh(): Promise<void> | void;
	onRenew(): Promise<void> | void;
	onCancel(): Promise<void> | void;
	onResetCamera?(camera: CameraState): Promise<void> | void;
	onOpenFile(node: RenderNode, destination: boolean | 'tab', headingLine?: number): Promise<void> | void;
	onCameraChange(camera: CameraState): Promise<void> | void;
	onMapStyleChange?(style: MapStyle): Promise<void> | void;
	onSurfaceModeChange(mode: SurfaceMode): Promise<void> | void;
	onContinentsVisibilityChange(visible: boolean): Promise<void> | void;
	onEdgesVisibilityChange(visible: boolean): Promise<void> | void;
	onCountryBordersVisibilityChange?(visible: boolean): Promise<void> | void;
	onAtmosphereVisibilityChange(visible: boolean): Promise<void> | void;
	onPinChange(node: RenderNode, pinned: boolean): Promise<void> | void;
	onManualSave(camera: CameraState): Promise<void> | void;
	onManualLoad(): Promise<void> | void;
	onAppHidden?(): Promise<void> | void;
	onClose(): Promise<void> | void;
}

export interface SphericalGraphViewOptions {
	getSettings(): SphericalGraphSettings;
	callbacks: SphericalGraphViewCallbacks;
	runtimeProfile: RuntimeRenderProfile;
	initialCamera?: CameraState;
}

export interface SphericalGraphViewModel {
	snapshot?: RenderGraphSnapshot;
	status: ViewStatusModel;
	activeNodeId?: string;
	pinnedNodeIds?: readonly string[];
}

export interface SphericalGraphSettingsBridge {
	getSettings(): SphericalGraphSettings;
	updateSettings(
		settings: SphericalGraphSettings,
		scope: SettingsChangeScope,
	): Promise<void> | void;
}
