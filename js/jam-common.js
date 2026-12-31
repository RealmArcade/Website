/*
 * Realm Code Jam — shared helpers for /jam/ and /jam/start/.
 * Vanilla JS only. Every helper is safe when gtag or localStorage is missing.
 */
(function () {
  "use strict";

  var cfg = window.REALM_JAM_CONFIG || {};
  var ROLE_ORDER = ["artist", "coder", "designer"];
  var DISCORD_TASKS = ["introduce", "team", "pitch"];

  // True when an owner-supplied value has not been filled in yet.
  function isUnfilled(value) {
    return (
      typeof value !== "string" ||
      !value.trim() ||
      /^REPLACE_ME/i.test(value.trim())
    );
  }

  // True when a URL value is unfilled or is not an http(s) URL.
  function isPlaceholder(value) {
    return isUnfilled(value) || !/^https?:\/\//i.test(value.trim());
  }

  function roleLabel(role) {
    var labels = cfg.roleLabels || {};
    return labels[role] || (role ? role.charAt(0).toUpperCase() + role.slice(1) : "");
  }

  /* ---------- Analytics ---------- */

  function track(name, params) {
    try {
      if (typeof window.gtag === "function") {
        window.gtag("event", name, params || {});
      }
    } catch (e) {
      /* Tracking must never block the page or navigation. */
    }
  }

  /* ---------- Storage ---------- */

  function readJson(key) {
    try {
      var raw = window.localStorage.getItem(key);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (e) {
      return null;
    }
  }

  function writeJson(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      return false;
    }
  }

  function removeKey(key) {
    try {
      window.localStorage.removeItem(key);
    } catch (e) {}
  }

  /* ---------- UTM attribution (first arrival) ---------- */

  var UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"];

  function readUtmFromUrl() {
    var out = {};
    var params;
    try {
      params = new URLSearchParams(window.location.search || "");
    } catch (e) {
      return out;
    }
    UTM_KEYS.forEach(function (key) {
      var value = params.get(key);
      if (value) out[key] = value.slice(0, 120);
    });
    return out;
  }

  function hasUtm(obj) {
    if (!obj) return false;
    return UTM_KEYS.some(function (key) {
      return !!obj[key];
    });
  }

  function getAttribution() {
    var key = (cfg.storage && cfg.storage.utmKey) || "realm_jam_utm_v1";
    var stored = readJson(key);
    var fromUrl = readUtmFromUrl();
    if (!stored && hasUtm(fromUrl)) {
      stored = {};
      UTM_KEYS.forEach(function (k) {
        if (fromUrl[k]) stored[k] = fromUrl[k];
      });
      stored.landing_path = window.location.pathname || "";
      stored.referrer = document.referrer || "";
      stored.first_seen_at = new Date().toISOString();
      writeJson(key, stored);
    }
    return stored || {};
  }

  function withUtm(baseUrl, placement) {
    try {
      var url = new URL(baseUrl, window.location.origin);
      var utm = cfg.steamUtm || {};
      Object.keys(utm).forEach(function (key) {
        url.searchParams.set(key, utm[key]);
      });
      if (placement) url.searchParams.set("utm_content", placement);
      return url.toString();
    } catch (e) {
      return baseUrl;
    }
  }

  function demoUrl(placement) {
    var base = (cfg.links && cfg.links.steamDemo) || "";
    return base ? withUtm(base, placement) : "";
  }

  /* ---------- Video helpers ---------- */

  function getIntroVideo() {
    var intro = (cfg.videos && cfg.videos.intro) || {};
    return {
      title: intro.title || "Realm gameplay video",
      url: isPlaceholder(intro.url) ? (cfg.links && cfg.links.youtubeChannel) || "" : intro.url,
      embedUrl: intro.embedUrl || "",
      placeholder: isPlaceholder(intro.url)
    };
  }

  function getTutorialVideo(role, index) {
    var list = (cfg.videos && cfg.videos.tutorials && cfg.videos.tutorials[role]) || [];
    var video = list[index];
    if (!video) return null;
    var placeholder = isPlaceholder(video.url);
    return {
      role: role,
      index: index,
      title: video.title || "Tutorial video",
      url: placeholder ? (cfg.links && cfg.links.youtubeChannel) || "" : video.url,
      placeholder: placeholder
    };
  }

  /* ---------- Sender.net ---------- */

  // The site's Sender popup script is not loaded on Code Jam pages, because its
  // newsletter popup would cover the sign-up form. Code Jam sign-ups post to the
  // Sender form endpoint from config.sender (see subscribeEmail below).
  function fetchWithTimeout(url, options, ms) {
    return new Promise(function (resolve, reject) {
      var done = false;
      var controller = typeof AbortController === "function" ? new AbortController() : null;
      var timer = setTimeout(function () {
        if (done) return;
        done = true;
        if (controller) {
          try {
            controller.abort();
          } catch (e) {}
        }
        reject(new Error("timeout"));
      }, ms);

      var opts = options || {};
      if (controller) opts.signal = controller.signal;

      fetch(url, opts).then(
        function (response) {
          if (done) return;
          done = true;
          clearTimeout(timer);
          resolve(response);
        },
        function (error) {
          if (done) return;
          done = true;
          clearTimeout(timer);
          reject(error);
        }
      );
    });
  }

  // Returns a promise that always resolves to true (saved) or false (unavailable).
  function subscribeEmail(email, placement) {
    var sender = cfg.sender || {};
    return new Promise(function (resolve) {
      if (!email || isUnfilled(sender.formId)) {
        resolve(false);
        return;
      }
      var template =
        sender.submitEndpoint || "https://stats.sender.net/forms/{formId}/subscribe";
      var endpoint = template.replace(
        "{formId}",
        encodeURIComponent(sender.formId.trim())
      );
      var attribution = getAttribution();
      var payload = {
        email: email,
        site_visit: true,
        url: window.location.href,
        code_jam_tag: isUnfilled(sender.listOrTag) ? "" : sender.listOrTag.trim(),
        signup_placement: placement || ""
      };
      UTM_KEYS.forEach(function (key) {
        payload[key] = attribution[key] || "";
      });

      fetchWithTimeout(
        endpoint,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(payload)
        },
        6000
      )
        .then(function (response) {
          return response
            .json()
            .catch(function () {
              return {};
            })
            .then(function (data) {
              resolve(response.ok && data.success !== false);
            });
        })
        .catch(function () {
          resolve(false);
        });
    });
  }

  /* ---------- Progress (versioned, one key) ---------- */

  function defaultProgress() {
    return {
      version: 1,
      firstTask: false,
      role: "",
      previewRole: "",
      helper: { q1: "", q2: "", q3: "" },
      prep: {
        artist: [false, false, false],
        coder: [false, false, false],
        designer: [false, false, false]
      },
      idea: { name: "", pitch: "", fun: "", role: "" },
      ideaSaved: false,
      discord: { introduce: false, team: false, pitch: false },
      updatedAt: 0
    };
  }

  function normalizeRole(role) {
    return ROLE_ORDER.indexOf(role) === -1 ? "" : role;
  }

  function loadProgress() {
    var key = (cfg.storage && cfg.storage.progressKey) || "realm_jam_progress_v1";
    var base = defaultProgress();
    var stored = readJson(key);
    if (!stored || typeof stored !== "object") return base;

    base.firstTask = !!stored.firstTask;
    base.role = normalizeRole(stored.role);
    base.previewRole = normalizeRole(stored.previewRole);
    if (stored.helper && typeof stored.helper === "object") {
      ["q1", "q2", "q3"].forEach(function (key) {
        base.helper[key] = normalizeRole(stored.helper[key]);
      });
    }
    ROLE_ORDER.forEach(function (role) {
      var list = stored.prep && stored.prep[role];
      if (Array.isArray(list)) {
        base.prep[role] = [!!list[0], !!list[1], !!list[2]];
      }
    });
    if (stored.idea && typeof stored.idea === "object") {
      base.idea = {
        name: String(stored.idea.name || "").slice(0, 120),
        pitch: String(stored.idea.pitch || "").slice(0, 240),
        fun: String(stored.idea.fun || "").slice(0, 800),
        role: normalizeRole(stored.idea.role)
      };
    }
    base.ideaSaved = !!stored.ideaSaved && !!(base.idea.name || base.idea.pitch);
    if (stored.discord && typeof stored.discord === "object") {
      DISCORD_TASKS.forEach(function (task) {
        base.discord[task] = !!stored.discord[task];
      });
    }
    base.updatedAt = Number(stored.updatedAt) || 0;
    return base;
  }

  function saveProgress(progress) {
    var key = (cfg.storage && cfg.storage.progressKey) || "realm_jam_progress_v1";
    progress.version = 1;
    progress.updatedAt = Date.now();
    return writeJson(key, progress);
  }

  function resetProgress() {
    var key = (cfg.storage && cfg.storage.progressKey) || "realm_jam_progress_v1";
    removeKey(key);
  }

  /* ---------- Idea text + clipboard ---------- */

  function buildIdeaText(idea) {
    var data = idea || {};
    var lines = [];
    lines.push("Map idea: " + (data.name || "[name]"));
    lines.push("Pitch: " + (data.pitch || "[one sentence]"));
    lines.push("What makes it fun: " + (data.fun || "[2 to 3 sentences]"));
    lines.push("Main role: " + (data.role ? roleLabel(data.role) : "[your role]"));
    return lines.join("\n");
  }

  function legacyCopy(text) {
    try {
      var area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.top = "-1000px";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      var ok = document.execCommand("copy");
      document.body.removeChild(area);
      return ok;
    } catch (e) {
      return false;
    }
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(
        function () {
          return true;
        },
        function () {
          return legacyCopy(text);
        }
      );
    }
    return Promise.resolve(legacyCopy(text));
  }

  /* ---------- Shared link/tracking wiring ---------- */

  function setLinkTarget(link, url) {
    if (!url) return;
    link.setAttribute("href", url);
  }

  function initChrome() {
    // Plain links from config.
    Array.prototype.forEach.call(document.querySelectorAll("[data-jam-link]"), function (el) {
      var kind = el.getAttribute("data-jam-link");
      var placement = el.getAttribute("data-jam-placement") || "";
      var url = "";
      if (kind === "demo") url = demoUrl(placement);
      else if (kind === "steamApp") url = (cfg.links && cfg.links.steamApp) || "";
      else if (kind === "discordInvite") url = (cfg.links && cfg.links.discordInvite) || "";
      if (!url) return;
      setLinkTarget(el, url);

      if (el.hasAttribute("data-jam-player-link")) {
        el.addEventListener("click", function () {
          track("jam_player_steam_click", {
            location: el.getAttribute("data-jam-location") || "unknown",
            placement: placement
          });
        });
      }
      if (el.hasAttribute("data-jam-steam-link")) {
        el.addEventListener("click", function () {
          var params = {
            location: el.getAttribute("data-jam-location") || "unknown",
            placement: placement
          };
          var role = el.getAttribute("data-jam-track-role");
          var step = el.getAttribute("data-jam-track-step");
          if (role) params.role = role;
          if (step) params.step = step;
          track("jam_steam_click", params);
        });
      }
      if (el.hasAttribute("data-jam-discord-link")) {
        el.addEventListener("click", function () {
          track("jam_discord_click", {
            action: "link",
            location: el.getAttribute("data-jam-location") || "discord_step"
          });
        });
      }
    });

    // Editable copy strings from config.
    Array.prototype.forEach.call(document.querySelectorAll("[data-jam-copy]"), function (el) {
      var key = el.getAttribute("data-jam-copy");
      var value = cfg.copy && cfg.copy[key];
      if (typeof value === "string" && value) el.textContent = value;
    });

    // Video embeds.
    Array.prototype.forEach.call(document.querySelectorAll("[data-jam-embed]"), function (el) {
      var kind = el.getAttribute("data-jam-embed");
      var src = "";
      if (kind === "intro") src = getIntroVideo().embedUrl;
      if (kind === "steamWidget") src = (cfg.links && cfg.links.steamWidget) || "";
      if (src) el.setAttribute("src", src);
    });

    // Intro video links.
    Array.prototype.forEach.call(document.querySelectorAll("[data-jam-intro-link]"), function (el) {
      var intro = getIntroVideo();
      setLinkTarget(el, intro.url);
      el.addEventListener("click", function () {
        track("jam_youtube_click", {
          role: "all",
          video_title: intro.title,
          location: el.getAttribute("data-jam-location") || "intro"
        });
      });
    });

    // Role tutorial video links: data-jam-video="role:index".
    Array.prototype.forEach.call(document.querySelectorAll("[data-jam-video]"), function (el) {
      var parts = (el.getAttribute("data-jam-video") || "").split(":");
      var video = getTutorialVideo(parts[0], parseInt(parts[1], 10) || 0);
      if (!video || !video.url) return;
      setLinkTarget(el, video.url);
      if (video.placeholder) {
        el.setAttribute("title", "Tutorial link pending. Opens the Realm YouTube channel.");
      }
      el.addEventListener("click", function () {
        track("jam_youtube_click", {
          role: video.role,
          video_title: video.title,
          placeholder: video.placeholder,
          location: el.getAttribute("data-jam-location") || "prep"
        });
      });
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initChrome);
  } else {
    initChrome();
  }

  window.RealmJam = {
    config: cfg,
    roles: ROLE_ORDER,
    discordTasks: DISCORD_TASKS,
    isUnfilled: isUnfilled,
    isPlaceholder: isPlaceholder,
    roleLabel: roleLabel,
    track: track,
    getAttribution: getAttribution,
    demoUrl: demoUrl,
    getIntroVideo: getIntroVideo,
    getTutorialVideo: getTutorialVideo,
    subscribeEmail: subscribeEmail,
    loadProgress: loadProgress,
    saveProgress: saveProgress,
    resetProgress: resetProgress,
    defaultProgress: defaultProgress,
    buildIdeaText: buildIdeaText,
    copyText: copyText
  };
})();
