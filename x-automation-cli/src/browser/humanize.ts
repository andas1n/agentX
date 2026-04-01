import type { Page } from 'playwright';

export const HUMAN_SCROLL_SCRIPT = `
function randomBetween(min, max) { return Math.random() * (max - min) + min; }
function easeInOutQuad(t) {
  return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
}
function nearestScrollable(el) {
  for (let n = el; n && n !== document.body; n = n.parentElement) {
    const cs = getComputedStyle(n);
    if ((cs.overflowY === 'auto' || cs.overflowY === 'scroll') && n.scrollHeight > n.clientHeight)
      return n;
  }
  return document.scrollingElement || document.documentElement;
}
async function smoothScroll(distance) {
  const startTime = performance.now();
  const duration = 800;
  let lastScroll = 0;
  const scroller = nearestScrollable(document.documentElement);
  function step(now) {
    const elapsed = now - startTime;
    let t = Math.min(elapsed / duration, 1);
    t = easeInOutQuad(t);
    const currentScroll = distance * t;
    const diff = currentScroll - lastScroll;
    const jitter = Math.random() * 3 - 1.5;
    scroller.scrollBy({ top: diff + jitter, behavior: "auto" });
    lastScroll = currentScroll;
    if (elapsed < duration) requestAnimationFrame(step);
    if (Math.random() < 0.05 && elapsed < duration * 0.8)
      setTimeout(() => requestAnimationFrame(step), randomBetween(100, 400));
  }
  requestAnimationFrame(step);
}
window.__smoothScroll = smoothScroll;
`;

export const HUMAN_MOUSE_SCRIPT = `
const step = 80, stepDelay = 50;
function randomBetween(min, max) { return Math.random() * (max - min) + min; }
function fireMouseEvents(el, x, y) {
  ['mouseover', 'mouseenter', 'mousemove'].forEach(type => {
    el.dispatchEvent(new MouseEvent(type, {
      bubbles: true, cancelable: true,
      clientX: x, clientY: y, view: window
    }));
  });
}
function elementAt(x, y) { return document.elementFromPoint(x, y); }
const clamp = (val, max) => Math.max(0, Math.min(val, Math.max(max - 8, 0)));
window.__humanMouse = ({ x, y, diff = 0, jitter = 0 }) => {
  const xCoord = clamp(x <= 1 ? window.innerWidth * x : x, window.innerWidth);
  const yCoord = clamp(y <= 1 ? window.innerHeight * y : y, window.innerHeight);
  const el = elementAt(xCoord, yCoord);
  if (!el) return false;
  fireMouseEvents(el, xCoord, yCoord);
  el.dispatchEvent(new WheelEvent("wheel", {
    bubbles: true, cancelable: true, deltaY: diff + jitter
  }));
  return true;
};
`;

export const COOKIE_DISMISS_SCRIPT = `
const clickAccept = () => {
  const buttons = Array.from(document.querySelectorAll('[role="button"]'));
  for (const btn of buttons) {
    const text = btn.innerText?.toLowerCase();
    if (!text) continue;
    if (text.includes('allow all') || text.includes('ccept all') || text.includes('ch')) {
      btn.click();
    }
  }
};
window.addEventListener('load', clickAccept);
new MutationObserver(clickAccept).observe(document, { childList: true, subtree: true });
`;

export async function installHumanSimulation(page: Page): Promise<void> {
  await page.addInitScript(HUMAN_SCROLL_SCRIPT);
  await page.addInitScript(HUMAN_MOUSE_SCRIPT);
  await page.addInitScript(COOKIE_DISMISS_SCRIPT);
}

export async function humanScroll(page: Page, distance: number): Promise<void> {
  await page.evaluate((pixels) => {
    const runner = (window as unknown as { __smoothScroll?: (distance: number) => Promise<void> }).__smoothScroll;
    return runner ? runner(pixels) : undefined;
  }, distance);
}

export async function humanMouse(page: Page, x: number, y: number, diff = 0): Promise<void> {
  await page.evaluate(({ xpos, ypos, wheelDiff }) => {
    const runner = (window as unknown as { __humanMouse?: (args: { x: number; y: number; diff: number; jitter: number }) => boolean }).__humanMouse;
    return runner ? runner({ x: xpos, y: ypos, diff: wheelDiff, jitter: Math.random() * 3 - 1.5 }) : false;
  }, { xpos: x, ypos: y, wheelDiff: diff });
}
