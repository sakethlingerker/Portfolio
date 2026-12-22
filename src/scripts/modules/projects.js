import { gsap } from 'gsap';
import {
  initContainerSmoothScroll,
  destroyContainerSmoothScroll,
  resizeContainerSmoothScroll,
  scrollContainerToTop,
} from '../animations/smooth-scroll.ts';
/**
 * Projects Module - Refined macOS Finder Split-View Interface
 * Single source of truth: Consumes public/data/projects.json via projects-data.js.
 */

import { loadProjectsData, getProjectsList, getProjectById } from './projects-data.js';

let projectsMap = {};
let activeProjectId = 'enterprise_rag';
let activeCategory = 'all';
let searchQuery = '';
let studioMode = 'deep-dive';
let traceTimer = null;
let currentStageIdx = 0;
let studioDetailCtx = null;
const STUDIO_DESKTOP_MEDIA_QUERY = '(min-width: 869px)';
let studioBreakpointBound = false;

function isStudioDesktopLayout() {
  if (typeof window === 'undefined' || !window.matchMedia) return true;
  return window.matchMedia(STUDIO_DESKTOP_MEDIA_QUERY).matches;
}

function setupStudioSmoothScrollBreakpoint() {
  if (studioBreakpointBound || typeof window === 'undefined' || !window.matchMedia) return;
  studioBreakpointBound = true;
  const mq = window.matchMedia(STUDIO_DESKTOP_MEDIA_QUERY);
  const handleChange = () => {
    const studioSection = document.querySelector('#projects');
    if (mq.matches && (!studioSection || !studioSection.classList.contains('studio-collapsed'))) {
      ensureStudioSmoothScroll();
    } else {
      destroyContainerSmoothScroll(document.querySelector('#finder-workspace'));
      destroyContainerSmoothScroll(document.querySelector('#finder-sidebar'));
    }
  };
  mq.addEventListener('change', handleChange);
}

function ensureStudioSmoothScroll() {
  setupStudioSmoothScrollBreakpoint();

  const workspaceScrollParent = document.querySelector('#finder-workspace');
  const detailContainer = document.querySelector('#finder-detail-container');
  const sidebarEl = document.querySelector('#finder-sidebar');

  if (!isStudioDesktopLayout()) {
    destroyContainerSmoothScroll(workspaceScrollParent);
    destroyContainerSmoothScroll(sidebarEl);
    return;
  }

  if (workspaceScrollParent) {
    initContainerSmoothScroll(workspaceScrollParent, {
      content: detailContainer || workspaceScrollParent,
      prevent: (node) => Boolean(node?.closest?.('textarea, select, [data-lenis-prevent]')),
    });
  }

  if (sidebarEl) {
    initContainerSmoothScroll(sidebarEl, {
      prevent: (node) => Boolean(node?.closest?.('.finder-cat-menu, textarea, select, [data-lenis-prevent]')),
    });
  }
}

function teardownStudioSmoothScroll() {
  destroyContainerSmoothScroll(document.querySelector('#finder-workspace'));
  destroyContainerSmoothScroll(document.querySelector('#finder-sidebar'));
  if (studioDetailCtx) {
    studioDetailCtx.revert();
    studioDetailCtx = null;
  }
}
const TRACE_INTERVAL_MS = 2200;

const CATEGORY_PARAM_MAP = {
  ai: 'ai-ml',
  'ai-ml': 'ai-ml',
  cloud: 'mlops',
  mlops: 'mlops',
  fullstack: 'fullstack',
  'full-stack': 'fullstack',
  datascience: 'datascience',
  'data-science': 'datascience',
  featured: 'featured',
  live: 'live-demos',
  'live-demos': 'live-demos',
  demos: 'live-demos',
  all: 'all'
};

const TECH_ICON_MAP = {
  python: 'devicon-python-plain',
  langchain: 'fas fa-link',
  faiss: 'fas fa-bolt',
  'google gemini': 'fas fa-wand-magic-sparkles',
  streamlit: 'devicon-streamlit-plain',
  pymupdf: 'fas fa-file-pdf',
  chromadb: 'fas fa-cubes',
  'groq api': 'fas fa-microchip',
  docker: 'devicon-docker-plain',
  'aws ec2': 'fab fa-aws',
  'aws ecr': 'fab fa-aws',
  'github actions': 'devicon-githubactions-plain',
  mongodb: 'devicon-mongodb-plain',
  flask: 'devicon-flask-original',
  nltk: 'fas fa-language',
  javascript: 'devicon-javascript-plain',
  'chart.js': 'fas fa-chart-pie',
  tensorflow: 'devicon-tensorflow-original',
  keras: 'devicon-keras-plain',
  pandas: 'devicon-pandas-plain',
  'power bi': 'fas fa-chart-bar',
  plotly: 'devicon-plotly-plain',
  pytorch: 'devicon-pytorch-original',
  'stable diffusion': 'fas fa-palette',
  'scikit-learn': 'devicon-scikitlearn-plain',
  css3: 'devicon-css3-plain',
  html5: 'devicon-html5-plain',
  'openweather api': 'fas fa-cloud-sun'
};

function getTechIconClass(techName) {
  const key = String(techName || '').trim().toLowerCase();
  return TECH_ICON_MAP[key] || 'fas fa-terminal';
}

function clearTraceFlow() {
  if (traceTimer !== null) {
    clearInterval(traceTimer);
    traceTimer = null;
  }
  const traceBtn = document.getElementById('arch-trace-btn');
  if (traceBtn) {
    traceBtn.classList.remove('is-playing');
    traceBtn.setAttribute('aria-pressed', 'false');
    traceBtn.innerHTML = '&#9654; TRACE FLOW';
  }
  document.querySelectorAll('.arch-stage-card.is-tracing').forEach((el) => el.classList.remove('is-tracing'));
  document.querySelectorAll('.arch-stage-connector.is-pulsing').forEach((el) => el.classList.remove('is-pulsing'));
}

function setStudioMode(mode) {
  studioMode = mode === 'brief' ? 'brief' : 'deep-dive';
  const finderWindow = document.querySelector('.finder-window');
  if (finderWindow) {
    finderWindow.classList.toggle('studio-mode-brief', studioMode === 'brief');
  }
  document.querySelectorAll('.finder-mode-btn').forEach((btn) => {
    const isActive = btn.getAttribute('data-studio-mode') === studioMode;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-pressed', String(isActive));
  });
  if (studioMode === 'brief') {
    clearTraceFlow();
  }

  // Ensure Deep-Dive expands full details by default (including mobile details drawer)
  const detailsWrapper = document.querySelector('#finder-details-grid-wrapper');
  const mobileToggleBtn = document.querySelector('#finder-mobile-details-toggle');
  if (studioMode === 'deep-dive' && detailsWrapper) {
    detailsWrapper.classList.remove('mobile-collapsed');
    detailsWrapper.classList.add('expanded');
    if (mobileToggleBtn) {
      mobileToggleBtn.setAttribute('aria-expanded', 'true');
      const textEl = mobileToggleBtn.querySelector('.toggle-text');
      const chevronEl = mobileToggleBtn.querySelector('.toggle-chevron');
      if (textEl) textEl.textContent = 'Hide Project Details';
      if (chevronEl) chevronEl.className = 'fas fa-chevron-up toggle-chevron';
    }
  }

  const workspaceScrollParent = document.querySelector('#finder-workspace');
  const detailContainer = document.querySelector('#finder-detail-container');
  if (detailContainer && detailContainer.children.length > 0) {
    resizeContainerSmoothScroll(workspaceScrollParent);
    if (studioMode === 'deep-dive') {
      animateStudioDetailReveal(detailContainer);
    }
  }
}

function setupStudioModeToggle() {
  const modeButtons = document.querySelectorAll('.finder-mode-btn');
  if (!modeButtons.length) return;
  modeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextMode = btn.getAttribute('data-studio-mode') || 'deep-dive';
      setStudioMode(nextMode);
    });
  });
  setStudioMode(studioMode);
}

function parseProjectSlugFromUrl() {
  try {
    const searchParams = new URLSearchParams(window.location.search);
    const paramSlug = searchParams.get('project') || searchParams.get('id');
    if (paramSlug && projectsMap[paramSlug]) {
      return { slug: paramSlug, needsNormalize: !searchParams.has('project') };
    }

    if (window.location.hash) {
      const rawHash = window.location.hash.replace(/^#/, '');
      if (rawHash && !rawHash.includes('?') && rawHash !== 'projects' && projectsMap[rawHash]) {
        return { slug: rawHash, needsNormalize: true };
      }
    }

    return { slug: null, needsNormalize: false };
  } catch {
    return { slug: null, needsNormalize: false };
  }
}

function syncProjectUrl(slug, { replace = false } = {}) {
  if (typeof window === 'undefined' || !window.history || !slug || !projectsMap[slug]) return;
  try {
    const url = new URL(window.location.href);
    url.searchParams.delete('id');
    url.searchParams.set('project', slug);
    const targetUrl = url.toString();
    if (targetUrl === window.location.href) return;
    if (replace) {
      window.history.replaceState({ project: slug }, '', targetUrl);
    } else {
      window.history.pushState({ project: slug }, '', targetUrl);
    }
  } catch {
    // History API unavailable
  }
}

function parseCategoryFromUrl() {
  try {
    const searchParams = new URLSearchParams(window.location.search);
    let rawCategory = searchParams.get('category');

    if (!rawCategory && window.location.hash) {
      const hashStr = window.location.hash.replace(/^#/, '');
      const queryIndex = hashStr.indexOf('?');
      if (queryIndex !== -1) {
        const hashParams = new URLSearchParams(hashStr.slice(queryIndex + 1));
        rawCategory = hashParams.get('category');
      }
    }

    if (!rawCategory) return null;
    return CATEGORY_PARAM_MAP[rawCategory.trim().toLowerCase()] || null;
  } catch {
    return null;
  }
}

function syncCategoryDropdownTrigger(catKey) {
  const activeBtn =
    document.querySelector(`.finder-cat-btn[data-category="${catKey}"]`) ||
    document.querySelector('.finder-cat-btn[data-category="all"]');
  if (!activeBtn) return;

  const triggerIcon = document.getElementById('finder-cat-trigger-icon');
  const triggerLabel = document.getElementById('finder-cat-trigger-label');
  const triggerCount = document.getElementById('finder-cat-trigger-count');

  const btnIcon = activeBtn.querySelector('i');
  const btnSpan = activeBtn.querySelector('span');
  const btnCount = activeBtn.querySelector('.finder-count');

  if (triggerIcon && btnIcon) {
    triggerIcon.className = btnIcon.className;
  }
  if (triggerLabel && btnSpan) {
    triggerLabel.textContent = btnSpan.textContent.trim();
  }
  if (triggerCount && btnCount) {
    triggerCount.textContent = btnCount.textContent.trim();
  }
}

function applyCategorySelection(catKey, { selectFirstMatching = true } = {}) {
  if (!catKey) return;
  activeCategory = catKey;
  document.querySelectorAll('.finder-cat-btn').forEach((btn) => {
    const isMatch = btn.getAttribute('data-category') === catKey;
    btn.classList.toggle('active', isMatch);
    btn.setAttribute('aria-selected', String(isMatch));
  });
  syncCategoryDropdownTrigger(catKey);

  if (selectFirstMatching) {
    const filtered = getFilteredProjects();
    if (filtered.length > 0 && !filtered.some((p) => p.id === activeProjectId)) {
      activeProjectId = filtered[0].id;
    }
  }
}

export function getAssetUrl(path) {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  const base = import.meta.env?.BASE_URL || './';
  const cleanPath = path.startsWith('./') ? path.slice(2) : (path.startsWith('/') ? path.slice(1) : path);
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}${cleanPath}`;
}

function setupHeaderAskAiButton() {
  const askAiBtn = document.getElementById('finder-ask-ai-btn');
  if (!askAiBtn) return;

  askAiBtn.addEventListener('click', () => {
    const activeProject = projectsMap[activeProjectId] || getProjectsList()[0];
    if (!activeProject) return;
    if (typeof window.openSakethAIWithPrompt === 'function') {
      window.openSakethAIWithPrompt(
        `Explain the architecture, key engineering tradeoffs, and impact of ${activeProject.title}`,
        {
          page: 'projects',
          project_id: activeProject.id,
          project_title: activeProject.title,
        }
      );
    }
  });
}

export async function initProjects() {
  const finderWindow = document.querySelector('.finder-window');
  if (!finderWindow) return;

  try {
    projectsMap = await loadProjectsData();
    if (!projectsMap || Object.keys(projectsMap).length === 0) return;
  } catch (err) {
    console.error('Failed to initialize projects module:', err);
    return;
  }

  // Update Dynamic Counts
  updateCategoryCounts();

  // Bind Event Listeners
  setupCategoryFilters();
  setupSearchInput();
  setupMobileToggle();
  setupImageLightbox();
  setupStudioToggle();
  setupStudioModeToggle();
  setupHeaderAskAiButton();

  // Apply URL ?category=ai | cloud | fullstack deep-link if present
  const urlCategory = parseCategoryFromUrl();
  if (urlCategory) {
    applyCategorySelection(urlCategory, { selectFirstMatching: true });
  }

  // Apply URL ?project=<slug> (or ?id=<slug> / #<slug>) deep-link if present
  const { slug: initialSlug, needsNormalize } = parseProjectSlugFromUrl();
  if (initialSlug && projectsMap[initialSlug]) {
    activeCategory = 'all';
    document.querySelectorAll('.finder-cat-btn').forEach((btn) => {
      const isMatch = btn.getAttribute('data-category') === 'all';
      btn.classList.toggle('active', isMatch);
      btn.setAttribute('aria-selected', String(isMatch));
    });
    syncCategoryDropdownTrigger('all');
    activeProjectId = initialSlug;
    if (needsNormalize) {
      syncProjectUrl(initialSlug, { replace: true });
    }
  }

  window.addEventListener('popstate', (event) => {
    const { slug: urlSlug } = parseProjectSlugFromUrl();
    const targetSlug =
      (event.state && event.state.project && projectsMap[event.state.project] ? event.state.project : null) ||
      urlSlug ||
      Object.keys(projectsMap)[0] ||
      'enterprise_rag';

    if (projectsMap[targetSlug] && targetSlug !== activeProjectId) {
      const filtered = getFilteredProjects();
      if (!filtered.some((p) => p.id === targetSlug)) {
        activeCategory = 'all';
        searchQuery = '';
        const searchInput = document.querySelector('#finder-project-search');
        if (searchInput) searchInput.value = '';
        document.querySelectorAll('.finder-cat-btn').forEach((btn) => {
          const isMatch = btn.getAttribute('data-category') === 'all';
          btn.classList.toggle('active', isMatch);
          btn.setAttribute('aria-selected', String(isMatch));
        });
        syncCategoryDropdownTrigger('all');
        renderSidebarList();
      }
      selectProject(targetSlug, { updateHistory: false });
    }
  });

  window.addEventListener('hashchange', () => {
    const nextCat = parseCategoryFromUrl();
    if (nextCat) {
      applyCategorySelection(nextCat, { selectFirstMatching: true });
      renderSidebarList();
      renderProjectDetail(activeProjectId);
    }
  });

  // Initial Render
  ensureStudioSmoothScroll();
  renderSidebarList();
  renderProjectDetail(activeProjectId);
}

function updateCategoryCounts() {
  const list = Object.values(projectsMap);
  const countAll = document.querySelector('#count-all');
  const countFeatured = document.querySelector('#count-featured');
  const countLiveDemos = document.querySelector('#count-live-demos');
  const countAiMl = document.querySelector('#count-ai-ml');
  const countFullstack = document.querySelector('#count-fullstack');
  const countMlops = document.querySelector('#count-mlops');
  const countDataScience = document.querySelector('#count-datascience');

  if (countAll) countAll.textContent = list.length;
  if (countFeatured) countFeatured.textContent = list.filter((p) => p.isFeatured === true).length;
  if (countLiveDemos) countLiveDemos.textContent = list.filter((p) => Boolean(p.links?.demo || p.liveUrl)).length;
  if (countAiMl) countAiMl.textContent = list.filter((p) => p.category === 'ai-ml').length;
  if (countFullstack) countFullstack.textContent = list.filter((p) => p.category === 'fullstack').length;
  if (countMlops) countMlops.textContent = list.filter((p) => p.category === 'mlops').length;
  if (countDataScience) countDataScience.textContent = list.filter((p) => p.category === 'datascience').length;
  syncCategoryDropdownTrigger(activeCategory);
}

function setupCategoryFilters() {
  const dropdown = document.getElementById('finder-cat-dropdown');
  const trigger = document.getElementById('finder-cat-trigger');
  const catButtons = document.querySelectorAll('.finder-cat-btn');

  const setDropdownOpen = (isOpen) => {
    if (!dropdown || !trigger) return;
    dropdown.classList.toggle('is-open', isOpen);
    trigger.setAttribute('aria-expanded', String(isOpen));
  };

  if (trigger && dropdown) {
    trigger.addEventListener('click', (e) => {
      e.stopPropagation();
      setDropdownOpen(!dropdown.classList.contains('is-open'));
    });

    document.addEventListener('click', (e) => {
      if (dropdown.classList.contains('is-open') && e.target instanceof Node && !dropdown.contains(e.target)) {
        setDropdownOpen(false);
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && dropdown.classList.contains('is-open')) {
        setDropdownOpen(false);
        trigger.focus();
      }
    });
  }

  catButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      catButtons.forEach((b) => {
        b.classList.remove('active');
        b.setAttribute('aria-selected', 'false');
      });
      btn.classList.add('active');
      btn.setAttribute('aria-selected', 'true');
      activeCategory = btn.getAttribute('data-category');
      syncCategoryDropdownTrigger(activeCategory);
      setDropdownOpen(false);
      renderSidebarList();
      if (window.scrollAnimationController) window.scrollAnimationController.refresh();
    });
  });

  syncCategoryDropdownTrigger(activeCategory);
}

function setupSearchInput() {
  const searchInput = document.querySelector('#finder-project-search');
  if (!searchInput) return;

  searchInput.addEventListener('input', (e) => {
    searchQuery = (e.target.value || '').toLowerCase().trim();
    renderSidebarList();
  });
}

function setupMobileToggle() {
  const toggleBtn = document.querySelector('#finder-mobile-toggle');
  const sidebar = document.querySelector('#finder-sidebar');
  if (!toggleBtn || !sidebar) return;

  toggleBtn.setAttribute('aria-expanded', 'false');

  const setSidebarOpen = (open) => {
    sidebar.classList.toggle('mobile-open', open);
    toggleBtn.setAttribute('aria-expanded', String(open));
    toggleBtn.innerHTML = open
      ? `<i class="fas fa-times" aria-hidden="true"></i> <span>Close</span>`
      : `<i class="fas fa-list" aria-hidden="true"></i> <span>Projects</span>`;
  };

  toggleBtn.addEventListener('click', () => {
    setSidebarOpen(!sidebar.classList.contains('mobile-open'));
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && sidebar.classList.contains('mobile-open')) {
      setSidebarOpen(false);
      toggleBtn.focus();
    }
  });
}

function setupImageLightbox() {
  const lightbox = document.querySelector('#finder-lightbox');
  const backdrop = document.querySelector('#finder-lightbox-backdrop');
  const closeBtn = document.querySelector('#finder-lightbox-close');

  if (!lightbox) return;

  lightbox.inert = !lightbox.classList.contains('active');

  const closeLightbox = () => {
    lightbox.classList.remove('active');
    lightbox.setAttribute('aria-hidden', 'true');
    lightbox.inert = true;
    document.body.classList.remove('finder-lightbox-open');
  };

  if (backdrop) backdrop.addEventListener('click', closeLightbox);
  if (closeBtn) closeBtn.addEventListener('click', closeLightbox);

  lightbox.addEventListener('click', (e) => {
    if (e.target === lightbox || e.target.classList.contains('finder-lightbox-container')) {
      closeLightbox();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && lightbox.classList.contains('active')) {
      closeLightbox();
    }
  });
}

function openImageLightbox(imgSrc, title) {
  const lightbox = document.querySelector('#finder-lightbox');
  const lightboxImg = document.querySelector('#finder-lightbox-img');
  const caption = document.querySelector('#finder-lightbox-caption');

  if (!lightbox || !lightboxImg) return;

  lightboxImg.src = imgSrc;
  lightboxImg.alt = title;
  if (caption) {
    caption.textContent = `${title} — Click outside or Esc to close`;
  }

  lightbox.classList.add('active');
  lightbox.setAttribute('aria-hidden', 'false');
  lightbox.inert = false;
  document.body.classList.add('finder-lightbox-open');
  document.querySelector('#finder-lightbox-close')?.focus();
}

function setupStudioToggle() {
  const toggleBtn = document.querySelector('#toggle-finder-studio');
  const studioSection = document.querySelector('#projects');
  const closeDot = document.querySelector('#close-finder-dot');

  if (toggleBtn && studioSection) {
    toggleBtn.addEventListener('click', (e) => {
      e.preventDefault();
      const isCollapsed = studioSection.classList.contains('studio-collapsed');
      if (isCollapsed) {
        studioSection.classList.remove('studio-collapsed');
        toggleBtn.innerHTML = '<i class="fas fa-times"></i> Close System Studio';
        toggleBtn.setAttribute('aria-expanded', 'true');
        ensureStudioSmoothScroll();
        animateFinderNavItems();
        studioSection.scrollIntoView({ behavior: 'smooth' });
      } else {
        studioSection.classList.add('studio-collapsed');
        toggleBtn.innerHTML = '<i class="fas fa-folder-open"></i> Launch System Studio';
        toggleBtn.setAttribute('aria-expanded', 'false');
        teardownStudioSmoothScroll();
      }
    });
  }

  if (closeDot && studioSection) {
    closeDot.addEventListener('click', (e) => {
      e.preventDefault();
      studioSection.classList.add('studio-collapsed');
      teardownStudioSmoothScroll();
      if (toggleBtn) {
        toggleBtn.innerHTML = '<i class="fas fa-folder-open"></i> Launch System Studio';
        toggleBtn.setAttribute('aria-expanded', 'false');
      }
    });
  }

  // Keyboard shortcut: Escape closes studio when open
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && studioSection && !studioSection.classList.contains('studio-collapsed')) {
      const lightbox = document.getElementById('finder-lightbox');
      const workbenchModal = document.getElementById('workbench-modal');
      const isWorkbenchOpen = workbenchModal && workbenchModal.classList.contains('active');
      const isLightboxOpen = lightbox && lightbox.classList.contains('active');
      if (!isLightboxOpen && !isWorkbenchOpen) {
        studioSection.classList.add('studio-collapsed');
        teardownStudioSmoothScroll();
        if (toggleBtn) {
          toggleBtn.innerHTML = '<i class="fas fa-folder-open"></i> Launch System Studio';
          toggleBtn.setAttribute('aria-expanded', 'false');
        }
      }
    }
  });
}

export function openProjectInStudio(projectId, { updateHistory = true } = {}) {
  if (!projectId) return;

  const studioSection = document.querySelector('#projects');
  const toggleBtn = document.querySelector('#toggle-finder-studio');

  // 1. Reveal System Studio section if collapsed
  if (studioSection && studioSection.classList.contains('studio-collapsed')) {
    studioSection.classList.remove('studio-collapsed');
    ensureStudioSmoothScroll();
    if (toggleBtn) {
      toggleBtn.innerHTML = '<i class="fas fa-times"></i> Close System Studio';
      toggleBtn.setAttribute('aria-expanded', 'true');
    }
  }

  // 2. Reset filters so the target project is guaranteed to be in the list
  activeCategory = 'all';
  searchQuery = '';
  const searchInput = document.querySelector('#finder-project-search');
  if (searchInput) searchInput.value = '';
  document.querySelectorAll('.finder-cat-btn').forEach((btn) => {
    const isMatch = btn.getAttribute('data-category') === 'all';
    btn.classList.toggle('active', isMatch);
    btn.setAttribute('aria-selected', String(isMatch));
  });
  syncCategoryDropdownTrigger('all');
  renderSidebarList();

  // 3. Select project and render details
  if (projectsMap[projectId]) {
    selectProject(projectId, { updateHistory });
  } else {
    console.warn(`Projects: Unknown project ID "${projectId}"`);
  }

  // 4. Scroll smoothly to the studio section
  if (studioSection) {
    studioSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // 5. If mobile drawer is open, close it
  const sidebar = document.querySelector('#finder-sidebar');
  if (sidebar && sidebar.classList.contains('mobile-open')) {
    sidebar.classList.remove('mobile-open');
    const mobileToggle = document.querySelector('#finder-mobile-toggle');
    if (mobileToggle) {
      mobileToggle.innerHTML = `<i class="fas fa-list"></i> <span>Projects</span>`;
    }
  }
}

// Global reference for seamless interop
if (typeof window !== 'undefined') {
  window.openProjectInStudio = openProjectInStudio;
}

function getFilteredProjects() {
  const allProjects = Object.values(projectsMap);
  return allProjects.filter((p) => {
    let matchCat = true;
    if (activeCategory === 'featured') {
      matchCat = p.isFeatured === true;
    } else if (activeCategory === 'live-demos') {
      matchCat = Boolean(p.links?.demo || p.liveUrl);
    } else if (activeCategory !== 'all') {
      matchCat = p.category === activeCategory;
    }

    let matchSearch = true;
    if (searchQuery) {
      const haystack = `${p.title} ${p.subtitle || ''} ${p.overview || ''} ${p.category || ''} ${(p.tags || []).join(' ')} ${(p.techStackDetailed || []).map((t) => t.name).join(' ')}`.toLowerCase();
      matchSearch = haystack.includes(searchQuery);
    }

    return matchCat && matchSearch;
  });
}

function renderSidebarList() {
  // Render and animate
  const listContainer = document.querySelector('#finder-project-list');
  if (!listContainer) return;

  const filtered = getFilteredProjects();

  if (filtered.length === 0) {
    listContainer.innerHTML = `
      <div class="finder-empty-state">
        <i class="fas fa-folder-open" style="margin-bottom: 6px; font-size: 1.1rem; opacity: 0.5;"></i>
        <p>No projects match criteria</p>
      </div>
    `;
    return;
  }

  listContainer.innerHTML = filtered
    .map((p, idx) => {
      const isActive = p.id === activeProjectId ? 'active' : '';
      const indexLabel = String(idx + 1).padStart(2, '0');
      const hasLiveDemo = Boolean(p.links?.demo || p.liveUrl);

      return `
        <div class="finder-nav-item ${isActive}" data-id="${p.id}" tabindex="0" role="button" aria-label="Select ${p.title}">
          <span class="finder-item-index" aria-hidden="true">${indexLabel}</span>
          <div class="finder-item-info">
            <div class="finder-item-title-row">
              <span class="finder-item-title">${p.title}</span>
              ${hasLiveDemo ? '<span class="finder-live-tag" title="Live Demo Hosted">LIVE</span>' : ''}
            </div>
            <div class="finder-item-subtitle">${p.subtitle || p.category}</div>
          </div>
        </div>
      `;
    })
    .join('');

  // Bind click & keyboard handlers to sidebar items
  listContainer.querySelectorAll('.finder-nav-item').forEach((item) => {
    const handleSelect = () => {
      const id = item.getAttribute('data-id');
      if (id && id !== activeProjectId) {
        selectProject(id);
      }

      // Close mobile drawer on selection if open
      const sidebar = document.querySelector('#finder-sidebar');
      if (sidebar && sidebar.classList.contains('mobile-open')) {
        sidebar.classList.remove('mobile-open');
        const toggleBtn = document.querySelector('#finder-mobile-toggle');
        if (toggleBtn) {
          toggleBtn.innerHTML = `<i class="fas fa-list"></i> <span>Projects</span>`;
        }
      }
    };

    item.addEventListener('click', handleSelect);
    item.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleSelect();
      }
    });
  });
  animateFinderNavItems();
  resizeContainerSmoothScroll(document.querySelector('#finder-sidebar'));
}

function selectProject(id, { updateHistory = true } = {}) {
  if (!projectsMap[id]) return;
  clearTraceFlow();
  activeProjectId = id;
  if (updateHistory) {
    syncProjectUrl(id);
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('nexus:project-changed', {
        detail: {
          project_id: id,
          project_title: projectsMap[id].title,
        },
      })
    );
  }

  // Immediate update for sidebar active state
  document.querySelectorAll('.finder-nav-item').forEach((item) => {
    if (item.getAttribute('data-id') === id) {
      item.classList.add('active');
    } else {
      item.classList.remove('active');
    }
  });

  // Smooth 200ms transition and scroll position reset for workspace panel
  const workspaceContainer = document.querySelector('#finder-detail-container');
  const workspaceScrollParent = document.querySelector('#finder-workspace');

  if (workspaceContainer) {
    workspaceContainer.classList.add('finder-fade-out');
    setTimeout(() => {
      if (workspaceScrollParent) {
        scrollContainerToTop(workspaceScrollParent, true);
      }
      renderProjectDetail(id);
      workspaceContainer.classList.remove('finder-fade-out');
    }, 200);
  } else {
    if (workspaceScrollParent) {
      scrollContainerToTop(workspaceScrollParent, true);
    }
    renderProjectDetail(id);
  }
}

/**
 * Dynamic "System Flow" (System Architecture / How It Works) Reusable Component
 * Adapts dynamically to project category & actual architecture steps in projects.json
 */
function renderSystemFlowSection(steps, projectCategory = 'ai-ml', project = null) {
  const p = project || { id: 'project', architectureStages: null, architecture: steps };
  const stages = p.architectureStages || [];

  const normalizeStageStep = (stepStr, idx, total) => {
    const text = (stepStr || '').toLowerCase();
    let category = 'PROCESSING';

    if (
      idx === 0 ||
      text.includes('upload') ||
      text.includes('ingestion') ||
      text.includes('input') ||
      text.includes('dataset') ||
      text.includes('raw') ||
      text.includes('client') ||
      text.includes('source') ||
      text.includes('search') ||
      text.includes('user')
    ) {
      if (projectCategory === 'fullstack') category = 'FRONTEND';
      else if (projectCategory === 'mlops') category = 'DATA SOURCE';
      else category = 'INPUT';
    } else if (
      idx === total - 1 ||
      text.includes('output') ||
      text.includes('citation') ||
      text.includes('dashboard') ||
      text.includes('ui') ||
      text.includes('prediction') ||
      text.includes('result') ||
      text.includes('delivery') ||
      text.includes('monitoring') ||
      text.includes('pages') ||
      text.includes('report')
    ) {
      if (projectCategory === 'fullstack') category = 'RESPONSE';
      else if (projectCategory === 'mlops') category = 'MONITORING';
      else if (projectCategory === 'datascience') category = 'PREDICTION';
      else category = 'OUTPUT';
    } else if (text.includes('vector') || text.includes('faiss') || text.includes('chroma') || text.includes('retriev')) {
      category = 'RETRIEVAL';
    } else if (text.includes('mongo') || text.includes('sql') || text.includes('database')) {
      category = 'DATABASE';
    } else if (text.includes('registry')) {
      category = 'MODEL REGISTRY';
    } else if (text.includes('model') || text.includes('llm') || text.includes('neural') || text.includes('pytorch') || text.includes('groq') || text.includes('gemini') || text.includes('classifi') || text.includes('ensemble') || text.includes('svm') || text.includes('stable diffusion') || text.includes('keras')) {
      category = 'INTELLIGENCE';
    } else if (text.includes('evaluat') || text.includes('validat') || text.includes('benchmark')) {
      category = 'EVALUATION';
    } else if (text.includes('api') || text.includes('flask') || text.includes('backend') || text.includes('express')) {
      category = 'BACKEND API';
    } else if (text.includes('deploy') || text.includes('docker') || text.includes('ecr') || text.includes('ec2') || text.includes('cicd') || text.includes('action')) {
      category = 'DEPLOYMENT';
    } else if (text.includes('chunk') || text.includes('parse') || text.includes('preprocess') || text.includes('normaliz') || text.includes('clean') || text.includes('feature') || text.includes('extract') || text.includes('token')) {
      if (text.includes('feature')) category = 'FEATURE ENG';
      else category = 'PROCESSING';
    }

    let title = stepStr;
    let desc = '';

    if (stepStr.includes('&')) {
      const parts = stepStr.split('&');
      title = parts[0].trim();
      desc = parts.slice(1).join('&').trim();
    } else if (stepStr.includes('-')) {
      const parts = stepStr.split('-');
      title = parts[0].trim();
      desc = parts.slice(1).join('-').trim();
    } else if (stepStr.includes('(')) {
      const parts = stepStr.split('(');
      title = parts[0].trim();
      desc = parts[1].replace(')', '').trim();
    } else if (stepStr.includes(':')) {
      const parts = stepStr.split(':');
      title = parts[0].trim();
      desc = parts.slice(1).join(':').trim();
    }

    return {
      stepNumber: String(idx + 1).padStart(2, '0'),
      category,
      title,
      desc
    };
  };

  const normalizedStages = stages.length > 0
    ? stages
    : (steps || []).map((stepStr, idx) => {
      const { stepNumber, category, title, desc } = normalizeStageStep(stepStr, idx, steps.length);
      return {
        stageNumber: idx + 1,
        name: title,
        category,
        tech: [],
        inputs: 'Raw pipeline input data',
        outputs: 'Processed stage results',
        responsibility: desc || title,
        engineeringDecision: 'Designed for robust validation and clean throughput.'
      };
    });

  if (normalizedStages.length === 0) return '';

  const totalStages = normalizedStages.length;

  const flowStripHtml = normalizedStages
    .map((stage, idx) => {
      const stageNum = String(stage.stageNumber || idx + 1).padStart(2, '0');
      const category = (stage.category || 'PROCESSING').toUpperCase();
      const rawName = stage.name || `Stage ${stageNum}`;
      const connectorHtml =
        idx < totalStages - 1
          ? `
        <div class="arch-stage-connector" data-connector-idx="${idx}" aria-hidden="true">
          <span class="arch-connector-line"></span>
          <span class="arch-connector-pulse"></span>
          <span class="arch-connector-arrow">&#8250;</span>
        </div>
      `
          : '';

      return `
        <button type="button" class="arch-stage-card ${idx === 0 ? 'active' : ''}" data-stage-idx="${idx}" aria-pressed="${idx === 0 ? 'true' : 'false'}" aria-label="Inspect Stage ${stageNum}: ${rawName}">
          <div class="arch-stage-card-top">
            <span class="arch-stage-num">[${stageNum}]</span>
            <span class="arch-stage-cat" title="${category}">${category}</span>
            <span class="arch-stage-dot" aria-hidden="true"></span>
          </div>
          <div class="arch-stage-name">${rawName}</div>
        </button>
        ${connectorHtml}
      `;
    })
    .join('');

  const initialStage = normalizedStages[0];
  const initialTechPills = (initialStage.tech || [])
    .map((t) => `<span class="finder-tech-pill">${t}</span>`)
    .join(' ');

  return `
    <div class="finder-card span-full finder-system-architecture-card" data-studio-section="deep-dive">
      <div class="finder-system-flow-header arch-header-with-controls">
        <div>
          <span class="finder-sys-eyebrow">SYSTEM ARCHITECTURE</span>
          <h3 class="finder-card-header"><i class="fas fa-sitemap"></i> Interactive Architecture Diagram</h3>
        </div>
        <div class="arch-playback-controls" role="group" aria-label="Architecture flow playback controls">
          <button type="button" id="arch-prev-btn" class="arch-ctrl-btn" aria-label="Previous architecture stage" title="Previous stage">&#9664;</button>
          <button type="button" id="arch-next-btn" class="arch-ctrl-btn" aria-label="Next architecture stage" title="Next stage">&#9654;</button>
          <button type="button" id="arch-trace-btn" class="arch-ctrl-btn arch-trace-btn" aria-pressed="false" aria-label="Trace architecture flow automatically">&#9654; TRACE FLOW</button>
        </div>
      </div>

      <!-- Responsive 6-Column Architecture Node Strip (Scrolls horizontally on small screens) -->
      <div class="arch-flow-container" aria-label="Interactive Architecture Pipeline Stages">
        <div class="arch-flow-track" style="--arch-stage-count: ${totalStages};">
          ${flowStripHtml}
        </div>
      </div>

      <!-- Live Stage Inspector Deep-Dive -->
      <div id="finder-stage-deepdive" class="finder-stage-deepdive" role="region" aria-live="polite" aria-label="Selected Pipeline Stage Details">
        <div class="stage-deepdive-header">
          <div class="stage-deepdive-top-row">
            <div class="stage-deepdive-meta">
              <span class="stage-num">[0${initialStage.stageNumber || 1}]</span>
              <span class="stage-cat">${initialStage.category || 'PROCESSING'}</span>
            </div>
            <button type="button" class="stage-ask-ai-link" data-ask-stage="true">Ask NEXUS about this stage &#8599;</button>
          </div>
          <h4 class="stage-title">${initialStage.name}</h4>
          ${initialTechPills ? `<div class="stage-tech-row">${initialTechPills}</div>` : ''}
        </div>
        <div class="stage-deepdive-grid">
          <div class="stage-deepdive-col">
            <span class="deepdive-label"><i class="fas fa-sign-in-alt"></i> INPUTS</span>
            <p class="deepdive-val">${initialStage.inputs || 'Verified pipeline inputs'}</p>
          </div>
          <div class="stage-deepdive-col">
            <span class="deepdive-label"><i class="fas fa-sign-out-alt"></i> OUTPUTS</span>
            <p class="deepdive-val">${initialStage.outputs || 'Verified stage outputs'}</p>
          </div>
          <div class="stage-deepdive-col span-2">
            <span class="deepdive-label"><i class="fas fa-tasks"></i> COMPONENT RESPONSIBILITY</span>
            <p class="deepdive-val">${initialStage.responsibility || 'System responsibility'}</p>
          </div>
          ${initialStage.engineeringDecision
      ? `
            <div class="stage-deepdive-col span-2 decision">
              <span class="deepdive-label"><i class="fas fa-microchip"></i> VERIFIED ENGINEERING DECISION</span>
              <p class="deepdive-val">"${initialStage.engineeringDecision}"</p>
            </div>
          `
      : ''
    }
        </div>
      </div>
    </div>
  `;
}

function renderProjectDetail(id) {
  clearTraceFlow();
  currentStageIdx = 0;

  const p = projectsMap[id] || getProjectsList()[0];
  if (!p) return;

  // Update Breadcrumb
  const breadcrumb = document.querySelector('#finder-breadcrumb');
  if (breadcrumb) {
    breadcrumb.innerHTML = `<span class="finder-bc-prefix">Projects / </span><span class="finder-bc-name">${p.title}</span>`;
  }

  // Update Header ASK AI accessible label for active project
  const headerAskAiBtn = document.getElementById('finder-ask-ai-btn');
  if (headerAskAiBtn) {
    headerAskAiBtn.setAttribute('aria-label', `Ask NEXUS about ${p.title}`);
  }

  if (studioDetailCtx) {
    studioDetailCtx.revert();
    studioDetailCtx = null;
  }

  const workspaceContainer = document.querySelector('#finder-detail-container');
  if (!workspaceContainer) return;

  const heroImg = getAssetUrl(p.heroImage || 'assets/projects/enterprise_rag_agent.webp');

  // Dark obsidian-orange monochrome-icon Tech Stack pills (preserves techStackDetailed data)
  const techItems = p.techStackDetailed && p.techStackDetailed.length
    ? p.techStackDetailed.map((t) => t.name)
    : (p.tags || []);
  const techBadgesHtml = techItems
    .map((name) => {
      const iconCls = getTechIconClass(name);
      return `
        <span class="finder-tech-pill-badge" title="${name}">
          <i class="${iconCls} finder-tech-pill-icon" aria-hidden="true"></i>
          <span>${name}</span>
        </span>
      `;
    })
    .join('');

  // Key features
  const featuresHtml = p.keyFeatures
    ? p.keyFeatures
      .map(
        (f) => `
      <li><i class="fas fa-check-circle"></i> <span>${f}</span></li>
    `
      )
      .join('')
    : '';

  // System Flow / How It Works Section
  const howItWorksHtml = renderSystemFlowSection(p.architecture, p.category, p);

  // Quantified Impact metrics
  const impactHtml = p.quantifiableImpact
    ? p.quantifiableImpact
      .map(
        (imp) => `
      <div class="finder-impact-card">
        <div class="finder-impact-val">${imp.value}</div>
        <div class="finder-impact-lbl">${imp.label}</div>
      </div>
    `
      )
      .join('')
    : '';

  // Category display label
  const categoryLabels = {
    'ai-ml': 'AI / Machine Learning',
    fullstack: 'Full Stack Web Engineering',
    mlops: 'MLOps & Cloud Architecture',
    datascience: 'Data Science & Analytics'
  };
  const categoryLabel = categoryLabels[p.category] || p.category.toUpperCase();

  // Links buttons
  const githubLink = p.links?.github || null;
  const demoLink = p.links?.demo || null;
  const isStreamlitDemo = Boolean(demoLink && demoLink.includes('.streamlit.app'));
  const frameCaptionUrl = demoLink || githubLink || '';
  const isDeepDiveDefault = studioMode === 'deep-dive';

  workspaceContainer.innerHTML = `
    <!-- TOP WORKSPACE HEADER & HERO IMAGE (Strict Hierarchy: Category -> Title -> Subtitle -> Action Links -> Screenshot Frame) -->
    <div class="finder-workspace-header">
      <div class="finder-header-info">
        <div class="finder-meta-bar">
          <span class="finder-category-badge">${categoryLabel}</span>
          ${p.isFeatured ? '<span class="finder-featured-badge"><i class="fas fa-star"></i> Featured</span>' : ''}
        </div>
        <h1 class="finder-project-title">${p.title}</h1>
        <p class="finder-project-subtitle">${p.subtitle || p.overview}</p>

        <div class="finder-action-links">
          ${demoLink ? `<a href="${demoLink}" target="_blank" rel="noopener noreferrer" class="btn-filled-angled finder-btn-cta"><i class="fas fa-external-link-alt"></i> Live Demo</a>` : ''}
          ${githubLink ? `<a href="${githubLink}" target="_blank" rel="noopener noreferrer" class="btn-outline-angled finder-btn-cta"><i class="fab fa-github"></i> GitHub Repo</a>` : ''}
        </div>
        ${isStreamlitDemo ? '<p class="finder-demo-note"><i class="fas fa-clock" aria-hidden="true"></i> Free tier: may take ~30–60s to wake if asleep.</p>' : ''}
      </div>

      <div class="finder-preview-frame" tabindex="0" role="button" aria-label="Click to enlarge ${p.title} preview image">
        <div class="finder-frame-bar">
          <span class="finder-frame-url">${frameCaptionUrl}</span>
        </div>
        <div class="finder-preview-img-wrapper">
          <img src="${heroImg}" alt="${p.title} Preview" class="finder-preview-img" />
          <div class="finder-zoom-overlay">
            <i class="fas fa-search-plus"></i> <span>Click to Enhance</span>
          </div>
        </div>
      </div>
    </div>

    <!-- PROMINENT MOBILE-ONLY DETAILS TOGGLE BUTTON -->
    <button
      id="finder-mobile-details-toggle"
      class="btn-mobile-details-toggle"
      aria-expanded="${isDeepDiveDefault ? 'true' : 'false'}"
      aria-controls="finder-details-grid-wrapper"
      type="button"
    >
      <span class="toggle-text">${isDeepDiveDefault ? 'Hide Project Details' : 'View Project Details'}</span>
      <i class="fas ${isDeepDiveDefault ? 'fa-chevron-up' : 'fa-chevron-down'} toggle-chevron" aria-hidden="true"></i>
    </button>

    <!-- WORKSPACE BENTO DETAILS GRID WRAPPER (Documented Case Study Content) -->
    <div id="finder-details-grid-wrapper" class="finder-details-grid-wrapper ${isDeepDiveDefault ? 'expanded' : 'mobile-collapsed'}">
      <div class="finder-details-grid">
        <!-- 1. OVERVIEW -->
        <div class="finder-card span-full" data-studio-section="deep-dive">
          <h3 class="finder-card-header"><i class="fas fa-align-left"></i> Overview</h3>
          <p class="finder-card-text">${p.overview}</p>
        </div>

        <!-- 2. PROBLEM & SOLUTION -->
        <div class="finder-card span-half" data-studio-section="deep-dive">
          <h3 class="finder-card-header"><i class="fas fa-exclamation-triangle"></i> Problem Statement</h3>
          <p class="finder-card-text">${p.problem}</p>
        </div>

        <div class="finder-card span-half" data-studio-section="deep-dive">
          <h3 class="finder-card-header"><i class="fas fa-lightbulb"></i> Engineering Solution</h3>
          <p class="finder-card-text">${p.solution}</p>
        </div>

        <!-- 3. SYSTEM ARCHITECTURE / HOW IT WORKS -->
        ${howItWorksHtml}

        <!-- 3b. TECHNICAL RIGOR & ENGINEERING CHALLENGES -->
        ${p.challenges
      ? `
          <div class="finder-card span-full finder-challenges-card" data-studio-section="deep-dive">
            <div class="finder-challenges-header">
              <span class="finder-sys-eyebrow">TECHNICAL RIGOR</span>
              <h3 class="finder-card-header"><i class="fas fa-shield-alt"></i> Engineering Challenge &amp; Resolution</h3>
            </div>
            <div class="finder-challenge-body">
              <div class="finder-challenge-item">
                <span class="finder-challenge-badge challenge"><i class="fas fa-exclamation-triangle"></i> Challenge</span>
                <p class="finder-challenge-text">${p.challenges}</p>
              </div>
              ${p.lessonsLearned
        ? `
                <div class="finder-challenge-item">
                  <span class="finder-challenge-badge resolution"><i class="fas fa-check-circle"></i> Architectural Resolution</span>
                  <p class="finder-challenge-text">${p.lessonsLearned}</p>
                </div>
              `
        : ''
      }
            </div>
          </div>
        `
      : ''
    }


        <!-- 4. QUANTIFIED IMPACT & TECH STACK -->
        ${impactHtml
      ? `
          <div class="finder-card span-half">
            <h3 class="finder-card-header"><i class="fas fa-chart-line"></i> Quantified Impact</h3>
            <div class="finder-impact-grid">
              ${impactHtml}
            </div>
          </div>
        `
      : ''
    }

        <div class="finder-card ${impactHtml ? 'span-half' : 'span-full'}">
          <h3 class="finder-card-header"><i class="fas fa-cubes"></i> Technology Stack</h3>
          <div class="finder-tech-badges">
            ${techBadgesHtml}
          </div>
        </div>

        <!-- 5. KEY FEATURES & ENGINEERING DECISIONS -->
        ${featuresHtml
      ? `
          <div class="finder-card span-half finder-features-card">
            <h3 class="finder-card-header"><i class="fas fa-list-check"></i> Key Features</h3>
            <ul class="finder-features-list">
              ${featuresHtml}
            </ul>
          </div>
        `
      : ''
    }

        ${p.engineeringDecisions
      ? `
          <div class="finder-card span-half" data-studio-section="deep-dive">
            <h3 class="finder-card-header"><i class="fas fa-cogs"></i> Engineering Decisions</h3>
            <ul class="finder-features-list">
              ${p.engineeringDecisions.map((d) => `<li><i class="fas fa-sliders-h"></i> <span>${d}</span></li>`).join('')}
            </ul>
          </div>
        `
      : ''
    }

        <!-- BRIEF MODE FOOTER CTA -->
        <div class="finder-brief-footer span-full">
          <button type="button" id="finder-switch-deepdive-btn" class="finder-switch-deepdive-btn">
            Switch to Systems Deep-Dive &#8594;
          </button>
        </div>
      </div>
    </div>
  `;

  // Bind Mobile Details Toggle Handler
  const mobileToggleBtn = workspaceContainer.querySelector('#finder-mobile-details-toggle');
  const detailsWrapper = workspaceContainer.querySelector('#finder-details-grid-wrapper');
  if (mobileToggleBtn && detailsWrapper) {
    mobileToggleBtn.addEventListener('click', () => {
      const isExpanded = mobileToggleBtn.getAttribute('aria-expanded') === 'true';
      if (isExpanded) {
        mobileToggleBtn.setAttribute('aria-expanded', 'false');
        detailsWrapper.classList.remove('expanded');
        detailsWrapper.classList.add('mobile-collapsed');
        mobileToggleBtn.querySelector('.toggle-text').textContent = 'View Project Details';
        mobileToggleBtn.querySelector('.toggle-chevron').className = 'fas fa-chevron-down toggle-chevron';
      } else {
        mobileToggleBtn.setAttribute('aria-expanded', 'true');
        detailsWrapper.classList.remove('mobile-collapsed');
        detailsWrapper.classList.add('expanded');
        mobileToggleBtn.querySelector('.toggle-text').textContent = 'Hide Project Details';
        mobileToggleBtn.querySelector('.toggle-chevron').className = 'fas fa-chevron-up toggle-chevron';
      }
      resizeContainerSmoothScroll(document.querySelector('#finder-workspace'));
    });
  }

  // Bind click & keyboard handlers to preview image zoom
  const previewFrame = workspaceContainer.querySelector('.finder-preview-frame');
  if (previewFrame) {
    const triggerZoom = () => openImageLightbox(heroImg, p.title);
    previewFrame.addEventListener('click', triggerZoom);
    previewFrame.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        triggerZoom();
      }
    });
  }

  // Bind BRIEF mode footer "Switch to Systems Deep-Dive" button
  const switchDeepDiveBtn = workspaceContainer.querySelector('#finder-switch-deepdive-btn');
  if (switchDeepDiveBtn) {
    switchDeepDiveBtn.addEventListener('click', () => {
      setStudioMode('deep-dive');
      const workspaceScrollParent = document.querySelector('#finder-workspace');
      if (workspaceScrollParent) {
        scrollContainerToTop(workspaceScrollParent, false);
      }
    });
  }

  // Bind interactive Architecture Stage Strip, Playback Controls & Stage Ask-AI Bridge
  const stageNodes = workspaceContainer.querySelectorAll('.arch-stage-card');
  const connectors = workspaceContainer.querySelectorAll('.arch-stage-connector');
  const deepDiveCard = workspaceContainer.querySelector('#finder-stage-deepdive');
  const prevBtn = workspaceContainer.querySelector('#arch-prev-btn');
  const nextBtn = workspaceContainer.querySelector('#arch-next-btn');
  const traceBtn = workspaceContainer.querySelector('#arch-trace-btn');

  if (stageNodes.length && deepDiveCard && p.architectureStages && p.architectureStages.length) {
    const totalStages = p.architectureStages.length;

    const updateStageSelection = (idx, { isTracingStep = false } = {}) => {
      const safeIdx = ((idx % totalStages) + totalStages) % totalStages;
      const stage = p.architectureStages[safeIdx];
      if (!stage) return;
      currentStageIdx = safeIdx;

      stageNodes.forEach((node) => {
        const nodeIdx = parseInt(node.getAttribute('data-stage-idx'), 10);
        const isSelected = nodeIdx === safeIdx;
        node.classList.toggle('active', isSelected);
        node.classList.toggle('is-tracing', isSelected && isTracingStep);
        node.setAttribute('aria-pressed', String(isSelected));
      });

      connectors.forEach((conn) => {
        const connIdx = parseInt(conn.getAttribute('data-connector-idx'), 10);
        // Pulse the connector feeding into the active stage (or first connector when wrapping to 0)
        const shouldPulse = isTracingStep && (connIdx === safeIdx - 1 || (safeIdx === 0 && connIdx === 0));
        conn.classList.toggle('is-pulsing', shouldPulse);
      });

      const stageNum = String(stage.stageNumber || safeIdx + 1).padStart(2, '0');
      const techPills = (stage.tech || []).map((t) => `<span class="finder-tech-pill">${t}</span>`).join(' ');

      deepDiveCard.innerHTML = `
        <div class="stage-deepdive-header">
          <div class="stage-deepdive-top-row">
            <div class="stage-deepdive-meta">
              <span class="stage-num">[${stageNum}]</span>
              <span class="stage-cat">${stage.category || 'PROCESSING'}</span>
            </div>
            <button type="button" class="stage-ask-ai-link" data-ask-stage="true">Ask NEXUS about this stage &#8599;</button>
          </div>
          <h4 class="stage-title">${stage.name}</h4>
          ${techPills ? `<div class="stage-tech-row">${techPills}</div>` : ''}
        </div>
        <div class="stage-deepdive-grid">
          <div class="stage-deepdive-col">
            <span class="deepdive-label"><i class="fas fa-sign-in-alt"></i> INPUTS</span>
            <p class="deepdive-val">${stage.inputs || 'Verified pipeline inputs'}</p>
          </div>
          <div class="stage-deepdive-col">
            <span class="deepdive-label"><i class="fas fa-sign-out-alt"></i> OUTPUTS</span>
            <p class="deepdive-val">${stage.outputs || 'Verified stage outputs'}</p>
          </div>
          <div class="stage-deepdive-col span-2">
            <span class="deepdive-label"><i class="fas fa-tasks"></i> COMPONENT RESPONSIBILITY</span>
            <p class="deepdive-val">${stage.responsibility || 'System responsibility'}</p>
          </div>
          ${stage.engineeringDecision
          ? `
            <div class="stage-deepdive-col span-2 decision">
              <span class="deepdive-label"><i class="fas fa-microchip"></i> VERIFIED ENGINEERING DECISION</span>
              <p class="deepdive-val">"${stage.engineeringDecision}"</p>
            </div>
          `
          : ''
        }
        </div>
      `;
    };

    // Delegate "Ask AI about this stage ↗" clicks inside #finder-stage-deepdive
    deepDiveCard.addEventListener('click', (e) => {
      const target = e.target instanceof Element ? e.target.closest('[data-ask-stage]') : null;
      if (!target) return;
      const activeStage = p.architectureStages[currentStageIdx] || p.architectureStages[0];
      if (activeStage && typeof window.openSakethAIWithPrompt === 'function') {
        const sNum = String(activeStage.stageNumber || currentStageIdx + 1).padStart(2, '0');
        window.openSakethAIWithPrompt(
          `In ${p.title}, explain Stage ${sNum} (${activeStage.name}): what are its inputs, outputs, and key engineering decisions?`,
          {
            page: 'projects',
            project_id: p.id,
            project_title: p.title,
            stage_index: currentStageIdx,
            stage_title: activeStage.name,
            stage_summary: activeStage.responsibility || activeStage.engineeringDecision || '',
          }
        );
      }
    });

    stageNodes.forEach((node) => {
      const idx = parseInt(node.getAttribute('data-stage-idx'), 10) || 0;
      node.addEventListener('click', () => {
        clearTraceFlow();
        updateStageSelection(idx);
      });
      node.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          clearTraceFlow();
          updateStageSelection(idx);
        }
      });
    });

    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        clearTraceFlow();
        updateStageSelection(currentStageIdx - 1);
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        clearTraceFlow();
        updateStageSelection(currentStageIdx + 1);
      });
    }

    if (traceBtn) {
      traceBtn.addEventListener('click', () => {
        if (traceTimer !== null) {
          clearTraceFlow();
          return;
        }

        traceBtn.classList.add('is-playing');
        traceBtn.setAttribute('aria-pressed', 'true');
        traceBtn.innerHTML = '&#9632; STOP';

        // If already on the final stage, start fresh from [01]; otherwise highlight current and step forward
        const startIdx = currentStageIdx >= totalStages - 1 ? 0 : currentStageIdx;
        updateStageSelection(startIdx, { isTracingStep: true });

        traceTimer = window.setInterval(() => {
          const nextIdx = (currentStageIdx + 1) % totalStages;
          updateStageSelection(nextIdx, { isTracingStep: true });
        }, TRACE_INTERVAL_MS);
      });
    }
  }

  const workspaceScrollParent = document.querySelector('#finder-workspace');
  resizeContainerSmoothScroll(workspaceScrollParent);
  animateStudioDetailReveal(workspaceContainer);
}

/**
 * Applies fail-open GSAP entrance motion (slide / scale, 0.6s, power2.out)
 * to System Studio detail sections without gating visibility on ScrollTrigger.
 */
function animateStudioDetailReveal(workspaceContainer) {
  if (!workspaceContainer) return;

  const headerInfo = workspaceContainer.querySelector('.finder-header-info');
  const previewFrame = workspaceContainer.querySelector('.finder-preview-frame');
  const detailCards = Array.from(
    workspaceContainer.querySelectorAll('.finder-details-grid > .finder-card')
  ).filter((card) => window.getComputedStyle(card).display !== 'none');

  const allTargets = [headerInfo, previewFrame, ...detailCards].filter(Boolean);
  if (!allTargets.length) return;

  if (
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    gsap.set(allTargets, { opacity: 1, clearProps: 'transform,transition,willChange' });
    return;
  }

  try {
    if (studioDetailCtx) {
      studioDetailCtx.revert();
      studioDetailCtx = null;
    }

    studioDetailCtx = gsap.context(() => {
      if (headerInfo) {
        gsap.fromTo(
          headerInfo,
          { opacity: 0, y: 24, transition: 'none', willChange: 'transform, opacity' },
          {
            opacity: 1,
            y: 0,
            duration: 0.6,
            ease: 'power2.out',
            overwrite: 'auto',
            clearProps: 'willChange,transform,transition',
          }
        );
      }

      if (previewFrame) {
        gsap.fromTo(
          previewFrame,
          { opacity: 0, scale: 0.96, transition: 'none', willChange: 'transform, opacity' },
          {
            opacity: 1,
            scale: 1,
            duration: 0.6,
            delay: 0.06,
            ease: 'power2.out',
            overwrite: 'auto',
            clearProps: 'willChange,transform,transition',
          }
        );
      }

      if (detailCards.length) {
        gsap.fromTo(
          detailCards,
          { opacity: 0, y: 24, transition: 'none', willChange: 'transform, opacity' },
          {
            opacity: 1,
            y: 0,
            duration: 0.6,
            delay: 0.08,
            stagger: 0.04,
            ease: 'power2.out',
            overwrite: 'auto',
            clearProps: 'willChange,transform,transition',
          }
        );
      }
    }, workspaceContainer);
  } catch {
    gsap.set(allTargets, { opacity: 1, clearProps: 'transform,transition,willChange' });
  }

  requestAnimationFrame(() => {
    resizeContainerSmoothScroll(document.querySelector('#finder-workspace'));
  });
}

export function animateFinderNavItems() {
  if (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return;
  }
  const items = document.querySelectorAll('#finder-project-list .finder-nav-item');
  if (items.length > 0) {
    gsap.killTweensOf(items);
    gsap.fromTo(
      items,
      { opacity: 0, y: 24, transition: 'none', willChange: 'transform, opacity' },
      {
        opacity: 1,
        y: 0,
        duration: 0.6,
        stagger: 0.035,
        ease: 'power2.out',
        overwrite: 'auto',
        clearProps: 'willChange,transform,transition',
      }
    );
  }
}
