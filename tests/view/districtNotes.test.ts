import { expect, it } from 'vitest';
import { districtNotes } from '../../src/view/DistrictWheel';
import { DEFAULT_RENDER_FILTERS } from '../../src/render/renderFilters';
import type { RenderNode } from '../../src/render/renderTypes';

it('lists real, visible district notes across nested folders, sorting naturally and disambiguating duplicate titles', () => {
	const note = (path: string, degree = 1, kind: RenderNode['kind'] = 'note'): RenderNode => ({
		path, kind, degree, weightedDegree: degree, index: 0, id: path, basename: path.split('/').pop()!.split('.')[0]!,
	});
	const nodes = [
		note('North/Common/Note 10.md'), note('North/Common/B/Note 2.md'), note('North/Common/A/Note 2.md'),
		note('South/Common/Note 1.md'), note('North/Note 1.md'), note('North/Common/Image.png', 1, 'attachment'),
		note('North/Common/Missing.md', 1, 'unresolved'), note('North/Common/Orphan.md', 0), note('Island.md'),
	];
	const filters = { ...DEFAULT_RENDER_FILTERS, showOrphans: false, showAttachments: true, existingFilesOnly: false };
	expect(districtNotes('North/Common', nodes, filters).map(n => n.path)).toEqual([
		'North/Common/A/Note 2.md', 'North/Common/B/Note 2.md', 'North/Common/Note 10.md',
	]);
	expect(districtNotes('North', nodes, filters)).toEqual([nodes[4]]);
	expect(districtNotes('North/Common', nodes, DEFAULT_RENDER_FILTERS)).toContain(nodes[7]);
	expect(districtNotes('Island', nodes, filters)).toEqual([]);
});
