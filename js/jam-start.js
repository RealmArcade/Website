/*
 * Realm Code Jam — onboarding page (/jam/start/) behaviour.
 * Stepper, role picker, role helper, prep checklists, map idea, Discord tasks,
 * progress, and localStorage persistence (one versioned key).
 */
(function () {
  "use strict";

  var RJ = window.RealmJam;
  if (!RJ) return;

  var cfg = RJ.config || {};
  var ROLE_ORDER = RJ.roles;
  var DISCORD_TASKS = RJ.discordTasks;
  var STEP_COUNT = 6;
  var TOTAL_PROGRESS = STEP_COUNT - 1;

  var state = RJ.loadProgress();
  var previewRole =
    ROLE_ORDER.indexOf(state.previewRole) !== -1
      ? state.previewRole
      : ROLE_ORDER.indexOf(state.role) !== -1
      ? state.role
      : "artist";
  var viewed = { role: false, discord: false };

  function $all(selector, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(selector));
  }

  function prefersReduced() {
    try {
      return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch (e) {
      return false;
    }
  }

  function closestByClass(el, className) {
    var node = el;
    while (node && node !== document) {
      if (node.classList && node.classList.contains(className)) return node;
      node = node.parentNode;
    }
    return null;
  }

  var liveEl = document.getElementById("jam-live");
  function announce(message) {
    if (!liveEl || !message) return;
    liveEl.textContent = "";
    window.setTimeout(function () {
      liveEl.textContent = message;
    }, 40);
  }

  /* ---------- Sticky header heights ---------- */

  function syncHeights() {
    var header = document.querySelector(".site-header");
    var topbar = document.getElementById("jam-topbar");
    if (header) {
      document.documentElement.style.setProperty("--site-header-h", header.offsetHeight + "px");
    }
    if (topbar) {
      document.documentElement.style.setProperty("--jam-topbar-h", topbar.offsetHeight + "px");
    }
  }

  /* ---------- Signup note from the landing page ---------- */

  function getSignupParam() {
    try {
      return new URLSearchParams(window.location.search || "").get("signup") || "";
    } catch (e) {
      return "";
    }
  }

  function initSignupNote() {
    var note = document.querySelector("[data-jam-signup-note]");
    if (!note) return;
    var signup = getSignupParam();
    if (signup === "email") {
      note.textContent = "You are signed up for Code Jam reminders.";
      note.className = "jam-note jam-note--ok";
      note.hidden = false;
    }
  }

  /* ---------- Progress ---------- */

  function rolePrepDone(role) {
    if (!role || !state.prep[role]) return 0;
    return state.prep[role].filter(Boolean).length;
  }

  function discordDoneCount() {
    return DISCORD_TASKS.filter(function (task) {
      return !!state.discord[task];
    }).length;
  }

  function computeProgress() {
    var done = 0;
    for (var i = 0; i < TOTAL_PROGRESS; i++) {
      if (stepComplete(i)) done += 1;
    }
    return { done: done, total: TOTAL_PROGRESS };
  }

  function progressText() {
    var p = computeProgress();
    return p.done + " of " + p.total + " done";
  }

  function stepComplete(n) {
    if (n === 0) return !!state.firstTask;
    if (n === 1) return !!state.role;
    if (n === 2) return !!state.role && rolePrepDone(state.role) === 3;
    if (n === 3) return !!state.ideaSaved;
    if (n === 4) return discordDoneCount() === 3;
    if (n === 5) {
      return !!(
        state.firstTask &&
        state.role &&
        rolePrepDone(state.role) === 3 &&
        state.ideaSaved &&
        discordDoneCount() === 3
      );
    }
    return false;
  }

  function firstIncompleteStep() {
    for (var i = 0; i < STEP_COUNT - 1; i++) {
      if (!stepComplete(i)) return i;
    }
    return STEP_COUNT - 1;
  }

  function canNavigateTo(n) {
    var target = Number(n);
    if (isNaN(target)) return false;
    return target <= firstIncompleteStep();
  }

  function updateNextButtons() {
    $all("[data-jam-next]").forEach(function (btn) {
      var stepEl = closestByClass(btn, "jam-step");
      var source = stepEl ? Number(stepEl.getAttribute("data-jam-step")) : NaN;
      var locked = !isNaN(source) && !stepComplete(source);
      btn.disabled = locked;
      if (locked) btn.setAttribute("aria-disabled", "true");
      else btn.removeAttribute("aria-disabled");
    });
  }

  function updateProgress() {
    var p = computeProgress();
    var bar = document.querySelector("[data-jam-progressbar]");
    if (bar) {
      bar.setAttribute("aria-valuenow", String(p.done));
      bar.setAttribute("aria-valuemax", String(p.total));
      bar.setAttribute("aria-valuetext", p.done + " of " + p.total + " done");
    }
    var fill = document.querySelector("[data-jam-progress-fill]");
    if (fill) fill.style.width = Math.round((p.done / p.total) * 100) + "%";
    var text = document.querySelector("[data-jam-progress-text]");
    if (text) text.textContent = p.done + " of " + p.total + " done";

    $all("[data-jam-step-link]").forEach(function (link) {
      if (!link.closest(".jam-stepper")) return;
      var target = Number(link.getAttribute("data-jam-step-link"));
      var done = stepComplete(target);
      link.classList.toggle("is-done", done);
      var li = link.closest("li");
      if (li) li.classList.toggle("is-done", done);
    });
    updateNextButtons();
  }

  /* ---------- Steps ---------- */

  function getStepEl(n) {
    return document.querySelector('.jam-step[data-jam-step="' + n + '"]');
  }

  function activateStep(n, options) {
    options = options || {};
    n = Number(n);
    if (isNaN(n)) n = 0;
    n = Math.max(0, Math.min(STEP_COUNT - 1, n));

    $all(".jam-step").forEach(function (step) {
      var num = Number(step.getAttribute("data-jam-step"));
      step.hidden = num !== n;
    });

    $all(".jam-stepper [data-jam-step-link]").forEach(function (link) {
      var target = Number(link.getAttribute("data-jam-step-link"));
      var current = target === n;
      link.classList.toggle("is-active", current);
      if (current) link.setAttribute("aria-current", "step");
      else link.removeAttribute("aria-current");
    });

    if (n === 1 && !viewed.role) {
      viewed.role = true;
      RJ.track("jam_role_view", { role: state.role || "none" });
    }
    if (n === 4 && !viewed.discord) {
      viewed.discord = true;
      RJ.track("jam_discord_step_view", { role: state.role || "none" });
    }

    if (options.updateHash !== false) {
      var hash = "#step-" + n;
      if (window.location.hash !== hash) {
        try {
          window.history.replaceState(null, "", hash);
        } catch (e) {
          /* History API unavailable: keep going without changing the URL. */
        }
      }
    }

    var stepEl = getStepEl(n);
    var heading = stepEl ? stepEl.querySelector(".jam-step__title") : null;
    if (options.announce !== false) {
      announce("Step " + (n + 1) + ": " + (heading ? heading.textContent.trim() : ""));
    }
    if (options.focus !== false && heading) {
      try {
        heading.focus({ preventScroll: true });
      } catch (e) {
        try {
          heading.focus();
        } catch (e2) {}
      }
      if (options.scroll !== false) {
        try {
          heading.scrollIntoView({
            behavior: prefersReduced() ? "auto" : "smooth",
            block: "start"
          });
        } catch (e3) {
          heading.scrollIntoView();
        }
      }
    }
  }

  function scrollToRoleCard(role) {
    var card = document.getElementById("role-" + role);
    if (!card) return;
    try {
      card.scrollIntoView({
        behavior: prefersReduced() ? "auto" : "smooth",
        block: "center"
      });
    } catch (e) {
      card.scrollIntoView();
    }
  }

  function stepFromHash() {
    var hash = (window.location.hash || "").replace(/^#/, "");
    if (!hash) return null;
    if (/^step-[0-5]$/.test(hash)) return { step: Number(hash.slice(5)) };
    if (hash === "roles") return { step: 1 };
    if (/^role-(artist|coder|designer)$/.test(hash)) {
      return { step: 1, focusRole: hash.slice(5) };
    }
    if (hash === "prep") return { step: 2 };
    if (/^prep-(artist|coder|designer)$/.test(hash)) {
      return { step: 2, previewRole: hash.slice(5) };
    }
    if (hash === "idea") return { step: 3 };
    if (hash === "discord") return { step: 4 };
    if (hash === "done") return { step: 5 };
    return null;
  }

  /* ---------- First task (Download the demo) ---------- */

  var firstTaskInput = document.querySelector("[data-jam-first-task]");

  function renderFirstTask() {
    if (!firstTaskInput) return;
    firstTaskInput.checked = !!state.firstTask;
    var panel = closestByClass(firstTaskInput, "jam-first-task");
    if (panel) panel.classList.toggle("is-done", firstTaskInput.checked);
  }

  if (firstTaskInput) {
    firstTaskInput.addEventListener("change", function () {
      state.firstTask = firstTaskInput.checked;
      RJ.saveProgress(state);
      RJ.track("jam_first_task_done", { completed: state.firstTask });
      renderFirstTask();
      updateProgress();
      announce(
        state.firstTask
          ? "Task marked complete."
          : "Task marked not completed."
      );
    });
  }

  /* ---------- Roles ---------- */

  function renderRoleCards() {
    $all("[data-jam-role-card]").forEach(function (card) {
      var role = card.getAttribute("data-jam-role-card");
      var selected = state.role === role;
      card.classList.toggle("is-selected", selected);
      var btn = card.querySelector("[data-jam-role-pick]");
      if (btn) {
        btn.setAttribute("aria-pressed", selected ? "true" : "false");
        btn.textContent = selected
          ? "Selected: " + RJ.roleLabel(role)
          : "Pick " + RJ.roleLabel(role);
        btn.classList.toggle("btn--primary", selected);
        btn.classList.toggle("btn--outline", !selected);
      }
    });

    var status = document.querySelector("[data-jam-role-status]");
    if (status) {
      status.textContent = state.role
        ? "Your role: " + RJ.roleLabel(state.role) + ". You can change your role at any time."
        : "No role picked yet. You can change your role at any time.";
    }
  }

  function selectRole(role) {
    if (ROLE_ORDER.indexOf(role) === -1) return;
    var changed = state.role !== role;
    state.role = role;
    state.previewRole = role;
    previewRole = role;

    if (!state.ideaSaved) {
      state.idea.role = role;
      var ideaRoleSelect = document.getElementById("idea-role");
      if (ideaRoleSelect) ideaRoleSelect.value = role;
    }

    RJ.saveProgress(state);

    if (changed) {
      RJ.track("jam_role_selected", { role: role });
      announce(RJ.roleLabel(role) + " selected. You can change your role at any time.");
    }

    renderRoleCards();
    renderPrep();
    renderMessages();
    updateProgress();

    var result = document.getElementById("jam-helper-result");
    if (result) result.textContent = "";
  }

  $all("[data-jam-role-pick]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      selectRole(btn.getAttribute("data-jam-role-pick"));
    });
  });

  /* ---------- Role helper (3 questions) ---------- */

  var helperForm = document.getElementById("jam-helper-form");
  var HELPER_NAMES = ["jam-q1", "jam-q2", "jam-q3"];

  function renderHelperInputs() {
    $all('#jam-helper-form input[type="radio"]').forEach(function (input) {
      var key = input.name.replace(/^jam-/, "");
      input.checked = state.helper[key] === input.value;
    });
  }

  if (helperForm) {
    $all('#jam-helper-form input[type="radio"]').forEach(function (input) {
      input.addEventListener("change", function () {
        if (!input.checked) return;
        var key = input.name.replace(/^jam-/, "");
        state.helper[key] = input.value;
        RJ.saveProgress(state);
        var resultEl = document.getElementById("jam-helper-result");
        if (resultEl) resultEl.textContent = "";
        var errorEl = document.getElementById("jam-helper-error");
        if (errorEl) {
          errorEl.textContent = "";
          errorEl.hidden = true;
        }
      });
    });

    helperForm.addEventListener("submit", function (event) {
      event.preventDefault();
      var answers = HELPER_NAMES.map(function (name) {
        var checked = helperForm.querySelector('input[name="' + name + '"]:checked');
        return checked ? checked.value : "";
      });
      var errorEl = document.getElementById("jam-helper-error");
      var resultEl = document.getElementById("jam-helper-result");

      var missingIndex = -1;
      for (var i = 0; i < answers.length; i++) {
        if (!answers[i]) {
          missingIndex = i;
          break;
        }
      }
      if (missingIndex !== -1) {
        if (errorEl) {
          errorEl.textContent = "Answer all 3 questions to get a suggestion.";
          errorEl.hidden = false;
        }
        var firstMissing = helperForm.querySelector(
          'input[name="' + HELPER_NAMES[missingIndex] + '"]'
        );
        if (firstMissing) firstMissing.focus();
        return;
      }
      if (errorEl) {
        errorEl.textContent = "";
        errorEl.hidden = true;
      }

      var counts = { artist: 0, coder: 0, designer: 0 };
      answers.forEach(function (answer) {
        if (counts.hasOwnProperty(answer)) counts[answer] += 1;
      });
      var max = Math.max(counts.artist, counts.coder, counts.designer);
      var top = ROLE_ORDER.filter(function (role) {
        return counts[role] === max;
      });

      if (!resultEl) return;
      resultEl.textContent = "";

      var text = document.createElement("p");
      if (top.length === 1) {
        var suggestion = top[0];
        text.textContent =
          "Suggested role: " +
          RJ.roleLabel(suggestion) +
          ". You can pick it, or choose any role above.";
        resultEl.appendChild(text);

        var choose = document.createElement("button");
        choose.type = "button";
        choose.className = "btn btn--primary";
        choose.textContent = "Choose " + RJ.roleLabel(suggestion);
        choose.addEventListener("click", function () {
          selectRole(suggestion);
        });
        resultEl.appendChild(choose);
        announce("Suggested role: " + RJ.roleLabel(suggestion));
      } else {
        text.textContent =
          "You are close between " +
          top.map(function (role) {
            return RJ.roleLabel(role);
          }).join(" and ") +
          ". Pick the one that sounds more fun. Every role is open.";
        resultEl.appendChild(text);
        announce(
          "You are close between " +
            top.map(function (role) {
              return RJ.roleLabel(role);
            }).join(" and ")
        );
      }
    });
  }

  /* ---------- Prep (role tasks) ---------- */

  function renderPrepInputs() {
    $all("[data-jam-prep-input]").forEach(function (input) {
      var role = input.getAttribute("data-role");
      var index = Number(input.getAttribute("data-task"));
      var list = state.prep[role];
      var checked = !!(list && list[index]);
      input.checked = checked;
      var task = closestByClass(input, "jam-task");
      if (task) task.classList.toggle("is-done", checked);
    });
  }

  function renderPrep() {
    if (ROLE_ORDER.indexOf(previewRole) === -1) {
      previewRole = ROLE_ORDER.indexOf(state.role) !== -1 ? state.role : "artist";
    }

    $all("[data-jam-prep-panel]").forEach(function (panel) {
      var role = panel.getAttribute("data-jam-prep-panel");
      panel.classList.toggle("is-active", role === previewRole);
    });

    var tabsEl = document.querySelector("[data-jam-prep-tabs]");
    if (tabsEl) tabsEl.hidden = false;

    var banner = document.querySelector("[data-jam-prep-banner]");
    if (banner) {
      var text = "";
      if (!state.role) {
        text =
          "You are previewing the " +
          RJ.roleLabel(previewRole) +
          " tutorials. Pick a role in Step 2 to save your choice. You can still check tasks below.";
      } else if (previewRole !== state.role) {
        text =
          "You are previewing the " +
          RJ.roleLabel(previewRole) +
          " tutorials. Your role is " +
          RJ.roleLabel(state.role) +
          ".";
      }
      banner.textContent = "";
      banner.hidden = !text;
      if (text) {
        banner.appendChild(document.createTextNode(text + " "));
        var makeBtn = document.createElement("button");
        makeBtn.type = "button";
        makeBtn.className = "btn btn--outline btn--small";
        makeBtn.textContent = "Make " + RJ.roleLabel(previewRole) + " my role";
        makeBtn.addEventListener("click", function () {
          selectRole(previewRole);
        });
        banner.appendChild(makeBtn);
      }
    }

    $all("[data-jam-prep-tabs] [data-jam-preview-role]").forEach(function (btn) {
      var role = btn.getAttribute("data-jam-preview-role");
      btn.setAttribute("aria-pressed", role === previewRole ? "true" : "false");
    });

    // "Curious? See the ... tutorials": show the other two roles with clean text.
    var curious = document.querySelector("[data-jam-curious]");
    if (curious) {
      var others = ROLE_ORDER.filter(function (role) {
        return role !== previewRole;
      });
      curious.textContent = "";
      curious.appendChild(document.createTextNode("Curious? See the "));
      others.forEach(function (role, index) {
        var link = document.createElement("a");
        link.href = "#prep-" + role;
        link.setAttribute("data-jam-preview-role", role);
        link.textContent = RJ.roleLabel(role) + " tutorials";
        link.addEventListener("click", function (event) {
          event.preventDefault();
          setPreviewRole(role);
        });
        curious.appendChild(link);
        if (index === 0) curious.appendChild(document.createTextNode(" or "));
      });
      curious.appendChild(document.createTextNode("."));
    }
  }

  function setPreviewRole(role) {
    if (ROLE_ORDER.indexOf(role) === -1) return;
    previewRole = role;
    state.previewRole = role;
    RJ.saveProgress(state);
    renderPrep();
  }

  $all("[data-jam-prep-tabs] [data-jam-preview-role]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      setPreviewRole(btn.getAttribute("data-jam-preview-role"));
    });
  });

  $all("[data-jam-prep-input]").forEach(function (input) {
    input.addEventListener("change", function () {
      var role = input.getAttribute("data-role");
      var index = Number(input.getAttribute("data-task"));
      if (ROLE_ORDER.indexOf(role) === -1 || index < 0 || index > 2) return;
      if (!state.prep[role]) state.prep[role] = [false, false, false];
      state.prep[role][index] = input.checked;
      RJ.saveProgress(state);
      var task = closestByClass(input, "jam-task");
      if (task) task.classList.toggle("is-done", input.checked);
      if (input.checked) {
        RJ.track("jam_prep_step_done", {
          role: role,
          step: index + 1,
          task: input.getAttribute("data-task-title") || ""
        });
        announce("Task done. " + progressText() + ".");
      }
      updateProgress();
    });
  });

  /* ---------- Map idea ---------- */

  var ideaForm = document.getElementById("jam-idea-form");
  var ideaCard = document.getElementById("jam-idea-card");
  var ideaName = document.getElementById("idea-name");
  var ideaPitch = document.getElementById("idea-pitch");
  var ideaFun = document.getElementById("idea-fun");
  var ideaRoleSelect = document.getElementById("idea-role");
  var ideaStatus = document.getElementById("jam-idea-status");

  function setFieldError(fieldErrorId, input, message) {
    var errorEl = document.getElementById(fieldErrorId);
    if (errorEl) {
      errorEl.textContent = message || "";
      errorEl.hidden = !message;
    }
    if (input) {
      if (message) input.setAttribute("aria-invalid", "true");
      else input.removeAttribute("aria-invalid");
    }
  }

  function clearIdeaErrors() {
    setFieldError("idea-name-error", ideaName, "");
    setFieldError("idea-pitch-error", ideaPitch, "");
    var general = document.getElementById("jam-idea-error");
    if (general) {
      general.textContent = "";
      general.hidden = true;
    }
  }

  function fillIdeaForm() {
    if (!ideaName) return;
    ideaName.value = state.idea.name || "";
    ideaPitch.value = state.idea.pitch || "";
    ideaFun.value = state.idea.fun || "";
    if (ideaRoleSelect) {
      ideaRoleSelect.value =
        ROLE_ORDER.indexOf(state.idea.role) !== -1
          ? state.idea.role
          : ROLE_ORDER.indexOf(state.role) !== -1
          ? state.role
          : "artist";
    }
  }

  function saveIdeaDraft() {
    if (state.ideaSaved) return;
    state.idea = {
      name: (ideaName && ideaName.value ? ideaName.value : "").slice(0, 120),
      pitch: (ideaPitch && ideaPitch.value ? ideaPitch.value : "").slice(0, 240),
      fun: (ideaFun && ideaFun.value ? ideaFun.value : "").slice(0, 800),
      role:
        ideaRoleSelect && ROLE_ORDER.indexOf(ideaRoleSelect.value) !== -1
          ? ideaRoleSelect.value
          : state.idea.role
    };
    RJ.saveProgress(state);
  }

  function renderIdeaCard() {
    if (!ideaCard) return;
    var show = !!state.ideaSaved;
    ideaCard.hidden = !show;
    if (ideaForm) ideaForm.hidden = show;
    if (!show) return;
    var nameEl = document.getElementById("jam-idea-card-name");
    var pitchEl = document.getElementById("jam-idea-card-pitch");
    var funEl = document.getElementById("jam-idea-card-fun");
    var roleEl = document.getElementById("jam-idea-card-role");
    if (nameEl) nameEl.textContent = state.idea.name;
    if (pitchEl) pitchEl.textContent = state.idea.pitch;
    if (funEl) funEl.textContent = state.idea.fun || "No notes yet.";
    if (roleEl) {
      roleEl.textContent = RJ.roleLabel(state.idea.role || state.role || "artist");
    }
  }

  if (ideaForm) {
    ideaForm.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!ideaName || !ideaPitch) return;
      var name = (ideaName.value || "").trim();
      var pitch = (ideaPitch.value || "").trim();
      var fun = (ideaFun && ideaFun.value ? ideaFun.value : "").trim();
      var role =
        ideaRoleSelect && ROLE_ORDER.indexOf(ideaRoleSelect.value) !== -1
          ? ideaRoleSelect.value
          : ROLE_ORDER.indexOf(state.role) !== -1
          ? state.role
          : "artist";

      clearIdeaErrors();
      var valid = true;
      if (!name) {
        setFieldError("idea-name-error", ideaName, "Add a name for your idea.");
        valid = false;
      }
      if (!pitch) {
        setFieldError("idea-pitch-error", ideaPitch, "Add a one-sentence pitch.");
        valid = false;
      }
      if (!valid) {
        announce("Your idea is not saved yet. Fill in the missing fields.");
        var first = !name ? ideaName : ideaPitch;
        if (first) first.focus();
        return;
      }

      state.idea = {
        name: name.slice(0, 120),
        pitch: pitch.slice(0, 240),
        fun: fun.slice(0, 800),
        role: role
      };
      state.ideaSaved = true;
      RJ.saveProgress(state);
      RJ.track("jam_idea_saved", { role: role, has_fun: !!state.idea.fun });

      if (ideaStatus) ideaStatus.textContent = "Saved.";
      renderIdeaCard();
      renderMessages();
      updateProgress();
      announce("Idea saved. " + progressText() + ".");
    });
  }

  if (ideaName) {
    ideaName.addEventListener("input", function () {
      setFieldError("idea-name-error", ideaName, "");
    });
  }
  if (ideaPitch) {
    ideaPitch.addEventListener("input", function () {
      setFieldError("idea-pitch-error", ideaPitch, "");
    });
  }
  if (ideaName) ideaName.addEventListener("input", saveIdeaDraft);
  if (ideaPitch) ideaPitch.addEventListener("input", saveIdeaDraft);
  if (ideaFun) ideaFun.addEventListener("input", saveIdeaDraft);
  if (ideaRoleSelect) ideaRoleSelect.addEventListener("change", saveIdeaDraft);

  var ideaEditBtn = document.getElementById("jam-idea-edit");
  if (ideaEditBtn) {
    ideaEditBtn.addEventListener("click", function () {
      if (ideaCard) ideaCard.hidden = true;
      if (ideaForm) ideaForm.hidden = false;
      if (ideaStatus) ideaStatus.textContent = "";
      fillIdeaForm();
      if (ideaName) {
        try {
          ideaName.focus({ preventScroll: true });
        } catch (e) {
          ideaName.focus();
        }
      }
    });
  }

  var ideaCopyBtn = document.getElementById("jam-idea-copy");
  if (ideaCopyBtn) {
    ideaCopyBtn.addEventListener("click", function () {
      var text = RJ.buildIdeaText(state.idea);
      RJ.copyText(text).then(function (ok) {
        var message = ok
          ? "Copied your idea."
          : "Copy failed. Select the text in your idea card and copy it.";
        if (ideaStatus) ideaStatus.textContent = message;
        announce(message);
      });
    });
  }

  /* ---------- Discord messages + tasks ---------- */

  function buildMessages() {
    var role = state.role ? RJ.roleLabel(state.role) : "[your role]";
    var intro =
      "Hi! I'm [your name]. I'm joining the Code Jam as a " +
      role +
      ". [One line about you.] I'm looking for a team to build a custom map with.";

    var ideaPart;
    if (state.ideaSaved && state.idea.name) {
      var cleanPitch = (state.idea.pitch || "").replace(/[\s.!?]+$/, "");
      ideaPart = state.idea.name + (cleanPitch ? " — " + cleanPitch : "");
    } else {
      ideaPart = "[your idea name — one sentence pitch]";
    }
    var team =
      "Hi! I'm a " +
      role +
      " looking for a team. Time zone: [your time zone]. I'd like to build: " +
      ideaPart +
      ".";

    var pitch = state.ideaSaved
      ? RJ.buildIdeaText(state.idea)
      : "Map idea: [name]\nPitch: [one sentence]\nWhat makes it fun: [2 to 3 sentences]\nMain role: [your role]";

    return { introduce: intro, team: team, pitch: pitch };
  }

  function renderMessages() {
    var messages = buildMessages();
    DISCORD_TASKS.forEach(function (task) {
      var el = document.getElementById("jam-msg-" + task);
      if (el) el.textContent = messages[task];
    });
  }

  function renderDiscordInputs() {
    $all("[data-jam-discord-input]").forEach(function (input) {
      var task = input.getAttribute("data-jam-discord-input");
      input.checked = !!state.discord[task];
    });
  }

  $all("[data-jam-discord-input]").forEach(function (input) {
    input.addEventListener("change", function () {
      var task = input.getAttribute("data-jam-discord-input");
      if (DISCORD_TASKS.indexOf(task) === -1) return;
      state.discord[task] = input.checked;
      RJ.saveProgress(state);
      if (input.checked) {
        RJ.track("jam_discord_click", { action: "task_done", task: task });
        announce("Discord task done. " + progressText() + ".");
      }
      updateProgress();
    });
  });

  $all("[data-jam-copy-message]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var task = btn.getAttribute("data-jam-copy-message");
      var el = document.getElementById("jam-msg-" + task);
      var status = document.querySelector('[data-jam-copy-status="' + task + '"]');
      if (!el) return;
      RJ.copyText(el.textContent).then(function (ok) {
        var message = ok ? "Copied." : "Copy failed. Select the message and copy it.";
        if (status) status.textContent = message;
        announce(message);
        if (ok) RJ.track("jam_discord_click", { action: "copy_message", task: task });
      });
    });
  });

  /* ---------- Share ---------- */

  var shareBtn = document.getElementById("jam-share");
  if (shareBtn) {
    shareBtn.addEventListener("click", function () {
      var share = cfg.share || {};
      var status = document.getElementById("jam-share-status");
      var url = share.url || window.location.origin + "/jam/";
      var text = share.text || "Join the Realm Code Jam.";
      var title = share.title || "Realm Code Jam";

      function report(message) {
        if (status) status.textContent = message;
        announce(message);
      }

      if (navigator.share) {
        navigator.share({ title: title, text: text, url: url }).then(
          function () {
            report("Thanks for sharing.");
          },
          function () {
            /* User closed the share sheet. Nothing to do. */
          }
        );
      } else {
        RJ.copyText(text + " " + url).then(function (ok) {
          if (ok) report("Invite link copied.");
          else report("Copy this link: " + url);
        });
      }
    });
  }

  /* ---------- Step navigation ---------- */

  function lockNavigationMessage() {
    announce("Complete the required selections first.");
  }

  $all("[data-jam-step-link]").forEach(function (link) {
    link.addEventListener("click", function (event) {
      var target = Number(link.getAttribute("data-jam-step-link"));
      if (isNaN(target)) return;
      event.preventDefault();
      if (!canNavigateTo(target)) {
        lockNavigationMessage();
        return;
      }
      activateStep(target);
    });
  });

  $all("[data-jam-next]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var stepEl = closestByClass(btn, "jam-step");
      var source = stepEl ? Number(stepEl.getAttribute("data-jam-step")) : NaN;
      var target = Number(btn.getAttribute("data-jam-next"));
      if (isNaN(target)) return;
      if (!isNaN(source) && !stepComplete(source)) {
        lockNavigationMessage();
        return;
      }
      if (!canNavigateTo(target)) {
        lockNavigationMessage();
        return;
      }
      activateStep(target);
    });
  });

  $all("[data-jam-prev]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      activateStep(Number(btn.getAttribute("data-jam-prev")));
    });
  });

  /* ---------- Reset progress ---------- */

  var resetBtn = document.querySelector("[data-jam-reset]");
  if (resetBtn) {
    resetBtn.addEventListener("click", function () {
      var ok = window.confirm(
        "Reset all Code Jam progress on this device? Your first task, role, prep tasks, idea, and Discord tasks will be cleared."
      );
      if (!ok) return;
      RJ.resetProgress();
      state = RJ.defaultProgress();
      previewRole = "artist";
      renderFirstTask();
      renderHelperInputs();
      renderRoleCards();
      renderPrepInputs();
      if (ideaName) {
        ideaName.value = "";
        if (ideaPitch) ideaPitch.value = "";
        if (ideaFun) ideaFun.value = "";
      }
      fillIdeaForm();
      clearIdeaErrors();
      if (ideaStatus) ideaStatus.textContent = "";
      renderIdeaCard();
      renderDiscordInputs();
      renderMessages();
      renderPrep();
      updateProgress();
      var helperResult = document.getElementById("jam-helper-result");
      if (helperResult) helperResult.textContent = "";
      if (helperForm) helperForm.reset();
      activateStep(0);
      announce("Progress reset.");
    });
  }

  /* ---------- Init ---------- */

  function init() {
    syncHeights();
    if (window.ResizeObserver) {
      var header = document.querySelector(".site-header");
      var topbar = document.getElementById("jam-topbar");
      try {
        var ro = new ResizeObserver(syncHeights);
        if (header) ro.observe(header);
        if (topbar) ro.observe(topbar);
      } catch (e) {}
    }
    window.addEventListener("resize", syncHeights);

    initSignupNote();

    var attribution = RJ.getAttribution();
    RJ.track("jam_start_view", {
      utm_source: attribution.utm_source || "direct",
      utm_medium: attribution.utm_medium || "none",
      utm_campaign: attribution.utm_campaign || "none",
      signup: getSignupParam() || ""
    });

    renderFirstTask();
    renderHelperInputs();
    renderRoleCards();
    renderPrepInputs();
    fillIdeaForm();
    renderIdeaCard();
    renderDiscordInputs();
    renderMessages();
    renderPrep();
    updateProgress();

    var info = stepFromHash();
    var firstOpen = firstIncompleteStep();
    var matchingInfo = info && info.step === firstOpen ? info : null;
    if (matchingInfo && matchingInfo.previewRole) {
      previewRole = matchingInfo.previewRole;
      renderPrep();
    }
    activateStep(firstOpen, {
      focus: false,
      announce: false,
      updateHash: !matchingInfo
    });
    if (matchingInfo && matchingInfo.focusRole) {
      var focusRole = matchingInfo.focusRole;
      window.setTimeout(function () {
        scrollToRoleCard(focusRole);
      }, 80);
    }

    window.addEventListener("hashchange", function () {
      var next = stepFromHash();
      if (!next) return;
      if (!canNavigateTo(next.step)) {
        activateStep(firstIncompleteStep());
        return;
      }
      if (next.previewRole) {
        previewRole = next.previewRole;
        renderPrep();
      }
      activateStep(next.step, { focus: !next.focusRole });
      if (next.focusRole) scrollToRoleCard(next.focusRole);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
