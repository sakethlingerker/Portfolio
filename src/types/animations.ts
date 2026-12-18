import type { gsap } from "gsap";

/**
 * Types for Apple-inspired Scroll Animation System
 */

export type RevealVariant =
  | "fade"
  | "slide"
  | "scale"
  | "heading"
  | "words"
  | "lines"
  | "fade-up"
  | "scale-in"
  | "hero"
  | "stagger"
  | "card"
  | "text"
  | "step";

export interface RevealOptions {
  duration?: number;
  yOffset?: number;
  wordStagger?: number;
  elementStagger?: number;
  ease?: string;
  triggerHook?: string;
  once?: boolean;
}

export interface AnimationController {
  init(): void;
  destroy(): void;
  refresh(): void;
  playHero(): gsap.core.Timeline | null;
  isReducedMotion(): boolean;
  isInitialized(): boolean;
}

