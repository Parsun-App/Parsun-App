import { Popover } from 'primeng/popover';
import { afterEach, describe, expect, it } from 'vitest';
import { alignPopoverToFixedTrigger, computePopoverArrowLeft } from './popover-position.helper';

const setScrollY = (value: number): void => {
  Object.defineProperty(window, 'scrollY', { value, writable: true, configurable: true });
};

const createPopover = (top: string): Popover => {
  const container = document.createElement('div');
  container.style.top = top;
  return { container } as unknown as Popover;
};

describe('alignPopoverToFixedTrigger', () => {
  afterEach(() => setScrollY(0));

  it('subtracts the scroll offset from the popover top', () => {
    setScrollY(306.5);
    const popover = createPopover('366.5px');

    alignPopoverToFixedTrigger(popover);

    expect(popover.container?.style.top).toBe('60px');
  });

  it('keeps the top when the page is not scrolled', () => {
    setScrollY(0);
    const popover = createPopover('70px');

    alignPopoverToFixedTrigger(popover);

    expect(popover.container?.style.top).toBe('70px');
  });

  it('ignores a missing container', () => {
    expect(() => alignPopoverToFixedTrigger(null)).not.toThrow();
  });

  it('ignores a non numeric top', () => {
    setScrollY(120);
    const popover = createPopover('');

    alignPopoverToFixedTrigger(popover);

    expect(popover.container?.style.top).toBe('');
  });
});

describe('computePopoverArrowLeft', () => {
  it('centers the arrow tip on the target', () => {
    const arrowLeft = computePopoverArrowLeft({
      containerLeft: 768,
      containerWidth: 380,
      targetLeft: 1108,
      targetWidth: 40,
      arrowOffset: 20,
      arrowGutter: 10,
    });

    expect(arrowLeft).toBe(340);
  });

  it('clamps the arrow when the target is near the right edge', () => {
    const arrowLeft = computePopoverArrowLeft({
      containerLeft: 768,
      containerWidth: 380,
      targetLeft: 1140,
      targetWidth: 40,
      arrowOffset: 20,
      arrowGutter: 10,
    });

    expect(arrowLeft).toBe(348);
  });

  it('clamps the arrow when the target is near the left edge', () => {
    const arrowLeft = computePopoverArrowLeft({
      containerLeft: 768,
      containerWidth: 380,
      targetLeft: 770,
      targetWidth: 40,
      arrowOffset: 20,
      arrowGutter: 10,
    });

    expect(arrowLeft).toBe(2);
  });

  it('falls back to the default gutter when the metric is invalid', () => {
    const arrowLeft = computePopoverArrowLeft({
      containerLeft: 0,
      containerWidth: 380,
      targetLeft: 10,
      targetWidth: 20,
      arrowOffset: 8,
      arrowGutter: Number.NaN,
    });

    expect(arrowLeft).toBe(12);
  });

  it('centers the arrow when the container is narrower than the gutter', () => {
    const arrowLeft = computePopoverArrowLeft({
      containerLeft: 0,
      containerWidth: 12,
      targetLeft: 0,
      targetWidth: 40,
      arrowOffset: 4,
      arrowGutter: 10,
    });

    expect(arrowLeft).toBe(2);
  });
});
