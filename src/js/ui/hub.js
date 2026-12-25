// ==========================================================
// UI: Home Hub, About Modal, Pause Dock Sync & Weapon SVGs
// ==========================================================

function setWeaponSlot(el, choice) {
    if (!el) return;
    if (choice && choices.includes(choice)) {
        el.innerHTML = `<svg width="68" height="68" aria-hidden="true"><use href="#icon-${choice}"/></svg>`;
    } else {
        el.textContent = choice || "";
    }
}

function updateHomeHubPreview() {
    const bestEl = document.getElementById("hub-best-val");
    const scoreEl = document.getElementById("hub-score-val");
    const streakEl = document.getElementById("hub-streak-val");
    const nameEl = document.getElementById("hub-player-name");
    const lvlEl = document.getElementById("hub-level-tag");
    if (bestEl) bestEl.textContent = String(GameState.player.highScore);
    if (scoreEl) scoreEl.textContent = String(GameState.session.currentScore);
    if (streakEl) streakEl.textContent = String(GameState.session.streak);
    if (nameEl) nameEl.textContent = GameState.player.p1Name || "Player";
    if (lvlEl) lvlEl.textContent = `LV ${LEVELS[GameState.level.index].level}`;
}

function openHomeHub() {
    updateHomeHubPreview();
    if (GameState.session.isPaused) {
        GameState.session.isPaused = false;
        const pauseOverlay = document.getElementById("pause-overlay");
        if (pauseOverlay) pauseOverlay.style.display = "none";
    }
    stopTimer();
    const hub = document.getElementById("home-hub-overlay");
    if (hub) hub.style.display = "flex";
}

function closeHomeHub() {
    const hub = document.getElementById("home-hub-overlay");
    if (hub) hub.style.display = "none";
    const s = GameState.session;
    if (s.gameActive && s.opponent === "cpu" && s.gameMode !== "bo5") startTimer();
}

function openAbout() {
    const el = document.getElementById("about-overlay");
    if (el) el.style.display = "flex";
}

function closeAbout() {
    const el = document.getElementById("about-overlay");
    if (el) el.style.display = "none";
}

function closeOpponentSelect() {
    const el = document.getElementById("mode-select-overlay");
    if (el) el.style.display = "none";
}

function syncPauseDock() {
    const mode = GameState.session.gameMode;
    document.getElementById("dock-free")?.classList.toggle("active-gold", mode === "free");
    document.getElementById("dock-bo5")?.classList.toggle("active-gold", mode === "bo5");
    document.getElementById("dock-sd")?.classList.toggle("active-gold", mode === "sudden-death");
}
