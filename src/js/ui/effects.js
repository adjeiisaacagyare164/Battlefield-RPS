// ==========================================================
// UI: Visual Effects, Banners, Toasts, Confetti & Onboarding
// ==========================================================

/** Shared helper for floating notification banners (DRY). */
function showBanner({ icon, sub, name, background, color, extraClass = "", duration = 3000, html, onClick }) {
    const banner = document.createElement("div");
    banner.className = `levelup-banner ${extraClass}`.trim();
    if (background) banner.style.background = background;
    if (color) banner.style.color = color;
    if (html) {
        banner.innerHTML = html;
    } else {
        banner.innerHTML = `<div class="lvlup-icon">${icon}</div><div class="lvlup-text"><div class="lvlup-sub">${escapeHTML(sub)}</div><div class="lvlup-name">${escapeHTML(name)}</div></div>`;
    }
    if (onClick) {
        banner.style.cursor = "pointer";
        banner.onclick = () => { onClick(banner); };
    }
    document.body.appendChild(banner);
    setTimeout(() => banner.remove(), duration);
    return banner;
}

/** Shared helper for fixed toast elements with CSS animation restart. */
function showToastElement(id, durationMs, setupFn) {
    const el = document.getElementById(id);
    if (!el) return;
    if (setupFn) setupFn(el);
    el.style.display = "block";
    el.style.animation = "none";
    void el.offsetWidth;
    el.style.animation = "";
    setTimeout(() => { el.style.display = "none"; }, durationMs);
}

function showLevelUpBanner() {
    showBanner({
        icon: "⬆️",
        sub: "Level Up!",
        name: "Keep it up!",
        background: "linear-gradient(135deg, #ffd700, #ffed4e)",
        color: "#1a1a2e",
        extraClass: "levelup-big",
        duration: 2500
    });
    playLevelUpSound();
}

function showDemotionBanner(msg) {
    showBanner({
        icon: "📉",
        sub: "Demotion",
        name: msg,
        background: "linear-gradient(135deg, #ff5252, #ff1744)",
        extraClass: "levelup-big",
        duration: 3000
    });
}

function showRankUpBanner(title) {
    showBanner({
        icon: "🎖️",
        sub: "Rank Promoted!",
        name: title,
        background: "linear-gradient(135deg, var(--accent), #533483)",
        extraClass: "levelup-big",
        duration: 3500
    });
    playAchievementSound();
    flashScreen("var(--accent)");
}

function showOnlineComingSoon() {
    showBanner({
        html: `🌐 Online Multiplayer — <strong>Coming Soon!</strong> Stay tuned 👀`,
        extraClass: "online-soon",
        duration: 3500
    });
}

function showAchievementPopup(a) {
    stopBgMusic();
    playAchievementSound();
    spawnMegaConfetti();
    const popup = document.createElement("div");
    popup.className = "achievement-popup";
    popup.innerHTML = `<div class="ach-icon ach-icon-spin">${a.icon}</div><div class="ach-text"><div class="ach-title">🎉 Achievement Unlocked!</div><div class="ach-name">${escapeHTML(a.title)}</div><div class="ach-desc">${escapeHTML(a.desc)}</div></div>`;
    document.body.appendChild(popup);
    flashScreen("#ffd700");
    setTimeout(() => { popup.remove(); resumeBgMusic(); }, 5000);
}

function flashScreen(color) {
    if (GameState.settings.reducedMotion) return;
    const flash = document.createElement("div");
    flash.style.cssText = `position:fixed;inset:0;background:${color};opacity:0.3;z-index:9999;pointer-events:none;`;
    document.body.appendChild(flash);
    setTimeout(() => flash.remove(), 350);
}

function spawnConfettiBurst(count, colors, maxSize, maxDuration, maxDelay, shapes) {
    if (GameState.settings.reducedMotion) return;
    const container = document.getElementById("confetti-container");
    if (!container) return;
    for (let i = 0; i < count; i++) {
        const el = document.createElement("div");
        el.className = "confetti-piece";
        el.style.left = Math.random() * 100 + "vw";
        el.style.background = colors[Math.floor(Math.random() * colors.length)];
        el.style.animationDuration = (Math.random() * maxDuration + 0.8) + "s";
        el.style.animationDelay = (Math.random() * maxDelay) + "s";
        const size = (Math.random() * maxSize + 6) + "px";
        el.style.width = size;
        el.style.height = size;
        el.style.borderRadius = shapes[Math.floor(Math.random() * shapes.length)];
        container.appendChild(el);
        el.addEventListener("animationend", () => el.remove());
    }
}

function spawnConfetti() {
    spawnConfettiBurst(60, ["#ffd700", "#00e676", "#ff5252", "#40c4ff", "#ea80fc", "#fff"], 8, 1.5, 0.5, ["50%", "2px"]);
}

function spawnMegaConfetti() {
    spawnConfettiBurst(120, ["#ffd700", "#00e676", "#ff5252", "#40c4ff", "#ea80fc", "#fff", "#ff9800", "#e040fb"], 12, 2.0, 0.8, ["50%", "2px", "0"]);
}

function flashButton(choice, outcome) {
    const map = { rock: 0, paper: 1, scissors: 2 };
    const btns = document.querySelectorAll(".hand-btn");
    const btn = btns[map[choice]];
    if (!btn) return;
    btn.classList.remove("flash-win", "flash-lose");
    void btn.offsetWidth;
    btn.classList.add(outcome === "win" ? "flash-win" : "flash-lose");
    setTimeout(() => btn.classList.remove("flash-win", "flash-lose"), 600);
}

function triggerScreenShake() {
    if (GameState.settings.reducedMotion) return;
    const gc = document.querySelector(".game-container");
    if (!gc) return;
    gc.classList.remove("screen-shake");
    void gc.offsetWidth;
    gc.classList.add("screen-shake");
    setTimeout(() => gc.classList.remove("screen-shake"), 500);
}

function spawnButtonParticles(btn, choice) {
    if (GameState.settings.reducedMotion || !btn) return;
    const rect = btn.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const emojis = { rock: ["🪨", "💥", "⚡"], paper: ["📄", "✨", "💫"], scissors: ["✂️", "⚡", "✨"] };
    const particles = emojis[choice] || ["✨"];
    for (let i = 0; i < 6; i++) {
        const el = document.createElement("div");
        el.className = "btn-particle";
        el.textContent = particles[i % particles.length];
        const angle = (i / 6) * Math.PI * 2;
        const dist = 50 + Math.random() * 40;
        el.style.left = cx + "px";
        el.style.top = cy + "px";
        el.style.setProperty("--px", Math.cos(angle) * dist + "px");
        el.style.setProperty("--py", Math.sin(angle) * dist + "px");
        document.body.appendChild(el);
        el.addEventListener("animationend", () => el.remove());
    }
}

function triggerRoundWipe() {
    if (GameState.settings.reducedMotion) return;
    showToastElement("round-wipe", 400);
}

function updateBgIntensity() {
    document.body.classList.remove("streak-hot", "streak-fire");
    if (GameState.session.streak >= 7) document.body.classList.add("streak-fire");
    else if (GameState.session.streak >= 4) document.body.classList.add("streak-hot");
}

function triggerVictoryLap() {
    if (GameState.settings.reducedMotion) return;
    const el = document.createElement("div");
    el.className = "victory-lap";
    el.textContent = GameState.settings.soldierSkin;
    document.body.appendChild(el);
    el.addEventListener("animationend", () => el.remove());
}

function showXPToast(msg) {
    showToastElement("xp-toast", 2200, el => { el.textContent = msg; });
}

function checkPersonalBest() {
    const score = GameState.session.currentScore;
    if (score > GameState.player.lastShownPB && score > 0) {
        GameState.player.lastShownPB = score;
        showToastElement("pb-toast", 3000);
    }
}

function showMilestone(title, sub) {
    showToastElement("milestone-toast", 3500, el => {
        el.innerHTML = `<span class="milestone-icon">&#127919;</span><div class="milestone-text">${escapeHTML(title)}</div><div class="milestone-sub">${escapeHTML(sub)}</div>`;
    });
}

function showHotHand(choice) {
    showToastElement("hothand-toast", 3000, el => {
        el.textContent = `Hot Hand! ${emojiMap[choice]} x3 - Bonus XP!`;
    });
}

function showCountdown(cb) {
    const overlay = document.getElementById("countdown-overlay");
    if (!overlay) { if (cb) cb(); return; }
    GameState.session.gameActive = false;
    overlay.style.display = "flex";
    const steps = ["3", "2", "1", "GO!"];
    let i = 0;
    function step() {
        overlay.innerHTML = `<div class="countdown-num">${steps[i]}</div>`;
        i++;
        if (i < steps.length) setTimeout(step, 650);
        else setTimeout(() => {
            overlay.style.display = "none";
            overlay.innerHTML = "";
            if (cb) cb();
        }, 650);
    }
    step();
}

function showOnboardingTip() {
    if (localStorage.getItem("rps_onboarded")) return;
    localStorage.setItem("rps_onboarded", "1");
    const tip = document.createElement("div");
    tip.className = "onboard-tip";
    tip.innerHTML = `
        🎮 <strong>Quick tips:</strong> Press <strong>R</strong>, <strong>P</strong>, or <strong>S</strong> to play fast.
        Use <strong>⏸</strong> to pause. Toggle sound with <strong>🔊</strong>.
        <button type="button" class="onboard-close" onclick="this.parentElement.remove()">Got it, let's play!</button>
    `;
    document.body.appendChild(tip);
    setTimeout(() => tip.remove(), 8000);
}
