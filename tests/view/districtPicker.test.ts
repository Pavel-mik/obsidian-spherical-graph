import { describe, expect, it, vi } from 'vitest';
import { DistrictWheel } from '../../src/view/DistrictWheel';
import { DistrictWheelSteps } from '../../src/view/districtWheelInput';

describe('district picker wheel target', () => {
	it('accepts a notch over the card and ignores events latched to it after the pointer has moved to the globe', () => {
		const inside = {}, outside = {};
		const hit = vi.fn().mockReturnValue(inside);
		const cardListener = vi.fn<(type: string, handler: EventListener) => void>();
		const viewport = { addEventListener: vi.fn(), createDiv: () => ({}) };
		const card = {
			ownerDocument: { elementFromPoint: hit, defaultView: {} },
			createDiv: () => ({ createDiv: () => viewport }),
			contains: (node: unknown) => node === inside,
			addEventListener: cardListener,
		};
		const wheel = new DistrictWheel(card as unknown as HTMLElement, 'picker', {
			selection: vi.fn(), moving: vi.fn(), settled: vi.fn(), open: vi.fn(), close: vi.fn(),
		});
		const center = vi.fn();
		Object.assign(wheel, { center });
		const handle = cardListener.mock.calls.find(([type]) => type === 'wheel')![1];
		const event = { clientX: 24, clientY: 36, deltaY: 120, deltaX: 0, deltaMode: 0, preventDefault: vi.fn(), stopPropagation: vi.fn() };
		handle(event as unknown as WheelEvent);
		expect(hit).toHaveBeenCalledWith(24, 36);
		expect(center).toHaveBeenCalledWith(1);
		hit.mockReturnValue(outside);
		handle({ ...event, clientX: 480 } as unknown as WheelEvent);
		expect(center).toHaveBeenCalledTimes(1);
		expect(event.preventDefault).toHaveBeenCalledTimes(2);
	});
});

describe('district wheel input', () => {
	it('advances one row per notch, including fast successive ticks and immediate reversals', () => {
		const wheel = new DistrictWheelSteps();
		expect([100, 120, 400, -100, -120].map((dy, i) => wheel.step(dy, 0, i * 12))).toEqual([1, 1, 1, -1, -1]);
		expect(wheel.step(-3, 1, 61)).toBe(-1);
		expect(wheel.step(1, 2, 70)).toBe(1);
	});
	it('accumulates fine trackpad movement and starts a fresh gesture after a pause', () => {
		const wheel = new DistrictWheelSteps();
		expect([2, 3, 10, 15, 16, 1, -1].map((dy, i) => wheel.step(dy, 0, 8 * i))).toEqual([1, 0, 0, 0, 1, 0, -1]);
		expect(wheel.step(-4, 0, 500)).toBe(-1);
		expect(wheel.step(0, 0, 810)).toBe(0);
	});
});
