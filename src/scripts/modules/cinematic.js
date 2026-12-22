import { gsap } from 'gsap';
import fallbackPortraitUrl from '../../assets/Saketh-portrait.webp';
import {
  PORTRAIT_PARTICLES,
  observePortraitVisibility,
  prefersReducedPortraitMotion,
} from './portrait-particles.js';
import { bindToolkitAccordion } from './skills.js';

/**
 * Cinematic Editorial Portfolio Controller
 * Coordinates boot screen, reading progress, toolkit accordion, mobile navigation,
 * and smooth scene transitions.
 */

export function initCinematicUI() {
  // 1. Boot Screen Dismissal
  const bootScreen = document.querySelector('.boot');
  if (bootScreen) {
    const hideBoot = () => {
      if (bootScreen.classList.contains('boot-hidden')) return;
      bootScreen.classList.add('boot-hidden');
      document.body.classList.remove('preloader-active');
      document.body.classList.add('hero-ready');
      window.dispatchEvent(new CustomEvent('hero:ready'));
      setTimeout(() => {
        bootScreen.style.display = 'none';
      }, 800);
    };
    if (document.readyState === 'complete') {
      setTimeout(hideBoot, 400);
    } else {
      window.addEventListener('load', () => setTimeout(hideBoot, 400));
    }
  }

  // 2. Reading Progress Bar (Smooth RAF throttle)
  const progressBar = document.querySelector('.reading-progress');
  if (progressBar) {
    let progressTicking = false;
    const updateReadingProgress = () => {
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight > 0) {
        const progress = Math.min(1, Math.max(0, window.scrollY / docHeight));
        progressBar.style.transform = `scaleX(${progress})`;
      }
      progressTicking = false;
    };

    window.addEventListener('scroll', () => {
      if (!progressTicking) {
        requestAnimationFrame(updateReadingProgress);
        progressTicking = true;
      }
    }, { passive: true });
    updateReadingProgress();
  }

  // 3. Mobile Navigation Drawer
  const menuToggle = document.querySelector('.menu-toggle');
  const mobileMenu = document.querySelector('.mobile-cinematic-menu');
  const mobileLinks = document.querySelectorAll('.mobile-cinematic-menu a');

  if (menuToggle && mobileMenu) {
    menuToggle.addEventListener('click', () => {
      const isOpen = mobileMenu.classList.toggle('open');
      menuToggle.setAttribute('aria-expanded', isOpen);
      menuToggle.innerHTML = isOpen
        ? `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>`
        : `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="4" x2="20" y1="12" y2="12"></line><line x1="4" x2="20" y1="6" y2="6"></line><line x1="4" x2="20" y1="18" y2="18"></line></svg>`;
      document.body.style.overflow = isOpen ? 'hidden' : '';
    });

    mobileLinks.forEach(link => {
      link.addEventListener('click', () => {
        mobileMenu.classList.remove('open');
        document.body.style.overflow = '';
        if (menuToggle) {
          menuToggle.setAttribute('aria-expanded', 'false');
          menuToggle.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="4" x2="20" y1="12" y2="12"></line><line x1="4" x2="20" y1="6" y2="6"></line><line x1="4" x2="20" y1="18" y2="18"></line></svg>`;
        }
      });
    });
  }

  // 4. Engineering Vocabulary / Toolkit Accordion
  const toolLists = document.querySelectorAll('.tool-list');
  toolLists.forEach(toolList => bindToolkitAccordion(toolList));

  // 6. Navigation Link Active State Tracker (Scrollspy)
  const trackedSectionIds = ['proof', 'work', 'projects', 'toolkit', 'journey', 'contact'];
  const sectionNavMap = {
    'proof': '#proof',
    'work': '#work',
    'projects': '#work', // macOS Finder System Studio maps to Projects nav link
    'toolkit': '#toolkit',
    'journey': '#journey',
    'contact': '#contact'
  };

  const navLinks = document.querySelectorAll('.topbar nav a');
  const mobileNavLinks = document.querySelectorAll('.mobile-cinematic-menu a[href^="#"]');

  function updateNavScrollSpy() {
    const scrollY = window.scrollY;
    const topbarHeight = 70;
    const activationPoint = scrollY + topbarHeight + 120;
    const isBottom = (window.innerHeight + scrollY) >= (document.documentElement.scrollHeight - 70);

    let activeTarget = null;

    if (isBottom) {
      activeTarget = '#contact';
    } else {
      for (const id of trackedSectionIds) {
        const sec = document.getElementById(id);
        if (!sec) continue;
        // Ignore collapsed/hidden elements (e.g. collapsed System Studio)
        if (sec.offsetParent === null && sec.classList.contains('studio-collapsed')) continue;

        const rect = sec.getBoundingClientRect();
        const top = rect.top + scrollY;
        const bottom = top + rect.height;

        if (top <= activationPoint && bottom > (scrollY + topbarHeight)) {
          activeTarget = sectionNavMap[id] || `#${id}`;
        }
      }
    }

    // Update Desktop Nav Links
    navLinks.forEach(link => {
      link.classList.toggle('active', link.getAttribute('href') === activeTarget);
    });

    // Update Mobile Drawer Links
    mobileNavLinks.forEach(link => {
      link.classList.toggle('active', link.getAttribute('href') === activeTarget);
    });
  }

  // Instant active feedback when clicking any nav link
  navLinks.forEach(link => {
    link.addEventListener('click', () => {
      navLinks.forEach(l => l.classList.remove('active'));
      link.classList.add('active');
    });
  });

  window.addEventListener('scroll', updateNavScrollSpy, { passive: true });
  window.addEventListener('resize', updateNavScrollSpy, { passive: true });
  // Initial check on load
  updateNavScrollSpy();

  // 7. Cinematic Hero Portrait Animation Sequencer
  initCinematicHeroPortrait();
}

/**
 * 8-STAGE CINEMATIC HERO PORTRAIT CONTROLLER
 * Restores the original 0–4200ms particle reconstruction & synchronized scan-beam
 * reveal sequence on initial page entry, isolated from global ScrollTrigger cleanup.
 * - Stage A (0–700ms): Initial dark frame with blurred base & drifting ambient particles
 * - Stages B–D (700–3400ms): Laser scan sweep, particle convergence onto silhouette edges,
 *   and synchronized progressive clip-path unmasking of Saketh-portrait.webp
 * - Stage D/E (3400–4200ms): Scan beam fades out, settled silhouette contour
 * - Stage E (4200ms+): Final sharp portrait + subtle interactive silhouette-edge particles
 */
export function initCinematicHeroPortrait() {
  const wrapper = document.getElementById('hero-cinematic-portrait');
  if (!wrapper) return;

  const canvas = document.getElementById('portrait-particle-canvas');
  const revealLayer = document.getElementById('portrait-reveal-layer');
  const scanBeam = document.getElementById('portrait-scan-beam');
  const baseImg = wrapper.querySelector('.cinematic-portrait-base');
  const cinematicImg = revealLayer ? revealLayer.querySelector('.cinematic-portrait-img') : null;

  const attachFallback = (imgEl) => {
    if (!imgEl) return;
    imgEl.addEventListener(
      'error',
      () => {
        if (imgEl.dataset.fallbackApplied === 'true') return;
        imgEl.dataset.fallbackApplied = 'true';
        imgEl.src = fallbackPortraitUrl;
      },
      { once: true }
    );
  };
  attachFallback(baseImg);
  attachFallback(cinematicImg);

  const finalizeInstant = () => {
    if (typeof document !== 'undefined') {
      document.documentElement.classList.remove('portrait-anim-ready');
    }
    wrapper.classList.remove('stage-1', 'stage-2', 'stage-3', 'stage-4', 'stage-5', 'stage-6', 'stage-7');
    wrapper.classList.add('stage-8', 'stage-final');
    if (revealLayer) {
      revealLayer.style.clipPath = 'inset(0 0 0 0)';
      revealLayer.style.opacity = '1';
      revealLayer.style.visibility = 'visible';
    }
    if (scanBeam) {
      scanBeam.style.opacity = '0';
      scanBeam.style.transform = 'translateY(0)';
    }
    if (cinematicImg) {
      cinematicImg.style.filter = 'none';
      cinematicImg.style.opacity = '1';
      cinematicImg.style.visibility = 'visible';
      cinematicImg.style.transform = 'none';
    }
  };

  try {
    // Default dimensions for Saketh-portrait.webp (1122x1402), dynamically updated on image load
    const getImageDimensions = () => {
      if (cinematicImg && cinematicImg.naturalWidth > 0 && cinematicImg.naturalHeight > 0) {
        return { w: cinematicImg.naturalWidth, h: cinematicImg.naturalHeight };
      }
      return { w: 1122, h: 1402 };
    };

    // Coordinate mapping ensuring exact alignment with object-fit: cover, object-position: center 30%
    function getCoverTransform(cW, cH) {
      const { w: imgW, h: imgH } = getImageDimensions();
      const cAspect = cW / cH;
      const iAspect = imgW / imgH;
      let renderW, renderH, offsetX, offsetY;
      if (cAspect > iAspect) {
        renderW = cW;
        renderH = cW / iAspect;
        offsetX = 0;
        offsetY = (cH - renderH) * 0.3;
      } else {
        renderH = cH;
        renderW = cH * iAspect;
        offsetX = (cW - renderW) * 0.5;
        offsetY = 0;
      }
      return {
        mapX: (normX) => offsetX + normX * renderW,
        mapY: (normY) => offsetY + normY * renderH,
      };
    }

    let animationStarted = false;
    let animId = null;
    let isInViewport = true;
    let pausedAt = null;
    let pausedTotal = 0;
    let stepCallback = null;

    const getCanvasFallbackHeight = (width) => {
      const ratio = window.innerWidth <= 480 ? 1.26 : window.innerWidth <= 768 ? 1.15 : 1.06;
      return Math.round(width * ratio);
    };

    const drawStaticSettledFrame = () => {
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const W = canvas.offsetWidth || rect.width || 340;
      const H = canvas.offsetHeight || rect.height || getCanvasFallbackHeight(W);

      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      const transform = getCoverTransform(W, H);
      PORTRAIT_PARTICLES.forEach((kp, idx) => {
        const x = transform.mapX(kp.x);
        const y = transform.mapY(kp.y);
        ctx.fillStyle = idx % 3 === 0 ? '#F59E0B' : '#F45135';
        ctx.globalAlpha = 0.28;
        ctx.beginPath();
        ctx.arc(x, y, kp.r || 1.3, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
    };

    const pauseLoop = () => {
      if (animId) {
        cancelAnimationFrame(animId);
        animId = null;
        pausedAt = performance.now();
      }
    };

    const resumeLoop = () => {
      if (!animationStarted || !stepCallback || animId || !isInViewport) return;
      if (pausedAt !== null) {
        pausedTotal += performance.now() - pausedAt;
        pausedAt = null;
      }
      animId = requestAnimationFrame(stepCallback);
    };

    // -------------------------------------------------------------------------
    // ORIGINAL 8-STAGE PARTICLE-TO-PORTRAIT RECONSTRUCTION SEQUENCE
    // -------------------------------------------------------------------------
    const startCinematicSequence = (force = false) => {
      if (!force && prefersReducedPortraitMotion()) {
        finalizeInstant();
        drawStaticSettledFrame();
        return;
      }

      if (animationStarted) return;
      animationStarted = true;
      pausedAt = null;
      pausedTotal = 0;

      wrapper.classList.remove('stage-2', 'stage-3', 'stage-4', 'stage-5', 'stage-6', 'stage-7', 'stage-8', 'stage-final');
      wrapper.classList.add('stage-1');
      if (revealLayer) {
        revealLayer.style.opacity = '0';
        revealLayer.style.visibility = 'visible';
        revealLayer.style.clipPath = 'inset(0 0 0 0)';
      }
      if (cinematicImg) {
        cinematicImg.style.filter = 'blur(8px)';
        cinematicImg.style.opacity = '1';
        cinematicImg.style.visibility = 'visible';
        cinematicImg.style.transform = 'none';
      }
      if (canvas) {
        canvas.style.opacity = '1';
      }
      if (scanBeam) {
        scanBeam.style.opacity = '0';
        scanBeam.style.transform = 'translateY(0)';
      }

      if (!canvas) {
        setTimeout(finalizeInstant, 2500);
        return;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        finalizeInstant();
        return;
      }

      let rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      let W = canvas.offsetWidth || rect.width || 340;
      let H = canvas.offsetHeight || rect.height || getCanvasFallbackHeight(W);

      const sizeCanvas = () => {
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
        canvas.style.width = `${W}px`;
        canvas.style.height = `${H}px`;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      };
      sizeCanvas();

      let transform = getCoverTransform(W, H);

      const buildScatterOffset = (kp, idx) => {
        const angle = (idx * 0.43) % (Math.PI * 2);
        const dist = kp.isFace ? 32 + ((idx * 13) % 48) : 42 + ((idx * 21) % 76);
        return { dx: Math.cos(angle) * dist, dy: Math.sin(angle) * dist };
      };

      const particles = PORTRAIT_PARTICLES.map((kp, idx) => {
        const tx = transform.mapX(kp.x);
        const ty = transform.mapY(kp.y);
        const { dx, dy } = buildScatterOffset(kp, idx);
        const sx = tx + dx;
        const sy = ty + dy;

        return {
          normX: kp.x,
          normY: kp.y,
          targetX: tx,
          targetY: ty,
          currentX: sx,
          currentY: sy,
          startX: sx,
          startY: sy,
          radius: kp.r || 1.4,
          isFace: kp.isFace,
          cat: kp.cat,
          phase: (idx * 0.37) % (Math.PI * 2),
        };
      });

      const faceParticles = particles.filter((p) => p.isFace);

      const updateTargets = () => {
        transform = getCoverTransform(W, H);
        particles.forEach((p, idx) => {
          p.targetX = transform.mapX(p.normX);
          p.targetY = transform.mapY(p.normY);
          const { dx, dy } = buildScatterOffset(p, idx);
          p.startX = p.targetX + dx;
          p.startY = p.targetY + dy;
        });
      };

      if (cinematicImg && !cinematicImg.complete) {
        cinematicImg.addEventListener('load', updateTargets, { once: true });
      }

      const handleResize = () => {
        if (!canvas) return;
        const nw = canvas.offsetWidth || 340;
        const nh = canvas.offsetHeight || getCanvasFallbackHeight(nw);
        if (nw === W && nh === H) return;
        W = nw;
        H = nh;
        sizeCanvas();
        updateTargets();
      };
      window.addEventListener('resize', handleResize, { passive: true });

      let startTime = null;
      let finalRevealTriggered = false;
      let finalRevealComplete = false;
      let finalRevealTl = null;

      const triggerAuthoritativeReveal = () => {
        if (finalRevealTriggered) return;
        finalRevealTriggered = true;

        if (finalRevealTl) {
          finalRevealTl.kill();
          finalRevealTl = null;
        }

        if (revealLayer) {
          revealLayer.style.clipPath = 'inset(0 0 0 0)';
          revealLayer.style.visibility = 'visible';
        }

        finalRevealTl = gsap.timeline({
          onComplete: () => {
            finalRevealComplete = true;
            if (typeof document !== 'undefined') {
              document.documentElement.classList.remove('portrait-anim-ready');
            }
            wrapper.classList.remove('stage-1', 'stage-2', 'stage-3', 'stage-4', 'stage-5', 'stage-6', 'stage-7');
            wrapper.classList.add('stage-8', 'stage-final');

            if (revealLayer) {
              revealLayer.style.opacity = '1';
              revealLayer.style.clipPath = 'inset(0 0 0 0)';
              revealLayer.style.visibility = 'visible';
            }
            if (cinematicImg) {
              cinematicImg.style.filter = 'blur(0px)';
              cinematicImg.style.opacity = '1';
              cinematicImg.style.visibility = 'visible';
              cinematicImg.style.transform = 'none';
            }
            if (canvas) {
              canvas.style.opacity = '0';
            }
            if (scanBeam) {
              scanBeam.style.opacity = '0';
            }
            if (animId) {
              cancelAnimationFrame(animId);
              animId = null;
            }
          },
        });

        if (revealLayer) {
          finalRevealTl.fromTo(
            revealLayer,
            { opacity: 0 },
            { opacity: 1, duration: 1.5, ease: 'power2.out' },
            0
          );
        }
        if (cinematicImg) {
          finalRevealTl.fromTo(
            cinematicImg,
            { filter: 'blur(8px)' },
            { filter: 'blur(0px)', duration: 1.5, ease: 'power2.out' },
            0
          );
        }
        if (canvas) {
          finalRevealTl.to(
            canvas,
            { opacity: 0, duration: 1.5, ease: 'power2.out' },
            0
          );
        }
      };

      function step(timestamp) {
        if (!isInViewport || finalRevealComplete) {
          animId = null;
          return;
        }
        if (!startTime) startTime = timestamp;
        const elapsed = timestamp - startTime - pausedTotal;

        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, W, H);

        // STAGE A: 0 - 700 ms (Initial dark state: blurred base, faint ambient dots)
        if (elapsed < 700) {
          if (!wrapper.classList.contains('stage-1')) {
            wrapper.className = 'cinematic-portrait-wrapper stage-1';
          }
          if (revealLayer) revealLayer.style.opacity = '0';
          if (scanBeam) scanBeam.style.opacity = '0';

          const ambientCount = Math.min(35, particles.length);
          for (let i = 0; i < ambientCount; i++) {
            const p = particles[(i * 12) % particles.length];
            const driftX = p.startX + Math.sin(elapsed * 0.003 + p.phase) * 4;
            const driftY = p.startY + Math.cos(elapsed * 0.003 + p.phase) * 4;
            const alpha = 0.22 + 0.12 * Math.sin(elapsed * 0.006 + p.phase);

            ctx.fillStyle = '#F45135';
            ctx.globalAlpha = alpha;
            ctx.beginPath();
            ctx.arc(driftX, driftY, p.radius * 0.9, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
        }

        // STAGES B, C & D: 700 - 3,400 ms (Scan line, particle reconstruction, progressive unmask)
        else if (elapsed >= 700 && elapsed < 3400) {
          const scanRawP = (elapsed - 700) / 2700;
          const scanEase =
            scanRawP < 0.5
              ? 2 * scanRawP * scanRawP
              : -1 + (4 - 2 * scanRawP) * scanRawP;

          const scanY = scanEase * H;

          if (scanRawP < 0.28) {
            if (!wrapper.classList.contains('stage-2')) {
              wrapper.className = 'cinematic-portrait-wrapper stage-2';
            }
          } else if (scanRawP < 0.60) {
            if (!wrapper.classList.contains('stage-3')) {
              wrapper.className = 'cinematic-portrait-wrapper stage-3';
            }
          } else if (scanRawP < 0.88) {
            if (!wrapper.classList.contains('stage-4')) {
              wrapper.className = 'cinematic-portrait-wrapper stage-4';
            }
          } else {
            if (!wrapper.classList.contains('stage-5')) {
              wrapper.className = 'cinematic-portrait-wrapper stage-5';
            }
          }

          if (scanBeam) {
            scanBeam.style.opacity = '1';
            scanBeam.style.transform = `translateY(${Math.round(scanY)}px)`;
          }

          // Keep photograph hidden (opacity 0, blur 8px) until particle formation completes

          // Facial HUD vector contour lines connecting neighboring landmarks near the beam
          ctx.lineWidth = 0.75;
          for (let i = 0; i < faceParticles.length; i++) {
            const p1 = faceParticles[i];
            const distToBeam1 = scanY - p1.targetY;
            if (distToBeam1 > -45 && distToBeam1 < 25) {
              for (let j = i + 1; j < Math.min(i + 5, faceParticles.length); j++) {
                const p2 = faceParticles[j];
                const distToBeam2 = scanY - p2.targetY;
                if (distToBeam2 > -45 && distToBeam2 < 25) {
                  const dx = p1.currentX - p2.currentX;
                  const dy = p1.currentY - p2.currentY;
                  const d = Math.sqrt(dx * dx + dy * dy);
                  if (d < 16) {
                    const lineAlpha = (1 - Math.abs(distToBeam1) / 45) * 0.42;
                    ctx.strokeStyle = `rgba(255, 96, 50, ${lineAlpha})`;
                    ctx.beginPath();
                    ctx.moveTo(p1.currentX, p1.currentY);
                    ctx.lineTo(p2.currentX, p2.currentY);
                    ctx.stroke();
                  }
                }
              }
            }
          }

          particles.forEach((p) => {
            const diff = scanY - p.targetY;

            if (diff < -75) {
              p.currentX = p.startX + Math.sin(elapsed * 0.003 + p.phase) * 3;
              p.currentY = p.startY + Math.cos(elapsed * 0.003 + p.phase) * 3;
              ctx.fillStyle = '#F45135';
              ctx.shadowBlur = 0;
              ctx.globalAlpha = 0.22 + 0.12 * Math.sin(elapsed * 0.005 + p.phase);
              ctx.beginPath();
              ctx.arc(p.currentX, p.currentY, p.radius * 0.85, 0, Math.PI * 2);
              ctx.fill();
            } else if (diff >= -75 && diff < 12) {
              const u = (diff + 75) / 87;
              const easeK = 1 - Math.pow(1 - u, 3);

              p.currentX = p.startX + (p.targetX - p.startX) * easeK;
              p.currentY = p.startY + (p.targetY - p.startY) * easeK;

              const energy = Math.sin(u * Math.PI);
              ctx.fillStyle = energy > 0.65 ? '#FFFFFF' : '#FF6038';
              ctx.shadowColor = '#F45135';
              ctx.shadowBlur = 8 * energy + 3;
              ctx.globalAlpha = 0.6 + 0.4 * energy;
              ctx.beginPath();
              ctx.arc(p.currentX, p.currentY, p.radius * (1 + 0.3 * energy), 0, Math.PI * 2);
              ctx.fill();

              if (p.isFace || p.cat === 'pocket_square') {
                ctx.fillStyle = '#FFFFFF';
                ctx.beginPath();
                ctx.arc(p.currentX, p.currentY, p.radius * 0.4, 0, Math.PI * 2);
                ctx.fill();
              }
            } else {
              p.currentX = p.targetX;
              p.currentY = p.targetY;

              const settleTime = Math.min(1, (diff - 12) / 60);
              const baseContourAlpha = p.isFace ? 0.42 : 0.28;
              const breathing = 0.85 + 0.15 * Math.sin(elapsed * 0.004 + p.phase);
              const settledAlpha = baseContourAlpha * breathing;
              const currentAlpha = 0.95 * (1 - settleTime) + settledAlpha * settleTime;

              ctx.fillStyle = p.isFace ? '#FF653C' : '#F45135';
              ctx.shadowColor = '#F45135';
              ctx.shadowBlur = 4 * (1 - settleTime) + 2;
              ctx.globalAlpha = currentAlpha;
              ctx.beginPath();
              ctx.arc(p.targetX, p.targetY, p.radius, 0, Math.PI * 2);
              ctx.fill();
            }
          });
          ctx.shadowBlur = 0;
          ctx.globalAlpha = 1;
        }

        // STAGE D/E: 3,400 ms onward — Particle formation complete, run authoritative 1.5s reveal
        else {
          triggerAuthoritativeReveal();

          if (scanBeam) {
            const fadeOutP = Math.max(0, 1 - (elapsed - 3400) / 400);
            scanBeam.style.opacity = fadeOutP.toString();
          }

          particles.forEach((p) => {
            const baseAlpha = p.isFace ? 0.36 : 0.24;
            const breathing = 0.85 + 0.15 * Math.sin(elapsed * 0.0035 + p.phase);
            ctx.fillStyle = p.isFace ? '#FF653C' : '#F45135';
            ctx.shadowColor = '#F45135';
            ctx.shadowBlur = 2;
            ctx.globalAlpha = baseAlpha * breathing;
            ctx.beginPath();
            ctx.arc(p.targetX, p.targetY, p.radius * 0.95, 0, Math.PI * 2);
            ctx.fill();
          });
          ctx.shadowBlur = 0;
          ctx.globalAlpha = 1;
        }

        ctx.restore();
        if (isInViewport && !finalRevealComplete) {
          animId = requestAnimationFrame(step);
        } else {
          animId = null;
        }
      }

      stepCallback = step;
      if (isInViewport) {
        animId = requestAnimationFrame(step);
      }
    };

    window.restartHeroAnimation = () => {
      if (animId) {
        cancelAnimationFrame(animId);
        animId = null;
      }
      animationStarted = false;
      startCinematicSequence(true);
    };

    // Run once on initial page entry (no ScrollTrigger dependency)
    observePortraitVisibility(wrapper, (visible) => {
      isInViewport = visible;
      if (visible) {
        if (!animationStarted) {
          startCinematicSequence(false);
        } else {
          resumeLoop();
        }
      } else {
        pauseLoop();
      }
    });
  } catch (err) {
    console.warn('[Portrait] Initialization failed; ensuring portrait visibility:', err);
    finalizeInstant();
  }
}


