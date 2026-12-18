import Lenis from "lenis";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { prefersReducedMotion } from "./scroll-reveal";

gsap.registerPlugin(ScrollTrigger);

const NESTED_SCROLL_SELECTORS = [
  "[data-lenis-prevent]",
  "#ai-assistant-drawer",
  ".ai-drawer-messages",
  "#workbench-modal",
  ".workbench-dialog",
  ".workbench-content-area",
  ".workbench-results-list",
  ".workbench-chat-messages",
  ".workbench-sidebar-area",
  ".finder-sidebar",
  ".finder-workspace",
  ".finder-project-list",
  ".finder-cat-menu",
  "#cert-lightbox-modal",
  "#finder-lightbox",
  ".finder-lightbox",
  ".modal",
  ".mobile-cinematic-menu",
  "textarea",
  "select",
].join(", ");

let lenisInstance: Lenis | null = null;
const containerLenisMap = new Map<HTMLElement, Lenis>();
let tickerCallback: ((time: number) => void) | null = null;
let overlayObserver: MutationObserver | null = null;
let reducedMotionQuery: MediaQueryList | null = null;
let reducedMotionListenerBound = false;

export interface ContainerSmoothScrollOptions {
  content?: HTMLElement | null;
  prevent?: (node: HTMLElement) => boolean;
}

function ensureGsapTickerBound(): void {
  if (tickerCallback) return;
  tickerCallback = (time: number) => {
    const ms = time * 1000;
    lenisInstance?.raf(ms);
    containerLenisMap.forEach((instance) => {
      instance.raf(ms);
    });
  };
  gsap.ticker.add(tickerCallback);
  gsap.ticker.lagSmoothing(0);
}

export function hasActiveScrollLockOverlay(): boolean {
  if (typeof document === "undefined") return false;
  if (document.body.style.overflow === "hidden") return true;
  if (document.body.classList.contains("finder-lightbox-open")) return true;
  return Boolean(
    document.querySelector(
      ".modal.open, #workbench-modal.active, .finder-lightbox.active, .mobile-cinematic-menu.open"
    )
  );
}

export function syncSmoothScrollOverlayState(): void {
  if (!lenisInstance) return;
  if (hasActiveScrollLockOverlay()) {
    lenisInstance.stop();
  } else {
    lenisInstance.start();
  }
}

export function getLenisInstance(): Lenis | null {
  return lenisInstance;
}

export function scrollPageToTop(): void {
  if (typeof window === "undefined") return;
  if (prefersReducedMotion()) {
    window.scrollTo({ top: 0, behavior: "auto" });
    return;
  }
  if (lenisInstance && !hasActiveScrollLockOverlay()) {
    lenisInstance.scrollTo(0);
    return;
  }
  window.scrollTo({ top: 0, behavior: "smooth" });
}

export function destroyContainerSmoothScroll(wrapper: HTMLElement | null | undefined): void {
  if (!wrapper) return;
  const instance = containerLenisMap.get(wrapper);
  if (instance) {
    instance.destroy();
    containerLenisMap.delete(wrapper);
  }
}

export function getContainerLenis(wrapper: HTMLElement | null | undefined): Lenis | null {
  if (!wrapper) return null;
  return containerLenisMap.get(wrapper) || null;
}

export function resizeContainerSmoothScroll(wrapper: HTMLElement | null | undefined): void {
  if (!wrapper) return;
  containerLenisMap.get(wrapper)?.resize();
}

export function scrollContainerToTop(wrapper: HTMLElement | null | undefined, immediate = true): void {
  if (!wrapper) return;
  const instance = containerLenisMap.get(wrapper);
  if (instance && !prefersReducedMotion()) {
    instance.scrollTo(0, { immediate });
    return;
  }
  wrapper.scrollTo({ top: 0, behavior: immediate || prefersReducedMotion() ? "auto" : "smooth" });
}

export function initContainerSmoothScroll(
  wrapper: HTMLElement | null | undefined,
  options: ContainerSmoothScrollOptions = {}
): Lenis | null {
  if (typeof window === "undefined" || !wrapper) return null;

  if (prefersReducedMotion()) {
    destroyContainerSmoothScroll(wrapper);
    return null;
  }

  const existing = containerLenisMap.get(wrapper);
  if (existing) {
    existing.resize();
    return existing;
  }

  ensureGsapTickerBound();

  const instance = new Lenis({
    wrapper,
    content: options.content || wrapper,
    autoRaf: false,
    smoothWheel: true,
    duration: 1.1,
    easing: (t) => 1 - Math.pow(1 - t, 3),
    wheelMultiplier: 1.0,
    syncTouch: false,
    respectReducedMotion: true,
    prevent: options.prevent,
  });

  instance.on("scroll", ScrollTrigger.update);
  containerLenisMap.set(wrapper, instance);
  return instance;
}

export function destroySmoothScroll(): void {
  if (overlayObserver) {
    overlayObserver.disconnect();
    overlayObserver = null;
  }

  containerLenisMap.forEach((instance) => {
    instance.destroy();
  });
  containerLenisMap.clear();

  if (tickerCallback) {
    gsap.ticker.remove(tickerCallback);
    tickerCallback = null;
  }

  if (lenisInstance) {
    lenisInstance.destroy();
    lenisInstance = null;
  }
}

export function initSmoothScroll(): Lenis | null {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return null;
  }

  if (!reducedMotionListenerBound && window.matchMedia) {
    reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    reducedMotionQuery.addEventListener("change", (event) => {
      if (event.matches) {
        destroySmoothScroll();
      } else {
        initSmoothScroll();
      }
    });
    reducedMotionListenerBound = true;
  }

  if (prefersReducedMotion()) {
    destroySmoothScroll();
    return null;
  }

  if (lenisInstance) {
    syncSmoothScrollOverlayState();
    return lenisInstance;
  }

  lenisInstance = new Lenis({
    autoRaf: false,
    smoothWheel: true,
    duration: 1.1,
    easing: (t) => 1 - Math.pow(1 - t, 3),
    wheelMultiplier: 1.0,
    syncTouch: false,
    anchors: true,
    respectReducedMotion: true,
    prevent: (node: HTMLElement) => Boolean(node?.closest?.(NESTED_SCROLL_SELECTORS)),
  });

  lenisInstance.on("scroll", ScrollTrigger.update);

  ensureGsapTickerBound();

  overlayObserver = new MutationObserver(() => {
    syncSmoothScrollOverlayState();
  });
  overlayObserver.observe(document.body, {
    attributes: true,
    attributeFilter: ["style", "class"],
  });

  syncSmoothScrollOverlayState();
  return lenisInstance;
}
