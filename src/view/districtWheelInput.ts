export const DISTRICT_ROW_HEIGHT = 44;

/** Line/page wheels and conventional pixel-mode detents each advance one row.
 * A high-resolution trackpad continues in proportion to the distance travelled. */
export class DistrictWheelSteps {
	private previousTime = -Infinity;
	private direction = 0;
	private remainder = 0;

	step(delta: number, mode: number, time: number): number {
		if (!Number.isFinite(delta) || delta === 0) return 0;
		const direction = Math.sign(delta);
		const newGesture = time - this.previousTime > 100 || direction !== this.direction;
		this.previousTime = time;
		this.direction = direction;
		if (mode !== 0 || Math.abs(delta) >= DISTRICT_ROW_HEIGHT || newGesture) {
			this.remainder = 0;
			return direction;
		}
		this.remainder += Math.abs(delta);
		if (this.remainder < DISTRICT_ROW_HEIGHT) return 0;
		this.remainder -= DISTRICT_ROW_HEIGHT;
		return direction;
	}
}
