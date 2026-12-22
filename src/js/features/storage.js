// ==========================================================
// FEATURES: Persistence, Leaderboards, Match History & Auto-Save
// ==========================================================

function loadUserData() {
    const p = GameState.player;
    const ach = safeParseJSON(localStorage.getItem(getUserDataKey("rps_achievements")), []);
    p.unlockedAchievements = Array.isArray(ach) ? ach : [];

    const mh = safeParseJSON(localStorage.getItem(getUserDataKey("rps_matchhistory")), []);
    p.matchHistory = Array.isArray(mh) ? mh : [];

    const smh = safeParseJSON(localStorage.getItem(getUserDataKey("rps_story_history")), []);
    p.storyMatchHistory = Array.isArray(smh) ? smh : [];

    const ws = safeParseJSON(localStorage.getItem(getUserDataKey("rps_weaponstats")), null);
    p.weaponStats = (ws && ws.rock && ws.paper && ws.scissors) ? ws : createEmptyWeaponStats();

    const ms = safeParseJSON(localStorage.getItem(getUserDataKey("rps_milestones")), []);
    p.shownMilestones = Array.isArray(ms) ? ms : [];

    p.totalXP = parseInt(localStorage.getItem(getUserDataKey("rps_xp")) || "0", 10) || 0;
}

function saveToLeaderboard(name, score) {
    if (score <= 0) return;
    if (GameState.session.playMode === "guest") {
        if (score > GameState.player.highScore) {
            GameState.player.highScore = score;
            GameState.player.highScoreUser = name;
            localStorage.setItem("rps_highscore", String(score));
            localStorage.setItem("rps_highscore_user", name);
            document.getElementById("highscore").textContent = score;
            document.getElementById("highscore-user").textContent = `by ${name}`;
        }
        return;
    }
    GameState.leaderboard.push({ name: String(name), score: Number(score) });
    GameState.leaderboard.sort((a, b) => b.score - a.score);
    GameState.leaderboard = GameState.leaderboard.slice(0, 6);
    localStorage.setItem("rps_leaderboard", JSON.stringify(GameState.leaderboard));
}

function saveToWeeklyLeaderboard(name, score) {
    if (score <= 0 || GameState.session.playMode === "guest") return;
    const key = getWeekKey();
    let w = safeParseJSON(localStorage.getItem("rps_weekly"), {});
    if (typeof w !== "object" || Array.isArray(w)) w = {};
    if (!Array.isArray(w[key])) w[key] = [];
    w[key].push({ name: String(name), score: Number(score) });
    w[key].sort((a, b) => b.score - a.score);
    w[key] = w[key].slice(0, 6);
    localStorage.setItem("rps_weekly", JSON.stringify(w));
}

function saveMatchToHistory(result, score, mode) {
    const entry = { date: new Date().toLocaleString(), result, score, mode };
    const p = GameState.player;
    if (GameState.session.playMode === "story") {
        p.storyMatchHistory.unshift(entry);
        if (p.storyMatchHistory.length > 20) p.storyMatchHistory.pop();
        localStorage.setItem(getUserDataKey("rps_story_history"), JSON.stringify(p.storyMatchHistory));
    } else {
        p.matchHistory.unshift(entry);
        if (p.matchHistory.length > 20) p.matchHistory.pop();
        localStorage.setItem(getUserDataKey("rps_matchhistory"), JSON.stringify(p.matchHistory));
    }
}

function autoSaveState() {
    const p1Name = GameState.player.p1Name;
    if (!p1Name || p1Name === "Player 1") return;
    const s = GameState.session;
    const lvl = GameState.level;
    localStorage.setItem("rps_autosave", JSON.stringify({
        streak: s.streak,
        currentScore: s.currentScore,
        p2Score: s.p2Score,
        roundHistory: s.roundHistory,
        levelWins: lvl.wins,
        levelLosses: lvl.losses,
        levelIndex: lvl.index,
        gameMode: s.gameMode,
        opponent: s.opponent
    }));
}
