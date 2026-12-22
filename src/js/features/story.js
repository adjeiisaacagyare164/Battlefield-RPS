// ==========================================================
// FEATURES: Story Mode Campaign, Chapters & Missions
// ==========================================================

function initStory() {
    const st = GameState.story;
    st.chapter = 0;
    st.mission = 0;
    for (let c = 0; c < STORY.length; c++) {
        for (let m = 0; m < STORY[c].missions.length; m++) {
            if (st.progress[STORY[c].missions[m].id]) {
                st.mission = m + 1;
                if (st.mission >= STORY[c].missions.length) {
                    st.chapter = c + 1;
                    st.mission = 0;
                } else {
                    st.chapter = c;
                }
            }
        }
    }
    if (st.chapter >= STORY.length) st.chapter = STORY.length - 1;
    st.missionProgress = 0;
    st.flawlessCount = 0;
    updateStoryHUD();
}

function currentMission() {
    const st = GameState.story;
    if (st.chapter >= STORY.length) return null;
    return STORY[st.chapter].missions[st.mission] || null;
}

function updateStoryHUD() {
    const hud = document.getElementById("story-hud");
    if (!hud) return;
    if (GameState.session.playMode !== "story") {
        hud.style.display = "none";
        return;
    }
    hud.style.display = "flex";
    const st = GameState.story;
    const ch = STORY[st.chapter];
    const ms = currentMission();
    if (!ch || !ms) {
        document.getElementById("story-hud-chapter").textContent = "🏆 All chapters complete!";
        document.getElementById("story-hud-mission").textContent = "";
        document.getElementById("story-hud-fill").style.width = "100%";
        return;
    }
    document.getElementById("story-hud-chapter").textContent = ch.title;
    document.getElementById("story-hud-mission").textContent = `📌 ${ms.title}: ${ms.desc}`;
    const pct = Math.min((st.missionProgress / ms.target) * 100, 100);
    document.getElementById("story-hud-fill").style.width = pct + "%";
}

function openStory() {
    const overlay = document.getElementById("story-overlay");
    const st = GameState.story;
    const ch = STORY[st.chapter];
    if (!ch || !overlay) return;
    document.getElementById("story-chapter-title").textContent = ch.title;
    document.getElementById("story-chapter-desc").textContent = ch.desc;
    const missionsEl = document.getElementById("story-missions");
    missionsEl.innerHTML = ch.missions.map((m, i) => {
        const done = !!st.progress[m.id];
        const current = i === st.mission && !done;
        return `<div class="story-mission-row ${done ? "sm-done" : current ? "sm-active" : "sm-locked"}">
            <span class="sm-icon">${done ? "✅" : current ? "▶️" : "🔒"}</span>
            <div class="sm-info">
                <div class="sm-title">${escapeHTML(m.title)}</div>
                <div class="sm-desc">${escapeHTML(m.desc)}</div>
                ${current ? `<div class="sm-prog">${st.missionProgress} / ${m.target}</div>` : ""}
            </div>
        </div>`;
    }).join("");
    overlay.style.display = "flex";
}

function closeStory() {
    document.getElementById("story-overlay").style.display = "none";
}

function trackStoryProgress(outcome, choice) {
    if (GameState.session.playMode !== "story") return;
    const ms = currentMission();
    if (!ms) return;
    const st = GameState.story;

    if (outcome === "win") {
        st.flawlessCount++;
        if (ms.type === "wins") st.missionProgress++;
        if (ms.type === "streak") st.missionProgress = Math.max(st.missionProgress, GameState.session.streak);
        if (ms.type === "flawless") st.missionProgress = st.flawlessCount;
        if (ms.type === "weapon" && choice === ms.weapon) st.missionProgress++;
    }
    if (outcome === "lose") {
        st.flawlessCount = 0;
        if (ms.type === "flawless") st.missionProgress = 0;
    }
    if (outcome === "bo5win" && ms.type === "bo5win") st.missionProgress++;

    if (st.missionProgress >= ms.target) completeMission(ms);
    else updateStoryHUD();
}

function completeMission(ms) {
    const st = GameState.story;
    st.progress[ms.id] = true;
    localStorage.setItem("rps_story", JSON.stringify(st.progress));
    st.missionProgress = 0;
    st.flawlessCount = 0;

    showBanner({
        icon: "📌",
        sub: "Mission Complete!",
        name: ms.title,
        extraClass: "levelup-big",
        duration: 3500
    });
    playAchievementSound();
    spawnMegaConfetti();
    flashScreen("#ffd700");
    setTimeout(() => resumeBgMusic(), 3500);

    st.mission++;
    if (st.mission >= STORY[st.chapter].missions.length) {
        st.chapter++;
        st.mission = 0;
        if (st.chapter < STORY.length) {
            setTimeout(() => openStory(), 3800);
        }
    }
    updateStoryHUD();
}
