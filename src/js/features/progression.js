// ==========================================================
// FEATURES: Levels, XP, Achievements, Milestones, Streaks & Power-Ups
// ==========================================================

// ── Level Progression ─────────────────────────────────────
function updateLevelUI() {
    const lvlState = GameState.level;
    const lvl = LEVELS[lvlState.index];
    const badge = document.getElementById("level-badge");
    if (!badge) return;
    badge.textContent = `${lvl.icon} Level ${lvl.level} — ${lvl.name}`;
    badge.className = `level-badge level-${Math.min(lvl.level, 4)}`;
    const pct = Math.min(100, (lvlState.wins / lvl.winsNeeded) * 100);
    document.getElementById("level-progress-fill").style.width = pct + "%";
    document.getElementById("level-progress-label").textContent =
        `${lvlState.wins}/${lvl.winsNeeded} wins · ${lvlState.losses}/${lvl.lossLimit} losses`;
}

function resetLevel() {
    GameState.level.index = 0;
    GameState.level.wins = 0;
    GameState.level.losses = 0;
    localStorage.setItem("rps_level", "0");
    localStorage.setItem("rps_levelwins", "0");
    localStorage.setItem("rps_levellosses", "0");
    updateLevelUI();
    resetGame();
    showBanner({
        icon: "⭐",
        sub: "Level Reset",
        name: "Back to Beginner",
        extraClass: "levelup-big",
        duration: 2500
    });
}

function checkLevelUp() {
    const lvlState = GameState.level;
    const lvl = LEVELS[lvlState.index];
    if (lvlState.wins >= lvl.winsNeeded) {
        lvlState.index++;
        lvlState.wins = 0;
        lvlState.losses = 0;
        localStorage.setItem("rps_level", String(lvlState.index));
        localStorage.setItem("rps_levelwins", "0");
        localStorage.setItem("rps_levellosses", "0");
        showLevelUpBanner();
    } else {
        localStorage.setItem("rps_levelwins", String(lvlState.wins));
    }
    updateLevelUI();
}

function checkLevelDown() {
    const lvlState = GameState.level;
    const lvl = LEVELS[lvlState.index];
    lvlState.losses++;
    localStorage.setItem("rps_levellosses", String(lvlState.losses));

    if (lvlState.losses >= lvl.lossLimit) {
        lvlState.losses = 0;
        lvlState.wins = 0;
        localStorage.setItem("rps_levellosses", "0");
        localStorage.setItem("rps_levelwins", "0");
        lvlState.index = Math.max(0, lvlState.index - 1);
        localStorage.setItem("rps_level", String(lvlState.index));
        updateLevelUI();
        showDemotionBanner(
            lvlState.index === 0
                ? "💀 Eliminated! Back to Level 1"
                : `⬇️ Demoted to Level ${LEVELS[lvlState.index].level}`
        );
    } else {
        updateLevelUI();
    }
}

// ── XP & Rank ─────────────────────────────────────────────
function awardXP(amount, reason) {
    const oldRank = getRank(GameState.player.totalXP);
    GameState.player.totalXP += amount;
    localStorage.setItem(getUserDataKey("rps_xp"), String(GameState.player.totalXP));
    const newRank = getRank(GameState.player.totalXP);
    updateXPBar();
    showXPToast(`+${amount} XP  ${reason}`);
    if (newRank.title !== oldRank.title) showRankUpBanner(newRank.title);
}

function updateXPBar() {
    const xp = GameState.player.totalXP;
    const rank = getRank(xp);
    const next = getNextRank(xp);
    const el = document.getElementById("xp-rank-title");
    if (el) el.textContent = rank.title;
    const xv = document.getElementById("xp-val");
    if (xv) xv.textContent = xp;
    const pct = next ? Math.round(((xp - rank.xp) / (next.xp - rank.xp)) * 100) : 100;
    const fill = document.getElementById("xp-bar-fill");
    if (fill) fill.style.width = pct + "%";
}

// ── Achievements ──────────────────────────────────────────
function checkAchievements(score) {
    if (GameState.session.playMode === "guest") return;
    const unlocked = GameState.player.unlockedAchievements;
    ACHIEVEMENTS.forEach(a => {
        if (score >= a.score && !unlocked.includes(a.id)) {
            unlocked.push(a.id);
            localStorage.setItem(getUserDataKey("rps_achievements"), JSON.stringify(unlocked));
            showAchievementPopup(a);
            updateAchievementUI();
        }
    });
}

function updateAchievementUI() {
    const list = document.getElementById("achievements-list");
    if (!list) return;
    const unlocked = GameState.player.unlockedAchievements;
    list.innerHTML = ACHIEVEMENTS.map(a => `
        <div class="ach-badge ${unlocked.includes(a.id) ? "unlocked" : ""}" id="ach-${a.id}">
            <div class="ach-badge-icon">${a.icon}</div>
            <div class="ach-badge-label">${escapeHTML(a.title)}</div>
            <div class="ach-badge-req">${a.score} wins</div>
        </div>`).join("");
}

// ── Weapon & Session Stats ────────────────────────────────
function trackWeaponStat(weapon, outcome) {
    const stats = GameState.player.weaponStats;
    if (!stats[weapon]) return;
    if (outcome === "win") stats[weapon].w++;
    if (outcome === "lose") stats[weapon].l++;
    if (outcome === "tie") stats[weapon].t++;
    localStorage.setItem(getUserDataKey("rps_weaponstats"), JSON.stringify(stats));
}

function trackSessionOutcome(outcome) {
    if (outcome === "win") GameState.session.wins++;
    else if (outcome === "lose") GameState.session.losses++;
    else GameState.session.ties++;
}

// ── Milestones ────────────────────────────────────────────
function checkMilestones() {
    const stats = GameState.player.weaponStats;
    const shown = GameState.player.shownMilestones;
    const total = Object.values(stats).reduce((s, v) => s + v.w + v.l + v.t, 0);
    MILESTONES.forEach(m => {
        if (total >= m && !shown.includes(m)) {
            shown.push(m);
            localStorage.setItem(getUserDataKey("rps_milestones"), JSON.stringify(shown));
            showMilestone(`${m} Rounds Played!`, `You have played ${m} rounds!`);
        }
    });
    const wins = Object.values(stats).reduce((s, v) => s + v.w, 0);
    [5, 10, 25, 50, 100].forEach(m => {
        const key = "w" + m;
        if (wins >= m && !shown.includes(key)) {
            shown.push(key);
            localStorage.setItem(getUserDataKey("rps_milestones"), JSON.stringify(shown));
            showMilestone(`${m} Wins!`, `You have won ${m} rounds total!`);
        }
    });
}

// ── Hot Hand & Streak Protection ──────────────────────────
function checkHotHand(choice, outcome) {
    const s = GameState.session;
    if (outcome === "win") {
        if (choice === s.hotHandWeapon) {
            s.hotHandCount++;
            if (s.hotHandCount === 3) {
                showHotHand(choice);
                awardXP(15, "Hot Hand Bonus!");
            }
        } else {
            s.hotHandWeapon = choice;
            s.hotHandCount = 1;
        }
    } else {
        s.hotHandWeapon = null;
        s.hotHandCount = 0;
    }
}

function offerStreakProtection() {
    const s = GameState.session;
    if (s.streak === 3 && !s.streakProtectionUsed) {
        showBanner({
            html: '<div class="lvlup-icon">&#128737;</div><div class="lvlup-text"><div class="lvlup-sub">Streak Protection!</div><div class="lvlup-name">Tap to activate</div></div>',
            background: "linear-gradient(135deg,#00897b,#00e676)",
            extraClass: "levelup-big",
            duration: 5000,
            onClick: (banner) => { activateStreakProtection(); banner.remove(); }
        });
    }
}

function activateStreakProtection() {
    const s = GameState.session;
    if (s.streakProtectionUsed || s.streak < 3) return;
    s.streakProtectionActive = true;
    s.streakProtectionUsed = true;
    updateActiveBuffsUI();
    showPowerUpActive("🛡️ Streak Protection Active!");
}

function checkStreakProtection(outcome) {
    const s = GameState.session;
    if (outcome === "lose" && s.streakProtectionActive && s.streak > 0) {
        s.streakProtectionActive = false;
        updateActiveBuffsUI();
        return true;
    }
    return false;
}

// ── Power-Ups ─────────────────────────────────────────────
function checkPowerUp() {
    GameState.powerUps.winsCount++;
    if (GameState.powerUps.winsCount % 5 === 0) offerPowerUp();
}

function offerPowerUp() {
    const pu = POWERUPS[Math.floor(Math.random() * POWERUPS.length)];
    GameState.powerUps.activeOffer = pu;
    const el = document.getElementById("powerup-offer");
    document.getElementById("pu-icon").textContent = pu.icon;
    document.getElementById("pu-name").textContent = pu.name;
    document.getElementById("pu-desc").textContent = pu.desc;
    el.style.display = "flex";
    setTimeout(() => {
        el.style.display = "none";
        GameState.powerUps.activeOffer = null;
    }, 6000);
}

function claimPowerUp() {
    const puState = GameState.powerUps;
    const offer = puState.activeOffer;
    if (!offer) return;
    document.getElementById("powerup-offer").style.display = "none";
    if (offer.id === "shield") { puState.shieldActive = true; showPowerUpActive("🛡️ Shield Active!"); }
    if (offer.id === "double") { puState.doubleActive = true; showPowerUpActive("⚡ Double Win Active!"); }
    if (offer.id === "peek") {
        puState.peekActive = true;
        puState.peekChoice = getCpuChoice();
        const cpuEl = document.getElementById("cpu-pick");
        if (cpuEl && typeof setWeaponSlot === "function") {
            setWeaponSlot(cpuEl, puState.peekChoice);
        }
        showPowerUpActive(`👁️ Peek: CPU chose ${puState.peekChoice}!`);
    }
    if (offer.id === "freeze") {
        GameState.timer.timeLeft = Math.min(GameState.timer.timeLeft + 5, LEVELS[GameState.level.index].timer + 5);
        updateTimerUI();
        showPowerUpActive("❄️ +5 Seconds!");
    }
    puState.activeOffer = null;
    updateActiveBuffsUI();
}

function updateActiveBuffsUI() {
    const el = document.getElementById("active-buffs");
    if (!el) return;
    const pu = GameState.powerUps;
    const s = GameState.session;
    const buffs = [];
    if (pu.shieldActive) buffs.push("🛡️ Shield Armed");
    if (pu.doubleActive) buffs.push("⚡ 2x Next Win");
    if (pu.peekActive) buffs.push("👁️ Peek Ready");
    if (s.streakProtectionActive) buffs.push("🔥 Streak Guard");

    if (!buffs.length) {
        el.style.display = "none";
        el.innerHTML = "";
        return;
    }
    el.innerHTML = buffs.map(b => `<span class="buff-pill">${escapeHTML(b)}</span>`).join("");
    el.style.display = "flex";
}

function showPowerUpActive(msg) {
    showBanner({
        icon: "⚡",
        sub: "Power-Up!",
        name: msg,
        background: "linear-gradient(135deg, #ff9800, #f44336)",
        extraClass: "levelup-big",
        duration: 2500
    });
}
