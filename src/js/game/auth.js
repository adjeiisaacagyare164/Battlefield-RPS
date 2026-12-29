// ==========================================================
// GAME: Mode Pick, Login, Opponent Selection & Logout
// ==========================================================

function pickMode(mode) {
    GameState.session.playMode = mode === "story" ? "story" : "guest";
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
    GameState.player.p1Name = input;
    document.getElementById("welcome-name").textContent = `Playing as: ${input}`;
    document.getElementById("login-overlay").style.display = "none";

    loadUserData();
    updateAchievementUI();
    updateXPBar();
    updateWinRatio();

    if (GameState.session.playMode === "guest") {
        GameState.level.index = 0;
        GameState.level.wins = 0;
        GameState.level.losses = 0;
        localStorage.setItem("rps_level", "0");
        localStorage.setItem("rps_levelwins", "0");
        localStorage.setItem("rps_levellosses", "0");
        updateLevelUI();
    } else {
        initStory();
        setTimeout(() => openStory(), 500);
    }

    openHomeHub();
    stopLoginAmbient();
    startBgMusic();
    setTimeout(showOnboardingTip, 2000);
}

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
    GameState.player.p2Name = input;
    p2Input.value = "";
    document.getElementById("p2-input-wrap").style.display = "none";
    selectOpponent("friend");
}

function selectOpponent(type) {
    if (type === "online") {
        showOnlineComingSoon();
        return;
    }
    GameState.session.opponent = type;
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
    const isFriend = GameState.session.opponent === "friend";
    const { p1Name, p2Name } = GameState.player;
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

    const p = GameState.player;
    const s = GameState.session;
    const lvl = GameState.level;

    p.p1Name = "Player 1";
    p.p2Name = "Player 2";
    p.matchHistory = [];
    p.storyMatchHistory = [];
    p.weaponStats = createEmptyWeaponStats();
    p.unlockedAchievements = [];
    p.totalXP = 0;
    p.shownMilestones = [];

    lvl.index = 0;
    lvl.wins = 0;
    lvl.losses = 0;

    s.playMode = "guest";
    s.currentScore = 0;
    s.p2Score = 0;
    s.streak = 0;
    s.roundHistory = [];
    s.playerHistory = [];
    s.wins = 0;
    s.losses = 0;
    s.ties = 0;
    s.streakProtectionActive = false;
    s.streakProtectionUsed = false;
    s.startTime = Date.now();

    GameState.powerUps.shieldActive = false;
    GameState.powerUps.doubleActive = false;
    GameState.powerUps.peekActive = false;
    GameState.powerUps.peekChoice = null;
    GameState.story.progress = {};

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
    document.getElementById("player-pick").innerHTML = "";
    document.getElementById("cpu-pick").innerHTML = "";
    document.getElementById("vs-display").style.display = "flex";
    const hub = document.getElementById("home-hub-overlay");
    if (hub) hub.style.display = "none";
    document.getElementById("streak-msg").textContent = "";
    updateXPBar();
    updateWinRatio();
    updateStoryHUD();
    updateActiveBuffsUI();
    setHandButtonsResolving(false);
}

function logout() {
    const s = GameState.session;
    const p1Name = GameState.player.p1Name;
    if (p1Name && p1Name !== "Player 1" && (s.wins + s.losses + s.ties) > 0) {
        saveToWeeklyLeaderboard(p1Name, s.currentScore);
        showSessionSummary();
    } else {
        performLogoutReset();
    }
}
