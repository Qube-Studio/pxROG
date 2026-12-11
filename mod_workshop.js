// === mod_workshop.js ===
// 极客创意工坊：数据驱动与波次引擎
// data 区可在主菜单「数据工坊」中以 JSON 热修改；patterns / cassettes 是关卡“磁带”。

window.WORKSHOP = {
    // 【纯净数据区】
    data: {
        physics: { hp_bounce_force: 0.6, hp_damping: 0.65, skill_vibrate_force: 18, dmg_text_player_speed_x: 3, dmg_text_player_speed_y: -4, dmg_text_player_gravity: 0.25, player_follow: 0.32, key_speed: 5.2, focus_speed: 2.4 },
        scaling: { hpDiv: 100, hpPow: 1.2, hpMul: 0.4 },
        economy: { pt_per_weight: 0.16, inflation_growth: 6.0, refresh_inflation: 4.0, cooling_rate: 0.35, refresh_cost: 1.0, combo_reward_every: 40, combo_reward_base: 1.0, combo_reward_step: 0.5, kill_energy: 1 },
        enemies: {
            "Locator":       { hp: 12,  weight: 1,  unlockTime: 0,   role: 'fodder',  leak: 3 },
            "WandererLow":   { hp: 18,  weight: 3,  unlockTime: 5,   role: 'fodder',  leak: 3 },
            "Kamikaze":      { hp: 18,  weight: 4,  unlockTime: 20,  role: 'special', leak: 2 },
            "LocatorSwarm":  { hp: 18,  weight: 6,  unlockTime: 20,  role: 'swarm',   leak: 3 },
            "WandererHigh":  { hp: 24,  weight: 8,  unlockTime: 15,  role: 'elite',   leak: 4 },
            "Turret":        { hp: 48,  weight: 10, unlockTime: 45,  role: 'elite',   leak: 4 },
            "ArcFlyer":      { hp: 60,  weight: 12, unlockTime: 30,  role: 'special', leak: 0 },
            "WandererSwarm": { hp: 30,  weight: 15, unlockTime: 25,  role: 'swarm',   leak: 4 },
            "KamikazeSwarm": { hp: 12,  weight: 16, unlockTime: 40,  role: 'swarm',   leak: 2 },
            "ArcFlyerSwarm": { hp: 120, weight: 20, unlockTime: 50,  role: 'swarm',   leak: 0 },
            "TurretSwarm":   { hp: 72,  weight: 22, unlockTime: 70,  role: 'swarm',   leak: 5 },
            "KamikazeSpec":  { hp: 160, weight: 25, unlockTime: 60,  role: 'elite',   leak: 6 },
            "Tank":          { hp: 120, weight: 30, unlockTime: 85,  role: 'tank',    leak: 8 },
            "TankSwarm":     { hp: 180, weight: 40, unlockTime: 100, role: 'tank',    leak: 10 },
            "Formation_V_Strike":    { weight: 12, unlockTime: 20, role: 'formation' },
            "Formation_Turret_Wall": { weight: 25, unlockTime: 50, role: 'formation' },
            "Formation_Ambush":      { weight: 28, unlockTime: 65, role: 'formation' }
        },
        items: {
            "high_explosive": { initialCost: 3.0, cost: 1.6, costStep: 1.0, max: 4 },
            "burst_core":     { initialCost: 3.0, cost: 2.6, costStep: 1.4, max: 3 },
            "spread":         { initialCost: 4.0, cost: 3.0, costStep: 0.8, max: 4 },
            "hp_max":         { initialCost: 2.0, cost: 1.6, costStep: 0.6, max: 3 },
            "pierce":         { initialCost: 2.5, cost: 1.4, costStep: 0.8, max: 3 },
            "homing":         { initialCost: 2.8, cost: 1.8, costStep: 0.6, max: 3 },
            "pulse":          { initialCost: 2.4, cost: 1.6, costStep: 0.6, max: 3 },
            "laser":          { initialCost: 6.0, cost: 3.0, costStep: 1.2, max: 4 },
            "debt_protocol":  { initialCost: 0, cost: 0, costStep: 0, max: 1 },
            "crit_rate":   { cost: 1.2, max: 10 }, "crit_dmg": { cost: 1.5, max: 10 },
            "aoe":         { cost: 3.2, max: 3 },  "wingman":  { cost: 3.6, max: 4 },
            "rapid_charge":{ cost: 1.4, max: 3 },  "phase_dodge": { cost: 2.4, max: 3 },
            "afterburn":   { cost: 2.8, max: 2 },  "magnet":   { cost: 0.8, max: 5 },
            "heal":        { cost: 0.8, max: 999 },"heal_up":  { cost: 1.0, max: 6 },
            "healer_rate": { cost: 1.4, max: 5 },  "shield_gen": { cost: 1.6, max: 4 },
            "slot":        { cost: 2.4, max: 4 },  "skill_duration": { cost: 1.8, max: 3 },
            "skill_cd":    { cost: 2.0, max: 3 },  "shock_amp": { cost: 1.2, max: 3 }
        }
    },

    formations: {
        "V_Strike": [ { type: 'Locator', x: 0, y: 0, speed: 2.0 }, { type: 'Locator', x: -35, y: -35, speed: 2.0 }, { type: 'Locator', x: 35, y: -35, speed: 2.0, forceHeal: true }, { type: 'Locator', x: -70, y: -70, speed: 2.0 }, { type: 'Locator', x: 70, y: -70, speed: 2.0 } ],
        "Turret_Wall": [ { type: 'Turret', x: -60, y: 0 }, { type: 'Turret', x: 60, y: 0, forceHeal: true }, { type: 'Turret', x: 0, y: -50 } ],
        "Ambush": [ { type: 'WandererHigh', x: 0, y: 0, side: 'left' }, { type: 'WandererHigh', x: 0, y: 0, side: 'right' } ]
    },

    // 【独立的波次名称注册表】编号由时间轴位置自动生成
    waveNames: {
        "p0_rest":        { name: "休整缓冲期",   en: "STANDBY",        color: "#3dff8a" },
        "p1_intro":       { name: "前奏试探",     en: "FIRST CONTACT",  color: "#00e5ff" },
        "p2_cover":       { name: "炮台掩护",     en: "TURRET COVER",   color: "#00e5ff" },
        "p3_gather":      { name: "压迫铁桶阵",   en: "THE CRUSH",      color: "#00e5ff" },
        "p4_swarm_cover": { name: "弹幕走廊",     en: "BULLET CORRIDOR",color: "#ff9a3c" },
        "p5_supply":      { name: "补给方阵",     en: "SUPPLY GRID",    color: "#3dff8a" },
        "p6_press":       { name: "绝境暴兵",     en: "LAST STAND",     color: "#ff9a3c" },
        "p7_synergy":     { name: "协同结阵",     en: "HEX ESCORT",     color: "#ff9a3c" },
        "p8_boss":        { name: "废铁主宰者",   en: "SCRAP DOMINATOR",color: "#ff2a55" },
        "p9_flanker":     { name: "双翼夹击",     en: "PINCER",         color: "#ff9a3c" },
        "p10_aerial":     { name: "空中打击",     en: "AIR RAID",       color: "#b45cff" }
    },

    // 【核心黑科技】波次导演：sec = 本波已进行秒数, frame = 全局帧, diff = 难度, w = 场地宽
    patterns: {
        p0_rest: function () { /* 喝茶中 */ },
        p1_intro: function (sec, frame, diff, w) {
            let interval = Math.max(30, 100 - sec * 4);
            if (frame % interval === 0) spawn('Locator', rnd(30, w - 30), { speedOverride: 1.2 });
            if (sec >= 9 && frame % 110 === 0) spawn('WandererLow', rnd(40, w - 40), { speedOverride: 1.0 });
            if (sec === 14 && frame % 60 === 0) spawn('Formation_V_Strike', w / 2, {});
        },
        p2_cover: function (sec, frame, diff, w) {
            let tType = diff >= 2 ? 'TurretSwarm' : 'Turret';
            if (sec === 1 && frame % 60 === 0) { spawn(tType, w * 0.2); spawn(tType, w * 0.8); if (diff === 3) spawn(tType, w * 0.5); }
            if (sec === 16 && frame % 60 === 0) { spawn('Turret', w * 0.35); spawn('Turret', w * 0.65, { forceHeal: true }); }
            if (frame % 80 === 0) spawn(diff >= 2 ? 'LocatorSwarm' : 'Locator', rnd(30, w - 30), { speedOverride: 1.5 });
            if (sec >= 12 && frame % 200 === 0) spawn('ArcFlyer', rnd(60, w - 60), { speedOverride: 1.1 });
        },
        p3_gather: function (sec, frame, diff, w) {
            let colW = w / 7; let c = [0.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5].map(k => colW * k);
            let eType = diff >= 2 ? 'LocatorSwarm' : 'Locator';
            if (sec < 24 && frame % 44 === 0) { spawn(eType, c[0], { speedOverride: 1.5 }); spawn(eType, c[6], { speedOverride: 1.5 }); }
            if (sec >= 5 && sec < 24 && frame % 44 === 0) { spawn(eType, c[1], { speedOverride: 1.5 }); spawn(eType, c[5], { speedOverride: 1.5 }); }
            if (sec >= 10 && sec < 24 && frame % 52 === 0) { spawn('Locator', c[2], { speedOverride: 1.5 }); spawn('Locator', c[4], { speedOverride: 1.5 }); }
            if (sec >= 14 && sec <= 20 && frame % 90 === 0) spawn(diff >= 2 ? 'TurretSwarm' : 'Turret', c[3], { speedOverride: 1.0, isDumbFire: true });
        },
        p4_swarm_cover: function (sec, frame, diff, w) {
            if (sec === 1 && frame % 60 === 0) {
                let tType = diff >= 2 ? 'TurretSwarm' : 'Turret';
                spawn(tType, 40, { isDumbFire: true, fireInterval: 34 });
                spawn(tType, w - 40, { isDumbFire: true, fireInterval: 34 });
            }
            // 坦克纵队：交替左右中三路，留出穿插缝隙
            if (sec >= 3 && sec < 26 && frame % 200 === 0) {
                let lane = Math.floor(frame / 200) % 3;
                let xs = [[w * 0.3, w * 0.7], [w * 0.5], [w * 0.22, w * 0.5, w * 0.78]][lane];
                xs.forEach(x => spawn(diff >= 3 ? 'TankSwarm' : 'Tank', x, { speedOverride: 0.7 }));
            }
            if (sec >= 6 && frame % 70 === 0) spawn('Locator', rnd(30, w - 30), { speedOverride: 1.6 });
        },
        p5_supply: function (sec, frame, diff, w) {
            if (sec === 1 && frame % 60 === 0) {
                let sW = w / 6;
                for (let r = 0; r < 4; r++) for (let c = 1; c <= 5; c++) {
                    let rand = Math.random(); let opt = { speedOverride: 1.2, y: -40 - r * 40 };
                    if (rand < 0.25) opt.forceHeal = true; else if (rand < 0.6) opt.forceBattery = true;
                    spawn('Locator', sW * c, opt);
                }
            }
        },
        p6_press: function (sec, frame, diff, w) {
            let interval = diff >= 3 ? 20 : (diff >= 2 ? 30 : (diff >= 1 ? 40 : 52));
            let eType = diff >= 2 ? 'LocatorSwarm' : 'Locator';
            let spd = diff >= 3 ? 2.0 : (diff >= 2 ? 1.7 : 1.4);
            if (frame % interval === 0) spawn(Math.random() > 0.5 ? eType : 'Locator', rnd(20, w - 20), { speedOverride: spd });
            if (sec >= 8 && frame % 150 === 0) spawn('Kamikaze', rnd(40, w - 40));
            if (sec === 12 && frame % 60 === 0) spawn('Formation_Ambush', w / 2);
        },
        p7_synergy: function (sec, frame, diff, w) {
            if (sec % 7 === 0 && frame % 60 === 0 && sec < 21) {
                let cx = rnd(70, w - 70);
                spawn('Locator', cx, { speedOverride: 1.1 });
                let elite = enemies[enemies.length - 1]; if (elite) elite.makeElite();
                for (let i = 0; i < 6; i++) {
                    let angle = (Math.PI * 2 / 6) * i;
                    spawn('Locator', cx + Math.cos(angle) * 50, { speedOverride: 1.1, y: -40 + Math.sin(angle) * 50 });
                }
            }
            if (frame % 120 === 0) spawn('WandererLow', rnd(40, w - 40));
        },
        p8_boss: function (sec, frame, diff, w) {
            if (sec === 1 && frame % 60 === 0 && !isBossSpawned) {
                isBossSpawned = true;
                enemies = enemies.filter(e => e.isSpecial || e.isBoss);
                enemies.push(new BossScrapDominator(w / 2, -60));
                if (typeof EventBus !== 'undefined') EventBus.emit('UI_UPDATE_REQUESTED', {});
            }
        },
        // 双翼夹击：Kamikaze 从左右两侧同时突袭，配合 Wanderer 推进
        p9_flanker: function (sec, frame, diff, w) {
            if (frame % 100 === 0) {
                spawn('Kamikaze', w * 0.1, { speedOverride: 1.8 });
                spawn('Kamikaze', w * 0.9, { speedOverride: 1.8 });
            }
            if (sec >= 5 && frame % 120 === 0) {
                let wType = diff >= 2 ? 'WandererSwarm' : 'WandererHigh';
                spawn(wType, w * 0.15, { speedOverride: 1.2 });
                spawn(wType, w * 0.85, { speedOverride: 1.2 });
            }
            if (sec >= 12 && frame % 160 === 0) spawn(diff >= 3 ? 'KamikazeSwarm' : 'Kamikaze', w * 0.5, { speedOverride: 2.0 });
        },
        // 空中打击：ArcFlyer 纵队轰炸，考验横向走位
        p10_aerial: function (sec, frame, diff, w) {
            if (sec === 1 && frame % 60 === 0) {
                let cnt = diff >= 2 ? 4 : 3;
                for (let i = 0; i < cnt; i++) spawn('ArcFlyer', w * 0.15 + i * (w * 0.7 / (cnt - 1)), { y: -30 - i * 20 });
            }
            if (sec >= 6 && frame % 170 === 0) spawn(diff >= 3 ? 'ArcFlyerSwarm' : 'ArcFlyer', rnd(50, w - 50));
            if (sec >= 9 && frame % 95 === 0) spawn('Locator', rnd(40, w - 40), { speedOverride: 1.4 });
        }
    },

    cassettes: {
        'sector1': {
            name: "区域 1 · 废星边缘", short: "废星边缘", mode: 'campaign', track: 'bgm',
            shopItems: 'ALL',
            disable_director: true,
            state: { currentWave: 0, waveTimer: 0 },
            timeline: [
                { type: "p1_intro",      duration: 20 },
                { type: "p0_rest",       exitConditions: { logic: "OR", rules: [{ type: "time_limit", value: 8 }, { type: "clear_all", value: true }] } },
                { type: "p5_supply",     duration: 12 },
                { type: "p0_rest",       duration: 10 },
                { type: "p2_cover",      duration: 28 },
                { type: "p0_rest",       exitConditions: { logic: "OR", rules: [{ type: "time_limit", value: 12 }, { type: "clear_all", value: true }] } },
                { type: "p9_flanker",    duration: 22 },
                { type: "p0_rest",       duration: 10 },
                { type: "p3_gather",     duration: 26 },
                { type: "p0_rest",       exitConditions: { logic: "OR", rules: [{ type: "time_limit", value: 12 }, { type: "clear_all", value: true }] } },
                { type: "p10_aerial",    duration: 20 },
                { type: "p0_rest",       duration: 10 },
                { type: "p4_swarm_cover",duration: 28 },
                { type: "p0_rest",       exitConditions: { logic: "OR", rules: [{ type: "time_limit", value: 12 }, { type: "clear_all", value: true }] } },
                { type: "p7_synergy",    duration: 22 },
                { type: "p0_rest",       duration: 10 },
                { type: "p6_press",      duration: 24 },
                { type: "p0_rest",       exitConditions: { logic: "OR", rules: [{ type: "time_limit", value: 14 }, { type: "clear_all", value: true }] } },
                { type: "p8_boss",       duration: 9999 }
            ],

            // 每帧由引擎调用（sec = 关卡秒数，frame = 全局帧）
            script: function (sec, frame) {
                let w = width;
                let st = this.state;
                let wave = this.timeline[st.currentWave];
                if (!wave) return;

                if (WORKSHOP.patterns[wave.type]) WORKSHOP.patterns[wave.type](st.waveTimer, frame, currentDifficulty, w);

                if (frame % 60 === 0) {
                    if (st.waveTimer === 0) {
                        let meta = WORKSHOP.waveNames[wave.type] || { name: `未知波次: ${wave.type}`, color: "#ffffff" };
                        let info = waveInfo(this, st.currentWave);
                        if (typeof EventBus !== 'undefined') EventBus.emit('WAVE_STARTED', { ...meta, ...info, type: wave.type, duration: wave.duration || (wave.exitConditions ? wave.exitConditions.rules.find(r => r.type === 'time_limit')?.value : 0) });
                    }
                    st.waveTimer++;
                    let shouldExit = false;
                    if (wave.exitConditions) {
                        let rules = wave.exitConditions.rules || [];
                        let logic = wave.exitConditions.logic || "OR";
                        let res = rules.map(rule => {
                            if (rule.type === "time_limit") return st.waveTimer >= rule.value;
                            if (rule.type === "clear_all") return enemies.filter(e => !e.isDecor).length === 0 && st.waveTimer > 3;
                            if (rule.type === "player_hp_below") return (player.hp / player.maxHp) < rule.value;
                            return false;
                        });
                        shouldExit = logic === "AND" ? (res.length > 0 && res.every(Boolean)) : res.some(Boolean);
                    } else if (st.waveTimer >= (wave.duration || 999)) shouldExit = true;

                    if (shouldExit) {
                        let next = this.timeline[st.currentWave + 1];
                        if (next && typeof EventBus !== 'undefined') EventBus.emit('WAVE_ENDED', { type: wave.type, nextType: next.type });
                        st.currentWave++;
                        st.waveTimer = 0;
                    }
                }
            }
        },

        'neon_crash': {
            name: "霓虹幻灭 · 碰撞交响曲", short: "霓虹幻灭", mode: 'rhythm', track: 'bgm',
            bpm: 150, beatOffset: 0.384, musicSync: true, endTime: 103,
            shopItems: ['shock_amp', 'heal', 'skill_duration', 'magnet', 'rapid_charge', 'skill_cd'],

            // 【引擎机制劫持】
            overrides: {
                disableCollisionDamage: true,   // 撞击免伤
                rammingTriggersAOE: true,       // 撞击引发音波冲击
                leakDamage: true,               // 漏怪扣除同步率
                noEnemyFire: true,
                stats: { damage: 0.1 }          // 子弹伤害削弱 90%
            },

            choreography: [
                { time: 1.0, action: 'MESSAGE', text: '>> 神经漫游者协议：已激活', color: '#3dff8a' },
                { time: 2.4, action: 'MESSAGE', text: '>> 警告：武器输出受限 (10%)', color: '#ff2a55' },
                { time: 3.8, action: 'MESSAGE', text: '>> 授权：动能撞击屏障 [在线] —— 撞向敌机！', color: '#00e5ff' },
                { time: 6.4, action: 'MESSAGE', text: '>> 踩准节拍撞击 = PERFECT 冲击波', color: '#ffd23f' },
                { time: 9.2, action: "WAVE_TOAST", text: "DROP 01 · 律动涌入", en: "DROP 01", color: "#ffd23f" },

                // [10s - 19s] 扫荡式波浪出怪（引导玩家左右摇摆）
                { time: 10.817, action: "SPAWN", type: "Locator", x: 50 },
                { time: 11.183, action: "SPAWN", type: "Locator", x: 100 },
                { time: 11.623, action: "SPAWN", type: "Locator", x: 150 },
                { time: 12.005, action: "SPAWN", type: "Locator", x: 200 },
                { time: 12.382, action: "SPAWN", type: "Locator", x: 250 },
                { time: 12.84, action: "SPAWN", type: "Locator", x: 300 },
                { time: 13.227, action: "SPAWN", type: "Locator", x: 350 },
                { time: 13.62, action: "SPAWN", type: "Locator", x: 300 },
                { time: 14.014, action: "SPAWN", type: "Locator", x: 250 },
                { time: 14.421, action: "SPAWN", type: "Locator", x: 200 },
                { time: 14.849, action: "SPAWN", type: "Locator", x: 150 },
                { time: 15.254, action: "SPAWN", type: "Locator", x: 100 },
                { time: 15.615, action: "SPAWN", type: "Locator", x: 50 },
                { time: 15.989, action: "SPAWN", type: "Locator", x: 100 },
                { time: 16.404, action: "SPAWN", type: "Locator", x: 150 },
                { time: 16.802, action: "SPAWN", type: "Locator", x: 200 },
                { time: 17.215, action: "SPAWN", type: "Locator", x: 250 },
                { time: 17.589, action: "SPAWN", type: "Locator", x: 300 },
                { time: 17.962, action: "SPAWN", type: "Locator", x: 350 },
                { time: 18.31, action: "SPAWN", type: "Locator", x: 200 },
                { time: 18.683, action: "SPAWN", type: "Locator", x: 100 },
                { time: 19.098, action: "SPAWN", type: "Locator", x: 300 },

                // [19s - 30s] 叹息之墙（重音卡点，两侧锁死）
                { time: 19.706, action: "SPAWN", type: "Tank", x: 50 },
                { time: 20.399, action: "SPAWN", type: "Tank", x: 350 },
                { time: 20.799, action: "SPAWN", type: "Tank", x: 120 },
                { time: 21.2, action: "SPAWN", type: "Tank", x: 280 },
                { time: 22.249, action: "SPAWN", type: "Tank", x: 200 },
                { time: 23.938, action: "SPAWN", type: "Tank", x: 100 },
                { time: 25.339, action: "SPAWN", type: "Tank", x: 300 },
                { time: 26.999, action: "SPAWN", type: "Tank", x: 50 },
                { time: 28.642, action: "SPAWN", type: "Tank", x: 350 },
                { time: 30.219, action: "SPAWN", type: "Tank", x: 200 },

                { time: 31.778, action: "SPAWN", type: "Locator", x: 150 },
                { time: 32.244, action: "SPAWN", type: "Locator", x: 250 },
                { time: 33.8, action: "SPAWN", type: "Kamikaze", x: 80 },
                { time: 34.6, action: "SPAWN", type: "Kamikaze", x: 320 },
                { time: 36.2, action: "SPAWN", type: "Formation_V_Strike", x: 200 },
                { time: 38.242, action: "SPAWN", type: "Tank", x: 200 },

                // 桥段前的小碎拍
                { time: 40.049, action: "SPAWN", type: "Locator" },
                { time: 40.353, action: "SPAWN", type: "Locator" },
                { time: 41.478, action: "SPAWN", type: "Locator" },
                { time: 41.773, action: "SPAWN", type: "Locator" },
                { time: 43.17, action: "SPAWN", type: "Tank", x: 200 },

                // [44s - 56s] 真空休整期 —— 打开终端花掉积攒的 PT
                { time: 45.0, action: "WAVE_TOAST", text: "BREAK · 真空休整", en: "BREAK", color: "#3dff8a" },
                { time: 46.5, action: 'MESSAGE', text: '>> 终端已开放：补充音波增幅 / 修复', color: '#3dff8a' },

                { time: 56.204, action: "SPAWN", type: "Locator", x: 100 },
                { time: 56.559, action: "SPAWN", type: "Locator", x: 300 },
                { time: 56.979, action: "SPAWN", type: "Locator", x: 200 },
                { time: 57.371, action: "SPAWN", type: "Locator", x: 200 },

                // [57s - 99s] 终极高潮：群狼战术与碰撞狂欢
                { time: 57.813, action: "WAVE_TOAST", text: "FINAL DROP · 全员自毁协议", en: "FINAL DROP", color: "#ff2a55" },
                { time: 60.2, action: "SPAWN", type: "Kamikaze", x: 60 },
                { time: 60.6, action: "SPAWN", type: "Kamikaze", x: 340 },
                { time: 62.0, action: "SPAWN", type: "Formation_V_Strike", x: 120 },
                { time: 62.8, action: "SPAWN", type: "Formation_V_Strike", x: 280 },

                { time: 64.329, action: "SPAWN", type: "LocatorSwarm", x: 200 },
                { time: 64.475, action: "SPAWN", type: "Locator" },
                { time: 64.665, action: "SPAWN", type: "Locator" },
                { time: 64.859, action: "SPAWN", type: "Kamikaze" },
                { time: 65.052, action: "SPAWN", type: "Kamikaze" },
                { time: 65.242, action: "SPAWN", type: "Locator" },
                { time: 65.426, action: "SPAWN", type: "Locator" },
                { time: 65.615, action: "SPAWN", type: "Locator" },
                { time: 65.811, action: "SPAWN", type: "Locator" },
                { time: 66.02, action: "SPAWN", type: "LocatorSwarm", x: 100 },
                { time: 66.212, action: "SPAWN", type: "LocatorSwarm", x: 300 },
                { time: 66.404, action: "SPAWN", type: "Locator" },
                { time: 66.597, action: "SPAWN", type: "Locator" },
                { time: 66.833, action: "SPAWN", type: "Locator" },
                { time: 66.967, action: "SPAWN", type: "Locator" },
                { time: 67.159, action: "SPAWN", type: "Kamikaze" },

                // 坦克阵列压场
                { time: 67.41, action: "SPAWN", type: "Tank", x: 50 },
                { time: 67.588, action: "SPAWN", type: "Locator" },
                { time: 67.801, action: "SPAWN", type: "Locator" },
                { time: 67.971, action: "SPAWN", type: "Locator" },
                { time: 68.2, action: "SPAWN", type: "Tank", x: 350 },
                { time: 68.392, action: "SPAWN", type: "Locator" },
                { time: 68.624, action: "SPAWN", type: "Locator" },
                { time: 68.78, action: "SPAWN", type: "Locator" },
                { time: 69.021, action: "SPAWN", type: "Tank", x: 200 },
                { time: 69.201, action: "SPAWN", type: "Locator" },
                { time: 69.393, action: "SPAWN", type: "Locator" },
                { time: 69.584, action: "SPAWN", type: "Locator" },
                { time: 69.836, action: "SPAWN", type: "Tank", x: 100 },
                { time: 70.046, action: "SPAWN", type: "Tank", x: 300 },
                { time: 70.468, action: "SPAWN", type: "Tank", x: 50 },
                { time: 70.696, action: "SPAWN", type: "Tank", x: 350 },

                // 尾奏散怪
                { time: 73.864, action: "SPAWN", type: "Locator" },
                { time: 74.615, action: "SPAWN", type: "Locator" },
                { time: 75.349, action: "SPAWN", type: "Locator" },
                { time: 76.195, action: "SPAWN", type: "Locator" },
                { time: 76.995, action: "SPAWN", type: "Locator" },
                { time: 77.808, action: "SPAWN", type: "Locator" },
                { time: 78.608, action: "SPAWN", type: "Locator" },
                { time: 79.407, action: "SPAWN", type: "Locator" },
                { time: 80.185, action: "SPAWN", type: "Locator" },
                { time: 81.021, action: "SPAWN", type: "Locator" },
                { time: 81.765, action: "SPAWN", type: "Locator" },
                { time: 82.609, action: "SPAWN", type: "Locator" },
                { time: 83.484, action: "SPAWN", type: "Locator" },
                { time: 84.247, action: "SPAWN", type: "Locator" },
                { time: 85.015, action: "SPAWN", type: "Locator" },

                // 最终大混战
                { time: 85.878, action: "SPAWN", type: "Tank", x: 100 },
                { time: 86.3, action: "SPAWN", type: "Tank", x: 300 },
                { time: 87.124, action: "SPAWN", type: "LocatorSwarm", x: 200 },
                { time: 87.508, action: "SPAWN", type: "Locator" },
                { time: 89.185, action: "SPAWN", type: "Locator" },
                { time: 89.955, action: "SPAWN", type: "Locator" },
                { time: 90.701, action: "SPAWN", type: "Locator" },
                { time: 91.448, action: "SPAWN", type: "Tank", x: 50 },
                { time: 91.85, action: "SPAWN", type: "Tank", x: 350 },
                { time: 92.234, action: "SPAWN", type: "Tank", x: 150 },
                { time: 92.626, action: "SPAWN", type: "Tank", x: 250 },
                { time: 93.058, action: "SPAWN", type: "Locator" },
                { time: 93.453, action: "SPAWN", type: "Locator" },
                { time: 93.88, action: "SPAWN", type: "Locator" },
                { time: 94.261, action: "SPAWN", type: "Locator" },
                { time: 94.705, action: "SPAWN", type: "Tank", x: 200 },
                { time: 95.531, action: "SPAWN", type: "Locator" },
                { time: 96.301, action: "SPAWN", type: "Locator" },
                { time: 97.277, action: "SPAWN", type: "Locator" },
                { time: 97.677, action: "SPAWN", type: "Locator" },
                { time: 98.198, action: "SPAWN", type: "Locator" },
                { time: 98.601, action: "SPAWN", type: "Locator" },
                { time: 98.699, action: "SPAWN", type: "Locator" },
                { time: 99.406, action: "SPAWN", type: "Locator" },
                { time: 99.763, action: "SPAWN", type: "Locator" },

                { time: 101.6, action: "MESSAGE", text: ">> 信号中断。残存敌军清理中...", color: "#3dff8a" }
            ]
        },

        'endless': {
            name: "无尽深空 · 导演模式", short: "无尽深空", mode: 'endless', track: 'bgm',
            shopItems: 'ALL',
            // 恢复初代「导演点数」系统：预算随时间与玩家强度增长
            director: { rate: 1.0, bossEvery: 150, supplyChance: 0.05, maxPurchasesPerTick: 2 }
        },

        'debug': {
            name: "代号：调试沙盒", short: "调试沙盒", mode: 'endless', track: 'bgm',
            shopItems: 'ALL', startPT: 99, ignoreUnlocks: true,
            director: { rate: 1.0, bossEvery: 90, supplyChance: 0.08, maxPurchasesPerTick: 2 }
        }
    }
};

function rnd(a, b) { return a + Math.random() * (b - a); }
function spawn(type, x, opt) { window.spawnEnemyByType(type, x, opt || {}); }
// 计算时间轴里「第几波 / 共几波」（休整期不计数）
function waveInfo(cassette, idx) {
    const combat = cassette.timeline.filter(w => w.type !== 'p0_rest');
    const total = combat.length;
    let n = 0;
    for (let i = 0; i <= idx && i < cassette.timeline.length; i++) if (cassette.timeline[i].type !== 'p0_rest') n++;
    const cur = cassette.timeline[idx];
    return { index: n, total, isRest: cur && cur.type === 'p0_rest', isBoss: cur && cur.type === 'p8_boss' };
}
