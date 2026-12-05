/* Chế độ sáng/tối + chuyển Việt/Anh. Từ điển ở i18n-en.js (khóa = câu tiếng Việt nguyên văn, giá trị = tiếng Anh).
   Trong console gõ asenseI18n.missing() để xem các câu còn thiếu bản dịch. */
(function () {
  const root = document.documentElement;
  const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const put = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
  const EN = window.ASENSE_EN || {}, RULES = window.ASENSE_EN_RULES || [];
  const norm = (s) => s.replace(/\s+/g, " ").trim();
  const SKIP = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEXTAREA"]);
  const ATTR = ["placeholder", "aria-label", "title", "alt"], ATTR_SEL = ATTR.map((a) => `[${a}]`).join(",");
  let lang = get("asense-lang") === "en" ? "en" : "vi";
  let theme = root.dataset.theme || get("asense-theme") || (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
  let tBtn, lBtn;

  function tr(s) {
    const k = norm(s);
    if (typeof EN[k] === "string") return EN[k];
    for (const [re, out] of RULES) if (re.test(k)) return k.replace(re, out);
    return null;
  }
  function walk(el, fn) {
    if (!el) return;
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => {
        const p = n.parentElement;
        if (!p || SKIP.has(p.nodeName) || p.closest('[translate="no"]')) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    for (let n = w.nextNode(); n; n = w.nextNode()) fn(n);
  }
  function doText(n) {
    if (n.__en !== undefined && n.nodeValue === n.__en) return;          // do chính ta vừa ghi
    const out = tr(n.nodeValue);
    if (out === null) return;
    n.__vi = n.nodeValue;
    n.__en = n.nodeValue.match(/^\s*/)[0] + out + n.nodeValue.match(/\s*$/)[0];
    n.nodeValue = n.__en;
  }
  function doAttrs(el) {
    const m = (el.__attrs = el.__attrs || {});
    for (const a of ATTR) {
      const v = el.getAttribute(a);
      if (!v || (m[a] && m[a].en === v)) continue;
      const out = tr(v);
      if (out !== null) { m[a] = { vi: v, en: out }; el.setAttribute(a, out); }
    }
  }
  function apply(el) {
    if (lang !== "en") return;
    if (el.nodeType === 3) return doText(el);
    if (el.nodeType !== 1) return;
    walk(el, doText);
    [el, ...el.querySelectorAll(ATTR_SEL)].forEach(doAttrs);
  }
  function restore() {
    walk(root, (n) => { if (n.__en !== undefined && n.nodeValue === n.__en) n.nodeValue = n.__vi; delete n.__en; delete n.__vi; });
    document.querySelectorAll(ATTR_SEL).forEach((el) => {
      for (const [a, m] of Object.entries(el.__attrs || {})) if (el.getAttribute(a) === m.en) el.setAttribute(a, m.vi);
      delete el.__attrs;
    });
  }
  // Nội dung do JS thêm sau (thông báo, popup bản đồ, nút Đăng xuất...) cũng được dịch
  const mo = new MutationObserver((muts) => {
    if (lang !== "en") return;
    for (const m of muts) m.type === "characterData" ? doText(m.target) : m.addedNodes.forEach(apply);
  });

  function label() {
    if (!tBtn) return;
    const isLight = theme === "light";
    tBtn.title = tBtn.ariaLabel = lang === "en" ? (isLight ? "Switch to dark mode" : "Switch to light mode")
                                                : (isLight ? "Chuyển sang chế độ tối" : "Chuyển sang chế độ sáng");
    lBtn.title = lBtn.ariaLabel = lang === "vi" ? "Chuyển sang tiếng Anh" : "Switch to Vietnamese";
  }
  function updateThemeColor() {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = theme === "light" ? "#e8f0f3" : "#06090c";
  }
  function setTheme(t) {
    theme = t; put("asense-theme", t); root.dataset.theme = t;
    updateThemeColor(); label();
  }
  function setLang(l) {
    lang = l; put("asense-lang", l); root.lang = l;
    if (l === "en") apply(root); else restore();
    label();
    document.dispatchEvent(new CustomEvent("asense:lang-change", { detail: { lang: l } }));
  }
  function mount() {
    const ul = document.querySelector(".nav-links");
    if (!ul) return;
    let li = ul.querySelector(".tools");
    if (!li) {
      li = document.createElement("li");
      li.className = "tools";
      const login = ul.querySelector(".btn-login");
      ul.insertBefore(li, login ? login.closest("li") : null);
    }
    const mk = (selector, attribute, content, fn) => {
      let button = li.querySelector(selector);
      if (!button) {
        button = document.createElement("button");
        button.type = "button";
        button.className = "tool-btn";
        button.setAttribute(attribute, "");
        button.innerHTML = content;
        li.append(button);
      }
      button.onclick = fn;
      return button;
    };
    tBtn = mk("[data-theme-toggle]", "data-theme-toggle", '<svg class="theme-icon theme-icon-sun" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="4.25"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg><svg class="theme-icon theme-icon-moon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20.2 15.25A8.5 8.5 0 0 1 8.75 3.8 8.6 8.6 0 1 0 20.2 15.25Z"/></svg>', () => setTheme(theme === "dark" ? "light" : "dark"));
    lBtn = mk("[data-language-toggle]", "data-language-toggle", "", () => setLang(lang === "vi" ? "en" : "vi"));
    label();
  }
  function syncSettings() {
    const storedLang = get("asense-lang");
    const storedTheme = get("asense-theme");
    if ((storedLang === "vi" || storedLang === "en") && storedLang !== lang) setLang(storedLang);
    if ((storedTheme === "light" || storedTheme === "dark") && storedTheme !== theme) setTheme(storedTheme);
  }
  function init() {
    root.dataset.theme = theme; root.lang = lang;
    updateThemeColor();
    mount();
    apply(root);
    mo.observe(root, { childList: true, subtree: true, characterData: true });
    window.addEventListener("pageshow", syncSettings);
    window.addEventListener("storage", (event) => {
      if (event.key === "asense-lang" || event.key === "asense-theme") syncSettings();
    });
  }
  window.asenseI18n = { setLang, setTheme, missing() {
    const s = new Set();
    walk(document.body, (n) => { const k = norm(n.nodeValue); if (/\p{L}/u.test(k) && n.__en === undefined && tr(k) === null) s.add(k); });
    console.log([...s]); return [...s];
  } };
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", init) : init();
})();
