﻿// ── Safe Storage Helper ───────────────────────────────────
function safeParseJSON(raw, fallback) {
    if (!raw) return fallback;
    try {
        const parsed = JSON.parse(raw);
        return parsed === null || parsed === undefined ? fallback : parsed;
    } catch (e) {
        return fallback;
    }
}

function escapeHTML(str) {
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

// ── Web Audio Context (must be first) ────────────────────
const AudioCtxClass = window.AudioContext || window.webkitAudioContext;
const audioCtx = AudioCtxClass ? new AudioCtxClass() : null;

function ensureAudioCtx() {
    if (audioCtx && audioCtx.state === "suspended") {
        audioCtx.resume().catch(() => {});
    }
}

function getVolumeScale() {
    if (soundMuted) return 0;
    return Math.max(0, Math.min(1, volumeLevel / 100));
}

// ── Background Music ─────────────────────────────────────
let bgMusicPlaying = false;
let bgNodes = [];
let bgGain = null;
let bgLoopTimer = null;

function startBgMusic() {
    if (bgMusicPlaying || soundMuted || !audioCtx) return;
    ensureAudioCtx();
    stopLoginAmbient();
    bgMusicPlaying = true;
    bgGain = audioCtx.createGain();
    bgGain.gain.setValueAtTime(0.18 * getVolumeScale(), audioCtx.currentTime);
    bgGain.connect(audioCtx.destination);
    scheduleBgLoop();
}

function stopBgMusic() {
    bgMusicPlaying = false;
    if (bgLoopTimer) {
        clearTimeout(bgLoopTimer);
        bgLoopTimer = null;
    }
    bgNodes.forEach(n => { try { n.stop(); } catch (e) {} });
    bgNodes = [];
    if (bgGain && audioCtx) {
        try {
            bgGain.gain.setValueAtTime(0, audioCtx.currentTime);
            bgGain.disconnect();
        } catch (e) {}
        bgGain = null;
    }
}

function resumeBgMusic() {
    const loginOverlay = document.getElementById("login-overlay");
    const modePickOverlay = document.getElementById("mode-pick-overlay");
    const loginHidden = !loginOverlay || loginOverlay.style.display === "none";
    const pickHidden = !modePickOverlay || modePickOverlay.style.display === "none";
    if (!bgMusicPlaying && !soundMuted && loginHidden && pickHidden) {
        startBgMusic();
    }
}

function scheduleBgLoop() {
    if (!bgMusicPlaying || !audioCtx || !bgGain) return;
    const now = audioCtx.currentTime;
    const bpm = 85;
    const beat = 60 / bpm;
    const bar = beat * 4;

    [0, beat * 2].forEach(t => {
        const buf = audioCtx.createBuffer(1, Math.floor(audioCtx.sampleRate * 0.3), audioCtx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < data.length; i++) {
            data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 8);
        }
        const src = audioCtx.createBufferSource();
        src.buffer = buf;
        const g = audioCtx.createGain();
        g.gain.setValueAtTime(1.2, now + t);
        g.gain.exponentialRampToValueAtTime(0.001, now + t + 0.25);
        const f = audioCtx.createBiquadFilter();
        f.type = "lowpass";
        f.frequency.value = 120;
        src.connect(f);
        f.connect(g);
        g.connect(bgGain);
        src.start(now + t);
        bgNodes.push(src);
    });

    [0, beat * 0.5, beat, beat * 1.5, beat * 2, beat * 2.5, beat * 3, beat * 3.5].forEach(t => {
        const buf = audioCtx.createBuffer(1, Math.floor(audioCtx.sampleRate * 0.05), audioCtx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < data.length; i++) {
            data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 3);
        }
        const src = audioCtx.createBufferSource();
        src.buffer = buf;
        const g = audioCtx.createGain();
        g.gain.setValueAtTime(0.35, now + t);
        const f = audioCtx.createBiquadFilter();
        f.type = "highpass";
        f.frequency.value = 6000;
        src.connect(f);
        f.connect(g);
        g.connect(bgGain);
        src.start(now + t);
        bgNodes.push(src);
    });

    const melody = [523, 659, 784, 659, 880, 784, 1047, 880];
    melody.forEach((freq, i) => {
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        osc.type = "square";
        osc.frequency.setValueAtTime(freq, now + i * beat * 0.5);
        g.gain.setValueAtTime(0.12, now + i * beat * 0.5);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * beat * 0.5 + beat * 0.45);
        osc.connect(g);
        g.connect(bgGain);
        osc.start(now + i * beat * 0.5);
        osc.stop(now + i * beat * 0.5 + beat * 0.45);
        bgNodes.push(osc);
    });

    const bass = [130, 130, 164, 146];
    bass.forEach((freq, i) => {
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(freq, now + i * beat);
        g.gain.setValueAtTime(0.15, now + i * beat);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * beat + beat * 0.8);
        const f = audioCtx.createBiquadFilter();
        f.type = "lowpass";
        f.frequency.value = 400;
        osc.connect(f);
        f.connect(g);
        g.connect(bgGain);
        osc.start(now + i * beat);
        osc.stop(now + i * beat + beat * 0.8);
        bgNodes.push(osc);
    });

    bgLoopTimer = setTimeout(() => {
        bgNodes = [];
        scheduleBgLoop();
    }, bar * 1000 - 50);
}

// ── Login Ambient ─────────────────────────────────────────
let loginAmbientNodes = [];
let loginAmbientPlaying = false;
let ambientLoopTimer = null;

function startLoginAmbient() {
    if (loginAmbientPlaying || soundMuted || !audioCtx) return;
    ensureAudioCtx();
    stopBgMusic();
    loginAmbientPlaying = true;
    scheduleAmbientLoop();
}

function stopLoginAmbient() {
    loginAmbientPlaying = false;
    if (ambientLoopTimer) {
        clearTimeout(ambientLoopTimer);
        ambientLoopTimer = null;
    }
    loginAmbientNodes.forEach(n => { try { n.stop(); } catch (e) {} });
    loginAmbientNodes = [];
}

function scheduleAmbientLoop() {
    if (!loginAmbientPlaying || !audioCtx) return;
    const now = audioCtx.currentTime;
    const dur = 4.0;
    const scale = getVolumeScale();
    const chords = [[261, 329, 392], [293, 369, 440], [261, 329, 392], [246, 311, 369]];
    chords.forEach((chord, ci) => {
        chord.forEach(freq => {
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = "sine";
            osc.frequency.setValueAtTime(freq, now + ci * dur);
            gain.gain.setValueAtTime(0, now + ci * dur);
            gain.gain.linearRampToValueAtTime(0.06 * scale, now + ci * dur + 0.8);
            gain.gain.linearRampToValueAtTime(0.04 * scale, now + ci * dur + dur - 0.5);
            gain.gain.linearRampToValueAtTime(0, now + ci * dur + dur);
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.start(now + ci * dur);
            osc.stop(now + ci * dur + dur);
            loginAmbientNodes.push(osc);
        });
    });
    ambientLoopTimer = setTimeout(() => {
        loginAmbientNodes = [];
        scheduleAmbientLoop();
    }, chords.length * dur * 1000 - 100);
}

// ── Web Audio SFX (replaces missing sounds/*.mp3) ─────────
function playTone(freq, type, start, duration, gainVal = 0.4) {
    if (soundMuted || !audioCtx) return;
    ensureAudioCtx();
    const scaled = Math.max(0.001, gainVal * getVolumeScale());
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime + start);
    gain.gain.setValueAtTime(scaled, audioCtx.currentTime + start);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + start + duration);
    osc.start(audioCtx.currentTime + start);
    osc.stop(audioCtx.currentTime + start + duration);
}

function playClickSfx() { playTone(520, "triangle", 0, 0.08, 0.22); }
function playLoseSfx()  { [330, 260, 196].forEach((f, i) => playTone(f, "sawtooth", i * 0.09, 0.2, 0.16)); }
function playTieSfx()   { [440, 440].forEach((f, i) => playTone(f, "sine", i * 0.11, 0.14, 0.2)); }

function playAchievementSound() {
    [523, 659, 784, 1047, 1319].forEach((f, i) => playTone(f, "sine", i * 0.1, 0.4, 0.35));
    setTimeout(() => [1047, 1319, 1568].forEach((f, i) => playTone(f, "sine", i * 0.08, 0.5, 0.3)), 600);
}

function playLevelUpSound() {
    [392, 494, 587, 784, 988].forEach((f, i) => playTone(f, "square", i * 0.07, 0.25, 0.2));
    setTimeout(() => playTone(1568, "sine", 0, 0.6, 0.3), 400);
}

function playWinSound() {
    [523, 659, 784].forEach((f, i) => playTone(f, "sine", i * 0.08, 0.25, 0.28));
    setTimeout(() => playTone(1047, "sine", 0, 0.4, 0.3), 280);
}

function playPauseSound()  { [440, 330].forEach((f, i) => playTone(f, "sine", i * 0.12, 0.2, 0.25)); }
function playResumeSound() { [330, 440, 550].forEach((f, i) => playTone(f, "sine", i * 0.1, 0.18, 0.25)); }

function playWeaponSound(choice) {
    if (soundMuted || !audioCtx) return;
    ensureAudioCtx();
    const scale = getVolumeScale();
    if (choice === "rock") {
        const buf = audioCtx.createBuffer(1, Math.floor(audioCtx.sampleRate * 0.25), audioCtx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 4);
        const src = audioCtx.createBufferSource();
        src.buffer = buf;
        const g = audioCtx.createGain();
        g.gain.setValueAtTime(0.6 * scale, audioCtx.currentTime);
        const f = audioCtx.createBiquadFilter();
        f.type = "lowpass";
        f.frequency.value = 200;
        src.connect(f);
        f.connect(g);
        g.connect(audioCtx.destination);
        src.start();
    } else if (choice === "paper") {
        [800, 600, 400].forEach((freq, i) => {
            playTone(freq, "sawtooth", i * 0.04, 0.12, 0.08);
        });
    } else if (choice === "scissors") {
        [1200, 900].forEach((freq, i) => {
            playTone(freq, "square", i * 0.06, 0.08, 0.15);
        });
    }
}

// ── Leaderboard (XSS-Safe) ────────────────────────────────
let leaderboard = safeParseJSON(localStorage.getItem("rps_leaderboard"), []);
if (!Array.isArray(leaderboard)) leaderboard = [];

function saveToLeaderboard(name, score) {
    if (score <= 0) return;
    if (playMode === "guest") {
        if (score > highScore) {
            highScore = score;
            highScoreUser = name;
            localStorage.setItem("rps_highscore", String(highScore));
            localStorage.setItem("rps_highscore_user", highScoreUser);
            document.getElementById("highscore").textContent = highScore;
            document.getElementById("highscore-user").textContent = `by ${highScoreUser}`;
        }
        return;
    }
    leaderboard.push({ name: String(name), score: Number(score) });
    leaderboard.sort((a, b) => b.score - a.score);
    leaderboard = leaderboard.slice(0, 6);
    localStorage.setItem("rps_leaderboard", JSON.stringify(leaderboard));
}

function renderBoardRows(listEl, entries, emptyText) {
    listEl.innerHTML = "";
    if (!entries.length) {
        const empty = document.createElement("div");
        empty.className = "lb-empty";
        empty.textContent = emptyText;
        listEl.appendChild(empty);
        return;
    }
    const medals = ["🥇", "🥈", "🥉", "4️⃣", "5️⃣", "6️⃣"];
    entries.forEach((e, i) => {
        const row = document.createElement("div");
        row.className = "lb-row" + (i === 0 ? " lb-top" : "");

        const rank = document.createElement("span");
        rank.className = "lb-rank";
        rank.textContent = medals[i] || String(i + 1);

        const nameSpan = document.createElement("span");
        nameSpan.className = "lb-name";
        nameSpan.textContent = e.name || "Player";

        const scoreSpan = document.createElement("span");
        scoreSpan.className = "lb-score";
        scoreSpan.textContent = String(e.score || 0);

        row.appendChild(rank);
        row.appendChild(nameSpan);
        row.appendChild(scoreSpan);
        listEl.appendChild(row);
    });
}

function openLeaderboard() {
    const list = document.getElementById("lb-list");
    renderBoardRows(list, leaderboard, "No scores yet. Start playing!");
    document.getElementById("leaderboard-overlay").style.display = "flex";
}

function closeLeaderboard() {
    document.getElementById("leaderboard-overlay").style.display = "none";
}

function openAchievements() {
    updateAchievementUI();
    const overlay = document.getElementById("achievements-overlay");
    if (overlay) overlay.style.display = "flex";
}

function closeAchievements() {
    const overlay = document.getElementById("achievements-overlay");
    if (overlay) overlay.style.display = "none";
}

// ── Achievements ──────────────────────────────────────────
const ACHIEVEMENTS = [
    { id: "bronze",      score: 20,   icon: "🥉", title: "Bronze Champion",    desc: "Reached 20 wins!" },
    { id: "silver",      score: 40,   icon: "🥈", title: "Silver Warrior",     desc: "Reached 40 wins!" },
    { id: "gold",        score: 60,   icon: "🥇", title: "Gold Legend",        desc: "Reached 60 wins!" },
    { id: "diamond",     score: 100,  icon: "💎", title: "Diamond Elite",      desc: "Reached 100 wins!" },
    { id: "platinum",    score: 150,  icon: "🔷", title: "Platinum Pro",       desc: "Reached 150 wins!" },
    { id: "emerald",     score: 200,  icon: "💚", title: "Emerald Master",     desc: "Reached 200 wins!" },
    { id: "ruby",        score: 300,  icon: "❤️‍🔥", title: "Ruby Destroyer",  desc: "Reached 300 wins!" },
    { id: "sapphire",    score: 400,  icon: "🔵", title: "Sapphire Knight",    desc: "Reached 400 wins!" },
    { id: "obsidian",    score: 500,  icon: "🖤", title: "Obsidian Titan",     desc: "Reached 500 wins!" },
    { id: "cosmic",      score: 600,  icon: "🌌", title: "Cosmic Warrior",     desc: "Reached 600 wins!" },
    { id: "thunder",     score: 750,  icon: "⚡", title: "Thunder God",        desc: "Reached 750 wins!" },
    { id: "inferno",     score: 900,  icon: "🔥", title: "Inferno King",       desc: "Reached 900 wins!" },
    { id: "phantom",     score: 1000, icon: "👻", title: "Phantom Champion",   desc: "Reached 1000 wins!" },
    { id: "shadow",      score: 1200, icon: "🌑", title: "Shadow Assassin",    desc: "Reached 1200 wins!" },
    { id: "storm",       score: 1500, icon: "🌪️", title: "Storm Bringer",    desc: "Reached 1500 wins!" },
    { id: "celestial",   score: 1750, icon: "🌠", title: "Celestial Being",    desc: "Reached 1750 wins!" },
    { id: "immortal",    score: 2000, icon: "♾️", title: "Immortal",          desc: "Reached 2000 wins!" },
    { id: "warlord",     score: 2250, icon: "⚔️", title: "Warlord",           desc: "Reached 2250 wins!" },
    { id: "overlord",    score: 2500, icon: "👑", title: "Overlord",           desc: "Reached 2500 wins!" },
    { id: "mythic",      score: 2750, icon: "🐉", title: "Mythic Dragon",      desc: "Reached 2750 wins!" },
    { id: "divine",      score: 3000, icon: "✨", title: "Divine Ascendant",   desc: "Reached 3000 wins!" },
    { id: "eternal",     score: 3250, icon: "🌟", title: "Eternal Star",       desc: "Reached 3250 wins!" },
    { id: "supreme",     score: 3500, icon: "🏅", title: "Supreme Ruler",      desc: "Reached 3500 wins!" },
    { id: "transcended", score: 3750, icon: "🌈", title: "Transcended",        desc: "Reached 3750 wins!" },
    { id: "godlike",     score: 4000, icon: "⚡👑", title: "Godlike",         desc: "Reached 4000 wins!" },
    { id: "universe",    score: 4250, icon: "🪐", title: "Universe Conqueror", desc: "Reached 4250 wins!" },
    { id: "omega",       score: 4500, icon: "🔱", title: "Omega Champion",     desc: "Reached 4500 wins!" },
    { id: "apex",        score: 4750, icon: "💫", title: "Apex Predator",      desc: "Reached 4750 wins!" },
    { id: "legend",      score: 5000, icon: "🏆", title: "THE LEGEND",         desc: "Reached 5000 wins! You are unstoppable!" }
];
let unlockedAchievements = [];

function checkAchievements(score) {
    if (playMode === "guest") return;
    ACHIEVEMENTS.forEach(a => {
        if (score >= a.score && !unlockedAchievements.includes(a.id)) {
            unlockedAchievements.push(a.id);
            localStorage.setItem(getUserDataKey("rps_achievements"), JSON.stringify(unlockedAchievements));
            showAchievementPopup(a);
            updateAchievementUI();
        }
    });
}

function updateAchievementUI() {
    const list = document.getElementById("achievements-list");
    if (!list) return;
    list.innerHTML = ACHIEVEMENTS.map(a => `
        <div class="ach-badge ${unlockedAchievements.includes(a.id) ? "unlocked" : ""}" id="ach-${a.id}">
            <div class="ach-badge-icon">${a.icon}</div>
            <div class="ach-badge-label">${escapeHTML(a.title)}</div>
            <div class="ach-badge-req">${a.score} wins</div>
        </div>`).join("");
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

function showLevelUpBanner() {
    const banner = document.createElement("div");
    banner.className = "levelup-banner levelup-big";
    banner.style.background = "linear-gradient(135deg, #ffd700, #ffed4e)";
    banner.style.color = "#1a1a2e";
    banner.innerHTML = `<div class="lvlup-icon">⬆️</div><div class="lvlup-text"><div class="lvlup-sub">Level Up!</div><div class="lvlup-name">Keep it up!</div></div>`;
    document.body.appendChild(banner);
    playLevelUpSound();
    setTimeout(() => banner.remove(), 2500);
}

function flashScreen(color) {
    if (reducedMotion) return;
    const flash = document.createElement("div");
    flash.style.cssText = `position:fixed;inset:0;background:${color};opacity:0.3;z-index:9999;pointer-events:none;`;
    document.body.appendChild(flash);
    setTimeout(() => flash.remove(), 350);
}

function spawnConfetti() {
    if (reducedMotion) return;
    const container = document.getElementById("confetti-container");
    if (!container) return;
    const colors = ["#ffd700", "#00e676", "#ff5252", "#40c4ff", "#ea80fc", "#fff"];
    for (let i = 0; i < 60; i++) {
        const el = document.createElement("div");
        el.className = "confetti-piece";
        el.style.left = Math.random() * 100 + "vw";
        el.style.background = colors[Math.floor(Math.random() * colors.length)];
        el.style.animationDuration = (Math.random() * 1.5 + 0.8) + "s";
        el.style.animationDelay = (Math.random() * 0.5) + "s";
        el.style.width = el.style.height = (Math.random() * 8 + 6) + "px";
        el.style.borderRadius = Math.random() > 0.5 ? "50%" : "2px";
        container.appendChild(el);
        el.addEventListener("animationend", () => el.remove());
    }
}

function spawnMegaConfetti() {
    if (reducedMotion) return;
    const container = document.getElementById("confetti-container");
    if (!container) return;
    const colors = ["#ffd700", "#00e676", "#ff5252", "#40c4ff", "#ea80fc", "#fff", "#ff9800", "#e040fb"];
    for (let i = 0; i < 120; i++) {
        const el = document.createElement("div");
        el.className = "confetti-piece";
        el.style.left = Math.random() * 100 + "vw";
        el.style.background = colors[Math.floor(Math.random() * colors.length)];
        el.style.animationDuration = (Math.random() * 2 + 0.8) + "s";
        el.style.animationDelay = (Math.random() * 0.8) + "s";
        const size = (Math.random() * 12 + 6) + "px";
        el.style.width = size;
        el.style.height = size;
        el.style.borderRadius = ["50%", "2px", "0"][Math.floor(Math.random() * 3)];
        container.appendChild(el);
        el.addEventListener("animationend", () => el.remove());
    }
}

// ── Levels (infinite, tiered difficulty) ─────────────────
function getLevel(index) {
    const lvl = index + 1;
    let timer, winsNeeded, cpuMode, tierName, icon;

    if (index < 20) {
        timer = parseFloat((30 - index * 0.5).toFixed(1));
        winsNeeded = 3;
        const easyNames = ["Beginner", "Rookie", "Novice", "Apprentice"];
        tierName = easyNames[Math.floor(index / 5)];
        icon = "⭐";
        cpuMode = "random";
    } else if (index < 100) {
        const i = index - 20;
        timer = parseFloat((25 - i * 0.1).toFixed(1));
        winsNeeded = 5;
        cpuMode = i < 40 ? "slight" : "smart";
        const medNames = ["Challenger", "Fighter", "Warrior", "Veteran", "Elite", "Ace", "Expert", "Champion"];
        tierName = medNames[Math.min(Math.floor(i / 10), 7)];
        icon = ["🔥", "⚔️", "🛡️", "💥"][Math.floor(i / 20) % 4];
    } else {
        const i = index - 100;
        timer = Math.max(parseFloat((15 - i * 0.02).toFixed(1)), 10);
        winsNeeded = 5;
        cpuMode = i < 200 ? "smart" : "predict";
        const hardNames = ["Master", "Grandmaster", "Legend", "Mythic", "Divine", "Immortal", "Phantom", "Shadow"];
        tierName = hardNames[Math.min(Math.floor(i / 50), 7)];
        icon = ["💀", "🌑", "👻", "🌌", "✨", "🌟", "🔱", "👑"][Math.floor(i / 50) % 8];
    }

    const lossLimit = 3;
    return { level: lvl, name: tierName, icon, timer, winsNeeded, cpuMode, lossLimit };
}

const LEVELS = new Proxy({}, {
    get(_, prop) {
        if (prop === "length") return Infinity;
        const i = parseInt(prop, 10);
        if (!isNaN(i)) return getLevel(i);
        return undefined;
    }
});

const emojiMap = { rock: "✊", paper: "🖐️", scissors: "✌️" };
const choices  = ["rock", "paper", "scissors"];
const counters = { rock: "paper", paper: "scissors", scissors: "rock" };

// ── Persistent State ──────────────────────────────────────
let highScore     = parseInt(localStorage.getItem("rps_highscore"), 10) || 0;
let highScoreUser = localStorage.getItem("rps_highscore_user") || "";
let levelIndex    = parseInt(localStorage.getItem("rps_level"), 10) || 0;
let levelWins     = parseInt(localStorage.getItem("rps_levelwins"), 10) || 0;
let levelLosses   = parseInt(localStorage.getItem("rps_levellosses"), 10) || 0;

// ── Session State ─────────────────────────────────────────
let playMode = "guest"; // "guest" | "story"
let streak = 0;
let currentScore = 0;
let p2Score = 0;
let roundHistory = [];
let playerHistory = [];
let gameMode = "free";
let opponent = "cpu";
let timerInterval = null;
let timeLeft = 30;
let gameActive = true;
let friendPhase = 1;
let p1Choice = null;
let p1Name = "Player 1";
let p2Name = "Player 2";
let isPaused = false;

// ── Feature State ─────────────────────────────────────────
let totalXP = 0;
let matchHistory = [];
let storyMatchHistory = [];
let weaponStats = { rock: { w: 0, l: 0, t: 0 }, paper: { w: 0, l: 0, t: 0 }, scissors: { w: 0, l: 0, t: 0 } };
let soundMuted = safeParseJSON(localStorage.getItem("rps_muted"), false) === true;
let volumeLevel = parseInt(localStorage.getItem("rps_volume") || "70", 10);
if (isNaN(volumeLevel)) volumeLevel = 70;
let timerSpeed = localStorage.getItem("rps_timerspeed") || "normal";
let cpuDiffOverride = localStorage.getItem("rps_cpudiff") || "auto";
let accentColor = localStorage.getItem("rps_accent") || "#0078ff";
let soldierSkin = localStorage.getItem("rps_skin") || "🧑‍⚔️";
let playerAvatar = localStorage.getItem("rps_avatar") || "👤";
let currentTheme = localStorage.getItem("rps_theme") || "default";
let reducedMotion = safeParseJSON(localStorage.getItem("rps_reducedmotion"), false) === true;
let highContrast = safeParseJSON(localStorage.getItem("rps_highcontrast"), false) === true;
let lightTheme = safeParseJSON(localStorage.getItem("rps_lighttheme"), false) === true;
let fontSize = localStorage.getItem("rps_fontsize") || "medium";
let shownMilestones = [];
let sdActive = false;
let lastRoundSnapshot = null;
let sessionStartTime = Date.now();
let sessionWins = 0;
let sessionLosses = 0;
let sessionTies = 0;
let hotHandWeapon = null;
let hotHandCount = 0;
let streakProtectionActive = false;
let streakProtectionUsed = false;
let gamepadInterval = null;
let gamepadLastButtons = {};
let lastShownPB = highScore;

// ── Per-User Storage ──────────────────────────────────────
function getUserDataKey(baseKey) {
    return `${baseKey}_${p1Name || "guest"}`;
}

function loadUserData() {
    const ach = safeParseJSON(localStorage.getItem(getUserDataKey("rps_achievements")), []);
    unlockedAchievements = Array.isArray(ach) ? ach : [];

    const mh = safeParseJSON(localStorage.getItem(getUserDataKey("rps_matchhistory")), []);
    matchHistory = Array.isArray(mh) ? mh : [];

    const smh = safeParseJSON(localStorage.getItem(getUserDataKey("rps_story_history")), []);
    storyMatchHistory = Array.isArray(smh) ? smh : [];

    const ws = safeParseJSON(localStorage.getItem(getUserDataKey("rps_weaponstats")), null);
    weaponStats = (ws && ws.rock && ws.paper && ws.scissors)
        ? ws
        : { rock: { w: 0, l: 0, t: 0 }, paper: { w: 0, l: 0, t: 0 }, scissors: { w: 0, l: 0, t: 0 } };

    const ms = safeParseJSON(localStorage.getItem(getUserDataKey("rps_milestones")), []);
    shownMilestones = Array.isArray(ms) ? ms : [];

    totalXP = parseInt(localStorage.getItem(getUserDataKey("rps_xp")) || "0", 10) || 0;
}

// ── Confirm Popup ─────────────────────────────────────────
let pendingAction = null;

function confirmAction(action) {
    pendingAction = action;
    const msgs = {
        change: { icon: "🔄", msg: "Change opponent?\nYour current game progress will be lost." },
        logout: { icon: "⏏️", msg: "Log out?\nYour scores and achievements are saved." }
    };
    const cfg = msgs[action] || { icon: "⚠️", msg: "Are you sure?" };
    document.getElementById("confirm-icon").textContent = cfg.icon;
    document.getElementById("confirm-msg").textContent = cfg.msg;
    document.getElementById("confirm-overlay").style.display = "flex";
}

function doConfirm() {
    document.getElementById("confirm-overlay").style.display = "none";
    if (pendingAction === "change") changeOpponent();
    if (pendingAction === "logout") logout();
    pendingAction = null;
}

function cancelConfirm() {
    document.getElementById("confirm-overlay").style.display = "none";
    pendingAction = null;
}

function performLogoutReset() {
    stopBgMusic();
    stopLoginAmbient();
    stopTimer();

    localStorage.removeItem("rps_username");
    localStorage.removeItem("rps_story");
    localStorage.removeItem("rps_level");
    localStorage.removeItem("rps_levelwins");
    localStorage.removeItem("rps_levellosses");
    localStorage.removeItem("rps_daily");
    localStorage.removeItem("rps_autosave");

    p1Name = "Player 1";
    p2Name = "Player 2";
    playMode = "guest";
    currentScore = 0;
    p2Score = 0;
    levelIndex = 0;
    levelWins = 0;
    levelLosses = 0;
    streak = 0;
    roundHistory = [];
    playerHistory = [];
    matchHistory = [];
    storyMatchHistory = [];
    storyProgress = {};
    weaponStats = { rock: { w: 0, l: 0, t: 0 }, paper: { w: 0, l: 0, t: 0 }, scissors: { w: 0, l: 0, t: 0 } };
    unlockedAchievements = [];
    totalXP = 0;
    shownMilestones = [];
    sessionWins = 0;
    sessionLosses = 0;
    sessionTies = 0;
    sessionStartTime = Date.now();

    document.getElementById("welcome-name").textContent = "";
    document.getElementById("name-input").value = "";
    document.getElementById("login-message").textContent = "Enter your name to play";
    document.getElementById("mode-pick-overlay").style.display = "flex";
    document.getElementById("login-overlay").style.display = "none";
    document.getElementById("mode-select-overlay").style.display = "none";
    document.getElementById("streak").textContent = "0";
    document.getElementById("current-score").textContent = "0";
    document.getElementById("result").textContent = "";
    document.getElementById("result").className = "";
    document.getElementById("vs-display").style.display = "none";
    document.getElementById("streak-msg").textContent = "";
    updateXPBar();
    updateWinRatio();
    updateStoryHUD();
}

function logout() {
    if (p1Name && p1Name !== "Player 1" && (sessionWins + sessionLosses + sessionTies) > 0) {
        saveToWeeklyLeaderboard(p1Name, currentScore);
        showSessionSummary();
    } else {
        performLogoutReset();
    }
}

// ── Story Mode ────────────────────────────────────────────
const STORY = [
    {
        chapter: 1, title: "Chapter 1: The Rookie",
        desc: "Prove yourself with quick victories.",
        missions: [
            { id: "c1m1", title: "First Blood",  desc: "Win 3 rounds",          type: "wins",   target: 3 },
            { id: "c1m2", title: "Quick Streak", desc: "Win 5 rounds in a row", type: "streak", target: 5 }
        ]
    },
    {
        chapter: 2, title: "Chapter 2: Rising Fighter",
        desc: "Push harder and sharpen your skills.",
        missions: [
            { id: "c2m1", title: "Momentum",   desc: "Win 5 without a loss",  type: "flawless", target: 5 },
            { id: "c2m2", title: "Specialist", desc: "Win 3 with Rock",       type: "weapon",   target: 3, weapon: "rock" }
        ]
    }
];

let storyProgress = safeParseJSON(localStorage.getItem("rps_story"), {});
if (typeof storyProgress !== "object" || Array.isArray(storyProgress)) storyProgress = {};
let storyChapter = 0;
let storyMission = 0;
let missionProgress = 0;
let flawlessCount = 0;

function initStory() {
    storyChapter = 0;
    storyMission = 0;
    for (let c = 0; c < STORY.length; c++) {
        for (let m = 0; m < STORY[c].missions.length; m++) {
            if (storyProgress[STORY[c].missions[m].id]) {
                storyMission = m + 1;
                if (storyMission >= STORY[c].missions.length) {
                    storyChapter = c + 1;
                    storyMission = 0;
                } else {
                    storyChapter = c;
                }
            }
        }
    }
    if (storyChapter >= STORY.length) storyChapter = STORY.length - 1;
    missionProgress = 0;
    flawlessCount = 0;
    updateStoryHUD();
}

function currentMission() {
    if (storyChapter >= STORY.length) return null;
    return STORY[storyChapter].missions[storyMission] || null;
}

function updateStoryHUD() {
    const hud = document.getElementById("story-hud");
    if (!hud) return;
    if (playMode !== "story") {
        hud.style.display = "none";
        return;
    }
    hud.style.display = "flex";
    const ch = STORY[storyChapter];
    const ms = currentMission();
    if (!ch || !ms) {
        document.getElementById("story-hud-chapter").textContent = "🏆 All chapters complete!";
        document.getElementById("story-hud-mission").textContent = "";
        document.getElementById("story-hud-fill").style.width = "100%";
        return;
    }
    document.getElementById("story-hud-chapter").textContent = ch.title;
    document.getElementById("story-hud-mission").textContent = `📌 ${ms.title}: ${ms.desc}`;
    const pct = Math.min((missionProgress / ms.target) * 100, 100);
    document.getElementById("story-hud-fill").style.width = pct + "%";
}

function openStory() {
    const overlay = document.getElementById("story-overlay");
    const ch = STORY[storyChapter];
    if (!ch || !overlay) return;
    document.getElementById("story-chapter-title").textContent = ch.title;
    document.getElementById("story-chapter-desc").textContent = ch.desc;
    const missionsEl = document.getElementById("story-missions");
    missionsEl.innerHTML = ch.missions.map((m, i) => {
        const done = !!storyProgress[m.id];
        const current = i === storyMission && !done;
        return `<div class="story-mission-row ${done ? "sm-done" : current ? "sm-active" : "sm-locked"}">
            <span class="sm-icon">${done ? "✅" : current ? "▶️" : "🔒"}</span>
            <div class="sm-info">
                <div class="sm-title">${escapeHTML(m.title)}</div>
                <div class="sm-desc">${escapeHTML(m.desc)}</div>
                ${current ? `<div class="sm-prog">${missionProgress} / ${m.target}</div>` : ""}
            </div>
        </div>`;
    }).join("");
    overlay.style.display = "flex";
}

function closeStory() {
    document.getElementById("story-overlay").style.display = "none";
}

function trackStoryProgress(outcome, choice) {
    if (playMode !== "story") return;
    const ms = currentMission();
    if (!ms) return;

    if (outcome === "win") {
        flawlessCount++;
        if (ms.type === "wins") missionProgress++;
        if (ms.type === "streak") missionProgress = Math.max(missionProgress, streak);
        if (ms.type === "flawless") missionProgress = flawlessCount;
        if (ms.type === "weapon" && choice === ms.weapon) missionProgress++;
    }
    if (outcome === "lose") {
        flawlessCount = 0;
        if (ms.type === "flawless") missionProgress = 0;
    }
    if (outcome === "bo5win" && ms.type === "bo5win") missionProgress++;

    if (missionProgress >= ms.target) completeMission(ms);
    else updateStoryHUD();
}

function completeMission(ms) {
    storyProgress[ms.id] = true;
    localStorage.setItem("rps_story", JSON.stringify(storyProgress));
    missionProgress = 0;
    flawlessCount = 0;

    const banner = document.createElement("div");
    banner.className = "levelup-banner levelup-big";
    banner.innerHTML = `<div class="lvlup-icon">📌</div><div class="lvlup-text"><div class="lvlup-sub">Mission Complete!</div><div class="lvlup-name">${escapeHTML(ms.title)}</div></div>`;
    document.body.appendChild(banner);
    playAchievementSound();
    spawnMegaConfetti();
    flashScreen("#ffd700");
    setTimeout(() => { banner.remove(); resumeBgMusic(); }, 3500);

    storyMission++;
    if (storyMission >= STORY[storyChapter].missions.length) {
        storyChapter++;
        storyMission = 0;
        if (storyChapter < STORY.length) {
            setTimeout(() => openStory(), 3800);
        }
    }
    updateStoryHUD();
}

// ── Mode Pick & Login ─────────────────────────────────────
function pickMode(mode) {
    playMode = mode === "story" ? "story" : "guest";
    document.getElementById("mode-pick-overlay").style.display = "none";
    document.getElementById("login-overlay").style.display = "flex";
    setTimeout(() => {
        const input = document.getElementById("name-input");
        if (input) input.focus();
    }, 100);
}

function showLogin() {
    document.getElementById("mode-pick-overlay").style.display = "none";
    document.getElementById("login-overlay").style.display = "flex";
    setTimeout(() => {
        const input = document.getElementById("name-input");
        if (input) input.focus();
    }, 100);
}

function handleLogin() {
    const inputEl = document.getElementById("name-input");
    const input = inputEl.value.trim();
    if (!input) {
        inputEl.style.borderColor = "#ff5252";
        inputEl.placeholder = "Please enter a name!";
        return;
    }
    inputEl.style.borderColor = "";
    localStorage.setItem("rps_username", input);
    p1Name = input;
    document.getElementById("welcome-name").textContent = `Playing as: ${input}`;
    document.getElementById("login-overlay").style.display = "none";

    loadUserData();
    updateAchievementUI();
    updateXPBar();
    updateWinRatio();

    if (playMode === "guest") {
        levelIndex = 0;
        levelWins = 0;
        levelLosses = 0;
        localStorage.setItem("rps_level", "0");
        localStorage.setItem("rps_levelwins", "0");
        localStorage.setItem("rps_levellosses", "0");
        updateLevelUI();
    } else {
        initStory();
        setTimeout(() => openStory(), 500);
    }

    document.getElementById("mode-select-overlay").style.display = "flex";
    stopLoginAmbient();
    startBgMusic();
    setTimeout(showOnboardingTip, 2000);
}

// ── Audio Unlock ──────────────────────────────────────────
document.addEventListener("click", () => {
    ensureAudioCtx();
    const pickOverlay = document.getElementById("mode-pick-overlay");
    if (pickOverlay && pickOverlay.style.display !== "none") {
        startLoginAmbient();
    }
}, { once: true });

// ── Keyboard Shortcuts & Modal Escape ─────────────────────
function closeTopModal() {
    const ids = [
        "confirm-overlay",
        "settings-overlay",
        "stats-overlay",
        "leaderboard-overlay",
        "weekly-overlay",
        "achievements-overlay",
        "profile-overlay",
        "share-overlay",
        "story-overlay",
        "session-overlay"
    ];
    for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.style.display !== "none") {
            el.style.display = "none";
            return true;
        }
    }
    return false;
}

document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
        if (closeTopModal()) return;
        if (isPaused) { togglePause(); return; }
    }
    if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;

    if (e.code === "Space" || e.key === "k" || e.key === "K") {
        e.preventDefault();
        togglePause();
        return;
    }
    if (isPaused || !gameActive) return;
    if (e.key === "r" || e.key === "R") play(null, "rock");
    if (e.key === "p" || e.key === "P") play(null, "paper");
    if (e.key === "s" || e.key === "S") play(null, "scissors");
});

// ── Timer & Pause ─────────────────────────────────────────
function getTimerTick() {
    if (timerSpeed === "fast") return 0.15;
    if (timerSpeed === "slow") return 0.07;
    return 0.1;
}

function startTimer() {
    if (opponent === "friend") return;
    const wrap = document.getElementById("timer-wrap");
    if (wrap) wrap.style.display = "flex";
    clearInterval(timerInterval);
    timeLeft = LEVELS[levelIndex].timer;
    gameActive = true;
    updateTimerUI();
    const tick = getTimerTick();
    timerInterval = setInterval(() => {
        timeLeft = parseFloat((timeLeft - tick).toFixed(1));
        updateTimerUI();
        if (timeLeft <= 0) {
            clearInterval(timerInterval);
            autoLose();
        }
    }, 100);
}

function updateTimerUI() {
    const max = LEVELS[levelIndex].timer;
    const pct = Math.max(0, Math.min(100, (timeLeft / max) * 100));
    const txt = document.getElementById("timer-text");
    if (txt) txt.textContent = Math.max(0, Math.ceil(timeLeft));
    const bar = document.getElementById("timer-bar");
    if (bar) {
        bar.style.width = pct + "%";
        bar.style.background = pct <= 30 ? "#ff5252" : pct <= 55 ? "#ffd740" : "#00e676";
    }
}

function stopTimer() {
    clearInterval(timerInterval);
    timerInterval = null;
    const bar = document.getElementById("timer-bar");
    if (bar) bar.classList.remove("paused");
    const wrap = document.getElementById("timer-wrap");
    if (wrap) wrap.style.display = "none";
}

function autoLose() {
    if (!gameActive) return;
    gameActive = false;
    const resultEl = document.getElementById("result");
    resultEl.textContent = "⏰ Time's up! You lose!";
    resultEl.className = "lose";
    streak = 0;
    document.getElementById("streak").textContent = "0";
    document.getElementById("streak-msg").textContent = "";
    playLoseSfx();
    addHistory("⏰", "?", "lose");
    if (opponent === "cpu") checkLevelDown();
    if (sdActive) {
        sdActive = false;
        setTimeout(resetGame, 2000);
        return;
    }
    if (gameMode === "free") setTimeout(() => startTimer(), 1500);
}

function togglePause() {
    isPaused = !isPaused;
    const fab = document.getElementById("pause-fab");
    const pauseOverlay = document.getElementById("pause-overlay");
    const bar = document.getElementById("timer-bar");
    const resultEl = document.getElementById("result");
    const csEl = document.getElementById("current-score");
    const stEl = document.getElementById("streak");

    if (fab) fab.setAttribute("aria-pressed", String(isPaused));

    if (isPaused) {
        clearInterval(timerInterval);
        if (fab) fab.textContent = "▶";
        if (pauseOverlay) pauseOverlay.style.display = "flex";
        if (bar) { bar.classList.add("paused"); bar.style.transition = "none"; }
        if (resultEl) resultEl.classList.add("paused-pulse");
        if (csEl) csEl.classList.add("paused-pulse");
        if (stEl) stEl.classList.add("paused-pulse");
        stopBgMusic();
        playPauseSound();
        startLoginAmbient();
    } else {
        if (fab) fab.textContent = "⏸";
        if (pauseOverlay) pauseOverlay.style.display = "none";
        if (bar) { bar.classList.remove("paused"); bar.style.transition = ""; }
        if (resultEl) resultEl.classList.remove("paused-pulse");
        if (csEl) csEl.classList.remove("paused-pulse");
        if (stEl) stEl.classList.remove("paused-pulse");
        stopLoginAmbient();
        if (gameActive && gameMode === "free" && opponent === "cpu") {
            const tick = getTimerTick();
            clearInterval(timerInterval);
            timerInterval = setInterval(() => {
                timeLeft = parseFloat((timeLeft - tick).toFixed(1));
                updateTimerUI();
                if (timeLeft <= 0) {
                    clearInterval(timerInterval);
                    autoLose();
                }
            }, 100);
        }
        resumeBgMusic();
        playResumeSound();
    }
}

// ── Opponent Selection ────────────────────────────────────
function showP2Input() {
    document.getElementById("p2-input-wrap").style.display = "block";
    const p2Input = document.getElementById("p2-name-input");
    p2Input.focus();
    p2Input.onkeydown = e => { if (e.key === "Enter") confirmFriend(); };
}

function confirmFriend() {
    const p2Input = document.getElementById("p2-name-input");
    const input = p2Input.value.trim();
    if (!input) {
        p2Input.style.borderColor = "#ff5252";
        p2Input.placeholder = "Please enter a name!";
        return;
    }
    p2Input.style.borderColor = "";
    p2Name = input;
    p2Input.value = "";
    document.getElementById("p2-input-wrap").style.display = "none";
    selectOpponent("friend");
}

function selectOpponent(type) {
    if (type === "online") {
        showOnlineComingSoon();
        return;
    }
    opponent = type;
    document.getElementById("mode-select-overlay").style.display = "none";
    applyOpponentUI();
    resetGame();
}

function changeOpponent() {
    stopTimer();
    document.getElementById("p2-input-wrap").style.display = "none";
    document.getElementById("mode-select-overlay").style.display = "flex";
}

function applyOpponentUI() {
    const isFriend = opponent === "friend";
    document.getElementById("opponent-label").textContent = isFriend ? `👥 ${p1Name} vs ${p2Name}` : "🤖 vs CPU";
    document.getElementById("level-bar").style.display = isFriend ? "none" : "flex";
    document.getElementById("bo5-p1-label").textContent = p1Name;
    document.getElementById("bo5-p2-label").textContent = isFriend ? p2Name : "CPU";
    document.getElementById("vs-p1-label").textContent = p1Name;
    document.getElementById("vs-p2-label").textContent = isFriend ? p2Name : "CPU";
    const bfP1 = document.getElementById("bf-p1-name");
    const bfP2 = document.getElementById("bf-p2-name");
    if (bfP1) bfP1.textContent = p1Name;
    if (bfP2) bfP2.textContent = isFriend ? p2Name : "CPU";
}

function showOnlineComingSoon() {
    const banner = document.createElement("div");
    banner.className = "levelup-banner online-soon";
    banner.innerHTML = `🌐 Online Multiplayer — <strong>Coming Soon!</strong> Stay tuned 👀`;
    document.body.appendChild(banner);
    setTimeout(() => banner.remove(), 3500);
}

// ── Level UI ──────────────────────────────────────────────
function updateLevelUI() {
    const lvl = LEVELS[levelIndex];
    const badge = document.getElementById("level-badge");
    if (!badge) return;
    badge.textContent = `${lvl.icon} Level ${lvl.level} — ${lvl.name}`;
    badge.className = `level-badge level-${Math.min(lvl.level, 4)}`;
    const pct = Math.min(100, (levelWins / lvl.winsNeeded) * 100);
    document.getElementById("level-progress-fill").style.width = pct + "%";
    document.getElementById("level-progress-label").textContent =
        `${levelWins}/${lvl.winsNeeded} wins · ${levelLosses}/${lvl.lossLimit} losses`;
}

function resetLevel() {
    levelIndex = 0;
    levelWins = 0;
    levelLosses = 0;
    localStorage.setItem("rps_level", "0");
    localStorage.setItem("rps_levelwins", "0");
    localStorage.setItem("rps_levellosses", "0");
    updateLevelUI();
    resetGame();
    const banner = document.createElement("div");
    banner.className = "levelup-banner levelup-big";
    banner.innerHTML = `<div class="lvlup-icon">⭐</div><div class="lvlup-text"><div class="lvlup-sub">Level Reset</div><div class="lvlup-name">Back to Beginner</div></div>`;
    document.body.appendChild(banner);
    setTimeout(() => banner.remove(), 2500);
}

function checkLevelUp() {
    const lvl = LEVELS[levelIndex];
    if (levelWins >= lvl.winsNeeded) {
        levelIndex++;
        levelWins = 0;
        levelLosses = 0;
        localStorage.setItem("rps_level", String(levelIndex));
        localStorage.setItem("rps_levelwins", "0");
        localStorage.setItem("rps_levellosses", "0");
        showLevelUpBanner();
    } else {
        localStorage.setItem("rps_levelwins", String(levelWins));
    }
    updateLevelUI();
}

function checkLevelDown() {
    const lvl = LEVELS[levelIndex];
    levelLosses++;
    localStorage.setItem("rps_levellosses", String(levelLosses));

    if (levelLosses >= lvl.lossLimit) {
        levelLosses = 0;
        levelWins = 0;
        localStorage.setItem("rps_levellosses", "0");
        localStorage.setItem("rps_levelwins", "0");
        levelIndex = Math.max(0, levelIndex - 1);
        localStorage.setItem("rps_level", String(levelIndex));
        updateLevelUI();
        showDemotionBanner(
            levelIndex === 0
                ? "💀 Eliminated! Back to Level 1"
                : `⬇️ Demoted to Level ${LEVELS[levelIndex].level}`
        );
    } else {
        updateLevelUI();
    }
}

function showDemotionBanner(msg) {
    const banner = document.createElement("div");
    banner.className = "levelup-banner levelup-big";
    banner.style.background = "linear-gradient(135deg, #ff5252, #ff1744)";
    banner.innerHTML = `<div class="lvlup-icon">📉</div><div class="lvlup-text"><div class="lvlup-sub">Demotion</div><div class="lvlup-name">${escapeHTML(msg)}</div></div>`;
    document.body.appendChild(banner);
    setTimeout(() => banner.remove(), 3000);
}

// ── CPU Logic (Fair — uses only past moves) ───────────────
function getCpuChoice() {
    let mode = cpuDiffOverride !== "auto" ? cpuDiffOverride : LEVELS[levelIndex].cpuMode;
    if (mode === "easy") mode = "random";
    if (mode === "medium") mode = "slight";
    if (mode === "hard") mode = "smart";

    if (mode === "random") return choices[Math.floor(Math.random() * 3)];
    if (mode === "slight") {
        if (playerHistory.length > 0 && Math.random() < 0.4) {
            return counters[playerHistory[playerHistory.length - 1]];
        }
        return choices[Math.floor(Math.random() * 3)];
    }
    if (mode === "smart") {
        if (playerHistory.length >= 3) {
            const freq = {};
            playerHistory.forEach(m => { freq[m] = (freq[m] || 0) + 1; });
            const mostUsed = Object.keys(freq).reduce((a, b) => (freq[a] > freq[b] ? a : b));
            if (Math.random() < 0.65) return counters[mostUsed];
        }
        return choices[Math.floor(Math.random() * 3)];
    }
    if (mode === "predict") {
        if (playerHistory.length >= 2) {
            const last = playerHistory[playerHistory.length - 1];
            if (Math.random() < 0.80) return counters[last];
        }
        return choices[Math.floor(Math.random() * 3)];
    }
    return choices[Math.floor(Math.random() * 3)];
}

// ── Game Mode ─────────────────────────────────────────────
function setGameMode(mode) {
    sdActive = mode === "sudden-death";
    gameMode = mode;
    document.getElementById("mode-free")?.classList.toggle("active", mode === "free");
    document.getElementById("mode-bo5")?.classList.toggle("active", mode === "bo5");
    document.getElementById("mode-sd")?.classList.toggle("active", mode === "sudden-death");
    resetGame();
    if (mode === "bo5") {
        showCountdown(() => { gameActive = true; });
    }
}

function startSuddenDeath() {
    setGameMode("sudden-death");
}

function checkSuddenDeath() {
    return sdActive && streak >= 5;
}

// ── Play ──────────────────────────────────────────────────
function play(event, playerChoice) {
    let actualEvent = event;
    let actualChoice = playerChoice;
    if (actualChoice === undefined && typeof actualEvent === "string") {
        actualChoice = actualEvent;
        actualEvent = null;
    }
    if (!choices.includes(actualChoice)) return;
    if (!gameActive || isPaused) return;

    const btnMap = { rock: 0, paper: 1, scissors: 2 };
    const btns = document.querySelectorAll(".hand-btn");
    const targetBtn = (actualEvent && actualEvent.target)
        ? actualEvent.target.closest(".hand-btn")
        : btns[btnMap[actualChoice]];
    if (targetBtn) {
        targetBtn.classList.add("clicked");
        setTimeout(() => targetBtn.classList.remove("clicked"), 350);
        spawnButtonParticles(targetBtn, actualChoice);
    }

    if (opponent === "friend") {
        handleFriendPick(actualChoice);
        return;
    }

    gameActive = false;
    stopTimer();
    playClickSfx();

    // Fair CPU selection: compute CPU move BEFORE recording current player move
    const cpuChoice = getCpuChoice();
    playerHistory.push(actualChoice);
    if (playerHistory.length > 10) playerHistory.shift();

    const cpuEl = document.getElementById("cpu-pick");
    document.getElementById("player-pick").textContent = emojiMap[actualChoice];
    document.getElementById("vs-p1-label").textContent = p1Name;
    document.getElementById("vs-p2-label").textContent = "CPU";
    cpuEl.textContent = "❓";
    cpuEl.classList.add("thinking");
    document.getElementById("vs-display").style.display = "flex";
    showTrashTalk();

    if (peekActive) {
        peekActive = false;
        cpuEl.textContent = emojiMap[cpuChoice];
        setTimeout(() => { cpuEl.textContent = "❓"; }, 600);
    }
    setTimeout(() => {
        cpuEl.classList.remove("thinking");
        cpuEl.textContent = emojiMap[cpuChoice];
        resolveRound(actualChoice, cpuChoice, p1Name, "CPU");
    }, 750);
}

// ── Friend Mode ───────────────────────────────────────────
function handleFriendPick(choice) {
    playClickSfx();
    if (friendPhase === 1) {
        p1Choice = choice;
        friendPhase = 2;
        document.getElementById("hand-buttons").style.visibility = "hidden";
        document.getElementById("friend-screen").style.display = "block";
        document.getElementById("friend-turn-label").textContent = `${p1Name} picked! Pass to ${p2Name}`;
        document.getElementById("subtitle").textContent = `${p2Name}, it's your turn!`;
        setTimeout(() => {
            document.getElementById("friend-screen").style.display = "none";
            document.getElementById("hand-buttons").style.visibility = "visible";
            document.getElementById("friend-turn-label").textContent = `${p2Name}'s turn`;
        }, 1600);
    } else {
        gameActive = false;
        friendPhase = 1;
        document.getElementById("player-pick").textContent = emojiMap[p1Choice];
        document.getElementById("cpu-pick").textContent = emojiMap[choice];
        document.getElementById("vs-p1-label").textContent = p1Name;
        document.getElementById("vs-p2-label").textContent = p2Name;
        document.getElementById("vs-display").style.display = "flex";
        document.getElementById("subtitle").textContent = "Choose your weapon!";
        resolveRound(p1Choice, choice, p1Name, p2Name);
    }
}

// ── CPU Trash Talk ────────────────────────────────────────
const trashTalk = [
    "You can't beat me! 😤", "Is that all you've got? 🙄",
    "I've already calculated your move! 🤖", "Prepare to lose! 💀",
    "My circuits say you're going down! ⚡", "Too slow, human! 🏃",
    "I've beaten better players in my sleep! 😴", "Resistance is futile! 🤖",
    "Your pattern is so predictable! 🔮", "This is too easy! 😏",
    "I'm warming up... 🔥", "You sure you want to do this? 😈"
];

function showTrashTalk() {
    if (opponent !== "cpu") return;
    const side = document.getElementById("bf-cpu-side");
    if (!side) return;
    const msg = trashTalk[Math.floor(Math.random() * trashTalk.length)];
    const el = document.createElement("div");
    el.className = "trash-talk-bubble";
    el.textContent = msg;
    side.appendChild(el);
    setTimeout(() => el.remove(), 2200);
}

// ── Weapon Stats & Profile ────────────────────────────────
function trackWeaponStat(weapon, outcome) {
    if (!weaponStats[weapon]) return;
    if (outcome === "win") weaponStats[weapon].w++;
    if (outcome === "lose") weaponStats[weapon].l++;
    if (outcome === "tie") weaponStats[weapon].t++;
    localStorage.setItem(getUserDataKey("rps_weaponstats"), JSON.stringify(weaponStats));
}

function openProfile() {
    const total = Object.values(weaponStats).reduce((s, v) => s + v.w + v.l + v.t, 0);
    const wins = Object.values(weaponStats).reduce((s, v) => s + v.w, 0);
    const wr = total > 0 ? Math.round((wins / total) * 100) : 0;
    const fav = Object.entries(weaponStats).sort((a, b) => (b[1].w + b[1].l + b[1].t) - (a[1].w + a[1].l + a[1].t))[0];
    const favEmoji = { rock: "✊", paper: "🖐️", scissors: "✌️" };

    document.getElementById("profile-name").textContent = `${playerAvatar} ${p1Name}`;
    document.getElementById("profile-level").textContent = `${LEVELS[levelIndex].icon} Level ${LEVELS[levelIndex].level} — ${LEVELS[levelIndex].name}`;
    document.getElementById("profile-winrate").textContent = `${wr}% Win Rate (${wins}/${total})`;
    document.getElementById("profile-fav").textContent = fav ? `Favourite: ${favEmoji[fav[0]]} ${fav[0]}` : "";
    document.getElementById("profile-highscore").textContent = `🏆 Best Score: ${highScore}`;

    const statsEl = document.getElementById("profile-stats");
    statsEl.innerHTML = ["rock", "paper", "scissors"].map(w => {
        const s = weaponStats[w];
        const t = s.w + s.l + s.t;
        const pct = t > 0 ? Math.round((s.w / t) * 100) : 0;
        return `<div class="pstat-row">
            <span class="pstat-icon">${favEmoji[w]}</span>
            <span class="pstat-name">${w}</span>
            <div class="pstat-bar-bg"><div class="pstat-bar" style="width:${pct}%"></div></div>
            <span class="pstat-pct">${pct}% (${s.w}W/${s.l}L/${s.t}T)</span>
        </div>`;
    }).join("");
    document.getElementById("profile-overlay").style.display = "flex";
}

function closeProfile() {
    document.getElementById("profile-overlay").style.display = "none";
}

// ── Power-ups ─────────────────────────────────────────────
let activePowerUp = null;
let powerUpWinsCount = 0;
const POWERUPS = [
    { id: "peek",   icon: "👁️", name: "Peek",        desc: "See CPU's pick early!" },
    { id: "shield", icon: "🛡️", name: "Shield",      desc: "Next loss doesn't count!" },
    { id: "double", icon: "⚡",  name: "Double Win",  desc: "Next win counts as 2!" },
    { id: "freeze", icon: "❄️", name: "Time Freeze", desc: "+5 seconds on the timer!" }
];
let shieldActive = false;
let doubleActive = false;
let peekActive = false;

function checkPowerUp() {
    powerUpWinsCount++;
    if (powerUpWinsCount % 5 === 0) offerPowerUp();
}

function offerPowerUp() {
    const pu = POWERUPS[Math.floor(Math.random() * POWERUPS.length)];
    activePowerUp = pu;
    const el = document.getElementById("powerup-offer");
    document.getElementById("pu-icon").textContent = pu.icon;
    document.getElementById("pu-name").textContent = pu.name;
    document.getElementById("pu-desc").textContent = pu.desc;
    el.style.display = "flex";
    setTimeout(() => { el.style.display = "none"; activePowerUp = null; }, 6000);
}

function claimPowerUp() {
    if (!activePowerUp) return;
    document.getElementById("powerup-offer").style.display = "none";
    if (activePowerUp.id === "shield") { shieldActive = true; showPowerUpActive("🛡️ Shield Active!"); }
    if (activePowerUp.id === "double") { doubleActive = true; showPowerUpActive("⚡ Double Win Active!"); }
    if (activePowerUp.id === "peek")   { peekActive = true; showPowerUpActive("👁️ Peek Active!"); }
    if (activePowerUp.id === "freeze") {
        timeLeft = Math.min(timeLeft + 5, LEVELS[levelIndex].timer + 5);
        updateTimerUI();
        showPowerUpActive("❄️ +5 Seconds!");
    }
    activePowerUp = null;
}

function showPowerUpActive(msg) {
    const banner = document.createElement("div");
    banner.className = "levelup-banner levelup-big";
    banner.style.background = "linear-gradient(135deg, #ff9800, #f44336)";
    banner.innerHTML = `<div class="lvlup-icon">⚡</div><div class="lvlup-text"><div class="lvlup-sub">Power-Up!</div><div class="lvlup-name">${escapeHTML(msg)}</div></div>`;
    document.body.appendChild(banner);
    setTimeout(() => banner.remove(), 2500);
}

// ── Victory Screen ────────────────────────────────────────
function showVictoryScreen(p1ScoreVal, p2ScoreVal, p2Label) {
    document.getElementById("victory-p1-name").textContent = p1Name;
    document.getElementById("victory-p1-score").textContent = p1ScoreVal;
    document.getElementById("victory-p2-name").textContent = p2Label;
    document.getElementById("victory-p2-score").textContent = p2ScoreVal;
    document.getElementById("victory-wins").textContent = `Total wins this session: ${currentScore}`;
    document.getElementById("victory-streak").textContent = `Best streak: ${streak}`;
    document.getElementById("victory-overlay").style.display = "flex";
    spawnMegaConfetti();
    playAchievementSound();
}

function closeVictory() {
    document.getElementById("victory-overlay").style.display = "none";
    resetGame();
}

// ── Battlefield ───────────────────────────────────────────
let bfPlayerHP = 5;
let bfCpuHP = 5;

function initBattlefield() {
    bfPlayerHP = 5;
    bfCpuHP = 5;
    renderBfArmy("bf-player-army", bfPlayerHP, false);
    renderBfArmy("bf-cpu-army", bfCpuHP, true);
    updateBfHP();
    const res = document.getElementById("bf-round-result");
    if (res) res.textContent = "";
    document.getElementById("bf-explosion")?.classList.remove("show");
}

function renderBfArmy(id, hp, isEnemy) {
    const el = document.getElementById(id);
    if (!el) return;
    const icon = isEnemy ? (opponent === "friend" ? "👤" : "🤖") : soldierSkin;

    if (el.children.length !== 5) {
        el.innerHTML = Array.from({ length: 5 }, (_, i) =>
            `<span class="soldier ${isEnemy ? "enemy" : ""}" style="--d:${i * 0.1}s"></span>`
        ).join("");
    }

    const soldiers = el.children;
    for (let i = 0; i < soldiers.length; i++) {
        if (soldiers[i].textContent !== icon) soldiers[i].textContent = icon;
        soldiers[i].classList.toggle("dead", i >= hp);
    }
}

function updateBfHP() {
    const pp = (bfPlayerHP / 5) * 100;
    const cp = (bfCpuHP / 5) * 100;
    document.getElementById("bf-player-hp").style.width = pp + "%";
    document.getElementById("bf-cpu-hp").style.width = cp + "%";
    document.getElementById("bf-player-hp-label").textContent = `HP:${bfPlayerHP}`;
    document.getElementById("bf-cpu-hp-label").textContent = `HP:${bfCpuHP}`;
}

function bfWin() {
    if (bfCpuHP > 0) bfCpuHP--;
    triggerBfExplosion("💥", `⚔️ ${p1Name} struck!`);
    animateSoldierAttack("bf-player-army");
    renderBfArmy("bf-cpu-army", bfCpuHP, true);
    updateBfHP();
    if (bfCpuHP === 0) {
        setTimeout(() => {
            document.getElementById("bf-round-result").textContent = "🏆 Army victorious!";
            initBattlefield();
        }, 1400);
    }
}

function bfLose() {
    if (bfPlayerHP > 0) bfPlayerHP--;
    const foe = opponent === "friend" ? p2Name : "CPU";
    triggerBfExplosion("💣", `🤖 ${foe} struck!`);
    animateSoldierAttack("bf-cpu-army");
    renderBfArmy("bf-player-army", bfPlayerHP, false);
    updateBfHP();
    if (bfPlayerHP === 0) {
        setTimeout(() => {
            document.getElementById("bf-round-result").textContent = "💀 Army defeated!";
            initBattlefield();
        }, 1400);
    }
}

function bfTie() {
    triggerBfExplosion("⚡", "🤝 Clash!");
}

function triggerBfExplosion(emoji, msg) {
    const el = document.getElementById("bf-explosion");
    if (!el) return;
    el.textContent = emoji;
    el.classList.remove("show");
    void el.offsetWidth;
    el.classList.add("show");
    document.getElementById("bf-round-result").textContent = msg;
    setTimeout(() => el.classList.remove("show"), 600);
}

function animateSoldierAttack(armyId) {
    const army = document.getElementById(armyId);
    if (!army) return;
    const soldiers = army.querySelectorAll(".soldier:not(.dead)");
    soldiers.forEach(s => {
        s.classList.add("attack");
        setTimeout(() => s.classList.remove("attack"), 450);
    });
}

// ── Resolve Round (Consolidated — single source of truth) ─
function resolveRound(c1, c2, name1, name2) {
    saveRoundSnapshot(c1, c2);

    const resultEl = document.getElementById("result");
    resultEl.className = "";
    let outcome = "tie";

    if (c1 === c2) {
        outcome = "tie";
        resultEl.textContent = `It's a tie! Both chose ${c1}`;
        resultEl.classList.add("tie");
        playTieSfx();
        addHistory(emojiMap[c1], emojiMap[c2], "tie");
        trackWeaponStat(c1, "tie");
        bfTie();
    } else if (
        (c1 === "rock" && c2 === "scissors") ||
        (c1 === "paper" && c2 === "rock") ||
        (c1 === "scissors" && c2 === "paper")
    ) {
        outcome = "win";
        streak++;
        currentScore++;
        if (doubleActive) {
            currentScore++;
            doubleActive = false;
        }
        if (opponent === "cpu") {
            levelWins++;
            checkPowerUp();
        }
        trackWeaponStat(c1, "win");
        document.getElementById("current-score").textContent = currentScore;
        document.getElementById("streak").textContent = streak;

        if (gameMode === "bo5") {
            updateBo5("player");
        } else if (opponent === "friend") {
            document.getElementById("bo5-player").textContent = currentScore;
        }

        if (currentScore > highScore) {
            highScore = currentScore;
            highScoreUser = p1Name;
            localStorage.setItem("rps_highscore", String(highScore));
            localStorage.setItem("rps_highscore_user", highScoreUser);
            document.getElementById("highscore").textContent = highScore;
            document.getElementById("highscore-user").textContent = `by ${highScoreUser}`;
        }

        resultEl.textContent = `🎉 ${name1} wins! ${c1} beats ${c2}`;
        resultEl.classList.add("win");
        showStreakMessage(streak);
        playWinSound();
        addHistory(emojiMap[c1], emojiMap[c2], "win");
        bfWin();
        trackStoryProgress("win", c1);
        if (opponent === "cpu") checkLevelUp();
        checkAchievements(currentScore);
    } else {
        outcome = "lose";
        if (checkStreakProtection("lose")) {
            document.getElementById("streak").textContent = streak;
            resultEl.textContent = "🛡️ Streak Protected!";
            resultEl.className = "tie";
            addHistory(emojiMap[c1], emojiMap[c2], "tie");
            bfTie();
        } else {
            streak = 0;
            document.getElementById("streak").textContent = "0";
            document.getElementById("streak-msg").textContent = "";
            resultEl.textContent = `😢 ${name2} wins! ${c2} beats ${c1}`;
            resultEl.classList.add("lose");
            playLoseSfx();
            addHistory(emojiMap[c1], emojiMap[c2], "lose");
            trackWeaponStat(c1, "lose");
            bfLose();
            trackStoryProgress("lose", c1);

            if (opponent === "friend" && gameMode !== "bo5") {
                p2Score++;
                document.getElementById("bo5-cpu").textContent = p2Score;
            }

            if (shieldActive) {
                shieldActive = false;
                showPowerUpActive("🛡️ Shield blocked the loss!");
            } else if (opponent === "cpu") {
                checkLevelDown();
            }

            if (gameMode === "bo5") updateBo5("cpu");
        }
    }

    // Audio & Visual feedback
    playWeaponSound(c1);
    flashButton(c1, outcome);
    if (outcome === "lose") triggerScreenShake();
    triggerRoundWipe();
    updateComboDisplay(streak);
    updateBgIntensity();
    if (outcome === "win" && streak >= 5) triggerVictoryLap();

    // Progression & Stats
    if (outcome === "win") offerStreakProtection();
    checkHotHand(c1, outcome);
    if (outcome === "win") awardXP(10 + streak, "Win");
    if (outcome === "tie") awardXP(2, "Tie");
    if (outcome === "lose") awardXP(1, "Played");

    updateWinRatio();
    checkPersonalBest();
    trackSessionOutcome(outcome);
    checkMilestones();

    if (sdActive && outcome === "lose") {
        gameActive = false;
        resultEl.textContent = "💀 Sudden Death! Game Over!";
        resultEl.className = "lose";
        sdActive = false;
        setTimeout(resetGame, 2500);
        return;
    }

    if (gameMode === "free" && outcome !== "tie") {
        saveMatchToHistory(outcome, currentScore, opponent === "friend" ? "vs Friend" : "Free Play");
    }
    if (outcome === "win") saveToWeeklyLeaderboard(p1Name, currentScore);

    if (opponent === "cpu" && gameMode !== "bo5") {
        setTimeout(() => { if (!isPaused) startTimer(); }, 1100);
    } else if (opponent === "friend" && gameMode !== "bo5") {
        setTimeout(() => { gameActive = true; }, 1100);
    } else if (gameMode === "bo5") {
        const pScore = parseInt(document.getElementById("bo5-player").textContent, 10) || 0;
        const cScore = parseInt(document.getElementById("bo5-cpu").textContent, 10) || 0;
        if (pScore < 3 && cScore < 3) {
            setTimeout(() => { gameActive = true; }, 1100);
        }
    }
}

function showStreakMessage(s) {
    const el = document.getElementById("streak-msg");
    if (!el) return;
    if (s >= 7) el.textContent = "🌟 LEGENDARY!";
    else if (s >= 5) el.textContent = "👑 Unstoppable!";
    else if (s >= 3) el.textContent = "🔥 On Fire!";
    else el.textContent = "";
}

// ── History ───────────────────────────────────────────────
function addHistory(e1, e2, outcome) {
    roundHistory.unshift({ e1, e2, outcome });
    if (roundHistory.length > 5) roundHistory.pop();
    renderHistory();
}

function renderHistory() {
    const list = document.getElementById("history-list");
    if (!list) return;
    if (!roundHistory.length) {
        list.innerHTML = '<span class="history-empty">No rounds yet</span>';
        return;
    }
    list.innerHTML = roundHistory.map(r =>
        `<div class="history-item ${r.outcome}"><span>${r.e1}</span><span class="h-vs">vs</span><span>${r.e2}</span><span class="h-badge">${r.outcome === "win" ? "W" : r.outcome === "lose" ? "L" : "T"}</span></div>`
    ).join("");
}

// ── Reset ─────────────────────────────────────────────────
function resetGame() {
    if (currentScore > 0) saveToLeaderboard(p1Name, currentScore);
    streak = 0;
    currentScore = 0;
    p2Score = 0;
    roundHistory = [];
    friendPhase = 1;
    p1Choice = null;
    gameActive = true;
    lastRoundSnapshot = null;
    hotHandWeapon = null;
    hotHandCount = 0;
    streakProtectionActive = false;
    streakProtectionUsed = false;

    document.getElementById("streak").textContent = "0";
    document.getElementById("current-score").textContent = "0";
    document.getElementById("result").textContent = "";
    document.getElementById("result").className = "";
    document.getElementById("streak-msg").textContent = "";
    document.getElementById("vs-display").style.display = "none";
    document.getElementById("friend-screen").style.display = "none";
    document.getElementById("hand-buttons").style.pointerEvents = "auto";
    document.getElementById("hand-buttons").style.visibility = "visible";
    document.getElementById("subtitle").textContent = "Choose your weapon!";
    document.getElementById("bo5-player").textContent = "0";
    document.getElementById("bo5-cpu").textContent = "0";
    document.getElementById("bo5-rounds").textContent =
        gameMode === "bo5" ? "Round 1 of 5" : gameMode === "sudden-death" ? "💀 Sudden Death" : "Free Play";

    const undoBtn = document.getElementById("undo-btn");
    if (undoBtn) undoBtn.style.display = "none";
    const comboEl = document.getElementById("combo-display");
    if (comboEl) comboEl.style.display = "none";

    applyOpponentUI();
    renderHistory();
    initBattlefield();
    updateBgIntensity();

    if (opponent === "cpu" && gameMode !== "bo5") startTimer();
    else stopTimer();
}

// ── Sound Toggle ──────────────────────────────────────────
function toggleSound() {
    soundMuted = !soundMuted;
    localStorage.setItem("rps_muted", String(soundMuted));
    const fab = document.getElementById("sound-fab");
    if (fab) {
        fab.textContent = soundMuted ? "🔇" : "🔊";
        fab.classList.toggle("muted", soundMuted);
        fab.setAttribute("aria-pressed", String(soundMuted));
    }
    if (soundMuted) {
        stopBgMusic();
        stopLoginAmbient();
    } else {
        resumeBgMusic();
    }
}

// ── Visual Feedback Helpers ───────────────────────────────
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
    if (reducedMotion) return;
    const gc = document.querySelector(".game-container");
    if (!gc) return;
    gc.classList.remove("screen-shake");
    void gc.offsetWidth;
    gc.classList.add("screen-shake");
    setTimeout(() => gc.classList.remove("screen-shake"), 500);
}

function updateComboDisplay(s) {
    const el = document.getElementById("combo-display");
    if (!el) return;
    if (s >= 3) {
        el.style.display = "block";
        el.textContent = `x${s} COMBO`;
        el.style.animation = "none";
        void el.offsetWidth;
        el.style.animation = "";
    } else {
        el.style.display = "none";
    }
}

function updateWinRatio() {
    const wrap = document.getElementById("winratio-wrap");
    if (!wrap) return;
    const total = Object.values(weaponStats).reduce((s, v) => s + v.w + v.l + v.t, 0);
    if (total === 0) {
        wrap.style.display = "none";
        return;
    }
    const wins = Object.values(weaponStats).reduce((s, v) => s + v.w, 0);
    const ties = Object.values(weaponStats).reduce((s, v) => s + v.t, 0);
    const loses = total - wins - ties;
    const wp = ((wins / total) * 100).toFixed(0);
    const tp = ((ties / total) * 100).toFixed(0);
    const lp = ((loses / total) * 100).toFixed(0);
    wrap.style.display = "block";
    document.getElementById("winratio-label").textContent = `W:${wins} L:${loses} T:${ties}`;
    document.getElementById("winratio-win").style.width = wp + "%";
    document.getElementById("winratio-tie").style.width = tp + "%";
    document.getElementById("winratio-lose").style.width = lp + "%";
}

function checkPersonalBest() {
    if (currentScore > lastShownPB && currentScore > 0) {
        lastShownPB = currentScore;
        const toast = document.getElementById("pb-toast");
        if (!toast) return;
        toast.style.display = "block";
        toast.style.animation = "none";
        void toast.offsetWidth;
        toast.style.animation = "";
        setTimeout(() => { toast.style.display = "none"; }, 3000);
    }
}

function showCountdown(cb) {
    const overlay = document.getElementById("countdown-overlay");
    if (!overlay) { if (cb) cb(); return; }
    gameActive = false;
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

// ── XP & Rank ─────────────────────────────────────────────
const RANKS = [
    { title: "Rookie", xp: 0 }, { title: "Brawler", xp: 50 }, { title: "Fighter", xp: 150 },
    { title: "Warrior", xp: 300 }, { title: "Veteran", xp: 500 }, { title: "Elite", xp: 750 },
    { title: "Champion", xp: 1100 }, { title: "Master", xp: 1600 }, { title: "Grandmaster", xp: 2200 },
    { title: "Legend", xp: 3000 }, { title: "Mythic", xp: 4000 }, { title: "Divine", xp: 5500 },
    { title: "Immortal", xp: 7500 }, { title: "Godlike", xp: 10000 }
];

function getRank(xp) {
    let r = RANKS[0];
    for (const rk of RANKS) {
        if (xp >= rk.xp) r = rk;
        else break;
    }
    return r;
}

function getNextRank(xp) {
    for (const r of RANKS) {
        if (xp < r.xp) return r;
    }
    return null;
}

function awardXP(amount, reason) {
    const oldRank = getRank(totalXP);
    totalXP += amount;
    localStorage.setItem(getUserDataKey("rps_xp"), String(totalXP));
    const newRank = getRank(totalXP);
    updateXPBar();
    showXPToast(`+${amount} XP  ${reason}`);
    if (newRank.title !== oldRank.title) showRankUpBanner(newRank.title);
}

function updateXPBar() {
    const rank = getRank(totalXP);
    const next = getNextRank(totalXP);
    const el = document.getElementById("xp-rank-title");
    if (el) el.textContent = rank.title;
    const xv = document.getElementById("xp-val");
    if (xv) xv.textContent = totalXP;
    const pct = next ? Math.round(((totalXP - rank.xp) / (next.xp - rank.xp)) * 100) : 100;
    const fill = document.getElementById("xp-bar-fill");
    if (fill) fill.style.width = pct + "%";
}

function showXPToast(msg) {
    const el = document.getElementById("xp-toast");
    if (!el) return;
    el.textContent = msg;
    el.style.display = "block";
    el.style.animation = "none";
    void el.offsetWidth;
    el.style.animation = "";
    setTimeout(() => { el.style.display = "none"; }, 2200);
}

function showRankUpBanner(title) {
    const banner = document.createElement("div");
    banner.className = "levelup-banner levelup-big";
    banner.style.background = "linear-gradient(135deg, var(--accent), #533483)";
    banner.innerHTML = `<div class="lvlup-icon">🎖️</div><div class="lvlup-text"><div class="lvlup-sub">Rank Promoted!</div><div class="lvlup-name">${escapeHTML(title)}</div></div>`;
    document.body.appendChild(banner);
    playAchievementSound();
    flashScreen("var(--accent)");
    setTimeout(() => banner.remove(), 3500);
}

// ── Settings ──────────────────────────────────────────────
const ACCENT_COLORS = ["#0078ff", "#00e676", "#ff5252", "#ffd700", "#ea80fc", "#ff9800", "#40c4ff", "#e040fb"];
const SOLDIER_SKINS = ["🧑‍⚔️", "🥷", "🦸", "🤴", "🧙", "🦊", "🐉", "🤖"];

function openSettings() {
    const as = document.getElementById("accent-swatches");
    if (as) {
        as.innerHTML = ACCENT_COLORS.map(c =>
            `<button type="button" class="swatch${c === accentColor ? " active" : ""}" data-color="${c}" style="background:${c}" aria-label="Accent ${c}" onclick="setAccentColor('${c}')"></button>`
        ).join("");
    }
    const ss = document.getElementById("skin-swatches");
    if (ss) {
        ss.innerHTML = SOLDIER_SKINS.map(s =>
            `<button type="button" class="skin-swatch${s === soldierSkin ? " active" : ""}" onclick="setSoldierSkin('${s}')">${s}</button>`
        ).join("");
    }
    const vs = document.getElementById("vol-slider");
    if (vs) vs.value = volumeLevel;
    const vv = document.getElementById("vol-val");
    if (vv) vv.textContent = volumeLevel + "%";
    ["normal", "fast", "slow"].forEach(s => {
        document.getElementById("speed-" + s)?.classList.toggle("active", s === timerSpeed);
    });
    ["auto", "easy", "medium", "hard"].forEach(d => {
        document.getElementById("diff-" + d)?.classList.toggle("active", d === cpuDiffOverride);
    });
    applyAccessibility();
    document.getElementById("settings-overlay").style.display = "flex";
}

function closeSettings() {
    document.getElementById("settings-overlay").style.display = "none";
}

function setVolume(val) {
    volumeLevel = parseInt(val, 10) || 0;
    localStorage.setItem("rps_volume", String(volumeLevel));
    const vv = document.getElementById("vol-val");
    if (vv) vv.textContent = volumeLevel + "%";
    if (bgGain && audioCtx) {
        bgGain.gain.setValueAtTime(0.18 * getVolumeScale(), audioCtx.currentTime);
    }
}

function setTimerSpeed(s) {
    timerSpeed = s;
    localStorage.setItem("rps_timerspeed", s);
    ["normal", "fast", "slow"].forEach(x => {
        document.getElementById("speed-" + x)?.classList.toggle("active", x === s);
    });
}

function setCpuDiff(d) {
    cpuDiffOverride = d;
    localStorage.setItem("rps_cpudiff", d);
    ["auto", "easy", "medium", "hard"].forEach(x => {
        document.getElementById("diff-" + x)?.classList.toggle("active", x === d);
    });
}

function setAccentColor(c) {
    accentColor = c;
    localStorage.setItem("rps_accent", c);
    document.documentElement.style.setProperty("--accent", c);
    document.querySelectorAll(".swatch").forEach(s => {
        s.classList.toggle("active", s.dataset.color === c);
    });
}

function setSoldierSkin(s) {
    soldierSkin = s;
    localStorage.setItem("rps_skin", s);
    document.querySelectorAll(".skin-swatch").forEach(x => {
        x.classList.toggle("active", x.textContent === s);
    });
    initBattlefield();
}

function applySettings() {
    document.documentElement.style.setProperty("--accent", accentColor);
    if (bgGain && audioCtx) {
        bgGain.gain.setValueAtTime(0.18 * getVolumeScale(), audioCtx.currentTime);
    }
}

// ── Themes & Avatars ──────────────────────────────────────
const THEMES = ["default", "fire", "ice", "forest", "neon", "sunset", "ocean", "space"];
const THEME_ICONS = { default: "🎨", fire: "🔥", ice: "❄️", forest: "🌿", neon: "💡", sunset: "🌅", ocean: "🌊", space: "🚀" };
const AVATARS = ["👤", "🧑", "👨", "👩", "🧑‍🦱", "👨‍🦱", "👩‍🦱", "🧑‍🦰", "👨‍🦰", "👩‍🦰", "🧑‍🦳", "👨‍🦳", "👩‍🦳", "🧑‍🎓", "👨‍🎓", "👩‍🎓", "🧑‍💼", "👨‍💼", "👩‍💼", "🧑‍🔬", "👨‍🔬", "👩‍🔬", "🧑‍🎨", "👨‍🎨", "👩‍🎨", "🧑‍🚀", "👨‍🚀", "👩‍🚀"];

function cycleTheme() {
    const idx = (THEMES.indexOf(currentTheme) + 1) % THEMES.length;
    currentTheme = THEMES[idx];
    localStorage.setItem("rps_theme", currentTheme);
    applyTheme();
}

function cycleAvatar() {
    const idx = (AVATARS.indexOf(playerAvatar) + 1) % AVATARS.length;
    playerAvatar = AVATARS[idx];
    localStorage.setItem("rps_avatar", playerAvatar);
    updateAvatarDisplay();
}

function updateAvatarDisplay() {
    document.querySelectorAll(".player-avatar").forEach(el => { el.textContent = playerAvatar; });
    const avatarFab = document.getElementById("avatar-fab");
    if (avatarFab) avatarFab.textContent = playerAvatar;
}

function applyTheme() {
    document.body.className = document.body.className.replace(/theme-\w+/g, "").trim();
    if (currentTheme !== "default") document.body.classList.add("theme-" + currentTheme);
    const f = document.getElementById("theme-fab");
    if (f) f.textContent = THEME_ICONS[currentTheme] || "🎨";
}

// ── Stats & Match History ─────────────────────────────────
function saveMatchToHistory(result, score, mode) {
    const e = { date: new Date().toLocaleString(), result, score, mode };
    if (playMode === "story") {
        storyMatchHistory.unshift(e);
        if (storyMatchHistory.length > 20) storyMatchHistory.pop();
        localStorage.setItem(getUserDataKey("rps_story_history"), JSON.stringify(storyMatchHistory));
    } else {
        matchHistory.unshift(e);
        if (matchHistory.length > 20) matchHistory.pop();
        localStorage.setItem(getUserDataKey("rps_matchhistory"), JSON.stringify(matchHistory));
    }
}

function openStats() {
    const total = Object.values(weaponStats).reduce((s, v) => s + v.w + v.l + v.t, 0);
    const wins = Object.values(weaponStats).reduce((s, v) => s + v.w, 0);
    const losses = Object.values(weaponStats).reduce((s, v) => s + v.l, 0);
    const ties = Object.values(weaponStats).reduce((s, v) => s + v.t, 0);
    const wr = total > 0 ? Math.round((wins / total) * 100) : 0;
    const rank = getRank(totalXP);

    document.getElementById("stats-content").innerHTML = `<div class="stats-grid">
        <div class="stat-card"><div class="stat-num">${wins}</div><div class="stat-lbl">Wins</div></div>
        <div class="stat-card"><div class="stat-num">${losses}</div><div class="stat-lbl">Losses</div></div>
        <div class="stat-card"><div class="stat-num">${ties}</div><div class="stat-lbl">Ties</div></div>
        <div class="stat-card"><div class="stat-num">${wr}%</div><div class="stat-lbl">Win Rate</div></div>
        <div class="stat-card"><div class="stat-num">${highScore}</div><div class="stat-lbl">High Score</div></div>
        <div class="stat-card"><div class="stat-num">${totalXP}</div><div class="stat-lbl">Total XP</div></div>
        <div class="stat-card"><div class="stat-num">${escapeHTML(rank.title)}</div><div class="stat-lbl">Rank</div></div>
        <div class="stat-card"><div class="stat-num">${unlockedAchievements.length}</div><div class="stat-lbl">Achievements</div></div>
    </div>`;

    const history = playMode === "story" ? storyMatchHistory : matchHistory;
    const mhl = document.getElementById("match-history-list");
    mhl.innerHTML = history.length
        ? history.map(m => `<div class="mh-row"><span class="mh-date">${escapeHTML(m.date)}</span><span class="mh-mode">${escapeHTML(m.mode)}</span><span class="mh-result ${m.result}">${m.result === "win" ? "🏆 Win" : m.result === "lose" ? "💀 Loss" : "🤝 Tie"}</span><span class="mh-score">${Number(m.score)} pts</span></div>`).join("")
        : `<div class="lb-empty">No ${playMode === "story" ? "story" : "match"} records yet.</div>`;
    document.getElementById("stats-overlay").style.display = "flex";
}

function closeStats() {
    document.getElementById("stats-overlay").style.display = "none";
}

// ── Best of 5 ─────────────────────────────────────────────
function updateBo5(winner) {
    const pScoreEl = document.getElementById("bo5-player");
    const cScoreEl = document.getElementById("bo5-cpu");
    const roundEl = document.getElementById("bo5-rounds");
    if (!pScoreEl || !cScoreEl || !roundEl) return;

    let pScore = parseInt(pScoreEl.textContent, 10) || 0;
    let cScore = parseInt(cScoreEl.textContent, 10) || 0;

    if (winner === "player") pScore++;
    else if (winner === "cpu") cScore++;

    pScoreEl.textContent = String(pScore);
    cScoreEl.textContent = String(cScore);

    const totalRounds = pScore + cScore;
    if (pScore >= 3 || cScore >= 3) {
        gameActive = false;
        const foeLabel = opponent === "friend" ? p2Name : "CPU";
        showVictoryScreen(pScore, cScore, foeLabel);
        saveMatchToHistory(pScore >= 3 ? "win" : "lose", pScore, "Best of 5");
        if (pScore >= 3) trackStoryProgress("bo5win");
    } else {
        roundEl.textContent = `Round ${totalRounds + 1} of 5`;
    }
}

// ── Complete Undo Snapshot ────────────────────────────────
function saveRoundSnapshot(c1, c2) {
    lastRoundSnapshot = {
        streak,
        currentScore,
        p2Score,
        roundHistory: roundHistory.map(r => ({ ...r })),
        levelWins,
        levelLosses,
        weaponStats: JSON.parse(JSON.stringify(weaponStats)),
        totalXP,
        bfPlayerHP,
        bfCpuHP,
        bo5Player: document.getElementById("bo5-player")?.textContent || "0",
        bo5Cpu: document.getElementById("bo5-cpu")?.textContent || "0",
        bo5Rounds: document.getElementById("bo5-rounds")?.textContent || "Free Play",
        sessionWins,
        sessionLosses,
        sessionTies,
        hotHandWeapon,
        hotHandCount,
        lastShownPB,
        c1,
        c2
    };
    const b = document.getElementById("undo-btn");
    if (b) b.style.display = "inline-block";
}

function undoLastRound() {
    if (!lastRoundSnapshot) return;
    const s = lastRoundSnapshot;
    streak = s.streak;
    currentScore = s.currentScore;
    p2Score = s.p2Score;
    roundHistory = s.roundHistory;
    levelWins = s.levelWins;
    levelLosses = s.levelLosses;
    weaponStats = s.weaponStats;
    totalXP = s.totalXP;
    bfPlayerHP = s.bfPlayerHP;
    bfCpuHP = s.bfCpuHP;
    sessionWins = s.sessionWins;
    sessionLosses = s.sessionLosses;
    sessionTies = s.sessionTies;
    hotHandWeapon = s.hotHandWeapon;
    hotHandCount = s.hotHandCount;
    lastShownPB = s.lastShownPB;

    localStorage.setItem(getUserDataKey("rps_weaponstats"), JSON.stringify(weaponStats));
    localStorage.setItem(getUserDataKey("rps_xp"), String(totalXP));
    localStorage.setItem("rps_levelwins", String(levelWins));
    localStorage.setItem("rps_levellosses", String(levelLosses));

    document.getElementById("streak").textContent = String(streak);
    document.getElementById("current-score").textContent = String(currentScore);
    document.getElementById("bo5-player").textContent = s.bo5Player;
    document.getElementById("bo5-cpu").textContent = s.bo5Cpu;
    document.getElementById("bo5-rounds").textContent = s.bo5Rounds;
    document.getElementById("result").textContent = "↩ Round undone!";
    document.getElementById("result").className = "tie";
    document.getElementById("vs-display").style.display = "none";

    renderBfArmy("bf-player-army", bfPlayerHP, false);
    renderBfArmy("bf-cpu-army", bfCpuHP, true);
    updateBfHP();
    renderHistory();
    updateLevelUI();
    updateXPBar();
    updateWinRatio();
    updateComboDisplay(streak);

    lastRoundSnapshot = null;
    const b = document.getElementById("undo-btn");
    if (b) b.style.display = "none";
    const t = document.getElementById("undo-toast");
    if (t) {
        t.style.display = "block";
        setTimeout(() => { t.style.display = "none"; }, 2000);
    }
    if (opponent === "cpu" && gameMode !== "bo5") startTimer();
    gameActive = true;
}

// ── Auto-save ─────────────────────────────────────────────
function autoSaveState() {
    if (!p1Name || p1Name === "Player 1") return;
    localStorage.setItem("rps_autosave", JSON.stringify({
        streak,
        currentScore,
        p2Score,
        roundHistory,
        levelWins,
        levelLosses,
        levelIndex,
        gameMode,
        opponent
    }));
}
setInterval(autoSaveState, 10000);

// ── Share ─────────────────────────────────────────────────
function openShare() {
    const rank = getRank(totalXP);
    const total = Object.values(weaponStats).reduce((s, v) => s + v.w + v.l + v.t, 0);
    const wins = Object.values(weaponStats).reduce((s, v) => s + v.w, 0);
    const wr = total > 0 ? Math.round((wins / total) * 100) : 0;
    const text = `⚔️ Battlefield RPS\n👤 ${p1Name}  ·  🎖️ ${rank.title}\n🏆 High Score: ${highScore}\n📊 Win Rate: ${wr}% (${wins}W / ${total - wins}L)\n⚡ Current Streak: ${streak}\n💎 Total XP: ${totalXP}\n🏅 Achievements: ${unlockedAchievements.length} / ${ACHIEVEMENTS.length}\n\nCan you beat me? 🎮`;
    const card = document.getElementById("share-card");
    if (card) {
        card.textContent = text;
        card.dataset.text = text;
    }
    const sc = document.getElementById("share-copied");
    if (sc) sc.style.display = "none";
    document.getElementById("share-overlay").style.display = "flex";
}

function closeShare() {
    document.getElementById("share-overlay").style.display = "none";
}

function copyShareText() {
    const text = document.getElementById("share-card")?.dataset.text || "";
    const showCopied = () => {
        const sc = document.getElementById("share-copied");
        if (sc) {
            sc.style.display = "block";
            setTimeout(() => { sc.style.display = "none"; }, 2500);
        }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(showCopied).catch(() => {});
    } else {
        const ta = document.createElement("textarea");
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand("copy"); showCopied(); } catch (e) {}
        document.body.removeChild(ta);
    }
}

function shareWhatsApp() {
    const text = encodeURIComponent(document.getElementById("share-card")?.dataset.text || "");
    window.open(`https://wa.me/?text=${text}`, "_blank", "noopener,noreferrer");
}

// ── Weekly Leaderboard (XSS-Safe) ─────────────────────────
function getWeekKey() {
    const d = new Date();
    const diff = d.getDate() - d.getDay() + (d.getDay() === 0 ? -6 : 1);
    const mon = new Date(new Date(d).setDate(diff));
    return `${mon.getFullYear()}-${String(mon.getMonth() + 1).padStart(2, "0")}-${String(mon.getDate()).padStart(2, "0")}`;
}

function saveToWeeklyLeaderboard(name, score) {
    if (score <= 0 || playMode === "guest") return;
    const key = getWeekKey();
    let w = safeParseJSON(localStorage.getItem("rps_weekly"), {});
    if (typeof w !== "object" || Array.isArray(w)) w = {};
    if (!Array.isArray(w[key])) w[key] = [];
    w[key].push({ name: String(name), score: Number(score) });
    w[key].sort((a, b) => b.score - a.score);
    w[key] = w[key].slice(0, 6);
    localStorage.setItem("rps_weekly", JSON.stringify(w));
}

function openWeekly() {
    const key = getWeekKey();
    const w = safeParseJSON(localStorage.getItem("rps_weekly"), {});
    const board = (w && Array.isArray(w[key])) ? w[key] : [];
    const d = new Date();
    const daysUntilMon = (8 - d.getDay()) % 7 || 7;
    const rl = document.getElementById("weekly-reset-label");
    if (rl) rl.textContent = `Resets in ${daysUntilMon} day${daysUntilMon !== 1 ? "s" : ""}`;
    renderBoardRows(document.getElementById("weekly-list"), board, "No scores this week yet!");
    document.getElementById("weekly-overlay").style.display = "flex";
}

function closeWeekly() {
    document.getElementById("weekly-overlay").style.display = "none";
}

// ── Session Summary ───────────────────────────────────────
function trackSessionOutcome(outcome) {
    if (outcome === "win") sessionWins++;
    else if (outcome === "lose") sessionLosses++;
    else sessionTies++;
}

function showSessionSummary() {
    const elapsed = Math.round((Date.now() - sessionStartTime) / 60000);
    const rank = getRank(totalXP);
    const sc = document.getElementById("session-content");
    if (!sc) return;
    sc.innerHTML =
        `<div style="font-size:0.8rem;opacity:0.7;margin-bottom:10px;">Session: ${elapsed} min</div>` +
        `<div class="session-grid">` +
        `<div class="session-stat"><div class="session-stat-num" style="color:#00e676">${sessionWins}</div><div class="session-stat-lbl">Wins</div></div>` +
        `<div class="session-stat"><div class="session-stat-num" style="color:#ff5252">${sessionLosses}</div><div class="session-stat-lbl">Losses</div></div>` +
        `<div class="session-stat"><div class="session-stat-num" style="color:#ffd740">${sessionTies}</div><div class="session-stat-lbl">Ties</div></div>` +
        `<div class="session-stat"><div class="session-stat-num">${currentScore}</div><div class="session-stat-lbl">Best Score</div></div>` +
        `<div class="session-stat"><div class="session-stat-num">${totalXP}</div><div class="session-stat-lbl">Total XP</div></div>` +
        `<div class="session-stat"><div class="session-stat-num">${escapeHTML(rank.title)}</div><div class="session-stat-lbl">Rank</div></div>` +
        `</div>`;
    document.getElementById("session-overlay").style.display = "flex";
}

function closeSession() {
    document.getElementById("session-overlay").style.display = "none";
    performLogoutReset();
}

// ── Milestones ────────────────────────────────────────────
const MILESTONES = [10, 25, 50, 100, 250, 500, 1000];

function checkMilestones() {
    const total = Object.values(weaponStats).reduce((s, v) => s + v.w + v.l + v.t, 0);
    MILESTONES.forEach(m => {
        if (total >= m && !shownMilestones.includes(m)) {
            shownMilestones.push(m);
            localStorage.setItem(getUserDataKey("rps_milestones"), JSON.stringify(shownMilestones));
            showMilestone(`${m} Rounds Played!`, `You have played ${m} rounds!`);
        }
    });
    const wins = Object.values(weaponStats).reduce((s, v) => s + v.w, 0);
    [5, 10, 25, 50, 100].forEach(m => {
        const key = "w" + m;
        if (wins >= m && !shownMilestones.includes(key)) {
            shownMilestones.push(key);
            localStorage.setItem(getUserDataKey("rps_milestones"), JSON.stringify(shownMilestones));
            showMilestone(`${m} Wins!`, `You have won ${m} rounds total!`);
        }
    });
}

function showMilestone(title, sub) {
    const el = document.getElementById("milestone-toast");
    if (!el) return;
    el.innerHTML = `<span class="milestone-icon">&#127919;</span><div class="milestone-text">${escapeHTML(title)}</div><div class="milestone-sub">${escapeHTML(sub)}</div>`;
    el.style.display = "block";
    el.style.animation = "none";
    void el.offsetWidth;
    el.style.animation = "";
    setTimeout(() => { el.style.display = "none"; }, 3500);
}

// ── Hot Hand ──────────────────────────────────────────────
function checkHotHand(choice, outcome) {
    if (outcome === "win") {
        if (choice === hotHandWeapon) {
            hotHandCount++;
            if (hotHandCount === 3) {
                showHotHand(choice);
                awardXP(15, "Hot Hand Bonus!");
            }
        } else {
            hotHandWeapon = choice;
            hotHandCount = 1;
        }
    } else {
        hotHandWeapon = null;
        hotHandCount = 0;
    }
}

function showHotHand(choice) {
    const el = document.getElementById("hothand-toast");
    if (!el) return;
    el.textContent = `Hot Hand! ${emojiMap[choice]} x3 - Bonus XP!`;
    el.style.display = "block";
    el.style.animation = "none";
    void el.offsetWidth;
    el.style.animation = "";
    setTimeout(() => { el.style.display = "none"; }, 3000);
}

// ── Streak Protection ─────────────────────────────────────
function offerStreakProtection() {
    if (streak === 3 && !streakProtectionUsed) {
        const b = document.createElement("div");
        b.className = "levelup-banner levelup-big";
        b.style.background = "linear-gradient(135deg,#00897b,#00e676)";
        b.style.cursor = "pointer";
        b.innerHTML = '<div class="lvlup-icon">&#128737;</div><div class="lvlup-text"><div class="lvlup-sub">Streak Protection!</div><div class="lvlup-name">Tap to activate</div></div>';
        b.onclick = () => { activateStreakProtection(); b.remove(); };
        document.body.appendChild(b);
        setTimeout(() => b.remove(), 5000);
    }
}

function activateStreakProtection() {
    if (streakProtectionUsed || streak < 3) return;
    streakProtectionActive = true;
    streakProtectionUsed = true;
    showPowerUpActive("🛡️ Streak Protection Active!");
}

function checkStreakProtection(outcome) {
    if (outcome === "lose" && streakProtectionActive && streak > 0) {
        streakProtectionActive = false;
        return true;
    }
    return false;
}

// ── Visual Polish ─────────────────────────────────────────
function spawnButtonParticles(btn, choice) {
    if (reducedMotion || !btn) return;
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
    if (reducedMotion) return;
    const el = document.getElementById("round-wipe");
    if (!el) return;
    el.style.display = "block";
    el.style.animation = "none";
    void el.offsetWidth;
    el.style.animation = "";
    setTimeout(() => { el.style.display = "none"; }, 400);
}

function updateBgIntensity() {
    document.body.classList.remove("streak-hot", "streak-fire");
    if (streak >= 7) document.body.classList.add("streak-fire");
    else if (streak >= 4) document.body.classList.add("streak-hot");
}

function triggerVictoryLap() {
    if (reducedMotion) return;
    const el = document.createElement("div");
    el.className = "victory-lap";
    el.textContent = soldierSkin;
    document.body.appendChild(el);
    el.addEventListener("animationend", () => el.remove());
}

// ── Accessibility ─────────────────────────────────────────
function applyAccessibility() {
    document.body.classList.toggle("reduced-motion", reducedMotion);
    document.body.classList.toggle("high-contrast", highContrast);
    document.body.classList.toggle("light-mode", lightTheme);
    document.body.classList.remove("font-small", "font-medium", "font-large");
    document.body.classList.add("font-" + fontSize);

    const rm = document.getElementById("btn-reduced-motion");
    if (rm) {
        rm.classList.toggle("on", reducedMotion);
        rm.setAttribute("aria-pressed", String(reducedMotion));
    }
    const hc = document.getElementById("btn-high-contrast");
    if (hc) {
        hc.classList.toggle("on", highContrast);
        hc.setAttribute("aria-pressed", String(highContrast));
    }
    const lt = document.getElementById("btn-light-theme");
    if (lt) {
        lt.classList.toggle("on", lightTheme);
        lt.setAttribute("aria-pressed", String(lightTheme));
    }
    ["small", "medium", "large"].forEach(s => {
        document.getElementById("font-" + s)?.classList.toggle("active", s === fontSize);
    });
}

function toggleReducedMotion() { reducedMotion = !reducedMotion; localStorage.setItem("rps_reducedmotion", String(reducedMotion)); applyAccessibility(); }
function toggleHighContrast()  { highContrast = !highContrast;   localStorage.setItem("rps_highcontrast", String(highContrast));   applyAccessibility(); }
function toggleLightTheme()    { lightTheme = !lightTheme;       localStorage.setItem("rps_lighttheme", String(lightTheme));       applyAccessibility(); }
function setFontSize(size)     { fontSize = size; localStorage.setItem("rps_fontsize", size); applyAccessibility(); }

// ── Gamepad ───────────────────────────────────────────────
function startGamepadPolling() {
    if (gamepadInterval) return;
    gamepadInterval = setInterval(() => {
        const pads = navigator.getGamepads ? navigator.getGamepads() : [];
        for (const pad of pads) {
            if (!pad) continue;
            const map = { 0: "rock", 2: "paper", 1: "scissors" };
            Object.entries(map).forEach(([idx, choice]) => {
                const pressed = pad.buttons[idx]?.pressed;
                if (pressed && !gamepadLastButtons[idx]) play(null, choice);
                gamepadLastButtons[idx] = pressed;
            });
            if (pad.buttons[9]?.pressed && !gamepadLastButtons[9]) togglePause();
            gamepadLastButtons[9] = pad.buttons[9]?.pressed;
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

// ── Single Consolidated Initialization ────────────────────
const savedName = localStorage.getItem("rps_username");

window.addEventListener("DOMContentLoaded", () => {
    const nameInput = document.getElementById("name-input");
    if (nameInput) {
        nameInput.value = "";
        nameInput.addEventListener("keydown", e => { if (e.key === "Enter") handleLogin(); });
    }
    if (savedName) {
        const msg = document.getElementById("login-message");
        if (msg) msg.textContent = `Welcome back, ${savedName}! 👋`;
    }

    document.getElementById("highscore").textContent = highScore;
    document.getElementById("highscore-user").textContent = highScoreUser ? `by ${highScoreUser}` : "";
    document.getElementById("current-score").textContent = currentScore;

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

    if (!document.getElementById("gamepad-hint")) {
        const hint = document.createElement("div");
        hint.id = "gamepad-hint";
        hint.className = "gamepad-hint";
        hint.textContent = "🎮 Controller connected";
        hint.style.display = "none";
        document.body.appendChild(hint);
    }
});
