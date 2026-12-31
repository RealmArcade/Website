/*
 * Realm Code Jam — landing page (/jam/) behaviour.
 * Sign-up form, skip link, and page-view tracking.
 */
(function () {
  "use strict";

  var RJ = window.RealmJam;
  if (!RJ) return;

  var cfg = RJ.config || {};

  /* ---------- Landing view (with UTM attribution) ---------- */
  var attribution = RJ.getAttribution();
  RJ.track("jam_landing_view", {
    utm_source: attribution.utm_source || "direct",
    utm_medium: attribution.utm_medium || "none",
    utm_campaign: attribution.utm_campaign || "none",
    utm_content: attribution.utm_content || "",
    landing_path: window.location.pathname || ""
  });

  /* ---------- Sign-up form ---------- */
  var form = document.getElementById("jam-signup-form");
  var input = document.getElementById("jam-signup-email");
  var errorEl = document.getElementById("jam-signup-error");
  var submitBtn = form ? form.querySelector('button[type="submit"]') : null;

  function isValidEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  }

  function showError(message) {
    if (!errorEl) return;
    errorEl.textContent = message;
    errorEl.hidden = false;
    if (input) input.setAttribute("aria-invalid", "true");
  }

  function clearError() {
    if (!errorEl) return;
    errorEl.textContent = "";
    errorEl.hidden = true;
    if (input) input.removeAttribute("aria-invalid");
  }

  if (input) {
    input.addEventListener("input", clearError);
  }

  // Give gtag a moment to send the event before leaving the page.
  function goTo(url) {
    window.setTimeout(function () {
      window.location.href = url;
    }, 150);
  }

  if (form && input) {
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var email = (input.value || "").trim();

      if (!isValidEmail(email)) {
        showError(
          "Enter a valid email address, like you@example.com. Or choose Start without email."
        );
        input.focus();
        return;
      }

      clearError();
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Joining...";
      }

      RJ.subscribeEmail(email, "landing_signup").then(function (saved) {
        RJ.track("jam_signup", { method: "email", saved: saved });
        var start = (cfg.pages && cfg.pages.start) || "/jam/start/";
        var target = start + "?signup=" + (saved ? "email" : "unavailable");
        goTo(target);
      });
    });
  }

  /* ---------- Skip sign-up ---------- */
  var skip = document.getElementById("jam-start-skip");
  if (skip) {
    skip.addEventListener("click", function (event) {
      event.preventDefault();
      RJ.track("jam_signup", { method: "skip" });
      goTo(skip.getAttribute("href") || "/jam/start/?signup=skip");
    });
  }
})();
