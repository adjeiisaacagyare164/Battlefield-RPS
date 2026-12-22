// ==========================================================
// GAME: Fair CPU AI Move Selection (uses only past moves)
// ==========================================================

function getCpuChoice() {
    const override = GameState.settings.cpuDiffOverride;
    let mode = override !== "auto" ? override : LEVELS[GameState.level.index].cpuMode;
    if (mode === "easy") mode = "random";
    if (mode === "medium") mode = "slight";
    if (mode === "hard") mode = "smart";

    const history = GameState.session.playerHistory;

    if (mode === "random") return choices[Math.floor(Math.random() * 3)];
    if (mode === "slight") {
        if (history.length > 0 && Math.random() < 0.4) {
            return counters[history[history.length - 1]];
        }
        return choices[Math.floor(Math.random() * 3)];
    }
    if (mode === "smart") {
        if (history.length >= 3) {
            const freq = {};
            history.forEach(m => { freq[m] = (freq[m] || 0) + 1; });
            const mostUsed = Object.keys(freq).reduce((a, b) => (freq[a] > freq[b] ? a : b));
            if (Math.random() < 0.65) return counters[mostUsed];
        }
        return choices[Math.floor(Math.random() * 3)];
    }
    if (mode === "predict") {
        if (history.length >= 2) {
            const last = history[history.length - 1];
            if (Math.random() < 0.80) return counters[last];
        }
        return choices[Math.floor(Math.random() * 3)];
    }
    return choices[Math.floor(Math.random() * 3)];
}
