/* =========================================================
   DentaCross - 100-Level Dental Crossword Engine (Android-first)
   ========================================================= */
(function () {
  "use strict";

  const STORAGE_KEY = "dentacross_save_v1";
  const WORLDS = window.WORLDS_DATA || [];
  const LEVELS = window.LEVELS_DATA || [];

  const RANKS = [
    { min: 0, icon: "🎓", title: "طالب سنة أولى" },
    { min: 10, icon: "🦷", title: "مستكشف التشريح" },
    { min: 25, icon: "🔬", title: "باحث فموي شغوف" },
    { min: 45, icon: "⚡", title: "نجم العيادة" },
    { min: 65, icon: "👑", title: "طبيب امتياز متميز" },
    { min: 85, icon: "💎", title: "أخصائي الأسنان" },
    { min: 100, icon: "🏆", title: "أسطورة طب الأسنان" },
  ];

  const BADGES = [
    { id: "first", ico: "🚀", name: "أول مستوى", check: (s) => countDone(s) >= 1 },
    { id: "ten", ico: "🦷", name: "إتمام عالم كامل", check: (s) => countDone(s) >= 10 },
    { id: "perfect", ico: "✨", name: "بلا أخطاء", check: (s) => Object.values(s.completed).some((c) => c.stars === 3) },
    { id: "words50", ico: "📚", name: "50 مصطلحاً", check: (s) => Object.keys(s.vocab).length >= 50 },
    { id: "lvl25", ico: "🔥", name: "بطل الـ 25", check: (s) => countDone(s) >= 25 },
    { id: "lvl50", ico: "⚡", name: "نصف الطريق 50", check: (s) => countDone(s) >= 50 },
    { id: "stars100", ico: "⭐", name: "جامع 100 نجمة", check: (s) => totalStars(s) >= 100 },
    { id: "words200", ico: "🧠", name: "200 مصطلحاً", check: (s) => Object.keys(s.vocab).length >= 200 },
    { id: "lvl100", ico: "🏆", name: "أسطورة الـ 100", check: (s) => countDone(s) >= 100 },
  ];

  const DEFAULT_STATE = () => ({
    completed: {}, // { [levelId]: { stars, bestTime } }
    unlockedUpTo: 1,
    drafts: {}, // { [levelId]: { letters: { "r,c": "A" }, hinted: [], solvedWords: [], elapsed: 0, mistakes: 0, wordHints: 0 } }
    vocab: {}, // { [WORD]: { word, ar, clue, exp, world } }
    hints: 12,
    xp: 0,
    streak: 0,
    lastPlayDate: null,
    settings: {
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
    String(str).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  const keyRC = (r, c) => `${r},${c}`;
  const wordKey = (w) => `${w.dir}:${w.r}:${w.c}`;

  function fmtTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const mm = String(Math.floor(s / 60)).padStart(2, "0");
    const ss = String(s % 60).padStart(2, "0");
    return `${mm}:${ss}`;
  }

  function countDone(st) {
    return Object.keys(st.completed).length;
  }

  function totalStars(st) {
    return Object.values(st.completed).reduce((sum, c) => sum + (c.stars || 0), 0);
  }

  function getRank(doneCount) {
    let r = RANKS[0];
    for (const item of RANKS) {
      if (doneCount >= item.min) r = item;
    }
    return r;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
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

  let state = loadState();
  let currentView = "home";
  let selectedWorldId = null;
  let vocabFilter = "all";

  // Active Game Session
  let activeLevel = null;
  let activeDraft = null;
  let cellMap = {}; // "r,c" -> { ch, num, words: [wordObj], el }
  let activeWord = null;
  let activeDir = "A";
  let activeCell = null; // { r, c }
  let timerHandle = null;
  let sciToastHandle = null;
  let appToastHandle = null;
  let sheetTab = "A";
  let deferredInstallPrompt = null;

  // ---- Audio & Theme Sync ----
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

    const pBadge = $("preview-badge");
    if (pBadge) pBadge.hidden = !state.settings.unlockAll;

    if (currentView === "game" && activeLevel) {
      resizeBoard();
    }
  }

  function showToast(msg, ms = 2200) {
    const el = $("app-toast");
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(appToastHandle);
    appToastHandle = setTimeout(() => el.classList.add("hidden"), ms);
  }

  function showSciToast(w) {
    $("sci-toast-en").textContent = w.word;
    $("sci-toast-ar").textContent = w.ar;
    $("sci-toast-exp").textContent = w.exp;
    const el = $("sci-toast");
    el.classList.remove("hidden");
    clearTimeout(sciToastHandle);
    sciToastHandle = setTimeout(() => el.classList.add("hidden"), 4600);
  }

  // ---- Navigation ----
  function switchView(name) {
    if (currentView === "game" && name !== "game") {
      stopTimer();
      saveCurrentDraft();
    }
    currentView = name;
    document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
    $(`view-${name}`).classList.add("active");

    const nav = $("bottom-nav");
    nav.classList.toggle("hidden", name === "game");
    document.querySelectorAll(".nav-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.view === name);
    });

    if (name === "home") renderHome();
    if (name === "vocab") renderVocab();
    if (name === "stats") renderStats();
  }

  // ---- HOME & WORLDS ----
  function isLevelUnlocked(lvlId) {
    return state.settings.unlockAll || lvlId <= state.unlockedUpTo || !!state.completed[lvlId];
  }

  function getNextPlayableLevel() {
    for (let i = 1; i <= LEVELS.length; i++) {
      if (isLevelUnlocked(i) && !state.completed[i]) return i;
    }
    return Math.min(state.unlockedUpTo, LEVELS.length);
  }

  function renderHome() {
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

    const nextLvl = getNextPlayableLevel();
    $("cta-text").textContent = done >= LEVELS.length ? "أعد تحدي المستوى 100 🏆" : `تابع المستوى ${nextLvl}`;
    $("btn-continue").onclick = () => {
      window.SoundFX.tap();
      openLevel(nextLvl);
    };

    const worldsGrid = $("worlds-grid");
    const panel = $("world-levels-panel");

    if (selectedWorldId !== null) {
      worldsGrid.classList.add("hidden");
      panel.classList.remove("hidden");
      renderWorldLevels(selectedWorldId);
      return;
    }

    panel.classList.add("hidden");
    worldsGrid.classList.remove("hidden");
    worldsGrid.innerHTML = "";

    WORLDS.forEach((w) => {
      const wLevels = LEVELS.filter((l) => l.world === w.id);
      const wDone = wLevels.filter((l) => state.completed[l.id]).length;
      const wStars = wLevels.reduce((s, l) => s + (state.completed[l.id]?.stars || 0), 0);
      const unlockedAny = wLevels.some((l) => isLevelUnlocked(l.id));
      const startId = wLevels[0]?.id || 1;
      const endId = wLevels[wLevels.length - 1]?.id || 10;

      const card = document.createElement("button");
      card.className = `world-card ${unlockedAny ? "" : "locked"}`;
      card.innerHTML = `
        <div class="world-card-top">
          <div class="world-icon-box" style="background:${w.grad}">${w.icon}</div>
          <span class="world-range">${startId}-${endId}</span>
        </div>
        <div class="world-name">${esc(w.name)}</div>
        <div class="world-sub">${esc(w.sub)}</div>
        <div class="world-prog-track">
          <div class="world-prog-fill" style="width:${(wDone / 10) * 100}%; background:${w.grad}"></div>
        </div>
        <div class="world-meta">
          <span>${wDone}/10 منجز</span>
          <span>⭐ ${wStars}/30</span>
        </div>
      `;
      card.onclick = () => {
        window.SoundFX.tap();
        if (!unlockedAny) {
          showToast(`أكمل مستويات العالم السابق لفتح «${w.name}» 🔒`);
          return;
        }
        selectedWorldId = w.id;
        renderHome();
      };
      worldsGrid.appendChild(card);
    });
  }

  function renderWorldLevels(wid) {
    const w = WORLDS.find((x) => x.id === wid);
    const wLevels = LEVELS.filter((l) => l.world === wid);
    $("selected-world-title").innerHTML = `<span>${w.icon}</span><span>${esc(w.name)}</span>`;

    const grid = $("levels-grid");
    grid.innerHTML = "";
    const nextLvl = getNextPlayableLevel();

    wLevels.forEach((lv) => {
      const unlocked = isLevelUnlocked(lv.id);
      const comp = state.completed[lv.id];
      const stars = comp ? comp.stars : 0;
      const isCurrent = unlocked && !comp && lv.id === nextLvl;

      const tile = document.createElement("button");
      const cls = ["level-tile"];
      if (unlocked) cls.push("unlocked");
      else cls.push("locked");
      if (comp) cls.push("done");
      if (isCurrent) cls.push("current");
      if (lv.isBoss) cls.push("boss");
      tile.className = cls.join(" ");

      const starStr = unlocked
        ? [1, 2, 3].map((i) => `<span class="${i <= stars ? "" : "dim"}">⭐</span>`).join("")
        : "🔒";

      tile.innerHTML = `
        <div class="lvl-badge">${unlocked ? lv.id : "🔒"}</div>
        <div class="lvl-info">
          <div class="lvl-name">${lv.isBoss ? "👑 " : ""}${esc(lv.title)}</div>
          <div class="lvl-meta">${lv.words.length} مصطلحات · ${lv.rows}×${lv.cols}</div>
          <div class="lvl-stars">${starStr}</div>
        </div>
      `;
      tile.onclick = () => {
        if (!unlocked) {
          window.SoundFX.tap();
          showToast("أكمل المستوى السابق لفتح هذا المستوى 🔒");
          return;
        }
        window.SoundFX.tap();
        openLevel(lv.id);
      };
      grid.appendChild(tile);
    });
  }

  // ---- VOCABULARY NOTEBOOK ----
  function renderVocab() {
    const entries = Object.values(state.vocab);
    $("vocab-count-badge").textContent = `${entries.length} مصطلح`;

    // Build filter chips
    const filters = $("vocab-filters");
    filters.innerHTML = "";
    const allChip = document.createElement("button");
    allChip.className = `chip-btn ${vocabFilter === "all" ? "active" : ""}`;
    allChip.textContent = "الكل";
    allChip.onclick = () => { vocabFilter = "all"; renderVocab(); };
    filters.appendChild(allChip);

    WORLDS.forEach((w) => {
      const btn = document.createElement("button");
      btn.className = `chip-btn ${vocabFilter === w.id ? "active" : ""}`;
      btn.textContent = `${w.icon} ${w.name}`;
      btn.onclick = () => { vocabFilter = w.id; renderVocab(); };
      filters.appendChild(btn);
    });

    const q = ($("vocab-search").value || "").trim().toLowerCase();
    const list = $("vocab-list");
    list.innerHTML = "";

    const filtered = entries.filter((item) => {
      if (vocabFilter !== "all" && item.world !== vocabFilter) return false;
      if (q) {
        return (
          item.word.toLowerCase().includes(q) ||
          item.ar.toLowerCase().includes(q) ||
          item.exp.toLowerCase().includes(q)
        );
      }
      return true;
    });

    filtered.sort((a, b) => a.word.localeCompare(b.word));

    if (!filtered.length) {
      list.innerHTML = `
        <div class="empty-state">
          <div class="big-ico">📖</div>
          <p>${entries.length === 0 ? "حل أول كلمة في اللعبة لتُحفظ هنا تلقائياً مع شرحها العلمي!" : "لا توجد نتائج مطابقة للبحث."}</p>
        </div>
      `;
      return;
    }

    filtered.forEach((item) => {
      const wObj = WORLDS[item.world] || WORLDS[0];
      const card = document.createElement("div");
      card.className = "vocab-card";
      card.innerHTML = `
        <div class="vocab-card-top">
          <div class="vocab-ar">${wObj.icon} ${esc(item.ar)}</div>
          <div class="vocab-en" dir="ltr">${esc(item.word)}</div>
        </div>
        <div class="vocab-exp">${esc(item.exp)}</div>
      `;
      list.appendChild(card);
    });
  }

  // ---- STATS & BADGES ----
  function renderStats() {
    const done = countDone(state);
    $("stats-rank-badge").textContent = `${getRank(done).icon} ${done}/100`;

    const bars = $("world-progress-bars");
    bars.innerHTML = "";
    WORLDS.forEach((w) => {
      const wLvls = LEVELS.filter((l) => l.world === w.id);
      const wDone = wLvls.filter((l) => state.completed[l.id]).length;
      const pct = Math.round((wDone / wLvls.length) * 100);
      const row = document.createElement("div");
      row.className = "prog-row";
      row.innerHTML = `
        <div class="prog-row-head">
          <span>${w.icon} ${esc(w.name)}</span>
          <span>${wDone}/10 (${pct}%)</span>
        </div>
        <div class="world-prog-track">
          <div class="world-prog-fill" style="width:${pct}%; background:${w.grad}"></div>
        </div>
      `;
      bars.appendChild(row);
    });

    const bGrid = $("badges-grid");
    bGrid.innerHTML = "";
    BADGES.forEach((b) => {
      const earned = b.check(state);
      const box = document.createElement("div");
      box.className = `badge-box ${earned ? "earned" : "locked"}`;
      box.innerHTML = `<div class="badge-ico">${b.ico}</div><div class="badge-name">${esc(b.name)}</div>`;
      bGrid.appendChild(box);
    });
  }

  // ---- GAME ENGINE ----
  // ---- KEYBOARD VISIBILITY (native slide-up on cell tap, hide on blank tap) ----
  let keyboardOpen = false;

  function showKeyboard() {
    if (!state.settings.showKb) return;
    const kb = $("touch-keyboard");
    if (!kb || keyboardOpen) return;
    keyboardOpen = true;
    kb.classList.add("is-open");
    // Re-measure board after slide transition starts & finishes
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

  function openLevel(lvlId) {
    const lv = LEVELS.find((l) => l.id === lvlId);
    if (!lv) return;

    activeLevel = lv;
    if (!state.drafts[lv.id]) {
      state.drafts[lv.id] = {
        letters: {},
        hinted: [],
        solvedWords: [],
        elapsed: 0,
        mistakes: 0,
        wordHints: 0,
      };
    }
    activeDraft = state.drafts[lv.id];

    // If replaying a completed level, start a clean board
    if (state.completed[lv.id] && activeDraft.solvedWords.length === lv.words.length) {
      activeDraft = {
        letters: {},
        hinted: [],
        solvedWords: [],
        elapsed: 0,
        mistakes: 0,
        wordHints: 0,
      };
      state.drafts[lv.id] = activeDraft;
    }

    const world = WORLDS[lv.world] || WORLDS[0];
    $("game-world-icon").textContent = world.icon;
    $("game-level-num").textContent = `مستوى ${lv.id}`;
    $("game-level-title").textContent = `${world.name} · ${lv.title}`;
    $("game-boss-tag").classList.toggle("hidden", !lv.isBoss);
    $("game-hints").textContent = state.hints;
    $("game-timer").textContent = fmtTime(activeDraft.elapsed);

    buildGrid();
    hideKeyboard();
    switchView("game");

    // Select first unsolved word (keep keyboard hidden until user taps a cell to type!)
    const firstWord =
      lv.words.find((w) => !activeDraft.solvedWords.includes(wordKey(w))) || lv.words[0];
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

    // Index words onto cellMap
    for (let r = 0; r < lv.rows; r++) {
      for (let c = 0; c < lv.cols; c++) {
        const ch = lv.grid[r][c];
        if (ch !== "#") {
          cellMap[keyRC(r, c)] = { r, c, ch, num: null, words: [], el: null };
        }
      }
    }

    lv.words.forEach((w) => {
      const dr = w.dir === "D" ? 1 : 0;
      const dc = w.dir === "A" ? 1 : 0;
      const start = cellMap[keyRC(w.r, w.c)];
      if (start && start.num === null) start.num = w.num;
      for (let i = 0; i < w.word.length; i++) {
        const cell = cellMap[keyRC(w.r + dr * i, w.c + dc * i)];
        if (cell) cell.words.push(w);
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
        const cellEl = document.createElement("div");
        cellEl.className = "cell";
        cellEl.dataset.r = r;
        cellEl.dataset.c = c;
        cellEl.setAttribute("role", "gridcell");

        if (info.num !== null) {
          const numEl = document.createElement("span");
          numEl.className = "cell-num";
          numEl.textContent = info.num;
          cellEl.appendChild(numEl);
        }

        const letEl = document.createElement("span");
        letEl.className = "cell-letter";
        letEl.textContent = activeDraft.letters[keyRC(r, c)] || "";
        cellEl.appendChild(letEl);

        cellEl.addEventListener("click", () => handleCellTap(r, c));
        info.el = cellEl;
        gridEl.appendChild(cellEl);
      }
    }

    syncCellStyles();
  }

  function resizeBoard() {
    if (!activeLevel) return;
    const stage = $("board-stage");
    const gridEl = $("crossword-grid");
    const availW = stage.clientWidth - 28;
    const availH = stage.clientHeight - 24;
    if (availW <= 0 || availH <= 0) return;

    const gap = 3;
    const maxCellW = Math.floor((availW - gap * (activeLevel.cols - 1)) / activeLevel.cols);
    const maxCellH = Math.floor((availH - gap * (activeLevel.rows - 1)) / activeLevel.rows);
    const size = Math.max(24, Math.min(48, maxCellW, maxCellH));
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
    if (!info) return false;
    return info.words.some((w) => activeDraft.solvedWords.includes(wordKey(w)));
  }

  function syncCellStyles() {
    const activeWordSet = new Set();
    if (activeWord) {
      getWordCells(activeWord).forEach((ci) => activeWordSet.add(keyRC(ci.r, ci.c)));
    }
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
      const letEl = el.querySelector(".cell-letter");
      letEl.textContent = activeDraft.letters[k] || "";

      el.classList.toggle("in-word", activeWordSet.has(k));
      el.classList.toggle("solved", solvedSet.has(k));
      el.classList.toggle("hinted", hintedSet.has(k));
      el.classList.toggle("active", !!activeCell && activeCell.r === info.r && activeCell.c === info.c);
    });

    updateClueStrip();
  }

  function updateClueStrip() {
    if (!activeWord) return;
    const dirTag = $("active-clue-dir");
    dirTag.textContent = activeWord.dir === "A" ? "أفقي" : "عمودي";
    dirTag.classList.toggle("down", activeWord.dir === "D");
    $("active-clue-num").textContent = `#${activeWord.num}`;
    $("active-clue-len").textContent = `${activeWord.word.length} أحرف`;
    $("active-clue-text").textContent = activeWord.clue;
  }

  function selectWord(w, pickFirstEditable = false) {
    if (!w) return;
    activeWord = w;
    activeDir = w.dir;
    const cells = getWordCells(w);
    if (pickFirstEditable || !activeCell || !cells.some((c) => c.r === activeCell.r && c.c === activeCell.c)) {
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

    // Tapping same cell flips direction if it belongs to both Across and Down
    if (activeCell && activeCell.r === r && activeCell.c === c && info.words.length > 1) {
      const alt = info.words.find((w) => w.dir !== activeDir) || info.words[0];
      activeWord = alt;
      activeDir = alt.dir;
      syncCellStyles();
      if (!isCellSolved(r, c)) showKeyboard();
      return;
    }

    activeCell = { r, c };
    const preferred = info.words.find((w) => w.dir === activeDir) || info.words[0];
    activeWord = preferred;
    activeDir = preferred.dir;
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
      syncCellStyles();
    } else {
      showToast("هذا المربع مرتبط باتجاه واحد فقط");
    }
  }

  function moveToNextClue(step = 1) {
    if (!activeLevel) return;
    window.SoundFX.tap();
    const words = activeLevel.words;
    const idx = activeWord ? words.indexOf(activeWord) : 0;
    // Try to find next unsolved word first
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

    // Advance along active word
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
    if (state.settings.autoCheck) {
      checkCompletedWords(cellMap[k]?.words || [activeWord], false);
    }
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

  function checkCompletedWords(wordsToCheck, manualCheck) {
    let newlySolved = null;
    let hadWrong = false;

    wordsToCheck.forEach((w) => {
      const wk = wordKey(w);
      if (activeDraft.solvedWords.includes(wk)) return;
      const cells = getWordCells(w);
      const allFilled = cells.every((ci) => !!activeDraft.letters[keyRC(ci.r, ci.c)]);
      if (!allFilled) return;

      const guess = cells.map((ci) => activeDraft.letters[keyRC(ci.r, ci.c)]).join("");
      if (guess === w.word) {
        activeDraft.solvedWords.push(wk);
        newlySolved = w;
        // Save to vocabulary notebook
        state.vocab[w.word] = {
          word: w.word,
          ar: w.ar,
          clue: w.clue,
          exp: w.exp,
          world: w.world,
        };
        // Pop animation
        cells.forEach((ci, idx) => {
          setTimeout(() => {
            ci.el?.classList.remove("wrong", "pop");
            void ci.el?.offsetWidth;
            ci.el?.classList.add("pop");
          }, idx * 45);
        });
      } else {
        hadWrong = true;
        if (!manualCheck) activeDraft.mistakes += 1;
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
      if (activeDraft.solvedWords.length === activeLevel.words.length) {
        handleLevelComplete();
      } else if (activeWord && activeDraft.solvedWords.includes(wordKey(activeWord))) {
        setTimeout(() => moveToNextClue(1), 240);
      }
      return true;
    }

    if (hadWrong) {
      window.SoundFX.wrong();
      showToast("بعض الحروف غير صحيحة، حاول تصحيحها 💪");
    }
    return false;
  }

  function checkBoardManual() {
    window.SoundFX.tap();
    if (!activeLevel) return;
    let wrongCount = 0;
    let filledAny = false;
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
    const solvedNow = checkCompletedWords(activeLevel.words, true);
    if (!solvedNow) {
      if (!filledAny) {
        showToast("اكتب بعض الحروف أولاً ثم اضغط فحص ✍️");
      } else if (wrongCount > 0) {
        activeDraft.mistakes += 1;
        window.SoundFX.wrong();
        showToast(`لديك ${wrongCount} حرف/أحرف بحاجة لمراجعة`);
      } else {
        showToast("ممتاز! جميع الحروف المكتوبة صحيحة حتى الآن ✅");
      }
    }
    saveCurrentDraft();
  }

  function revealLetter() {
    if (!activeLevel || !activeWord) return;
    if (state.hints < 1) {
      showToast("نفدت التلميحات! أكمل المستوى لكسب المزيد 💡");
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
      showToast("هذه الكلمة مكتملة وصحيحة بالفعل!");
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
      showToast("هذه الكلمة محلولة بالفعل!");
      return;
    }
    if (state.hints < 2) {
      showToast("كشف الكلمة يتطلب تلميحتين (2 💡)");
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
    } else {
      showToast("لا توجد حروف قابلة للمسح في هذه الكلمة");
    }
  }

  // ---- LEVEL COMPLETE ----
  function handleLevelComplete() {
    stopTimer();
    const lv = activeLevel;
    const isFirstWin = !state.completed[lv.id];

    // Calculate stars (1-3)
    let stars = 3;
    if (activeDraft.wordHints >= 2 || activeDraft.mistakes >= 5) stars = 1;
    else if (activeDraft.wordHints >= 1 || activeDraft.mistakes >= 2) stars = 2;

    const prev = state.completed[lv.id];
    state.completed[lv.id] = {
      stars: Math.max(stars, prev?.stars || 0),
      bestTime: prev?.bestTime ? Math.min(prev.bestTime, activeDraft.elapsed) : activeDraft.elapsed,
    };

    if (lv.id >= state.unlockedUpTo && lv.id < LEVELS.length) {
      state.unlockedUpTo = lv.id + 1;
    }

    // Streak & rewards
    const today = new Date().toISOString().slice(0, 10);
    if (state.lastPlayDate !== today) {
      state.streak = state.lastPlayDate ? state.streak + 1 : 1;
      state.lastPlayDate = today;
    }

    const xpEarned = isFirstWin ? (lv.isBoss ? 220 : 90 + lv.words.length * 10 + stars * 15) : 30;
    const bonusHints = isFirstWin ? (lv.isBoss ? 3 : 2) : 0;
    state.xp += xpEarned;
    state.hints += bonusHints;
    saveState();

    window.SoundFX.levelWin();
    hideKeyboard();
    launchConfetti();

    // Populate win modal
    const msgs = ["أسطوري يا دكتور!", "عمل رائع جداً!", "أبدعت وتألقت!", "عبقري طب الأسنان!"];
    $("win-heading").textContent = lv.id === 100 ? "🏆 ختمت كل الـ 100 مستوى!" : msgs[lv.id % msgs.length];
    $("win-subtitle").textContent = `أتممت المستوى ${lv.id} (${WORLDS[lv.world].name})`;
    $("win-time").textContent = fmtTime(activeDraft.elapsed);
    $("win-xp").textContent = `+${xpEarned}`;
    $("win-bonus").textContent = bonusHints ? `+${bonusHints} 💡` : "—";

    const starsEl = $("win-stars").querySelectorAll(".star");
    starsEl.forEach((s, i) => {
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
        <div>${esc(w.exp)}</div>
      `;
      gloss.appendChild(item);
    });

    const nextBtn = $("btn-win-next");
    if (lv.id < LEVELS.length) {
      nextBtn.textContent = `المستوى التالي (${lv.id + 1}) 🚀`;
      nextBtn.onclick = () => {
        window.SoundFX.tap();
        $("win-modal").classList.add("hidden");
        openLevel(lv.id + 1);
      };
    } else {
      nextBtn.textContent = "العودة لقائمة العوالم 🏆";
      nextBtn.onclick = () => {
        window.SoundFX.tap();
        $("win-modal").classList.add("hidden");
        selectedWorldId = null;
        switchView("home");
      };
    }

    setTimeout(() => {
      $("win-modal").classList.remove("hidden");
    }, 380);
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
    $("sheet-solved-count").textContent = `${activeDraft.solvedWords.length}/${activeLevel.words.length}`;
    document.querySelectorAll(".sheet-tab").forEach((t) => {
      t.classList.toggle("active", t.dataset.tab === sheetTab);
    });
    const list = $("sheet-clues-list");
    list.innerHTML = "";
    const filtered = activeLevel.words.filter((w) => w.dir === sheetTab);
    filtered.forEach((w) => {
      const solved = activeDraft.solvedWords.includes(wordKey(w));
      const isAct = activeWord && wordKey(activeWord) === wordKey(w);
      const btn = document.createElement("button");
      btn.className = `clue-item ${solved ? "solved" : ""} ${isAct ? "active" : ""}`;
      btn.innerHTML = `
        <div class="clue-item-num">${solved ? "✓" : w.num}</div>
        <div class="clue-item-body">
          <div>${esc(w.clue)}</div>
          <div class="clue-item-len">${w.word.length} أحرف ${solved ? `· <span dir="ltr">${w.word}</span> (${esc(w.ar)})` : ""}</div>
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

  // ---- BUILT-IN TOUCH QWERTY KEYBOARD ----
  function buildTouchKeyboard() {
    const kb = $("touch-keyboard");
    const rows = [
      ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"],
      ["A", "S", "D", "F", "G", "H", "J", "K", "L"],
      ["FLIP", "Z", "X", "C", "V", "B", "N", "M", "BACK"],
    ];
    kb.innerHTML = "";

    const head = document.createElement("div");
    head.className = "kb-head";
    head.innerHTML = `<span class="kb-word-hint">لوحة الإدخال</span>`;
    const hideBtn = document.createElement("button");
    hideBtn.type = "button";
    hideBtn.className = "kb-hide-btn";
    hideBtn.textContent = "⌄ إخفاء";
    hideBtn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      hideKeyboard();
    });
    head.appendChild(hideBtn);
    kb.appendChild(head);

    rows.forEach((row) => {
      const rEl = document.createElement("div");
      rEl.className = "kb-row";
      row.forEach((k) => {
        const btn = document.createElement("button");
        btn.type = "button";
        if (k === "FLIP") {
          btn.className = "kb-key kb-wide kb-accent";
          btn.textContent = "⇄";
          btn.setAttribute("aria-label", "تغيير الاتجاه");
          btn.addEventListener("pointerdown", (e) => {
            e.preventDefault();
            flipDirection();
          });
        } else if (k === "BACK") {
          btn.className = "kb-key kb-wide";
          btn.textContent = "⌫";
          btn.setAttribute("aria-label", "مسح حرف");
          btn.addEventListener("pointerdown", (e) => {
            e.preventDefault();
            handleBackspace();
          });
        } else {
          btn.className = "kb-key";
          btn.textContent = k;
          btn.addEventListener("pointerdown", (e) => {
            e.preventDefault();
            inputLetter(k);
          });
        }
        rEl.appendChild(btn);
      });
      kb.appendChild(rEl);
    });
  }

  // ---- PHYSICAL KEYBOARD SUPPORT ----
  function onKeyDown(e) {
    if (currentView !== "game" || !activeLevel) return;
    if (!$("clues-sheet").classList.contains("hidden") || !$("win-modal").classList.contains("hidden")) {
      if (e.key === "Escape") {
        $("clues-sheet").classList.add("hidden");
      }
      return;
    }

    if (e.key === "Escape") {
      hideKeyboard();
      return;
    }
    if (/^[a-zA-Z]$/.test(e.key)) {
      e.preventDefault();
      inputLetter(e.key);
    } else if (e.key === "Backspace" || e.key === "Delete") {
      e.preventDefault();
      handleBackspace();
    } else if (e.key === " " || e.key === "Tab") {
      e.preventDefault();
      if (e.key === "Tab") moveToNextClue(e.shiftKey ? -1 : 1);
      else flipDirection();
    } else if (e.key === "Enter") {
      e.preventDefault();
      moveToNextClue(1);
    } else if (e.key.startsWith("Arrow") && activeCell) {
      e.preventDefault();
      const map = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
      const [dr, dc] = map[e.key];
      let nr = activeCell.r + dr;
      let nc = activeCell.c + dc;
      while (nr >= 0 && nr < activeLevel.rows && nc >= 0 && nc < activeLevel.cols) {
        if (cellMap[keyRC(nr, nc)]) {
          activeCell = { r: nr, c: nc };
          const info = cellMap[keyRC(nr, nc)];
          const pref = info.words.find((w) => w.dir === (dc !== 0 ? "A" : "D")) || info.words[0];
          activeWord = pref;
          activeDir = pref.dir;
          syncCellStyles();
          break;
        }
        nr += dr;
        nc += dc;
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
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.36;
        p.r += p.vr;
        p.life -= 0.012;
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

  // ---- PWA INSTALL ----
  function setupPWA() {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    }
    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      $("btn-install-top").classList.remove("hidden");
    });

    const triggerInstall = async () => {
      window.SoundFX.tap();
      if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        const choice = await deferredInstallPrompt.userChoice;
        if (choice.outcome === "accepted") {
          showToast("تم تثبيت تطبيق دِنتاكروس على جهازك 🎉");
          $("btn-install-top").classList.add("hidden");
        }
        deferredInstallPrompt = null;
      } else {
        showToast("من قائمة Chrome (⋮) اختر «تثبيت التطبيق / Add to Home screen» 📲", 3600);
      }
    };

    $("btn-install-top").addEventListener("click", triggerInstall);
    $("btn-install-settings").addEventListener("click", triggerInstall);
  }

  // ---- EVENT BINDING ----
  function bindEvents() {
    // Bottom nav
    document.querySelectorAll(".nav-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        window.SoundFX.tap();
        if (btn.dataset.view === "home") selectedWorldId = null;
        switchView(btn.dataset.view);
      });
    });

    $("btn-back-worlds").addEventListener("click", () => {
      window.SoundFX.tap();
      selectedWorldId = null;
      renderHome();
    });

    $("btn-theme-home").addEventListener("click", () => {
      state.settings.dark = !state.settings.dark;
      saveState();
      applySettings();
      window.SoundFX.tap();
    });

    // Game top & tools
    $("btn-exit-game").addEventListener("click", () => {
      window.SoundFX.tap();
      hideKeyboard();
      switchView("home");
    });
    // Hide keyboard when tapping empty areas outside crossword cells / keyboard
    $("board-stage").addEventListener("click", (e) => {
      if (e.target === $("board-stage") || e.target === $("crossword-grid") || e.target.classList.contains("cell-block")) {
        hideKeyboard();
      }
    });
    $("view-game").addEventListener("click", (e) => {
      if (e.target === $("view-game")) hideKeyboard();
    });
    $("btn-prev-clue").addEventListener("click", () => moveToNextClue(-1));
    $("btn-next-clue").addEventListener("click", () => moveToNextClue(1));
    $("clue-content").addEventListener("click", openCluesSheet);
    $("btn-hint-counter").addEventListener("click", revealLetter);
    $("tool-hint-letter").addEventListener("click", revealLetter);
    $("tool-hint-word").addEventListener("click", revealWord);
    $("tool-check").addEventListener("click", checkBoardManual);
    $("tool-clues").addEventListener("click", openCluesSheet);
    $("tool-flip").addEventListener("click", flipDirection);
    $("tool-clear").addEventListener("click", clearActiveWord);

    // Clues sheet
    $("btn-close-clues").addEventListener("click", () => $("clues-sheet").classList.add("hidden"));
    $("clues-sheet").addEventListener("click", (e) => {
      if (e.target === $("clues-sheet")) $("clues-sheet").classList.add("hidden");
    });
    document.querySelectorAll(".sheet-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        window.SoundFX.tap();
        sheetTab = tab.dataset.tab;
        renderCluesSheet();
      });
    });

    // Win modal map btn
    $("btn-win-map").addEventListener("click", () => {
      window.SoundFX.tap();
      $("win-modal").classList.add("hidden");
      switchView("home");
    });

    // Sci toast tap dismiss
    $("sci-toast").addEventListener("click", () => $("sci-toast").classList.add("hidden"));

    // Vocab search
    $("vocab-search").addEventListener("input", renderVocab);

    // Settings toggles
    const bindOpt = (id, key, extra) => {
      $(id).addEventListener("change", (e) => {
        state.settings[key] = e.target.checked;
        saveState();
        applySettings();
        if (extra) extra();
      });
    };
    bindOpt("opt-dark", "dark");
    bindOpt("opt-sound", "sound");
    bindOpt("opt-haptic", "haptic");
    bindOpt("opt-autocheck", "autoCheck");
    bindOpt("opt-kb", "showKb");
    bindOpt("opt-unlock-all", "unlockAll", () => {
      if (state.settings.unlockAll) showToast("تم فتح جميع الـ 100 مستوى للاستعراض! 🔓");
    });

    $("btn-reset").addEventListener("click", () => {
      if (confirm("هل أنت متأكد من مسح جميع النجوم والمصطلحات والبدء من المستوى 1؟")) {
        state = DEFAULT_STATE();
        saveState();
        applySettings();
        selectedWorldId = null;
        switchView("home");
        showToast("تمت إعادة ضبط اللعبة بالكامل");
      }
    });

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", () => {
      if (currentView === "game") resizeBoard();
    });
  }

  // ---- ANDROID NATIVE-LIKE GESTURE LOCK (no pinch-zoom / no accidental horizontal drag) ----
  function lockMobileGestures() {
    document.addEventListener(
      "touchstart",
      (e) => {
        if (e.touches && e.touches.length > 1) e.preventDefault();
      },
      { passive: false }
    );
    document.addEventListener(
      "touchmove",
      (e) => {
        if (e.touches && e.touches.length > 1) e.preventDefault();
      },
      { passive: false }
    );
    ["gesturestart", "gesturechange", "gestureend"].forEach((evt) => {
      document.addEventListener(evt, (e) => e.preventDefault(), { passive: false });
    });
    document.addEventListener(
      "wheel",
      (e) => {
        if (e.ctrlKey) e.preventDefault();
      },
      { passive: false }
    );
  }

  // ---- INIT ----
  function init() {
    lockMobileGestures();
    buildTouchKeyboard();
    bindEvents();
    applySettings();
    renderHome();
    setupPWA();
  }

  init();
})();
