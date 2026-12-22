// ==========================================================
// UI: Battlefield Army Strip, HP Bars, Animations & Trash Talk
// ==========================================================

function initBattlefield() {
    GameState.battlefield.playerHP = 5;
    GameState.battlefield.cpuHP = 5;
    renderBfArmy("bf-player-army", GameState.battlefield.playerHP, false);
    renderBfArmy("bf-cpu-army", GameState.battlefield.cpuHP, true);
    updateBfHP();
    const res = document.getElementById("bf-round-result");
    if (res) res.textContent = "";
    document.getElementById("bf-explosion")?.classList.remove("show");
}

function renderBfArmy(id, hp, isEnemy) {
    const el = document.getElementById(id);
    if (!el) return;
    const icon = isEnemy
        ? (GameState.session.opponent === "friend" ? "👤" : "🤖")
        : GameState.settings.soldierSkin;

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
    const { playerHP, cpuHP } = GameState.battlefield;
    document.getElementById("bf-player-hp").style.width = (playerHP / 5) * 100 + "%";
    document.getElementById("bf-cpu-hp").style.width = (cpuHP / 5) * 100 + "%";
    document.getElementById("bf-player-hp-label").textContent = `HP:${playerHP}`;
    document.getElementById("bf-cpu-hp-label").textContent = `HP:${cpuHP}`;
}

function bfWin() {
    if (GameState.battlefield.cpuHP > 0) GameState.battlefield.cpuHP--;
    triggerBfExplosion("💥", `⚔️ ${GameState.player.p1Name} struck!`);
    animateSoldierAttack("bf-player-army");
    renderBfArmy("bf-cpu-army", GameState.battlefield.cpuHP, true);
    updateBfHP();
    if (GameState.battlefield.cpuHP === 0) {
        setTimeout(() => {
            document.getElementById("bf-round-result").textContent = "🏆 Army victorious!";
            initBattlefield();
        }, 1400);
    }
}

function bfLose() {
    if (GameState.battlefield.playerHP > 0) GameState.battlefield.playerHP--;
    const foe = GameState.session.opponent === "friend" ? GameState.player.p2Name : "CPU";
    triggerBfExplosion("💣", `🤖 ${foe} struck!`);
    animateSoldierAttack("bf-cpu-army");
    renderBfArmy("bf-player-army", GameState.battlefield.playerHP, false);
    updateBfHP();
    if (GameState.battlefield.playerHP === 0) {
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

function showTrashTalk() {
    if (GameState.session.opponent !== "cpu") return;
    const side = document.getElementById("bf-cpu-side");
    if (!side) return;
    const msg = TRASH_TALK[Math.floor(Math.random() * TRASH_TALK.length)];
    const el = document.createElement("div");
    el.className = "trash-talk-bubble";
    el.textContent = msg;
    side.appendChild(el);
    setTimeout(() => el.remove(), 2200);
}
