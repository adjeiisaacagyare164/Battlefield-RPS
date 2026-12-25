// ==========================================================
// UI: Modals (Leaderboard, Weekly, Achievements, Profile, Stats, Share, Confirm, Victory, Session)
// ==========================================================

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
    renderBoardRows(list, GameState.leaderboard, "No scores yet. Start playing!");
    document.getElementById("leaderboard-overlay").style.display = "flex";
}

function closeLeaderboard() {
    document.getElementById("leaderboard-overlay").style.display = "none";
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

function openAchievements() {
    updateAchievementUI();
    const overlay = document.getElementById("achievements-overlay");
    if (overlay) overlay.style.display = "flex";
}

function closeAchievements() {
    const overlay = document.getElementById("achievements-overlay");
    if (overlay) overlay.style.display = "none";
}

function openProfile() {
    const p = GameState.player;
    const stats = p.weaponStats;
    const total = Object.values(stats).reduce((s, v) => s + v.w + v.l + v.t, 0);
    const wins = Object.values(stats).reduce((s, v) => s + v.w, 0);
    const wr = total > 0 ? Math.round((wins / total) * 100) : 0;
    const fav = Object.entries(stats).sort((a, b) => (b[1].w + b[1].l + b[1].t) - (a[1].w + a[1].l + a[1].t))[0];
    const lvl = LEVELS[GameState.level.index];

    document.getElementById("profile-name").textContent = `${GameState.settings.playerAvatar} ${p.p1Name}`;
    document.getElementById("profile-level").textContent = `${lvl.icon} Level ${lvl.level} — ${lvl.name}`;
    document.getElementById("profile-winrate").textContent = `${wr}% Win Rate (${wins}/${total})`;
    document.getElementById("profile-fav").textContent = fav ? `Favourite: ${emojiMap[fav[0]]} ${fav[0]}` : "";
    document.getElementById("profile-highscore").textContent = `🏆 Best Score: ${p.highScore}`;

    const statsEl = document.getElementById("profile-stats");
    statsEl.innerHTML = ["rock", "paper", "scissors"].map(w => {
        const s = stats[w];
        const t = s.w + s.l + s.t;
        const pct = t > 0 ? Math.round((s.w / t) * 100) : 0;
        return `<div class="pstat-row">
            <span class="pstat-icon">${emojiMap[w]}</span>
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

function openStats() {
    const p = GameState.player;
    const stats = p.weaponStats;
    const total = Object.values(stats).reduce((s, v) => s + v.w + v.l + v.t, 0);
    const wins = Object.values(stats).reduce((s, v) => s + v.w, 0);
    const losses = Object.values(stats).reduce((s, v) => s + v.l, 0);
    const ties = Object.values(stats).reduce((s, v) => s + v.t, 0);
    const wr = total > 0 ? Math.round((wins / total) * 100) : 0;
    const rank = getRank(p.totalXP);

    document.getElementById("stats-content").innerHTML = `<div class="stats-grid">
        <div class="stat-card"><div class="stat-num">${wins}</div><div class="stat-lbl">Wins</div></div>
        <div class="stat-card"><div class="stat-num">${losses}</div><div class="stat-lbl">Losses</div></div>
        <div class="stat-card"><div class="stat-num">${ties}</div><div class="stat-lbl">Ties</div></div>
        <div class="stat-card"><div class="stat-num">${wr}%</div><div class="stat-lbl">Win Rate</div></div>
        <div class="stat-card"><div class="stat-num">${p.highScore}</div><div class="stat-lbl">High Score</div></div>
        <div class="stat-card"><div class="stat-num">${p.totalXP}</div><div class="stat-lbl">Total XP</div></div>
        <div class="stat-card"><div class="stat-num">${escapeHTML(rank.title)}</div><div class="stat-lbl">Rank</div></div>
        <div class="stat-card"><div class="stat-num">${p.unlockedAchievements.length}</div><div class="stat-lbl">Achievements</div></div>
    </div>`;

    const isStory = GameState.session.playMode === "story";
    const history = isStory ? p.storyMatchHistory : p.matchHistory;
    const mhl = document.getElementById("match-history-list");
    mhl.innerHTML = history.length
        ? history.map(m => `<div class="mh-row"><span class="mh-date">${escapeHTML(m.date)}</span><span class="mh-mode">${escapeHTML(m.mode)}</span><span class="mh-result ${m.result}">${m.result === "win" ? "🏆 Win" : m.result === "lose" ? "💀 Loss" : "🤝 Tie"}</span><span class="mh-score">${Number(m.score)} pts</span></div>`).join("")
        : `<div class="lb-empty">No ${isStory ? "story" : "match"} records yet.</div>`;
    document.getElementById("stats-overlay").style.display = "flex";
}

function closeStats() {
    document.getElementById("stats-overlay").style.display = "none";
}

function openShare() {
    const p = GameState.player;
    const rank = getRank(p.totalXP);
    const total = Object.values(p.weaponStats).reduce((s, v) => s + v.w + v.l + v.t, 0);
    const wins = Object.values(p.weaponStats).reduce((s, v) => s + v.w, 0);
    const wr = total > 0 ? Math.round((wins / total) * 100) : 0;
    const text = `⚔️ Battlefield RPS\n👤 ${p.p1Name}  ·  🎖️ ${rank.title}\n🏆 High Score: ${p.highScore}\n📊 Win Rate: ${wr}% (${wins}W / ${total - wins}L)\n⚡ Current Streak: ${GameState.session.streak}\n💎 Total XP: ${p.totalXP}\n🏅 Achievements: ${p.unlockedAchievements.length} / ${ACHIEVEMENTS.length}\n\nCan you beat me? 🎮`;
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

function confirmAction(action) {
    GameState.session.pendingAction = action;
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
    const action = GameState.session.pendingAction;
    if (action === "change") changeOpponent();
    if (action === "logout") logout();
    GameState.session.pendingAction = null;
}

function cancelConfirm() {
    document.getElementById("confirm-overlay").style.display = "none";
    GameState.session.pendingAction = null;
}

function showVictoryScreen(p1ScoreVal, p2ScoreVal, p2Label) {
    document.getElementById("victory-p1-name").textContent = GameState.player.p1Name;
    document.getElementById("victory-p1-score").textContent = p1ScoreVal;
    document.getElementById("victory-p2-name").textContent = p2Label;
    document.getElementById("victory-p2-score").textContent = p2ScoreVal;
    document.getElementById("victory-wins").textContent = `Total wins this session: ${GameState.session.currentScore}`;
    document.getElementById("victory-streak").textContent = `Best streak: ${GameState.session.streak}`;
    document.getElementById("victory-overlay").style.display = "flex";
    spawnMegaConfetti();
    playAchievementSound();
}

function closeVictory() {
    document.getElementById("victory-overlay").style.display = "none";
    resetGame();
}

function showSessionSummary() {
    const s = GameState.session;
    const p = GameState.player;
    const elapsed = Math.round((Date.now() - s.startTime) / 60000);
    const rank = getRank(p.totalXP);
    const sc = document.getElementById("session-content");
    if (!sc) return;
    sc.innerHTML =
        `<div style="font-size:0.8rem;opacity:0.7;margin-bottom:10px;">Session: ${elapsed} min</div>` +
        `<div class="session-grid">` +
        `<div class="session-stat"><div class="session-stat-num" style="color:#00e676">${s.wins}</div><div class="session-stat-lbl">Wins</div></div>` +
        `<div class="session-stat"><div class="session-stat-num" style="color:#ff5252">${s.losses}</div><div class="session-stat-lbl">Losses</div></div>` +
        `<div class="session-stat"><div class="session-stat-num" style="color:#ffd740">${s.ties}</div><div class="session-stat-lbl">Ties</div></div>` +
        `<div class="session-stat"><div class="session-stat-num">${s.currentScore}</div><div class="session-stat-lbl">Best Score</div></div>` +
        `<div class="session-stat"><div class="session-stat-num">${p.totalXP}</div><div class="session-stat-lbl">Total XP</div></div>` +
        `<div class="session-stat"><div class="session-stat-num">${escapeHTML(rank.title)}</div><div class="session-stat-lbl">Rank</div></div>` +
        `</div>`;
    document.getElementById("session-overlay").style.display = "flex";
}

function closeSession() {
    document.getElementById("session-overlay").style.display = "none";
    performLogoutReset();
}

function closeTopModal() {
    const ids = [
        "confirm-overlay",
        "about-overlay",
        "settings-overlay",
        "stats-overlay",
        "leaderboard-overlay",
        "weekly-overlay",
        "achievements-overlay",
        "profile-overlay",
        "share-overlay",
        "story-overlay",
        "session-overlay",
        "mode-select-overlay",
        "home-hub-overlay"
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
