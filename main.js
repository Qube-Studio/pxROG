// === main.js ===
// 引擎核心：事件总线 · 虚拟屏幕 · 输入 · 战斗系统 · 关卡导演 · 主循环 · 流程与存档

// ═════════════════════ 事件总线 ═════════════════════
const EventBus = {
    events: {},
    on(ev, cb) { (this.events[ev] = this.events[ev] || []).push(cb); },
    off(ev, cb) { if (this.events[ev]) this.events[ev] = this.events[ev].filter(c => c !== cb); },
    emit(ev, data) {
        const list = this.events[ev]; if (!list) return;
        for (const cb of list.slice()) { try { cb(data || {}); } catch (e) { console.error('[EventBus]', ev, e); } }
    }
};

// ═════════════════════ 存档 ═════════════════════
const Store = {
    get(k, def) { try { const v = localStorage.getItem(k); return v === null ? def : JSON.parse(v); } catch (e) { return def; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};

// ═════════════════════ 全局状态 ═════════════════════
const W = 400;
let width = W, height = 800, viewScale = 1, dpr = 1, stageLeft = 0, stageTop = 0;
let canvas, ctx;
let gameState = 'BOOT';                 // BOOT / TITLE / PLAYING / PAUSED / TERMINAL / RESULTS
let currentLevel = 'sector1', currentDifficulty = 1, unlockedDifficulty = 0, abyssCleared = false;
let player = null;
let bullets = [], enemyBullets = [], enemies = [], particles = [], items = [], floatingTexts = [], effects = [], pendingFX = [];
let nuclearBW = 0;                      // PNAM-1 核爆后的黑白画面帧数
let frameCount = 0, levelFrames = 0, gameTimeSeconds = 0;
let score = 0, comboCount = 0, comboTimer = 0;
const COMBO_WINDOW = 120;
let endingState = 'none', endingTimer = 0, endingVictory = false;
let shakeTimer = 0, shakeIntensity = 0, hitStopFrames = 0, flashAlpha = 0, flashColor = '255,255,255', damageVignette = 0;
let isBossSpawned = false, bossRef = null;
let specialKamikazeMisses = 0, levelHpMultiplier = 1;
let levelOverrides = {};
let isAttract = false, isTouchDevice = false;
let shopInflation = 0, currentShopItems = [], taggedItemId = null;
let stats = newStats();
let shopBtnRect = { x: 44, y: 760 };
let uiOffsets = newOffsets();
const keyState = { up: false, down: false, left: false, right: false, focus: false };
let director = null, rhythm = null, sectionName = null;
let bestRecords = {}, workshopModded = false, tutorial = {};
let wasSkillFull = false, heartbeatT = 0;
const BASE_REFRESH_COST = WORKSHOP.data.economy.refresh_cost || 1.0;
const WORKSHOP_DEFAULT = JSON.stringify(WORKSHOP.data);

function newStats() { return { kills: 0, spawned: 0, damageDealt: 0, damageTaken: 0, hits: 0, ptEarned: 0, ptSpent: 0, maxCombo: 0, rams: 0, perfects: 0, leaks: 0, purchases: 0, skills: 0, bossKills: 0, waves: 0, intercepts: 0, mended: 0, nukes: 0, armsFired: 0, crystals: 0, grazes: 0, armorAbsorbed: 0, armorHits: 0 }; }
function newOffsets() { return { hp: { x: 0, y: 0, vx: 0, vy: 0 }, pt: { x: 0, y: 0, vx: 0, vy: 0 }, skill: { x: 0, y: 0, vx: 0, vy: 0 } }; }
function getCassette() { return WORKSHOP.cassettes[currentLevel] || WORKSHOP.cassettes.debug; }
function musicTime() { return rhythm ? rhythm.clock : levelFrames / 60; }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

// ═════════════════════ 反馈：震屏 / 顿帧 / 闪屏 ═════════════════════
function triggerShake(intensity, duration) {
    if (!config.shake || isAttract) return;
    if (intensity >= shakeIntensity || shakeTimer <= 0) { shakeIntensity = intensity; shakeTimer = duration; }
}
function hitStop(frames) { if (!isAttract) hitStopFrames = Math.max(hitStopFrames, frames); }
function flashScreen(rgb, alpha) { if (!config.flash || isAttract) return; flashColor = rgb; flashAlpha = Math.max(flashAlpha, alpha); }
function showSystemMessage(text, color) { if (!isAttract) UI.message(text, color); }

// ═════════════════════ 虚拟屏幕与缩放 ═════════════════════
function layout() {
    const vw = window.innerWidth, vh = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    let s = vw / W, H = vh / s;
    if (H < 600) { H = vh >= 780 ? 780 : Math.max(600, vh); s = vh / H; }
    // 低 DPR 屏幕：缩放吸附到 0.5 倍数，保证像素美术每个点都是整数像素
    if (dpr < 2 && s >= 1) {
        const grid = 2, snapped = Math.max(1, Math.round(s * grid) / grid);
        const sh = vh / snapped;
        if (W * snapped <= vw && sh >= 600) { s = snapped; H = sh; }
        else { const fl = Math.max(1, Math.floor(s * grid) / grid); if (vh / fl >= 600 && W * fl <= vw) { s = fl; H = vh / fl; } }
    }
    H = Math.floor(Math.min(940, H));
    viewScale = s; height = H; width = W;
    stageLeft = Math.round((vw - W * s) / 2); stageTop = Math.round((vh - H * s) / 2);
    const st = UI.el.stage;
    st.style.transform = `translate(${stageLeft}px, ${stageTop}px) scale(${s})`;
    document.documentElement.style.setProperty('--H', `${H}px`);
    canvas.width = Math.round(W * s * dpr); canvas.height = Math.round(H * s * dpr);
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    ctx.imageSmoothingEnabled = false;

    // 刘海屏安全区（换算成逻辑像素）
    const probe = document.getElementById('safe-probe') || (() => {
        const p = document.createElement('div'); p.id = 'safe-probe';
        p.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom);visibility:hidden;pointer-events:none';
        document.body.appendChild(p); return p;
    })();
    const cs = getComputedStyle(probe);
    const safeTop = Math.max(0, parseFloat(cs.paddingTop) - stageTop) / s, safeBottom = Math.max(0, parseFloat(cs.paddingBottom) - (vh - stageTop - H * s)) / s;
    document.documentElement.style.setProperty('--safe-top', `${safeTop}px`);
    document.documentElement.style.setProperty('--safe-bottom', `${safeBottom}px`);
    shopBtnRect = { x: 44, y: height - safeBottom - 44 };

    // 宽屏：显示机台侧面板
    const gutter = (vw - W * s) / 2;
    const wide = gutter >= 210 && vh >= 480;
    document.body.classList.toggle('wide', wide);
    if (wide) {
        const pw = Math.min(260, gutter - 48);
        const pl = UI.el.panelL, pr = UI.el.panelR;
        pl.style.width = pr.style.width = `${pw}px`;
        pl.style.top = pr.style.top = `${stageTop + 24}px`;
        pl.style.height = pr.style.height = `${H * s - 48}px`;
        pl.style.left = `${stageLeft - 32 - pw}px`;
        pr.style.left = `${stageLeft + W * s + 32}px`;
    }
    Background.build();
    if (player) { player.targetX = clamp(player.targetX, 0, width); player.targetY = clamp(player.targetY, 0, height); }
}

// ═════════════════════ 输入：触摸 / 鼠标 / 键盘 / 手柄 ═════════════════════
const Input = {
    pointers: new Map(), ctrl: null, kbMoving: false, padPrev: [],
    toLogical(e) { return { x: (e.clientX - stageLeft) / viewScale, y: (e.clientY - stageTop) / viewScale }; },
    canSteer() { return gameState === 'PLAYING' && player && !player.demo && endingState !== 'playerDead'; },
    init() {
        const st = UI.el.stage;
        st.addEventListener('pointerdown', e => this.down(e));
        window.addEventListener('pointermove', e => this.move(e), { passive: true });
        window.addEventListener('pointerup', e => this.up(e));
        window.addEventListener('pointercancel', e => this.up(e));
        st.addEventListener('contextmenu', e => e.preventDefault());
        window.addEventListener('keydown', e => this.key(e, true));
        window.addEventListener('keyup', e => this.key(e, false));
        window.addEventListener('blur', () => { for (const k in keyState) keyState[k] = false; this.pointers.clear(); this.ctrl = null; });
        window.addEventListener('touchstart', () => { if (!isTouchDevice) { isTouchDevice = true; document.body.classList.add('touch'); } }, { passive: true });
    },
    down(e) {
        if (e.pointerType === 'touch' && !isTouchDevice) { isTouchDevice = true; document.body.classList.add('touch'); }
        if (e.target.closest('button, input, textarea, .screen.on')) return;
        AudioSystem.unlock();
        if (!this.canSteer()) return;
        e.preventDefault();
        const p = this.toLogical(e);
        this.pointers.set(e.pointerId, { x: p.x, y: p.y, type: e.pointerType, t: performance.now() });
        if (this.ctrl !== null && config.touchMode === 'single' && e.pointerType !== 'mouse') return;
        this.ctrl = e.pointerId;
        if (e.pointerType === 'mouse') { player.targetX = p.x; player.targetY = p.y; }
        else if (config.controlMode === 'absolute') { player.targetX = p.x; player.targetY = p.y - config.controlOffsetY; }
        UI.clearHint();
        if (!tutorial.moved) { tutorial.moved = true; saveTutorial(); }
    },
    move(e) {
        const rec = this.pointers.get(e.pointerId);
        if (!rec) return;
        const p = this.toLogical(e);
        if (e.pointerId === this.ctrl && this.canSteer()) {
            if (rec.type === 'mouse') { player.targetX = p.x; player.targetY = p.y; }
            else if (config.controlMode === 'absolute') { player.targetX = p.x; player.targetY = p.y - config.controlOffsetY; }
            else { player.targetX += (p.x - rec.x) * config.controlSens; player.targetY += (p.y - rec.y) * config.controlSens; }
        }
        rec.x = p.x; rec.y = p.y;
    },
    up(e) {
        if (!this.pointers.has(e.pointerId)) return;
        this.pointers.delete(e.pointerId);
        if (e.pointerId === this.ctrl) {
            this.ctrl = null;
            if (config.touchMode === 'multi') { let last = null; for (const [id, r] of this.pointers) if (!last || r.t > last.t) last = { id, ...r }; if (last) this.ctrl = last.id; }
        }
    },
    key(e, down) {
        if (e.target && (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT') && e.target.type !== 'range') return;
        const c = e.code;
        const map = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ShiftLeft: 'focus', ShiftRight: 'focus' };
        if (map[c]) { keyState[map[c]] = down; if (gameState === 'PLAYING') e.preventDefault(); }
        if (!down) return;
        if (gameState === 'BOOT') { if (bootReady) bootStart(); return; }
        if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(c) && gameState !== 'TITLE') e.preventDefault();
        if (e.repeat) return;
        if (gameState === 'PLAYING') {
            if (currentLevel === 'debug' && (c === 'KeyG' || c === 'KeyN' || c === 'KeyX')) debugKey(c);
            else if (/^(Digit|Numpad)[1-5]$/.test(c)) Arsenal.fire(+c.slice(-1));
            else if (c === 'Space' || c === 'KeyJ' || c === 'KeyK') activateSkill();
            else if (c === 'KeyE' || c === 'Tab' || c === 'KeyB') toggleTerminal();
            else if (c === 'Escape' || c === 'KeyP') togglePause();
        } else if (gameState === 'DRAFT') {
            if (!Draft.ready()) return;
            const m = /^(Digit|Numpad)([1-4])$/.exec(c);
            if (m) Draft.pick(+m[2] - 1);
            else if (c === 'ArrowLeft' || c === 'KeyA') UI.draftNav(-1);
            else if (c === 'ArrowRight' || c === 'KeyD') UI.draftNav(1);
            else if (c === 'Enter' || c === 'Space') Draft.pick(UI.draftSel);
            else if (c === 'KeyR') Draft.reroll();
            else if (c === 'KeyX' || c === 'Backspace') Draft.skip();
        } else if (gameState === 'TERMINAL') {
            if (c === 'Escape' || c === 'KeyE' || c === 'Tab' || c === 'KeyB') toggleTerminal();
            else if (c === 'Digit1' || c === 'Digit2' || c === 'Digit3') { UI.termTab = ['shop', 'tech', 'loadout'][+c.slice(-1) - 1]; sfx('click'); UI.renderTerminal(); }
            else if (c === 'KeyR') refreshShop();
        } else if (gameState === 'PAUSED') {
            if (UI.current === 'settings' && c === 'Escape') UI.closeSettings();
            else if (UI.current === 'pause' && (c === 'Escape' || c === 'KeyP')) togglePause();
        } else if (gameState === 'TITLE') {
            if (UI.current === 'title') {
                if (c === 'ArrowDown' || c === 'KeyS') { e.preventDefault(); UI.titleNav(1, 0); }
                else if (c === 'ArrowUp' || c === 'KeyW') { e.preventDefault(); UI.titleNav(-1, 0); }
                else if (c === 'ArrowLeft' || c === 'KeyA') UI.titleNav(0, -1);
                else if (c === 'ArrowRight' || c === 'KeyD') UI.titleNav(0, 1);
                else if (c === 'Enter' && !document.activeElement.closest('.mode-card,button')) openMode('sector1');
            } else if (UI.current === 'hangar') {
                if (c === 'ArrowLeft' || c === 'KeyA' || c === 'KeyQ') UI.hangarShip(-1);
                else if (c === 'ArrowRight' || c === 'KeyD' || c === 'KeyE') UI.hangarShip(1);
                else if (c === 'Enter' && !document.activeElement.closest('button')) launchFromHangar();
                else if (c === 'Escape') { sfx('click'); UI.show('title'); }
            } else if (c === 'Escape') { sfx('click'); if (UI.current === 'settings') UI.closeSettings(); else UI.show('title'); }
        } else if (gameState === 'RESULTS') {
            if (c === 'Enter' && !document.activeElement.closest('button')) restartGame();
            else if (c === 'Escape') quitToTitle();
        }
    },
    // 每帧：键盘 / 手柄 → 战机目标点
    poll() {
        let mx = (keyState.right ? 1 : 0) - (keyState.left ? 1 : 0), my = (keyState.down ? 1 : 0) - (keyState.up ? 1 : 0);
        let focus = keyState.focus;
        const pads = navigator.getGamepads ? navigator.getGamepads() : [];
        const gp = pads && Array.from(pads).find(p => p && p.connected);
        if (gp) {
            const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0, dz = 0.22;
            if (Math.abs(ax) > dz) mx += ax; if (Math.abs(ay) > dz) my += ay;
            const b = i => gp.buttons[i] && gp.buttons[i].pressed;
            if (b(14)) mx -= 1; if (b(15)) mx += 1; if (b(12)) my -= 1; if (b(13)) my += 1;
            if (b(4) || b(6)) focus = true;
            const edge = i => b(i) && !this.padPrev[i];
            // A 超载 · X/B/RB/RT 手动武装 1–4 · Y/Back 终端 · Start 暂停 · LB/LT 精确移动
            if (gameState === 'PLAYING') {
                if (edge(0)) activateSkill();
                if (edge(2)) Arsenal.fire(1); if (edge(1)) Arsenal.fire(2); if (edge(5)) Arsenal.fire(3); if (edge(7)) Arsenal.fire(4);
                if (edge(3) || edge(8)) toggleTerminal(); if (edge(9)) togglePause();
            }
            else if (gameState === 'DRAFT') { if (Draft.ready()) { if (edge(14) || edge(4)) UI.draftNav(-1); if (edge(15) || edge(5)) UI.draftNav(1); if (edge(0)) Draft.pick(UI.draftSel); if (edge(3)) Draft.reroll(); if (edge(1)) Draft.skip(); } }
            else if (gameState === 'TERMINAL' && (edge(3) || edge(8) || edge(1))) toggleTerminal();
            else if (gameState === 'PAUSED' && UI.current === 'pause' && (edge(9) || edge(1))) togglePause();
            else if (gameState === 'RESULTS' && edge(0)) restartGame();
            else if (gameState === 'TITLE' && UI.current === 'title') { if (edge(0)) { const f = document.activeElement.closest('.mode-card'); openMode(f ? f.dataset.level : 'sector1'); } if (edge(13)) UI.titleNav(1, 0); if (edge(12)) UI.titleNav(-1, 0); if (edge(14)) UI.titleNav(0, -1); if (edge(15)) UI.titleNav(0, 1); }
            else if (gameState === 'TITLE' && UI.current === 'hangar') { if (edge(14) || edge(4)) UI.hangarShip(-1); if (edge(15) || edge(5)) UI.hangarShip(1); if (edge(0) || edge(9)) launchFromHangar(); if (edge(1)) UI.show('title'); }
            else if (gameState === 'BOOT' && edge(0) && bootReady) bootStart();
            this.padPrev = gp.buttons.map(x => x.pressed);
        }
        keyState.focusActive = focus;
        if (!this.canSteer()) return;
        const len = Math.hypot(mx, my);
        if (len > 0.01) {
            if (len > 1) { mx /= len; my /= len; }
            const ph = WORKSHOP.data.physics, sp = (focus ? ph.focus_speed : ph.key_speed) * (player.speedMul || 1), f = ph.player_follow || 0.32;
            player.targetX = player.x + mx * sp / f; player.targetY = player.y + my * sp / f;
            this.kbMoving = true;
            if (!tutorial.moved) { tutorial.moved = true; saveTutorial(); UI.clearHint(); }
        } else if (this.kbMoving) {
            this.kbMoving = false;
            player.targetX = player.x + (player.targetX - player.x) * 0.2; player.targetY = player.y + (player.targetY - player.y) * 0.2;
        }
    }
};

// ═════════════════════ 战斗系统（事件驱动） ═════════════════════
const Systems = {
    init() {
        // —— 特效 ——
        EventBus.on('ENTITY_DIED', d => {
            const big = d.isElite || d.isBoss || (d.entity && d.entity.maxHp >= 100);
            const col = d.isBattery ? '#00e5ff' : (d.isHealer ? '#3dff8a' : (d.particleColor || '#7d86b8'));
            createExplosion(d.x, d.y, col, big ? 30 : 12, big ? 'big' : 'mid');
            if (isAttract) return;
            sfx(big ? 'explodeL' : 'explodeS', { x: d.x });
            triggerShake(big ? 7 : 2, big ? 10 : 4);
            if (big && d.killedByPlayer) hitStop(3);
        });
        // —— 掉落 ——
        EventBus.on('ENTITY_DIED', d => {
            if (!d.killedByPlayer || d.isBoss) return;
            const eco = WORKSHOP.data.economy;
            if (d.entity && d.entity.isCrystal) {
                const n = 3 + (Math.random() < 0.5 ? 1 : 0), v = (eco.crystal_pt || 1.5) * DIFF_CONFIG[currentDifficulty].ptMod;
                for (let i = 0; i < n; i++) items.push(new Item(d.x + rnd(-14, 14), d.y + rnd(-10, 10), 'crystal', v));
                return;
            }
            if (d.isHealer) items.push(new Item(d.x, d.y, 'hp', { isElite: d.isElite }));
            else if (d.isBattery) items.push(new Item(d.x, d.y, 'energy', Math.max(15, (d.weight || 1) * 5)));
            else {
                // 掉落按「算力权重」ptw（缺省 = 威胁权重 weight）；集群变种威胁高但不按威胁成倍给钱
                const def = d.entity && WORKSHOP.data.enemies[d.entity.typeKey], w0 = d.weight || 1;
                const pw = d.entity && d.entity.ptw !== undefined ? d.entity.ptw : def && def.ptw;
                let v = (def && pw !== undefined ? pw * w0 / (def.weight || 1) : w0) * eco.pt_per_weight;
                if (d.entity && d.entity.ptShare) v *= d.entity.ptShare;
                // 精英：保底 + 倍率，封顶（重型精英不再一只顶半棵科技树）
                if (d.isElite) v = Math.min(eco.elite_cap ?? 14, (eco.elite_base ?? 2.5) + v * (eco.elite_mul ?? 4));
                v *= DIFF_CONFIG[currentDifficulty].ptMod;
                if (d.isBossMinion) v *= 1.5;
                v *= Mods.dropMul(d);
                items.push(new Item(d.x, d.y, v >= 1 ? 'pt_core' : 'pt_shard', v));
            }
        });
        // —— 得分 / 连击 / 能量 ——
        EventBus.on('ENTITY_DIED', d => {
            if (!d.killedByPlayer || isAttract || d.isBoss) return;
            const eco = WORKSHOP.data.economy;
            stats.kills++;
            comboCount++; comboTimer = COMBO_WINDOW + Mods.comboWindow(); stats.maxCombo = Math.max(stats.maxCombo, comboCount);
            let pts = (d.weight || 1) * 10 * (1 + Math.min(comboCount, 100) / 50);
            if (d.cause === 'perfect') pts *= 2;
            if (d.isElite) pts *= 5;
            score += Math.round(pts);
            const every = eco.combo_reward_every || 40;
            if (comboCount % every === 0) {
                const k = comboCount / every, value = (eco.combo_reward_base + eco.combo_reward_step * Math.min(k - 1, eco.combo_reward_cap ?? 6)) * Mods.comboMul();
                const color = k >= 5 ? '#ff2a55' : (k >= 3 ? '#ffd23f' : '#00e5ff');
                items.push(new Item(d.x, d.y, 'combo_reward', value, color));
                pushFloatingText(d.x, d.y - 24, `${comboCount} COMBO`, color, false, false, '', 9);
                triggerShake(3, 4);
            }
            gainSkillEnergy(eco.kill_energy || 1);
        });
        // —— 战术芯片：击杀触发 ——
        EventBus.on('ENTITY_DIED', d => Mods.onKill(d));
        EventBus.on('ENTITY_DAMAGED', d => {
            if (!d.isPlayer) return;
            triggerShake(7, 10); flashScreen('255,42,85', 0.22); damageVignette = 1; hitStop(2);
        });
        EventBus.on('PT_GAINED', d => { if (!isAttract) { UI.bumpPT(); if (d.big) { uiOffsets.pt.vy -= 6; } } });

        // —— 波次 ——
        EventBus.on('WAVE_STARTED', meta => {
            if (isAttract) return;
            const isRest = meta.isRest || meta.type === 'p0_rest';
            if (meta.isToast) sectionName = { name: meta.name, color: meta.color };
            if (isRest) {
                const cas = getCassette(), nx = cas.timeline && cas.state && cas.timeline[cas.state.currentWave + 1];
                const preBoss = nx && nx.type === 'p8_boss';
                meta = Object.assign({}, meta, preBoss
                    ? { name: '最后的补给', sub: '强敌信号逼近 · 黑市已补货', color: '#ffb800' }
                    : { sub: '补给时间 · 黑市已补货' });
                // 先存档再发放休整奖励：读档后奖励只会再发一次，不会叠加
                if (cas.mode === 'campaign' && cas.state.currentWave > 0) saveCheckpoint();
                sfx('rest');
                restockShop();
                const lv = player.upgrades.shield_gen || 0;
                if (lv > 0) { const amt = player.heal(player.maxHp * 0.08 * lv); if (amt > 0) showSystemMessage(`>> 屏障再生：耐久 +${Math.round(amt)}`, '#3dff8a'); }
                const ra = player.ship.restArmor || 0;
                if (ra > 0) { const got = player.addArmor(ra); if (got > 0) setTimeout(() => showSystemMessage(`>> 壁垒协议：护甲 +${Math.round(got)}`, '#ffd23f'), 600); }
                Mods.onRest();
                const every = (WORKSHOP.data.modules || {}).draftEveryRest || 2;
                stats.rests = (stats.rests || 0) + 1;
                if ((stats.rests - 1) % every === 0) Draft.queue('rest', 80);
                UI.pulseTerminal();
                if (!tutorial.rest) setTimeout(() => { if (gameState === 'PLAYING') { tutorial.rest = true; saveTutorial(); UI.hint(`休整期：打开<b>战术终端</b>${isTouchDevice ? '（左下角）' : '（E 键）'}<br>用算力 PT 强化战机`, 6000); } }, 1800);
            } else if (meta.isBoss) {
                return; // Boss 自带 WARNING
            } else { sfx('wave'); if (!meta.isToast) stats.waves++; }
            UI.waveBanner(meta);
        });
        EventBus.on('WAVE_WAITING', () => { if (!isAttract) showSystemMessage('>> 计时结束：清除残敌以推进', '#ff9a3c'); });
        EventBus.on('ZONE_SHIFT', d => {
            if (isAttract) return;
            showSystemMessage('>> 碎片落点转移', '#9fb3c8');
            effects.push(new RingFX(d.x, 40, 60, '#9fb3c8', 30, 2));
            for (let i = 0; i < 3; i++) pendingFX.push({ at: frameCount + i * 10, fn: () => effects.push(new RingFX(d.x, 40, 40, '#e4c2ff', 18, 1)) });
        });
        // —— Boss ——
        EventBus.on('BOSS_SPAWNED', d => {
            bossRef = d.boss; isBossSpawned = true;
            if (isAttract) return;
            UI.bossWarning(d.name, d.boss.sub);
            UI.el.bossName.textContent = d.name;
            sfx('warning');
            if (getCassette().mode !== 'rhythm') AudioSystem.playTrack('boss', { restart: true, fade: 1.6 });
            // 火力评估结果（Boss 按玩家火力加固装甲）
            const b = d.boss;
            if (b.armorMul >= 1.15) pendingFX.push({ at: frameCount + 170, fn: () => { if (bossRef === b && b.active) showSystemMessage(`>> ${b.short}扫描火力：装甲加固 +${Math.round((b.armorMul - 1) * 100)}%`, '#e4c2ff'); } });
        });
        EventBus.on('UI_CLOSED', () => bossRescan());
        EventBus.on('BOSS_LOCK', () => showSystemMessage(`>> 阶段线锁定：${bossRef ? bossRef.short : 'Boss'}护盾展开`, '#e4c2ff'));
        EventBus.on('BOSS_PHASE', d => {
            const nm = bossRef ? bossRef.short : 'Boss';
            const msg = { 2: [`>> ${nm}装甲破损：武装系统升级`, '#b45cff'], 3: [`>> 警告：${nm}进入狂暴模式`, '#ff2a55'], 4: [`>> 核心过载：${nm}最终阶段`, '#ff2a55'] }[d.phase];
            if (msg) showSystemMessage(msg[0], msg[1]);
        });
        EventBus.on('BOSS_DEFEATED', d => {
            const b = d.boss;
            stats.bossKills++;
            score += 5000 * b.tier * (1 + currentDifficulty * 0.5);
            if (getCassette().mode === 'campaign') { Bestiary.clearBoss(); startEnding('bossDead'); return; }
            // 无尽模式：击破后继续
            b.active = false; bossRef = null; isBossSpawned = false;
            createExplosion(b.x, b.y, '#ffffff', 70, 'big'); flashScreen('255,255,255', 0.8); hitStop(10); triggerShake(20, 30); sfx('explodeL');
            for (let i = 0; i < 8; i++) items.push(new Item(b.x + rnd(-40, 40), b.y + rnd(-30, 30), 'pt_core', 0.8 + b.tier * 0.4));
            items.push(new Item(b.x, b.y, 'hp', { isElite: true }));
            Bestiary.clearBoss();
            UI.waveBanner({ name: `${b.short}已击破`, en: `${b.en} DOWN`, color: '#ffd23f', isToast: true, kicker: `BOSS MK.${b.tier}`, sub: '黑市已补货 · 护甲 +50' });
            player.addArmor(50);
            restockShop();
            Mods.onRest(); Draft.queue('boss', 150);
            AudioSystem.playTrack('bgm', { restart: false, fade: 1.5 });
            if (director) director.nextBoss = gameTimeSeconds + getCassette().director.bossEvery;
        });
        // —— 漏怪（霓虹幻灭） ——
        EventBus.on('ENEMY_LEAKED', d => applyLeak(d.entity));
    }
};

// raw：不受「快速充能」加成（擦弹充能等）
function gainSkillEnergy(n, raw) {
    if (!player || player.skillActiveTimer > 0) return;
    const mult = raw ? 1 : 1 + (player.upgrades.rapid_charge || 0) * 0.15;
    player.skillEnergy = Math.min(player.maxSkillEnergy, player.skillEnergy + n * mult);
}

function applyLeak(e) {
    if (!player || player.hp <= 0 || endingState !== 'none' || !e.weight) return;
    const def = WORKSHOP.data.enemies[e.typeKey];
    const leak = def && def.leak !== undefined ? def.leak : 3;
    if (!leak) return;
    const dmg = leak * DIFF_CONFIG[currentDifficulty].dmgMod;
    player.hp -= dmg; stats.leaks++;
    comboCount = Math.floor(comboCount * 0.7);
    pushFloatingText(clamp(e.x, 20, width - 20), height - 30, `-${Math.round(dmg)} SYNC`, '#ff3df0', false, false, '', 7);
    for (let i = 0; i < 8; i++) particles.push(new Particle(clamp(e.x, 0, width), height - 2, '#ff3df0', (Math.random() - 0.5) * 5, -Math.random() * 5, 18, 'spark'));
    flashScreen('255,61,240', 0.12); damageVignette = Math.max(damageVignette, 0.6);
    sfx('leak'); uiOffsets.hp.y += 5;
    if (player.hp <= 0) { player.hp = 0; startEnding('playerDead'); }
}

// ═════════════════════ 敌机生成 ═════════════════════
window.spawnEnemyByType = function (type, x, options = {}) {
    if (x === undefined || x === null || isNaN(x)) x = rnd(40, width - 40);
    const forceHeal = !!options.forceHeal, forceBat = !!options.forceBattery;
    const speedOver = options.speedOverride || null, isDF = !!options.isDumbFire, fireInt = options.fireInterval || null;
    const side = options.side !== undefined ? options.side : (x < width / 2 ? 'left' : 'right');

    if (type.startsWith('Formation_')) {
        const form = WORKSHOP.formations[type.replace('Formation_', '')];
        if (!form) return;
        const cx = clamp(x, 80, width - 80), members = [];
        form.forEach(en => {
            const m = window.spawnEnemyByType(en.type, cx + (en.x || 0), {
                forceHeal: en.forceHeal || forceHeal, forceBattery: en.forceBattery || forceBat,
                speedOverride: en.speed || speedOver, y: (options.y !== undefined ? options.y : -40) + (en.y || 0),
                isDumbFire: en.isDumbFire || isDF, fireInterval: en.fireInterval || fireInt, side: en.side
            });
            if (m) members.push(m);
        });
        return members;   // 编队返回成员数组（导演按一次购买计费）
    }
    const y = options.y !== undefined ? options.y : -40;
    let e = null;
    switch (type) {
        case 'Locator': e = new Locator(x, y, false, forceHeal, speedOver); break;
        case 'LocatorSwarm': e = new Locator(x, y, true, forceHeal, speedOver); break;
        case 'WandererLow': e = new Wanderer(x, y, false, null, false, forceHeal, side); break;
        case 'WandererHigh': e = new Wanderer(x, y, true, null, false, forceHeal, side); break;
        case 'WandererSwarm': e = new Wanderer(x, y, false, options.phase !== undefined ? options.phase : Math.random() * TAU, true, forceHeal, side); break;
        case 'Kamikaze': e = new Kamikaze(x, y); break;
        case 'KamikazeSwarm': e = new Kamikaze(x, y, 'swarm'); break;
        case 'KamikazeSpec': e = new Kamikaze(x, y, 'special'); break;
        case 'ArcFlyer': e = new ArcFlyer(0, y + 20, options.isLeft !== undefined ? options.isLeft : Math.random() > 0.5, options.progress || 0); break;
        case 'ArcFlyerSwarm': e = new ArcFlyer(0, y + 20, options.isLeft !== undefined ? options.isLeft : Math.random() > 0.5, options.progress || 0, true); break;
        case 'Turret': e = new Turret(x, y, false, forceHeal, isDF); break;
        case 'TurretSwarm': e = new Turret(x, y, true, forceHeal, isDF); break;
        case 'Tank': e = new Tank(x, y); break;
        case 'TankSwarm': e = new Tank(x, y, false, true); break;
        case 'CrystalLocator': e = new CrystalLocator(x, y, speedOver); break;
        case 'MutantTurret': e = new MutantTurret(x, y, !!options.isAbyss); break;
        default: e = Bestiary.make(type, x, y, options);
    }
    if (!e) return null;
    if (speedOver !== null && e.speed !== undefined) e.speed = speedOver;
    if (forceBat && !forceHeal) e.isBattery = true;
    if (fireInt !== null) { e.fireInterval = fireInt; e.shootTimer = Math.min(e.shootTimer, fireInt); }
    if (options.hpMod) { e.hp *= options.hpMod; e.maxHp *= options.hpMod; }
    if (options.vx !== undefined) e.vx = options.vx;
    if (options.noVariant) e.noVariant = true;
    if (options.elite) e.makeElite();
    enemies.push(e);
    // 战役：记录本波出怪（清场推进判定用）
    if (!isAttract) { const cas = getCassette(); if (cas.mode === 'campaign' && cas.state) { cas.state.spawned = (cas.state.spawned || 0) + 1; cas.state.lastSpawn = frameCount; } }
    return e;
};

// ═════════════════════ 关卡导演 ═════════════════════
// —— 音乐谱面（霓虹幻灭）——
const DirectorSystem = {
    events: [], cursor: 0,
    load(list) { this.events = (list || []).slice().sort((a, b) => a.time - b.time); this.cursor = 0; },
    update(sec) {
        while (this.cursor < this.events.length && sec >= this.events[this.cursor].time) { this.exec(this.events[this.cursor]); this.cursor++; }
    },
    exec(evt) {
        if (evt.action === 'SPAWN') window.spawnEnemyByType(evt.type, evt.x !== undefined ? evt.x : rnd(40, width - 40), evt.options || {});
        else if (evt.action === 'MESSAGE') { showSystemMessage(evt.text, evt.color || '#00e5ff'); triggerShake(2, 5); }
        else if (evt.action === 'WAVE_TOAST') EventBus.emit('WAVE_STARTED', { name: evt.text.split('·').pop().trim(), kicker: evt.en || '', color: evt.color || '#ff2a55', isToast: true });
    }
};

function updateRhythmClock() {
    const r = rhythm;
    if (r.audio && !r.fallback) {
        if (AudioSystem.isTrackPlaying()) { r.clock = AudioSystem.getTrackTime(); r.stall = 0; return; }
        if (AudioSystem.trackEnded()) { r.fallback = true; }
        else if (++r.stall > 45) { r.fallback = true; showSystemMessage('>> 音频不可用：切换到内部节拍器', '#ff9a3c'); }
        else return; // 缓冲中，等待
    }
    r.clock += 1 / 60;
}

// —— 无尽导演（还原初代「导演点数」系统）——
// 构筑强度：用完整火力评估（主炮、芯片、科技、僚机、副武器都算）相对出击时的倍率，每秒更新一次
function getPlayerPowerScore() {
    if (!player || !director) return 0;
    const k = getCassette().director.powerK ?? 6;
    return Math.max(0, (Math.min(director.fp || 1, 40) - 1) * k);
}
// 强构筑加固：火力超过出厂 hpPivot 倍后，新派出的敌机血量 × (火力 / hpPivot)^hpExp（弱构筑不受影响）
function endlessHpMul() {
    const c = getCassette().director, f = director ? director.fp || 1 : 1, piv = c.hpPivot ?? 3;
    return f > piv ? Math.pow(f / piv, c.hpExp ?? 0.75) : 1;
}

const ENDLESS_BOSSES = [1, 2, 3, 4];
function updateEndlessDirector() {
    const cfg = getCassette().director, d = director, diff = DIFF_CONFIG[currentDifficulty];
    if (levelFrames % 60 === 0) {
        d.stateTimer++;
        if (d.state === 'COOLDOWN') {
            if (d.stateTimer > 15) { d.state = 'BUILDUP'; d.stateTimer = 0; showSystemMessage('>> 补给结束：敌军重新集结', '#ff9a3c'); }
        } else if (d.stateTimer > 20 && Math.random() < cfg.supplyChance && gameTimeSeconds > 60 && !isBossSpawned) {
            d.state = 'COOLDOWN'; d.stateTimer = 0;
            d.healType = pick(['Locator', 'WandererLow', 'WandererHigh']);
            d.points += 20;
            EventBus.emit('WAVE_STARTED', { name: '补给波次', en: 'SUPPLY DROP', color: '#3dff8a', isToast: true, kicker: 'DIRECTOR', sub: '导演介入：抓紧修复' });
        }
        d.fp = player && !player.demo && typeof firepowerRatio === 'function' ? clamp(firepowerRatio(), 1, 120) : 1;
        const hm = endlessHpMul();
        if (hm >= (d.hpNote || 1) * 1.25) { d.hpNote = hm; showSystemMessage(`>> 导演评估火力：新敌机装甲 +${Math.round((hm - 1) * 100)}%`, '#b45cff'); }
        d.score = 1 + Math.pow(gameTimeSeconds / 60, 1.5) * 0.4 + getPlayerPowerScore() * 0.04;
        if (!isBossSpawned && gameTimeSeconds >= d.nextBoss) {
            d.bossTier++;
            const boss = Bestiary.makeBoss(ENDLESS_BOSSES[(d.bossTier - 1) % ENDLESS_BOSSES.length], width / 2, -70, d.bossTier);
            // 无尽模式 Boss 周期出现，成长已由火力评估覆盖：整体血量打折，各型号不再额外加血
            boss.hp *= ((WORKSHOP.data.boss || {}).endlessMul || 0.55) / boss.mkMul; boss.maxHp = boss.hp;
            enemies.push(boss);
        }
        if (gameTimeSeconds > 0 && gameTimeSeconds % 60 === 0 && !isBossSpawned) { restockShop(); Mods.onRest(); showSystemMessage('>> 黑市已补货', '#ff2a55'); }
        const de = (WORKSHOP.data.modules || {}).endlessDraftEvery || 100;
        if (gameTimeSeconds > 0 && gameTimeSeconds % de === 0 && currentLevel !== 'debug') Draft.queue('timer', 30);
    }
    if (isBossSpawned) return;
    d.points += d.score * diff.spawnMod * cfg.rate / 60;
    if (gameTimeSeconds < 10 && d.points < 2) d.points = 2;
    const cap = Math.round(diff.maxEnemies * Math.min(1.6, 1 + gameTimeSeconds / 900));
    if (levelFrames % 20 !== 0 || enemies.length >= cap) return;

    if (d.state === 'COOLDOWN') {
        const t = ENEMY_TYPES.find(t => t.type === d.healType);
        if (t && d.points > t.weight) {
            const e = window.spawnEnemyByType(d.healType, rnd(30, width - 30), { forceHeal: true, side: null });
            if (e) { e.hp *= 2; e.maxHp *= 2; e.scale = 1.2; }
            d.points -= t.weight;
        }
        return;
    }
    const cost = t => t.type === 'CrystalLocator' ? (cfg.crystalCost ?? 30) : t.weight;
    const carrierUp = enemies.some(e => e.active && e.isCarrier);
    let pool = ENEMY_TYPES.filter(t => gameTimeSeconds >= t.unlockTime && d.points >= cost(t) && t.role !== 'child' && !(carrierUp && t.type === 'Carrier'));
    if (currentDifficulty === 0) pool = pool.filter(t => !t.type.includes('Swarm') && !t.type.includes('Spec'));
    let purchases = 0;
    while (pool.length && purchases < cfg.maxPurchasesPerTick && d.points > 0) {
        let total = 0;
        pool.forEach(t => { t.drawProb = 100 / cost(t); if (currentDifficulty >= 2 && t.type.includes('Swarm')) t.drawProb *= 3; total += t.drawProb; });
        let roll = Math.random() * total, sel = null;
        for (const t of pool) { roll -= t.drawProb; if (roll <= 0) { sel = t; break; } }
        if (!sel) sel = pool[pool.length - 1];
        if (spawnDirectorGroup(sel.type) > 0) { d.points -= cost(sel); purchases++; pool = pool.filter(t => d.points >= cost(t) && !(t.type === 'Carrier' && sel.type === 'Carrier')); }
        else pool = pool.filter(t => t !== sel);
    }
}

function spawnDirectorGroup(type) {
    const x = rnd(30, width - 30), bx = clamp(x, 80, width - 80);
    const out = [];
    const S = (t, xx, o) => { const e = window.spawnEnemyByType(t, xx, o || {}); if (Array.isArray(e)) out.push(...e); else if (e) out.push(e); return e; };
    switch (type) {
        case 'LocatorSwarm': {
            const f = Math.floor(Math.random() * 3), sp = 1.6 + Math.random() * 0.4;
            if (f === 0) [[0, 0], [-35, -35], [35, -35], [-70, -70], [70, -70]].forEach(([dx, dy]) => S(type, bx + dx, { y: -40 + dy, speedOverride: sp }));
            else if (f === 1) for (let i = -2; i <= 2; i++) S(type, bx + i * 35, { speedOverride: sp });
            else { let dir = Math.random() > 0.5 ? 1 : -1; if (bx + 140 * dir > width - 20 || bx + 140 * dir < 20) dir = -dir; for (let i = 0; i < 5; i++) S(type, bx + i * 35 * dir, { y: -40 - i * 35, speedOverride: sp }); }
            break;
        }
        case 'WandererSwarm': { const ph = Math.random() * TAU, sd = Math.random() < 0.15 ? (Math.random() < 0.5 ? 'left' : 'right') : null; for (let i = 0; i < 4; i++) S(type, x, { y: -40 - i * 35, phase: ph, side: sd }); break; }
        case 'KamikazeSwarm': { let dir = Math.random() > 0.5 ? 1 : -1; if (bx + 160 * dir > width - 20 || bx + 160 * dir < 20) dir = -dir; for (let i = 0; i < 5; i++) S(type, bx + i * 40 * dir, { y: -40 - i * 45 }); break; }
        case 'ArcFlyerSwarm': { const l = Math.random() > 0.5; for (let i = 0; i < 3; i++) S(type, 0, { isLeft: l, progress: -0.15 * i, y: -20 }); break; }
        case 'TurretSwarm': S(type, bx - 35); S(type, bx + 35); break;
        case 'Dart': S(type, bx - 14); S(type, bx + 14, { y: -54 }); break;
        case 'DartSwarm': [[0, 0], [-24, -22], [24, -22], [-48, -44], [48, -44]].forEach(([dx, dy]) => S(type, clamp(bx + dx, 20, width - 20), { y: -40 + dy })); break;
        default: {
            const side = type.startsWith('Wanderer') ? (Math.random() < 0.15 ? (Math.random() < 0.5 ? 'left' : 'right') : null) : undefined;
            const e = S(type, x, side !== undefined ? { side } : {});
            if (e && !Array.isArray(e) && gameTimeSeconds > 90 && e.weight >= 3 && Math.random() < 0.04 && !type.includes('Swarm') && !e.noElite) e.makeElite();
        }
    }
    // 编队按一次购买计价：成员掉落按人头分摊（n 架共拿约 2n/(n+1) 份）
    if (out.length > 1) for (const e of out) e.ptShare = 2 / (out.length + 1);
    const hm = endlessHpMul();
    if (hm > 1) for (const e of out) { e.hp *= hm; e.maxHp *= hm; }
    return out.length;
}

// —— 标题画面演示（Attract Mode）——
const Attract = {
    t: 0, build: 0,
    // 每套演示：战机 + 武装 + 主炮模块
    PRESETS: [
        { ship: 'rt1',  lo: { wingman: ['as1', 'ds1', 'as1'], subweapon: ['rfa', 'avenger'] }, eq: { spread: 2, burst_core: 1 } },
        { ship: 'rtg2', lo: { wingman: ['as1'], subweapon: ['asr'] }, eq: { laser: 1 } },
        { ship: 'vx3',  lo: { wingman: ['gt2', 'sh3'], subweapon: ['ts7', 'rg2'] }, eq: { homing: 2, pierce: 2 } },
        { ship: 'hb4',  lo: { wingman: ['ds1', 'pnam'], subweapon: ['gw9'] }, eq: { pulse: 3, high_explosive: 2 } },
        { ship: 'vx3',  lo: { wingman: ['as1', 'mr5'], subweapon: ['rfa', 'rg2'] }, eq: { spread: 3 } },
        { ship: 'sp5',  lo: { primary: 'flame', wingman: ['fl2', 'ob3'], subweapon: ['cb5'] }, eq: {} },
        { ship: 'es6',  lo: { primary: 'arc', wingman: ['lz4', 'em5'], subweapon: ['ts7'] }, eq: {} },
        { ship: 'cv7',  lo: { primary: 'needle', wingman: ['gt2', 'as1', 'mn6', 'sn8'], subweapon: [] }, eq: {} },
        { ship: 'ms9',  lo: { primary: 'charge', wingman: ['ds1'], subweapon: ['flk', 'orb', 'bmr'] }, eq: {} },
        { ship: 'rtg2', lo: { primary: 'scatter', wingman: ['ob3'], subweapon: ['htr'] }, eq: { spread: 1 } },
        { ship: 'vx3',  lo: { primary: 'wave', wingman: ['sn8', 'em5'], subweapon: ['flk', 'tm1'] }, eq: {} }
    ],
    start() {
        isAttract = true; currentDifficulty = currentDifficulty || 0;
        Background.theme(null);
        resetWorld();
        levelOverrides = {};
        this.t = 0; this.build = 0; this.applyBuild();
    },
    applyBuild() {
        const pr = this.PRESETS[this.build % this.PRESETS.length];
        const ox = player && player.demo ? player.x : width / 2;
        player = new Player(true, pr.ship); player.x = player.targetX = ox; player.y = height * 0.78; player.targetY = player.y;
        player.loadout = { primary: pr.lo.primary || 'none', wingman: pr.lo.wingman.slice(), subweapon: pr.lo.subweapon.slice() };
        for (const id in player.equipment) { const e = player.equipment[id]; e.owned = !!pr.eq[id]; e.equipped = !!pr.eq[id]; e.level = pr.eq[id] || 0; }
        player.upgrades.wingman = this.build % 2 ? 2 : 1;
        Arsenal.reset(player);
    },
    update() {
        this.t++;
        if (this.t % 720 === 0) { this.build++; this.applyBuild(); }
        if (this.t % 1500 === 600) { player.skillActiveTimer = 300; player.skillMaxTimer = 300; }
        if (this.t % 150 === 75 && Arsenal.manual.length) Arsenal.demoFire(1 + Math.floor(this.t / 150) % Arsenal.manual.length);
        // 自动驾驶：追踪最近的敌机
        let tgt = null, best = 1e9;
        for (const e of enemies) { if (!e.active || e.y < 0 || e.y > player.y - 30) continue; const d = Math.abs(e.x - player.x) + (player.y - e.y) * 0.3; if (d < best) { best = d; tgt = e; } }
        const tx = tgt ? tgt.x : width / 2 + Math.sin(this.t * 0.01) * 120;
        player.targetX += (tx - player.targetX) * 0.05;
        player.targetY = height * 0.76 + Math.sin(this.t * 0.017) * 40;
        // 演示出怪
        if (enemies.length < 16 && this.t % 38 === 0) {
            const r = Math.random();
            if (r < 0.42) window.spawnEnemyByType('Locator', rnd(30, width - 30), { speedOverride: 1.3 });
            else if (r < 0.6) window.spawnEnemyByType('WandererLow', rnd(40, width - 40), { side: null });
            else if (r < 0.7) window.spawnEnemyByType('Formation_V_Strike', rnd(100, width - 100));
            else if (r < 0.8) window.spawnEnemyByType('ArcFlyer', 0, { y: rnd(-40, 40) });
            else if (r < 0.9) window.spawnEnemyByType('LocatorSwarm', rnd(30, width - 30));
            else window.spawnEnemyByType('Tank', rnd(60, width - 60));
        }
    }
};

// ═════════════════════ 商店 / 终端逻辑 ═════════════════════
function itemAllowed(item, ignoreUnlock) {
    const cas = getCassette(), list = cas.shopItems || 'ALL';
    if (item.hangarOnly) return false;
    const PT = player && player.loadout && PRIMARY_TYPES[player.loadout.primary];
    if (PT && PT.no && PT.no.includes(item.id)) return false;   // 与当前主炮不兼容的模块
    if (item.req && !item.req()) return false;
    if (list !== 'ALL' && !list.includes(item.id)) return false;
    if (list === 'ALL' && item.listOnly) return false;
    if (list === 'ALL' && !ignoreUnlock && !cas.ignoreUnlocks) {
        if (gameTimeSeconds < (item.unlockTime || 0)) return false;
        if (stats.ptSpent < (item.unlockPT || 0)) return false;
    }
    if (item.type === 'equip') { const e = player.equipment[item.id]; return !e || !e.owned || e.level < item.max; }
    return item.max >= 999 || (player.upgrades[item.id] || 0) < item.max;
}
function atMaxLevel(item) {
    if (item.type === 'equip') { const e = player.equipment[item.id]; return !!(e && e.owned && e.level >= item.max); }
    return item.max < 999 && (player.upgrades[item.id] || 0) >= (item.max || 1);
}
function getWeightedRandomItem(excludeIds) {
    const avail = upgradePool.filter(it => !excludeIds.includes(it.id) && itemAllowed(it));
    if (!avail.length) return null;
    const pw = (WORKSHOP.data.modules || {}).shopPerkWeight ?? 0.5;
    const w = it => (RARITY[it.rarity] ? RARITY[it.rarity].weight : 10) * Mods.shopBias(it) * (it.type === 'perk' ? pw : 1);
    let roll = econRand() * avail.reduce((s, it) => s + w(it), 0);
    for (const it of avail) { roll -= w(it); if (roll <= 0) return it; }
    return avail[avail.length - 1];
}
function generateShopItems() {
    const keep = currentShopItems.find(o => !o.soldOut && o.id === taggedItemId && itemAllowed(o, true));
    const out = [], exclude = [];
    if (keep) { out.push(keep); exclude.push(keep.id); }
    while (out.length < 3) {
        const it = getWeightedRandomItem(exclude);
        if (!it) break;
        out.push(it); exclude.push(it.id);
    }
    if (keep) { const idx = currentShopItems.findIndex(o => o.id === keep.id); if (idx > 0 && idx < out.length) { out.splice(0, 1); out.splice(idx, 0, keep); } }
    currentShopItems = out;
}
function restockShop() { if (player && !player.demo) { generateShopItems(); if (gameState === 'TERMINAL') UI.renderTerminal(); } }
function itemLevel(opt) {
    if (opt.type === 'equip') { const e = player.equipment[opt.id]; return e && e.owned ? e.level : 0; }
    return player.upgrades[opt.id] || 0;
}
function getShopCost(opt) {
    let base;
    if (opt.prices && opt.prices.length) base = opt.prices[Math.min(itemLevel(opt), opt.prices.length - 1)];
    else { const e = player.equipment[opt.id]; base = opt.type === 'equip' ? (!e || !e.owned ? opt.initialCost : opt.cost + e.level * (opt.costStep || 0)) : opt.cost; }
    const diffMult = currentDifficulty === 3 ? 1.2 : 1.0;
    return Math.round(base * diffMult * Mods.priceMul() * (1 + shopInflation / 100) * 10) / 10;
}
function refreshCost() { return Mods.st.freeRefresh > 0 ? 0 : Math.round(BASE_REFRESH_COST * (currentDifficulty === 3 ? 1.2 : 1) * 10) / 10; }
// 战役：黑市只在休整期开放（科技树 / 装配随时可用）
function shopLocked() {
    const cas = getCassette();
    if (cas.mode !== 'campaign' || !cas.state) return false;
    const w = cas.timeline[cas.state.currentWave];
    return !w || w.type !== 'p0_rest';
}
// 科技树：普通节点第 k 级需要核心 ≥ k；特化节点需要核心 Lv.4 且前置已点
function techInfo(node) {
    const lv = player.tech[node.id] || 0, root = player.tech.root || 0;
    if (lv >= node.maxLevel) return { lv, maxed: true };
    let lock = null;
    if (node.id !== 'root') {
        if (node.cap) {
            if ((player.tech[node.prereq] || 0) < 1) lock = `需「${(TECH_TREE.find(t => t.id === node.prereq) || {}).name}」`;
            else if (root < 4) lock = '需核心 Lv.4';
        } else if (root < lv + 1) lock = `需核心 Lv.${lv + 1}`;
    }
    return { lv, lock, cost: Math.round(node.costs[lv] * (currentDifficulty === 3 ? 1.2 : 1) * 10) / 10 };
}
function spend(cost) { player.pt = Math.max(0, Math.round((player.pt - cost) * 1000) / 1000); stats.ptSpent += cost; player.totalUpgradePoints = stats.ptSpent; }
function denyBuy() { sfx('deny'); uiOffsets.pt.x += 8; }

function buyShopItem(index) {
    const opt = currentShopItems[index];
    if (!opt || opt.soldOut || !player) return;
    if (shopLocked()) { denyBuy(); return; }
    if (atMaxLevel(opt)) { currentShopItems[index] = { soldOut: true, id: opt.id, name: opt.name, rarity: opt.rarity }; denyBuy(); showSystemMessage('>> 该项已达等级上限', '#ff9a3c'); UI.renderTerminal(); return; }
    const cost = getShopCost(opt);
    if (player.pt < cost) { denyBuy(); return; }
    spend(cost);
    stats.purchases++;
    shopInflation += WORKSHOP.data.economy.inflation_growth;
    if (opt.type === 'equip') {
        const e = player.equipment[opt.id];
        if (!e.owned) {
            e.owned = true; e.level = 1;
            if (player.usedSlots + e.slotCost <= player.maxSlots) e.equipped = true;
            else showSystemMessage('>> 插槽不足：模块已入库，请在「装配」中调整', '#ff9a3c');
        } else e.level++;
    } else {
        const n = player.upgrades[opt.id] = (player.upgrades[opt.id] || 0) + 1;
        if (opt.id === 'heal') { const a = player.heal(player.maxHp * 0.25); showSystemMessage(`>> 紧急修复：耐久 +${Math.round(a)}`, '#3dff8a'); }
        if (opt.id === 'temp_armor') { const a = player.addArmor(50); showSystemMessage(a > 0 ? `>> 临时装甲：护甲 +${Math.round(a)}` : '>> 护甲已达上限', '#ffd23f'); }
        if (opt.id === 'wingman') showSystemMessage(`>> 僚机系统 Lv.${n}：效果 +${n * 25}%`, '#ffd23f');
        if (opt.id === 'arms_up') showSystemMessage(`>> 军械强化 Lv.${n}：副武器伤害 +${n * 25}%`, '#ff9a3c');
    }
    if (taggedItemId === opt.id) taggedItemId = null;
    currentShopItems[index] = { soldOut: true, id: opt.id, name: opt.name, rarity: opt.rarity };
    sfx('buy');
    Mods.refresh();
    UI.renderTerminal();
}
function refreshShop() {
    if (!player) return;
    if (shopLocked()) { denyBuy(); return; }
    const rc = refreshCost();
    if (player.pt < rc) { denyBuy(); return; }
    if (Mods.st.freeRefresh > 0) Mods.st.freeRefresh--;
    else { spend(rc); shopInflation += WORKSHOP.data.economy.refresh_inflation; }
    generateShopItems();
    sfx('refresh');
    UI.renderTerminal();
}
function toggleTag(index) {
    const opt = currentShopItems[index];
    if (!opt || opt.soldOut) return;
    taggedItemId = taggedItemId === opt.id ? null : opt.id;
    sfx('click'); UI.renderTerminal();
}
function buyTech(id) {
    const node = TECH_TREE.find(t => t.id === id);
    if (!node || !player) return;
    const info = techInfo(node);
    if (info.maxed) return;
    if (info.lock || player.pt + 1e-6 < info.cost) { denyBuy(); return; }
    spend(info.cost);
    player.tech[id] = info.lv + 1;
    if (id === 'hp_max') player.hp = Math.min(player.maxHp, player.hp + 20);
    stats.purchases++;
    sfx('buy'); UI.renderTerminal();
}
function toggleEquip(id) {
    const e = player.equipment[id];
    if (!e || !e.owned) return;
    if (e.equipped) {
        if (e.canUnequip === false) { denyBuy(); showSystemMessage('>> 外置绑定模块，无法卸下', '#ff2a55'); return; }
        e.equipped = false; sfx('unequip');
        player.hp = Math.min(player.hp, player.maxHp);
    } else {
        if (player.usedSlots + e.slotCost > player.maxSlots) { denyBuy(); return; }
        e.equipped = true; sfx('equip');
    }
    Mods.refresh();
    UI.renderTerminal();
}
function canAffordSomething() {
    if (!player) return false;
    if (!shopLocked()) for (const o of currentShopItems) if (!o.soldOut && player.pt >= getShopCost(o)) return true;
    for (const node of TECH_TREE) { const i = techInfo(node); if (!i.maxed && !i.lock && player.pt >= i.cost) return true; }
    return false;
}

// ═════════════════════ 技能：超载 OVERDRIVE ═════════════════════
function activateSkill() {
    if (!player || gameState !== 'PLAYING' || endingState !== 'none') return;
    if (player.skillEnergy >= player.maxSkillEnergy && player.skillCdTimer <= 0 && player.skillActiveTimer <= 0) {
        player.skillEnergy = 0;
        const dur = 600 + (player.upgrades.skill_duration || 0) * 60;
        player.skillActiveTimer = dur; player.skillMaxTimer = dur;
        player.invincible = Math.max(player.invincible, 60);
        stats.skills++;
        // 清屏：敌弹化为金色碎片
        for (const b of enemyBullets) if (b.active && particles.length < 380) particles.push(new Particle(b.x, b.y, '#ffd23f', (Math.random() - 0.5) * 3, -1 - Math.random() * 2, 20, 'spark'));
        enemyBullets.length = 0;
        effects.push(new RingFX(player.x, player.y, 260, '#00e5ff', 26, 5));
        effects.push(new RingFX(player.x, player.y, 160, '#ffd23f', 20, 3));
        effects.push(new FlashFX(player.x, player.y, 80, sprites.glowCyan, 16));
        for (let i = 0; i < 24; i++) { const a = TAU / 24 * i, sp = 4 + Math.random() * 4; particles.push(new Particle(player.x, player.y, i % 3 ? '#00e5ff' : '#ffd23f', Math.cos(a) * sp, Math.sin(a) * sp, 24, 'spark')); }
        triggerShake(10, 12); flashScreen('0,229,255', 0.35); hitStop(4);
        sfx('skill');
        Mods.onSkill();
        UI.waveBanner({ name: '超载', en: 'OVERDRIVE', color: '#ffd23f', isToast: true, kicker: getCassette().mode === 'rhythm' ? 'ALL RAMS PERFECT' : `CRIT +80% · RATE +${player.tech.spd_skill ? 75 : 25}%` });
        if (!tutorial.skill) { tutorial.skill = true; saveTutorial(); UI.clearHint(); }
    } else {
        sfx('deny'); UI.shakeSkill(); uiOffsets.skill.x += 6;
    }
}

// ═════════════════════ 背景：星空 / 星云 / 霓虹网格 ═════════════════════
const Background = {
    stars: [], rocks: [], nebula: null, vignette: null, scroll: 0, NH: 1000, blobs: null,
    // 区域主题：磁带可带 nebula 色块，切换时重建星云
    theme(blobs) { blobs = blobs || null; if (this.blobs !== blobs) { this.blobs = blobs; this.build(); } },
    build() {
        // 像素化星云：低分辨率绘制后放大
        const nw = 100, nh = 250, c = document.createElement('canvas'); c.width = nw; c.height = nh;
        const g = c.getContext('2d');
        const blobs = this.blobs || [[20, 40, 34, '180,92,255', 0.18], [80, 110, 40, '0,145,199', 0.16], [30, 170, 30, '255,42,85', 0.08], [70, 220, 36, '106,34,201', 0.16], [55, 10, 26, '0,229,255', 0.08]];
        for (const [x, y, r, col, a] of blobs) for (const dy of [-nh, 0, nh]) {
            const grd = g.createRadialGradient(x, y + dy, 0, x, y + dy, r);
            grd.addColorStop(0, `rgba(${col},${a})`); grd.addColorStop(1, `rgba(${col},0)`);
            g.fillStyle = grd; g.fillRect(0, 0, nw, nh);
        }
        // 有序抖动：让渐变呈现像素颗粒
        const img = g.getImageData(0, 0, nw, nh), d = img.data, bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
        for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) {
            const i = (y * nw + x) * 4, t = (bayer[(y % 4) * 4 + (x % 4)] / 16 - 0.5) * 18;
            d[i + 3] = Math.max(0, Math.min(255, Math.round((d[i + 3] + t) / 12) * 12));
        }
        g.putImageData(img, 0, 0);
        this.nebula = c; this.NH = nh * 4;
        // 星点
        this.stars = [];
        const far = ['#2c3157', '#1b2a4a', '#2e1f4d'], mid = ['#4a5180', '#2b5f86', '#5b3a8c'], near = ['#a8f7ff', '#b9c1e6', '#e4c2ff'];
        for (let i = 0; i < 70; i++) this.stars.push({ x: Math.random() * W, y: Math.random() * 940, sp: 0.15 + Math.random() * 0.1, s: 1, c: pick(far), tw: Math.random() * 6 });
        for (let i = 0; i < 28; i++) this.stars.push({ x: Math.random() * W, y: Math.random() * 940, sp: 0.5 + Math.random() * 0.3, s: 2, c: pick(mid), tw: Math.random() * 6 });
        for (let i = 0; i < 8; i++) this.stars.push({ x: Math.random() * W, y: Math.random() * 940, sp: 2.2 + Math.random(), s: 3, c: pick(near), tw: 0 });
        this.rocks = [];
        for (let i = 0; i < 4; i++) this.rocks.push({ x: Math.random() * W, y: Math.random() * 940, sp: 0.35 + Math.random() * 0.25, big: i % 2 === 0, r: Math.random() * TAU, vr: (Math.random() - 0.5) * 0.004 });
        // 暗角
        const v = document.createElement('canvas'); v.width = W; v.height = height;
        const vg = v.getContext('2d'), rg = vg.createRadialGradient(W / 2, height / 2, Math.min(W, height) * 0.35, W / 2, height / 2, Math.max(W, height) * 0.62);
        rg.addColorStop(0, 'rgba(255,42,85,0)'); rg.addColorStop(1, 'rgba(255,42,85,0.65)');
        vg.fillStyle = rg; vg.fillRect(0, 0, W, height);
        this.vignette = v;
    },
    speed() {
        let s = 1;
        if (player && player.skillActiveTimer > 0 && !isAttract) s = 3.2;
        if (gameState !== 'PLAYING' && !isAttract) s = 0.25;
        return s;
    },
    draw(g, moving) {
        const neon = !isAttract && getCassette().mode === 'rhythm';
        const sp = moving ? this.speed() : 0;
        // 底色 + 星云：先在 1/4 分辨率的缓冲里合成，再整张放大铺一次。
        // 全屏渐变填充在软件渲染的低端机上很贵，这样每帧只剩一次不透明的全屏贴图。
        this.scroll = (this.scroll + 0.2 * sp) % this.NH;
        const bw = this.nebula.width, nh = this.nebula.height, bh = Math.ceil(height * bw / W) + 2, k = W / bw;
        if (!this.buf || this.buf.height !== bh) {
            this.buf = document.createElement('canvas'); this.buf.width = bw; this.buf.height = bh;
            this.bufG = this.buf.getContext('2d', { alpha: false }); this.grdKey = null;
        }
        const b = this.bufG;
        if (this.grdKey !== neon) {
            const grd = b.createLinearGradient(0, 0, 0, bh);
            if (neon) { grd.addColorStop(0, '#12041f'); grd.addColorStop(1, '#05060f'); }
            else { grd.addColorStop(0, '#070818'); grd.addColorStop(1, '#05060f'); }
            this.grd = grd; this.grdKey = neon;
        }
        b.fillStyle = this.grd; b.fillRect(0, 0, bw, bh);
        // 缓冲第 r 行对应画面 y = (r - 1 + fr) * k：整数行贴星云，小数部分在放大时补偿，滚动依旧平滑
        const off = this.scroll / k, io = Math.floor(off), fr = off - io;
        b.globalAlpha = neon ? 0.5 : 1;
        b.drawImage(this.nebula, 0, io - nh + 1);
        b.drawImage(this.nebula, 0, io + 1);
        b.globalAlpha = 1;
        g.drawImage(this.buf, 0, (fr - 1) * k, W, bh * k);
        if (neon) this.drawGrid(g);
        // 星点
        for (const s of this.stars) {
            s.y += s.sp * sp; if (s.y > height + 10) { s.y = -10; s.x = Math.random() * W; }
            g.fillStyle = s.c;
            if (s.s === 3) { g.globalAlpha = 0.7; g.fillRect(s.x, s.y, 1, 3 + s.sp * (sp > 1.5 ? 8 : 2)); }
            else { g.globalAlpha = s.s === 1 ? 0.55 + Math.sin(frameCount * 0.05 + s.tw) * 0.3 : 0.9; g.fillRect(s.x, s.y, s.s === 2 ? 1 : 1, s.s === 2 ? 2 : 1); }
        }
        g.globalAlpha = 1;
        // 远景陨石
        if (!neon) for (const r of this.rocks) {
            r.y += r.sp * sp; r.r += r.vr * sp; if (r.y > height + 40) { r.y = -40; r.x = Math.random() * W; }
            const spr = r.big ? sprites.rock2 : sprites.rock1;
            g.save(); g.translate(Math.round(r.x), Math.round(r.y)); g.rotate(Math.round(r.r / (Math.PI / 2)) * (Math.PI / 2)); g.drawImage(spr, -spr.width / 2, -spr.height / 2); g.restore();
        }
    },
    // 霓虹幻灭：俯视网格随节拍脉冲
    drawGrid(g) {
        const cas = getCassette(), beat = 60 / (cas.bpm || 150), t = musicTime() - (cas.beatOffset || 0);
        const ph = ((t % beat) + beat) % beat / beat, pulse = Math.pow(1 - ph, 3);
        const bar = Math.floor(t / beat) % 4 === 0;
        const step = 40, off = (t / beat) * step % step;
        g.lineWidth = 1;
        g.strokeStyle = `rgba(255,61,240,${0.1 + pulse * 0.28})`;
        g.beginPath();
        for (let y = -step + off; y < height; y += step) { g.moveTo(0, Math.round(y) + 0.5); g.lineTo(W, Math.round(y) + 0.5); }
        g.stroke();
        g.strokeStyle = `rgba(0,229,255,${0.08 + pulse * 0.2})`;
        g.beginPath();
        for (let x = 20; x < W; x += step) { g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, height); }
        g.stroke();
        if (bar && pulse > 0.05) {
            g.strokeStyle = `rgba(255,210,63,${pulse * 0.35})`; g.lineWidth = 2;
            g.beginPath(); g.arc(W / 2, height * 0.45, 40 + (1 - pulse) * 360, 0, TAU); g.stroke();
        }
        // 底部危险线（漏怪判定区）
        g.fillStyle = `rgba(255,61,240,${0.25 + pulse * 0.35})`; g.fillRect(0, height - 3, W, 3);
    }
};

// ═════════════════════ 主循环 ═════════════════════
let lastTs = 0, acc = 0, fpsT = 0, fpsN = 0, fps = 60, lastBW = 0;
const STEP = 1000 / 60;

function frame(ts) {
    requestAnimationFrame(frame);
    if (!lastTs) lastTs = ts;
    let dt = ts - lastTs; lastTs = ts;
    if (dt > 250) dt = STEP;
    acc += dt;
    let n = 0;
    while (acc >= STEP - 1.5 && n < 4) { tick(); acc -= STEP; n++; }
    if (n >= 4) acc = 0;
    if (acc < -STEP) acc = 0;
    render();
    fpsN++; if (ts - fpsT > 500) { fps = Math.round(fpsN * 1000 / (ts - fpsT)); fpsN = 0; fpsT = ts; }
}

function tick() {
    frameCount++;
    if (nuclearBW > 0 && gameState !== 'PAUSED' && gameState !== 'TERMINAL' && gameState !== 'DRAFT') nuclearBW--;
    Input.poll();
    if (gameState === 'BOOT') return;
    const live = gameState === 'PLAYING' || (gameState === 'TITLE' && isAttract);
    if (!live) { if (gameState === 'RESULTS') updateWorld(false); return; }
    if (hitStopFrames > 0) { hitStopFrames--; return; }
    if (isAttract) { Attract.update(); updateWorld(true); return; }

    // —— 关卡时间与导演 ——
    if (endingState === 'none') {
        levelFrames++;
        if (rhythm) { updateRhythmClock(); gameTimeSeconds = Math.floor(rhythm.clock); }
        else gameTimeSeconds = Math.floor(levelFrames / 60);
        const cas = getCassette();
        if (cas.mode === 'campaign' && cas.script) cas.script(gameTimeSeconds, levelFrames);
        else if (cas.mode === 'rhythm') { DirectorSystem.update(rhythm.clock); checkRhythmEnd(cas); }
        else if (cas.mode === 'endless') updateEndlessDirector();
        if (levelFrames % 60 === 0) {
            const sc = WORKSHOP.data.scaling || { hpDiv: 100, hpPow: 1.2, hpMul: 0.4 }, dc = DIFF_CONFIG[currentDifficulty];
            levelHpMultiplier = Math.min(dc.hpCap || 9, 1 + Math.pow(gameTimeSeconds / sc.hpDiv, sc.hpPow) * sc.hpMul) * (1 + (cas.levelHpBoost || 0));
            if (shopInflation > 0) shopInflation = Math.max(0, shopInflation - WORKSHOP.data.economy.cooling_rate);
            Tutorial.tick();
        }
    }
    // —— 技能计时 ——
    if (player.skillActiveTimer > 0) {
        if (--player.skillActiveTimer === 0) {
            player.skillCdTimer = Math.round(600 * (1 - Math.min(0.5, (player.upgrades.skill_cd || 0) * 0.10)));
            sfx('skillEnd');
            Mods.onSkillEnd();
        }
    } else if (player.skillCdTimer > 0) player.skillCdTimer--;
    else if (endingState === 'none') gainSkillEnergy(0.035 * Mods.naturalCharge());
    const full = player.skillEnergy >= player.maxSkillEnergy && player.skillCdTimer <= 0 && player.skillActiveTimer <= 0;
    if (full && !wasSkillFull) {
        sfx('skillReady'); uiOffsets.skill.vy -= 8;
        if (!tutorial.skill) UI.hint(isTouchDevice ? '能量充满！点击右下角<b>超载</b>按钮' : '能量充满！按 <b>空格</b> 释放「超载」', 5000);
    }
    wasSkillFull = full;
    if (comboTimer > 0 && --comboTimer === 0) comboCount = 0;

    updateWorld(true);
    if (endingState !== 'none') updateEnding();

    // 低耐久心跳
    if (player.hp > 0 && player.hp / player.maxHp < 0.3 && endingState === 'none') { if (++heartbeatT % 50 === 0) sfx('heartbeat'); } else heartbeatT = 0;
}

function updateWorld(active) {
    const alive = player && (player.hp > 0 || player.demo) && endingState !== 'playerDead';
    if (active && alive) { player.update(); Arsenal.update(); Mods.tick(); }
    for (const b of bullets) b.update();
    for (const e of enemies) if (e.active && !Armory.skipEnemy(e)) e.update();   // EMP 瘫痪 / 时滞减速
    for (const b of enemyBullets) if (!Armory.skipBullet(b)) b.update();
    for (const it of items) it.update();
    for (const p of particles) p.update();
    for (const f of effects) f.update();
    Bestiary.update();
    for (const t of floatingTexts) t.update();
    if (pendingFX.length) {
        // 先摘出到期项再执行：回调里新推入的延迟特效（分叉闪电、连锁冲击）留到之后的帧
        const now = frameCount, due = [];
        pendingFX = pendingFX.filter(p => (now >= p.at ? (due.push(p), false) : true));
        for (const p of due) p.fn();
    }
    collide();
    bullets = bullets.filter(b => b.active);
    enemies = enemies.filter(e => e.active);
    enemyBullets = enemyBullets.filter(b => b.active);
    items = items.filter(i => i.active);
    particles = particles.filter(p => p.active);
    effects = effects.filter(f => f.active);
    floatingTexts = floatingTexts.filter(t => t.active);
    if (bossRef && !bossRef.active && endingState !== 'bossDead') bossRef = null;
}

// 子弹 → 敌机
function collide() {
    if (!player) return;
    const aoeLv = player.eq('aoe'), burnLv = player.eq('afterburn');
    for (const b of bullets) {
        if (!b.active) continue;
        for (const e of enemies) {
            if (!e.active || e.hp <= 0 || e.intangible || b.hitEnemies.has(e)) continue;
            const hw = e.w * e.scale / 2 + b.w / 2, hh = e.h * e.scale / 2 + b.h / 2;
            if (Math.abs(b.x - e.x) > hw || Math.abs(b.y - e.y) > hh) continue;
            const crit = b.forceCrit || Math.random() < b.critRate;
            const dmg = crit ? b.damage * b.critDamage : b.damage;
            b.hitEnemies.add(e);
            e.takeDamage(dmg, true, crit, b.dmgType || 'normal');
            const proc = !b.isRFA && b.color !== 'wing' && !b.noProc;   // 副武器 / 浮游炮 / 衍生子弹不触发爆裂、余烬与芯片
            const pk = b.procK ?? 1;   // 多弹丸主炮（霰弹 / 针刺）按弹丸数折算触发率
            if (proc) Mods.onHit(e, dmg, crit, 'bullet', pk);
            if (b.isP2) { b.active = false; triggerP2Explosion(b.x, b.y, b.damage); break; }
            if (proc && aoeLv > 0 && (pk >= 1 || Math.random() < pk)) triggerAOE(b.x, b.y);
            if (proc && burnLv > 0 && Math.random() < burnLv * 0.25 * 0.35 * pk) {
                let n = 0; for (const f of effects) if (f instanceof BurnZone) n++;
                if (n < 6) effects.push(new BurnZone(b.x, b.y, player.getStat('damage') * 0.3, 26));
            }
            if (b.pierceCount > 0) { b.pierceCount--; b.damage *= b.pierceRetain; }
            else { b.active = false; break; }
        }
    }
}

function checkRhythmEnd(cas) {
    const t = rhythm.clock, end = cas.endTime || 103;
    if (t < end) return;
    const left = enemies.filter(e => e.active && !e.isDecor).length;
    if (left === 0 || t > end + 6) startEnding('victory');
}

// ═════════════════════ 结局演出 ═════════════════════
function startEnding(type) {
    if (endingState !== 'none' || isAttract) return;
    endingState = type;
    UI.clearHint();
    if (type === 'playerDead') {
        endingTimer = 150; endingVictory = false;
        createExplosion(player.x, player.y, '#00e5ff', 60, 'big');
        createExplosion(player.x, player.y, '#ffd23f', 30, 'big');
        triggerShake(20, 30); flashScreen('255,255,255', 0.7); hitStop(12);
        sfx('explodeL'); AudioSystem.setMuffle(true);
    } else if (type === 'bossDead') {
        endingTimer = 230; endingVictory = true;
        enemyBullets.length = 0;
        triggerShake(8, 200); hitStop(14); flashScreen('255,255,255', 0.6);
        AudioSystem.fadeOutAll(3.5);
    } else if (type === 'victory') {
        endingTimer = 100; endingVictory = true;
        for (const e of enemies) if (e.active) e.die(false, 'clear');
        enemyBullets.length = 0;
        flashScreen('255,61,240', 0.4);
        UI.waveBanner({ name: '演出完成', en: 'SHOW COMPLETE', color: '#ff3df0', isToast: true, kicker: 'NEON CRASH' });
    }
}
function updateEnding() {
    endingTimer--;
    if (endingState === 'bossDead' && bossRef) {
        const b = bossRef;
        if (endingTimer > 40 && endingTimer % 7 === 0) {
            createExplosion(b.x + rnd(-46, 46), b.y + rnd(-36, 36), pick(['#ff2a55', '#ffd23f', '#b45cff', '#ffffff']), 14, 'mid');
            sfx('explodeS'); triggerShake(6, 6);
        }
        if (endingTimer === 40) {
            createExplosion(b.x, b.y, '#ffffff', 90, 'big'); createExplosion(b.x, b.y, '#ffd23f', 50, 'big');
            effects.push(new RingFX(b.x, b.y, 420, '#ffffff', 40, 8));
            flashScreen('255,255,255', 1); hitStop(16); triggerShake(28, 40); sfx('explodeL');
            b.active = false;
            for (const e of enemies) if (e.active && e !== b) e.die(false, 'clear');
            for (let i = 0; i < 10; i++) items.push(new Item(b.x + rnd(-50, 50), b.y + rnd(-30, 30), 'pt_core', 1));
        }
    }
    if (endingTimer <= 0) finishRun(endingVictory);
}

// ═════════════════════ 渲染 ═════════════════════
function render() {
    const g = ctx;
    g.setTransform(canvas.width / W, 0, 0, canvas.height / height, 0, 0);
    g.imageSmoothingEnabled = false;
    if (gameState === 'BOOT') { g.fillStyle = '#000'; g.fillRect(0, 0, W, height); return; }
    const moving = gameState === 'PLAYING' || gameState === 'TITLE' || gameState === 'RESULTS';
    Background.draw(g, moving && hitStopFrames <= 0);

    g.save();
    if (shakeTimer > 0 && gameState === 'PLAYING') {
        const k = shakeIntensity * (0.4 + 0.6 * shakeTimer / Math.max(1, shakeTimer + 6));
        g.translate(Math.round((Math.random() - 0.5) * k), Math.round((Math.random() - 0.5) * k));
        if (hitStopFrames <= 0) shakeTimer--;
    }
    const showArms = player && endingState !== 'playerDead' && (player.hp > 0 || player.demo) && gameState !== 'RESULTS';
    if (showArms) Arsenal.drawUnder(g);
    Bestiary.drawUnder(g);
    for (const it of items) it.draw(g);
    for (const e of enemies) e.draw(g);
    Mods.drawStatus(g); Armory.drawStatus(g);
    g.globalCompositeOperation = 'lighter';
    for (const b of bullets) b.drawGlow(g);
    g.globalCompositeOperation = 'source-over';
    for (const b of bullets) b.draw(g);
    const showPlayer = player && endingState !== 'playerDead' && (player.hp > 0 || player.demo);
    if (showPlayer) { Arsenal.draw(g); player.draw(g); }
    g.globalCompositeOperation = 'lighter';
    for (const b of enemyBullets) b.drawGlow(g);
    for (const p of particles) p.draw(g);
    g.globalCompositeOperation = 'source-over';
    for (const b of enemyBullets) b.draw(g);
    Bestiary.drawOver(g);
    for (const e of enemies) if (e.drawWarn) e.drawWarn(g);
    for (const f of effects) f.draw(g);
    for (const t of floatingTexts) t.draw(g);
    g.restore();

    // 屏幕层：低耐久暗角 / 受击闪红 / 闪屏
    if (player && !isAttract) {
        const k = player.hp / player.maxHp;
        let va = damageVignette * 0.8;
        if (k < 0.3 && player.hp > 0) va = Math.max(va, 0.35 + Math.sin(frameCount * 0.12) * 0.2);
        if (va > 0.01) { g.globalAlpha = Math.min(1, va); g.drawImage(Background.vignette, 0, 0, W, height); g.globalAlpha = 1; }
        if (gameState === 'PLAYING') damageVignette *= 0.9;
    }
    // PNAM-1 核爆：画面短暂褪为黑白
    const bw = nuclearBW > 0 && !isAttract && config.flash ? Math.min(1, nuclearBW / 20) : 0;
    if (bw !== lastBW) { canvas.style.filter = bw > 0 ? `grayscale(${bw.toFixed(2)}) contrast(${(1 + bw * 0.3).toFixed(2)})` : ''; lastBW = bw; }
    if (flashAlpha > 0.01) {
        g.fillStyle = `rgba(${flashColor},${flashAlpha})`; g.fillRect(0, 0, W, height);
        if (gameState === 'PLAYING' || gameState === 'RESULTS') flashAlpha *= 0.86;
    }
    if (player && !isAttract && (gameState === 'PLAYING' || gameState === 'TERMINAL' || gameState === 'PAUSED' || gameState === 'DRAFT')) UI.updateHUD();
    if (frameCount % 6 === 0) UI.updatePanels();
    if (currentLevel === 'debug' && !isAttract && gameState === 'PLAYING' && frameCount % 10 === 0) {
        UI.el.debugHud.textContent = `FPS ${fps}\nENEMY ${enemies.length}\nBULLET ${bullets.length}/${enemyBullets.length}\nFX ${particles.length}\nT ${gameTimeSeconds}s  THREAT ${director ? director.score.toFixed(2) : '-'}\nPTS ${director ? director.points.toFixed(1) : '-'}${isTouchDevice ? '' : '\n[G]BOSS [N]+10PT [X]CLEAR'}`;
    }
}

// 波次信息（HUD / 侧面板）
function currentWaveInfo() {
    const cas = getCassette();
    if (cas.mode === 'campaign') {
        const st = cas.state, wave = cas.timeline[st.currentWave] || cas.timeline[cas.timeline.length - 1];
        const info = waveInfo(cas, Math.min(st.currentWave, cas.timeline.length - 1));
        const meta = (wave.type === 'p8_boss' && cas.bossWave) || WORKSHOP.waveNames[wave.type] || { name: wave.type, color: '#ffffff' };
        const dur = wave.duration || (wave.exitConditions ? (wave.exitConditions.rules.find(r => r.type === 'time_limit') || {}).value : 0) || 1;
        const idx = info.isRest ? 'REST' : (info.isBoss ? 'BOSS' : `WAVE ${pad2(info.index)}/${pad2(info.total)}`);
        return { idx, name: meta.name, color: meta.color, prog: info.isBoss ? 1 : st.waveTimer / dur, rest: info.isRest, panelLabel: 'WAVE', panel: info.isBoss ? 'BOSS' : `${pad2(info.index)}/${pad2(info.total)}` };
    }
    if (cas.mode === 'rhythm') {
        const t = rhythm ? rhythm.clock : 0, end = cas.endTime || 103;
        return { idx: `${fmtTime(t)} / ${fmtTime(end)}`, name: sectionName ? sectionName.name : '序曲', color: sectionName ? sectionName.color : '#ff3df0', prog: t / end, panelLabel: 'TRACK', panel: fmtTime(t) };
    }
    const lv = director ? Math.max(1, Math.floor(director.score)) : 1;
    const next = director ? director.nextBoss - gameTimeSeconds : 0;
    return { idx: `T+${fmtTime(gameTimeSeconds)}`, name: director && director.state === 'COOLDOWN' ? '补给中' : `威胁等级 ${lv}`, color: director && director.state === 'COOLDOWN' ? '#3dff8a' : '#b45cff', prog: 1 - Math.max(0, next) / getCassette().director.bossEvery, panelLabel: 'TIME', panel: fmtTime(gameTimeSeconds) };
}

// ═════════════════════ 流程 ═════════════════════
function resetWorld() {
    bullets = []; enemyBullets = []; enemies = []; particles = []; items = []; floatingTexts = []; effects = []; pendingFX = [];
    nuclearBW = 0; Arsenal.reset(null);
    score = 0; comboCount = 0; comboTimer = 0; frameCount = frameCount || 0; levelFrames = 0; gameTimeSeconds = 0;
    endingState = 'none'; endingTimer = 0; shakeTimer = 0; hitStopFrames = 0; flashAlpha = 0; damageVignette = 0;
    isBossSpawned = false; bossRef = null; specialKamikazeMisses = 0; levelHpMultiplier = 1;
    shopInflation = 0; currentShopItems = []; taggedItemId = null;
    Mods.reset(); Bestiary.reset(); Draft.pending = 0; Draft.at = 0; Draft.q = []; Draft.cur = null;
    stats = newStats(); uiOffsets = newOffsets(); director = null; rhythm = null; sectionName = null;
    wasSkillFull = false;
}

// ═════════════════════ 机库 / 挂载 / 存档点 ═════════════════════
let lastRun = { ship: 'rt1', loadout: null };
function loadoutPrefs() { return Store.get('pxrog.loadout', {}) || {}; }
// 某机体的挂载：优先读取玩家上次的选择，缺失或失效的挂点回落到默认
function loadoutFor(shipId) {
    const ship = SHIPS[shipId] || SHIPS.rt1, def = ship.defaults || {}, pref = loadoutPrefs()[shipId] || {};
    const pickW = (arr, i) => (arr && WINGMAN_TYPES[arr[i]]) ? arr[i] : null;
    const pickS = (arr, i) => (arr && SUBWEAPON_TYPES[arr[i]]) ? arr[i] : null;
    return {
        primary: PRIMARY_TYPES[pref.primary] ? pref.primary : (def.primary || 'none'),
        wingman: (ship.wingmanGroups || []).map((_, i) => pickW(pref.wingman, i) || pickW(def.wingman, i) || 'as1'),
        subweapon: (ship.subweaponGroups || []).map((_, i) => pickS(pref.subweapon, i) || pickS(def.subweapon, i) || 'rfa')
    };
}
function saveLoadoutPref(shipId, lo) { const all = loadoutPrefs(); all[shipId] = lo; Store.set('pxrog.loadout', all); Store.set('pxrog.ship', shipId); }
function applyLoadout(p, lo) {
    p.loadout = { primary: PRIMARY_TYPES[lo.primary] ? lo.primary : 'none', wingman: lo.wingman.slice(), subweapon: lo.subweapon.slice() };
    const e = p.equipment.proto2;
    if (e && p.loadout.primary === 'proto2') { e.owned = true; e.level = 1; e.equipped = true; e.canUnequip = false; }
}

// 存档点：战役进入休整期时自动保存，阵亡后可从最近的休整期继续
function ckptKey(level) { return 'pxrog.ckpt.' + level; }
function getCheckpoint(level) { const c = Store.get(ckptKey(level), null); return c && c.v === 6 && SHIPS[c.ship] ? c : null; }
function clearCheckpoint(level) { try { localStorage.removeItem(ckptKey(level)); } catch (e) {} }
function saveCheckpoint() {
    if (!player || isAttract || currentLevel === 'debug') return;
    const cas = getCassette();
    if (cas.mode !== 'campaign' || !cas.state) return;
    const eq = {};
    for (const id in player.equipment) { const e = player.equipment[id]; if (e.owned) eq[id] = { level: e.level, equipped: e.equipped }; }
    Store.set(ckptKey(currentLevel), {
        v: 6, level: currentLevel, diff: currentDifficulty, ship: player.shipId, loadout: player.loadout,
        wave: cas.state.currentWave, frames: levelFrames, score, stats, shopInflation, at: Date.now(),
        rng: econSeed, tagged: taggedItemId, shelf: currentShopItems.map(o => o.soldOut ? { id: o.id, s: 1 } : { id: o.id }),
        p: { hp: player.hp, pt: player.pt, armor: player.armor, upgrades: player.upgrades, tech: player.tech, equipment: eq, skillEnergy: player.skillEnergy }
    });
}
function restoreShelf(ck) {
    if (typeof ck.rng !== 'number') return;
    econSeed = ck.rng >>> 0; taggedItemId = ck.tagged || null;
    const byId = id => upgradePool.find(it => it.id === id);
    currentShopItems = (ck.shelf || []).map(o => { const it = byId(o.id); return !it ? null : o.s ? { soldOut: true, id: it.id, name: it.name, rarity: it.rarity } : it; }).filter(Boolean);
}
function restoreCheckpoint(ck) {
    const cas = getCassette(), p = ck.p;
    Object.assign(player.upgrades, p.upgrades || {});
    Object.assign(player.tech, p.tech || {});
    for (const id in p.equipment || {}) { const e = player.equipment[id]; if (e) { e.owned = true; e.level = p.equipment[id].level; e.equipped = p.equipment[id].equipped; } }
    player.hp = Math.min(player.maxHp, p.hp); player.pt = p.pt; player.armor = p.armor || 0; player.skillEnergy = p.skillEnergy || 0;
    score = ck.score || 0; levelFrames = ck.frames || 0; gameTimeSeconds = Math.floor(levelFrames / 60);
    shopInflation = ck.shopInflation || 0;
    stats = Object.assign(newStats(), ck.stats || {});
    cas.state.currentWave = ck.wave;
}

// 选择模式：战役 / 无尽进入机库；霓虹幻灭使用固定机体
function openMode(levelId) {
    if (gameState !== 'TITLE') return;
    const cas = WORKSHOP.cassettes[levelId];
    if (!cas) return;
    sfx('click');
    if (cas.mode === 'rhythm') { startGame(levelId); return; }
    UI.openHangar(levelId);
}
function launchFromHangar() {
    const h = UI.hangar;
    if (!h || gameState !== 'TITLE') return;
    saveLoadoutPref(h.ship, h.loadout);
    startGame(h.level, { ship: h.ship, loadout: h.loadout });
}
function resumeCheckpoint(level) {
    const ck = getCheckpoint(level);
    if (!ck) { sfx('deny'); return; }
    startGame(level, { checkpoint: ck });
}

function startGame(levelId, opts) {
    if (gameState === 'BOOT') return;
    opts = opts || {};
    currentLevel = WORKSHOP.cassettes[levelId] ? levelId : 'sector1';
    isAttract = false;
    rebuildPools(); initSprites();
    resetWorld();
    const cas = getCassette(), ck = opts.checkpoint || null;
    if (ck) currentDifficulty = ck.diff;
    Background.theme(cas.nebula);
    levelOverrides = cas.overrides || {};
    const rhythmMode = cas.mode === 'rhythm';
    const shipId = rhythmMode ? 'rt1' : (ck ? ck.ship : (SHIPS[opts.ship] ? opts.ship : 'rt1'));
    player = new Player(false, shipId);
    if (!rhythmMode) applyLoadout(player, ck ? ck.loadout : (opts.loadout || loadoutFor(shipId)));
    if (!rhythmMode && player.ship.startUps) for (const k in player.ship.startUps) player.upgrades[k] = Math.max(player.upgrades[k] || 0, player.ship.startUps[k]);
    lastRun = { ship: shipId, loadout: rhythmMode ? null : JSON.parse(JSON.stringify(player.loadout)) };
    if (cas.startPT) player.pt = cas.startPT;
    if (cas.state) Object.assign(cas.state, { currentWave: 0, waveTimer: 0, spawned: 0, lastSpawn: 0, timerDone: false, waitFrames: 0, announced: false });
    if (ck && cas.state) restoreCheckpoint(ck);
    Arsenal.reset(player);
    Mods.refresh(false);
    DirectorSystem.load(cas.choreography);
    if (cas.mode === 'endless') director = { points: 0, state: 'BUILDUP', stateTimer: 0, score: 1, healType: null, bossTier: 0, nextBoss: cas.director.bossEvery };
    if (!ck) econReseed();
    generateShopItems();
    if (ck) restoreShelf(ck);
    Input.pointers.clear(); Input.ctrl = null;

    AudioSystem.unlock();
    AudioSystem.setMuffle(false);
    if (cas.mode === 'rhythm') {
        rhythm = { clock: 0, audio: true, fallback: false, stall: 0 };
        AudioSystem.playTrack('bgm', { restart: true, fade: 0.05 });
        AudioSystem.setLoop(false);
        if (!AudioSystem.tracks.bgm || !globalAudioCtx) rhythm.fallback = true;
    } else {
        AudioSystem.playTrack('bgm', { restart: true, fade: 0.8 });
        AudioSystem.setLoop(true);
    }
    UI.resetHUDCache();
    UI.el.bossBar.classList.add('off');
    UI.show(null); UI.setHUD(true); UI.clearHint();
    UI.el.debugHud.classList.toggle('off', currentLevel !== 'debug');
    gameState = 'PLAYING';
    Tutorial.onStart();
    if (cas.mode === 'endless') setTimeout(() => { if (gameState === 'PLAYING') UI.waveBanner({ name: cas.short, en: currentLevel === 'debug' ? (isTouchDevice ? 'SANDBOX' : 'SANDBOX · G BOSS · N +10 PT · X CLEAR') : 'ENDLESS · SURVIVE', keepEn: true, color: '#b45cff', isToast: true, kicker: 'DIRECTOR ONLINE' }); }, 500);
    if (ck) setTimeout(() => { if (gameState === 'PLAYING') showSystemMessage('>> 已从存档点恢复：休整期', '#3dff8a'); }, 400);
}

function restartGame() { startGame(currentLevel, { ship: lastRun.ship, loadout: lastRun.loadout }); }

function quitToTitle() {
    gameState = 'TITLE';
    endingState = 'none';
    UI.setHUD(false); UI.el.debugHud.classList.add('off');
    UI.el.warning.classList.add('off'); UI.el.banner.classList.remove('show'); UI.clearHint();
    Attract.start();
    UI.show('title');
    AudioSystem.setLoop(true);
    if (!AudioSystem.isTrackPlaying() || AudioSystem.current !== 'bgm') AudioSystem.playTrack('bgm', { restart: true, fade: 1.2 });
    AudioSystem.setMuffle(true);
}

function togglePause() {
    if (gameState === 'PLAYING') {
        if (endingState !== 'none') return;
        gameState = 'PAUSED';
        EventBus.emit('UI_OPENED');
        if (rhythm) AudioSystem.pauseTrack();
        sfx('click');
        UI.openPause();
    } else if (gameState === 'PAUSED') {
        gameState = 'PLAYING';
        EventBus.emit('UI_CLOSED');
        if (rhythm && !rhythm.fallback) AudioSystem.resumeTrack();
        UI.show(null);
        if (player) { player.targetX = player.x; player.targetY = player.y; }
        Input.ctrl = null; Input.pointers.clear();
    }
}

function toggleTerminal() {
    if (gameState === 'PLAYING') {
        if (endingState !== 'none') return;
        gameState = 'TERMINAL';
        EventBus.emit('UI_OPENED');
        if (rhythm) AudioSystem.pauseTrack();
        sfx('click');
        UI.renderTerminal(); UI.show('terminal'); UI.clearHint();
        if (!tutorial.terminal) { tutorial.terminal = true; saveTutorial(); }
    } else if (gameState === 'TERMINAL') {
        gameState = 'PLAYING';
        EventBus.emit('UI_CLOSED');
        if (rhythm && !rhythm.fallback) AudioSystem.resumeTrack();
        sfx('click');
        UI.show(null);
        if (player) { player.targetX = player.x; player.targetY = player.y; }
        Input.ctrl = null; Input.pointers.clear();
    }
}

function selectDifficulty(i) {
    currentDifficulty = i; Store.set('pxrog.diff', i);
    sfx('click'); UI.refreshTitle();
}

// Boss 火力复评：出场后玩家火力继续上涨时，装甲按同一条曲线追加（只升不降，锁血比例保持不变）
function bossRescan() {
    const b = bossRef;
    if (!b || !b.active || b.hp <= 0 || isAttract || !player || player.demo || typeof firepowerRatio !== 'function') return;
    const B = WORKSHOP.data.boss || {}, cap = B.scaleCap || 120;
    const r = clamp(firepowerRatio(), 1, cap), old = clamp(b.fpRatio || 1, 1, cap);
    if (r <= old * 1.02) return;
    const k = Math.pow(r / old, B.scaleExp ?? 0.75);
    b.hp *= k; b.maxHp *= k; b.armorMul *= k; b.fpRatio = r;
    showSystemMessage(`>> ${b.short}重新扫描火力：装甲追加 +${Math.round((k - 1) * 100)}%`, '#e4c2ff');
}

function computeRank(victory) {
    const cas = getCassette();
    if (cas.mode === 'endless') {
        const t = levelFrames / 60;
        return t >= 600 ? 'S' : t >= 420 ? 'A' : t >= 300 ? 'B' : t >= 180 ? 'C' : 'D';
    }
    const killRate = stats.kills / Math.max(1, stats.spawned);
    let v = killRate * 100 + (victory ? 25 : -10);
    if (cas.mode === 'rhythm') v += (stats.perfects / Math.max(1, stats.rams)) * 25 - stats.leaks * 1.5;
    else v -= (stats.hits - stats.armorHits) * 2.5 + stats.armorHits;   // 护甲完全吸收的受击减轻扣分
    return v >= 95 ? 'S' : v >= 80 ? 'A' : v >= 65 ? 'B' : v >= 50 ? 'C' : 'D';
}

function finishRun(victory) {
    if (gameState === 'RESULTS') return;
    const cas = getCassette(), d = DIFF_CONFIG[currentDifficulty];
    gameState = 'RESULTS';
    endingState = 'none';
    UI.setHUD(false); UI.el.debugHud.classList.add('off');
    EventBus.emit('SYS_LEVEL_EXITED');
    if (victory) sfx('victory'); else sfx('defeat');
    const rank = computeRank(victory);
    const key = `${currentLevel}@${currentDifficulty}`;
    const prev = bestRecords[key];
    const isRecord = currentLevel !== 'debug' && (!prev || score > prev.score);
    if (isRecord) { bestRecords[key] = { score, rank, time: Math.round(levelFrames / 60) }; Store.set('pxrog.best', bestRecords); }
    let unlock = '';
    if (victory) clearCheckpoint(currentLevel);
    const abyss = victory && currentDifficulty === 3 && currentLevel !== 'debug';
    if (abyss && !abyssCleared) { abyssCleared = true; Store.set('pixelRogueAbyssCleared', true); unlock = '[DATABASE UNLOCKED] 你征服了深渊。'; }
    const t = levelFrames / 60;
    const rows = [
        ['用时', fmtTime(t), ''],
        ['击毁', `${stats.kills} / ${stats.spawned}`, ''],
        ['最高连击', `${stats.maxCombo}`, 'cyan'],
        ['获得算力', `${stats.ptEarned.toFixed(1)} PT`, 'gold'],
        ['交易次数', `${stats.purchases}`, '']
    ];
    // 武装战报：只列出本局实际出现过的数据
    const arms = [];
    if (stats.armsFired) arms.push(['手动武装', `${stats.armsFired} 次`, 'orange']);
    if (stats.intercepts) arms.push(['拦截敌弹', `${stats.intercepts}`, 'cyan']);
    if (stats.nukes) arms.push(['核打击', `${stats.nukes}`, 'gold']);
    if (stats.grazes) arms.push(['擦弹', `${stats.grazes}`, 'violet']);
    if (stats.mended >= 1) arms.push(['僚机修复', `${Math.round(stats.mended)}`, 'green']);
    if (stats.armorAbsorbed >= 1) arms.push(['护甲承伤', `${Math.round(stats.armorAbsorbed)}`, 'gold']);
    if (stats.crystals) arms.push(['紫晶', `${stats.crystals}`, 'violet']);
    rows.push(...arms.slice(0, 3));
    const chips = upgradePool.filter(u => u.type === 'perk' && (player.upgrades[u.id] || 0) > 0).length;
    if (chips) rows.push(['战术芯片', `${chips} 枚`, 'cyan']);
    if (cas.mode === 'rhythm') rows.splice(2, 0, ['PERFECT 撞击', `${stats.perfects} / ${stats.rams}`, 'gold'], ['漏怪', `${stats.leaks}`, 'red']);
    else rows.splice(2, 0, ['受击次数', `${stats.hits}`, stats.hits ? 'red' : 'green']);
    let title, kicker;
    if (cas.mode === 'endless') { title = '信号消逝'; kicker = `SURVIVED ${fmtTime(t)}`; }
    else if (victory) { title = abyss ? '深渊征服者' : (cas.mode === 'rhythm' ? '演出完成' : '任务完成'); kicker = abyss ? 'ABYSS CLEARED' : (cas.mode === 'rhythm' ? 'SHOW COMPLETE' : 'MISSION COMPLETE'); }
    else { title = cas.mode === 'rhythm' ? '同步率归零' : '信号丢失'; kicker = 'SIGNAL LOST'; }
    const ship = player ? player.ship : SHIPS.rt1;
    UI.showResults({ victory: victory || cas.mode === 'endless', abyss, title, kicker, stage: `${cas.name} · ${d.name}`, ship: cas.mode === 'rhythm' ? null : ship, rank, score, isRecord, stats: rows, unlock,
        canResume: !victory && cas.mode === 'campaign' && !!getCheckpoint(currentLevel) });
    AudioSystem.setMuffle(true);
}

// ═════════════════════ 新手引导 ═════════════════════
const Tutorial = {
    onStart() {
        if (currentLevel === 'debug') return;
        if (getCassette().mode === 'rhythm') {
            // 节奏模式规则与常规关卡完全不同：首次进入必定讲解
            if (!tutorial.rhythm) {
                tutorial.rhythm = true; tutorial.moved = true; saveTutorial();   // 讲解已包含移动操作
                setTimeout(() => {
                    if (gameState === 'PLAYING') UI.hint(`${isTouchDevice ? '<b>滑动</b>' : '<b>WASD / 方向键</b>'}操控战机 · 主动<b>撞击</b>敌机<br>踩准鼓点撞击 = <b>PERFECT</b><br>放过敌机会扣同步率`, 7000, true);
                }, 900);
            }
            return;
        }
        if (!tutorial.moved) setTimeout(() => {
            if (gameState === 'PLAYING' && !tutorial.moved) UI.hint(isTouchDevice ? '在屏幕任意处<b>滑动</b>操控战机<br>战机会自动射击' : '<b>WASD / 方向键</b> 移动 · <b>SHIFT</b> 精确移动<br>也可按住鼠标拖动 · 战机自动射击', 6000, true);
        }, 900);
    },
    tick() {
        if (!player || tutorial.ptHint || getCassette().mode === 'rhythm' || currentLevel === 'debug') return;
        if (player.pt >= 3 && canAffordSomething()) {
            tutorial.ptHint = true; saveTutorial();
            UI.hint(`算力充足！打开<b>战术终端</b>${isTouchDevice ? '（左下角）' : '（E 键）'}<br>${shopLocked() ? '升级<b>科技树</b> · 黑市在休整期开放' : '购买模块或升级<b>科技树</b>'}`, 5500);
        }
    }
};
function saveTutorial() { Store.set('pxrog.tutorial', tutorial); }

// ═════════════════════ 设置 / 工坊 ═════════════════════
function saveSettings() { const o = {}; for (const k in DEFAULT_CONFIG) o[k] = config[k]; Store.set('pxrog.settings', o); }
function applySettings() { AudioSystem.applyVolumes(); UI.el.crt.classList.toggle('off', !config.crt); }
function resetSettings() { Object.assign(config, DEFAULT_CONFIG); saveSettings(); applySettings(); }

function deepMerge(dst, src) {
    for (const k in src) {
        if (src[k] && typeof src[k] === 'object' && !Array.isArray(src[k]) && dst[k] && typeof dst[k] === 'object') deepMerge(dst[k], src[k]);
        else dst[k] = src[k];
    }
    return dst;
}
function applyWorkshopJSON(text) {
    let data;
    try { data = JSON.parse(text); } catch (e) { return { ok: false, error: e.message.slice(0, 80) }; }
    if (!data || typeof data !== 'object' || !data.enemies || !data.items || !data.economy || !data.physics) return { ok: false, error: '缺少 physics / economy / enemies / items 字段' };
    WORKSHOP.data = deepMerge(JSON.parse(WORKSHOP_DEFAULT), data);
    rebuildPools();
    workshopModded = JSON.stringify(WORKSHOP.data) !== WORKSHOP_DEFAULT;
    if (workshopModded) Store.set('pxrog.workshop', WORKSHOP.data); else { try { localStorage.removeItem('pxrog.workshop'); } catch (e) {} }
    return { ok: true };
}
function resetWorkshop() {
    WORKSHOP.data = JSON.parse(WORKSHOP_DEFAULT); rebuildPools(); workshopModded = false;
    try { localStorage.removeItem('pxrog.workshop'); } catch (e) {}
}

// ═════════════════════ 调试沙盒热键 ═════════════════════
function debugKey(c) {
    // G 召唤 Boss · N 算力 +10 · X 清屏（避开 B/K 等战斗按键）
    if (c === 'KeyG' && !isBossSpawned) { director.bossTier++; enemies.push(Bestiary.makeBoss(ENDLESS_BOSSES[(director.bossTier - 1) % ENDLESS_BOSSES.length], width / 2, -70, director.bossTier)); }
    else if (c === 'KeyN') { player.pt += 10; EventBus.emit('PT_GAINED', { amount: 10, big: true }); }
    else if (c === 'KeyX') { for (const e of enemies) if (e.active && !e.isBoss) e.die(true); }
}

// ═════════════════════ 启动 ═════════════════════
let bootReady = false, bootStarted = false;

function loadPersistence() {
    Object.assign(config, Store.get('pxrog.settings', {}));
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches && !Store.get('pxrog.settings', null)) config.shake = false;
    unlockedDifficulty = +Store.get('pixelRogueUnlockedDiff', 0) || 0;
    abyssCleared = !!Store.get('pixelRogueAbyssCleared', false);
    bestRecords = Store.get('pxrog.best', {}) || {};
    tutorial = Store.get('pxrog.tutorial', {}) || {};
    currentDifficulty = Store.get('pxrog.diff', 1);
    if (!(currentDifficulty >= 0 && currentDifficulty <= 3)) currentDifficulty = 1;
    const mod = Store.get('pxrog.workshop', null);
    if (mod) { try { WORKSHOP.data = deepMerge(JSON.parse(WORKSHOP_DEFAULT), mod); rebuildPools(); workshopModded = true; } catch (e) { resetWorkshop(); } }
}

async function boot(hot) {
    canvas = document.getElementById('game');
    ctx = canvas.getContext('2d', { alpha: false });
    isTouchDevice = ('ontouchstart' in window) || navigator.maxTouchPoints > 0 && window.matchMedia('(pointer: coarse)').matches;
    document.body.classList.toggle('touch', isTouchDevice);
    loadPersistence();
    UI.init();
    initSprites();
    layout();
    Input.init();
    Systems.init();
    AudioSystem.bindEvents();
    window.addEventListener('resize', layout);
    document.addEventListener('visibilitychange', () => { if (document.hidden && gameState === 'PLAYING' && endingState === 'none') togglePause(); });
    requestAnimationFrame(frame);

    // 启动日志
    const lines = [[`PXROG ARCADE SYSTEM ${GAME_VERSION}`, ''], ['(C) QUBE STUDIO', 'dim'], ['', ''], ['CHECKING VRAM ......... 640K OK', ''], ['LOADING SPRITES ....... OK', 'ok'], ['LOADING FONTS ........ ', '']];
    for (const [t, c] of lines) { UI.bootLine(t, c); await wait(hot ? 0 : 90); }
    UI.bootProgress(0.35);
    try {
        await Promise.race([Promise.all([document.fonts.load('12px PxPixel', '肉鸽战机'), document.fonts.load('8px "Press Start 2P"', 'A')]), wait(2500)]);
    } catch (e) {}
    UI.el.bootLog.lastChild.textContent += 'OK';
    UI.bootLine('LOADING AUDIO ........ ', '');
    UI.bootProgress(0.6);
    await Promise.race([AudioSystem.preload(), wait(hot ? 300 : 3500)]);
    UI.el.bootLog.lastChild.textContent += 'OK';
    UI.bootLine('DATA AWAKENING ....... READY', 'ok');
    UI.bootProgress(1);
    bootReady = true;
    UI.bootReady();
    UI.screens.boot.addEventListener('pointerdown', bootStart);
    if (hot && hot.gameState && hot.gameState !== 'BOOT') bootStart();
}
function wait(ms) { return new Promise(r => setTimeout(r, ms)); }

function bootStart() {
    if (!bootReady || bootStarted) return;
    bootStarted = true;
    AudioSystem.unlock();
    gameState = 'TITLE';
    quitToTitle();
}

// 热重载：保存少量状态
if (window.claude && window.claude.hot && window.claude.hot.snapshot) window.claude.hot.snapshot(() => ({ gameState: gameState === 'BOOT' ? 'BOOT' : 'TITLE' }));
const __start = data => boot(data && data.gameState ? data : null);
if (window.claude && window.claude.hot && window.claude.hot.ready) window.claude.hot.ready(__start);
else __start(window.claude && window.claude.hot ? window.claude.hot.data : null);
