// ==========================================================
// CORE: Game Constants, Tiers, Achievements, Story & Catalogs
// ==========================================================

const emojiMap = { rock: "✊", paper: "🖐️", scissors: "✌️" };
const choices  = ["rock", "paper", "scissors"];
const counters = { rock: "paper", paper: "scissors", scissors: "rock" };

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

/** Compute configuration for an infinite level index (0-based). */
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

const POWERUPS = [
    { id: "peek",   icon: "👁️", name: "Peek",        desc: "See CPU's pick early!" },
    { id: "shield", icon: "🛡️", name: "Shield",      desc: "Next loss doesn't count!" },
    { id: "double", icon: "⚡",  name: "Double Win",  desc: "Next win counts as 2!" },
    { id: "freeze", icon: "❄️", name: "Time Freeze", desc: "+5 seconds on the timer!" }
];

const MILESTONES = [10, 25, 50, 100, 250, 500, 1000];

const ACCENT_COLORS = ["#0078ff", "#00e676", "#ff5252", "#ffd700", "#ea80fc", "#ff9800", "#40c4ff", "#e040fb"];
const SOLDIER_SKINS = ["🧑‍⚔️", "🥷", "🦸", "🤴", "🧙", "🦊", "🐉", "🤖"];
const THEMES = ["default", "fire", "ice", "forest", "neon", "sunset", "ocean", "space"];
const THEME_ICONS = { default: "🎨", fire: "🔥", ice: "❄️", forest: "🌿", neon: "💡", sunset: "🌅", ocean: "🌊", space: "🚀" };
const AVATARS = ["👤", "🧑", "👨", "👩", "🧑‍🦱", "👨‍🦱", "👩‍🦱", "🧑‍🦰", "👨‍🦰", "👩‍🦰", "🧑‍🦳", "👨‍🦳", "👩‍🦳", "🧑‍🎓", "👨‍🎓", "👩‍🎓", "🧑‍💼", "👨‍💼", "👩‍💼", "🧑‍🔬", "👨‍🔬", "👩‍🔬", "🧑‍🎨", "👨‍🎨", "👩‍🎨", "🧑‍🚀", "👨‍🚀", "👩‍🚀"];

const TRASH_TALK = [
    "You can't beat me! 😤", "Is that all you've got? 🙄",
    "I've already calculated your move! 🤖", "Prepare to lose! 💀",
    "My circuits say you're going down! ⚡", "Too slow, human! 🏃",
    "I've beaten better players in my sleep! 😴", "Resistance is futile! 🤖",
    "Your pattern is so predictable! 🔮", "This is too easy! 😏",
    "I'm warming up... 🔥", "You sure you want to do this? 😈"
];
