import { Popover } from 'primeng/popover';

const ARROW_EDGE_PADDING = 2;
const DEFAULT_ARROW_GUTTER = 8;
const FALLBACK_ROOT_FONT_SIZE = 16;

export function alignPopoverToFixedTrigger(popover: Popover | null | undefined): void {
  const container = popover?.container;
  const view = container?.ownerDocument.defaultView;
  const scrollY = view?.scrollY ?? 0;

  if (!container || scrollY <= 0) return;

  const top = Number.parseFloat(container.style.top);
  if (!Number.isFinite(top)) return;

  container.style.top = `${top - scrollY}px`;
}

export interface PopoverArrowMetrics {
  containerLeft: number;
  containerWidth: number;
  targetLeft: number;
  targetWidth: number;
  arrowOffset: number;
  arrowGutter: number;
}

export function computePopoverArrowLeft(metrics: PopoverArrowMetrics): number {
  const { containerLeft, containerWidth, targetLeft, targetWidth, arrowOffset } = metrics;
  const gutter = Number.isFinite(metrics.arrowGutter) ? metrics.arrowGutter : DEFAULT_ARROW_GUTTER;
  const minimumTip = gutter + ARROW_EDGE_PADDING;
  const maximumTip = containerWidth - gutter - ARROW_EDGE_PADDING;
  const desiredTip = targetLeft + targetWidth / 2 - containerLeft;

  if (maximumTip <= minimumTip) {
    return containerWidth / 2 - arrowOffset;
  }

  const tip = Math.min(Math.max(desiredTip, minimumTip), maximumTip);
  return tip - arrowOffset;
}

export function alignPopoverArrowToTrigger(popover: Popover | null | undefined): void {
  const container = popover?.container;
  const view = container?.ownerDocument.defaultView;
  if (!container || !view) return;

  const maxFrames = 120;
  const stableFramesRequired = 3;
  let previousKey = '';
  let stableFrames = 0;
  let frames = 0;

  const tick = (): void => {
    if (!container.isConnected) return;

    applyArrowAlignment(popover);

    const rect = container.getBoundingClientRect();
    const key = `${Math.round(rect.left * 100)}:${Math.round(rect.width * 100)}`;

    if (key === previousKey) {
      stableFrames += 1;
    } else {
      previousKey = key;
      stableFrames = 0;
    }

    frames += 1;
    if (stableFrames < stableFramesRequired && frames < maxFrames) {
      view.requestAnimationFrame(tick);
    }
  };

  view.requestAnimationFrame(tick);
}

function applyArrowAlignment(popover: Popover | null | undefined): void {
  const container = popover?.container;
  if (!container) return;

  const target = popover?.target as Element | null | undefined;
  if (!target) return;

  const view = container.ownerDocument.defaultView;
  if (!view) return;

  const containerRect = container.getBoundingClientRect();
  if (containerRect.width <= 0) return;

  const targetRect = target.getBoundingClientRect();
  const styles = view.getComputedStyle(container);
  const rootFontSize =
    parseCssLength(view.getComputedStyle(container.ownerDocument.documentElement).fontSize) ??
    FALLBACK_ROOT_FONT_SIZE;

  const arrowOffset =
    parseCssLength(styles.getPropertyValue('--p-popover-arrow-offset'), rootFontSize) ?? 0;
  const arrowGutter =
    parseCssLength(styles.getPropertyValue('--p-popover-gutter'), rootFontSize) ??
    DEFAULT_ARROW_GUTTER;

  const arrowLeft = computePopoverArrowLeft({
    containerLeft: containerRect.left,
    containerWidth: containerRect.width,
    targetLeft: targetRect.left,
    targetWidth: targetRect.width,
    arrowOffset,
    arrowGutter,
  });

  container.style.setProperty('--p-popover-arrow-left', `${arrowLeft}px`);
}

function parseCssLength(value: string, rootFontSize = FALLBACK_ROOT_FONT_SIZE): number | null {
  const match = /^(-?\d*\.?\d+)(px|rem|em)?$/.exec(value.trim());
  if (!match) return null;

  const amount = Number.parseFloat(match[1]);
  if (!Number.isFinite(amount)) return null;

  if (match[2] === 'rem') return amount * rootFontSize;
  if (match[2] === 'em') return amount * rootFontSize;

  return amount;
}
