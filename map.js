(function () {
  const { api, user: userP } = window.asense;
  const $ = (id) => document.getElementById(id);
  const msg = (t, k) => { const e = $("map-status"); e.textContent = t; e.className = "status" + (k ? " " + k : ""); };
  if (typeof L === "undefined") return msg("Không tải được thư viện bản đồ. Kiểm tra kết nối mạng.", "err");

  // µg/L: 10 = ngưỡng khuyến nghị của WHO; 5 = mức cảnh báo sớm (tự đặt). Điểm có kết quả phân tích ảnh dùng verdict của mô hình.
  const LIMIT = 10, WARN = 5;
  const COLOR = { red: "#ff5a4f", amber: "#ffb020", green: "#35d07f", gray: "#8a9aa3" };
  const level = (p) => p.verdict || (p.as_ppb == null ? "gray" : p.as_ppb > LIMIT ? "red" : p.as_ppb >= WARN ? "amber" : "green");
  const fmt = (v, u) => (v == null ? "—" : `${v} ${u}`);
  const h = (tag, props, ...kids) => { const e = document.createElement(tag); Object.assign(e, props); e.append(...kids); return e; };
  const F = { id: $("p-id"), name: $("p-name"), lat: $("p-lat"), lng: $("p-lng"), as: $("p-as"), fe: $("p-fe"), note: $("p-note") };
  const err = (t) => { $("p-error").textContent = t; };

  const map = L.map("map").setView([10.2, 105.6], 8);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map);
  const grid = L.layerGroup().addTo(map);    // ô lưới ẩn danh (ai cũng thấy)
  const layer = L.layerGroup().addTo(map);   // điểm của tôi (tọa độ chính xác, chỉ mình thấy)
  L.control.layers(null, { "Ô lưới ẩn danh": grid, "Điểm của tôi": layer }, { collapsed: false }).addTo(map);
  let me = null, picker = null;

  function pick(lat, lng) {
    F.lat.value = (+lat).toFixed(6); F.lng.value = (+lng).toFixed(6);
    if (picker) picker.remove();
    picker = L.circleMarker([lat, lng], { radius: 12, color: "#2fd0e0", weight: 3, fill: false, dashArray: "4" }).addTo(map);
  }
  function reset() {
    $("point-form").reset(); F.id.value = "";
    $("p-title").textContent = "Thêm điểm đo mới"; $("p-cancel").hidden = true;
    if (picker) { picker.remove(); picker = null; }
    err("");
  }
  function edit(p) {
    F.id.value = p.id; F.name.value = p.name; F.as.value = p.as_ppb ?? ""; F.fe.value = p.fe_mgl ?? ""; F.note.value = p.note;
    pick(p.lat, p.lng);
    $("p-title").textContent = "Sửa điểm đo"; $("p-cancel").hidden = false;
    $("point-form").scrollIntoView({ behavior: "smooth", block: "center" });
  }
  async function remove(p) {
    if (!confirm(`Xóa điểm "${p.name}"?`)) return;
    try {
      const sb = await window.asense?.supabaseReady;
      if (sb && sb.isConfigured()) await sb.deleteWaterTest(p.id);
      else await api(`/api/points/${p.id}`, { method: "DELETE" });
      map.closePopup(); load(false);
    } catch (ex) { msg(ex.message, "err"); }
  }

  // Popup dựng bằng DOM + textContent để tên/ghi chú do người dùng nhập không chèn được HTML
  function popup(p) {
    const box = h("div", {}, h("strong", { textContent: p.name }), h("br"),
      `Asen: ${fmt(p.as_ppb, "µg/L")} · Sắt: ${fmt(p.fe_mgl, "mg/L")}`, h("br"));
    if (p.p_exceed != null) box.append(`Xác suất vượt 10 µg/L (mô hình): ${Math.round(p.p_exceed * 100)}%`, h("br"));
    if (p.note) box.append(p.note, h("br"));
    box.append(h("small", { textContent: "Cập nhật: " + new Date(p.updated_at * 1000).toLocaleString("vi-VN") }));
    const ed = h("button", { type: "button", textContent: "Sửa" }), del = h("button", { type: "button", textContent: "Xóa" });
    ed.onclick = () => { map.closePopup(); edit(p); };
    del.onclick = () => remove(p);
    box.append(h("div", { className: "popup-actions" }, ed, del));
    return box;
  }

  async function load(fit) {
    try {
      const sb = await window.asense?.supabaseReady;
      let points = [], cells = [];
      if (sb && sb.isConfigured()) {
        [points, cells] = await Promise.all([sb.getWaterTests(), sb.getAnonymousGrid()]);
      } else {
        const res = await Promise.all([api("/api/points"), api("/api/map/grid")]);
        points = res[0].points || [];
        cells = res[1].cells || [];
      }
      grid.clearLayers(); layer.clearLayers();
      cells.forEach((c) => {
        const col = c.p_mean == null ? COLOR.gray : c.p_mean < 0.2 ? COLOR.green : c.p_mean < 0.5 ? COLOR.amber : COLOR.red;
        L.rectangle([[c.lat, c.lng], [c.lat + c.size, c.lng + c.size]], { color: col, weight: 1, fillColor: col, fillOpacity: 0.35 })
          .bindPopup(`${c.n} điểm đo · tỷ lệ vượt ngưỡng ước tính: ${c.p_mean == null ? "—" : Math.round(c.p_mean * 100) + "%"}`).addTo(grid);
      });
      points.forEach((p) => L.circleMarker([p.lat, p.lng], { radius: 9, color: "#06090c", weight: 2,
        fillColor: COLOR[level(p)], fillOpacity: 0.9 }).bindPopup(() => popup(p)).addTo(layer));
      const pts = [...points.map((p) => [p.lat, p.lng]), ...cells.map((c) => [c.lat, c.lng])];
      if (fit && pts.length) map.fitBounds(pts, { padding: [40, 40], maxZoom: 12 });
      msg(`${cells.length} ô lưới ẩn danh · ${points.length} điểm của bạn · cập nhật lúc ${new Date().toLocaleTimeString("vi-VN")}`);
    } catch (ex) { msg(ex.message, "err"); }
  }

  $("point-form").addEventListener("submit", async (e) => {
    e.preventDefault(); err("");
    const n = (v) => (v.trim() === "" ? null : Number(v));
    const body = { name: F.name.value.trim(), lat: n(F.lat.value), lng: n(F.lng.value),
      as_ppb: n(F.as.value), fe_mgl: n(F.fe.value), note: F.note.value.trim() };
    if (!body.name || body.lat == null || body.lng == null) return err("Cần có tên điểm và vị trí (bấm lên bản đồ hoặc lấy vị trí hiện tại).");
    if ([body.lat, body.lng, body.as_ppb, body.fe_mgl].some(Number.isNaN)) return err("Có giá trị số không hợp lệ.");
    const id = F.id.value;
    try {
      const sb = await window.asense?.supabaseReady;
      if (sb && sb.isConfigured()) {
        await sb.saveWaterTest(body, id || null);
      } else {
        await api(id ? `/api/points/${id}` : "/api/points", { method: id ? "PUT" : "POST", body: JSON.stringify(body) });
      }
      reset(); load(false);
    } catch (ex) { err(ex.message); }
  });

  map.on("click", (e) => { if (me) pick(e.latlng.lat, e.latlng.lng); });
  $("p-geo").onclick = () => {
    if (!navigator.geolocation) return err("Trình duyệt không hỗ trợ định vị.");
    navigator.geolocation.getCurrentPosition((p) => {
      pick(p.coords.latitude, p.coords.longitude); map.setView([p.coords.latitude, p.coords.longitude], 14);
    }, () => err("Không lấy được vị trí."), { timeout: 10000 });
  };
  $("p-cancel").onclick = reset;
  $("refresh").onclick = () => load(false);

  userP.then((u) => {
    me = u;
    if (!u) {
      $("login-note").hidden = false;
      $("point-form").querySelectorAll("input,textarea,button").forEach((x) => { x.disabled = true; });
    }
    load(true);
  });
})();
