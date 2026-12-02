import type { DistrictPointer, RenderNode } from '../render/renderTypes';
import { DistrictWheel } from './DistrictWheel';
import { DISTRICT_ROW_HEIGHT } from './districtWheelInput';
import { DISTRICT_COPY as copy } from './viewCopy';

const PREVIEW_DELAY = 500;
let nextId = 0;
type Point = Pick<DistrictPointer, 'clientX' | 'clientY'>;

interface DistrictActions {
	close(): void;
	open(node: RenderNode, headingLine?: number): void;
	preview(node: RenderNode, target: HTMLElement, signal: AbortSignal, jump: (line: number) => void): void;
}

export class DistrictBrowser {
	private readonly win: Window;
	private readonly root: HTMLElement;
	private readonly card: HTMLElement;
	private readonly wheel: DistrictWheel;
	private readonly preview: HTMLElement;
	private readonly previewTitle: HTMLButtonElement;
	private readonly body: HTMLElement;
	private readonly content: HTMLElement;
	private mouse?: Point;
	private touch?: Point & { id: number };
	private suppressTouchClick = false;
	private timer?: number;
	private previewRequest?: AbortController;

	constructor(parent: HTMLElement, readonly key: string, private readonly actions: DistrictActions) {
		this.win = parent.ownerDocument.defaultView!;
		const id = `spherical-graph-district-${++nextId}`;
		this.root = parent.createDiv({ cls: 'spherical-graph-district-browser' });
		this.root.style.setProperty('--sg-wheel-row', `${DISTRICT_ROW_HEIGHT}px`);
		this.card = this.root.createEl('section', { cls: 'spherical-graph-district-card', attr: { 'aria-labelledby': id + '-title' } });
		const header = this.card.createDiv({ cls: 'spherical-graph-district-header' });
		const titles = header.createDiv();
		const [continent, folder] = key.split('/');
		titles.createDiv({ cls: 'spherical-graph-district-parent', text: continent });
		titles.createEl('h3', { text: folder ?? copy.common }).id = id + '-title';
		const counter = header.createSpan({ cls: 'spherical-graph-district-count' });
		const close = header.createEl('button', { text: '×', attr: { type: 'button', 'aria-label': copy.close, title: copy.close } });
		close.addEventListener('click', () => actions.close());

		// Use precisely the same responsive dock as Selection details.
		this.preview = this.root.createEl('aside', { cls: 'spherical-graph-inspector spherical-graph-district-preview', attr: { 'aria-label': copy.preview } });
		this.preview.hidden = true;
		const previewHeader = this.preview.createDiv({ cls: 'spherical-graph-outline-header' });
		previewHeader.createDiv({ cls: 'spherical-graph-inspector-eyebrow', text: copy.preview });
		this.previewTitle = previewHeader.createEl('button', { cls: 'spherical-graph-district-preview-title', attr: { type: 'button', title: copy.open } });
		this.previewTitle.addEventListener('click', () => { if (this.wheel.active) actions.open(this.wheel.active); });
		this.body = this.preview.createDiv({ cls: 'spherical-graph-district-preview-body' });
		this.content = this.body.createDiv();
		this.wheel = new DistrictWheel(this.card, id, {
			open: node => actions.open(node), close: () => actions.close(),
			selection: (index, count) => {
				counter.textContent = count ? `${index + 1} / ${count}` : '0';
				this.clearPreview();
			},
			moving: () => this.clearPreview(),
			settled: () => this.armPreview(),
		});

		this.card.addEventListener('pointerenter', this.onPointerOver);
		this.card.addEventListener('pointerleave', this.onPointerLeave);
		// The card can appear under a stationary pointer. A fast exit may reach the
		// canvas before the browser ever dispatches pointerenter/leave on the card.
		this.win.addEventListener('pointermove', this.onPointerOver, { capture: true, passive: true });
		parent.ownerDocument.documentElement.addEventListener('pointerleave', this.forgetPointer);
		this.wheel.element.addEventListener('pointerdown', this.onPointerDown);
		this.wheel.element.addEventListener('click', event => {
			if (!this.suppressTouchClick) return;
			event.preventDefault();
			event.stopImmediatePropagation();
			this.suppressTouchClick = false;
		}, true);
		this.wheel.element.addEventListener('contextmenu', event => { if (this.touch) event.preventDefault(); });
		this.win.addEventListener('pointerup', this.onTouchEnd);
		this.win.addEventListener('pointercancel', this.onTouchEnd);
		this.win.addEventListener('blur', this.forgetPointer);
	}

	setNotes(notes: readonly RenderNode[]): void { this.wheel.setNotes(notes); }

	show(pointer: DistrictPointer): void {
		this.clearPreview();
		this.mouse = pointer.pointerType === 'touch' ? undefined : pointer;
		this.touch = undefined;
		this.armPreview();
	}

	dispose(): void {
		this.win.removeEventListener('pointermove', this.onPointerOver, true);
		this.root.ownerDocument.documentElement.removeEventListener('pointerleave', this.forgetPointer);
		this.win.removeEventListener('pointerup', this.onTouchEnd);
		this.win.removeEventListener('pointercancel', this.onTouchEnd);
		this.win.removeEventListener('blur', this.forgetPointer);
		this.wheel.stop();
		this.clearPreview();
		this.root.remove();
	}

	private cancelTimer(): void {
		this.win.clearTimeout(this.timer);
		this.timer = undefined;
	}

	private clearPreview(): void {
		this.cancelTimer();
		if (!this.previewRequest) return;
		this.previewRequest.abort();
		this.previewRequest = undefined;
		this.preview.hidden = true;
		this.content.replaceChildren();
	}

	private pointerIsOnCard(): boolean {
		const point = this.touch ?? this.mouse;
		return !!point && this.card.contains(this.card.ownerDocument.elementFromPoint(point.clientX, point.clientY));
	}

	private armPreview(): void {
		const node = this.wheel.active;
		if (!node || this.wheel.moving || this.timer !== undefined || (this.previewRequest && !this.touch) || !this.pointerIsOnCard()) return;
		this.timer = this.win.setTimeout(() => {
			this.timer = undefined;
			if (this.wheel.active !== node || this.wheel.moving || !this.pointerIsOnCard()) return;
			if (this.touch) this.suppressTouchClick = true;
			if (this.previewRequest) return;
			const request = this.previewRequest = new AbortController();
			this.previewTitle.textContent = node.basename;
			this.body.scrollTop = 0;
			this.actions.preview(node, this.content, request.signal, line => this.actions.open(node, line));
			this.preview.hidden = false;
		}, PREVIEW_DELAY);
	}

	private readonly onPointerOver = (event: PointerEvent): void => {
		if (event.pointerType === 'touch') {
			if (this.touch?.id === event.pointerId &&
				Math.hypot(event.clientX - this.touch.clientX, event.clientY - this.touch.clientY) > 6) this.forgetPointer();
			return;
		}
		if (!event.composedPath().includes(this.card)) {
			if (this.mouse) this.forgetPointer();
			return;
		}
		this.mouse = { clientX: event.clientX, clientY: event.clientY };
		this.armPreview();
	};

	private readonly onPointerLeave = (event: PointerEvent): void => {
		if (event.pointerType !== 'touch' || this.touch?.id === event.pointerId) this.forgetPointer();
	};

	private readonly forgetPointer = (): void => {
		this.touch = this.mouse = undefined;
		// Keep an already-open outline available during the trip from the picker to a heading.
		this.cancelTimer();
	};

	private readonly onPointerDown = (event: PointerEvent): void => {
		this.suppressTouchClick = false;
		if (event.pointerType !== 'touch') return;
		this.mouse = undefined;
		this.touch = { id: event.pointerId, clientX: event.clientX, clientY: event.clientY };
		this.cancelTimer();
		this.armPreview();
	};

	private readonly onTouchEnd = (event: PointerEvent): void => {
		if (this.touch?.id === event.pointerId) this.forgetPointer();
	};
}
