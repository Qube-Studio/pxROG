// === audio.js ===
// 音频引擎
//  · 音乐：HTML5 Audio 直读本地音轨 → Web Audio 滤波管线（UI 打开 / 受击时低通“闷声”）
//  · 音效：真实录音分层制作的音效图集 assets/audio/sfx.mp3（CC0 素材，生成脚本见 tools/build_sfx.py）。
//    按发声位置做立体声声像，战斗音效过一个小房间混响，界面音效保持干声。
//    图集加载失败时自动退回合成音效。

let globalAudioCtx = null;
// 由 tools/build_sfx.py 自动写入：图集定位脉冲位置 + 每个音效的 [起点, 时长] 列表（多个 = 随机变体）
const SFX_SPRITE = /*SFXMAP*/{"marker":0.05,"clips":{"shoot":[[0.2,0.07],[0.36,0.07],[0.52,0.07]],"rfa":[[0.68,0.08],[0.85,0.08],[1.02,0.08]],"laser":[[1.19,0.15]],"hit":[[1.43,0.081],[1.601,0.081],[1.772,0.081]],"explodeS":[[1.943,0.5628],[2.5958,0.5285],[3.2143,0.4983]],"explodeL":[[3.8026,1.6611]],"playerHit":[[5.5537,0.2915]],"armor":[[5.9352,0.3959]],"pickup":[[6.4211,0.1021]],"coinBig":[[6.6132,1.125]],"pickupHP":[[7.8282,0.4872]],"pickupEnergy":[[8.4053,0.5238]],"skill":[[9.0191,1.2701]],"skillReady":[[10.3792,0.4387]],"skillEnd":[[10.9079,0.8747]],"buy":[[11.8726,0.9115]],"deny":[[12.8741,0.3495]],"refresh":[[13.3136,0.398]],"click":[[13.8016,0.017]],"equip":[[13.9086,0.1892]],"unequip":[[14.1878,0.1318]],"wave":[[14.4096,0.7503]],"rest":[[15.2499,1.9081]],"warning":[[17.248,1.874]],"rainWarn":[[19.2121,0.825]],"bossPhase":[[20.1271,2.0908]],"bossLock":[[22.3079,1.6603]],"bossCharge":[[24.0582,1.3554]],"ram":[[25.5036,0.3698]],"perfect":[[25.9634,0.5501]],"leak":[[26.6034,0.3127]],"dodge":[[27.0062,0.25]],"graze":[[27.3462,0.1939]],"combo":[[27.6301,0.5427]],"victory":[[28.2628,2.612]],"defeat":[[30.9649,2.0536]],"zap":[[33.1084,0.3098]],"arc":[[33.5082,0.1312],[33.7294,0.1312]],"missile":[[33.9505,0.55]],"rocket":[[34.5905,0.3787]],"railCharge":[[35.0592,0.5996]],"rail":[[35.7488,1.0446]],"well":[[36.8834,1.6677]],"decoy":[[38.6411,0.8]],"intercept":[[39.5311,0.0541]],"nukeArm":[[39.6752,0.48]],"nuke":[[40.2452,4.5678]],"heartbeat":[[44.903,0.5867]],"shotgun":[[45.5797,0.4519],[46.1216,0.452]],"cannon":[[46.6636,0.5238],[47.2774,0.5237]],"flak":[[47.8911,0.26],[48.2411,0.26]],"flame":[[48.5911,0.4]],"beam":[[49.0811,0.32]],"mine":[[49.4911,0.1415]],"emp":[[49.7226,0.9818]],"slow":[[50.7944,2.2674]],"orbitLock":[[53.1518,0.9979]],"orbitHit":[[54.2397,1.6621]],"blade":[[55.9918,0.2005]],"charge":[[56.2823,0.7453]],"launch":[[57.1176,0.4385]],"draft":[[57.6461,1.262]],"pick":[[58.9981,0.5388]],"synergy":[[59.6269,1.6928]],"rare":[[61.4096,1.1016]],"sectorClear":[[62.6013,2.4921]],"shieldHit":[[65.1834,0.2194],[65.4928,0.2185]],"enemyCharge":[[65.8012,0.6]],"enemyShot":[[66.4912,0.2053]],"split":[[66.7866,0.3946]],"heal":[[67.2712,0.5855]],"cloak":[[67.9467,0.6879]],"spawn":[[68.7246,0.28]],"gate":[[69.0946,0.4985]]}}/*ENDSFXMAP*/;

// 播放参数：gap 同名最小间隔(秒)、vol 音量、jit 随机变调幅度、max 同时发声上限、ui 走界面总线（无混响、不受声像影响）
const SFX_DEF = {
    shoot: { gap: 0.07, vol: 0.6, jit: 0.04, max: 3 }, rfa: { gap: 0.055, vol: 0.55, jit: 0.05, max: 3 },
    laser: { gap: 0.09, vol: 0.55, jit: 0.02, max: 2 }, hit: { gap: 0.04, vol: 0.5, jit: 0.08, max: 4 },
    explodeS: { gap: 0.035, vol: 0.8, jit: 0.07, max: 5 }, explodeL: { gap: 0.1, vol: 1, jit: 0.04, max: 2 },
    playerHit: { gap: 0.12, vol: 0.9 }, armor: { gap: 0.1, vol: 0.8, jit: 0.04 },
    pickup: { gap: 0.035, vol: 0.55, max: 4 }, coinBig: { gap: 0.2, vol: 0.8 },
    pickupHP: { gap: 0.1, vol: 0.8 }, pickupEnergy: { gap: 0.06, vol: 0.7, jit: 0.05 },
    skill: { gap: 0.2, vol: 1 }, skillReady: { gap: 0.5, vol: 0.8, ui: true }, skillEnd: { gap: 0.3, vol: 0.7 },
    buy: { gap: 0.08, vol: 0.85, ui: true }, deny: { gap: 0.12, vol: 0.8, ui: true }, refresh: { gap: 0.1, vol: 0.8, ui: true },
    click: { gap: 0.03, vol: 0.7, ui: true, jit: 0.03 }, equip: { gap: 0.05, vol: 0.8, ui: true }, unequip: { gap: 0.05, vol: 0.75, ui: true },
    wave: { gap: 0.3, vol: 0.8 }, rest: { gap: 0.3, vol: 0.7 }, warning: { gap: 1, vol: 0.85, ui: true },
    rainWarn: { gap: 0.8, vol: 0.75 }, bossPhase: { gap: 0.5, vol: 1 }, bossLock: { gap: 0.5, vol: 1 }, bossCharge: { gap: 1, vol: 0.85 },
    ram: { gap: 0.04, vol: 0.9, jit: 0.06, max: 3 }, perfect: { gap: 0.05, vol: 0.75 }, leak: { gap: 0.1, vol: 0.75 },
    dodge: { gap: 0.1, vol: 0.7 }, graze: { gap: 0.09, vol: 0.55, jit: 0.1, max: 2 }, combo: { gap: 0.2, vol: 0.75 },
    victory: { gap: 1, vol: 0.9, ui: true }, defeat: { gap: 1, vol: 0.9, ui: true },
    zap: { gap: 0.08, vol: 0.7, jit: 0.06, max: 3 }, arc: { gap: 0.06, vol: 0.6, jit: 0.08, max: 3 },
    missile: { gap: 0.05, vol: 0.7, jit: 0.06, max: 3 }, rocket: { gap: 0.1, vol: 0.85 },
    railCharge: { gap: 0.1, vol: 0.8 }, rail: { gap: 0.08, vol: 0.95 }, well: { gap: 0.2, vol: 0.9 },
    decoy: { gap: 0.2, vol: 0.75 }, intercept: { gap: 0.07, vol: 0.55, jit: 0.1, max: 3 },
    nukeArm: { gap: 0.3, vol: 0.75 }, nuke: { gap: 0.4, vol: 1 }, heartbeat: { gap: 0.6, vol: 0.8, ui: true },
    shotgun: { gap: 0.12, vol: 0.75, jit: 0.04, max: 2 }, cannon: { gap: 0.12, vol: 0.75, jit: 0.04, max: 2 },
    flak: { gap: 0.05, vol: 0.65, jit: 0.07, max: 4 }, flame: { gap: 0.18, vol: 0.55, jit: 0.05, max: 2 },
    beam: { gap: 0.14, vol: 0.5, jit: 0.03, max: 2 }, mine: { gap: 0.08, vol: 0.7, jit: 0.06 },
    emp: { gap: 0.3, vol: 0.95 }, slow: { gap: 0.4, vol: 0.85 }, orbitLock: { gap: 0.3, vol: 0.75 }, orbitHit: { gap: 0.15, vol: 1 },
    blade: { gap: 0.12, vol: 0.5, jit: 0.08, max: 3 }, charge: { gap: 0.15, vol: 0.7 }, launch: { gap: 0.1, vol: 0.65, jit: 0.06 },
    draft: { gap: 0.5, vol: 0.8, ui: true }, pick: { gap: 0.1, vol: 0.85, ui: true }, synergy: { gap: 0.4, vol: 0.85, ui: true },
    rare: { gap: 0.3, vol: 0.8, ui: true }, sectorClear: { gap: 1, vol: 0.85, ui: true },
    shieldHit: { gap: 0.06, vol: 0.45, jit: 0.08, max: 3 }, enemyCharge: { gap: 0.15, vol: 0.55 }, enemyShot: { gap: 0.08, vol: 0.5, jit: 0.08, max: 3 },
    split: { gap: 0.06, vol: 0.65, jit: 0.08 }, heal: { gap: 0.3, vol: 0.5 }, cloak: { gap: 0.2, vol: 0.55 },
    spawn: { gap: 0.15, vol: 0.6 }, gate: { gap: 0.3, vol: 0.5 }
};

const AudioSystem = {
    masterBus: null, sfxBus: null, uiBus: null, bgmBus: null, compressor: null, bgmFilter: null, reverb: null,
    tracks: {},            // key -> { el, src, gain }
    current: null,         // 当前曲目 key
    dmgFilterTimer: null, dmgFilterActive: false, uiMuffled: false,
    noiseBuf: null, voices: 0, last: {}, active: {},
    sprite: null, spriteOffset: 0, spriteRaw: null, spriteLoading: null, lastVariant: {},
    config: { normalFreq: 20000, uiMuffleFreq: 650, uiFadeTime: 0.1, dmgMuffleFreq: 320, dmgDuration: 250, dmgFadeOut: 0.8, reverbWet: 0.16 },
    TRACK_SRC: { bgm: 'assets/audio/bgm.mp3', boss: 'assets/audio/boss.mp3' },
    SFX_SRC: 'assets/audio/sfx.mp3',

    // 预加载音轨与音效图集（不依赖 AudioContext，可在用户手势前调用）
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
        ps.push(this.loadSprite());
        return Promise.all(ps);
    },

    // 下载并解码音效图集。解码用离线上下文，用户手势前就能完成；AudioBuffer 可以跨上下文使用。
    loadSprite() {
        if (this.spriteLoading) return this.spriteLoading;
        if (!Object.keys(SFX_SPRITE.clips).length || typeof fetch !== 'function') return Promise.resolve();
        const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
        this.spriteLoading = fetch(this.SFX_SRC).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })
            .then(ab => {
                const ctx = globalAudioCtx || (OAC ? new OAC(1, 2, 44100) : null);
                if (!ctx) throw new Error('no audio context');
                return new Promise((res, rej) => { const p = ctx.decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); });
            })
            .then(buf => {
                // 用开头的定位脉冲校正编解码器延迟
                const d = buf.getChannelData(0), lim = Math.min(d.length, Math.floor(buf.sampleRate * 0.16));
                let mi = 0, mv = 0;
                for (let i = 0; i < lim; i++) { const v = Math.abs(d[i]); if (v > mv) { mv = v; mi = i; } }
                this.spriteOffset = mv > 0.3 ? mi / buf.sampleRate - SFX_SPRITE.marker : 0;
                this.sprite = buf;
            })
            .catch(e => { console.warn('音效图集加载失败，改用合成音效', e); this.sprite = null; });
        return this.spriteLoading;
    },

    initGraph() {
        if (globalAudioCtx) return true;
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        try { globalAudioCtx = new AC({ latencyHint: 'interactive' }); } catch (e) { return false; }
        const ctx = globalAudioCtx;
        this.masterBus = ctx.createGain();
        this.sfxBus = ctx.createGain();
        this.uiBus = ctx.createGain();
        this.bgmBus = ctx.createGain();
        this.bgmFilter = ctx.createBiquadFilter();
        this.bgmFilter.type = 'lowpass'; this.bgmFilter.frequency.value = this.config.normalFreq;
        this.compressor = ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -16; this.compressor.knee.value = 8; this.compressor.ratio.value = 5;
        this.compressor.attack.value = 0.003; this.compressor.release.value = 0.18;
        // 战斗音效：干声 + 小房间混响
        this.sfxBus.connect(this.compressor);
        try {
            this.reverb = ctx.createConvolver();
            this.reverb.buffer = this.makeImpulse(ctx, 1.3, 2.6);
            const send = ctx.createGain(); send.gain.value = this.config.reverbWet;
            this.sfxBus.connect(send); send.connect(this.reverb); this.reverb.connect(this.compressor);
        } catch (e) { this.reverb = null; }
        this.uiBus.connect(this.compressor);
        this.compressor.connect(this.masterBus);
        this.bgmBus.connect(this.bgmFilter); this.bgmFilter.connect(this.masterBus);
        this.masterBus.connect(ctx.destination);
        this.preload();
        for (const key in this.tracks) {
            const t = this.tracks[key];
            try {
                t.src = ctx.createMediaElementSource(t.el);
                t.gain = ctx.createGain(); t.gain.gain.value = 0;
                t.src.connect(t.gain); t.gain.connect(this.bgmBus);
            } catch (e) { console.warn('媒体流挂载受限，音乐改为直接播放', e); t.src = null; t.gain = null; }
        }
        // 合成音效备用的白噪声
        const len = ctx.sampleRate * 1;
        this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        this.applyVolumes();
        return true;
    },

    // 程序生成的立体声房间脉冲响应：早期反射 + 指数衰减的去相关噪声，高频随时间变暗
    makeImpulse(ctx, sec, decay) {
        const sr = ctx.sampleRate, n = Math.floor(sr * sec), buf = ctx.createBuffer(2, n, sr);
        for (let c = 0; c < 2; c++) {
            const d = buf.getChannelData(c);
            let lp = 0;
            for (let i = 0; i < n; i++) {
                const t = i / n, k = 0.35 + 0.6 * t;            // 越往后越暗
                lp += (Math.random() * 2 - 1 - lp) * (1 - k);
                d[i] = lp * Math.pow(1 - t, decay);
            }
            for (let r = 0; r < 6; r++) { const at = Math.floor(sr * (0.007 + Math.random() * 0.04)); if (at < n) d[at] += (Math.random() < 0.5 ? -1 : 1) * (0.5 - r * 0.06); }
        }
        return buf;
    },

    // 首次用户手势：恢复上下文，并“解锁”所有音轨（iOS 需要在手势内 play 过一次）
    unlock() {
        this.initGraph();
        if (!globalAudioCtx) return;
        if (globalAudioCtx.state !== 'running' && !document.hidden) globalAudioCtx.resume().catch(() => {});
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
        this.uiBus.gain.setTargetAtTime(config.volSfx, t, 0.05);
        for (const k in this.tracks) { const tr = this.tracks[k]; if (!tr.gain) tr.el.volume = Math.max(0, Math.min(1, config.volMaster * config.volBgm * 0.85)); }
    },

    bindEvents() {
        EventBus.on('UI_OPENED', () => this.setMuffle(true));
        EventBus.on('UI_CLOSED', () => this.setMuffle(false));
        EventBus.on('SYS_LEVEL_EXITED', () => this.fadeOutAll(0.6));
        EventBus.on('ENTITY_DAMAGED', d => { if (d.isPlayer) this.triggerDamageFilter(); });
        // 切到后台：整个音频上下文挂起（音乐和音效一起静音），回到前台再恢复
        document.addEventListener('visibilitychange', () => {
            if (!globalAudioCtx) return;
            if (document.hidden) globalAudioCtx.suspend().catch(() => {});
            else if (this._unlocked) globalAudioCtx.resume().catch(() => {});
        });
    },

    _ramp(tr, to, sec) {
        if (tr.gain) {
            const t0 = globalAudioCtx.currentTime;
            tr.gain.gain.cancelScheduledValues(t0);
            tr.gain.gain.setValueAtTime(tr.gain.gain.value, t0);
            tr.gain.gain.linearRampToValueAtTime(to, t0 + Math.max(0.02, sec));
        } else {
            tr.el.volume = to > 0 ? Math.max(0, Math.min(1, config.volMaster * config.volBgm * 0.85)) : 0;
        }
    },

    playTrack(key, { restart = true, fade = 0.5 } = {}) {
        if (!this.initGraph()) return;
        if (globalAudioCtx.state !== 'running' && !document.hidden) globalAudioCtx.resume().catch(() => {});
        for (const k in this.tracks) {
            const tr = this.tracks[k];
            if (k === key) {
                if (restart) { try { tr.el.currentTime = 0; } catch (e) {} }
                this._ramp(tr, 1, fade);
                const p = tr.el.play(); if (p && p.catch) p.catch(e => console.warn('音轨播放受阻', e));
            } else if (!tr.el.paused) {
                this._ramp(tr, 0, 0.6);
                const el = tr.el; setTimeout(() => { if (this.current !== k) el.pause(); }, 700);
            }
        }
        this.current = key;
        if (this.bgmFilter) {
            const t0 = globalAudioCtx.currentTime;
            this.bgmFilter.frequency.cancelScheduledValues(t0);
            this.bgmFilter.frequency.setValueAtTime(this.uiMuffled ? this.config.uiMuffleFreq : this.config.normalFreq, t0);
        }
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
        for (const k in this.tracks) {
            const tr = this.tracks[k];
            if (tr.el.paused) continue;
            this._ramp(tr, 0, sec);
            // 淡出期间如果这首又被重新播放（快速重开 / 回标题），就不要再把它暂停
            const el = tr.el; setTimeout(() => { if (this.current !== k) el.pause(); }, sec * 1000 + 80);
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

    // ─────────── 录音音效 ───────────
    _ok(name, minGap) {
        if (!globalAudioCtx || globalAudioCtx.state !== 'running' || config.volSfx <= 0) return false;
        const now = globalAudioCtx.currentTime;
        if (this.last[name] && now - this.last[name] < minGap) return false;
        if (this.voices > 36) return false;
        this.last[name] = now; return true;
    },
    _ptStep: 0, _ptTime: 0,
    sfx(name, opt = {}) {
        const clips = this.sprite && SFX_SPRITE.clips[name];
        if (!clips) return this.synth(name, opt);
        const def = SFX_DEF[name] || { gap: 0.05, vol: 0.7 };
        if ((def.max && (this.active[name] || 0) >= def.max) || !this._ok(name, def.gap)) return;
        const ctx = globalAudioCtx;
        // 随机变体（避免连续两次同一条）
        let vi = 0;
        if (clips.length > 1) { vi = Math.floor(Math.random() * clips.length); if (vi === this.lastVariant[name]) vi = (vi + 1) % clips.length; }
        this.lastVariant[name] = vi;
        const [st, dur] = clips[vi];
        let rate = 1 + (def.jit ? (Math.random() * 2 - 1) * def.jit : 0);
        if (name === 'pickup') {   // 连续拾取：每次升高一个半音
            const now = ctx.currentTime;
            this._ptStep = (now - this._ptTime < 0.5) ? Math.min(this._ptStep + 1, 12) : 0; this._ptTime = now;
            rate = Math.pow(2, this._ptStep / 12);
        }
        if (opt.rate) rate *= opt.rate;
        const src = ctx.createBufferSource(), g = ctx.createGain();
        src.buffer = this.sprite; src.playbackRate.value = rate;
        g.gain.value = def.vol * (opt.vol != null ? opt.vol : 1);
        let tail = g;
        src.connect(g);
        if (!def.ui && opt.x != null && ctx.createStereoPanner && typeof width === 'number' && width > 0) {
            const p = ctx.createStereoPanner();
            p.pan.value = Math.max(-1, Math.min(1, (opt.x / width) * 2 - 1)) * 0.6;
            g.connect(p); tail = p;
        }
        tail.connect(def.ui ? this.uiBus : this.sfxBus);
        const t = ctx.currentTime + (opt.at || 0);
        src.start(t, Math.max(0, st + this.spriteOffset), dur);
        this.voices++; this.active[name] = (this.active[name] || 0) + 1;
        src.onended = () => { this.voices--; this.active[name]--; src.disconnect(); g.disconnect(); if (tail !== g) tail.disconnect(); };
    },

    // ─────────── 合成音效（图集不可用时的备用） ───────────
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
    synth(name) {
        const T = (o) => this._tone(o), N = (o) => this._noise(o);
        switch (name) {
            case 'shoot': case 'rfa': case 'shotgun': case 'cannon': case 'flak':
                if (!this._ok(name, 0.075)) return; T({ type: 'square', f0: 1320, f1: 520, dur: 0.045, vol: 0.022 }); break;
            case 'laser': case 'beam': case 'flame': if (!this._ok(name, 0.09)) return; T({ type: 'sawtooth', f0: 180, f1: 140, dur: 0.08, vol: 0.03 }); break;
            case 'hit': case 'shieldHit': if (!this._ok(name, 0.045)) return; N({ dur: 0.03, vol: 0.05, f0: 5200, f1: 2600, type: 'bandpass', q: 1.2 }); break;
            case 'explodeS': case 'split': case 'mine': if (!this._ok(name, 0.04)) return;
                N({ dur: 0.2, vol: 0.16, f0: 2600, f1: 260 }); T({ type: 'square', f0: 170, f1: 55, dur: 0.09, vol: 0.06 }); break;
            case 'explodeL': case 'orbitHit': case 'emp': if (!this._ok(name, 0.12)) return;
                N({ dur: 0.75, vol: 0.32, f0: 1900, f1: 90 }); T({ type: 'sine', f0: 110, f1: 32, dur: 0.55, vol: 0.32 }); break;
            case 'playerHit': case 'armor': if (!this._ok(name, 0.12)) return;
                T({ type: 'square', f0: 360, f1: 70, dur: 0.22, vol: 0.12 }); N({ dur: 0.18, vol: 0.14, f0: 2200, f1: 200 }); break;
            case 'pickup': case 'coinBig': {
                if (!this._ok(name, 0.035)) return;
                const now = globalAudioCtx.currentTime;
                this._ptStep = (now - this._ptTime < 0.5) ? Math.min(this._ptStep + 1, 12) : 0; this._ptTime = now;
                const f = 880 * Math.pow(2, (this._ptStep % 13) / 12);
                T({ type: 'triangle', f0: f, f1: f * 1.5, dur: 0.06, vol: 0.05 }); break; }
            case 'pickupHP': case 'heal': if (!this._ok(name, 0.1)) return;
                [523, 659, 784, 1046].forEach((f, i) => T({ type: 'triangle', f0: f, dur: 0.07, vol: 0.07, at: i * 0.045 })); break;
            case 'pickupEnergy': case 'charge': if (!this._ok(name, 0.06)) return; T({ type: 'sine', f0: 1100, f1: 2600, dur: 0.13, vol: 0.06 }); break;
            case 'skill': case 'synergy': if (!this._ok(name, 0.2)) return;
                T({ type: 'sawtooth', f0: 160, f1: 1400, dur: 0.45, vol: 0.09 }); N({ dur: 0.5, vol: 0.12, f0: 400, f1: 6000, type: 'bandpass', q: 2 }); break;
            case 'skillReady': case 'rare': case 'perfect': if (!this._ok(name, 0.3)) return;
                T({ type: 'triangle', f0: 1046, dur: 0.09, vol: 0.07 }); T({ type: 'triangle', f0: 1568, dur: 0.14, vol: 0.07, at: 0.08 }); break;
            case 'skillEnd': if (!this._ok(name, 0.3)) return; T({ type: 'square', f0: 700, f1: 180, dur: 0.3, vol: 0.05 }); break;
            case 'buy': case 'pick': if (!this._ok(name, 0.08)) return;
                T({ type: 'square', f0: 988, dur: 0.07, vol: 0.07 }); T({ type: 'square', f0: 1319, dur: 0.16, vol: 0.07, at: 0.065 }); break;
            case 'deny': case 'leak': if (!this._ok(name, 0.12)) return;
                T({ type: 'square', f0: 150, dur: 0.08, vol: 0.08 }); T({ type: 'square', f0: 110, dur: 0.12, vol: 0.08, at: 0.08 }); break;
            case 'refresh': case 'draft': if (!this._ok(name, 0.1)) return; N({ dur: 0.22, vol: 0.09, f0: 500, f1: 5000, type: 'bandpass', q: 3 }); break;
            case 'click': case 'equip': case 'unequip': if (!this._ok(name, 0.03)) return; T({ type: 'square', f0: 1700, f1: 1200, dur: 0.025, vol: 0.035 }); break;
            case 'wave': case 'rest': case 'sectorClear': if (!this._ok(name, 0.3)) return;
                T({ type: 'triangle', f0: 660, dur: 0.1, vol: 0.07 }); T({ type: 'triangle', f0: 990, dur: 0.18, vol: 0.07, at: 0.1 }); break;
            case 'warning': case 'rainWarn': if (!this._ok(name, 0.8)) return;
                for (let i = 0; i < 4; i++) T({ type: 'square', f0: i % 2 ? 330 : 440, dur: 0.22, vol: 0.06, at: i * 0.25, attack: 0.01 }); break;
            case 'bossPhase': case 'bossLock': case 'bossCharge': case 'nuke': case 'well': case 'slow': if (!this._ok(name, 0.5)) return;
                T({ type: 'sawtooth', f0: 900, f1: 60, dur: 0.9, vol: 0.12 }); N({ dur: 0.9, vol: 0.2, f0: 3000, f1: 100 }); break;
            case 'ram': if (!this._ok(name, 0.04)) return; T({ type: 'sine', f0: 170, f1: 42, dur: 0.16, vol: 0.32 }); break;
            case 'victory': if (!this._ok(name, 1)) return;
                [523, 659, 784, 1046].forEach((f, i) => T({ type: 'square', f0: f, dur: 0.12, vol: 0.07, at: i * 0.12 })); break;
            case 'defeat': if (!this._ok(name, 1)) return;
                [392, 330, 262, 196].forEach((f, i) => T({ type: 'triangle', f0: f, dur: 0.2, vol: 0.08, at: i * 0.2 })); break;
            case 'zap': case 'arc': case 'gate': if (!this._ok(name, 0.08)) return; T({ type: 'sawtooth', f0: 2400, f1: 300, dur: 0.12, vol: 0.05 }); break;
            case 'missile': case 'rocket': case 'launch': case 'orbitLock': if (!this._ok(name, 0.05)) return;
                N({ dur: 0.35, vol: 0.09, f0: 900, f1: 3200, type: 'bandpass', q: 1.5 }); break;
            case 'railCharge': case 'enemyCharge': if (!this._ok(name, 0.1)) return; T({ type: 'sine', f0: 300, f1: 2400, dur: 0.4, vol: 0.07, attack: 0.05 }); break;
            case 'rail': if (!this._ok(name, 0.08)) return; T({ type: 'sawtooth', f0: 1800, f1: 90, dur: 0.35, vol: 0.12 }); break;
            case 'graze': case 'dodge': case 'blade': case 'intercept': if (!this._ok(name, 0.09)) return; T({ type: 'sine', f0: 3200, f1: 2400, dur: 0.04, vol: 0.03 }); break;
            case 'heartbeat': if (!this._ok(name, 0.6)) return; T({ type: 'sine', f0: 70, f1: 45, dur: 0.12, vol: 0.18 }); break;
        }
    }
};
function sfx(name, opt) { try { AudioSystem.sfx(name, opt); } catch (e) {} }
