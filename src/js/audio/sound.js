// ==========================================================
// AUDIO: Web Audio Context, Background Music, Ambient & SFX
// ==========================================================

const AudioCtxClass = window.AudioContext || window.webkitAudioContext;
const audioCtx = AudioCtxClass ? new AudioCtxClass() : null;

function ensureAudioCtx() {
    if (audioCtx && audioCtx.state === "suspended") {
        audioCtx.resume().catch(() => {});
    }
}

function getVolumeScale() {
    if (GameState.settings.soundMuted) return 0;
    return Math.max(0, Math.min(1, GameState.settings.volumeLevel / 100));
}

// ── Background Music ─────────────────────────────────────
function startBgMusic() {
    const { audio, settings } = GameState;
    if (audio.bgMusicPlaying || settings.soundMuted || !audioCtx) return;
    ensureAudioCtx();
    stopLoginAmbient();
    audio.bgMusicPlaying = true;
    audio.bgGain = audioCtx.createGain();
    audio.bgGain.gain.setValueAtTime(0.18 * getVolumeScale(), audioCtx.currentTime);
    audio.bgGain.connect(audioCtx.destination);
    scheduleBgLoop();
}

function stopBgMusic() {
    const { audio } = GameState;
    audio.bgMusicPlaying = false;
    if (audio.bgLoopTimer) {
        clearTimeout(audio.bgLoopTimer);
        audio.bgLoopTimer = null;
    }
    audio.bgNodes.forEach(n => { try { n.stop(); } catch (e) {} });
    audio.bgNodes = [];
    if (audio.bgGain && audioCtx) {
        try {
            audio.bgGain.gain.setValueAtTime(0, audioCtx.currentTime);
            audio.bgGain.disconnect();
        } catch (e) {}
        audio.bgGain = null;
    }
}

function resumeBgMusic() {
    const loginOverlay = document.getElementById("login-overlay");
    const modePickOverlay = document.getElementById("mode-pick-overlay");
    const loginHidden = !loginOverlay || loginOverlay.style.display === "none";
    const pickHidden = !modePickOverlay || modePickOverlay.style.display === "none";
    if (!GameState.audio.bgMusicPlaying && !GameState.settings.soundMuted && loginHidden && pickHidden) {
        startBgMusic();
    }
}

function scheduleBgLoop() {
    const { audio } = GameState;
    if (!audio.bgMusicPlaying || !audioCtx || !audio.bgGain) return;
    const now = audioCtx.currentTime;
    const bpm = 85;
    const beat = 60 / bpm;
    const bar = beat * 4;

    [0, beat * 2].forEach(t => {
        const buf = audioCtx.createBuffer(1, Math.floor(audioCtx.sampleRate * 0.3), audioCtx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < data.length; i++) {
            data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 8);
        }
        const src = audioCtx.createBufferSource();
        src.buffer = buf;
        const g = audioCtx.createGain();
        g.gain.setValueAtTime(1.2, now + t);
        g.gain.exponentialRampToValueAtTime(0.001, now + t + 0.25);
        const f = audioCtx.createBiquadFilter();
        f.type = "lowpass";
        f.frequency.value = 120;
        src.connect(f);
        f.connect(g);
        g.connect(audio.bgGain);
        src.start(now + t);
        audio.bgNodes.push(src);
    });

    [0, beat * 0.5, beat, beat * 1.5, beat * 2, beat * 2.5, beat * 3, beat * 3.5].forEach(t => {
        const buf = audioCtx.createBuffer(1, Math.floor(audioCtx.sampleRate * 0.05), audioCtx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < data.length; i++) {
            data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 3);
        }
        const src = audioCtx.createBufferSource();
        src.buffer = buf;
        const g = audioCtx.createGain();
        g.gain.setValueAtTime(0.35, now + t);
        const f = audioCtx.createBiquadFilter();
        f.type = "highpass";
        f.frequency.value = 6000;
        src.connect(f);
        f.connect(g);
        g.connect(audio.bgGain);
        src.start(now + t);
        audio.bgNodes.push(src);
    });

    const melody = [523, 659, 784, 659, 880, 784, 1047, 880];
    melody.forEach((freq, i) => {
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        osc.type = "square";
        osc.frequency.setValueAtTime(freq, now + i * beat * 0.5);
        g.gain.setValueAtTime(0.12, now + i * beat * 0.5);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * beat * 0.5 + beat * 0.45);
        osc.connect(g);
        g.connect(audio.bgGain);
        osc.start(now + i * beat * 0.5);
        osc.stop(now + i * beat * 0.5 + beat * 0.45);
        audio.bgNodes.push(osc);
    });

    const bass = [130, 130, 164, 146];
    bass.forEach((freq, i) => {
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(freq, now + i * beat);
        g.gain.setValueAtTime(0.15, now + i * beat);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * beat + beat * 0.8);
        const f = audioCtx.createBiquadFilter();
        f.type = "lowpass";
        f.frequency.value = 400;
        osc.connect(f);
        f.connect(g);
        g.connect(audio.bgGain);
        osc.start(now + i * beat);
        osc.stop(now + i * beat + beat * 0.8);
        audio.bgNodes.push(osc);
    });

    audio.bgLoopTimer = setTimeout(() => {
        audio.bgNodes = [];
        scheduleBgLoop();
    }, bar * 1000 - 50);
}

// ── Login Ambient ─────────────────────────────────────────
function startLoginAmbient() {
    const { audio, settings } = GameState;
    if (audio.loginAmbientPlaying || settings.soundMuted || !audioCtx) return;
    ensureAudioCtx();
    stopBgMusic();
    audio.loginAmbientPlaying = true;
    scheduleAmbientLoop();
}

function stopLoginAmbient() {
    const { audio } = GameState;
    audio.loginAmbientPlaying = false;
    if (audio.ambientLoopTimer) {
        clearTimeout(audio.ambientLoopTimer);
        audio.ambientLoopTimer = null;
    }
    audio.loginAmbientNodes.forEach(n => { try { n.stop(); } catch (e) {} });
    audio.loginAmbientNodes = [];
}

function scheduleAmbientLoop() {
    const { audio } = GameState;
    if (!audio.loginAmbientPlaying || !audioCtx) return;
    const now = audioCtx.currentTime;
    const dur = 4.0;
    const scale = getVolumeScale();
    const chords = [[261, 329, 392], [293, 369, 440], [261, 329, 392], [246, 311, 369]];
    chords.forEach((chord, ci) => {
        chord.forEach(freq => {
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = "sine";
            osc.frequency.setValueAtTime(freq, now + ci * dur);
            gain.gain.setValueAtTime(0, now + ci * dur);
            gain.gain.linearRampToValueAtTime(0.06 * scale, now + ci * dur + 0.8);
            gain.gain.linearRampToValueAtTime(0.04 * scale, now + ci * dur + dur - 0.5);
            gain.gain.linearRampToValueAtTime(0, now + ci * dur + dur);
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.start(now + ci * dur);
            osc.stop(now + ci * dur + dur);
            audio.loginAmbientNodes.push(osc);
        });
    });
    audio.ambientLoopTimer = setTimeout(() => {
        audio.loginAmbientNodes = [];
        scheduleAmbientLoop();
    }, chords.length * dur * 1000 - 100);
}

// ── Synthesized SFX ───────────────────────────────────────
function playTone(freq, type, start, duration, gainVal = 0.4) {
    if (GameState.settings.soundMuted || !audioCtx) return;
    ensureAudioCtx();
    const scaled = Math.max(0.001, gainVal * getVolumeScale());
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime + start);
    gain.gain.setValueAtTime(scaled, audioCtx.currentTime + start);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + start + duration);
    osc.start(audioCtx.currentTime + start);
    osc.stop(audioCtx.currentTime + start + duration);
}

function playClickSfx() { playTone(520, "triangle", 0, 0.08, 0.22); }
function playLoseSfx()  { [330, 260, 196].forEach((f, i) => playTone(f, "sawtooth", i * 0.09, 0.2, 0.16)); }
function playTieSfx()   { [440, 440].forEach((f, i) => playTone(f, "sine", i * 0.11, 0.14, 0.2)); }

function playAchievementSound() {
    [523, 659, 784, 1047, 1319].forEach((f, i) => playTone(f, "sine", i * 0.1, 0.4, 0.35));
    setTimeout(() => [1047, 1319, 1568].forEach((f, i) => playTone(f, "sine", i * 0.08, 0.5, 0.3)), 600);
}

function playLevelUpSound() {
    [392, 494, 587, 784, 988].forEach((f, i) => playTone(f, "square", i * 0.07, 0.25, 0.2));
    setTimeout(() => playTone(1568, "sine", 0, 0.6, 0.3), 400);
}

function playWinSound() {
    [523, 659, 784].forEach((f, i) => playTone(f, "sine", i * 0.08, 0.25, 0.28));
    setTimeout(() => playTone(1047, "sine", 0, 0.4, 0.3), 280);
}

function playPauseSound()  { [440, 330].forEach((f, i) => playTone(f, "sine", i * 0.12, 0.2, 0.25)); }
function playResumeSound() { [330, 440, 550].forEach((f, i) => playTone(f, "sine", i * 0.1, 0.18, 0.25)); }

function playWeaponSound(choice) {
    if (GameState.settings.soundMuted || !audioCtx) return;
    ensureAudioCtx();
    const scale = getVolumeScale();
    if (choice === "rock") {
        const buf = audioCtx.createBuffer(1, Math.floor(audioCtx.sampleRate * 0.25), audioCtx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 4);
        const src = audioCtx.createBufferSource();
        src.buffer = buf;
        const g = audioCtx.createGain();
        g.gain.setValueAtTime(0.6 * scale, audioCtx.currentTime);
        const f = audioCtx.createBiquadFilter();
        f.type = "lowpass";
        f.frequency.value = 200;
        src.connect(f);
        f.connect(g);
        g.connect(audioCtx.destination);
        src.start();
    } else if (choice === "paper") {
        [800, 600, 400].forEach((freq, i) => {
            playTone(freq, "sawtooth", i * 0.04, 0.12, 0.08);
        });
    } else if (choice === "scissors") {
        [1200, 900].forEach((freq, i) => {
            playTone(freq, "square", i * 0.06, 0.08, 0.15);
        });
    }
}

function toggleSound() {
    GameState.settings.soundMuted = !GameState.settings.soundMuted;
    const muted = GameState.settings.soundMuted;
    localStorage.setItem("rps_muted", String(muted));
    const fab = document.getElementById("sound-fab");
    if (fab) {
        fab.textContent = muted ? "🔇" : "🔊";
        fab.classList.toggle("muted", muted);
        fab.setAttribute("aria-pressed", String(muted));
    }
    if (muted) {
        stopBgMusic();
        stopLoginAmbient();
    } else {
        resumeBgMusic();
    }
}
