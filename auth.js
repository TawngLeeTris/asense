(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const registerForm = $("register-form");
  const loginForm = $("login-form");
  const error = $("error");
  const notice = $("notice");
  let currentUser = null;

  function syncAppAccount(user) {
    const link = document.querySelector("[data-app-account]");
    if (!link) return;
    const english = document.documentElement.lang === "en";
    link.href = user ? "/html/profile.html" : "/html/login.html";
    link.setAttribute("aria-label", user
      ? (english ? "Account" : "Tài khoản")
      : (english ? "Sign in" : "Đăng nhập"));
    link.querySelector("span").textContent = user
      ? (english ? "Account" : "Tài khoản")
      : (english ? "Sign in" : "Đăng nhập");
    link.removeAttribute("aria-current");
    const currentPath = window.location.pathname;
    if ((!user && currentPath === "/html/login.html")
      || (user && currentPath === "/html/profile.html")) {
      link.setAttribute("aria-current", "page");
    }
  }

  document.addEventListener("asense:app-navigation-ready", () => syncAppAccount(currentUser));

  async function request(path, method, payload) {
    const options = { method, credentials: "same-origin" };
    if (payload !== undefined) {
      options.headers = { "Content-Type": "application/json" };
      options.body = JSON.stringify(payload);
    }
    const response = await fetch(`/api/${path}`, options);
    let data;
    try {
      data = await response.json();
    } catch {
      throw new Error(`Máy chủ trả về phản hồi không hợp lệ (HTTP ${response.status}).`);
    }
    if (!response.ok) {
      throw new Error(data.detail || `Yêu cầu thất bại (HTTP ${response.status}).`);
    }
    return data;
  }

  function showError(message) {
    if (!error) return;
    error.textContent = message;
  }

  function setBusy(form, busy) {
    const button = form.querySelector('button[type="submit"]');
    if (button) button.disabled = busy;
  }

  function showMenuError(menu, message) {
    let status = menu.querySelector(".user-menu-status");
    if (!status) {
      status = document.createElement("span");
      status.className = "user-menu-status";
      status.setAttribute("role", "status");
      menu.append(status);
    }
    status.textContent = message;
  }

  function mountAccount(user) {
    currentUser = user || null;
    syncAppAccount(currentUser);
    const loginLink = document.querySelector(".nav-links .btn-login");
    if (!loginLink || !user || loginLink.closest(".has-menu")) return;

    const item = document.createElement("li");
    item.className = "has-menu";
    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "btn-login is-user";
    const userName = document.createElement("span");
    userName.className = "user-name";
    userName.setAttribute("translate", "no");
    userName.textContent = user.name;
    trigger.append(userName);
    trigger.setAttribute("aria-haspopup", "true");
    trigger.setAttribute("aria-expanded", "false");

    const menu = document.createElement("div");
    menu.className = "user-menu";
    const profileLink = document.createElement("a");
    profileLink.href = "/html/profile.html";
    profileLink.textContent = "Hồ sơ";
    const logoutButton = document.createElement("button");
    logoutButton.type = "button";
    logoutButton.textContent = "Đăng xuất";
    menu.append(profileLink, logoutButton);
    item.append(trigger, menu);
    loginLink.closest("li").replaceWith(item);

    trigger.addEventListener("click", () => {
      const open = item.classList.toggle("open");
      trigger.setAttribute("aria-expanded", String(open));
    });
    item.addEventListener("mouseenter", () => {
      item.classList.add("open");
      trigger.setAttribute("aria-expanded", "true");
    });
    item.addEventListener("mouseleave", () => {
      item.classList.remove("open");
      trigger.setAttribute("aria-expanded", "false");
    });
    item.addEventListener("focusout", (event) => {
      if (!item.contains(event.relatedTarget)) {
        item.classList.remove("open");
        trigger.setAttribute("aria-expanded", "false");
      }
    });
    document.addEventListener("click", (event) => {
      if (!item.contains(event.target)) {
        item.classList.remove("open");
        trigger.setAttribute("aria-expanded", "false");
      }
    });
    item.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        item.classList.remove("open");
        trigger.setAttribute("aria-expanded", "false");
        trigger.focus();
      }
    });
    logoutButton.addEventListener("click", async () => {
      logoutButton.disabled = true;
      try {
        const sb = await window.asense?.supabaseReady;
        if (sb && sb.isConfigured()) {
          await sb.signOut();
        } else {
          await request("logout", "POST");
        }
        window.location.assign("/html/login.html?logged_out=1");
      } catch (err) {
        showMenuError(menu, err instanceof Error ? err.message : "Không thể đăng xuất. Vui lòng thử lại.");
      } finally {
        logoutButton.disabled = false;
      }
    });
  }

  async function initAccount() {
    if (!document.querySelector(".nav-links .btn-login")) return;
    try {
      const sb = await window.asense?.supabaseReady;
      const user = (sb && sb.isConfigured())
        ? await sb.getCurrentUser()
        : (await request("me", "GET")).user;
      currentUser = user || null;
      syncAppAccount(currentUser);
      mountAccount(user);
    } catch (err) {
      console.error("Không thể kiểm tra trạng thái đăng nhập:", err);
    }
  }

  async function renderProfileHistory(sb) {
    const listEl = $("profile-history-list");
    if (!listEl || !sb || !sb.isConfigured()) return;
    try {
      const tests = await sb.getWaterTests();
      if (!tests.length) {
        listEl.innerHTML = '<p class="hint">Chưa có lịch sử kiểm tra nước giếng nào được lưu.</p>';
        return;
      }
      listEl.replaceChildren(...tests.slice(0, 12).map((t) => {
        const row = document.createElement("div");
        row.className = "history-row";
        row.style.cssText = "padding:10px 12px;border:1px solid rgba(123,227,238,0.18);border-radius:10px;margin-bottom:8px;display:flex;justify-content:space-between;gap:12px;align-items:center;";
        const left = document.createElement("div");
        const title = document.createElement("strong");
        title.textContent = t.name;
        const meta = document.createElement("div");
        meta.className = "hint";
        meta.textContent = `Asen: ${t.as_ppb ?? "—"} µg/L · Sắt: ${t.fe_mgl ?? "—"} mg/L · ${new Date(t.updated_at * 1000).toLocaleDateString("vi-VN")}`;
        left.append(title, meta);
        const badge = document.createElement("span");
        badge.textContent = t.verdict === "red" ? "Nguy cơ cao" : t.verdict === "amber" ? "Cảnh báo" : t.verdict === "green" ? "An toàn WHO" : "Chưa phân loại";
        badge.style.cssText = "font-size:0.8rem;padding:4px 10px;border-radius:999px;background:rgba(47,208,224,0.14);color:#7be3ee;white-space:nowrap;";
        row.append(left, badge);
        return row;
      }));
    } catch {
      listEl.innerHTML = '<p class="hint">Không tải được lịch sử đo.</p>';
    }
  }

  async function initProfile() {
    const form = $("profile-form");
    if (!form) return;
    const status = $("profile-status");
    const setStatus = (message, kind) => {
      status.textContent = message;
      status.className = "form-msg" + (kind ? ` ${kind}` : "");
    };

    const sb = await window.asense?.supabaseReady;
    let user;
    try {
      user = (sb && sb.isConfigured())
        ? await sb.getCurrentUser()
        : (await request("me", "GET")).user;
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Không thể tải hồ sơ.", "err");
      return;
    }
    if (!user) {
      window.location.replace("/html/login.html");
      return;
    }
    $("profile-name").value = user.name;
    $("profile-email").value = user.email;
    window.asenseFormDrafts?.restore(form);
    renderProfileHistory(sb);

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      setStatus("", "");
      setBusy(form, true);
      try {
        const nextName = $("profile-name").value.trim();
        const result = (sb && sb.isConfigured())
          ? await sb.updateProfile({ name: nextName })
          : await request("profile", "PUT", { name: nextName });
        $("profile-name").value = result.user.name;
        const userName = document.querySelector(".nav-links .btn-login.is-user .user-name");
        if (userName) userName.textContent = result.user.name;
        window.asenseFormDrafts?.clear(form);
        setStatus("Đã cập nhật hồ sơ.", "ok");
      } catch (err) {
        setStatus(err instanceof Error ? err.message : "Không thể cập nhật hồ sơ.", "err");
      } finally {
        setBusy(form, false);
      }
    });
  }

  if (registerForm) {
    registerForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      showError("");

      const name = $("name").value.trim();
      const email = $("email").value.trim();
      const password = $("password").value;
      const confirm = $("confirm").value;
      if (password !== confirm) {
        showError("Hai mật khẩu chưa khớp.");
        return;
      }

      setBusy(registerForm, true);
      try {
        const sb = await window.asense?.supabaseReady;
        if (sb && sb.isConfigured()) {
          await sb.signUp({ name, email, password });
        } else {
          await request("register", "POST", { name, email, password });
        }
        window.asenseFormDrafts?.clear(registerForm);
        window.location.assign("/html/login.html?registered=1");
      } catch (err) {
        showError(err instanceof Error ? err.message : "Không thể đăng ký. Vui lòng thử lại.");
      } finally {
        setBusy(registerForm, false);
      }
    });
  }

  if (loginForm) {
    if (new URLSearchParams(window.location.search).get("registered") === "1" && notice) {
      notice.textContent = "Đăng ký thành công! Hãy kiểm tra email xác nhận (nếu bật) hoặc đăng nhập để tiếp tục.";
    }
    if (new URLSearchParams(window.location.search).get("logged_out") === "1" && notice) {
      notice.textContent = "Bạn đã đăng xuất thành công.";
    }

    loginForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      showError("");

      const email = $("email").value.trim();
      const password = $("password").value;
      setBusy(loginForm, true);
      try {
        const sb = await window.asense?.supabaseReady;
        if (sb && sb.isConfigured()) {
          await sb.signIn({ email, password });
        } else {
          await request("login", "POST", { email, password });
        }
        window.asenseFormDrafts?.clear(loginForm);
        window.location.assign("/html/index.html");
      } catch (err) {
        showError(err instanceof Error ? err.message : "Không thể đăng nhập. Vui lòng thử lại.");
      } finally {
        setBusy(loginForm, false);
      }
    });
  }

  initAccount();
  initProfile();
})();
