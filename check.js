(function () {
  const { api, user: userP } = window.asense;
  const $ = (id) => document.getElementById(id);
  const LABEL = { red: "Nguy cơ cao", amber: "Chưa chắc chắn", green: "Nguy cơ thấp" };
  let lastResult = null, me = null;
  const showError = (m) => { $("error").textContent = m; };

  function drawPreview(file, roi) {
    const img = new Image();
    img.onload = () => {
      const c = $("preview"), scale = Math.min(1, 720 / img.width);
      c.width = img.width * scale; c.height = img.height * scale; c.style.display = "block";
      const ctx = c.getContext("2d");
      ctx.drawImage(img, 0, 0, c.width, c.height);
      ctx.lineWidth = 3; ctx.font = "16px system-ui"; ctx.fillStyle = "#fff"; ctx.strokeStyle = "#fff";
      for (const [name, [x1, y1, x2, y2]] of Object.entries(roi || {})) {
        ctx.strokeRect(x1 * c.width, y1 * c.height, (x2 - x1) * c.width, (y2 - y1) * c.height);
        ctx.fillText(name, x1 * c.width, y1 * c.height - 6);
      }
      URL.revokeObjectURL(img.src);
    };
    img.src = URL.createObjectURL(file);
  }

  function render(r) {
    const box = $("result");
    box.className = r.level; box.style.display = "block";
    $("verdict").textContent = LABEL[r.level] || r.level;
    $("as").textContent = `${r.as_ppb} µg/L`;
    $("fe").textContent = `${r.fe_mgl} mg/L`;
    $("p").textContent = `${Math.round(r.p_as_exceed * 100)}%`;
    $("advice").replaceChildren(...r.advice.map((t) => Object.assign(document.createElement("li"), { textContent: t })));
    $("explain-text").textContent = "";
  }

  async function call(path, options) {
    let res;
    try { res = await fetch(path, options); } catch {
      throw new Error(navigator.onLine
        ? "Không kết nối được máy chủ."
        : "Bạn đang ngoại tuyến. Phân tích ảnh cần kết nối Internet.");
    }
    let data = {}; try { data = await res.json(); } catch {}
    if (res.status === 404 || res.status === 405) throw new Error(`Máy chủ chưa có chức năng ${path}.`);
    if (!res.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Có lỗi xảy ra.");
    return data;
  }

  $("photo").addEventListener("change", () => {
    const f = $("photo").files[0];
    if (!f) return;
    drawPreview(f, null);
    try { $("s-photo").files = $("photo").files; $("s-info").textContent = f.name; } catch {}
  });

  $("run").addEventListener("click", async () => {
    const file = $("photo").files[0];
    if (!file) return showError("Chọn một ảnh kit trước.");
    showError(""); $("run").disabled = true;
    try {
      const body = new FormData();
      body.append("image", await shrink(file), "kit.jpg");
      body.append("prior_median", $("prior").value || "5");
      for (const [k, id] of [["lat", "a-lat"], ["lng", "a-lng"], ["depth_m", "a-depth"], ["po4_mgl", "a-po4"], ["pin_name", "a-pin"]]) {
        const v = $(id).value.trim(); if (v) body.append(k, v);
      }
      lastResult = await call("/api/analyze", { method: "POST", body });
      if (!$("s-lat").value && $("a-lat").value) { $("s-lat").value = $("a-lat").value; $("s-lng").value = $("a-lng").value; }
      if (!$("s-depth").value && $("a-depth").value) $("s-depth").value = $("a-depth").value;
      render(lastResult);
      drawPreview(file, lastResult.roi);
    } catch (e) { showError(e.message); }
    finally { $("run").disabled = false; }
  });

  $("explain").addEventListener("click", async () => {
    if (!lastResult) return;
    $("explain").disabled = true; $("explain-text").textContent = "Đang soạn lời giải thích với Gemini AI…";
    try {
      const out = await call("/api/aisense", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(lastResult) });
      $("explain-text").textContent = out.text || out.answer || "";
    } catch (e) { $("explain-text").textContent = ""; showError(e.message); }
    finally { $("explain").disabled = false; }
  });

  $("a-geo").addEventListener("click", () => {
    if (!navigator.geolocation) return showError("Trình duyệt không hỗ trợ định vị.");
    navigator.geolocation.getCurrentPosition((p) => {
      $("a-lat").value = p.coords.latitude.toFixed(6); $("a-lng").value = p.coords.longitude.toFixed(6);
    }, () => showError("Không lấy được vị trí."), { timeout: 10000 });
  });

  // ---------- Thu thập ảnh ----------
  const msg = (t, k) => { const e = $("s-status"); e.textContent = t; e.className = "status" + (k ? " " + k : ""); };

  // Thu nhỏ ảnh (tối đa 1600px) để gửi nhanh và tiết kiệm database; cũng bỏ dữ liệu EXIF/GPS trong ảnh
  async function shrink(file) {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
      const s = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
      const c = document.createElement("canvas");
      c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
      c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
      return (await new Promise((r) => c.toBlob(r, "image/jpeg", 0.9))) || file;
    } catch { return file; }
  }

  $("s-photo").addEventListener("change", () => {
    const f = $("s-photo").files[0];
    $("s-info").textContent = f ? `${f.name} (${(f.size / 1048576).toFixed(1)} MB)` : "";
  });

  $("s-geo").addEventListener("click", () => {
    if (!navigator.geolocation) return msg("Trình duyệt không hỗ trợ định vị.", "err");
    msg("Đang lấy vị trí…");
    navigator.geolocation.getCurrentPosition((p) => {
      $("s-lat").value = p.coords.latitude.toFixed(6); $("s-lng").value = p.coords.longitude.toFixed(6);
      msg("Đã lấy vị trí hiện tại.", "ok");
    }, () => msg("Không lấy được vị trí. Hãy cho phép truy cập vị trí hoặc nhập tay.", "err"), { timeout: 10000 });
  });

  userP.then((u) => { me = u; if (!u) { $("s-login").hidden = false; $("s-submit").disabled = true; } });

  $("sample-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!me) return msg("Bạn cần đăng nhập để gửi ảnh.", "err");
    const file = $("s-photo").files[0];
    if (!file) return msg("Hãy chọn một ảnh.", "err");
    if (!$("s-consent").checked) return msg("Bạn cần đồng ý cho phép lưu dữ liệu.", "err");
    $("s-submit").disabled = true; msg("Đang gửi ảnh…");
    try {
      const shrunk = await shrink(file);
      const sb = await window.asense?.supabaseReady;
      const meta = {};
      for (const [k, id] of [["label", "s-label"], ["lat", "s-lat"], ["lng", "s-lng"], ["as_ppb", "s-as"], ["fe_mgl", "s-fe"], ["depth_m", "s-depth"], ["phone_model", "s-phone"], ["lighting", "s-light"], ["kit_lot", "s-lot"]]) {
        const v = $(id).value.trim(); if (v) meta[k] = v;
      }
      if (sb && sb.isConfigured()) {
        await sb.uploadSampleContribution(shrunk, meta);
      } else {
        const fd = new FormData();
        fd.append("image", shrunk, "kit.jpg");
        fd.append("consent", "1");
        Object.entries(meta).forEach(([k, v]) => fd.append(k, v));
        await api("/api/samples", { method: "POST", body: fd });
      }
      $("sample-form").reset();
      window.asenseFormDrafts?.clear($("sample-form"));
      $("s-info").textContent = "";
      msg("Cảm ơn bạn! Ảnh mẫu đã được lưu lên Supabase.", "ok");
    } catch (ex) { msg(ex.message, "err"); }
    finally { $("s-submit").disabled = !me; }
  });
})();
