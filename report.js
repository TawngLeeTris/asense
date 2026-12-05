(function () {
  const { api, user } = window.asense;
  const $ = (id) => document.getElementById(id);
  const msg = $("fb-message"), cnt = $("fb-count"), st = $("fb-status"), form = $("feedback-form");
  if (!form || !msg) return;
  user.then((u) => { if (u) { if ($("fb-name")) $("fb-name").value = u.name; if ($("fb-email")) $("fb-email").value = u.email; } });
  msg.addEventListener("input", () => { if (cnt) cnt.textContent = `${msg.value.length}/2000`; });
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    st.className = "status"; st.textContent = "";
    $("fb-submit").disabled = true;
    try {
      await api("/api/feedback", { method: "POST", body: JSON.stringify({
        name: $("fb-name").value, email: $("fb-email").value, topic: $("fb-topic").value,
        message: msg.value, website: $("fb-website").value }) });
      msg.value = ""; cnt.textContent = "0/2000";
      st.className = "status ok"; st.textContent = "Cảm ơn bạn! Ý kiến đã được gửi.";
    } catch (ex) { st.className = "status err"; st.textContent = ex.message; }
    finally { $("fb-submit").disabled = false; }
  });
})();
