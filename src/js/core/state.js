// ==========================================================
// CORE: Centralized Application State (inspectable via window.GameState)
// ==========================================================

function createEmptyWeaponStats() {
    return {
        rock:     { w: 0, l: 0, t: 0 },
        paper:    { w: 0, l: 0, t: 0 },
        scissors: { w: 0, l: 0, t: 0 }
    };
}

const initialHighScore = parseInt(localStorage.getItem("rps_highscore"), 10) || 0;
const parsedVolume = parseInt(localStorage.getItem("rps_volume") || "70", 10);
const rawLeaderboard = safeParseJSON(localStorage.getItem("rps_leaderboard"), []);
const rawStoryProgress = safeParseJSON(localStorage.getItem("rps_story"), {});

window.GameState = {
    player: {
        p1Name: "Player 1",
        p2Name: "Player 2",
        highScore: initialHighScore,
        highScoreUser: localStorage.getItem("rps_highscore_user") || "",
        lastShownPB: initialHighScore,
        totalXP: 0,
        unlockedAchievements: [],
        weaponStats: createEmptyWeaponStats(),
        matchHistory: [],
        storyMatchHistory: [],
        shownMilestones: []
    },
    level: {
        index: parseInt(localStorage.getItem("rps_level"), 10) || 0,
        wins: parseInt(localStorage.getItem("rps_levelwins"), 10) || 0,
        losses: parseInt(localStorage.getItem("rps_levellosses"), 10) || 0
    },
    session: {
        playMode: "guest", // "guest" | "story"
        gameMode: "free",  // "free" | "bo5" | "sudden-death"
        opponent: "cpu",   // "cpu" | "friend"
        streak: 0,
        currentScore: 0,
        p2Score: 0,
        roundHistory: [],
        playerHistory: [],
        gameActive: true,
        isPaused: false,
        friendPhase: 1,
        p1Choice: null,
        sdActive: false,
        lastRoundSnapshot: null,
        startTime: Date.now(),
        wins: 0,
        losses: 0,
        ties: 0,
        hotHandWeapon: null,
        hotHandCount: 0,
        streakProtectionActive: false,
        streakProtectionUsed: false,
        pendingAction: null
    },
    timer: {
        interval: null,
        timeLeft: 30
    },
    battlefield: {
        playerHP: 5,
        cpuHP: 5
    },
    powerUps: {
        activeOffer: null,
        winsCount: 0,
        shieldActive: false,
        doubleActive: false,
        peekActive: false
    },
    story: {
        progress: (typeof rawStoryProgress === "object" && !Array.isArray(rawStoryProgress)) ? rawStoryProgress : {},
        chapter: 0,
        mission: 0,
        missionProgress: 0,
        flawlessCount: 0
    },
    settings: {
        soundMuted: safeParseJSON(localStorage.getItem("rps_muted"), false) === true,
        volumeLevel: isNaN(parsedVolume) ? 70 : parsedVolume,
        timerSpeed: localStorage.getItem("rps_timerspeed") || "normal",
        cpuDiffOverride: localStorage.getItem("rps_cpudiff") || "auto",
        accentColor: localStorage.getItem("rps_accent") || "#0078ff",
        soldierSkin: localStorage.getItem("rps_skin") || "🧑‍⚔️",
        playerAvatar: localStorage.getItem("rps_avatar") || "👤",
        currentTheme: localStorage.getItem("rps_theme") || "default",
        reducedMotion: safeParseJSON(localStorage.getItem("rps_reducedmotion"), false) === true,
        highContrast: safeParseJSON(localStorage.getItem("rps_highcontrast"), false) === true,
        lightTheme: safeParseJSON(localStorage.getItem("rps_lighttheme"), false) === true,
        fontSize: localStorage.getItem("rps_fontsize") || "medium"
    },
    audio: {
        bgMusicPlaying: false,
        bgNodes: [],
        bgGain: null,
        bgLoopTimer: null,
        loginAmbientNodes: [],
        loginAmbientPlaying: false,
        ambientLoopTimer: null
    },
    gamepad: {
        interval: null,
        lastButtons: {}
    },
    leaderboard: Array.isArray(rawLeaderboard) ? rawLeaderboard : []
};

/** Build a per-user localStorage key scoped by Player 1's name. */
function getUserDataKey(baseKey) {
    return `${baseKey}_${GameState.player.p1Name || "guest"}`;
}
