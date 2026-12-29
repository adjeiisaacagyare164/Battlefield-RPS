// ==========================================================
// GAME: Round Countdown Timer & Pause Handling
// ==========================================================

function getTimerTick() {
    const speed = GameState.settings.timerSpeed;
    if (speed === "fast") return 0.15;
    if (speed === "slow") return 0.07;
    return 0.1;
}

function scheduleTimerInterval() {
    const t = GameState.timer;
    const tick = getTimerTick();
    clearInterval(t.interval);
    t.interval = setInterval(() => {
        t.timeLeft = parseFloat((t.timeLeft - tick).toFixed(1));
        updateTimerUI();
        if (t.timeLeft <= 0) {
            clearInterval(t.interval);
            autoLose();
        }
    }, 100);
}

function startTimer() {
    if (GameState.session.opponent === "friend") return;
    const wrap = document.getElementById("timer-wrap");
    if (wrap) wrap.style.display = "flex";
    GameState.timer.timeLeft = LEVELS[GameState.level.index].timer;
    GameState.session.gameActive = true;
    if (typeof setHandButtonsResolving === "function") setHandButtonsResolving(false);
    updateTimerUI();
    scheduleTimerInterval();
}

function updateTimerUI() {
    const max = LEVELS[GameState.level.index].timer;
    const left = GameState.timer.timeLeft;
    const pct = Math.max(0, Math.min(100, (left / max) * 100));
    const txt = document.getElementById("timer-text");
    if (txt) txt.textContent = Math.max(0, Math.ceil(left));
    const bar = document.getElementById("timer-bar");
    if (bar) {
        bar.style.width = pct + "%";
        bar.style.background = pct <= 30 ? "#ff5252" : pct <= 55 ? "#ffd740" : "#00e676";
    }
}

function stopTimer() {
    clearInterval(GameState.timer.interval);
    GameState.timer.interval = null;
    const bar = document.getElementById("timer-bar");
    if (bar) bar.classList.remove("paused");
    const wrap = document.getElementById("timer-wrap");
    if (wrap) wrap.style.display = "none";
}

function autoLose() {
    const s = GameState.session;
    if (!s.gameActive) return;
    s.gameActive = false;
    const resultEl = document.getElementById("result");
    resultEl.textContent = "⏰ Time's up! You lose!";
    resultEl.className = "lose";
    s.streak = 0;
    document.getElementById("streak").textContent = "0";
    document.getElementById("streak-msg").textContent = "";
    playLoseSfx();
    addHistory("⏰", "?", "lose");
    bfLose();
    trackSessionOutcome("lose");
    updateWinRatio();
    if (s.opponent === "cpu") checkLevelDown();
    if (s.sdActive) {
        s.sdActive = false;
        setTimeout(resetGame, 2000);
        return;
    }
    if (s.gameMode === "free") {
        setTimeout(() => {
            if (!GameState.session.isPaused) startTimer();
        }, 1500);
    }
}

function togglePause() {
    const s = GameState.session;
    s.isPaused = !s.isPaused;
    const fab = document.getElementById("pause-fab");
    const pauseOverlay = document.getElementById("pause-overlay");
    const bar = document.getElementById("timer-bar");
    const resultEl = document.getElementById("result");
    const csEl = document.getElementById("current-score");
    const stEl = document.getElementById("streak");

    if (fab) fab.setAttribute("aria-pressed", String(s.isPaused));

    if (s.isPaused) {
        clearInterval(GameState.timer.interval);
        if (fab) fab.innerHTML = `<svg width="16" height="16"><use href="#icon-play"/></svg>`;
        if (typeof syncPauseDock === "function") syncPauseDock();
        if (pauseOverlay) pauseOverlay.style.display = "flex";
        if (bar) { bar.classList.add("paused"); bar.style.transition = "none"; }
        if (resultEl) resultEl.classList.add("paused-pulse");
        if (csEl) csEl.classList.add("paused-pulse");
        if (stEl) stEl.classList.add("paused-pulse");
        stopBgMusic();
        playPauseSound();
        startLoginAmbient();
    } else {
        if (fab) fab.innerHTML = `<svg width="16" height="16"><use href="#icon-pause"/></svg>`;
        if (pauseOverlay) pauseOverlay.style.display = "none";
        if (bar) { bar.classList.remove("paused"); bar.style.transition = ""; }
        if (resultEl) resultEl.classList.remove("paused-pulse");
        if (csEl) csEl.classList.remove("paused-pulse");
        if (stEl) stEl.classList.remove("paused-pulse");
        stopLoginAmbient();
        if (s.gameActive && s.gameMode === "free" && s.opponent === "cpu") {
            scheduleTimerInterval();
        }
        resumeBgMusic();
        playResumeSound();
    }
}
