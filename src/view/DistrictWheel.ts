import type { RenderNode } from '../render/renderTypes';
import { directoryRegionKey } from '../geography/directorySemantics';
import { isRenderNodeVisible, renderNodeKind, type RenderFilterState } from '../render/renderFilters';
import { DISTRICT_ROW_HEIGHT as ROW, DistrictWheelSteps } from './districtWheelInput';
import { DISTRICT_COPY as copy } from './viewCopy';

const collation = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

export function districtNotes(key: string, nodes: readonly RenderNode[], filters: RenderFilterState): RenderNode[] {
	return nodes.filter(node => renderNodeKind(node) === 'note' && isRenderNodeVisible(node, filters)
		&& directoryRegionKey(node.path) === key)
		.sort((a, b) => collation.compare(a.basename, b.basename) || collation.compare(a.path, b.path)
			|| (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
}

interface WheelActions {
	open(node: RenderNode): void;
	close(): void;
	selection(index: number, count: number): void;
	moving(): void;
	settled(): void;
}

export class DistrictWheel {
	readonly element: HTMLElement;
	private readonly win: Window;
	private readonly track: HTMLElement;
	private readonly rows = new Map<number, HTMLElement>();
	private readonly steps = new DistrictWheelSteps();
	private notes: readonly RenderNode[] = [];
	private index = 0;
	private target?: number;
	private frame?: number;
	private snapTimer?: number;

	constructor(private readonly card: HTMLElement, private readonly id: string, private readonly actions: WheelActions) {
		this.win = card.ownerDocument.defaultView!;
		const frame = card.createDiv({ cls: 'spherical-graph-district-frame' });
		this.element = frame.createDiv({ cls: 'spherical-graph-district-wheel', attr: {
			role: 'listbox', tabindex: '0', 'aria-labelledby': id + '-title',
		} });
		this.track = this.element.createDiv({ cls: 'spherical-graph-district-track' });
		card.addEventListener('wheel', this.onWheel, { passive: false });
		this.element.addEventListener('scroll', this.onScroll, { passive: true });
		this.element.addEventListener('click', this.onClick);
		this.element.addEventListener('keydown', this.onKey);
		this.element.addEventListener('pointerdown', event => { if (event.pointerType === 'touch') this.stop(); });
	}

	get active(): RenderNode | undefined { return this.notes[this.index]; }
	get moving(): boolean { return this.frame !== undefined || this.snapTimer !== undefined; }

	setNotes(notes: readonly RenderNode[]): void {
		if (notes.length && notes.length === this.notes.length && notes.every((n, i) =>
			n.id === this.notes[i]?.id && n.path === this.notes[i]?.path && n.basename === this.notes[i]?.basename)) return;
		const previous = this.active?.id;
		this.stop();
		this.notes = notes;
		const restored = notes.findIndex(n => n.id === previous);
		this.index = restored < 0 ? Math.max(0, Math.min(notes.length - 1, this.index)) : restored;
		this.rows.clear();
		this.track.replaceChildren();
		this.track.style.setProperty('--sg-wheel-travel', `${Math.max(0, notes.length - 1) * ROW}px`);
		this.element.scrollTop = this.index * ROW;
		this.renderRows();
		this.actions.selection(this.index, this.notes.length);
		this.actions.settled();
	}

	stop(): void {
		if (this.frame !== undefined) this.win.cancelAnimationFrame(this.frame);
		this.frame = this.target = undefined;
		this.win.clearTimeout(this.snapTimer);
		this.snapTimer = undefined;
	}

	private renderRows(): void {
		if (!this.notes.length) {
			this.element.removeAttribute('aria-activedescendant');
			this.track.createDiv({ cls: 'spherical-graph-district-empty', text: copy.empty });
			return;
		}
		const first = Math.max(0, this.index - 5), last = Math.min(this.notes.length - 1, this.index + 5);
		for (const [i, row] of this.rows) {
			if (i < first || i > last) { row.remove(); this.rows.delete(i); }
		}
		// Insert before the next row so backward scrolling keeps accessible DOM order.
		for (let i = last; i >= first; i--) {
			let row = this.rows.get(i);
			if (!row) {
				const node = this.notes[i]!;
				row = this.track.createDiv({ cls: 'spherical-graph-district-option', attr: {
					role: 'option', 'aria-posinset': String(i + 1), 'aria-setsize': String(this.notes.length),
				} });
				row.id = `${this.id}-${i}`;
				row.dataset.index = String(i);
				row.style.setProperty('--sg-row-offset', `${i * ROW}px`);
				const names = row.createDiv();
				names.createDiv({ text: node.basename });
				if ([this.notes[i - 1], this.notes[i + 1]].some(other => other && collation.compare(node.basename, other.basename) === 0)) {
					names.createEl('small', { text: node.path.slice(0, node.path.lastIndexOf('/')) });
				}
				this.rows.get(i + 1)?.before(row);
				this.rows.set(i, row);
			}
			row.setAttribute('aria-selected', String(i === this.index));
		}
		this.element.setAttribute('aria-activedescendant', `${this.id}-${this.index}`);
	}

	private syncCenter(): void {
		const next = Math.max(0, Math.min(Math.round(this.element.scrollTop / ROW), this.notes.length - 1));
		if (next === this.index) return;
		this.index = next;
		this.renderRows();
		this.actions.selection(next, this.notes.length);
	}

	private center(index: number, animate = true): void {
		if (!this.notes.length) return;
		const next = Math.max(0, Math.min(index, this.notes.length - 1));
		if (this.target === next && animate) return;
		this.stop();
		const start = this.element.scrollTop, distance = next * ROW - start;
		if (!animate || Math.abs(distance) < 1 || Math.abs(distance) > 6 * ROW || this.win.matchMedia('(prefers-reduced-motion: reduce)').matches) {
			this.element.scrollTop = next * ROW;
			this.syncCenter();
			this.actions.settled();
			return;
		}
		this.actions.moving();
		this.target = next;
		const began = this.win.performance.now();
		const tick = (now: number): void => {
			const t = Math.min(1, Math.max(0, (now - began) / 150));
			this.element.scrollTop = start + distance * (1 - (1 - t) ** 3);
			this.syncCenter();
			if (t < 1) this.frame = this.win.requestAnimationFrame(tick);
			else {
				this.frame = this.target = undefined;
				this.actions.settled();
			}
		};
		this.frame = this.win.requestAnimationFrame(tick);
	}

	private readonly onWheel = (event: WheelEvent): void => {
		const { deltaMode, deltaY, deltaX } = event;
		if (event.ctrlKey || !deltaY || Math.abs(deltaX) > Math.abs(deltaY)) return;
		event.preventDefault();
		// A wheel gesture can continue targeting its initial element after the pointer leaves it.
		if (!this.card.contains(this.card.ownerDocument.elementFromPoint(event.clientX, event.clientY))) return;
		event.stopPropagation();
		const step = this.steps.step(deltaY, deltaMode, event.timeStamp);
		if (step) this.center((this.target ?? this.index) + step);
	};

	private readonly onScroll = (): void => {
		if (this.frame !== undefined) return;
		this.syncCenter();
		this.win.clearTimeout(this.snapTimer);
		this.snapTimer = undefined;
		if (Math.abs(this.element.scrollTop - this.index * ROW) < 1) {
			this.actions.settled();
			return;
		}
		// Touch scrolls natively, including inertia. Ease the final fraction of a row into place.
		this.actions.moving();
		this.snapTimer = this.win.setTimeout(() => {
			this.snapTimer = undefined;
			this.center(this.index);
		}, 110);
	};

	private readonly onClick = (event: MouseEvent): void => {
		const row = (event.target as Element | null)?.closest<HTMLElement>('[data-index]');
		if (!row) return;
		const clicked = Number(row.dataset.index);
		const rect = this.element.getBoundingClientRect();
		const atCenter = Math.abs(event.clientY - (rect.top + rect.height / 2)) <= ROW / 2;
		if (this.target !== undefined && atCenter) this.center(this.target, false);
		else if (clicked !== this.index) { this.center(clicked); return; }
		if (this.active) this.actions.open(this.active);
	};

	private readonly onKey = (event: KeyboardEvent): void => {
		const at = this.target ?? this.index;
		const page = Math.max(1, Math.round(this.element.clientHeight / ROW));
		switch (event.key) {
			case 'ArrowDown': this.center(at + 1); break;
			case 'ArrowUp': this.center(at - 1); break;
			case 'PageDown': this.center(at + page); break;
			case 'PageUp': this.center(at - page); break;
			case 'Home': this.center(0); break;
			case 'End': this.center(this.notes.length - 1); break;
			case 'Enter': case ' ':
				if (!event.repeat && this.notes[at]) this.actions.open(this.notes[at]);
				break;
			case 'Escape': this.actions.close(); break;
			default: return;
		}
		event.preventDefault();
		event.stopPropagation();
	};
}
