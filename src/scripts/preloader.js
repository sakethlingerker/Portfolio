/**
 * Preloader / Intro Splash Logic
 * Plays at most once per browser session, skips for prefers-reduced-motion,
 * and allows instant dismissal via click/tap or Escape.
 */

const SPLASH_SEEN_KEY = "splashSeen";

function hasSeenSplash() {
  try {
    return window.sessionStorage.getItem(SPLASH_SEEN_KEY) === "1";
  } catch {
    return false;
  }
}

function markSplashSeen() {
  try {
    window.sessionStorage.setItem(SPLASH_SEEN_KEY, "1");
  } catch {
    // Ignore storage errors in private/restricted browsing contexts
  }
}

(function initPreloader() {
  const preloader = document.getElementById("preloader") || document.querySelector(".boot");
  const prefersReduced =
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const signalHeroReady = () => {
    document.body.classList.remove("preloader-active");
    document.body.classList.add("hero-ready");
    window.dispatchEvent(new CustomEvent("hero:ready"));
  };

  if (!preloader || prefersReduced || hasSeenSplash()) {
    markSplashSeen();
    document.documentElement.classList.add("splash-skip");
    if (preloader) {
      preloader.classList.add("slide-out", "boot-hidden");
      preloader.style.display = "none";
      if (typeof preloader.remove === "function") {
        preloader.remove();
      }
    }
    signalHeroReady();
    return;
  }

  let dismissed = false;
  let loadTimerId = null;
  let fallbackTimerId = null;

  // Record session view immediately so repeat homepage visits in this session skip the splash
  markSplashSeen();
  document.body.classList.add("preloader-active");

  const cleanupListeners = () => {
    preloader.removeEventListener("click", handleInstantDismiss);
    window.removeEventListener("keydown", handleKeyDown);
  };

  const finalizeRemoval = () => {
    if (typeof preloader.remove === "function") {
      preloader.remove();
    } else {
      preloader.style.display = "none";
    }
  };

  const removePreloader = (immediate = false) => {
    if (dismissed) return;
    dismissed = true;

    if (loadTimerId) clearTimeout(loadTimerId);
    if (fallbackTimerId) clearTimeout(fallbackTimerId);
    cleanupListeners();
    markSplashSeen();

    if (immediate) {
      preloader.style.transition = "none";
      preloader.classList.add("slide-out", "boot-hidden");
      preloader.style.display = "none";
      signalHeroReady();
      finalizeRemoval();
      return;
    }

    preloader.classList.add("slide-out", "boot-hidden");
    signalHeroReady();
    setTimeout(finalizeRemoval, 700);
  };

  const handleInstantDismiss = () => {
    removePreloader(true);
  };

  const handleKeyDown = (e) => {
    if (e.key === "Escape") {
      removePreloader(true);
    }
  };

  preloader.addEventListener("click", handleInstantDismiss);
  window.addEventListener("keydown", handleKeyDown);

  const onReady = () => {
    loadTimerId = setTimeout(() => removePreloader(false), 350);
  };

  if (document.readyState === "complete") {
    onReady();
  } else {
    window.addEventListener("load", onReady, { once: true });
  }

  // Fallback: if load event stalls, dismiss cleanly anyway
  fallbackTimerId = setTimeout(() => {
    if (!dismissed) {
      removePreloader(false);
    }
  }, 5000);
})();
