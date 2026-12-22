// ==========================================================
// UI: Settings, Themes, Avatars & Accessibility Controls
// ==========================================================

function openSettings() {
    const s = GameState.settings;
    const as = document.getElementById("accent-swatches");
    if (as) {
        as.innerHTML = ACCENT_COLORS.map(c =>
            `<button type="button" class="swatch${c === s.accentColor ? " active" : ""}" data-color="${c}" style="background:${c}" aria-label="Accent ${c}" onclick="setAccentColor('${c}')"></button>`
        ).join("");
    }
    const ss = document.getElementById("skin-swatches");
    if (ss) {
        ss.innerHTML = SOLDIER_SKINS.map(skin =>
            `<button type="button" class="skin-swatch${skin === s.soldierSkin ? " active" : ""}" onclick="setSoldierSkin('${skin}')">${skin}</button>`
        ).join("");
    }
    const vs = document.getElementById("vol-slider");
    if (vs) vs.value = s.volumeLevel;
    const vv = document.getElementById("vol-val");
    if (vv) vv.textContent = s.volumeLevel + "%";

    ["normal", "fast", "slow"].forEach(sp => {
        document.getElementById("speed-" + sp)?.classList.toggle("active", sp === s.timerSpeed);
    });
    ["auto", "easy", "medium", "hard"].forEach(d => {
        document.getElementById("diff-" + d)?.classList.toggle("active", d === s.cpuDiffOverride);
    });
    applyAccessibility();
    document.getElementById("settings-overlay").style.display = "flex";
}

function closeSettings() {
    document.getElementById("settings-overlay").style.display = "none";
}

function setVolume(val) {
    const vol = parseInt(val, 10) || 0;
    GameState.settings.volumeLevel = vol;
    localStorage.setItem("rps_volume", String(vol));
    const vv = document.getElementById("vol-val");
    if (vv) vv.textContent = vol + "%";
    if (GameState.audio.bgGain && audioCtx) {
        GameState.audio.bgGain.gain.setValueAtTime(0.18 * getVolumeScale(), audioCtx.currentTime);
    }
}

function setTimerSpeed(speed) {
    GameState.settings.timerSpeed = speed;
    localStorage.setItem("rps_timerspeed", speed);
    ["normal", "fast", "slow"].forEach(x => {
        document.getElementById("speed-" + x)?.classList.toggle("active", x === speed);
    });
}

function setCpuDiff(diff) {
    GameState.settings.cpuDiffOverride = diff;
    localStorage.setItem("rps_cpudiff", diff);
    ["auto", "easy", "medium", "hard"].forEach(x => {
        document.getElementById("diff-" + x)?.classList.toggle("active", x === diff);
    });
}

function setAccentColor(color) {
    GameState.settings.accentColor = color;
    localStorage.setItem("rps_accent", color);
    document.documentElement.style.setProperty("--accent", color);
    document.querySelectorAll(".swatch").forEach(s => {
        s.classList.toggle("active", s.dataset.color === color);
    });
}

function setSoldierSkin(skin) {
    GameState.settings.soldierSkin = skin;
    localStorage.setItem("rps_skin", skin);
    document.querySelectorAll(".skin-swatch").forEach(x => {
        x.classList.toggle("active", x.textContent === skin);
    });
    initBattlefield();
}

function applySettings() {
    document.documentElement.style.setProperty("--accent", GameState.settings.accentColor);
    if (GameState.audio.bgGain && audioCtx) {
        GameState.audio.bgGain.gain.setValueAtTime(0.18 * getVolumeScale(), audioCtx.currentTime);
    }
}

// ── Themes & Avatars ──────────────────────────────────────
function cycleTheme() {
    const idx = (THEMES.indexOf(GameState.settings.currentTheme) + 1) % THEMES.length;
    GameState.settings.currentTheme = THEMES[idx];
    localStorage.setItem("rps_theme", GameState.settings.currentTheme);
    applyTheme();
}

function cycleAvatar() {
    const idx = (AVATARS.indexOf(GameState.settings.playerAvatar) + 1) % AVATARS.length;
    GameState.settings.playerAvatar = AVATARS[idx];
    localStorage.setItem("rps_avatar", GameState.settings.playerAvatar);
    updateAvatarDisplay();
}

function updateAvatarDisplay() {
    const avatar = GameState.settings.playerAvatar;
    document.querySelectorAll(".player-avatar").forEach(el => { el.textContent = avatar; });
    const avatarFab = document.getElementById("avatar-fab");
    if (avatarFab) avatarFab.textContent = avatar;
}

function applyTheme() {
    const theme = GameState.settings.currentTheme;
    document.body.className = document.body.className.replace(/theme-\w+/g, "").trim();
    if (theme !== "default") document.body.classList.add("theme-" + theme);
    const f = document.getElementById("theme-fab");
    if (f) f.textContent = THEME_ICONS[theme] || "🎨";
}

// ── Accessibility ─────────────────────────────────────────
function applyAccessibility() {
    const s = GameState.settings;
    document.body.classList.toggle("reduced-motion", s.reducedMotion);
    document.body.classList.toggle("high-contrast", s.highContrast);
    document.body.classList.toggle("light-mode", s.lightTheme);
    document.body.classList.remove("font-small", "font-medium", "font-large");
    document.body.classList.add("font-" + s.fontSize);

    const toggles = [
        ["btn-reduced-motion", s.reducedMotion],
        ["btn-high-contrast", s.highContrast],
        ["btn-light-theme", s.lightTheme]
    ];
    toggles.forEach(([id, active]) => {
        const el = document.getElementById(id);
        if (el) {
            el.classList.toggle("on", active);
            el.setAttribute("aria-pressed", String(active));
        }
    });

    ["small", "medium", "large"].forEach(sz => {
        document.getElementById("font-" + sz)?.classList.toggle("active", sz === s.fontSize);
    });
}

function toggleReducedMotion() {
    GameState.settings.reducedMotion = !GameState.settings.reducedMotion;
    localStorage.setItem("rps_reducedmotion", String(GameState.settings.reducedMotion));
    applyAccessibility();
}

function toggleHighContrast() {
    GameState.settings.highContrast = !GameState.settings.highContrast;
    localStorage.setItem("rps_highcontrast", String(GameState.settings.highContrast));
    applyAccessibility();
}

function toggleLightTheme() {
    GameState.settings.lightTheme = !GameState.settings.lightTheme;
    localStorage.setItem("rps_lighttheme", String(GameState.settings.lightTheme));
    applyAccessibility();
}

function setFontSize(size) {
    GameState.settings.fontSize = size;
    localStorage.setItem("rps_fontsize", size);
    applyAccessibility();
}
