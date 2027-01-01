/* =========================================================
   DentaCross v2.0 - 5 Academic Years, Bilingual (EN/AR),
   Visual SVG Hints, Exam Prep Mode, Daily Challenge & Leaderboard
   ========================================================= */
(function () {
  "use strict";

  const STORAGE_KEY = "dentacross_save_v2";
  const YEARS = window.YEARS_DATA || [];
  const LEVELS = window.LEVELS_DATA || [];
  const TERMS_BANK = window.TERMS_BANK || [];
  const DIAGRAMS = window.DENTAL_DIAGRAMS;
  const I18N = window.I18N;

  const BADGES = [
    { id: "first", ico: "🚀", ar: "أول مستوى", en: "First Level", check: (s) => countDone(s) >= 1 },
    { id: "year1", ico: "🦷", ar: "إتمام مرحلة كاملة", en: "Full Year Done", check: (s) => YEARS.some((y) => countYearDone(s, y.id) >= 20) },
    { id: "perfect", ico: "✨", ar: "3 نجوم مثالية", en: "3-Star Perfect", check: (s) => Object.values(s.completed).some((c) => c.stars === 3) },
    { id: "daily1", ico: "📅", ar: "تحدي اليوم", en: "Daily Solver", check: (s) => (s.dailyDoneDates || []).length >= 1 },
    { id: "exam1", ico: "🎯", ar: "بطل الاختبار", en: "Exam Ace", check: (s) => (s.bestExamAcc || 0) >= 80 },
    { id: "words50", ico: "📚", ar: "50 مصطلحاً", en: "50 Terms", check: (s) => Object.keys(s.vocab).length >= 50 },
    { id: "lvl25", ico: "🔥", ar: "إنجاز 25", en: "25 Levels", check: (s) => countDone(s) >= 25 },
    { id: "lvl50", ico: "⚡", ar: "نصف الطريق 50", en: "50 Levels", check: (s) => countDone(s) >= 50 },
    { id: "lvl100", ico: "🏆", ar: "أسطورة البورد", en: "Board Legend", check: (s) => countDone(s) >= 100 },
  ];

  // Realistic offline starter class rivals (replaced/ranked alongside real friend codes)
  const SEED_RIVALS = [
    { name: "Dr. Sara M.", xp: 420, stars: 15, year: 4, seed: true },
    { name: "د. عمر خالد", xp: 850, stars: 28, year: 5, seed: true },
    { name: "Dr. Lina A.", xp: 240, stars: 9, year: 2, seed: true },
    { name: "د. يوسف علي", xp: 610, stars: 21, year: 3, seed: true },
  ];

  const DEFAULT_STATE = () => ({
    completed: {}, // { [levelId]: { stars, bestTime } }
    drafts: {}, // { [levelId]: { letters, hinted, solvedWords, elapsed, mistakes, wordHints } }
    vocab: {}, // { [WORD]: full term object }
    weakTerms: [], // ["ENAMEL", ...]
    bestExamAcc: 0,
    dailyDoneDates: [],
    hints: 12,
    xp: 0,
    streak: 0,
    lastPlayDate: null,
    playerName: "",
    selectedYearPref: 1,
    friends: [], // imported from share codes [{ name, xp, stars, year }]
    settings: {
      uiLang: "ar", // "ar" | "en"
      clueLang: "en", // "en" default per dental students feedback!
      dark: false,
      sound: true,
      haptic: true,
      autoCheck: true,
      showKb: true,
      unlockAll: false,
    },
  });

  // ---- Helpers ----
  const $ = (id) => document.getElementById(id);
  const esc = (str) =>
    String(str ?? "").replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  const keyRC = (r, c) => `${r},${c}`;
  const wordKey = (w) => `${w.dir}:${w.r}:${w.c}`;
  const todayISO = () => new Date().toISOString().slice(0, 10);

  function t() {
    return I18N[state.settings.uiLang] || I18N.ar;
  }

  function fmtTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  }

  function countDone(st) {
    return Object.keys(st.completed).filter((k) => Number(k) >= 1 && Number(k) <= 100).length;
  }

  function countYearDone(st, yearId) {
    const y = YEARS.find((x) => x.id === yearId);
    if (!y) return 0;
    let n = 0;
    for (let i = y.start; i <= y.end; i++) if (st.completed[i]) n++;
    return n;
  }

  function countYearStars(st, yearId) {
    const y = YEARS.find((x) => x.id === yearId);
    if (!y) return 0;
    let s = 0;
    for (let i = y.start; i <= y.end; i++) s += st.completed[i]?.stars || 0;
    return s;
  }

  function totalStars(st) {
    return Object.entries(st.completed)
      .filter(([k]) => Number(k) >= 1 && Number(k) <= 100)
      .reduce((sum, [, c]) => sum + (c.stars || 0), 0);
  }

  function getRank(doneCount) {
    const list = t().ranks;
    let r = list[0];
    for (const item of list) if (doneCount >= item.min) r = item;
    return r;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem("dentacross_save_v1");
      if (!raw) return DEFAULT_STATE();
      const parsed = JSON.parse(raw);
      return {
        ...DEFAULT_STATE(),
        ...parsed,
        settings: { ...DEFAULT_STATE().settings, ...(parsed.settings || {}) },
      };
    } catch (_) {
      return DEFAULT_STATE();
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  // ---- Runtime Variables ----
  let state = loadState();
  let currentView = "home";
  let selectedYearId = null;
  let vocabFilter = "all";

  // Game Session
  let activeLevel = null;
  let activeDraft = null;
  let isDailyMode = false;
  let cellMap = {};
  let activeWord = null;
  let activeDir = "A";
  let activeCell = null;
  let clueLangOverride = null; // temporary per-clue toggle ("en" | "ar")
  let keyboardOpen = false;
  let timerHandle = null;
  let sciToastHandle = null;
  let appToastHandle = null;
  let sheetTab = "A";

  // Exam Session
  let examScope = "all"; // "all" | "weak" | 1..5
  let examCount = "10"; // "10" | "20" | "blitz"
  let examQuestions = [];
  let examIdx = 0;
  let examCorrect = 0;
  let examWrong = 0;
  let examAnswered = false;
  let examClueLang = "en";
  let examTimerHandle = null;
  let examSeconds = 0;

  // ---- Clue Helpers (English default + offline Arabic translation!) ----
  function getEffectiveClueLang() {
    return clueLangOverride || state.settings.clueLang || "en";
  }

  function getClueText(w, lang) {
    return lang === "ar" ? (w.clue_ar || w.clue_en) : (w.clue_en || w.clue_ar);
  }

  function getExpText(w, lang) {
    return lang === "ar" ? (w.exp_ar || w.exp_en) : (w.exp_en || w.exp_ar);
  }

  function getYearName(yObj) {
    return state.settings.uiLang === "en" ? yObj.name_en : yObj.name_ar;
  }

  function getYearSub(yObj) {
    return state.settings.uiLang === "en" ? yObj.sub_en : yObj.sub_ar;
  }

  function getLevelTitle(lv) {
    return state.settings.uiLang === "en" ? (lv.title_en || lv.title_ar) : (lv.title_ar || lv.title_en);
  }

  // ---- Full Bilingual UI Sync ----
  function applyI18N() {
    const tr = t();
    const isEn = state.settings.uiLang === "en";
    document.documentElement.lang = isEn ? "en" : "ar";
    document.documentElement.dir = tr.dir;

    $("brand-name-txt").textContent = tr.appName;
    $("brand-sub-txt").textContent = tr.appSub;
    $("btn-lang-top").textContent = tr.langToggleBtn;
    $("lbl-stat-levels").textContent = tr.statLevels;
    $("lbl-stat-stars").textContent = tr.statStars;
    $("lbl-stat-hints").textContent = tr.statHints;
    $("lbl-stat-terms").textContent = tr.statTerms;
    $("cta-arrow").textContent = isEn ? "→" : "←";
    $("daily-title-txt").textContent = tr.dailyTitle;
    $("daily-sub-txt").textContent = tr.dailySub;
    $("years-heading-txt").textContent = tr.yearsHeading;
    $("years-sub-txt").textContent = tr.yearsSub;
    $("preview-badge").textContent = tr.previewBadge;
    $("btn-back-years").textContent = tr.backYears;

    // Nav labels
    $("nav-lbl-home").textContent = tr.navMap;
    $("nav-lbl-exam").textContent = tr.navExam;
    $("nav-lbl-vocab").textContent = tr.navVocab;
    $("nav-lbl-social").textContent = tr.navSocial;
    $("nav-lbl-settings").textContent = tr.navSettings;

    // Game labels
    $("btn-exit-game").textContent = isEn ? "←" : "→";
    $("lbl-tool-letter").textContent = tr.toolLetter;
    $("lbl-tool-word").textContent = tr.toolWord;
    $("lbl-tool-check").textContent = tr.toolCheck;
    $("lbl-tool-clues").textContent = tr.toolClues;
    $("lbl-tool-flip").textContent = tr.toolFlip;
    $("lbl-tool-clear").textContent = tr.toolClear;
    $("tab-across-btn").textContent = tr.tabAcross;
    $("tab-down-btn").textContent = tr.tabDown;
    $("sci-badge-txt").textContent = tr.sciBadge;
    $("diag-modal-title").textContent = tr.diagramTitle;
    $("btn-close-diag-ok").textContent = tr.diagramClose;
    $("lbl-win-time").textContent = tr.winTime;
    $("lbl-win-bonus").textContent = tr.winBonus;
    $("win-gloss-title-txt").textContent = tr.winGlossTitle;
    $("btn-win-map").textContent = tr.winBackMap;

    // Vocab
    $("vocab-title-txt").textContent = tr.vocabTitle;
    $("vocab-search").placeholder = tr.vocabSearch;

    // Exam
    $("exam-title-txt").textContent = tr.examTitle;
    $("exam-desc-txt").textContent = tr.examSetupDesc;
    $("exam-scope-lbl").textContent = tr.examScopeLbl;
    $("exam-count-lbl").textContent = tr.examCountLbl;
    $("exam-blitz-chip").textContent = tr.examTimerMode;
    $("btn-start-exam").textContent = tr.examStartBtn;
    $("exam-res-title").textContent = tr.examResultTitle;
    $("lbl-exam-acc").textContent = tr.examAccuracy;
    $("lbl-exam-ok").textContent = tr.examCorrect;
    $("lbl-exam-bad").textContent = tr.examWrong;
    $("btn-exam-retry").textContent = tr.examRetry;
    $("btn-exam-back").textContent = tr.examBack;

    // Social
    $("social-title-txt").textContent = tr.socialTitle;
    $("profile-title-txt").textContent = tr.profileTitle;
    $("player-name-input").placeholder = tr.namePlaceholder;
    $("btn-save-name").textContent = tr.saveProfile;
    $("btn-share-score").textContent = tr.shareScoreBtn;
    $("import-title-txt").textContent = tr.importCodeTitle;
    $("btn-import-friend").textContent = tr.importBtn;
    $("lb-title-txt").textContent = tr.lbTitle;
    $("lb-note-txt").textContent = tr.lbNote;
    $("world-prog-title-txt").textContent = tr.worldProgTitle;
    $("badges-title-txt").textContent = tr.badgesTitle;

    // Settings
    $("settings-title-txt").textContent = tr.settingsTitle;
    $("lbl-opt-uilang").textContent = tr.optUiLang;
    $("desc-opt-uilang").textContent = tr.optUiLangDesc;
    $("lbl-opt-cluelang").textContent = tr.optDefaultClue;
    $("desc-opt-cluelang").textContent = tr.optDefaultClueDesc;
    $("lbl-opt-dark").textContent = tr.optDark;
    $("desc-opt-dark").textContent = tr.optDarkDesc;
    $("lbl-opt-sound").textContent = tr.optSound;
    $("desc-opt-sound").textContent = tr.optSoundDesc;
    $("lbl-opt-haptic").textContent = tr.optHaptic;
    $("desc-opt-haptic").textContent = tr.optHapticDesc;
    $("lbl-opt-autocheck").textContent = tr.optAutocheck;
    $("desc-opt-autocheck").textContent = tr.optAutocheckDesc;
    $("lbl-opt-kb").textContent = tr.optKb;
    $("desc-opt-kb").textContent = tr.optKbDesc;
    $("lbl-opt-unlock").textContent = tr.optUnlockAll;
    $("desc-opt-unlock").textContent = tr.optUnlockAllDesc;
    $("reset-title-txt").textContent = tr.resetTitle;
    $("reset-desc-txt").textContent = tr.resetDesc;
    $("btn-reset").textContent = tr.resetBtn;

    // Segmented active states
    $("seg-ui-ar").classList.toggle("active", !isEn);
    $("seg-ui-en").classList.toggle("active", isEn);
    $("seg-clue-en").classList.toggle("active", state.settings.clueLang === "en");
    $("seg-clue-ar").classList.toggle("active", state.settings.clueLang === "ar");

    // Keyboard header text
    const kbHint = document.querySelector(".kb-word-hint");
    if (kbHint) kbHint.textContent = tr.kbLabel;
    const kbHide = document.querySelector(".kb-hide-btn");
    if (kbHide) kbHide.textContent = tr.kbHide;
  }

  function applySettings() {
    document.documentElement.setAttribute("data-theme", state.settings.dark ? "dark" : "light");
    const metaTheme = $("meta-theme-color");
    if (metaTheme) metaTheme.content = state.settings.dark ? "#0c1022" : "#7c3aed";
    $("btn-theme-home").textContent = state.settings.dark ? "☀️" : "🌙";

    $("opt-dark").checked = !!state.settings.dark;
    $("opt-sound").checked = !!state.settings.sound;
    $("opt-haptic").checked = !!state.settings.haptic;
    $("opt-autocheck").checked = !!state.settings.autoCheck;
    $("opt-kb").checked = !!state.settings.showKb;
    $("opt-unlock-all").checked = !!state.settings.unlockAll;

    window.SoundFX.setSound(state.settings.sound);
    window.SoundFX.setHaptic(state.settings.haptic);

    const kb = $("touch-keyboard");
    if (kb && !state.settings.showKb) {
      kb.classList.remove("is-open");
      keyboardOpen = false;
    }

    $("preview-badge").hidden = !state.settings.unlockAll;
    applyI18N();

    if (currentView === "home") renderHome();
    if (currentView === "exam") renderExamScopeChips();
    if (currentView === "vocab") renderVocab();
    if (currentView === "social") renderSocial();
    if (currentView === "game" && activeLevel) {
      updateClueStrip();
      resizeBoard();
    }
  }

  function showToast(msg, ms = 2300) {
    const el = $("app-toast");
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(appToastHandle);
    appToastHandle = setTimeout(() => el.classList.add("hidden"), ms);
  }

  function showSciToast(w) {
    $("sci-toast-en").textContent = w.word;
    $("sci-toast-ar").textContent = w.ar || "";
    $("sci-toast-exp-en").textContent = w.exp_en || "";
    $("sci-toast-exp-ar").textContent = state.settings.uiLang === "ar" ? (w.exp_ar || "") : "";
    const el = $("sci-toast");
    el.classList.remove("hidden");
    clearTimeout(sciToastHandle);
    sciToastHandle = setTimeout(() => el.classList.add("hidden"), 5200);
  }

  // ---- Navigation ----
  function switchView(name) {
    if (currentView === "game" && name !== "game") {
      stopTimer();
      hideKeyboard();
      saveCurrentDraft();
    }
    if (currentView === "exam" && name !== "exam") {
      stopExamTimer();
    }
    currentView = name;
    document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
    $(`view-${name}`).classList.add("active");
    $("bottom-nav").classList.toggle("hidden", name === "game");
    document.querySelectorAll(".nav-btn").forEach((b) => b.classList.toggle("active", b.dataset.view === name));

    if (name === "home") renderHome();
    if (name === "exam") renderExamScopeChips();
    if (name === "vocab") renderVocab();
    if (name === "social") renderSocial();
  }

  // ---- Year-Based Unlocking (ALL 5 Years Open Freely, Levels Sequential Inside Each Year!) ----
  function isLevelUnlocked(lvl) {
    if (state.settings.unlockAll) return true;
    const yObj = YEARS.find((y) => y.id === lvl.year);
    if (!yObj) return true;
    return lvl.id === yObj.start || !!state.completed[lvl.id] || !!state.completed[lvl.id - 1];
  }

  function getContinueLevel() {
    const prefY = YEARS.find((y) => y.id === (state.selectedYearPref || 1)) || YEARS[0];
    for (let i = prefY.start; i <= prefY.end; i++) {
      const lv = LEVELS.find((x) => x.id === i);
      if (lv && !state.completed[i]) return lv;
    }
    return LEVELS.find((x) => !state.completed[x.id]) || LEVELS[LEVELS.length - 1];
  }

  // ---- HOME / 5 YEARS VIEW ----
  function renderHome() {
    const tr = t();
    const done = countDone(state);
    const stars = totalStars(state);
    const rank = getRank(done);

    $("rank-icon").textContent = rank.icon;
    $("rank-title").textContent = rank.title;
    $("stat-xp").textContent = state.xp.toLocaleString("en-US");
    $("stat-streak").textContent = state.streak;
    $("stat-completed").textContent = `${done}/${LEVELS.length}`;
    $("stat-stars").textContent = `${stars}/${LEVELS.length * 3}`;
    $("stat-hints").textContent = state.hints;
    $("stat-words").textContent = Object.keys(state.vocab).length;
    $("xp-bar-fill").style.width = `${Math.min(100, (done / LEVELS.length) * 100)}%`;

    const contLv = getContinueLevel();
    $("cta-text").textContent = done >= LEVELS.length ? tr.replayLvl100 : tr.continueLvl(contLv.year, contLv.idxInYear);
    $("btn-continue").onclick = () => {
      window.SoundFX.tap();
      openLevel(contLv.id);
    };

    // Daily Challenge badge
    const dailyDone = (state.dailyDoneDates || []).includes(todayISO());
    const db = $("daily-badge-txt");
    db.textContent = dailyDone ? tr.dailyDone : tr.dailyPlay;
    db.classList.toggle("done", dailyDone);

    const yearsGrid = $("years-grid");
    const panel = $("year-levels-panel");

    if (selectedYearId !== null) {
      yearsGrid.classList.add("hidden");
      panel.classList.remove("hidden");
      renderYearLevels(selectedYearId);
      return;
    }

    panel.classList.add("hidden");
    yearsGrid.classList.remove("hidden");
    yearsGrid.innerHTML = "";

    YEARS.forEach((y) => {
      const yDone = countYearDone(state, y.id);
      const yStars = countYearStars(state, y.id);
      const card = document.createElement("button");
      card.className = "year-card";
      card.innerHTML = `
        <div class="year-ico-box" style="background:${y.grad}">${y.icon}</div>
        <div class="year-body">
          <div class="year-top-row">
            <div class="year-name">${esc(getYearName(y))}</div>
            <span class="world-range">${y.start}-${y.end}</span>
          </div>
          <div class="year-sub">${esc(getYearSub(y))}</div>
          <div class="world-prog-track">
            <div class="world-prog-fill" style="width:${(yDone / 20) * 100}%; background:${y.grad}"></div>
          </div>
          <div class="world-meta">
            <span>${esc(tr.yearProgress(yDone, 20))}</span>
            <span>⭐ ${yStars}/60</span>
          </div>
        </div>
      `;
      card.onclick = () => {
        window.SoundFX.tap();
        state.selectedYearPref = y.id;
        selectedYearId = y.id;
        saveState();
        renderHome();
      };
      yearsGrid.appendChild(card);
    });
  }

  function renderYearLevels(yearId) {
    const yObj = YEARS.find((x) => x.id === yearId);
    const yLevels = LEVELS.filter((l) => l.year === yearId);
    $("selected-year-title").innerHTML = `<span>${yObj.icon}</span><span>${esc(getYearName(yObj))}</span>`;

    const grid = $("levels-grid");
    grid.innerHTML = "";
    const firstOpen = yLevels.find((l) => isLevelUnlocked(l) && !state.completed[l.id]);

    yLevels.forEach((lv) => {
      const unlocked = isLevelUnlocked(lv);
      const comp = state.completed[lv.id];
      const stars = comp ? comp.stars : 0;
      const isCurr = firstOpen && firstOpen.id === lv.id;

      const tile = document.createElement("button");
      const cls = ["level-tile", unlocked ? "unlocked" : "locked"];
      if (comp) cls.push("done");
      if (isCurr) cls.push("current");
      if (lv.isBoss) cls.push("boss");
      tile.className = cls.join(" ");

      const starStr = unlocked
        ? [1, 2, 3].map((i) => `<span class="${i <= stars ? "" : "dim"}">⭐</span>`).join("")
        : "🔒";

      tile.innerHTML = `
        <div class="lvl-badge">${unlocked ? lv.idxInYear : "🔒"}</div>
        <div class="lvl-info">
          <div class="lvl-name">${lv.isBoss ? "👑 " : ""}${esc(getLevelTitle(lv))}</div>
          <div class="lvl-meta">${lv.words.length} · ${lv.rows}×${lv.cols}</div>
          <div class="lvl-stars">${starStr}</div>
        </div>
      `;
      tile.onclick = () => {
        window.SoundFX.tap();
        if (!unlocked) {
          showToast(t().toastUnlockPrev);
          return;
        }
        openLevel(lv.id);
      };
      grid.appendChild(tile);
    });
  }

  // ---- DAILY CHALLENGE ----
  function openDailyChallenge() {
    const dayStr = todayISO();
    // Deterministic level index across all 100 levels based on calendar date
    let hash = 0;
    for (let i = 0; i < dayStr.length; i++) hash = (hash * 31 + dayStr.charCodeAt(i)) >>> 0;
    const picked = LEVELS[hash % LEVELS.length];
    const dailyLv = {
      ...picked,
      id: `daily_${dayStr}`,
      isDaily: true,
      title_ar: `تحدي اليوم (${dayStr})`,
      title_en: `Daily (${dayStr})`,
    };
    window.SoundFX.tap();
    openLevelObject(dailyLv, true);
  }

  // ---- KEYBOARD VISIBILITY ----
  function showKeyboard() {
    if (!state.settings.showKb) return;
    const kb = $("touch-keyboard");
    if (!kb || keyboardOpen) return;
    keyboardOpen = true;
    kb.classList.add("is-open");
    setTimeout(resizeBoard, 60);
    setTimeout(resizeBoard, 260);
  }

  function hideKeyboard() {
    const kb = $("touch-keyboard");
    if (!kb || !keyboardOpen) return;
    keyboardOpen = false;
    kb.classList.remove("is-open");
    setTimeout(resizeBoard, 60);
    setTimeout(resizeBoard, 260);
  }

  // ---- GAME ENGINE ----
  function openLevel(lvlId) {
    const lv = LEVELS.find((l) => l.id === lvlId);
    if (!lv) return;
    state.selectedYearPref = lv.year;
    saveState();
    openLevelObject(lv, false);
  }

  function openLevelObject(lv, daily) {
    activeLevel = lv;
    isDailyMode = daily;
    clueLangOverride = null;

    if (!state.drafts[lv.id]) {
      state.drafts[lv.id] = { letters: {}, hinted: [], solvedWords: [], elapsed: 0, mistakes: 0, wordHints: 0 };
    }
    activeDraft = state.drafts[lv.id];

    if (!daily && state.completed[lv.id] && activeDraft.solvedWords.length === lv.words.length) {
      activeDraft = { letters: {}, hinted: [], solvedWords: [], elapsed: 0, mistakes: 0, wordHints: 0 };
      state.drafts[lv.id] = activeDraft;
    }

    const yObj = YEARS.find((y) => y.id === lv.year) || YEARS[0];
    $("game-year-icon").textContent = daily ? "📅" : yObj.icon;
    $("game-level-num").textContent = daily
      ? (state.settings.uiLang === "en" ? "DAILY" : "تحدي اليوم")
      : (state.settings.uiLang === "en" ? `Y${lv.year} · L${lv.idxInYear}` : `م${lv.year} · مستوى ${lv.idxInYear}`);
    $("game-level-title").textContent = `${getYearName(yObj)} · ${getLevelTitle(lv)}`;
    $("game-boss-tag").classList.toggle("hidden", !lv.isBoss || daily);
    $("game-hints").textContent = state.hints;
    $("game-timer").textContent = fmtTime(activeDraft.elapsed);

    buildGrid();
    hideKeyboard();
    switchView("game");

    const firstWord = lv.words.find((w) => !activeDraft.solvedWords.includes(wordKey(w))) || lv.words[0];
    selectWord(firstWord, true);
    requestAnimationFrame(() => resizeBoard());
    startTimer();
  }

  function startTimer() {
    stopTimer();
    timerHandle = setInterval(() => {
      if (!activeDraft || currentView !== "game") return;
      activeDraft.elapsed += 1;
      $("game-timer").textContent = fmtTime(activeDraft.elapsed);
      if (activeDraft.elapsed % 10 === 0) saveCurrentDraft();
    }, 1000);
  }

  function stopTimer() {
    if (timerHandle) {
      clearInterval(timerHandle);
      timerHandle = null;
    }
  }

  function saveCurrentDraft() {
    if (!activeLevel || !activeDraft) return;
    state.drafts[activeLevel.id] = activeDraft;
    saveState();
  }

  function buildGrid() {
    const lv = activeLevel;
    const gridEl = $("crossword-grid");
    gridEl.innerHTML = "";
    gridEl.style.gridTemplateColumns = `repeat(${lv.cols}, var(--cell-size))`;
    gridEl.style.gridTemplateRows = `repeat(${lv.rows}, var(--cell-size))`;
    cellMap = {};

    for (let r = 0; r < lv.rows; r++) {
      for (let c = 0; c < lv.cols; c++) {
        if (lv.grid[r][c] !== "#") {
          cellMap[keyRC(r, c)] = { r, c, ch: lv.grid[r][c], num: null, words: [], el: null };
        }
      }
    }

    lv.words.forEach((w) => {
      const dr = w.dir === "D" ? 1 : 0;
      const dc = w.dir === "A" ? 1 : 0;
      const st = cellMap[keyRC(w.r, w.c)];
      if (st && st.num === null) st.num = w.num;
      for (let i = 0; i < w.word.length; i++) {
        const ci = cellMap[keyRC(w.r + dr * i, w.c + dc * i)];
        if (ci) ci.words.push(w);
      }
    });

    for (let r = 0; r < lv.rows; r++) {
      for (let c = 0; c < lv.cols; c++) {
        const info = cellMap[keyRC(r, c)];
        if (!info) {
          const blk = document.createElement("div");
          blk.className = "cell-block";
          gridEl.appendChild(blk);
          continue;
        }
        const el = document.createElement("div");
        el.className = "cell";
        el.setAttribute("role", "gridcell");
        if (info.num !== null) {
          const numEl = document.createElement("span");
          numEl.className = "cell-num";
          numEl.textContent = info.num;
          el.appendChild(numEl);
        }
        const letEl = document.createElement("span");
        letEl.className = "cell-letter";
        letEl.textContent = activeDraft.letters[keyRC(r, c)] || "";
        el.appendChild(letEl);
        el.addEventListener("click", () => handleCellTap(r, c));
        info.el = el;
        gridEl.appendChild(el);
      }
    }
    syncCellStyles();
  }

  function resizeBoard() {
    if (!activeLevel) return;
    const stage = $("board-stage");
    const gridEl = $("crossword-grid");
    const availW = stage.clientWidth - 26;
    const availH = stage.clientHeight - 20;
    if (availW <= 0 || availH <= 0) return;
    const gap = 3;
    const size = Math.max(
      24,
      Math.min(48, Math.floor((availW - gap * (activeLevel.cols - 1)) / activeLevel.cols), Math.floor((availH - gap * (activeLevel.rows - 1)) / activeLevel.rows))
    );
    gridEl.style.setProperty("--cell-size", `${size}px`);
  }

  function getWordCells(w) {
    const out = [];
    const dr = w.dir === "D" ? 1 : 0;
    const dc = w.dir === "A" ? 1 : 0;
    for (let i = 0; i < w.word.length; i++) {
      const k = keyRC(w.r + dr * i, w.c + dc * i);
      if (cellMap[k]) out.push(cellMap[k]);
    }
    return out;
  }

  function isCellSolved(r, c) {
    const info = cellMap[keyRC(r, c)];
    return !!info && info.words.some((w) => activeDraft.solvedWords.includes(wordKey(w)));
  }

  function syncCellStyles() {
    const wordSet = new Set();
    if (activeWord) getWordCells(activeWord).forEach((ci) => wordSet.add(keyRC(ci.r, ci.c)));
    const solvedSet = new Set();
    activeLevel.words.forEach((w) => {
      if (activeDraft.solvedWords.includes(wordKey(w))) {
        getWordCells(w).forEach((ci) => solvedSet.add(keyRC(ci.r, ci.c)));
      }
    });
    const hintedSet = new Set(activeDraft.hinted || []);

    Object.entries(cellMap).forEach(([k, info]) => {
      const el = info.el;
      if (!el) return;
      el.querySelector(".cell-letter").textContent = activeDraft.letters[k] || "";
      el.classList.toggle("in-word", wordSet.has(k));
      el.classList.toggle("solved", solvedSet.has(k));
      el.classList.toggle("hinted", hintedSet.has(k));
      el.classList.toggle("active", !!activeCell && activeCell.r === info.r && activeCell.c === info.c);
    });
    updateClueStrip();
  }

  function updateClueStrip() {
    if (!activeWord) return;
    const tr = t();
    const lang = getEffectiveClueLang();
    const dirTag = $("active-clue-dir");
    dirTag.textContent = activeWord.dir === "A" ? tr.dirAcross : tr.dirDown;
    dirTag.classList.toggle("down", activeWord.dir === "D");
    $("active-clue-num").textContent = `#${activeWord.num}`;
    $("active-clue-len").textContent = tr.lettersCount(activeWord.word.length);

    const textEl = $("active-clue-text");
    textEl.dir = lang === "ar" ? "rtl" : "ltr";
    textEl.textContent = getClueText(activeWord, lang);

    const trBtn = $("btn-tr-clue");
    trBtn.textContent = lang === "en" ? tr.translateBtn : tr.showEnBtn;
    trBtn.classList.toggle("active", clueLangOverride !== null);

    const hasDiag = DIAGRAMS && DIAGRAMS.has(activeWord.diag);
    const diagBtn = $("btn-diag-clue");
    diagBtn.classList.toggle("hidden", !hasDiag);
    diagBtn.textContent = `🔍 ${tr.viewDiagram}`;
  }

  function selectWord(w, pickEditable = false) {
    if (!w) return;
    activeWord = w;
    activeDir = w.dir;
    clueLangOverride = null;
    const cells = getWordCells(w);
    if (pickEditable || !activeCell || !cells.some((c) => c.r === activeCell.r && c.c === activeCell.c)) {
      const target =
        cells.find((ci) => !activeDraft.letters[keyRC(ci.r, ci.c)] && !isCellSolved(ci.r, ci.c)) ||
        cells.find((ci) => !isCellSolved(ci.r, ci.c)) ||
        cells[0];
      activeCell = { r: target.r, c: target.c };
    }
    syncCellStyles();
  }

  function handleCellTap(r, c) {
    window.SoundFX.tap();
    const info = cellMap[keyRC(r, c)];
    if (!info || !info.words.length) return;
    if (activeCell && activeCell.r === r && activeCell.c === c && info.words.length > 1) {
      const alt = info.words.find((w) => w.dir !== activeDir) || info.words[0];
      activeWord = alt;
      activeDir = alt.dir;
      clueLangOverride = null;
      syncCellStyles();
      if (!isCellSolved(r, c)) showKeyboard();
      return;
    }
    activeCell = { r, c };
    const pref = info.words.find((w) => w.dir === activeDir) || info.words[0];
    if (pref !== activeWord) clueLangOverride = null;
    activeWord = pref;
    activeDir = pref.dir;
    syncCellStyles();
    if (!isCellSolved(r, c)) showKeyboard();
    else hideKeyboard();
  }

  function flipDirection() {
    if (!activeCell) return;
    const info = cellMap[keyRC(activeCell.r, activeCell.c)];
    if (!info) return;
    if (info.words.length > 1) {
      window.SoundFX.tap();
      const alt = info.words.find((w) => w.dir !== activeDir) || info.words[0];
      activeWord = alt;
      activeDir = alt.dir;
      clueLangOverride = null;
      syncCellStyles();
    } else {
      showToast(t().toastOneDir);
    }
  }

  function moveToNextClue(step = 1) {
    if (!activeLevel) return;
    window.SoundFX.tap();
    const words = activeLevel.words;
    const idx = activeWord ? words.indexOf(activeWord) : 0;
    for (let i = 1; i <= words.length; i++) {
      const cand = words[(idx + step * i + words.length * 2) % words.length];
      if (!activeDraft.solvedWords.includes(wordKey(cand))) {
        selectWord(cand, true);
        return;
      }
    }
    selectWord(words[(idx + step + words.length) % words.length], true);
  }

  function inputLetter(ch) {
    if (!activeLevel || !activeCell || !activeWord) return;
    const letter = ch.toUpperCase();
    if (!/^[A-Z]$/.test(letter)) return;
    const k = keyRC(activeCell.r, activeCell.c);
    if (!isCellSolved(activeCell.r, activeCell.c)) {
      activeDraft.letters[k] = letter;
      const el = cellMap[k]?.el;
      if (el) {
        el.classList.remove("wrong", "pop");
        void el.offsetWidth;
        el.classList.add("pop");
      }
      window.SoundFX.type();
    }
    const cells = getWordCells(activeWord);
    const curIdx = cells.findIndex((ci) => ci.r === activeCell.r && ci.c === activeCell.c);
    let moved = false;
    for (let i = curIdx + 1; i < cells.length; i++) {
      const ck = keyRC(cells[i].r, cells[i].c);
      if (!isCellSolved(cells[i].r, cells[i].c) && !activeDraft.letters[ck]) {
        activeCell = { r: cells[i].r, c: cells[i].c };
        moved = true;
        break;
      }
    }
    if (!moved && curIdx < cells.length - 1) {
      for (let i = curIdx + 1; i < cells.length; i++) {
        if (!isCellSolved(cells[i].r, cells[i].c)) {
          activeCell = { r: cells[i].r, c: cells[i].c };
          break;
        }
      }
    }
    syncCellStyles();
    if (state.settings.autoCheck) checkCompletedWords(cellMap[k]?.words || [activeWord], false);
    saveCurrentDraft();
  }

  function handleBackspace() {
    if (!activeLevel || !activeCell || !activeWord) return;
    const k = keyRC(activeCell.r, activeCell.c);
    const cells = getWordCells(activeWord);
    const curIdx = cells.findIndex((ci) => ci.r === activeCell.r && ci.c === activeCell.c);
    if (activeDraft.letters[k] && !isCellSolved(activeCell.r, activeCell.c)) {
      delete activeDraft.letters[k];
      cellMap[k]?.el?.classList.remove("wrong");
      window.SoundFX.erase();
    } else if (curIdx > 0) {
      for (let i = curIdx - 1; i >= 0; i--) {
        if (!isCellSolved(cells[i].r, cells[i].c)) {
          activeCell = { r: cells[i].r, c: cells[i].c };
          const pk = keyRC(activeCell.r, activeCell.c);
          delete activeDraft.letters[pk];
          cellMap[pk]?.el?.classList.remove("wrong");
          window.SoundFX.erase();
          break;
        }
      }
    }
    syncCellStyles();
    saveCurrentDraft();
  }

  function checkCompletedWords(wordsToCheck, manual) {
    let newlySolved = null;
    let hadWrong = false;
    wordsToCheck.forEach((w) => {
      const wk = wordKey(w);
      if (activeDraft.solvedWords.includes(wk)) return;
      const cells = getWordCells(w);
      if (!cells.every((ci) => !!activeDraft.letters[keyRC(ci.r, ci.c)])) return;
      const guess = cells.map((ci) => activeDraft.letters[keyRC(ci.r, ci.c)]).join("");
      if (guess === w.word) {
        activeDraft.solvedWords.push(wk);
        newlySolved = w;
        state.vocab[w.word] = {
          word: w.word,
          ar: w.ar,
          clue_ar: w.clue_ar,
          exp_ar: w.exp_ar,
          clue_en: w.clue_en,
          exp_en: w.exp_en,
          year: w.year,
          world: w.world,
          diag: w.diag,
        };
        cells.forEach((ci, idx) => {
          setTimeout(() => {
            ci.el?.classList.remove("wrong", "pop");
            void ci.el?.offsetWidth;
            ci.el?.classList.add("pop");
          }, idx * 45);
        });
      } else {
        hadWrong = true;
        if (!manual) activeDraft.mistakes += 1;
        cells.forEach((ci) => {
          const ck = keyRC(ci.r, ci.c);
          if (activeDraft.letters[ck] !== ci.ch && !isCellSolved(ci.r, ci.c)) {
            ci.el?.classList.remove("wrong");
            void ci.el?.offsetWidth;
            ci.el?.classList.add("wrong");
          }
        });
      }
    });

    if (newlySolved) {
      window.SoundFX.wordSolved();
      showSciToast(newlySolved);
      syncCellStyles();
      if (activeDraft.solvedWords.length === activeLevel.words.length) handleLevelComplete();
      else if (activeWord && activeDraft.solvedWords.includes(wordKey(activeWord))) {
        setTimeout(() => moveToNextClue(1), 240);
      }
      return true;
    }
    if (hadWrong) {
      window.SoundFX.wrong();
      showToast(t().toastWrong);
    }
    return false;
  }

  function checkBoardManual() {
    window.SoundFX.tap();
    if (!activeLevel) return;
    let wrongCount = 0, filledAny = false;
    Object.entries(cellMap).forEach(([k, info]) => {
      const val = activeDraft.letters[k];
      if (!val) return;
      filledAny = true;
      if (val !== info.ch && !isCellSolved(info.r, info.c)) {
        wrongCount++;
        info.el?.classList.remove("wrong");
        void info.el?.offsetWidth;
        info.el?.classList.add("wrong");
      }
    });
    const solved = checkCompletedWords(activeLevel.words, true);
    if (!solved) {
      if (!filledAny) showToast(t().toastNoLetters);
      else if (wrongCount > 0) {
        activeDraft.mistakes += 1;
        window.SoundFX.wrong();
        showToast(t().toastWrongCount(wrongCount));
      } else showToast(t().toastAllRightSoFar);
    }
    saveCurrentDraft();
  }

  function revealLetter() {
    if (!activeLevel || !activeWord) return;
    if (state.hints < 1) {
      showToast(t().toastNoHints);
      window.SoundFX.wrong();
      return;
    }
    let target = activeCell && cellMap[keyRC(activeCell.r, activeCell.c)];
    if (!target || isCellSolved(target.r, target.c) || activeDraft.letters[keyRC(target.r, target.c)] === target.ch) {
      target = getWordCells(activeWord).find(
        (ci) => !isCellSolved(ci.r, ci.c) && activeDraft.letters[keyRC(ci.r, ci.c)] !== ci.ch
      );
    }
    if (!target) {
      showToast(t().toastAlreadySolved);
      return;
    }
    state.hints -= 1;
    $("game-hints").textContent = state.hints;
    const tk = keyRC(target.r, target.c);
    activeDraft.letters[tk] = target.ch;
    if (!activeDraft.hinted.includes(tk)) activeDraft.hinted.push(tk);
    activeCell = { r: target.r, c: target.c };
    target.el?.classList.remove("wrong", "pop");
    void target.el?.offsetWidth;
    target.el?.classList.add("pop");
    window.SoundFX.hint();
    syncCellStyles();
    checkCompletedWords(target.words, false);
    saveCurrentDraft();
  }

  function revealWord() {
    if (!activeLevel || !activeWord) return;
    if (activeDraft.solvedWords.includes(wordKey(activeWord))) {
      showToast(t().toastAlreadySolved);
      return;
    }
    if (state.hints < 2) {
      showToast(t().toastNeed2Hints);
      window.SoundFX.wrong();
      return;
    }
    state.hints -= 2;
    activeDraft.wordHints += 1;
    $("game-hints").textContent = state.hints;
    window.SoundFX.hint();
    getWordCells(activeWord).forEach((ci) => {
      const ck = keyRC(ci.r, ci.c);
      activeDraft.letters[ck] = ci.ch;
      if (!activeDraft.hinted.includes(ck)) activeDraft.hinted.push(ck);
      ci.el?.classList.remove("wrong");
    });
    syncCellStyles();
    checkCompletedWords(activeLevel.words, false);
    saveCurrentDraft();
  }

  function clearActiveWord() {
    if (!activeWord) return;
    let cleared = 0;
    getWordCells(activeWord).forEach((ci) => {
      if (!isCellSolved(ci.r, ci.c)) {
        const k = keyRC(ci.r, ci.c);
        if (activeDraft.letters[k]) {
          delete activeDraft.letters[k];
          ci.el?.classList.remove("wrong");
          cleared++;
        }
      }
    });
    if (cleared) {
      window.SoundFX.erase();
      syncCellStyles();
      saveCurrentDraft();
    } else showToast(t().toastNothingClear);
  }

  function openDiagramModal(wordObj) {
    if (!wordObj || !DIAGRAMS || !DIAGRAMS.has(wordObj.diag)) return;
    window.SoundFX.tap();
    $("diag-svg-wrap").innerHTML = DIAGRAMS.get(wordObj.diag);
    const lang = getEffectiveClueLang();
    $("diag-modal-clue").dir = lang === "ar" ? "rtl" : "ltr";
    $("diag-modal-clue").textContent = getClueText(wordObj, lang);
    $("diagram-modal").classList.remove("hidden");
  }

  function handleLevelComplete() {
    stopTimer();
    hideKeyboard();
    const tr = t();
    const lv = activeLevel;

    let stars = 3;
    if (activeDraft.wordHints >= 2 || activeDraft.mistakes >= 5) stars = 1;
    else if (activeDraft.wordHints >= 1 || activeDraft.mistakes >= 2) stars = 2;

    const today = todayISO();
    if (state.lastPlayDate !== today) {
      state.streak = state.lastPlayDate ? state.streak + 1 : 1;
      state.lastPlayDate = today;
    }

    let xpEarned = 30;
    let bonusHints = 0;

    if (isDailyMode) {
      const firstDaily = !(state.dailyDoneDates || []).includes(today);
      if (firstDaily) {
        state.dailyDoneDates = [...(state.dailyDoneDates || []), today];
        xpEarned = 150;
        bonusHints = 3;
      }
    } else {
      const isFirst = !state.completed[lv.id];
      const prev = state.completed[lv.id];
      state.completed[lv.id] = {
        stars: Math.max(stars, prev?.stars || 0),
        bestTime: prev?.bestTime ? Math.min(prev.bestTime, activeDraft.elapsed) : activeDraft.elapsed,
      };
      if (isFirst) {
        xpEarned = lv.isBoss ? 220 : 90 + lv.words.length * 10 + stars * 15;
        bonusHints = lv.isBoss ? 3 : 2;
      }
    }

    state.xp += xpEarned;
    state.hints += bonusHints;
    saveState();

    window.SoundFX.levelWin();
    launchConfetti();

    $("win-heading").textContent = !isDailyMode && lv.id === 100
      ? tr.winDone100
      : tr.winMsgs[(Number(lv.id) || 0) % tr.winMsgs.length];
    $("win-subtitle").textContent = isDailyMode ? tr.winDailySub : tr.winSub(lv.year, lv.idxInYear);
    $("win-time").textContent = fmtTime(activeDraft.elapsed);
    $("win-xp").textContent = `+${xpEarned}`;
    $("win-bonus").textContent = bonusHints ? `+${bonusHints} 💡` : "—";

    $("win-stars").querySelectorAll(".star").forEach((s, i) => {
      s.classList.remove("on", "off");
      void s.offsetWidth;
      s.classList.add(i < stars ? "on" : "off");
    });

    const gloss = $("win-glossary");
    gloss.innerHTML = "";
    lv.words.forEach((w) => {
      const item = document.createElement("div");
      item.className = "gloss-item";
      item.innerHTML = `
        <div class="gloss-top">
          <span>${esc(w.ar)}</span>
          <span class="gloss-en" dir="ltr">${esc(w.word)}</span>
        </div>
        <div dir="ltr">${esc(w.exp_en)}</div>
        ${state.settings.uiLang === "ar" ? `<div style="margin-top:2px;opacity:.88">${esc(w.exp_ar)}</div>` : ""}
      `;
      gloss.appendChild(item);
    });

    const nextBtn = $("btn-win-next");
    if (!isDailyMode && lv.id < LEVELS.length) {
      const nextLv = LEVELS.find((l) => l.id === lv.id + 1);
      nextBtn.textContent = tr.winNext(nextLv ? nextLv.idxInYear : lv.id + 1);
      nextBtn.onclick = () => {
        window.SoundFX.tap();
        $("win-modal").classList.add("hidden");
        openLevel(lv.id + 1);
      };
    } else {
      nextBtn.textContent = tr.winBackMap;
      nextBtn.onclick = () => {
        window.SoundFX.tap();
        $("win-modal").classList.add("hidden");
        switchView("home");
      };
    }

    setTimeout(() => $("win-modal").classList.remove("hidden"), 360);
  }

  // ---- CLUES BOTTOM SHEET ----
  function openCluesSheet() {
    if (!activeLevel) return;
    window.SoundFX.tap();
    sheetTab = activeDir || "A";
    renderCluesSheet();
    $("clues-sheet").classList.remove("hidden");
  }

  function renderCluesSheet() {
    const tr = t();
    $("sheet-title-txt").textContent = tr.sheetTitle(activeDraft.solvedWords.length, activeLevel.words.length);
    document.querySelectorAll(".sheet-tab").forEach((tab) => tab.classList.toggle("active", tab.dataset.tab === sheetTab));
    const list = $("sheet-clues-list");
    list.innerHTML = "";
    const lang = state.settings.clueLang || "en";
    activeLevel.words.filter((w) => w.dir === sheetTab).forEach((w) => {
      const solved = activeDraft.solvedWords.includes(wordKey(w));
      const isAct = activeWord && wordKey(activeWord) === wordKey(w);
      const btn = document.createElement("button");
      btn.className = `clue-item ${solved ? "solved" : ""} ${isAct ? "active" : ""}`;
      btn.innerHTML = `
        <div class="clue-item-num">${solved ? "✓" : w.num}</div>
        <div class="clue-item-body">
          <div dir="${lang === "ar" ? "rtl" : "ltr"}">${esc(getClueText(w, lang))}</div>
          <div class="clue-item-len">${tr.lettersCount(w.word.length)} ${w.diag ? "· 🔍" : ""} ${solved ? `· <span dir="ltr">${w.word}</span> (${esc(w.ar)})` : ""}</div>
        </div>
      `;
      btn.onclick = () => {
        window.SoundFX.tap();
        selectWord(w, true);
        $("clues-sheet").classList.add("hidden");
      };
      list.appendChild(btn);
    });
  }

  // ---- EXAM PREP MODE (INBDE / SMLE / YEAR FINALS) ----
  function renderExamScopeChips() {
    const tr = t();
    const wrap = $("exam-scope-chips");
    wrap.innerHTML = "";
    const opts = [
      { id: "all", lbl: tr.examAllYears },
      ...YEARS.map((y) => ({ id: y.id, lbl: `${y.icon} ${getYearName(y)}` })),
      { id: "weak", lbl: `🧠 ${tr.examWeakOnly} (${(state.weakTerms || []).length})` },
    ];
    opts.forEach((o) => {
      const btn = document.createElement("button");
      btn.className = `chip-btn ${examScope === o.id ? "active" : ""}`;
      btn.textContent = o.lbl;
      btn.onclick = () => {
        window.SoundFX.tap();
        examScope = o.id;
        renderExamScopeChips();
      };
      wrap.appendChild(btn);
    });
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function startExam() {
    window.SoundFX.tap();
    let pool = TERMS_BANK;
    if (examScope === "weak") {
      const wSet = new Set(state.weakTerms || []);
      pool = TERMS_BANK.filter((x) => wSet.has(x.word));
      if (!pool.length) {
        showToast(t().examNoWeak);
        return;
      }
    } else if (typeof examScope === "number") {
      pool = TERMS_BANK.filter((x) => x.year === examScope);
    }

    const totalQ = examCount === "blitz" ? Math.min(30, pool.length) : Math.min(Number(examCount) || 10, pool.length);
    const chosen = shuffle(pool).slice(0, totalQ);

    examQuestions = chosen.map((term) => {
      const distractPool = TERMS_BANK.filter((x) => x.word !== term.word && (x.year === term.year || x.world === term.world));
      const distractors = shuffle(distractPool.length >= 3 ? distractPool : TERMS_BANK.filter((x) => x.word !== term.word)).slice(0, 3);
      return {
        term,
        options: shuffle([term, ...distractors]),
      };
    });

    examIdx = 0;
    examCorrect = 0;
    examWrong = 0;
    examClueLang = state.settings.clueLang || "en";
    examSeconds = examCount === "blitz" ? 120 : 0;

    $("exam-setup").classList.add("hidden");
    $("exam-results").classList.add("hidden");
    $("exam-runner").classList.remove("hidden");

    stopExamTimer();
    examTimerHandle = setInterval(() => {
      if (currentView !== "exam") return;
      if (examCount === "blitz") {
        examSeconds -= 1;
        $("exam-timer").textContent = fmtTime(Math.max(0, examSeconds));
        if (examSeconds <= 0) finishExam();
      } else {
        examSeconds += 1;
        $("exam-timer").textContent = fmtTime(examSeconds);
      }
    }, 1000);
    $("exam-timer").textContent = fmtTime(examSeconds);

    renderExamQuestion();
  }

  function stopExamTimer() {
    if (examTimerHandle) {
      clearInterval(examTimerHandle);
      examTimerHandle = null;
    }
  }

  function renderExamQuestion() {
    const tr = t();
    const q = examQuestions[examIdx];
    examAnswered = false;
    $("exam-q-progress").textContent = tr.examQProgress(examIdx + 1, examQuestions.length);
    $("exam-prog-fill").style.width = `${((examIdx + 1) / examQuestions.length) * 100}%`;

    const qEl = $("exam-question-txt");
    qEl.dir = examClueLang === "ar" ? "rtl" : "ltr";
    qEl.textContent = getClueText(q.term, examClueLang);
    $("btn-exam-tr").textContent = examClueLang === "en" ? tr.translateBtn : tr.showEnBtn;

    const diagBox = $("exam-diag-box");
    if (DIAGRAMS && DIAGRAMS.has(q.term.diag)) {
      diagBox.innerHTML = DIAGRAMS.get(q.term.diag);
      diagBox.classList.remove("hidden");
    } else {
      diagBox.classList.add("hidden");
      diagBox.innerHTML = "";
    }

    const optsEl = $("exam-options");
    optsEl.innerHTML = "";
    q.options.forEach((opt) => {
      const btn = document.createElement("button");
      btn.className = "exam-opt";
      btn.textContent = opt.word;
      btn.onclick = () => answerExamOption(btn, opt.word === q.term.word, q.term);
      optsEl.appendChild(btn);
    });

    $("exam-feedback").classList.add("hidden");
    $("btn-exam-next").classList.add("hidden");
  }

  function answerExamOption(btn, isOk, term) {
    if (examAnswered) return;
    examAnswered = true;
    const tr = t();
    const allBtns = $("exam-options").querySelectorAll(".exam-opt");
    allBtns.forEach((b) => {
      if (b.textContent === term.word) b.classList.add("correct");
      b.disabled = true;
    });

    if (isOk) {
      examCorrect++;
      window.SoundFX.wordSolved();
      state.xp += 12;
      state.weakTerms = (state.weakTerms || []).filter((w) => w !== term.word);
      state.vocab[term.word] = { ...term };
    } else {
      examWrong++;
      btn.classList.add("wrong");
      window.SoundFX.wrong();
      if (!(state.weakTerms || []).includes(term.word)) {
        state.weakTerms = [...(state.weakTerms || []), term.word];
      }
    }
    saveState();

    const fb = $("exam-feedback");
    fb.innerHTML = `<strong dir="ltr">${esc(term.word)}</strong> — <strong>${esc(term.ar)}</strong><div dir="ltr" style="margin-top:3px">${esc(term.exp_en)}</div>${state.settings.uiLang === "ar" ? `<div style="margin-top:2px">${esc(term.exp_ar)}</div>` : ""}`;
    fb.classList.remove("hidden");

    const nextBtn = $("btn-exam-next");
    nextBtn.textContent = examIdx + 1 >= examQuestions.length ? tr.examFinish : tr.examNext;
    nextBtn.classList.remove("hidden");
  }

  function finishExam() {
    stopExamTimer();
    const total = Math.max(1, examCorrect + examWrong);
    const acc = Math.round((examCorrect / total) * 100);
    if (acc > (state.bestExamAcc || 0)) state.bestExamAcc = acc;
    if (acc >= 80) {
      state.hints += 1;
      launchConfetti();
      window.SoundFX.levelWin();
    }
    saveState();

    $("exam-runner").classList.add("hidden");
    $("exam-results").classList.remove("hidden");
    $("exam-res-acc").textContent = `${acc}%`;
    $("exam-res-ok").textContent = examCorrect;
    $("exam-res-bad").textContent = examWrong;
  }

  // ---- VOCABULARY NOTEBOOK (Bilingual + Filter by Year 1..5) ----
  function renderVocab() {
    const tr = t();
    const entries = Object.values(state.vocab);
    $("vocab-count-badge").textContent = tr.vocabCount(entries.length);

    const filters = $("vocab-filters");
    filters.innerHTML = "";
    const allChip = document.createElement("button");
    allChip.className = `chip-btn ${vocabFilter === "all" ? "active" : ""}`;
    allChip.textContent = tr.filterAll;
    allChip.onclick = () => { vocabFilter = "all"; renderVocab(); };
    filters.appendChild(allChip);

    YEARS.forEach((y) => {
      const btn = document.createElement("button");
      btn.className = `chip-btn ${vocabFilter === y.id ? "active" : ""}`;
      btn.textContent = `${y.icon} ${getYearName(y)}`;
      btn.onclick = () => { vocabFilter = y.id; renderVocab(); };
      filters.appendChild(btn);
    });

    const q = ($("vocab-search").value || "").trim().toLowerCase();
    const list = $("vocab-list");
    list.innerHTML = "";
    const filtered = entries
      .filter((item) => {
        if (vocabFilter !== "all" && item.year !== vocabFilter) return false;
        if (!q) return true;
        return (
          item.word.toLowerCase().includes(q) ||
          (item.ar || "").toLowerCase().includes(q) ||
          (item.exp_en || "").toLowerCase().includes(q) ||
          (item.exp_ar || "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.word.localeCompare(b.word));

    if (!filtered.length) {
      list.innerHTML = `<div class="empty-state"><div class="big-ico">📖</div><p>${entries.length === 0 ? tr.vocabEmpty : tr.vocabNoMatch}</p></div>`;
      return;
    }

    filtered.forEach((item) => {
      const yObj = YEARS.find((y) => y.id === item.year) || YEARS[0];
      const card = document.createElement("div");
      card.className = "vocab-card";
      card.innerHTML = `
        <div class="vocab-card-top">
          <div class="vocab-ar">${yObj.icon} ${esc(item.ar)} <span class="vocab-year-tag">${esc(getYearName(yObj))}</span></div>
          <div class="vocab-en" dir="ltr">${esc(item.word)}</div>
        </div>
        <div class="vocab-exp-en" dir="ltr">${esc(item.exp_en || item.exp || "")}</div>
        ${state.settings.uiLang === "ar" && item.exp_ar ? `<div class="vocab-exp-ar" dir="rtl">${esc(item.exp_ar)}</div>` : ""}
      `;
      list.appendChild(card);
    });
  }

  // ---- SOCIAL / LEADERBOARD / FRIEND CODES ----
  function makeShareCode() {
    const payload = {
      n: (state.playerName || (state.settings.uiLang === "en" ? "Student" : "طالب أسنان")).slice(0, 24),
      x: state.xp,
      s: totalStars(state),
      y: state.selectedYearPref || 1,
    };
    const b64 = btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
    return `DC2-${b64}`;
  }

  function parseShareCode(code) {
    const clean = (code || "").trim();
    if (!clean.startsWith("DC2-")) return null;
    try {
      const data = JSON.parse(decodeURIComponent(escape(atob(clean.slice(4)))));
      if (typeof data.n !== "string" || typeof data.x !== "number") return null;
      return { name: data.n.slice(0, 24), xp: Math.max(0, Math.floor(data.x)), stars: Math.max(0, Math.floor(data.s || 0)), year: Math.min(5, Math.max(1, data.y || 1)) };
    } catch (_) {
      return null;
    }
  }

  function renderSocial() {
    const tr = t();
    const done = countDone(state);
    $("stats-rank-badge").textContent = `${getRank(done).icon} ${done}/100`;
    $("player-name-input").value = state.playerName || "";

    const me = {
      name: state.playerName || (state.settings.uiLang === "en" ? "You" : "أنت"),
      xp: state.xp,
      stars: totalStars(state),
      year: state.selectedYearPref || 1,
      me: true,
    };

    const allRows = [me, ...(state.friends || []), ...SEED_RIVALS]
      .sort((a, b) => b.xp - a.xp || b.stars - a.stars)
      .slice(0, 12);

    const lbEl = $("leaderboard-list");
    lbEl.innerHTML = "";
    allRows.forEach((p, idx) => {
      const medal = idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : String(idx + 1);
      const row = document.createElement("div");
      row.className = `lb-row ${p.me ? "me" : ""}`;
      row.innerHTML = `
        <div class="lb-rank">${medal}</div>
        <div class="lb-info">
          <div class="lb-name">${esc(p.name)} ${p.me ? `<span class="badge-pill">${esc(tr.youTag)}</span>` : ""}</div>
          <div class="lb-sub">Y${p.year} · ⭐ ${p.stars}</div>
        </div>
        <div class="lb-xp">${p.xp} XP</div>
      `;
      lbEl.appendChild(row);
    });

    const bars = $("year-progress-bars");
    bars.innerHTML = "";
    YEARS.forEach((y) => {
      const yd = countYearDone(state, y.id);
      const pct = Math.round((yd / 20) * 100);
      const row = document.createElement("div");
      row.className = "prog-row";
      row.innerHTML = `
        <div class="prog-row-head"><span>${y.icon} ${esc(getYearName(y))}</span><span>${yd}/20 (${pct}%)</span></div>
        <div class="world-prog-track"><div class="world-prog-fill" style="width:${pct}%; background:${y.grad}"></div></div>
      `;
      bars.appendChild(row);
    });

    const bGrid = $("badges-grid");
    bGrid.innerHTML = "";
    BADGES.forEach((b) => {
      const earned = b.check(state);
      const box = document.createElement("div");
      box.className = `badge-box ${earned ? "earned" : "locked"}`;
      box.innerHTML = `<div class="badge-ico">${b.ico}</div><div class="badge-name">${esc(state.settings.uiLang === "en" ? b.en : b.ar)}</div>`;
      bGrid.appendChild(box);
    });
  }

  // ---- TOUCH KEYBOARD ----
  function buildTouchKeyboard() {
    const kb = $("touch-keyboard");
    kb.innerHTML = "";
    const head = document.createElement("div");
    head.className = "kb-head";
    head.innerHTML = `<span class="kb-word-hint">${t().kbLabel}</span>`;
    const hideBtn = document.createElement("button");
    hideBtn.type = "button";
    hideBtn.className = "kb-hide-btn";
    hideBtn.textContent = t().kbHide;
    hideBtn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      hideKeyboard();
    });
    head.appendChild(hideBtn);
    kb.appendChild(head);

    [
      ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"],
      ["A", "S", "D", "F", "G", "H", "J", "K", "L"],
      ["FLIP", "Z", "X", "C", "V", "B", "N", "M", "BACK"],
    ].forEach((row) => {
      const rEl = document.createElement("div");
      rEl.className = "kb-row";
      row.forEach((k) => {
        const btn = document.createElement("button");
        btn.type = "button";
        if (k === "FLIP") {
          btn.className = "kb-key kb-wide kb-accent";
          btn.textContent = "⇄";
          btn.addEventListener("pointerdown", (e) => { e.preventDefault(); flipDirection(); });
        } else if (k === "BACK") {
          btn.className = "kb-key kb-wide";
          btn.textContent = "⌫";
          btn.addEventListener("pointerdown", (e) => { e.preventDefault(); handleBackspace(); });
        } else {
          btn.className = "kb-key";
          btn.textContent = k;
          btn.addEventListener("pointerdown", (e) => { e.preventDefault(); inputLetter(k); });
        }
        rEl.appendChild(btn);
      });
      kb.appendChild(rEl);
    });
  }

  // ---- PHYSICAL KEYBOARD ----
  function onKeyDown(e) {
    if (currentView !== "game" || !activeLevel) return;
    if (!$("clues-sheet").classList.contains("hidden") || !$("win-modal").classList.contains("hidden") || !$("diagram-modal").classList.contains("hidden")) {
      if (e.key === "Escape") {
        $("clues-sheet").classList.add("hidden");
        $("diagram-modal").classList.add("hidden");
      }
      return;
    }
    if (e.key === "Escape") { hideKeyboard(); return; }
    if (/^[a-zA-Z]$/.test(e.key)) { e.preventDefault(); inputLetter(e.key); }
    else if (e.key === "Backspace" || e.key === "Delete") { e.preventDefault(); handleBackspace(); }
    else if (e.key === " " || e.key === "Tab") {
      e.preventDefault();
      if (e.key === "Tab") moveToNextClue(e.shiftKey ? -1 : 1);
      else flipDirection();
    } else if (e.key === "Enter") { e.preventDefault(); moveToNextClue(1); }
    else if (e.key.startsWith("Arrow") && activeCell) {
      e.preventDefault();
      const [dr, dc] = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
      let nr = activeCell.r + dr, nc = activeCell.c + dc;
      while (nr >= 0 && nr < activeLevel.rows && nc >= 0 && nc < activeLevel.cols) {
        if (cellMap[keyRC(nr, nc)]) {
          activeCell = { r: nr, c: nc };
          const info = cellMap[keyRC(nr, nc)];
          const pref = info.words.find((w) => w.dir === (dc !== 0 ? "A" : "D")) || info.words[0];
          activeWord = pref; activeDir = pref.dir; clueLangOverride = null;
          syncCellStyles();
          break;
        }
        nr += dr; nc += dc;
      }
    }
  }

  // ---- CONFETTI ----
  function launchConfetti() {
    const canvas = $("confetti-canvas");
    const ctx = canvas.getContext("2d");
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const colors = ["#7c3aed", "#06b6d4", "#f43f5e", "#f59e0b", "#10b981", "#fde047"];
    const parts = Array.from({ length: 85 }, () => ({
      x: canvas.width * 0.5 + (Math.random() - 0.5) * 140,
      y: canvas.height * 0.42,
      vx: (Math.random() - 0.5) * 11,
      vy: -Math.random() * 13 - 4,
      s: Math.random() * 7 + 5,
      c: colors[Math.floor(Math.random() * colors.length)],
      r: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.25,
      life: 1,
    }));
    let frame = 0;
    function tick() {
      frame++;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let alive = 0;
      parts.forEach((p) => {
        if (p.life <= 0) return;
        alive++;
        p.x += p.vx; p.y += p.vy; p.vy += 0.36; p.r += p.vr; p.life -= 0.012;
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.r);
        ctx.fillStyle = p.c;
        ctx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * 0.65);
        ctx.restore();
      });
      if (alive > 0 && frame < 140) requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    requestAnimationFrame(tick);
  }

  // ---- GESTURE LOCK (no pinch-zoom on mobile) ----
  function lockMobileGestures() {
    ["touchstart", "touchmove"].forEach((ev) => {
      document.addEventListener(ev, (e) => { if (e.touches && e.touches.length > 1) e.preventDefault(); }, { passive: false });
    });
    ["gesturestart", "gesturechange", "gestureend"].forEach((ev) => {
      document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
    });
    document.addEventListener("wheel", (e) => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
  }

  // ---- EVENTS ----
  function bindEvents() {
    document.querySelectorAll(".nav-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        window.SoundFX.tap();
        if (btn.dataset.view === "home") selectedYearId = null;
        switchView(btn.dataset.view);
      });
    });

    $("btn-back-years").addEventListener("click", () => { window.SoundFX.tap(); selectedYearId = null; renderHome(); });
    $("btn-daily-card").addEventListener("click", openDailyChallenge);

    $("btn-lang-top").addEventListener("click", () => {
      state.settings.uiLang = state.settings.uiLang === "ar" ? "en" : "ar";
      saveState(); applySettings(); window.SoundFX.tap();
    });
    $("btn-theme-home").addEventListener("click", () => {
      state.settings.dark = !state.settings.dark;
      saveState(); applySettings(); window.SoundFX.tap();
    });

    // Game buttons
    $("btn-exit-game").addEventListener("click", () => { window.SoundFX.tap(); hideKeyboard(); switchView("home"); });
    $("board-stage").addEventListener("click", (e) => {
      if (e.target === $("board-stage") || e.target === $("crossword-grid") || e.target.classList.contains("cell-block")) hideKeyboard();
    });
    $("view-game").addEventListener("click", (e) => { if (e.target === $("view-game")) hideKeyboard(); });

    $("btn-prev-clue").addEventListener("click", () => moveToNextClue(-1));
    $("btn-next-clue").addEventListener("click", () => moveToNextClue(1));
    $("btn-tr-clue").addEventListener("click", (e) => {
      e.stopPropagation();
      window.SoundFX.tap();
      const cur = getEffectiveClueLang();
      clueLangOverride = cur === "en" ? "ar" : "en";
      updateClueStrip();
    });
    $("btn-diag-clue").addEventListener("click", (e) => {
      e.stopPropagation();
      openDiagramModal(activeWord);
    });
    $("clue-content").addEventListener("click", openCluesSheet);
    $("btn-hint-counter").addEventListener("click", revealLetter);
    $("tool-hint-letter").addEventListener("click", revealLetter);
    $("tool-hint-word").addEventListener("click", revealWord);
    $("tool-check").addEventListener("click", checkBoardManual);
    $("tool-clues").addEventListener("click", openCluesSheet);
    $("tool-flip").addEventListener("click", flipDirection);
    $("tool-clear").addEventListener("click", clearActiveWord);

    // Modals
    $("btn-close-diag").addEventListener("click", () => $("diagram-modal").classList.add("hidden"));
    $("btn-close-diag-ok").addEventListener("click", () => $("diagram-modal").classList.add("hidden"));
    $("diagram-modal").addEventListener("click", (e) => { if (e.target === $("diagram-modal")) $("diagram-modal").classList.add("hidden"); });

    $("btn-close-clues").addEventListener("click", () => $("clues-sheet").classList.add("hidden"));
    $("clues-sheet").addEventListener("click", (e) => { if (e.target === $("clues-sheet")) $("clues-sheet").classList.add("hidden"); });
    document.querySelectorAll(".sheet-tab").forEach((tab) => {
      tab.addEventListener("click", () => { window.SoundFX.tap(); sheetTab = tab.dataset.tab; renderCluesSheet(); });
    });

    $("btn-win-map").addEventListener("click", () => { window.SoundFX.tap(); $("win-modal").classList.add("hidden"); switchView("home"); });
    $("sci-toast").addEventListener("click", () => $("sci-toast").classList.add("hidden"));

    // Exam events
    document.querySelectorAll("[data-qcnt]").forEach((btn) => {
      btn.addEventListener("click", () => {
        window.SoundFX.tap();
        examCount = btn.dataset.qcnt;
        document.querySelectorAll("[data-qcnt]").forEach((b) => b.classList.toggle("active", b === btn));
      });
    });
    $("btn-start-exam").addEventListener("click", startExam);
    $("btn-exam-tr").addEventListener("click", () => {
      window.SoundFX.tap();
      examClueLang = examClueLang === "en" ? "ar" : "en";
      const q = examQuestions[examIdx];
      if (!q) return;
      const qEl = $("exam-question-txt");
      qEl.dir = examClueLang === "ar" ? "rtl" : "ltr";
      qEl.textContent = getClueText(q.term, examClueLang);
      $("btn-exam-tr").textContent = examClueLang === "en" ? t().translateBtn : t().showEnBtn;
    });
    $("btn-exam-next").addEventListener("click", () => {
      window.SoundFX.tap();
      examIdx++;
      if (examIdx >= examQuestions.length) finishExam();
      else renderExamQuestion();
    });
    $("btn-exam-retry").addEventListener("click", startExam);
    $("btn-exam-back").addEventListener("click", () => {
      $("exam-results").classList.add("hidden");
      $("exam-runner").classList.add("hidden");
      $("exam-setup").classList.remove("hidden");
      renderExamScopeChips();
    });

    // Vocab search
    $("vocab-search").addEventListener("input", renderVocab);

    // Social profile & share
    $("btn-save-name").addEventListener("click", () => {
      state.playerName = ($("player-name-input").value || "").trim().slice(0, 24);
      saveState(); renderSocial(); showToast(t().toastProfileSaved);
    });
    $("btn-share-score").addEventListener("click", async () => {
      window.SoundFX.tap();
      const code = makeShareCode();
      const msg = state.settings.uiLang === "en"
        ? `🦷 DentaCross Challenge!\nXP: ${state.xp} | Stars: ${totalStars(state)}\nPaste my code in DentaCross to compete:\n${code}`
        : `🦷 تحدي دِنتاكروس لطلاب طب الأسنان!\nالنقاط: ${state.xp} XP | النجوم: ${totalStars(state)}\nأضف كودي داخل اللعبة للمنافسة:\n${code}`;
      if (navigator.share) {
        try { await navigator.share({ title: "DentaCross", text: msg }); return; } catch (_) {}
      }
      if (navigator.clipboard) {
        try { await navigator.clipboard.writeText(code); showToast(t().toastCopied); return; } catch (_) {}
      }
      prompt("Challenge Code:", code);
    });
    $("btn-import-friend").addEventListener("click", () => {
      const parsed = parseShareCode($("friend-code-input").value);
      if (!parsed) { showToast(t().toastBadCode); return; }
      state.friends = [...(state.friends || []).filter((f) => f.name !== parsed.name), parsed];
      $("friend-code-input").value = "";
      saveState(); renderSocial(); showToast(t().toastFriendAdded(parsed.name));
    });

    // Settings
    $("seg-ui-ar").addEventListener("click", () => { state.settings.uiLang = "ar"; saveState(); applySettings(); window.SoundFX.tap(); });
    $("seg-ui-en").addEventListener("click", () => { state.settings.uiLang = "en"; saveState(); applySettings(); window.SoundFX.tap(); });
    $("seg-clue-en").addEventListener("click", () => { state.settings.clueLang = "en"; clueLangOverride = null; saveState(); applySettings(); window.SoundFX.tap(); });
    $("seg-clue-ar").addEventListener("click", () => { state.settings.clueLang = "ar"; clueLangOverride = null; saveState(); applySettings(); window.SoundFX.tap(); });

    const bindOpt = (id, key, extra) => {
      $(id).addEventListener("change", (e) => {
        state.settings[key] = e.target.checked;
        saveState(); applySettings(); if (extra) extra();
      });
    };
    bindOpt("opt-dark", "dark");
    bindOpt("opt-sound", "sound");
    bindOpt("opt-haptic", "haptic");
    bindOpt("opt-autocheck", "autoCheck");
    bindOpt("opt-kb", "showKb");
    bindOpt("opt-unlock-all", "unlockAll", () => { if (state.settings.unlockAll) showToast(t().toastPreviewOn); });

    $("btn-reset").addEventListener("click", () => {
      if (confirm(t().resetConfirm)) {
        state = DEFAULT_STATE();
        saveState(); applySettings(); selectedYearId = null; switchView("home"); showToast(t().toastResetDone);
      }
    });

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", () => { if (currentView === "game") resizeBoard(); });
  }

  function init() {
    lockMobileGestures();
    buildTouchKeyboard();
    bindEvents();
    applySettings();
    renderHome();
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(() => {});
  }

  init();
})();
