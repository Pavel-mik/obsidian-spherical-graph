import { type App, type HeadingCache, TFile } from 'obsidian';
import type { RenderNode } from '../render/renderTypes';
import { DISTRICT_COPY as copy } from './viewCopy';

/** Obsidian's index supplies both the heading hierarchy and exact source lines,
 * including repeated names, Setext headings and headings below the first screen. */
export function renderDistrictOutline(app: App, node: RenderNode, target: HTMLElement, signal: AbortSignal, jump: (line: number) => void): void {
	const file = app.vault.getAbstractFileByPath(node.path);
	if (!(file instanceof TFile)) {
		target.textContent = copy.unavailable;
		return;
	}
	const render = (): void => {
		target.replaceChildren();
		const cache = app.metadataCache.getFileCache(file);
		if (!cache?.headings?.length) {
			target.createDiv({ cls: 'spherical-graph-outline-empty', text: cache ? copy.noHeadings : copy.indexing });
			return;
		}
		appendHeadings(target, cache.headings, jump);
	};
	render();
	const changed = app.metadataCache.on('changed', updated => {
		if (updated === file) render();
	});
	signal.addEventListener('abort', () => app.metadataCache.offref(changed), { once: true });
}

function appendHeadings(target: HTMLElement, headings: readonly HeadingCache[], jump: (line: number) => void): void {
	const root = target.createEl('ul');
	const parents: { level: number; item: HTMLLIElement; children?: HTMLUListElement }[] = [];
	for (const { heading, level, position } of headings) {
		while (parents.length && parents[parents.length - 1]!.level >= level) parents.pop();
		const parent = parents[parents.length - 1];
		const list = parent ? (parent.children ??= parent.item.createEl('ul')) : root;
		const item = list.createEl('li');
		const button = item.createEl('button', { text: heading, attr: { type: 'button' } });
		button.addEventListener('click', () => jump(position.start.line));
		parents.push({ level, item });
	}
}
