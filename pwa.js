"use strict";

(() => {
  const PLATFORM_KEY = "asense-platform";
  const PREVIEW_APP_KEY = "asense-preview-app";
  const DISMISS_INSTALL_KEY = "asense-install-dismissed";

  const detectedIOS = /iPad|iPhone|iPod/.test(navigator.userAgent)
    || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const detectedAndroid = /Android/i.test(navigator.userAgent);
  const detectedWindows = /Win/i.test(navigator.platform || navigator.userAgent);
  const detectedDesktop = !detectedIOS && !detectedAndroid && !/Mobile|Tablet|webOS|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
  const detectedStandalone = window.matchMedia("(display-mode: standalone)").matches
    || navigator.standalone === true;
  const isLocal = ["localhost", "127.0.0.1"].includes(window.location.hostname);
  const isEmbeddedTab = new URLSearchParams(window.location.search).get("embed_tab") === "1";
  if (isEmbeddedTab) {
    document.documentElement.classList.add("is-embedded-tab");
  }
  const reducedMotionMQ = window.matchMedia("(prefers-reduced-motion: reduce)");
  const prefersReducedMotion = () => reducedMotionMQ.matches;

  /* ==========================================================================
   * 0. APPLE FLUID-INTERFACE PHYSICS ENGINE (Interruptible Springs, Velocity
   *    Handoff, Momentum Projection & UIScrollView Rubber-Banding)
   * ======================================================================== */
  function rubberBand(offset, dimension, coefficient = 0.55) {
    if (!offset || !dimension) return 0;
    const sign = offset < 0 ? -1 : 1;
    const abs = Math.abs(offset);
    return sign * (1 - 1 / ((abs / dimension) * coefficient + 1)) * dimension;
  }

  function projectMomentum(velocityPxPerSec, decelerationRate = 0.995) {
    return (velocityPxPerSec / 1000) * decelerationRate / (1 - decelerationRate);
  }

  function createVelocityTracker(windowMs = 90) {
    const samples = [];
    return {
      reset(pos, t = performance.now()) {
        samples.length = 0;
        samples.push({ pos, t });
      },
      push(pos, t = performance.now()) {
        samples.push({ pos, t });
        const cutoff = t - windowMs;
        while (samples.length > 2 && samples[0].t < cutoff) {
          samples.shift();
        }
      },
      velocity() {
        if (samples.length < 2) return 0;
        const first = samples[0];
        const last = samples[samples.length - 1];
        const dt = (last.t - first.t) / 1000;
        if (dt <= 0.002) return 0;
        return (last.pos - first.pos) / dt;
      },
    };
  }

  /**
   * Interruptible Damped Harmonic Oscillator (Apple HIG response + dampingRatio).
   * Calling setTarget(target, velocity) mid-flight continues smoothly from the
   * exact current on-screen position and velocity without ever resetting.
   */
  function createSpring({
    initial = 0,
    response = 0.35,
    dampingRatio = 0.88,
    precision = 0.15,
    onUpdate = () => {},
    onRest = () => {},
  } = {}) {
    let value = initial;
    let target = initial;
    let velocity = 0;
    let rafId = 0;
    let lastTime = 0;
    let running = false;

    const omega = (2 * Math.PI) / Math.max(0.05, response);
    const stiffness = omega * omega;
    const damping = 2 * Math.max(0.1, dampingRatio) * omega;

    function stop() {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      running = false;
    }

    function step(now) {
      if (!lastTime) lastTime = now;
      const dt = Math.min(0.032, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      // Sub-stepped symplectic Euler for crisp, rock-solid 60/120Hz spring math
      const subSteps = 2;
      const subDt = dt / subSteps;
      for (let i = 0; i < subSteps; i += 1) {
        const force = -stiffness * (value - target) - damping * velocity;
        velocity += force * subDt;
        value += velocity * subDt;
      }

      onUpdate(value, velocity);

      if (Math.abs(target - value) <= precision && Math.abs(velocity) <= precision * 6) {
        value = target;
        velocity = 0;
        running = false;
        rafId = 0;
        onUpdate(value, 0);
        onRest(value);
        return;
      }

      rafId = requestAnimationFrame(step);
    }

    return {
      get value() { return value; },
      get target() { return target; },
      get velocity() { return velocity; },
      get isRunning() { return running; },
      snap(nextValue) {
        stop();
        value = nextValue;
        target = nextValue;
        velocity = 0;
        onUpdate(value, 0);
      },
      setTarget(nextTarget, injectedVelocity = null) {
        target = nextTarget;
        if (typeof injectedVelocity === "number" && Number.isFinite(injectedVelocity)) {
          velocity = injectedVelocity;
        }
        if (prefersReducedMotion()) {
          stop();
          value = target;
          velocity = 0;
          onUpdate(value, 0);
          onRest(value);
          return;
        }
        if (!running) {
          running = true;
          lastTime = 0;
          rafId = requestAnimationFrame(step);
        }
      },
      stop,
    };
  }

  window.asenseFluid = {
    createSpring,
    createVelocityTracker,
    rubberBand,
    projectMomentum,
    prefersReducedMotion,
  };

  /* ==========================================================================
   * 1. ADAPTIVE OS PLATFORM + STANDALONE APP MODE DETECTION
   * ======================================================================== */
  function resolvePlatform() {
    const q = new URLSearchParams(window.location.search).get("platform");
    if (q === "ios" || q === "android") {
      try { localStorage.setItem(PLATFORM_KEY, q); } catch {}
      return q;
    }
    try {
      const saved = localStorage.getItem(PLATFORM_KEY);
      if (saved === "ios" || saved === "android") return saved;
    } catch {}
    return detectedIOS ? "ios" : "android";
  }

  function resolveAppMode() {
    // Always clear any legacy localStorage flag so mobile browsers never get stuck in App Mode
    try { localStorage.removeItem(PREVIEW_APP_KEY); } catch {}
    if (detectedStandalone) return true;
    const q = new URLSearchParams(window.location.search).get("app");
    if (q === "1" || q === "true") {
      if (isLocal) {
        try { sessionStorage.setItem(PREVIEW_APP_KEY, "1"); } catch {}
      }
      return true;
    }
    if (q === "0" || q === "false") {
      try { sessionStorage.removeItem(PREVIEW_APP_KEY); } catch {}
      return false;
    }
    if (isLocal) {
      try { return sessionStorage.getItem(PREVIEW_APP_KEY) === "1"; } catch {}
    }
    return false;
  }

  let activePlatform = resolvePlatform();
  let activeAppMode = isEmbeddedTab ? true : resolveAppMode();
  let installPrompt = null;
  let popupEl = null;
  let offlineBar = null;
  let syncIOSBubbleLayout = null;
  let booted = false;

  // Keep-Alive Tab Shell state (preserves DOM, Leaflet Map, forms & scroll across tab switches)
  const hostPageName = (() => {
    const seg = (window.location.pathname || "/").split("/").filter(Boolean).pop() || "index.html";
    return seg.toLowerCase();
  })();
  let activeTabPage = hostPageName;
  let keepAliveHost = null;
  const keepAliveFrames = new Map();
  let activateBottomNavTabByPage = null;
  const TAB_PAGES = new Set(["index.html", "map.html", "check.html", "about.html"]);

  function normalizePageName(href) {
    if (!href) return "";
    try {
      const url = new URL(href, window.location.href);
      if (url.origin !== window.location.origin) return "";
      const seg = (url.pathname || "/").split("/").filter(Boolean).pop() || "index.html";
      return seg.toLowerCase();
    } catch {
      return "";
    }
  }

  function broadcastToKeepAlive(payload) {
    keepAliveFrames.forEach((frame) => {
      try { frame.contentWindow?.postMessage({ type: "asense:sync", ...payload }, window.location.origin); } catch {}
    });
  }

  function switchKeepAliveTab(targetHref) {
    if (!activeAppMode || isEmbeddedTab) return false;
    const targetPage = normalizePageName(targetHref) || "index.html";
    if (!TAB_PAGES.has(targetPage)) return false;
    activeTabPage = targetPage;

    if (activateBottomNavTabByPage) {
      activateBottomNavTabByPage(targetPage);
    }

    if (targetPage === hostPageName) {
      keepAliveFrames.forEach((f) => f.classList.remove("is-tab-visible"));
      if (appHeaderEl) {
        appHeaderEl.classList.toggle("is-compact-page", hostPageName === "map.html");
        appHeaderEl.classList.toggle("is-home-tab", hostPageName === "index.html");
      }
      syncAppHeaderContent();
      return true;
    }

    if (!keepAliveHost) {
      keepAliveHost = document.createElement("div");
      keepAliveHost.className = "pwa-keepalive-host";
      document.body.append(keepAliveHost);
    }

    let frame = keepAliveFrames.get(targetPage);
    if (!frame) {
      frame = document.createElement("iframe");
      frame.className = "pwa-keepalive-frame";
      frame.dataset.tabPage = targetPage;
      frame.setAttribute("title", targetPage);
      const url = new URL(targetPage, window.location.origin + "/");
      url.searchParams.set("embed_tab", "1");
      url.searchParams.set("app", "1");
      url.searchParams.set("platform", activePlatform);
      frame.src = url.toString();
      keepAliveHost.append(frame);
      keepAliveFrames.set(targetPage, frame);
    }

    keepAliveFrames.forEach((f, key) => {
      f.classList.toggle("is-tab-visible", key === targetPage);
    });
    if (appHeaderEl) {
      appHeaderEl.classList.toggle("is-compact-page", targetPage === "map.html");
      appHeaderEl.classList.toggle("is-home-tab", targetPage === "index.html");
    }
    syncAppHeaderContent();
    return true;
  }

  function unmountStandaloneChrome() {
    document.querySelector(".app-bottom-nav")?.remove();
    document.getElementById("asense-app-header")?.remove();
    document.getElementById("asense-ios-large-title")?.remove();
    if (keepAliveHost) {
      keepAliveHost.remove();
      keepAliveHost = null;
      keepAliveFrames.clear();
      activeTabPage = hostPageName;
    }
    appHeaderEl = null;
    largeTitleEl = null;
    syncIOSBubbleLayout = null;
  }

  function syncStandaloneChrome() {
    if (!booted || isEmbeddedTab) return;
    if (activeAppMode) {
      mountBottomNav();
      initNativeAppHeader();
      syncAppHeaderContent();
    } else {
      unmountStandaloneChrome();
    }
  }

  function syncRootClasses() {
    const root = document.documentElement;
    root.classList.remove("platform-ios", "platform-android", "is-installed-app");
    root.classList.add(`platform-${activePlatform}`);
    root.dataset.platform = activePlatform;

    root.classList.toggle("is-standalone-app", activeAppMode);
    root.dataset.appMode = activeAppMode ? "standalone" : "browser";

    document.querySelectorAll("[data-dev-platform]").forEach((btn) => {
      const on = btn.dataset.devPlatform === activePlatform;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-pressed", String(on));
    });
    const appBtn = document.querySelector("[data-dev-app-toggle]");
    if (appBtn) {
      appBtn.classList.toggle("is-active", activeAppMode);
      appBtn.setAttribute("aria-pressed", String(activeAppMode));
      appBtn.textContent = activeAppMode ? "App: ON" : "App: OFF";
    }
    syncStandaloneChrome();
    renderInstallPopup();
    broadcastToKeepAlive({ platform: activePlatform });
    if (syncIOSBubbleLayout) {
      requestAnimationFrame(() => syncIOSBubbleLayout(true));
    }
    document.dispatchEvent(new CustomEvent("asense:platform-change", {
      detail: { platform: activePlatform, standalone: activeAppMode },
    }));
  }

  syncRootClasses();

  window.asensePlatform = {
    get: () => activePlatform,
    isStandalone: () => activeAppMode,
    set: (mode) => {
      if (mode === "auto") {
        try { localStorage.removeItem(PLATFORM_KEY); } catch {}
        activePlatform = detectedIOS ? "ios" : "android";
      } else if (mode === "ios" || mode === "android") {
        try { localStorage.setItem(PLATFORM_KEY, mode); } catch {}
        activePlatform = mode;
      }
      syncRootClasses();
    },
    setAppMode: (enabled) => {
      activeAppMode = Boolean(enabled) || detectedStandalone;
      try {
        if (enabled && isLocal) sessionStorage.setItem(PREVIEW_APP_KEY, "1");
        else sessionStorage.removeItem(PREVIEW_APP_KEY);
      } catch {}
      syncRootClasses();
    },
  };

  /* ==========================================================================
   * 2. PLATFORM TOUCH FEEDBACK:
   *    - iOS: Immediate pointer-down tactile compression & rim glow
   *    - Android: Material Design 3 Ripple Wave
   * ======================================================================== */
  function initPointerFeedback() {
    const interactiveSelector = [
      ".app-bottom-nav a",
      ".btn",
      ".btn-solid",
      ".btn-outline",
      ".btn-submit",
      ".dashboard-camera",
      ".dashboard-tile",
      ".map-sheet-handle",
      ".map-dock-toggle",
      ".pwa-install-cta",
      ".pwa-pop-later",
      ".pwa-pop-close",
      "[data-studio-tab]",
      ".k-expand-trigger",
      ".tool-btn",
      ".app-hdr-btn",
    ].join(", ");

    let pressedEl = null;
    const clearPressed = () => {
      if (pressedEl) {
        pressedEl.classList.remove("ios-pressed");
        pressedEl = null;
      }
    };

    document.addEventListener("pointerdown", (e) => {
      if (!(e.target instanceof Element)) return;
      const target = e.target.closest(interactiveSelector);
      if (!target) return;

      if (activePlatform === "ios") {
        clearPressed();
        pressedEl = target;
        target.classList.add("ios-pressed");
        return;
      }

      if (activePlatform === "android") {
        const rect = target.getBoundingClientRect();
        const size = Math.max(rect.width, rect.height) * 1.45;
        const ripple = document.createElement("span");
        ripple.className = "m3-ripple";
        ripple.style.width = `${size}px`;
        ripple.style.height = `${size}px`;
        ripple.style.left = `${e.clientX - rect.left - size / 2}px`;
        ripple.style.top = `${e.clientY - rect.top - size / 2}px`;
        target.appendChild(ripple);
        window.setTimeout(() => ripple.remove(), 480);
      }
    }, { passive: true });

    window.addEventListener("pointerup", clearPressed, { passive: true });
    window.addEventListener("pointercancel", clearPressed, { passive: true });
    window.addEventListener("blur", clearPressed);
  }

  /* ==========================================================================
   * 3. STANDALONE MOBILE BOTTOM NAV (5 TABS + iOS INTERRUPTIBLE FLUID SPRING
   *    LIQUID GLASS BUBBLE & HORIZONTAL SWIPE SCRUBBING)
   * ======================================================================== */
  function currentPageName() {
    const seg = (window.location.pathname || "/").split("/").filter(Boolean).pop() || "index.html";
    return seg.toLowerCase();
  }

  function mountBottomNav() {
    if (!activeAppMode || document.querySelector(".app-bottom-nav")) return;
    {
      const page = currentPageName();
      const isAboutGroup = ["about.html", "personalized-treatment.html", "gis-data-map.html", "low-cost-product.html"].includes(page);

      const tabs = [
        {
          href: "index.html",
          label: "Trang chủ",
          active: page === "index.html" || page === "",
          icon: '<path d="m3 10.5 9-7.5 9 7.5"/><path d="M5.5 9.5v10h13v-10M9.5 19.5v-5.5h5v5.5"/>',
        },
        {
          href: "map.html",
          label: "Bản đồ",
          active: page === "map.html",
          icon: '<path d="m3 6 6-2.5L15 6l6-2.5v14.5l-6 2.5-6-2.5-6 2.5V6Z"/><path d="M9 3.5V18m6-12v14.5"/>',
        },
        {
          href: "check.html",
          label: "ASENSOR",
          active: page === "check.html",
          center: true,
          icon: '<path d="M4 8h3l1.5-2h7L17 8h3a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 20 20H4a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 4 8Z"/><circle cx="12" cy="13.5" r="3.4"/>',
        },
        {
          href: "#aisense",
          label: "Hỏi AI",
          active: false,
          aisense: true,
          icon: '<path d="M12 3v2.2m0 13.6V21M3 12h2.2m13.6 0H21M5.6 5.6l1.5 1.5m9.8 9.8 1.5 1.5m0-12.8-1.5 1.5m-9.8 9.8-1.5 1.5"/><circle cx="12" cy="12" r="4"/>',
        },
        {
          href: "about.html",
          label: "Giới thiệu",
          active: isAboutGroup,
          icon: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>',
        },
      ];

      const nav = document.createElement("nav");
      nav.className = "app-bottom-nav";
      nav.setAttribute("aria-label", "Điều hướng di động");
      let activeIdx = Math.max(0, tabs.findIndex((t) => t.active));
      nav.style.setProperty("--active-idx", String(activeIdx));

      const glassBubble = document.createElement("span");
      glassBubble.className = "ios-glass-bubble";
      glassBubble.setAttribute("aria-hidden", "true");
      nav.append(glassBubble);

      const links = [];
      const setVisualActive = (idx) => {
        activeIdx = Math.max(0, Math.min(tabs.length - 1, idx));
        nav.style.setProperty("--active-idx", String(activeIdx));
        links.forEach((l, i) => l.classList.toggle("is-active", i === activeIdx));
      };

      const getSlotWidth = () => {
        const inner = Math.max(1, nav.clientWidth - 12);
        return inner / tabs.length;
      };

      const bubbleSpring = createSpring({
        initial: 0,
        response: 0.32,
        dampingRatio: 0.90,
        precision: 0.12,
        onUpdate(x) {
          if (activePlatform !== "ios") return;
          // Pure GPU translate3d ONLY — zero scale/box-shadow/blur rasterization churn on WebKit!
          glassBubble.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0)`;
        },
      });

      const moveBubbleToIdx = (idx, velocity = null, immediate = false) => {
        setVisualActive(idx);
        const slotW = getSlotWidth();
        const targetX = activeIdx * slotW;
        if (immediate || activePlatform !== "ios") {
          bubbleSpring.snap(targetX);
        } else {
          bubbleSpring.setTarget(targetX, velocity);
        }
      };

      syncIOSBubbleLayout = (immediate = true) => {
        if (activePlatform !== "ios" || !activeAppMode) {
          glassBubble.style.transform = "";
          return;
        }
        const slotW = getSlotWidth();
        if (slotW > 1) {
          if (immediate) bubbleSpring.snap(activeIdx * slotW);
          else bubbleSpring.setTarget(activeIdx * slotW);
        }
      };

      activateBottomNavTabByPage = (pageName) => {
        const idx = tabs.findIndex((t) => t.href.toLowerCase() === pageName);
        if (idx === -1) return;
        moveBubbleToIdx(idx);
      };

      let suppressNextClick = false;
      const navigateToTab = (idx, fromSwipe = false) => {
        const tab = tabs[idx];
        const link = links[idx];
        if (!tab || !link) return;

        if (tab.aisense) {
          if (fromSwipe) link.click();
          return;
        }

        // Instant 0ms Keep-Alive Tab Switching inside Standalone App (zero re-mount!)
        if (switchKeepAliveTab(tab.href)) return;

        if (fromSwipe && !tab.active) {
          window.location.href = link.href;
        }
      };

      tabs.forEach((tab, idx) => {
        const link = document.createElement("a");
        link.href = tab.href;
        link.dataset.tabIdx = String(idx);
        link.draggable = false;
        if (tab.center) link.className = "is-center-fab";
        if (tab.aisense) link.setAttribute("data-aisense-open", "");
        if (tab.active) {
          link.classList.add("is-active");
          link.setAttribute("aria-current", "page");
        }
        link.innerHTML = `<span class="nav-ico-wrap"><svg viewBox="0 0 24 24" aria-hidden="true">${tab.icon}</svg></span><span class="nav-lbl">${tab.label}</span>`;

        // Immediate pointer-down spring preview on iOS
        link.addEventListener("pointerdown", () => {
          if (activePlatform !== "ios") return;
          moveBubbleToIdx(idx);
        }, { passive: true });

        link.addEventListener("click", (e) => {
          if (suppressNextClick) {
            e.preventDefault();
            suppressNextClick = false;
            return;
          }
          if (activePlatform === "ios") {
            moveBubbleToIdx(idx);
          } else {
            setVisualActive(idx);
          }
          if (!tab.aisense && activeAppMode && !isEmbeddedTab) {
            e.preventDefault();
            switchKeepAliveTab(tab.href);
          }
        });

        links.push(link);
        nav.append(link);
      });

      // Horizontal Swipe / Scrubbing across iOS Liquid Glass Tab Bar
      const velTracker = createVelocityTracker(85);
      let scrubState = null;

      nav.addEventListener("pointerdown", (e) => {
        if (activePlatform !== "ios" || !activeAppMode) return;
        if (e.button !== 0 && e.pointerType === "mouse") return;
        scrubState = {
          pointerId: e.pointerId,
          startX: e.clientX,
          startBubbleX: bubbleSpring.value,
          dragging: false,
        };
        velTracker.reset(e.clientX);
      });

      nav.addEventListener("pointermove", (e) => {
        if (!scrubState || e.pointerId !== scrubState.pointerId) return;
        const dx = e.clientX - scrubState.startX;
        velTracker.push(e.clientX);

        if (!scrubState.dragging && Math.abs(dx) > 6) {
          scrubState.dragging = true;
          bubbleSpring.stop();
          nav.classList.add("is-scrubbing");
          try { nav.setPointerCapture(e.pointerId); } catch {}
        }
        if (!scrubState.dragging) return;

        const slotW = getSlotWidth();
        const maxX = (tabs.length - 1) * slotW;
        let rawX = scrubState.startBubbleX + dx;
        if (rawX < 0) rawX = rubberBand(rawX, slotW * 0.85, 0.55);
        else if (rawX > maxX) rawX = maxX + rubberBand(rawX - maxX, slotW * 0.85, 0.55);

        bubbleSpring.snap(rawX);
        const hoverIdx = Math.max(0, Math.min(tabs.length - 1, Math.round(rawX / slotW)));
        setVisualActive(hoverIdx);
      });

      const endScrub = (e) => {
        if (!scrubState || e.pointerId !== scrubState.pointerId) return;
        const wasDragging = scrubState.dragging;
        const pointerId = scrubState.pointerId;
        scrubState = null;
        nav.classList.remove("is-scrubbing");
        try {
          if (nav.hasPointerCapture(pointerId)) nav.releasePointerCapture(pointerId);
        } catch {}

        if (wasDragging) {
          suppressNextClick = true;
          window.setTimeout(() => { suppressNextClick = false; }, 220);
          const vx = velTracker.velocity();
          const slotW = getSlotWidth();
          const projectedX = bubbleSpring.value + projectMomentum(vx, 0.992);
          const targetIdx = Math.max(0, Math.min(tabs.length - 1, Math.round(projectedX / slotW)));
          moveBubbleToIdx(targetIdx, vx);
          navigateToTab(targetIdx, true);
        } else {
          // Spring settle to release press compression
          bubbleSpring.setTarget(activeIdx * getSlotWidth());
        }
      };

      nav.addEventListener("pointerup", endScrub);
      nav.addEventListener("pointercancel", endScrub);
      window.addEventListener("resize", () => syncIOSBubbleLayout && syncIOSBubbleLayout(true));

      document.body.append(nav);
      requestAnimationFrame(() => syncIOSBubbleLayout && syncIOSBubbleLayout(true));
      document.dispatchEvent(new CustomEvent("asense:app-navigation-ready"));
    }
  }

  function addAppNavigation() {
    const navLinks = document.querySelector(".nav-links");
    if (navLinks) {
      const homeLink = navLinks.querySelector('a[href="index.html"]');
      if (homeLink) homeLink.textContent = "Trang chủ";
      const logo = document.querySelector(".logo");
      if (logo) logo.setAttribute("aria-label", "ASENSE - Trang chủ");
      if (!navLinks.querySelector('a[href="about.html"]')) {
        const aboutItem = document.createElement("li");
        aboutItem.innerHTML = '<a href="about.html">Về chúng tôi</a>';
        const tools = navLinks.querySelector(".tools");
        navLinks.insertBefore(aboutItem, tools);
      }
    }

    // Local Dev/Test Toolbar (ONLY visible on localhost / 127.0.0.1, never inside embedded Keep-Alive panes)
    if (isLocal && !isEmbeddedTab && !document.getElementById("dev-platform-switcher")) {
      const sw = document.createElement("div");
      sw.id = "dev-platform-switcher";
      sw.className = "dev-platform-switcher";
      sw.setAttribute("translate", "no");
      sw.setAttribute("aria-label", "Chuyển thử chế độ Web App & Hệ điều hành");
      sw.innerHTML = `
        <button type="button" data-dev-app-toggle aria-pressed="${activeAppMode}">${activeAppMode ? "App: ON" : "App: OFF"}</button>
        <span class="dev-sw-sep" aria-hidden="true"></span>
        <button type="button" data-dev-platform="ios" aria-pressed="${activePlatform === "ios"}">iOS</button>
        <button type="button" data-dev-platform="android" aria-pressed="${activePlatform === "android"}">Android</button>
      `;
      sw.addEventListener("click", (ev) => {
        const appToggle = ev.target instanceof Element ? ev.target.closest("[data-dev-app-toggle]") : null;
        if (appToggle) {
          try { sessionStorage.removeItem(DISMISS_INSTALL_KEY); } catch {}
          window.asensePlatform.setAppMode(!activeAppMode);
          return;
        }
        const platBtn = ev.target instanceof Element ? ev.target.closest("[data-dev-platform]") : null;
        if (platBtn) window.asensePlatform.set(platBtn.dataset.devPlatform);
      });
      document.body.append(sw);
      syncRootClasses();
    }
  }

  /* ==========================================================================
   * 4. BROWSER-ONLY "INSTALL ASENSE APP" POP-UP (Android native / iOS 2-step)
   * ======================================================================== */
  function isDismissed() {
    try { return sessionStorage.getItem(DISMISS_INSTALL_KEY) === "1"; } catch { return false; }
  }

  function renderInstallPopup() {
    if (!popupEl) return;
    if (activeAppMode || isDismissed()) {
      popupEl.hidden = true;
      return;
    }

    const en = document.documentElement.lang === "en";
    const isIOSView = activePlatform === "ios";
    const isDesktopView = detectedDesktop && !isIOSView && !new URLSearchParams(window.location.search).get("platform");
    const isWindowsView = isDesktopView && detectedWindows;
    const wasHidden = popupEl.hidden;
    popupEl.hidden = false;
    if (wasHidden && isIOSView && !prefersReducedMotion()) {
      popupEl.classList.remove("ios-crystallize");
      void popupEl.offsetWidth;
      popupEl.classList.add("ios-crystallize");
    }

    if (isIOSView) {
      popupEl.innerHTML = `
        <div class="pwa-pop-head">
          <img src="/img/icon-192.png" alt="" class="pwa-pop-icon">
          <div>
            <strong>${en ? "Install ASENSE App" : "Cài đặt ứng dụng ASENSE"}</strong>
            <span>${en ? "Full-screen iOS Liquid Glass experience" : "Mở toàn màn hình mượt mà như App thật"}</span>
          </div>
          <button type="button" class="pwa-pop-close" data-pwa-dismiss aria-label="${en ? "Close" : "Đóng"}">&times;</button>
        </div>
        <ol class="pwa-ios-steps">
          <li>
            <span class="pwa-step-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 15V3m0 0-4 4m4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg></span>
            <span>${en ? 'Tap the <strong>Share</strong> icon in Safari’s toolbar' : 'Bấm biểu tượng <strong>Chia sẻ (Share)</strong> ở thanh công cụ'}</span>
          </li>
          <li>
            <span class="pwa-step-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 8v8m-4-4h8"/></svg></span>
            <span>${en ? 'Select <strong>Add to Home Screen</strong> to use the full App' : 'Chọn <strong>Thêm vào màn hình chính</strong> để dùng bản App mượt mà'}</span>
          </li>
        </ol>
        <div class="pwa-pop-actions">
          <button type="button" class="pwa-pop-later" data-pwa-dismiss>${en ? "Maybe later" : "Để sau"}</button>
        </div>
      `;
    } else {
      const subtitle = isWindowsView
        ? (en ? "ASENSE Desktop App for Windows" : "Ứng dụng ASENSE cho máy tính Windows")
        : isDesktopView
          ? (en ? "ASENSE Desktop App" : "Ứng dụng ASENSE cho máy tính")
          : (en ? "Fast 60fps Android Material 3 App" : "Bản App Android siêu nhẹ, mở nhanh ngoài thực địa");

      const hint = isWindowsView
        ? (installPrompt
          ? (en ? "Install ASENSE directly on Windows for 1-click desktop launch." : "Cài trực tiếp ASENSE lên máy tính Windows để mở nhanh chỉ với 1 chạm.")
          : (en ? "Install ASENSE on Windows via the Install icon in your browser address bar (Chrome / Edge)." : "Cài ASENSE lên máy tính Windows bằng biểu tượng Cài đặt trên thanh địa chỉ Chrome / Edge."))
        : isDesktopView
          ? (en ? "Install ASENSE on your computer for fast, full-screen access." : "Cài ASENSE lên máy tính để mở nhanh toàn màn hình như phần mềm.")
          : (installPrompt
            ? (en ? "Install directly to your home screen for instant 1-tap well checks." : "Cài trực tiếp lên màn hình chính để đo nước giếng nhanh chỉ với 1 chạm.")
            : (en ? "Install ASENSE to your home screen, or open browser menu (⋮) → Install app." : "Cài ASENSE lên màn hình chính để dùng mượt như app (hoặc bấm menu ⋮ → Cài đặt ứng dụng)."));

      popupEl.innerHTML = `
        <div class="pwa-pop-head">
          <img src="/img/icon-192.png" alt="" class="pwa-pop-icon">
          <div>
            <strong>${en ? "Install ASENSE App" : "Cài đặt ứng dụng ASENSE"}</strong>
            <span>${subtitle}</span>
          </div>
          <button type="button" class="pwa-pop-close" data-pwa-dismiss aria-label="${en ? "Close" : "Đóng"}">&times;</button>
        </div>
        <p class="pwa-pop-desc">${hint}</p>
        <p class="pwa-pop-feedback" data-pwa-feedback hidden></p>
        <div class="pwa-pop-actions">
          <button type="button" class="pwa-pop-later" data-pwa-dismiss>${en ? "Maybe later" : "Để sau"}</button>
          <button type="button" class="pwa-install-cta" data-pwa-install-now>${en ? "Install now" : "Cài đặt ngay"}</button>
        </div>
      `;
    }

    popupEl.querySelectorAll("[data-pwa-dismiss]").forEach((btn) => {
      btn.addEventListener("click", () => {
        try { sessionStorage.setItem(DISMISS_INSTALL_KEY, "1"); } catch {}
        popupEl.hidden = true;
      });
    });

    const installNowBtn = popupEl.querySelector("[data-pwa-install-now]");
    if (installNowBtn) {
      installNowBtn.addEventListener("click", async () => {
        if (installPrompt) {
          installNowBtn.disabled = true;
          installPrompt.prompt();
          await installPrompt.userChoice;
          installPrompt = null;
          installNowBtn.disabled = false;
          renderInstallPopup();
        } else {
          const fb = popupEl.querySelector("[data-pwa-feedback]");
          if (fb) {
            fb.hidden = false;
            fb.textContent = isDesktopView
              ? (en
                ? "Click the Install icon (⊕) on the right side of your Chrome/Edge address bar, or open menu (⋮) → Install ASENSE."
                : "Hãy bấm biểu tượng Cài đặt (⊕) ở góc phải thanh địa chỉ Chrome/Edge, hoặc mở menu (⋮) → Cài đặt ASENSE.")
              : (en
                ? "Open your browser menu (⋮) and choose “Install app” or “Add to Home screen”."
                : "Hãy bấm biểu tượng menu (⋮) trên trình duyệt Chrome/Edge và chọn “Cài đặt ứng dụng”.");
          }
        }
      });
    }
  }

  function updateOfflineBar() {
    if (!offlineBar) return;
    const en = document.documentElement.lang === "en";
    const offline = !navigator.onLine;
    offlineBar.hidden = !offline;
    offlineBar.textContent = en
      ? "You are offline. Saved pages still work; analysis and map tiles need Internet."
      : "Bạn đang ngoại tuyến. Trang đã lưu vẫn dùng được; phân tích và bản đồ cần Internet.";
  }

  /* ==========================================================================
   * 3B. NATIVE STANDALONE APP HEADER
   *     - iOS: Large Title Navigation Header (collapses smoothly on scroll)
   *     - Android: Material Design 3 Top App Bar (tonal elevation on scroll)
   * ======================================================================== */
  const SCREEN_TITLES = {
    "index.html": { vi: "ASENSE", en: "ASENSE" },
    "check.html": { vi: "ASENSOR", en: "ASENSOR" },
    "map.html": { vi: "Bản đồ nước", en: "Water Map" },
    "about.html": { vi: "Giới thiệu", en: "About Us" },
    "profile.html": { vi: "Tài khoản", en: "Account" },
    "login.html": { vi: "Đăng nhập", en: "Sign In" },
    "register.html": { vi: "Đăng ký", en: "Sign Up" },
    "report.html": { vi: "Gửi báo cáo", en: "Report" },
    "personalized-treatment.html": { vi: "Mục tiêu 1", en: "Goal 1" },
    "gis-data-map.html": { vi: "Mục tiêu 2", en: "Goal 2" },
    "low-cost-product.html": { vi: "Mục tiêu 3", en: "Goal 3" },
  };

  let appHeaderEl = null;
  let largeTitleEl = null;

  function syncAppHeaderContent() {
    if (!appHeaderEl) return;
    const en = document.documentElement.lang === "en";
    const page = activeTabPage || currentPageName();
    const entry = SCREEN_TITLES[page] || SCREEN_TITLES["index.html"];
    const titleText = en ? entry.en : entry.vi;

    const inlineTitle = appHeaderEl.querySelector(".app-header-title");
    const isHomeTab = page === "index.html";
    appHeaderEl.classList.toggle("is-home-tab", isHomeTab);
    if (inlineTitle) {
      inlineTitle.textContent = isHomeTab ? "" : titleText;
      inlineTitle.hidden = isHomeTab;
    }

    const langBtn = appHeaderEl.querySelector("[data-app-lang]");
    if (langBtn) {
      langBtn.textContent = en ? "EN" : "VI";
      langBtn.setAttribute("aria-label", en ? "Switch to Vietnamese" : "Chuyển sang Tiếng Anh");
    }

    const webAcc = document.querySelector("header .btn-login");
    const appAcc = appHeaderEl.querySelector("[data-app-account]");
    if (appAcc && webAcc) {
      appAcc.setAttribute("href", webAcc.getAttribute("href") || "login.html");
      appAcc.setAttribute("aria-label", (webAcc.textContent || "").trim() || (en ? "Account" : "Tài khoản"));
    }
  }

  function initNativeAppHeader() {
    if (document.getElementById("asense-app-header")) return;

    const header = document.createElement("div");
    header.id = "asense-app-header";
    header.className = "native-app-header";
    header.setAttribute("role", "banner");
    header.innerHTML = `
      <div class="app-header-bar">
        <a href="index.html" class="app-header-brand" data-app-home aria-label="ASENSE - Trang chủ">
          <img class="logo-dark" src="/img/logo.png" alt="">
          <img class="logo-light" src="/img/logo-light.png" alt="">
          <span class="app-brand-word">SENSE</span>
        </a>
        <span class="app-header-title">ASENSE</span>
        <div class="app-header-actions">
          <button type="button" class="app-hdr-btn" data-app-lang>VI</button>
          <button type="button" class="app-hdr-btn app-hdr-ico" data-app-theme aria-label="Theme">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2m0 15v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2.5 12h2m15 0h2M4.9 19.1l1.4-1.4m11.4-11.4 1.4-1.4"/></svg>
          </button>
          <a href="login.html" class="app-hdr-btn app-hdr-ico" data-app-account aria-label="Tài khoản">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.5" r="3.6"/><path d="M5 19.5a7 7 0 0 1 14 0"/></svg>
          </a>
        </div>
      </div>
    `;
    document.body.prepend(header);
    appHeaderEl = header;

    header.querySelector("[data-app-home]")?.addEventListener("click", (e) => {
      if (activeAppMode && !isEmbeddedTab) {
        e.preventDefault();
        const firstTab = document.querySelector('.app-bottom-nav a[data-tab-idx="0"]');
        if (firstTab) firstTab.click();
        else switchKeepAliveTab("index.html");
      }
    });

    header.querySelector("[data-app-lang]")?.addEventListener("click", () => {
      document.querySelector("header [data-language-toggle]")?.click();
    });
    header.querySelector("[data-app-theme]")?.addEventListener("click", () => {
      document.querySelector("header [data-theme-toggle]")?.click();
      window.setTimeout(() => {
        broadcastToKeepAlive({ theme: document.documentElement.dataset.theme || "dark" });
      }, 20);
    });

    const onScroll = () => {
      const y = window.scrollY || document.documentElement.scrollTop || 0;
      const scrolled = y > 18;
      header.classList.toggle("is-scrolled", scrolled);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    syncAppHeaderContent();
  }

  /* ==========================================================================
   * 5. GLOBAL KEEP-ALIVE IN-PAGE LINK SYNC (iOS & Android Standalone App)
   *    Ensures clicking in-page CTAs like "Mở máy ảnh / Thử ngay" (check.html),
   *    "Xem bản đồ" (map.html), etc. switches the Keep-Alive tab AND syncs the
   *    Bottom Tab Bar active pill instead of replacing the Home host page!
   * ======================================================================== */
  function initKeepAliveLinkSync() {
    document.addEventListener("click", (e) => {
      if (!activeAppMode) return;
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (!(e.target instanceof Element)) return;
      const link = e.target.closest("a[href]");
      if (!link) return;
      if (link.closest(".app-bottom-nav")) return;
      if (link.hasAttribute("download") || link.target === "_blank" || link.hasAttribute("data-aisense-open")) return;

      const rawHref = link.getAttribute("href") || "";
      if (!rawHref || rawHref.startsWith("#") || rawHref.startsWith("mailto:") || rawHref.startsWith("tel:") || rawHref.startsWith("javascript:")) return;

      const targetPage = normalizePageName(link.href);
      if (!TAB_PAGES.has(targetPage)) return;

      e.preventDefault();
      if (isEmbeddedTab) {
        try {
          window.parent.postMessage({ type: "asense:navigate-tab", page: targetPage }, window.location.origin);
        } catch {}
      } else {
        switchKeepAliveTab(targetPage);
      }
    });

    if (!isEmbeddedTab) {
      window.addEventListener("message", (ev) => {
        if (ev.origin !== window.location.origin || !ev.data) return;
        if (ev.data.type === "asense:navigate-tab" && ev.data.page) {
          switchKeepAliveTab(ev.data.page);
        }
      });
    }
  }

  function bootPWA() {
    booted = true;
    initKeepAliveLinkSync();
    if (isEmbeddedTab) {
      initPointerFeedback();
      window.addEventListener("message", (ev) => {
        if (ev.origin !== window.location.origin || !ev.data || ev.data.type !== "asense:sync") return;
        if (ev.data.platform && ev.data.platform !== activePlatform) {
          activePlatform = ev.data.platform;
          syncRootClasses();
        }
        if (ev.data.theme) {
          document.documentElement.dataset.theme = ev.data.theme;
        }
        if (ev.data.lang && document.documentElement.lang !== ev.data.lang) {
          document.querySelector("header [data-language-toggle]")?.click();
        }
      });
      return;
    }

    addAppNavigation();
    syncStandaloneChrome();
    initPointerFeedback();

    popupEl = document.createElement("aside");
    popupEl.id = "asense-install-popup";
    popupEl.className = "pwa-install-popup";
    popupEl.setAttribute("role", "dialog");
    popupEl.setAttribute("aria-label", "Cài đặt ứng dụng ASENSE");
    document.body.append(popupEl);

    offlineBar = document.createElement("div");
    offlineBar.className = "pwa-offline-bar";
    offlineBar.setAttribute("role", "status");
    offlineBar.hidden = true;
    document.body.append(offlineBar);

    renderInstallPopup();
    updateOfflineBar();
  }

  function bootWhenReady() {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", bootPWA, { once: true });
    } else {
      bootPWA();
    }
  }

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    installPrompt = event;
    renderInstallPopup();
  });

  window.addEventListener("appinstalled", () => {
    installPrompt = null;
    activeAppMode = true;
    syncRootClasses();
  });

  window.addEventListener("online", updateOfflineBar);
  window.addEventListener("offline", updateOfflineBar);
  document.addEventListener("asense:lang-change", () => {
    renderInstallPopup();
    updateOfflineBar();
    syncAppHeaderContent();
    broadcastToKeepAlive({ lang: document.documentElement.lang || "vi" });
  });

  if (!window.isSecureContext || !("serviceWorker" in navigator)) {
    bootWhenReady();
    return;
  }

  navigator.serviceWorker.register("/sw.js")
    .then(bootWhenReady)
    .catch((error) => {
      console.error("Không thể đăng ký service worker ASENSE:", error);
      bootWhenReady();
    });
})();
