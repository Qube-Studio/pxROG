// === audio.js ===
// 音频引擎：HTML5 Audio 直读本地音轨 → Web Audio 滤波管线（UI 打开/受击时低通“闷声”）
// + 纯合成的 8-bit 音效（无需任何音效文件）

let globalAudioCtx = null;

const AudioSystem = {
    masterBus: null, sfxBus: null, bgmBus: null, compressor: null, bgmFilter: null,
    tracks: {},            // key -> { el, src, gain }
    current: null,         // 当前曲目 key
    dmgFilterTimer: null, dmgFilterActive: false, uiMuffled: false,
    noiseBuf: null, voices: 0, last: {},
    config: { normalFreq: 20000, uiMuffleFreq: 650, uiFadeTime: 0.1, dmgMuffleFreq: 320, dmgDuration: 250, dmgFadeOut: 0.8 },
    TRACK_SRC: { bgm: 'assets/audio/bgm.mp3', boss: 'assets/audio/boss.mp3' },

    // 预加载音轨（不依赖 AudioContext，可在用户手势前调用）
    preload() {
        const ps = [];
        for (const key in this.TRACK_SRC) {
            if (this.tracks[key]) continue;
            const el = new Audio();
            el.preload = 'auto'; el.loop = true; el.src = this.TRACK_SRC[key];
            this.tracks[key] = { el, src: null, gain: null };
            ps.push(new Promise(res => {
                const done = () => res(key);
                el.addEventListener('canplaythrough', done, { once: true });
                el.addEventListener('error', done, { once: true });
                setTimeout(done, 4000);
            }));
        }
        return Promise.all(ps);
    },

    initGraph() {
        if (globalAudioCtx) return true;
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        try { globalAudioCtx = new AC({ latencyHint: 'interactive' }); } catch (e) { return false; }
        const ctx = globalAudioCtx;
        this.masterBus = ctx.createGain();
        this.sfxBus = ctx.createGain();
        this.bgmBus = ctx.createGain();
        this.bgmFilter = ctx.createBiquadFilter();
        this.bgmFilter.type = 'lowpass'; this.bgmFilter.frequency.value = this.config.normalFreq;
        this.compressor = ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -14; this.compressor.ratio.value = 6;
        this.sfxBus.connect(this.compressor); this.compressor.connect(this.masterBus);
        this.bgmBus.connect(this.bgmFilter); this.bgmFilter.connect(this.masterBus);
        this.masterBus.connect(ctx.destination);
        this.preload();
        for (const key in this.tracks) {
            const t = this.tracks[key];
            try {
                t.src = ctx.createMediaElementSource(t.el);
                t.gain = ctx.createGain(); t.gain.gain.value = 0;
                t.src.connect(t.gain); t.gain.connect(this.bgmBus);
            } catch (e) { console.warn('媒体流挂载受限', e); }
        }
        // 共享白噪声
        const len = ctx.sampleRate * 1;
        this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        this.applyVolumes();
        return true;
    },

    // 首次用户手势：恢复上下文，并“解锁”所有音轨（iOS 需要在手势内 play 过一次）
    unlock() {
        this.initGraph();
        if (!globalAudioCtx) return;
        if (globalAudioCtx.state === 'suspended') globalAudioCtx.resume().catch(() => {});
        if (this._unlocked) return;
        this._unlocked = true;
        for (const key in this.tracks) {
            const el = this.tracks[key].el;
            if (key === this.current) continue;
            const p = el.play();
            if (p && p.then) p.then(() => { if (this.current !== key) el.pause(); }).catch(() => {});
        }
    },

    applyVolumes() {
        if (!globalAudioCtx) return;
        const t = globalAudioCtx.currentTime;
        this.masterBus.gain.setTargetAtTime(config.volMaster, t, 0.05);
        this.bgmBus.gain.setTargetAtTime(config.volBgm * 0.85, t, 0.05);
        this.sfxBus.gain.setTargetAtTime(config.volSfx, t, 0.05);
    },

    bindEvents() {
        EventBus.on('UI_OPENED', () => this.setMuffle(true));
        EventBus.on('UI_CLOSED', () => this.setMuffle(false));
        EventBus.on('SYS_LEVEL_EXITED', () => this.fadeOutAll(0.6));
        EventBus.on('ENTITY_DAMAGED', d => { if (d.isPlayer) this.triggerDamageFilter(); });
    },

    playTrack(key, { restart = true, fade = 0.5 } = {}) {
        if (!this.initGraph()) return;
        if (globalAudioCtx.state === 'suspended') globalAudioCtx.resume().catch(() => {});
        const ctx = globalAudioCtx, t0 = ctx.currentTime;
        for (const k in this.tracks) {
            const tr = this.tracks[k];
            if (!tr.gain) continue;
            if (k === key) {
                if (restart) { try { tr.el.currentTime = 0; } catch (e) {} }
                tr.gain.gain.cancelScheduledValues(t0);
                tr.gain.gain.setValueAtTime(tr.gain.gain.value, t0);
                tr.gain.gain.linearRampToValueAtTime(1, t0 + Math.max(0.02, fade));
                const p = tr.el.play(); if (p && p.catch) p.catch(e => console.warn('音轨播放受阻', e));
            } else if (!tr.el.paused) {
                tr.gain.gain.cancelScheduledValues(t0);
                tr.gain.gain.setValueAtTime(tr.gain.gain.value, t0);
                tr.gain.gain.linearRampToValueAtTime(0, t0 + 0.6);
                const el = tr.el; setTimeout(() => { if (this.current !== k) el.pause(); }, 700);
            }
        }
        this.current = key;
        this.bgmFilter.frequency.cancelScheduledValues(t0);
        this.bgmFilter.frequency.setValueAtTime(this.uiMuffled ? this.config.uiMuffleFreq : this.config.normalFreq, t0);
    },
    // 音乐同步关卡：暂停 / 继续（保证谱面时间轴不漂移）
    pauseTrack() { const tr = this.tracks[this.current]; if (tr) tr.el.pause(); },
    resumeTrack() { const tr = this.tracks[this.current]; if (tr && tr.el.paused) { const p = tr.el.play(); if (p && p.catch) p.catch(() => {}); } },
    setLoop(loop) { const tr = this.tracks[this.current]; if (tr) tr.el.loop = loop; },
    getTrackTime() { const tr = this.tracks[this.current]; return tr ? tr.el.currentTime : 0; },
    isTrackPlaying() { const tr = this.tracks[this.current]; return !!(tr && !tr.el.paused && tr.el.readyState >= 2); },
    trackEnded() { const tr = this.tracks[this.current]; return !!(tr && tr.el.ended); },

    fadeOutAll(sec = 0.8) {
        if (!globalAudioCtx) return;
        const t0 = globalAudioCtx.currentTime;
        for (const k in this.tracks) {
            const tr = this.tracks[k]; if (!tr.gain) continue;
            tr.gain.gain.cancelScheduledValues(t0);
            tr.gain.gain.setValueAtTime(tr.gain.gain.value, t0);
            tr.gain.gain.linearRampToValueAtTime(0, t0 + sec);
            const el = tr.el; setTimeout(() => el.pause(), sec * 1000 + 80);
        }
        this.current = null;
    },

    setMuffle(on) {
        this.uiMuffled = on;
        if (!this.bgmFilter || !globalAudioCtx || this.dmgFilterActive) return;
        const t = globalAudioCtx.currentTime;
        this.bgmFilter.frequency.cancelScheduledValues(t);
        this.bgmFilter.frequency.setTargetAtTime(on ? this.config.uiMuffleFreq : this.config.normalFreq, t, this.config.uiFadeTime);
    },
    triggerDamageFilter() {
        if (!this.bgmFilter || !globalAudioCtx) return;
        this.dmgFilterActive = true;
        clearTimeout(this.dmgFilterTimer);
        const t = globalAudioCtx.currentTime;
        this.bgmFilter.frequency.cancelScheduledValues(t);
        this.bgmFilter.frequency.setValueAtTime(this.config.dmgMuffleFreq, t);
        this.dmgFilterTimer = setTimeout(() => {
            this.dmgFilterActive = false;
            this.bgmFilter.frequency.setTargetAtTime(this.uiMuffled ? this.config.uiMuffleFreq : this.config.normalFreq, globalAudioCtx.currentTime, this.config.dmgFadeOut);
        }, this.config.dmgDuration);
    },

    // ─────────── 8-bit 合成音效 ───────────
    _ok(name, minGap) {
        if (!globalAudioCtx || globalAudioCtx.state !== 'running' || config.volSfx <= 0) return false;
        const now = globalAudioCtx.currentTime;
        if (this.last[name] && now - this.last[name] < minGap) return false;
        if (this.voices > 28) return false;
        this.last[name] = now; return true;
    },
    _tone({ type = 'square', f0 = 440, f1 = null, dur = 0.1, vol = 0.1, at = 0, attack = 0.004 }) {
        const ctx = globalAudioCtx, t = ctx.currentTime + at;
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = type; o.frequency.setValueAtTime(f0, t);
        if (f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + attack);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(this.sfxBus);
        o.start(t); o.stop(t + dur + 0.02);
        this.voices++; o.onended = () => { this.voices--; o.disconnect(); g.disconnect(); };
    },
    _noise({ dur = 0.2, vol = 0.1, f0 = 3000, f1 = 300, q = 0.8, type = 'lowpass', at = 0 }) {
        const ctx = globalAudioCtx, t = ctx.currentTime + at;
        const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
        s.buffer = this.noiseBuf; s.playbackRate.value = 0.7 + Math.random() * 0.6;
        f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
        g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        s.connect(f); f.connect(g); g.connect(this.sfxBus);
        s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
        this.voices++; s.onended = () => { this.voices--; s.disconnect(); f.disconnect(); g.disconnect(); };
    },
    _ptStep: 0, _ptTime: 0,
    sfx(name, opt = {}) {
        switch (name) {
            case 'shoot': if (!this._ok(name, 0.075)) return; this._tone({ type: 'square', f0: 1320, f1: 520, dur: 0.045, vol: 0.022 }); break;
            case 'laser': if (!this._ok(name, 0.09)) return; this._tone({ type: 'sawtooth', f0: 180, f1: 140, dur: 0.08, vol: 0.03 }); break;
            case 'hit': if (!this._ok(name, 0.045)) return; this._noise({ dur: 0.03, vol: 0.05, f0: 5200, f1: 2600, type: 'bandpass', q: 1.2 }); break;
            case 'explodeS': if (!this._ok(name, 0.04)) return;
                this._noise({ dur: 0.2, vol: 0.16, f0: 2600, f1: 260 }); this._tone({ type: 'square', f0: 170, f1: 55, dur: 0.09, vol: 0.06 }); break;
            case 'explodeL': if (!this._ok(name, 0.12)) return;
                this._noise({ dur: 0.75, vol: 0.32, f0: 1900, f1: 90 }); this._tone({ type: 'sine', f0: 110, f1: 32, dur: 0.55, vol: 0.32 }); this._tone({ type: 'square', f0: 220, f1: 60, dur: 0.2, vol: 0.06 }); break;
            case 'playerHit': if (!this._ok(name, 0.12)) return;
                this._tone({ type: 'square', f0: 360, f1: 70, dur: 0.22, vol: 0.12 }); this._noise({ dur: 0.18, vol: 0.14, f0: 2200, f1: 200 }); break;
            case 'pickup': {
                if (!this._ok(name, 0.035)) return;
                const now = globalAudioCtx.currentTime;
                this._ptStep = (now - this._ptTime < 0.5) ? Math.min(this._ptStep + 1, 12) : 0; this._ptTime = now;
                const f = 880 * Math.pow(2, (this._ptStep % 13) / 12);
                this._tone({ type: 'triangle', f0: f, f1: f * 1.5, dur: 0.06, vol: 0.05 }); break; }
            case 'pickupHP': if (!this._ok(name, 0.1)) return;
                [523, 659, 784, 1046].forEach((f, i) => this._tone({ type: 'triangle', f0: f, dur: 0.07, vol: 0.07, at: i * 0.045 })); break;
            case 'pickupEnergy': if (!this._ok(name, 0.06)) return; this._tone({ type: 'sine', f0: 1100, f1: 2600, dur: 0.13, vol: 0.06 }); break;
            case 'skill': if (!this._ok(name, 0.2)) return;
                this._tone({ type: 'sawtooth', f0: 160, f1: 1400, dur: 0.45, vol: 0.09 }); this._noise({ dur: 0.5, vol: 0.12, f0: 400, f1: 6000, type: 'bandpass', q: 2 });
                [523, 784, 1046].forEach((f, i) => this._tone({ type: 'square', f0: f, dur: 0.18, vol: 0.05, at: 0.2 + i * 0.06 })); break;
            case 'skillReady': if (!this._ok(name, 0.5)) return;
                this._tone({ type: 'triangle', f0: 1046, dur: 0.09, vol: 0.07 }); this._tone({ type: 'triangle', f0: 1568, dur: 0.14, vol: 0.07, at: 0.08 }); break;
            case 'skillEnd': if (!this._ok(name, 0.3)) return; this._tone({ type: 'square', f0: 700, f1: 180, dur: 0.3, vol: 0.05 }); break;
            case 'buy': if (!this._ok(name, 0.08)) return;
                this._tone({ type: 'square', f0: 988, dur: 0.07, vol: 0.07 }); this._tone({ type: 'square', f0: 1319, dur: 0.16, vol: 0.07, at: 0.065 }); break;
            case 'deny': if (!this._ok(name, 0.12)) return;
                this._tone({ type: 'square', f0: 150, dur: 0.08, vol: 0.08 }); this._tone({ type: 'square', f0: 110, dur: 0.12, vol: 0.08, at: 0.08 }); break;
            case 'refresh': if (!this._ok(name, 0.1)) return; this._noise({ dur: 0.22, vol: 0.09, f0: 500, f1: 5000, type: 'bandpass', q: 3 }); this._tone({ type: 'triangle', f0: 600, f1: 1200, dur: 0.15, vol: 0.04 }); break;
            case 'click': if (!this._ok(name, 0.03)) return; this._tone({ type: 'square', f0: 1700, f1: 1200, dur: 0.025, vol: 0.035 }); break;
            case 'equip': if (!this._ok(name, 0.05)) return; this._tone({ type: 'square', f0: 520, f1: 1040, dur: 0.07, vol: 0.05 }); break;
            case 'unequip': if (!this._ok(name, 0.05)) return; this._tone({ type: 'square', f0: 900, f1: 400, dur: 0.07, vol: 0.04 }); break;
            case 'wave': if (!this._ok(name, 0.3)) return;
                this._tone({ type: 'triangle', f0: 660, dur: 0.1, vol: 0.07 }); this._tone({ type: 'triangle', f0: 990, dur: 0.18, vol: 0.07, at: 0.1 }); break;
            case 'rest': if (!this._ok(name, 0.3)) return;
                [784, 659, 523].forEach((f, i) => this._tone({ type: 'triangle', f0: f, dur: 0.12, vol: 0.05, at: i * 0.09 })); break;
            case 'warning': if (!this._ok(name, 1)) return;
                for (let i = 0; i < 6; i++) this._tone({ type: 'square', f0: i % 2 ? 330 : 440, dur: 0.22, vol: 0.06, at: i * 0.25, attack: 0.01 }); break;
            case 'bossPhase': if (!this._ok(name, 0.5)) return;
                this._tone({ type: 'sawtooth', f0: 900, f1: 60, dur: 0.9, vol: 0.12 }); this._noise({ dur: 0.9, vol: 0.2, f0: 3000, f1: 100 }); break;
            case 'bossLock': if (!this._ok(name, 0.5)) return;   // 锁血护盾展开
                this._tone({ type: 'square', f0: 220, f1: 880, dur: 0.16, vol: 0.07 });
                this._tone({ type: 'triangle', f0: 1760, f1: 1320, dur: 0.4, vol: 0.06, at: 0.14 });
                this._noise({ dur: 0.3, vol: 0.12, f0: 7000, f1: 1500, type: 'highpass', q: 0.5 }); break;
            case 'bossCharge': if (!this._ok(name, 1)) return;   // 转阶段蓄能
                this._tone({ type: 'sawtooth', f0: 70, f1: 560, dur: 1.15, vol: 0.05, attack: 0.4 });
                this._tone({ type: 'square', f0: 140, f1: 1120, dur: 1.15, vol: 0.02, attack: 0.5 }); break;
            case 'rainWarn': if (!this._ok(name, 0.8)) return;   // 废铁雨预警
                for (let i = 0; i < 3; i++) this._tone({ type: 'square', f0: 880, f1: 440, dur: 0.14, vol: 0.05, at: i * 0.18 }); break;
            case 'ram': if (!this._ok(name, 0.04)) return;
                this._tone({ type: 'sine', f0: 170, f1: 42, dur: 0.16, vol: 0.32 }); this._noise({ dur: 0.1, vol: 0.12, f0: 4000, f1: 800 }); break;
            case 'perfect': if (!this._ok(name, 0.05)) return;
                [1046, 1318, 1568].forEach((f, i) => this._tone({ type: 'square', f0: f, dur: 0.06, vol: 0.04, at: i * 0.035 })); break;
            case 'leak': if (!this._ok(name, 0.1)) return; this._tone({ type: 'square', f0: 220, f1: 110, dur: 0.12, vol: 0.06 }); break;
            case 'dodge': if (!this._ok(name, 0.1)) return; this._tone({ type: 'sine', f0: 2200, f1: 500, dur: 0.12, vol: 0.06 }); break;
            case 'combo': if (!this._ok(name, 0.2)) return;
                [659, 784, 988, 1318].forEach((f, i) => this._tone({ type: 'square', f0: f, dur: 0.07, vol: 0.045, at: i * 0.05 })); break;
            case 'victory': if (!this._ok(name, 1)) return;
                [523, 659, 784, 1046, 784, 1046].forEach((f, i) => this._tone({ type: 'square', f0: f, dur: i === 5 ? 0.5 : 0.12, vol: 0.07, at: i * 0.12 })); break;
            case 'defeat': if (!this._ok(name, 1)) return;
                [392, 330, 262, 196].forEach((f, i) => this._tone({ type: 'triangle', f0: f, f1: f * 0.97, dur: i === 3 ? 0.6 : 0.2, vol: 0.08, at: i * 0.2 })); break;
            // —— 武装 ——
            case 'rfa': if (!this._ok(name, 0.06)) return; this._noise({ dur: 0.035, vol: 0.05, f0: 3800, f1: 1400, type: 'bandpass', q: 2 }); this._tone({ type: 'square', f0: 760, f1: 380, dur: 0.03, vol: 0.016 }); break;
            case 'zap': if (!this._ok(name, 0.08)) return;
                this._tone({ type: 'sawtooth', f0: 2400, f1: 300, dur: 0.12, vol: 0.05 }); this._noise({ dur: 0.1, vol: 0.07, f0: 6000, f1: 2000, type: 'highpass', q: 0.7 }); break;
            case 'missile': if (!this._ok(name, 0.05)) return;
                this._noise({ dur: 0.35, vol: 0.09, f0: 900, f1: 3200, type: 'bandpass', q: 1.5 }); this._tone({ type: 'triangle', f0: 300, f1: 900, dur: 0.2, vol: 0.04 }); break;
            case 'rocket': if (!this._ok(name, 0.1)) return;
                for (let i = 0; i < 4; i++) this._noise({ dur: 0.16, vol: 0.09, f0: 1600, f1: 300, at: i * 0.035 });
                this._tone({ type: 'square', f0: 140, f1: 60, dur: 0.14, vol: 0.07 }); break;
            case 'railCharge': if (!this._ok(name, 0.1)) return; this._tone({ type: 'sine', f0: 300, f1: 2400, dur: 0.4, vol: 0.07, attack: 0.05 }); break;
            case 'rail': if (!this._ok(name, 0.08)) return;
                this._tone({ type: 'sawtooth', f0: 1800, f1: 90, dur: 0.35, vol: 0.12 }); this._noise({ dur: 0.4, vol: 0.18, f0: 7000, f1: 400, type: 'bandpass', q: 0.9 }); break;
            case 'well': if (!this._ok(name, 0.2)) return;
                this._tone({ type: 'sine', f0: 90, f1: 40, dur: 1.2, vol: 0.2, attack: 0.08 }); this._tone({ type: 'triangle', f0: 1200, f1: 180, dur: 0.5, vol: 0.05 }); break;
            case 'decoy': if (!this._ok(name, 0.2)) return;
                [1568, 1175, 1568, 2093].forEach((f, i) => this._tone({ type: 'sine', f0: f, dur: 0.07, vol: 0.05, at: i * 0.05 })); break;
            case 'intercept': if (!this._ok(name, 0.07)) return; this._tone({ type: 'square', f0: 2600, f1: 1800, dur: 0.035, vol: 0.025 }); break;
            case 'nukeArm': if (!this._ok(name, 0.3)) return;
                for (let i = 0; i < 4; i++) this._tone({ type: 'square', f0: 880, dur: 0.06, vol: 0.05, at: i * 0.12 }); break;
            case 'nuke': if (!this._ok(name, 0.4)) return;
                this._noise({ dur: 1.6, vol: 0.4, f0: 1400, f1: 40 }); this._tone({ type: 'sine', f0: 90, f1: 22, dur: 1.4, vol: 0.4 }); this._tone({ type: 'sawtooth', f0: 400, f1: 50, dur: 0.6, vol: 0.08 }); break;
            case 'graze': if (!this._ok(name, 0.09)) return; this._tone({ type: 'sine', f0: 3200, f1: 2400, dur: 0.04, vol: 0.03 }); break;
            case 'armor': if (!this._ok(name, 0.1)) return; this._tone({ type: 'square', f0: 620, f1: 300, dur: 0.08, vol: 0.06 }); this._noise({ dur: 0.08, vol: 0.08, f0: 5000, f1: 1500, type: 'bandpass', q: 3 }); break;
            case 'heartbeat': if (!this._ok(name, 0.6)) return;
                this._tone({ type: 'sine', f0: 70, f1: 45, dur: 0.12, vol: 0.18 }); this._tone({ type: 'sine', f0: 70, f1: 45, dur: 0.12, vol: 0.12, at: 0.16 }); break;
        }
    }
};
function sfx(name, opt) { try { AudioSystem.sfx(name, opt); } catch (e) {} }
