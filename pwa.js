"use strict";

(() => {
  const PLATFORM_KEY = "asense-platform";
  const detectedIOS = /iPad|iPhone|iPod/.test(navigator.userAgent)
    || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isStandalone = window.matchMedia("(display-mode: standalone)").matches
    || navigator.standalone === true;
  if (isStandalone) document.documentElement.classList.add("is-installed-app");

  /* ==========================================================================
   * 1. ADAPTIVE OS PLATFORM DETECTION (platform-ios vs platform-android)
   * ======================================================================== */
  function resolvePlatform() {
    const params = new URLSearchParams(window.location.search);
    const q = params.get("platform");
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

  let activePlatform = resolvePlatform();

  function applyPlatform(mode) {
    activePlatform = mode === "ios" ? "ios" : "android";
    const root = document.documentElement;
    root.classList.remove("platform-ios", "platform-android");
    root.classList.add(`platform-${activePlatform}`);
    root.dataset.platform = activePlatform;
    document.querySelectorAll("[data-dev-platform]").forEach((btn) => {
      const active = btn.dataset.devPlatform === activePlatform;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
  }

  applyPlatform(activePlatform);

  window.asensePlatform = {
    get: () => activePlatform,
    set: (mode) => {
      if (mode === "auto") {
        try { localStorage.removeItem(PLATFORM_KEY); } catch {}
        applyPlatform(detectedIOS ? "ios" : "android");
      } else if (mode === "ios" || mode === "android") {
        try { localStorage.setItem(PLATFORM_KEY, mode); } catch {}
        applyPlatform(mode);
      }
    },
  };

  /* ==========================================================================
   * 2. MATERIAL 3 RIPPLE EFFECT (Android only — lightweight 60fps)
   * ======================================================================== */
  function initMaterialRipple() {
    const selector = ".app-bottom-nav a, .btn-solid, .btn-outline, .btn-submit, .dashboard-camera, .dashboard-tile, .map-sheet-handle";
    document.addEventListener("pointerdown", (e) => {
      if (activePlatform !== "android") return;
      if (!(e.target instanceof Element)) return;
      const target = e.target.closest(selector);
      if (!target) return;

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
    }, { passive: true });
  }

  /* ==========================================================================
   * 3. 5-TAB MOBILE BOTTOM NAVIGATION BAR (< 768px) + LOCAL DEV SWITCHER
   * ======================================================================== */
  let installPrompt = null;
  let notice;
  let message;
  let installButton;

  function currentPageName() {
    const seg = (window.location.pathname || "/").split("/").filter(Boolean).pop() || "index.html";
    return seg.toLowerCase();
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

    if (document.querySelector(".app-bottom-nav")) return;

    const page = currentPageName();
    const isAboutGroup = ["about.html", "personalized-treatment.html", "gis-data-map.html", "low-cost-product.html"].includes(page);

    // 5 Farmer-Focused Tabs — ASENSOR prominently centered as the primary thumb action!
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
    const initialActiveIdx = Math.max(0, tabs.findIndex((t) => t.active));
    nav.style.setProperty("--active-idx", String(initialActiveIdx));

    // iOS Spring Sliding Liquid Glass Bubble behind the active tab
    const glassBubble = document.createElement("span");
    glassBubble.className = "ios-glass-bubble";
    glassBubble.setAttribute("aria-hidden", "true");
    nav.append(glassBubble);

    const links = [];
    tabs.forEach((tab, idx) => {
      const link = document.createElement("a");
      link.href = tab.href;
      link.dataset.tabIdx = String(idx);
      if (tab.center) link.className = "is-center-fab";
      if (tab.aisense) link.setAttribute("data-aisense-open", "");
      if (tab.active) {
        link.classList.add("is-active");
        link.setAttribute("aria-current", "page");
      }
      link.innerHTML = `<span class="nav-ico-wrap"><svg viewBox="0 0 24 24" aria-hidden="true">${tab.icon}</svg></span><span class="nav-lbl">${tab.label}</span>`;
      link.addEventListener("click", () => {
        nav.style.setProperty("--active-idx", String(idx));
        links.forEach((l, i) => l.classList.toggle("is-active", i === idx));
      });
      links.push(link);
      nav.append(link);
    });
    document.body.append(nav);
    document.dispatchEvent(new CustomEvent("asense:app-navigation-ready"));

    // Local Dev/Test Platform Switcher (ONLY visible on localhost / 127.0.0.1 for easy iOS vs Android QA!)
    const isLocal = ["localhost", "127.0.0.1"].includes(window.location.hostname);
    if (isLocal && !document.getElementById("dev-platform-switcher")) {
      const sw = document.createElement("div");
      sw.id = "dev-platform-switcher";
      sw.className = "dev-platform-switcher";
      sw.setAttribute("translate", "no");
      sw.setAttribute("aria-label", "Chuyển thử giao diện iOS / Android");
      sw.innerHTML = `
        <button type="button" data-dev-platform="ios" aria-pressed="${activePlatform === "ios"}">iOS</button>
        <button type="button" data-dev-platform="android" aria-pressed="${activePlatform === "android"}">Android</button>
      `;
      sw.addEventListener("click", (ev) => {
        const btn = ev.target instanceof Element ? ev.target.closest("[data-dev-platform]") : null;
        if (btn) window.asensePlatform.set(btn.dataset.devPlatform);
      });
      document.body.append(sw);
      applyPlatform(activePlatform);
    }
  }

  function updateNotice() {
    if (!notice) return;
    const english = document.documentElement.lang === "en";
    const offline = !navigator.onLine;
    const show = offline || !window.isSecureContext || Boolean(installPrompt) || (detectedIOS && !isStandalone);
    notice.hidden = !show;
    installButton.hidden = !window.isSecureContext || isStandalone || (!installPrompt && !detectedIOS);

    if (!window.isSecureContext) {
      message.textContent = english
        ? "Installing ASENSE requires HTTPS (or localhost during development)."
        : "Cài đặt ứng dụng cần HTTPS (hoặc localhost khi phát triển).";
    } else if (offline) {
      message.textContent = english
        ? "You are offline. Saved pages still work; analysis, data submission, and map tiles need an Internet connection."
        : "Bạn đang ngoại tuyến. Trang đã lưu vẫn dùng được; phân tích, gửi dữ liệu và bản đồ cần kết nối Internet.";
    } else if (installPrompt) {
      message.textContent = english
        ? "Install ASENSE on your home screen to open it like an app."
        : "Cài ASENSE lên màn hình chính để mở như một ứng dụng.";
    } else if (detectedIOS && !isStandalone) {
      message.textContent = english
        ? "To install ASENSE on iPhone/iPad, tap Share, then Add to Home Screen."
        : "Để cài ASENSE trên iPhone/iPad: chạm Chia sẻ rồi chọn Thêm vào Màn hình chính.";
    } else {
      message.textContent = "";
    }
    installButton.textContent = english ? "Install app" : "Cài ứng dụng";
  }

  function createNotice() {
    addAppNavigation();
    initMaterialRipple();
    notice = document.createElement("aside");
    notice.className = "pwa-notice";
    notice.setAttribute("role", "status");
    notice.setAttribute("aria-live", "polite");

    message = document.createElement("span");
    message.className = "pwa-notice-message";
    installButton = document.createElement("button");
    installButton.className = "pwa-install-button";
    installButton.type = "button";
    installButton.textContent = "Cài ứng dụng";
    installButton.addEventListener("click", async () => {
      if (!installPrompt) return;
      installButton.disabled = true;
      installPrompt.prompt();
      await installPrompt.userChoice;
      installPrompt = null;
      installButton.disabled = false;
      updateNotice();
    });

    notice.append(message, installButton);
    document.body.append(notice);
    updateNotice();
  }

  function createNoticeWhenReady() {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", createNotice, { once: true });
    } else {
      createNotice();
    }
  }

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    installPrompt = event;
    if (notice) updateNotice();
  });

  window.addEventListener("appinstalled", () => {
    installPrompt = null;
    if (notice) updateNotice();
  });

  window.addEventListener("online", updateNotice);
  window.addEventListener("offline", updateNotice);
  new MutationObserver(updateNotice).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["lang"],
  });

  if (!window.isSecureContext || !("serviceWorker" in navigator)) {
    createNoticeWhenReady();
    return;
  }

  navigator.serviceWorker.register("/sw.js")
    .then(createNoticeWhenReady)
    .catch((error) => {
      console.error("Không thể đăng ký service worker ASENSE:", error);
      createNoticeWhenReady();
    });
})();
