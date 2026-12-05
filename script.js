window.asense = window.asense || {};
const ASENSE_API_BASE = window.ASENSE_API_BASE || "";

window.asense.supabaseReady = import("/script/supabase-client.js")
  .then((mod) => mod.default)
  .catch(() => null);

window.asense.api = async function api(path, options = {}) {
  const url = /^https?:\/\//i.test(path) ? path : `${ASENSE_API_BASE}${path.startsWith("/") ? path : `/${path}`}`;
  const response = await fetch(url, {
    credentials: "same-origin",
    ...options,
  });

  const contentType = response.headers.get("content-type") || "";
  let data = null;
  if (contentType.includes("application/json")) {
    data = await response.json();
  } else if (response.status !== 204) {
    const text = await response.text();
    data = text ? text : null;
  }

  if (!response.ok) {
    const detail = typeof data === "object" && data && "detail" in data ? data.detail : (typeof data === "string" ? data : `Yêu cầu thất bại (${response.status}).`);
    throw new Error(detail || `Yêu cầu thất bại (${response.status}).`);
  }
  return data;
};

window.asense.user = (async () => {
  try {
    const sb = await window.asense.supabaseReady;
    if (sb && sb.isConfigured()) {
      return await sb.getCurrentUser();
    }
    const data = await window.asense.api("/api/me", { method: "GET" });
    return data && data.user ? data.user : null;
  } catch (error) {
    return null;
  }
})();

document.documentElement.classList.add("js");

const header = document.querySelector("header");
const onScroll = () => header && header.classList.toggle("scrolled", window.scrollY > 40);
onScroll();
window.addEventListener("scroll", onScroll, { passive: true });

const toggle = document.querySelector(".nav-toggle");
const links = document.querySelector(".nav-links");
if (toggle && links) {
  toggle.addEventListener("click", () => {
    const open = links.classList.toggle("open");
    toggle.setAttribute("aria-expanded", open);
    document.documentElement.classList.toggle("menu-open", open);
    document.body.classList.toggle("menu-open", open);
  });
}

function syncPrimaryNav() {
  const nav = document.querySelector(".nav-links");
  if (!nav) return;

  const required = [
    { href: "index.html", label: "Trang chủ" },
    { href: "check.html", label: "ASENSOR" },
    { href: "map.html", label: "Bản đồ" },
    { href: "#aisense", label: "AISENSE", drawer: true },
    { href: "about.html", label: "Về chúng tôi" },
  ];
  const tools = nav.querySelector(".tools");
  const loginItem = nav.querySelector(".btn-login")?.closest("li");

  required.forEach(({ href, label, drawer }) => {
    let link = nav.querySelector(`a[href="${href}"]`);
    if (!link) {
      const item = document.createElement("li");
      item.innerHTML = `<a href="${href}"${drawer ? ' data-aisense-open' : ''}>${label}</a>`;
      if (tools) nav.insertBefore(item, tools);
      else if (loginItem) nav.insertBefore(item, loginItem);
      else nav.appendChild(item);
      link = item.querySelector("a");
    }
    if (drawer) link.setAttribute("data-aisense-open", "");
    const li = link.closest("li");
    if (li && tools && li.compareDocumentPosition(tools) & Node.DOCUMENT_POSITION_FOLLOWING) {
      nav.insertBefore(li, tools);
    }
  });

  const keep = new Set([".tools", ".btn-login", "a[href='index.html']", "a[href='check.html']", "a[href='map.html']", "a[href='#aisense']", "a[href='about.html']"]);
  [...nav.children].forEach((item) => {
    const hasKeep = item.querySelector(".tool-btn") || item.querySelector(".btn-login")
      || item.querySelector("a[href='index.html']")
      || item.querySelector("a[href='check.html']")
      || item.querySelector("a[href='map.html']")
      || item.querySelector("a[href='#aisense']")
      || item.querySelector("a[href='about.html']");
    if (!hasKeep && !item.classList.contains("tools") && !item.querySelector(".btn-login")) {
      item.remove();
    }
  });
}

syncPrimaryNav();

const formDraftPrefix = "asense:form-draft:v1:";
const draftControls = (form) => [...form.elements].filter((control) =>
  control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement || control instanceof HTMLSelectElement);
const isDraftControl = (control) => !control.disabled && !control.readOnly
  && !["checkbox", "file", "hidden", "password", "submit", "reset", "button"].includes(control.type)
  && !(control instanceof HTMLSelectElement && control.multiple);
const formDraftKey = (form) => `${formDraftPrefix}${window.location.pathname}:${form.id || [...document.forms].indexOf(form)}`;
const formFieldKey = (control, index) => control.type === "radio"
  ? `radio:${control.name}`
  : control.id || (control.name ? `${control.name}:${index}` : `field:${index}`);

function saveFormDraft(form) {
  if (form.dataset.draftDisabled === "true") return;
  const values = {};
  draftControls(form).forEach((control, index) => {
    if (!isDraftControl(control)) return;
    if (control.type === "radio") {
      if (control.checked) values[formFieldKey(control, index)] = control.value;
    } else {
      values[formFieldKey(control, index)] = control.value;
    }
  });
  try {
    const key = formDraftKey(form);
    if (Object.keys(values).length) sessionStorage.setItem(key, JSON.stringify(values));
    else sessionStorage.removeItem(key);
  } catch (error) {
    console.error("Không thể lưu bản nháp biểu mẫu:", error);
  }
}

function restoreFormDraft(form) {
  let raw;
  try {
    raw = sessionStorage.getItem(formDraftKey(form));
  } catch (error) {
    console.error("Không thể đọc bản nháp biểu mẫu:", error);
    return;
  }
  if (!raw) return;

  let values;
  try {
    values = JSON.parse(raw);
  } catch (error) {
    console.error("Bản nháp biểu mẫu không hợp lệ:", error);
    return;
  }
  if (!values || typeof values !== "object" || Array.isArray(values)) return;

  draftControls(form).forEach((control, index) => {
    if (!isDraftControl(control)) return;
    const value = values[formFieldKey(control, index)];
    if (typeof value !== "string") return;
    if (control.type === "radio") control.checked = control.value === value;
    else control.value = value;
  });
}

function clearFormDraft(form) {
  try {
    sessionStorage.removeItem(formDraftKey(form));
  } catch (error) {
    console.error("Không thể xoá bản nháp biểu mẫu:", error);
  }
}

document.querySelectorAll("form:not([data-no-draft])").forEach((form) => {
  form.addEventListener("input", () => saveFormDraft(form));
  form.addEventListener("change", () => saveFormDraft(form));
  if (form.dataset.draftManual !== "true") restoreFormDraft(form);
});
window.asenseFormDrafts = { clear: clearFormDraft, restore: restoreFormDraft };

const solutionSteps = document.querySelectorAll("[data-solution-step]");
const solutionImages = document.querySelectorAll(".solution-image");
solutionSteps.forEach((step, index) => {
  const activate = () => {
    solutionSteps.forEach((item, itemIndex) => {
      item.setAttribute("aria-pressed", String(itemIndex === index));
    });
    solutionImages.forEach((image, imageIndex) => {
      image.classList.toggle("is-active", imageIndex === index);
    });
  };
  step.addEventListener("pointerenter", activate);
  step.addEventListener("focus", activate);
  step.addEventListener("click", activate);
});

const techDiagram = document.querySelector(".tech-diagram");
if (techDiagram) {
  const techTiles = [...techDiagram.querySelectorAll(".tech-tile")];
  const techCopies = [...techDiagram.querySelectorAll(".tech-copy")];
  const route = techDiagram.querySelector(".tech-route");
  const routeLine = techDiagram.querySelector(".tech-route-line");

  const drawTechRoute = () => {
    const activeIndex = Math.max(0, techTiles.findIndex((tile) => tile.classList.contains("is-active")));
    const tile = techTiles[activeIndex];
    const panel = techDiagram.querySelector(".tech-detail");
    if (!tile || !panel || !route || !routeLine) return;

    const bounds = techDiagram.getBoundingClientRect();
    const tileBounds = tile.getBoundingClientRect();
    const panelBounds = panel.getBoundingClientRect();
    const width = bounds.width;
    const height = bounds.height;
    if (!width || !height) return;
    const panelX = panelBounds.left - bounds.left;
    const panelY = panelBounds.top + panelBounds.height / 2 - bounds.top;
    const tileRects = techTiles.map((item) => item.getBoundingClientRect());
    const lastTileRight = Math.max(...tileRects.map((rect) => rect.right));
    const tileBottom = Math.max(...tileRects.map((rect) => rect.bottom)) - bounds.top;
    const panelBelowTiles = panelBounds.top - bounds.top >= tileBottom;
    const panelRightOfTiles = panelBounds.left > lastTileRight;

    route.setAttribute("viewBox", `0 0 ${width} ${height}`);
    if (panelRightOfTiles && !panelBelowTiles) {
      const startX = tileBounds.right - bounds.left;
      const startY = tileBounds.top + tileBounds.height / 2 - bounds.top;
      const gapX = (lastTileRight + panelBounds.left) / 2 - bounds.left;
      routeLine.setAttribute("d", `M ${startX} ${startY} H ${gapX} V ${panelY} H ${panelX}`);
    } else if (panelBelowTiles && window.matchMedia("(max-width: 560px)").matches) {
      const railX = width - 6;
      const tileRight = tileBounds.right - bounds.left;
      const tileY = tileBounds.top + tileBounds.height / 2 - bounds.top;
      const panelRight = panelBounds.right - bounds.left;
      routeLine.setAttribute("d", `M ${tileRight} ${tileY} H ${railX} V ${panelY} H ${panelRight}`);
    } else if (panelBelowTiles && window.matchMedia("(max-width: 860px)").matches) {
      const railX = Math.min(10, tileBounds.width / 2);
      const startX = tileBounds.left - bounds.left + railX;
      const startY = tileBounds.bottom - bounds.top;
      const panelTop = panelBounds.top - bounds.top;
      const routeY = Math.max(startY + 18, panelTop - 12);
      routeLine.setAttribute("d", `M ${startX} ${startY} V ${routeY} H ${panelX} V ${panelTop}`);
    } else {
      const startX = tileBounds.left + tileBounds.width / 2 - bounds.left;
      const startY = tileBounds.bottom - bounds.top;
      const routeY = tileBottom + 18;
      routeLine.setAttribute("d", `M ${startX} ${startY} V ${routeY} H ${panelX + panelBounds.width / 2} V ${panelBounds.top - bounds.top}`);
    }
    const length = routeLine.getTotalLength();
    routeLine.style.strokeDasharray = String(length);
    routeLine.style.strokeDashoffset = String(length);
    techDiagram.classList.remove("has-route");
    void routeLine.getBoundingClientRect();
    routeLine.style.strokeDashoffset = "0";
    techDiagram.classList.add("has-route");
  };

  const activateTechTile = (tile) => {
    const index = techTiles.indexOf(tile);
    if (index < 0) return;
    techTiles.forEach((item, itemIndex) => {
      const active = itemIndex === index;
      item.classList.toggle("is-active", active);
      item.setAttribute("aria-pressed", String(active));
    });
    techCopies.forEach((copy, copyIndex) => {
      copy.hidden = copyIndex !== index;
    });
    techDiagram.querySelector(".tech-detail").classList.add("is-active");
    drawTechRoute();
  };

  techTiles.forEach((tile) => {
    tile.addEventListener("pointerenter", () => activateTechTile(tile));
    tile.addEventListener("focus", () => activateTechTile(tile));
    tile.addEventListener("click", () => activateTechTile(tile));
  });
  let routeResizeTimer;
  const resizeTechRoute = () => {
    clearTimeout(routeResizeTimer);
    routeResizeTimer = setTimeout(drawTechRoute, 100);
  };
  window.addEventListener("resize", resizeTechRoute, { passive: true });
  window.addEventListener("orientationchange", resizeTechRoute, { passive: true });
  if ("ResizeObserver" in window) {
    const techResizeObserver = new ResizeObserver(resizeTechRoute);
    techResizeObserver.observe(techDiagram);
    techResizeObserver.observe(techDiagram.querySelector(".tech"));
    techResizeObserver.observe(techDiagram.querySelector(".tech-detail"));
  }
  activateTechTile(techTiles.find((tile) => tile.classList.contains("is-active")) || techTiles[0]);
}

const statsChart = document.querySelector(".stats-chart");
if (statsChart) {
  const statCards = [...document.querySelectorAll(".stat-card")];
  const chartLabel = statsChart.querySelector("[data-chart-label]");
  const chartIndex = statsChart.querySelector("[data-chart-index]");
  const chartViews = [...statsChart.querySelectorAll("[data-chart-view]")];
  const pieChart = statsChart.querySelector("[data-pie-chart]");
  const pieValue = statsChart.querySelector("[data-pie-value]");
  const ratioFills = [...statsChart.querySelectorAll("[data-ratio-value]")];
  const barrierRows = [...statsChart.querySelectorAll("[data-barrier-row]")];
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let animationFrame = 0;
  let selectionVersion = 0;
  let pointerTimer = 0;

  const displayValue = (value, card) => {
    const number = Math.round(value);
    const formatted = card.dataset.statFormat === "padded" ? String(number).padStart(2, "0") : String(number);
    return `${formatted}${card.dataset.statSuffix || ""}`;
  };

  const showStat = (card) => {
    const target = Number(card.dataset.statNumber);
    if (!Number.isFinite(target)) return;
    const selectedIndex = statCards.indexOf(card);
    if (selectedIndex < 0 || selectedIndex === Number(statsChart.dataset.selectedIndex)) return;
    statsChart.dataset.selectedIndex = String(selectedIndex);
    const version = ++selectionVersion;
    statCards.forEach((item) => {
      const active = item === card;
      item.classList.toggle("is-active", active);
      item.setAttribute("aria-pressed", String(active));
    });
    chartViews.forEach((view) => view.classList.toggle("is-active", Number(view.dataset.chartView) === selectedIndex));
    chartLabel.textContent = card.querySelector("span").textContent;
    chartIndex.textContent = `${String(selectedIndex + 1).padStart(2, "0")} / ${String(statCards.length).padStart(2, "0")}`;
    statsChart.setAttribute("aria-label", `${chartLabel.textContent}: ${displayValue(target, card)}`);
    chartViews[selectedIndex].setAttribute("aria-label", `${chartLabel.textContent}: ${displayValue(target, card)}`);
    cancelAnimationFrame(animationFrame);
    statsChart.classList.remove("is-counting");
    void statsChart.offsetWidth;
    statsChart.classList.add("is-counting");
    pieValue.textContent = "0%";
    pieChart.style.setProperty("--pie-progress", "0%");
    ratioFills.forEach((fill) => {
      fill.style.width = "0%";
      fill.classList.remove("is-visible");
    });
    barrierRows.forEach((row) => { row.querySelector(".barrier-indicator i").style.width = "0%"; });
    const progressValue = (progress) => {
      const current = target * progress;
      if (selectedIndex === 0) {
        pieValue.textContent = `${Math.round(current)}%`;
        pieChart.style.setProperty("--pie-progress", `${current}%`);
      } else if (selectedIndex === 1) {
        ratioFills.forEach((fill) => {
          const scale = Number(fill.dataset.ratioScale);
          const value = Number(fill.dataset.ratioValue);
          const width = scale ? Math.min(100, value * progress / scale * 100) : 0;
          fill.style.width = `${width}%`;
          fill.classList.toggle("is-visible", width > 0);
        });
      } else {
        barrierRows.forEach((row, index) => {
          const fillProgress = Math.max(0, Math.min(1, progress * barrierRows.length - index));
          row.querySelector(".barrier-indicator i").style.width = `${fillProgress * 100}%`;
        });
      }
    };
    if (reducedMotion) {
      progressValue(1);
      statsChart.classList.remove("is-counting");
      animationFrame = 0;
      return;
    }
    progressValue(0);
    const startedAt = performance.now();
    const animate = (now) => {
      if (version !== selectionVersion) return;
      const progress = Math.min((now - startedAt) / 950, 1);
      progressValue(1 - Math.pow(1 - progress, 3));
      if (progress < 1) animationFrame = requestAnimationFrame(animate);
      else {
        statsChart.classList.remove("is-counting");
        animationFrame = 0;
      }
    };
    animationFrame = requestAnimationFrame(animate);
  };

  statCards.forEach((card) => {
    card.addEventListener("pointerenter", () => {
      clearTimeout(pointerTimer);
      pointerTimer = window.setTimeout(() => showStat(card), 90);
    });
    card.addEventListener("focus", () => {
      clearTimeout(pointerTimer);
      showStat(card);
    });
    card.addEventListener("click", () => {
      clearTimeout(pointerTimer);
      showStat(card);
    });
  });
  if ("IntersectionObserver" in window) {
    const chartObserver = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        showStat(statCards.find((card) => card.classList.contains("is-active")) || statCards[0]);
        chartObserver.disconnect();
      }
    }, { threshold: 0.25 });
    chartObserver.observe(statsChart);
  } else {
    showStat(statCards[0]);
  }
}

const items = document.querySelectorAll(".reveal");
if ("IntersectionObserver" in window) {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
  }, { threshold: 0.2 });
  items.forEach((el) => io.observe(el));
} else {
  items.forEach((el) => el.classList.add("in"));
}

function simulateGeminiResponse() {
  const input = document.getElementById("ai-input");
  const out = document.getElementById("ai-output");
  const text = document.getElementById("ai-response-text");
  if (!input || !out || !text || !input.value.trim()) return;
  text.textContent = "Đây là phản hồi mẫu. Khi tích hợp Gemini API, câu trả lời thật sẽ hiển thị ở đây.";
  out.style.display = "block";
}


(function () {
  const tl = document.querySelector(".timeline");
  if (!tl) return;

  const SPEED = 40;
  const PAUSE_MS = 1200;
  const START_DELAY = 800;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  let dir = 1;
  let pos = 0;
  let last = 0;
  let holdUntil = 0;
  let paused = false;
  let visible = false;

  tl.style.scrollSnapType = "none";

  const stop = () => { paused = true; };
  const go = () => { pos = tl.scrollLeft; paused = false; };
  tl.addEventListener("mouseenter", stop);
  tl.addEventListener("mouseleave", go);
  tl.addEventListener("touchstart", stop, { passive: true });
  tl.addEventListener("touchend", go);
  tl.addEventListener("focusin", stop);
  tl.addEventListener("focusout", go);

  tl.addEventListener("wheel", (e) => {
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    const max = tl.scrollWidth - tl.clientWidth;
    if (max <= 0) return;
    const atStart = tl.scrollLeft <= 0 && e.deltaY < 0;
    const atEnd = tl.scrollLeft >= max - 1 && e.deltaY > 0;
    if (atStart || atEnd) return;
    e.preventDefault();
    paused = true;
    tl.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 32 : 1);
    pos = tl.scrollLeft;
  }, { passive: false });

  new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) { tl.scrollLeft = 0; pos = 0; dir = 1; }
  }).observe(tl);

  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) holdUntil = performance.now() + START_DELAY;
  }, { threshold: 0.3 }).observe(tl);

  if (reduced) return;

  function tick(t) {
    const dt = last ? Math.min(t - last, 50) : 0;
    last = t;
    const max = tl.scrollWidth - tl.clientWidth;

    if (visible && !paused && max > 0 && t >= holdUntil) {
      pos += dir * SPEED * dt / 1000;
      if (pos >= max) { pos = max; dir = -1; holdUntil = t + PAUSE_MS; }
      else if (pos <= 0) { pos = 0; dir = 1; holdUntil = t + PAUSE_MS; }
      tl.scrollLeft = pos;
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();

function setupAisenseDrawer() {
    if (!document.getElementById("aisenseDrawer")) {
        const drawerHTML = `
            <div class="aisense-backdrop" id="aisenseBackdrop"></div>
            <div class="aisense-drawer" id="aisenseDrawer">
                <div class="aisense-header">
                    <h3>AISENSE Assistant</h3>
                    <button class="aisense-close" id="aisenseClose" aria-label="Đóng">&times;</button>
                </div>
                <div class="aisense-body" id="aisenseChatBody">
                    <div class="aisense-msg bot">Xin chào! Tôi là trợ lý AI của ASENSE. Tôi có thể hỗ trợ gì cho bạn về chất lượng nước, kit test hoặc các vấn đề môi trường?</div>
                </div>
                <div class="aisense-footer">
                    <form class="aisense-form" id="aisenseForm">
                        <input type="text" id="aisenseInput" placeholder="Nhập câu hỏi của bạn..." autocomplete="off" required>
                        <button type="submit">Gửi</button>
                    </form>
                </div>
            </div>
        `;
        document.body.insertAdjacentHTML("beforeend", drawerHTML);
    }

    const drawer = document.getElementById("aisenseDrawer");
    const backdrop = document.getElementById("aisenseBackdrop");
    const closeBtn = document.getElementById("aisenseClose");
    const chatForm = document.getElementById("aisenseForm");
    const input = document.getElementById("aisenseInput");
    const chatBody = document.getElementById("aisenseChatBody");

    function openDrawer(event) {
        if (event) event.preventDefault();
        if (!drawer || !backdrop || !input) return;
        drawer.classList.add("open");
        backdrop.classList.add("open");
        input.focus();
    }

    function closeDrawer() {
        if (!drawer || !backdrop) return;
        drawer.classList.remove("open");
        backdrop.classList.remove("open");
    }

    document.addEventListener("click", (event) => {
        if (!(event.target instanceof Element)) return;
        const trigger = event.target.closest("[data-aisense-open]");
        if (!trigger) return;
        openDrawer(event);
    });

    const navLinks = document.querySelectorAll(".nav-links a[href]");
    const currentPage = window.location.pathname.split("/").pop() || "index.html";

    navLinks.forEach((link) => {
        const href = (link.getAttribute("href") || "").split("?")[0].split("#")[0];
        const isCurrentPage = Boolean(href) && currentPage === href;
        link.classList.toggle("active", isCurrentPage);
        if (isCurrentPage) {
            link.setAttribute("aria-current", "page");
        } else {
            link.removeAttribute("aria-current");
        }

        const shouldOpenDrawer = href === "#aisense" || link.hasAttribute("data-aisense-open") || (!href && link.textContent.trim().toUpperCase() === "AISENSE");
        if (shouldOpenDrawer) {
            link.addEventListener("click", (event) => {
                event.preventDefault();
                openDrawer(event);
            });
        }
    });

    if (closeBtn) closeBtn.addEventListener("click", closeDrawer);
    if (backdrop) backdrop.addEventListener("click", closeDrawer);

    const aisenseHistory = [];
    if (chatForm) {
        chatForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const question = input.value.trim();
            if (!question) return;

            const userMsg = document.createElement("div");
            userMsg.className = "aisense-msg user";
            userMsg.textContent = question;
            chatBody.appendChild(userMsg);
            input.value = "";
            chatBody.scrollTop = chatBody.scrollHeight;

            const typingMsg = document.createElement("div");
            typingMsg.className = "aisense-msg bot";
            typingMsg.textContent = "Đang phân tích dữ liệu với Gemini AI...";
            chatBody.appendChild(typingMsg);
            chatBody.scrollTop = chatBody.scrollHeight;

            try {
                const res = await fetch(`${ASENSE_API_BASE}/api/aisense`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ question, history: aisenseHistory.slice(-6) })
                });

                const data = await res.json().catch(() => ({}));
                if (!res.ok) {
                    typingMsg.textContent = data.answer || data.detail || "Không thể kết nối máy chủ AISENSE.";
                } else {
                    const reply = data.answer || data.text || "Xin lỗi, AISENSE chưa có câu trả lời phù hợp.";
                    typingMsg.textContent = reply;
                    aisenseHistory.push({ role: "user", text: question }, { role: "model", text: reply });
                }
            } catch (err) {
              console.error("Lỗi chi tiết từ fetch:", err);
              typingMsg.textContent = "Hệ thống AISENSE đang chạy chế độ ngoại tuyến. Bạn vẫn có thể gửi ý kiến ở trang Báo cáo.";
            }
            chatBody.scrollTop = chatBody.scrollHeight;
        });
    }
}

document.addEventListener("DOMContentLoaded", () => {
    if (typeof emailjs !== "undefined") {
        try {
            emailjs.init({
                publicKey: "ZQsblQFxCe2bQ_E76",
            });
        } catch (e) {
            console.warn("EmailJS init warning:", e);
        }
    }

    setupAisenseDrawer();

    const fbForm = document.getElementById("fb-form");
    if (!fbForm) return;

    const msg = document.getElementById("fb-msg");
    const area = document.getElementById("fb-message");
    const count = document.getElementById("fb-count");
    const MAIL = "contact@asense.vn";
    const TYPE_LABEL = { general: "Góp ý chung", bug: "Báo lỗi", feature: "Đề xuất tính năng", water: "Nguồn nước có vấn đề" };

    function say(text, kind) {
        if (!msg) return;
        msg.className = "form-msg" + (kind ? " " + kind : "");
        msg.textContent = text;
    }

    if (area && count) {
        area.addEventListener("input", () => {
            count.textContent = `${area.value.length}/1000`;
        });
    }

    fbForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (document.getElementById("fb-hp") && document.getElementById("fb-hp").value) return;

        const payload = {
            name: document.getElementById("fb-name").value.trim(),
            contact: document.getElementById("fb-contact").value.trim(),
            type: document.getElementById("fb-type").value,
            rating: fbForm.elements.rating ? (fbForm.elements.rating.value ? Number(fbForm.elements.rating.value) : null) : null,
            message: area.value.trim(),
        };

        if (payload.message.length < 10) return say("Nội dung cần ít nhất 10 ký tự.", "err");
        if (!document.getElementById("fb-consent").checked) return say("Hãy đồng ý điều khoản trước khi gửi.", "err");

        const submitBtn = document.getElementById("fb-send");
        if (submitBtn) submitBtn.disabled = true;
        say("Đang xử lý qua AI Gemini…");

        try {
            let res = await fetch(`${ASENSE_API_BASE}/feedback-summary`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });

            if (!res.ok) throw new Error("Lỗi kết nối AI");
            const data = await res.json();
            const aiSummary = data.summary;

            if (typeof emailjs !== "undefined") {
                const templateParams = {
                    to_email: MAIL,
                    from_name: payload.name || "Ẩn danh",
                    contact_info: payload.contact || "Không có",
                    feedback_type: TYPE_LABEL[payload.type] || payload.type,
                    rating: payload.rating || "N/A",
                    message: payload.message,
                    ai_summary: aiSummary
                };
                await emailjs.send("service_asense", "template_872h4ba", templateParams);
            }

            fbForm.reset();
            window.asenseFormDrafts.clear(fbForm);
            if (count) count.textContent = "0/1000";
            say("Thành công! AI đã phân tích và gửi báo cáo về email của bạn.", "ok");
        } catch (err) {
            console.error(err);
            say("Không thể gửi ý kiến. Vui lòng kiểm tra lại kết nối.", "err");
        } finally {
            if (submitBtn) submitBtn.disabled = false;
        }
    });
});
