// ==========================================================
// GAME: Round Loop, Resolution, Bo5, History, Undo & Reset
// ==========================================================

function setHandButtonsResolving(locked) {
    const el = document.getElementById("hand-buttons");
    if (el) el.classList.toggle("is-resolving", !!locked);
}

function setGameMode(mode) {
    GameState.session.sdActive = mode === "sudden-death";
    GameState.session.gameMode = mode;
    document.getElementById("mode-free")?.classList.toggle("active", mode === "free");
    document.getElementById("mode-bo5")?.classList.toggle("active", mode === "bo5");
    document.getElementById("mode-sd")?.classList.toggle("active", mode === "sudden-death");
    resetGame();
    if (mode === "bo5") {
        setHandButtonsResolving(true);
        showCountdown(() => {
            GameState.session.gameActive = true;
            setHandButtonsResolving(false);
        });
    }
}

function startSuddenDeath() {
    setGameMode("sudden-death");
}

function play(event, playerChoice) {
    let actualEvent = event;
    let actualChoice = playerChoice;
    if (actualChoice === undefined && typeof actualEvent === "string") {
        actualChoice = actualEvent;
        actualEvent = null;
    }
    const s = GameState.session;
    if (!choices.includes(actualChoice)) return;
    if (!s.gameActive || s.isPaused) return;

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

    if (s.opponent === "friend") {
        handleFriendPick(actualChoice);
        return;
    }

    s.gameActive = false;
    setHandButtonsResolving(true);
    stopTimer();
    playClickSfx();

    // Fair CPU selection: honor pre-rolled Peek choice if active, otherwise compute BEFORE recording current move
    const peeked = GameState.powerUps.peekActive && GameState.powerUps.peekChoice;
    const cpuChoice = peeked ? GameState.powerUps.peekChoice : getCpuChoice();
    if (GameState.powerUps.peekActive) {
        GameState.powerUps.peekActive = false;
        GameState.powerUps.peekChoice = null;
        updateActiveBuffsUI();
    }
    s.playerHistory.push(actualChoice);
    if (s.playerHistory.length > 10) s.playerHistory.shift();

    const p1Name = GameState.player.p1Name;
    const cpuEl = document.getElementById("cpu-pick");
    setWeaponSlot(document.getElementById("player-pick"), actualChoice);
    document.getElementById("vs-p1-label").textContent = p1Name;
    document.getElementById("vs-p2-label").textContent = "CPU";
    if (!peeked) {
        cpuEl.innerHTML = `<span style="opacity:0.65;font-family:var(--font-display);font-size:2.4rem;">?</span>`;
    }
    cpuEl.classList.add("thinking");
    document.getElementById("vs-display").style.display = "flex";
    showTrashTalk();

    setTimeout(() => {
        cpuEl.classList.remove("thinking");
        setWeaponSlot(cpuEl, cpuChoice);
        resolveRound(actualChoice, cpuChoice, p1Name, "CPU");
    }, 750);
}

function handleFriendPick(choice) {
    const s = GameState.session;
    const { p1Name, p2Name } = GameState.player;
    playClickSfx();
    if (s.friendPhase === 1) {
        s.p1Choice = choice;
        s.friendPhase = 2;
        document.getElementById("hand-buttons").style.visibility = "hidden";
        document.getElementById("friend-screen").style.display = "block";
        document.getElementById("friend-turn-label").textContent = `${p1Name} picked! Pass to ${p2Name}`;
        document.getElementById("subtitle").textContent = `${p2Name.toUpperCase()},`;
        const acc = document.getElementById("subtitle-accent");
        if (acc) acc.textContent = "YOUR TURN";
        setTimeout(() => {
            document.getElementById("friend-screen").style.display = "none";
            document.getElementById("hand-buttons").style.visibility = "visible";
            document.getElementById("friend-turn-label").textContent = `${p2Name}'s turn`;
        }, 1600);
    } else {
        s.gameActive = false;
        s.friendPhase = 1;
        setWeaponSlot(document.getElementById("player-pick"), s.p1Choice);
        setWeaponSlot(document.getElementById("cpu-pick"), choice);
        document.getElementById("vs-p1-label").textContent = p1Name;
        document.getElementById("vs-p2-label").textContent = p2Name;
        document.getElementById("vs-display").style.display = "flex";
        document.getElementById("subtitle").textContent = "CHOOSE YOUR";
        const acc = document.getElementById("subtitle-accent");
        if (acc) acc.textContent = "WEAPON";
        resolveRound(s.p1Choice, choice, p1Name, p2Name);
    }
}

function resolveRound(c1, c2, name1, name2) {
    saveRoundSnapshot(c1, c2);

    const s = GameState.session;
    const p = GameState.player;
    const pu = GameState.powerUps;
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
        s.streak++;
        s.currentScore++;
        if (pu.doubleActive) {
            s.currentScore++;
            pu.doubleActive = false;
            updateActiveBuffsUI();
        }
        if (s.opponent === "cpu") {
            GameState.level.wins++;
            checkPowerUp();
        }
        if (s.opponent === "cpu") {
            trackWeaponStat(c1, "win");
            if (s.currentScore > p.highScore) {
                p.highScore = s.currentScore;
                p.highScoreUser = p.p1Name;
                localStorage.setItem("rps_highscore", String(p.highScore));
                localStorage.setItem("rps_highscore_user", p.highScoreUser);
                document.getElementById("highscore").textContent = p.highScore;
                document.getElementById("highscore-user").textContent = `by ${p.highScoreUser}`;
            }
        }
        document.getElementById("current-score").textContent = s.currentScore;
        document.getElementById("streak").textContent = s.streak;

        if (s.gameMode === "bo5") {
            updateBo5("player");
        } else if (s.opponent === "friend") {
            document.getElementById("bo5-player").textContent = s.currentScore;
        }

        resultEl.textContent = `🎉 ${name1} wins! ${c1} beats ${c2}`;
        resultEl.classList.add("win");
        showStreakMessage(s.streak);
        playWinSound();
        addHistory(emojiMap[c1], emojiMap[c2], "win");
        bfWin();
        trackStoryProgress("win", c1);
        if (s.opponent === "cpu") {
            checkLevelUp();
            checkAchievements(s.currentScore);
        }
    } else {
        outcome = "lose";
        if (pu.shieldActive) {
            pu.shieldActive = false;
            updateActiveBuffsUI();
            outcome = "tie";
            document.getElementById("streak").textContent = s.streak;
            resultEl.textContent = "🛡️ Shield blocked the loss!";
            resultEl.className = "tie";
            playTieSfx();
            addHistory(emojiMap[c1], emojiMap[c2], "tie");
            bfTie();
            showPowerUpActive("🛡️ Shield blocked the loss!");
        } else if (checkStreakProtection("lose")) {
            document.getElementById("streak").textContent = s.streak;
            resultEl.textContent = "🛡️ Streak Protected!";
            resultEl.className = "tie";
            addHistory(emojiMap[c1], emojiMap[c2], "tie");
            bfTie();
        } else {
            s.streak = 0;
            document.getElementById("streak").textContent = "0";
            document.getElementById("streak-msg").textContent = "";
            resultEl.textContent = `😢 ${name2} wins! ${c2} beats ${c1}`;
            resultEl.classList.add("lose");
            playLoseSfx();
            addHistory(emojiMap[c1], emojiMap[c2], "lose");
            if (s.opponent === "cpu") trackWeaponStat(c1, "lose");
            bfLose();
            trackStoryProgress("lose", c1);

            if (s.opponent === "friend" && s.gameMode !== "bo5") {
                s.p2Score++;
                document.getElementById("bo5-cpu").textContent = s.p2Score;
            } else if (s.opponent === "cpu") {
                checkLevelDown();
            }

            if (s.gameMode === "bo5") updateBo5("cpu");
        }
    }

    // Audio & Visual feedback
    playWeaponSound(c1);
    flashButton(c1, outcome);
    if (outcome === "lose") triggerScreenShake();
    triggerRoundWipe();
    updateComboDisplay(s.streak);
    updateBgIntensity();
    if (outcome === "win" && s.streak >= 5) triggerVictoryLap();

    // Progression & Stats
    if (outcome === "win") offerStreakProtection();
    checkHotHand(c1, outcome);
    if (outcome === "win") awardXP(10 + s.streak, "Win");
    if (outcome === "tie") awardXP(2, "Tie");
    if (outcome === "lose") awardXP(1, "Played");

    updateWinRatio();
    checkPersonalBest();
    trackSessionOutcome(outcome);
    checkMilestones();

    if (s.sdActive && outcome === "lose") {
        s.gameActive = false;
        resultEl.textContent = "💀 Sudden Death! Game Over!";
        resultEl.className = "lose";
        s.sdActive = false;
        setTimeout(resetGame, 2500);
        return;
    }

    if (s.gameMode === "free" && outcome !== "tie") {
        saveMatchToHistory(outcome, s.currentScore, s.opponent === "friend" ? "vs Friend" : "Free Play");
    }
    if (outcome === "win") saveToWeeklyLeaderboard(p.p1Name, s.currentScore);

    if (s.opponent === "cpu" && s.gameMode !== "bo5") {
        setTimeout(() => { if (!s.isPaused) startTimer(); }, 1100);
    } else if (s.opponent === "friend" && s.gameMode !== "bo5") {
        setTimeout(() => {
            s.gameActive = true;
            setHandButtonsResolving(false);
        }, 1100);
    } else if (s.gameMode === "bo5") {
        const pScore = parseInt(document.getElementById("bo5-player").textContent, 10) || 0;
        const cScore = parseInt(document.getElementById("bo5-cpu").textContent, 10) || 0;
        if (pScore < 3 && cScore < 3) {
            setTimeout(() => {
                s.gameActive = true;
                setHandButtonsResolving(false);
            }, 1100);
        }
    }
}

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
        GameState.session.gameActive = false;
        const foeLabel = GameState.session.opponent === "friend" ? GameState.player.p2Name : "CPU";
        showVictoryScreen(pScore, cScore, foeLabel);
        saveMatchToHistory(pScore >= 3 ? "win" : "lose", pScore, "Best of 5");
        if (pScore >= 3) trackStoryProgress("bo5win");
    } else {
        roundEl.textContent = `Round ${totalRounds + 1} of 5`;
    }
}

function showStreakMessage(streak) {
    const el = document.getElementById("streak-msg");
    if (!el) return;
    if (streak >= 7) el.textContent = "🌟 LEGENDARY!";
    else if (streak >= 5) el.textContent = "👑 Unstoppable!";
    else if (streak >= 3) el.textContent = "🔥 On Fire!";
    else el.textContent = "";
}

function updateComboDisplay(streak) {
    const el = document.getElementById("combo-display");
    if (!el) return;
    if (streak >= 3) {
        el.style.display = "block";
        el.textContent = `x${streak} COMBO`;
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
    const stats = GameState.player.weaponStats;
    const total = Object.values(stats).reduce((s, v) => s + v.w + v.l + v.t, 0);
    if (total === 0) {
        wrap.style.display = "none";
        return;
    }
    const wins = Object.values(stats).reduce((s, v) => s + v.w, 0);
    const ties = Object.values(stats).reduce((s, v) => s + v.t, 0);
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

function addHistory(e1, e2, outcome) {
    const rh = GameState.session.roundHistory;
    rh.unshift({ e1, e2, outcome });
    if (rh.length > 5) rh.pop();
    renderHistory();
}

function renderHistory() {
    const list = document.getElementById("history-list");
    if (!list) return;
    const rh = GameState.session.roundHistory;
    if (!rh.length) {
        list.innerHTML = '<span class="history-empty">No rounds yet</span>';
        return;
    }
    list.innerHTML = rh.map(r =>
        `<div class="history-item ${r.outcome}"><span>${r.e1}</span><span class="h-vs">vs</span><span>${r.e2}</span><span class="h-badge">${r.outcome === "win" ? "W" : r.outcome === "lose" ? "L" : "T"}</span></div>`
    ).join("");
}

function saveRoundSnapshot(c1, c2) {
    const s = GameState.session;
    const p = GameState.player;
    const lvl = GameState.level;
    const bf = GameState.battlefield;

    s.lastRoundSnapshot = {
        streak: s.streak,
        currentScore: s.currentScore,
        p2Score: s.p2Score,
        roundHistory: s.roundHistory.map(r => ({ ...r })),
        levelWins: lvl.wins,
        levelLosses: lvl.losses,
        weaponStats: JSON.parse(JSON.stringify(p.weaponStats)),
        totalXP: p.totalXP,
        bfPlayerHP: bf.playerHP,
        bfCpuHP: bf.cpuHP,
        bo5Player: document.getElementById("bo5-player")?.textContent || "0",
        bo5Cpu: document.getElementById("bo5-cpu")?.textContent || "0",
        bo5Rounds: document.getElementById("bo5-rounds")?.textContent || "Free Play",
        sessionWins: s.wins,
        sessionLosses: s.losses,
        sessionTies: s.ties,
        hotHandWeapon: s.hotHandWeapon,
        hotHandCount: s.hotHandCount,
        lastShownPB: p.lastShownPB,
        c1,
        c2
    };
    const b = document.getElementById("undo-btn");
    if (b) b.style.display = "inline-block";
}

function undoLastRound() {
    const s = GameState.session;
    const p = GameState.player;
    const lvl = GameState.level;
    const bf = GameState.battlefield;
    if (!s.lastRoundSnapshot) return;
    const snap = s.lastRoundSnapshot;

    s.streak = snap.streak;
    s.currentScore = snap.currentScore;
    s.p2Score = snap.p2Score;
    s.roundHistory = snap.roundHistory;
    lvl.wins = snap.levelWins;
    lvl.losses = snap.levelLosses;
    p.weaponStats = snap.weaponStats;
    p.totalXP = snap.totalXP;
    bf.playerHP = snap.bfPlayerHP;
    bf.cpuHP = snap.bfCpuHP;
    s.wins = snap.sessionWins;
    s.losses = snap.sessionLosses;
    s.ties = snap.sessionTies;
    s.hotHandWeapon = snap.hotHandWeapon;
    s.hotHandCount = snap.hotHandCount;
    p.lastShownPB = snap.lastShownPB;

    localStorage.setItem(getUserDataKey("rps_weaponstats"), JSON.stringify(p.weaponStats));
    localStorage.setItem(getUserDataKey("rps_xp"), String(p.totalXP));
    localStorage.setItem("rps_levelwins", String(lvl.wins));
    localStorage.setItem("rps_levellosses", String(lvl.losses));

    document.getElementById("streak").textContent = String(s.streak);
    document.getElementById("current-score").textContent = String(s.currentScore);
    document.getElementById("bo5-player").textContent = snap.bo5Player;
    document.getElementById("bo5-cpu").textContent = snap.bo5Cpu;
    document.getElementById("bo5-rounds").textContent = snap.bo5Rounds;
    document.getElementById("result").textContent = "↩ Round undone!";
    document.getElementById("result").className = "tie";
    document.getElementById("vs-display").style.display = "none";

    renderBfArmy("bf-player-army", bf.playerHP, false);
    renderBfArmy("bf-cpu-army", bf.cpuHP, true);
    updateBfHP();
    renderHistory();
    updateLevelUI();
    updateXPBar();
    updateWinRatio();
    updateComboDisplay(s.streak);

    s.lastRoundSnapshot = null;
    const b = document.getElementById("undo-btn");
    if (b) b.style.display = "none";
    showToastElement("undo-toast", 2000);

    if (s.opponent === "cpu" && s.gameMode !== "bo5") startTimer();
    s.gameActive = true;
    setHandButtonsResolving(false);
    updateActiveBuffsUI();
}

function resetGame() {
    const s = GameState.session;
    if (s.currentScore > 0) saveToLeaderboard(GameState.player.p1Name, s.currentScore);
    s.streak = 0;
    s.currentScore = 0;
    s.p2Score = 0;
    s.roundHistory = [];
    s.friendPhase = 1;
    s.p1Choice = null;
    s.gameActive = true;
    s.lastRoundSnapshot = null;
    s.hotHandWeapon = null;
    s.hotHandCount = 0;
    s.streakProtectionActive = false;
    s.streakProtectionUsed = false;
    GameState.powerUps.peekActive = false;
    GameState.powerUps.peekChoice = null;
    updateActiveBuffsUI();

    document.getElementById("streak").textContent = "0";
    document.getElementById("current-score").textContent = "0";
    document.getElementById("result").textContent = "";
    document.getElementById("result").className = "";
    document.getElementById("streak-msg").textContent = "";
    document.getElementById("player-pick").innerHTML = "";
    document.getElementById("cpu-pick").innerHTML = "";
    document.getElementById("vs-display").style.display = "flex";
    document.getElementById("friend-screen").style.display = "none";
    document.getElementById("hand-buttons").style.pointerEvents = "auto";
    document.getElementById("hand-buttons").style.visibility = "visible";
    document.getElementById("subtitle").textContent = "CHOOSE YOUR";
    const subAcc = document.getElementById("subtitle-accent");
    if (subAcc) subAcc.textContent = "WEAPON";
    document.getElementById("bo5-player").textContent = "0";
    document.getElementById("bo5-cpu").textContent = "0";
    document.getElementById("bo5-rounds").textContent =
        s.gameMode === "bo5" ? "Round 1 of 5" : s.gameMode === "sudden-death" ? "💀 Sudden Death" : "Free Play";
    if (typeof syncPauseDock === "function") syncPauseDock();

    const undoBtn = document.getElementById("undo-btn");
    if (undoBtn) undoBtn.style.display = "none";
    const comboEl = document.getElementById("combo-display");
    if (comboEl) comboEl.style.display = "none";

    applyOpponentUI();
    renderHistory();
    initBattlefield();
    updateBgIntensity();
    updateActiveBuffsUI();
    setHandButtonsResolving(false);

    if (s.opponent === "cpu" && s.gameMode !== "bo5") startTimer();
    else stopTimer();
}
