// ==========================================================
// MAIN: Input Listeners (Keyboard, Audio Unlock, Gamepad) & Bootstrap
// ==========================================================

// ── Audio Unlock ──────────────────────────────────────────
document.addEventListener("click", () => {
    ensureAudioCtx();
    const pickOverlay = document.getElementById("mode-pick-overlay");
    if (pickOverlay && pickOverlay.style.display !== "none") {
        startLoginAmbient();
    }
}, { once: true });

// ── Keyboard Shortcuts ────────────────────────────────────
document.addEventListener("keydown", (e) => {
    const s = GameState.session;
    if (e.key === "Escape") {
        if (closeTopModal()) return;
        if (s.isPaused) { togglePause(); return; }
    }
    if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;

    if (e.code === "Space" || e.key === "k" || e.key === "K") {
        e.preventDefault();
        togglePause();
        return;
    }
    if (s.isPaused || !s.gameActive) return;
    if (e.key === "r" || e.key === "R" || e.key === "1") play(null, "rock");
    if (e.key === "p" || e.key === "P" || e.key === "2") play(null, "paper");
    if (e.key === "s" || e.key === "S" || e.key === "3") play(null, "scissors");
});

// ── Gamepad Polling ───────────────────────────────────────
function startGamepadPolling() {
    const gp = GameState.gamepad;
    if (gp.interval) return;
    gp.interval = setInterval(() => {
        const pads = navigator.getGamepads ? navigator.getGamepads() : [];
        for (const pad of pads) {
            if (!pad) continue;
            const map = { 0: "rock", 2: "paper", 1: "scissors" };
            Object.entries(map).forEach(([idx, choice]) => {
                const pressed = pad.buttons[idx]?.pressed;
                if (pressed && !gp.lastButtons[idx]) play(null, choice);
                gp.lastButtons[idx] = pressed;
            });
            if (pad.buttons[9]?.pressed && !gp.lastButtons[9]) togglePause();
            gp.lastButtons[9] = pad.buttons[9]?.pressed;
        }
    }, 100);
}

window.addEventListener("gamepadconnected", e => {
    startGamepadPolling();
    const hint = document.getElementById("gamepad-hint");
    if (hint) hint.style.display = "block";
    showMilestone("🎮 Controller Connected!", e.gamepad.id.slice(0, 30));
});

window.addEventListener("gamepaddisconnected", () => {
    const hint = document.getElementById("gamepad-hint");
    if (hint) hint.style.display = "none";
});

// ── Application Bootstrap ─────────────────────────────────
window.addEventListener("DOMContentLoaded", () => {
    const savedName = localStorage.getItem("rps_username");
    const nameInput = document.getElementById("name-input");
    if (nameInput) {
        nameInput.value = savedName || "";
        nameInput.addEventListener("keydown", e => { if (e.key === "Enter") handleLogin(); });
    }
    if (savedName) {
        const msg = document.getElementById("login-message");
        if (msg) msg.textContent = `Welcome back, ${savedName}! Ready to redeploy? 👋`;
    }

    const p = GameState.player;
    document.getElementById("highscore").textContent = p.highScore;
    document.getElementById("highscore-user").textContent = p.highScoreUser ? `by ${p.highScoreUser}` : "";
    document.getElementById("current-score").textContent = GameState.session.currentScore;

    const soundMuted = GameState.settings.soundMuted;
    const soundFab = document.getElementById("sound-fab");
    if (soundFab) {
        soundFab.textContent = soundMuted ? "🔇" : "🔊";
        soundFab.classList.toggle("muted", soundMuted);
        soundFab.setAttribute("aria-pressed", String(soundMuted));
    }

    updateLevelUI();
    updateAchievementUI();
    applyAccessibility();
    applyTheme();
    applySettings();
    updateAvatarDisplay();
    updateWinRatio();
    updateXPBar();
    startGamepadPolling();
    setInterval(autoSaveState, 10000);

    if (!document.getElementById("gamepad-hint")) {
        const hint = document.createElement("div");
        hint.id = "gamepad-hint";
        hint.className = "gamepad-hint";
        hint.textContent = "🎮 Controller connected";
        hint.style.display = "none";
        document.body.appendChild(hint);
    }
});
