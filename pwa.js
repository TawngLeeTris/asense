"use strict";

(() => {
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent)
    || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isStandalone = window.matchMedia("(display-mode: standalone)").matches
    || navigator.standalone === true;
  if (isStandalone) document.documentElement.classList.add("is-installed-app");
  let installPrompt = null;
  let notice;
  let message;
  let installButton;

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

    if (!isStandalone) return;
    if (document.querySelector(".app-bottom-nav")) return;

    const tabs = [
      {
        href: "/html/index.html",
        label: "Trang chủ",
        path: "/html/index.html",
        icon: '<path d="m3 10 9-7 9 7"/><path d="M5 9v11h14V9M9 20v-6h6v6"/>',
      },
      {
        href: "/html/check.html",
        label: "ASENSOR",
        path: "/html/check.html",
        icon: '<path d="M9 3h6l1.5 2H20a1.5 1.5 0 0 1 1.5 1.5v11A1.5 1.5 0 0 1 20 19H4a1.5 1.5 0 0 1-1.5-1.5v-11A1.5 1.5 0 0 1 4 5h3.5L9 3Z"/><path d="M12 8v7m-3.5-3.5h7"/>',
      },
      {
        href: "/html/map.html",
        label: "Bản đồ",
        path: "/html/map.html",
        icon: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Z"/><path d="M9 3v15m6-12v15"/><circle cx="15" cy="8" r="2"/>',
      },
      {
        href: "#aisense",
        label: "AISENSE",
        path: "#aisense",
        icon: '<path d="M12 3v2m0 14v2M3 12h2m14 0h2M5.64 5.64l1.42 1.42m9.88 9.88 1.42 1.42m0-12.72-1.42 1.42m-9.88 9.88-1.42 1.42"/><circle cx="12" cy="12" r="5"/>',
      },
      {
        href: "/html/about.html",
        label: "Về chúng tôi",
        path: "/html/about.html",
        icon: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>',
      },
      {
        href: "/html/login.html",
        label: "Đăng nhập",
        path: "/html/login.html",
        icon: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/>',
      },
    ];
    const nav = document.createElement("nav");
    nav.className = "app-bottom-nav";
    nav.setAttribute("aria-label", "Điều hướng chính");
    const currentPath = window.location.pathname;
    tabs.forEach((tab) => {
      const link = document.createElement("a");
      link.href = tab.href;
      if (tab.label === "AISENSE") link.setAttribute("data-aisense-open", "");
      if (tab.label === "Đăng nhập") link.setAttribute("data-app-account", "");
      link.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${tab.icon}</svg><span>${tab.label}</span>`;
      if (currentPath === tab.path) link.setAttribute("aria-current", "page");
      nav.append(link);
    });
    document.body.append(nav);
    document.dispatchEvent(new CustomEvent("asense:app-navigation-ready"));
  }

  function updateNotice() {
    if (!notice) return;
    const english = document.documentElement.lang === "en";
    const offline = !navigator.onLine;
    const show = offline || !window.isSecureContext || Boolean(installPrompt) || (isIOS && !isStandalone);
    notice.hidden = !show;
    installButton.hidden = !window.isSecureContext || isStandalone || (!installPrompt && !isIOS);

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
    } else if (isIOS && !isStandalone) {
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
