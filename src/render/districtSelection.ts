import type { RenderGeography } from './renderTypes';
import { createIntrinsicSphericalGrid, type IntrinsicSphericalGrid } from '../geography/sphericalGrid';
import { dotVec3, type Vec3 } from '../geometry/vector3';

type Territory = NonNullable<RenderGeography['territory']>;
const grids = new WeakMap<Territory, IntrinsicSphericalGrid>();

export function districtGridFor(territory: Territory): IntrinsicSphericalGrid {
	let grid = grids.get(territory);
	if (!grid) {
		grid = createIntrinsicSphericalGrid(territory.subdivision);
		grids.set(territory, grid);
	}
	return grid;
}

/** Follow the convex grid to the Voronoi cell bounded by the drawn country borders. */
export function districtOwnerLookup(territory: RenderGeography['territory']): (direction: Vec3) => number {
	const countries = territory?.countries;
	if (!territory || !countries) return () => -1;
	let grid: IntrinsicSphericalGrid | undefined;
	let cell = 0;
	return direction => {
		grid ??= districtGridFor(territory);
		for (;;) {
			let best = cell;
			let score = dotVec3(direction, grid.vertices[cell]!);
			for (const neighbor of grid.neighbors[cell]!) {
				const next = dotVec3(direction, grid.vertices[neighbor]!);
				if (next > score + 1e-12) {
					best = neighbor;
					score = next;
				}
			}
			if (best === cell) return countries.ownerByCell[cell] ?? -1;
			cell = best;
		}
	};
}

// Interpolate a binary membership mask, never the numerical country IDs.
export const DISTRICT_VERTEX_GLSL = `
	attribute float districtId;
	uniform float selectedDistrict;
	varying float districtMask;
`;
export const DISTRICT_MASK_GLSL = 'districtMask = float(selectedDistrict >= 0.0 && districtId == selectedDistrict);';
export const DISTRICT_TINT_GLSL = `
	varying float districtMask;
	vec3 districtTint(vec3 base) {
		float selected = smoothstep(0.35, 0.65, districtMask);
		return mix(base, mix(base, vec3(0.18, 0.86, 0.79), 0.66), selected);
	}
`;
