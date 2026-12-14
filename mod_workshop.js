// === mod_workshop.js ===
// 极客创意工坊：数据驱动与波次引擎
// data 区可在主菜单「数据工坊」中以 JSON 热修改；patterns / cassettes 是关卡“磁带”。

window.WORKSHOP = {
    // 【纯净数据区】
    data: {
        physics: { hp_bounce_force: 0.6, hp_damping: 0.65, skill_vibrate_force: 18, dmg_text_player_speed_x: 3, dmg_text_player_speed_y: -4, dmg_text_player_gravity: 0.25, player_follow: 0.32, key_speed: 5.2, focus_speed: 2.4 },
        scaling: { hpDiv: 100, hpPow: 1.2, hpMul: 0.4 },
        economy: { pt_per_weight: 0.16, elite_base: 2.5, elite_mul: 4, elite_cap: 14, inflation_growth: 5.0, refresh_inflation: 5.0, cooling_rate: 0.4, refresh_cost: 1.0, combo_reward_every: 40, combo_reward_base: 1.0, combo_reward_step: 0.5, combo_reward_cap: 6, kill_energy: 1, crystal_pt: 1.5 },

        // 机体：speed = 移动速度倍率；fireRate = 主炮间隔（帧）；dmgMul = 主炮单发伤害倍率；shootSlots = 主炮路数
        // wingmanGroups / subweaponGroups：每组的挂点数，同组同型号、同目标
        ships: {
            rt1:  { hp: 100, speed: 1.0,  hitW: 10, hitH: 12, fireRate: 20, shootSlots: 1, wingmanGroups: [1, 1, 1], subweaponGroups: [2, 2], initSlots: 5, healMul: 1.3, draftN: 4,
                    defaults: { wingman: ['as1', 'ds1', 'as1'], subweapon: ['rfa', 'avenger'], primary: 'none' } },
            rtg2: { hp: 120, speed: 0.95, hitW: 11, hitH: 13, fireRate: 24, shootSlots: 2, wingmanGroups: [2], subweaponGroups: [1], initSlots: 4,
                    defaults: { wingman: ['as1'], subweapon: ['rfa'], primary: 'none' } },
            vx3:  { hp: 80,  speed: 1.25, hitW: 7,  hitH: 9,  fireRate: 18, shootSlots: 1, wingmanGroups: [1, 1], subweaponGroups: [1, 1], initSlots: 4, graze: 0.9, grazeR: 26,
                    defaults: { wingman: ['as1', 'gt2'], subweapon: ['ts7', 'rg2'], primary: 'none' } },
            hb4:  { hp: 150, speed: 0.85, hitW: 12, hitH: 13, fireRate: 23, dmgMul: 1.4, shellScale: 1.25, shootSlots: 1, wingmanGroups: [2, 2], subweaponGroups: [1], initSlots: 3, startArmor: 50, restArmor: 25,
                    defaults: { wingman: ['ds1', 'as1'], subweapon: ['asr'], primary: 'none' } }
        },

        // 僚机 / 副武器数值。cost = 每次发射消耗 PT；cd = 冷却帧；stagger = 同组多挂点的发射间隔
        // wingLv：「僚机强化」每级效果 / 冷却；armsLv：「军械强化」每级伤害 / 冷却
        // subShare / wingShare：主炮伤害加成（基础攻击科技 + 高能弹头）传导给副武器 / 僚机的比例
        arsenal: {
            wingLv: { effect: 0.25, cd: 0.12 },
            armsLv: { dmg: 0.25, cd: 0.10 },
            subShare: 0.5, wingShare: 0.5,
            as1:  { swoopCD: [150, 138, 126, 114], dmg: [80, 100, 125, 155], splash: [20, 28, 39, 54], splashR: 60, arc: [60, 52, 44, 36], respawn: 0.3, orbitR: 35 },
            ds1:  { interval: 78, speed: 19.2, bulletDmg: 20, splashR: 20, enemyDmg: 20 },
            gt2:  { dmgMul: 0.35, rateMul: 1.25, cone: 0.45 },
            mr5:  { safeDelay: 150, interval: 120, heal: 1, magnet: 40 },
            pnam: { cost: 6, cd: 1140, stagger: 48, hp: 75, nukeDmg: 500, nukeR: 55, outerDmg: 85, outerR: 110, bulletDmg: 80, smallDmg: 45, smallR: 40 },
            sh3:  { cost: 2, cd: 960, stagger: 30, life: 360, hp: 80 },
            rfa:  { interval: 14, dmg: 2, speed: 24 },
            ts7:  { interval: 48, dmg: 6, range: 250, jumps: 2, jumpR: 110, falloff: 0.7 },
            avenger: { cost: 1, cd: 240, stagger: 12, dmg: 50, splash: 24, splashR: 50 },
            asr:  { cost: 1, cd: 540, stagger: 24, dmg: 24, aoe: 10, aoeR: 36, fan: [-12, -4, 4, 12] },
            rg2:  { cost: 1, cd: 480, stagger: 14, charge: 24, dmg: 80, halfW: 11 },
            gw9:  { cost: 2, cd: 900, stagger: 30, life: 180, pullR: 110, coreR: 40, tick: 6, tickDmg: 3, implode: 50, eatR: 60 }
        },

        // Boss：gates = 锁血阶段线（血量比例，最多 3 道）；shift = 转阶段演出帧数（全程无敌）
        // scaleExp：火力评估指数。出场血量 × (当前火力 / 出击时火力)^scaleExp；scaleCap = 火力倍率上限
        // endlessMul：无尽模式 Boss 血量倍率；tierStep：无尽模式每级 Boss 额外血量；p4Haste：最终阶段招式间隔倍率
        boss: { gates: [0.75, 0.5, 0.25], shift: 150, scaleExp: 0.75, scaleCap: 120, endlessMul: 0.55, tierStep: 0.15, p4Haste: 0.8 },

        enemies: {
            "Locator":        { hp: 18,  weight: 1,  unlockTime: 0,   role: 'fodder',  leak: 3 },
            "WandererLow":    { hp: 30,  weight: 3,  unlockTime: 5,   role: 'fodder',  leak: 3 },
            "Kamikaze":       { hp: 24,  weight: 4,  unlockTime: 20,  role: 'special', leak: 2 },
            "LocatorSwarm":   { hp: 36,  weight: 6,  unlockTime: 20,  role: 'swarm',   leak: 3, ptw: 2 },
            "WandererHigh":   { hp: 30,  weight: 15, unlockTime: 15,  role: 'elite',   leak: 4 },
            "Turret":         { hp: 60,  weight: 10, unlockTime: 45,  role: 'elite',   leak: 4 },
            "ArcFlyer":       { hp: 30,  weight: 12, unlockTime: 30,  role: 'special', leak: 0 },
            "WandererSwarm":  { hp: 50,  weight: 15, unlockTime: 25,  role: 'swarm',   leak: 4, ptw: 11 },
            "KamikazeSwarm":  { hp: 60,  weight: 16, unlockTime: 40,  role: 'swarm',   leak: 2, ptw: 11 },
            "ArcFlyerSwarm":  { hp: 50,  weight: 20, unlockTime: 50,  role: 'swarm',   leak: 0, ptw: 17 },
            "TurretSwarm":    { hp: 100, weight: 22, unlockTime: 70,  role: 'swarm',   leak: 5, ptw: 14 },
            "KamikazeSpec":   { hp: 180, weight: 30, unlockTime: 60,  role: 'elite',   leak: 6 },
            "Tank":           { hp: 240, weight: 30, unlockTime: 85,  role: 'tank',    leak: 8 },
            "TankSwarm":      { hp: 500, weight: 40, unlockTime: 100, role: 'tank',    leak: 10 },
            "CrystalLocator": { hp: 120, weight: 5,  unlockTime: 30,  role: 'elite',   leak: 0 },
            "MutantTurret":   { hp: 300, weight: 18, unlockTime: 75,  role: 'elite',   leak: 6 },
            "Formation_V_Strike":    { weight: 12, unlockTime: 20, role: 'formation' },
            "Formation_Turret_Wall": { weight: 25, unlockTime: 50, role: 'formation' },
            "Formation_Ambush":      { weight: 28, unlockTime: 65, role: 'formation' }
        },

        // prices = 第 1 / 2 / 3… 级价格；unlockTime（秒）/ unlockPT（累计花费）控制黑市出现时机
        items: {
            "high_explosive": { prices: [3, 5, 7, 9, 11], max: 5 },
            "burst_core":     { prices: [5, 11, 17], max: 3 },
            "spread":         { prices: [3, 6, 9, 10], max: 4 },
            "pierce":         { prices: [2.5, 3.7, 4.5], max: 3, unlockTime: 40, unlockPT: 4 },
            "homing":         { prices: [3, 4, 5], max: 3, unlockTime: 40, unlockPT: 5 },
            "pulse":          { prices: [2.5, 4, 4.5], max: 3, unlockTime: 40, unlockPT: 4 },
            "laser":          { prices: [5, 7.5, 8.5, 9.5], max: 4, unlockTime: 100, unlockPT: 15 },
            "afterburn":      { prices: [5, 9, 18], max: 3, unlockTime: 50, unlockPT: 5 },
            "aoe":            { prices: [3, 4.5, 5], max: 3, unlockTime: 60, unlockPT: 8 },
            "proto2":         { prices: [4], max: 1 },
            "crit_rate":      { prices: [2, 4, 6, 8, 10], max: 5, unlockPT: 1 },
            "crit_dmg":       { prices: [2, 5, 7, 9, 12], max: 5, unlockPT: 2 },
            "rapid_charge":   { prices: [2, 3, 5, 7, 12], max: 5, unlockPT: 1 },
            "phase_dodge":    { prices: [2, 4, 6, 15], max: 4, unlockTime: 30, unlockPT: 3 },
            "wingman":        { prices: [9, 16, 24], max: 3, unlockTime: 60, unlockPT: 8 },
            "arms_up":        { prices: [6, 12, 18], max: 3, unlockTime: 45, unlockPT: 6 },
            "magnet":         { prices: [1], max: 5 },
            "heal_up":        { prices: [2, 4, 6, 9, 12], max: 5 },
            "shield_gen":     { prices: [1.8], max: 4, unlockPT: 1.5 },
            "slot":           { prices: [1.8, 2.4, 3, 3.6, 4.2], max: 5, unlockPT: 2 },
            "temp_armor":     { prices: [4], max: 999 },
            "skill_duration": { prices: [3], max: 3 },
            "skill_cd":       { prices: [2, 4, 6, 9, 12], max: 5, unlockPT: 2 },
            "heal":           { prices: [0.8], max: 999 },
            "shock_amp":      { prices: [1.2], max: 3 }
        }
    },

    formations: {
        "V_Strike": [ { type: 'Locator', x: 0, y: 0, speed: 2.0 }, { type: 'Locator', x: -35, y: -35, speed: 2.0 }, { type: 'Locator', x: 35, y: -35, speed: 2.0, forceHeal: true }, { type: 'Locator', x: -70, y: -70, speed: 2.0 }, { type: 'Locator', x: 70, y: -70, speed: 2.0 } ],
        "Turret_Wall": [ { type: 'Turret', x: -60, y: 0 }, { type: 'Turret', x: 60, y: 0, forceHeal: true }, { type: 'Turret', x: 0, y: -50 } ],
        "Ambush": [ { type: 'WandererHigh', x: 0, y: 0, side: 'left' }, { type: 'WandererHigh', x: 0, y: 0, side: 'right' } ]
    },

    // 【独立的波次名称注册表】编号由时间轴位置自动生成
    waveNames: {
        "p0_rest":            { name: "休整缓冲期",   en: "STANDBY",          color: "#3dff8a" },
        "p0_starfall":        { name: "开幕 · 星空坠落", en: "STARFALL",      color: "#c3b4ff" },
        "p1_intro":           { name: "前奏试探",     en: "FIRST CONTACT",    color: "#00e5ff" },
        "p2_cover":           { name: "炮台掩护",     en: "TURRET COVER",     color: "#00e5ff" },
        "p3_gather":          { name: "压迫铁桶阵",   en: "THE CRUSH",        color: "#00e5ff" },
        "p4_swarm_cover":     { name: "弹幕走廊",     en: "BULLET CORRIDOR",  color: "#ff9a3c" },
        "p5_supply":          { name: "补给方阵",     en: "SUPPLY GRID",      color: "#3dff8a" },
        "p6_press":           { name: "绝境暴兵",     en: "LAST STAND",       color: "#ff9a3c" },
        "p7_synergy":         { name: "协同结阵",     en: "HEX ESCORT",       color: "#ff9a3c" },
        "p8_boss":            { name: "废铁主宰者",   en: "SCRAP DOMINATOR",  color: "#ff2a55" },
        "p9_flanker":         { name: "双翼夹击",     en: "PINCER",           color: "#ff9a3c" },
        "p10_aerial":         { name: "空中打击",     en: "AIR RAID",         color: "#b45cff" },
        "p11_corridor":       { name: "移动走廊",     en: "MOVING CORRIDOR",  color: "#00e5ff" },
        "p12_crossfire":      { name: "交叉弹幕",     en: "CROSSFIRE",        color: "#ff9a3c" },
        "p13_blitz":          { name: "闪电压制",     en: "BLITZ",            color: "#ff2a55" },
        "s2_starfall":        { name: "开幕 · 深空坠落", en: "DEEP STARFALL", color: "#c3b4ff" },
        "s2_supply":          { name: "补给方阵",     en: "SUPPLY GRID",      color: "#3dff8a" },
        "s2_cover_fire":      { name: "掩护射击",     en: "COVER FIRE",       color: "#ff9a3c" },
        "s2_iron_barrel":     { name: "铁桶阵",       en: "IRON BARREL",      color: "#00e5ff" },
        "s2_flanker":         { name: "双翼夹击",     en: "PINCER",           color: "#ff9a3c" },
        "p_fragment_rain":    { name: "碎片雨",       en: "FRAGMENT RAIN",    color: "#9fb3c8" },
        "p_rainbow_cross":    { name: "虹桥交叉",     en: "RAINBOW CROSS",    color: "#34b8ff" },
        "p_phantom_assassin": { name: "幻影刺客",     en: "PHANTOM ASSASSIN", color: "#e040fb" },
        "p_meat_grinder":     { name: "绞肉机",       en: "MEAT GRINDER",     color: "#ff2a55" },
        // —— 区域 3 · 熔炉带 ——
        "s3_ember_fall":      { name: "开幕 · 余烬坠落", en: "EMBERFALL",      color: "#ff9a3c" },
        "s3_fission":         { name: "裂变囊",       en: "FISSION PODS",     color: "#ffb36b" },
        "s3_minefield":       { name: "雷区",         en: "MINEFIELD",        color: "#ff9a3c" },
        "s3_bomber_run":      { name: "轰炸航线",     en: "BOMBER RUN",       color: "#ff2a55" },
        "s3_shield_wall":     { name: "护盾墙",       en: "SHIELD WALL",      color: "#6fb7ff" },
        "s3_crucible":        { name: "坩埚",         en: "CRUCIBLE",         color: "#ff9a3c" },
        "s3_carrier":         { name: "母舰压境",     en: "CARRIER",          color: "#ffd23f" },
        // —— 区域 4 · 静默星域 ——
        "s4_drift":           { name: "开幕 · 静默漂流", en: "SILENT DRIFT",   color: "#c3b4ff" },
        "s4_dart_swarm":      { name: "飞镖群",       en: "DART SWARM",       color: "#00e5ff" },
        "s4_snipers":         { name: "狙击线",       en: "SNIPER LINE",      color: "#ff3df0" },
        "s4_wraiths":         { name: "幽灵闪现",     en: "WRAITH BLINK",     color: "#e4e8ff" },
        "s4_medics":          { name: "医疗队",       en: "FIELD MEDICS",     color: "#2de0c8" },
        "s4_web":             { name: "蛛网阵",       en: "THE WEB",          color: "#ff3df0" },
        "s4_carrier_twin":    { name: "双子母舰",     en: "TWIN CARRIERS",    color: "#ffd23f" }
    },

    // 【核心黑科技】波次导演：sec = 本波已进行秒数, frame = 全局帧, diff = 难度, w = 场地宽
    patterns: {
        p0_rest: function () { /* 喝茶中 */ },

        // 开场发育波：低血高速流星，稀疏 → 中等 → 密集，大量补给掉落
        p0_starfall: function (sec, frame, diff, w) {
            const density = sec < 6 ? 0.022 : (sec < 12 ? 0.045 : 0.06);
            if (Math.random() < density) {
                const r = Math.random();
                spawn('Locator', rnd(30, w - 30), { speedOverride: 3.0 + diff * 0.35 + Math.random() * 1.2, hpMod: 0.5, forceHeal: r < 0.18, forceBattery: r >= 0.18 && r < 0.38 });
            }
            if (diff >= 3 && Math.random() < 0.005) spawn('LocatorSwarm', rnd(30, w - 30), { speedOverride: 2.5 + Math.random() * 0.8, hpMod: 0.5 });
            // 流星簇：每 90 帧一组，紧密散布
            if (frame % 90 === 0) {
                const cx = rnd(60, w - 60), cnt = sec < 6 ? 2 : (diff >= 2 ? 4 : 3);
                const spd = sec < 12 ? (1.8 + diff * 0.25) : (2.8 + diff * 0.4);
                const mono = frame % 900 === 0 ? (Math.random() < 0.5 ? 'heal' : 'battery') : null;
                for (let i = 0; i < cnt; i++) {
                    const r2 = Math.random(), opt = { speedOverride: spd, hpMod: mono ? 0.6 : 0.5, y: -50 + (Math.random() - 0.5) * 20 };
                    if (mono === 'heal') opt.forceHeal = true; else if (mono === 'battery') opt.forceBattery = true;
                    else { opt.forceHeal = r2 < 0.15; opt.forceBattery = r2 >= 0.15 && r2 < 0.3; }
                    spawn('Locator', cx + (Math.random() - 0.5) * 20, opt);
                }
            }
            // 水晶敌机：第 8 秒后低概率出现，击毁掉落苍白水晶（高额 PT）
            if (sec > 8 && frame % 180 === 0 && Math.random() < 0.22) spawn('CrystalLocator', rnd(30, w - 30), { speedOverride: 1.0 + Math.random() * 0.8 });
        },
        p1_intro: function (sec, frame, diff, w) {
            const interval = Math.max(30, 120 - sec * 4);
            if (frame % interval === 0) spawn((diff >= 3 && Math.random() > 0.7) ? 'LocatorSwarm' : 'Locator', rnd(30, w - 30), { speedOverride: 1.0 + diff * 0.15 });
            if (sec >= 10 && frame % 90 === 0) spawn(diff >= 2 ? 'WandererHigh' : 'WandererLow', rnd(40, w - 40), { speedOverride: 1.0 + diff * 0.2, side: null });
            if (diff >= 3 && sec >= 14 && frame % 120 === 0) spawn('KamikazeSwarm', rnd(40, w - 40), { speedOverride: 1.8 });
        },
        p2_cover: function (sec, frame, diff, w) {
            const tType = diff >= 2 ? 'TurretSwarm' : 'Turret';
            if (sec === 1 && frame % 60 === 0) {
                spawn(tType, w * 0.07); spawn(tType, w * 0.93);
                if (diff >= 1) { spawn(tType, w * 0.22); spawn(tType, w * 0.78, { forceHeal: true }); }
                if (diff >= 3) spawn(tType, w * 0.5);
            }
            if (sec >= 8 && sec < 20 && frame % 250 === 0) spawn(tType, Math.random() < 0.5 ? rnd(20, w * 0.15) : rnd(w * 0.85, w - 20));
            if (frame % 80 === 0) spawn(diff >= 2 ? 'LocatorSwarm' : 'Locator', rnd(30, w - 30), { speedOverride: 1.5 });
            if (sec >= 15 && frame % 200 === 0) spawn('ArcFlyer', w / 2, { speedOverride: 1.1 });
        },
        p3_gather: function (sec, frame, diff, w) {
            const colW = w / 7, c = [0.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5].map(k => colW * k);
            // 精英以上：集群只走最外两列（间隔放宽），内侧仍是普通定位机，中路炮台更晚、更稀
            const eType = diff >= 2 ? 'LocatorSwarm' : 'Locator', iv = diff >= 2 ? 58 : 42;
            if (sec < 24 && frame % iv === 0) { spawn(eType, c[0], { speedOverride: 1.5 }); spawn(eType, c[6], { speedOverride: 1.5 }); }
            if (sec >= 5 && sec < 24 && frame % 42 === 0) { spawn('Locator', c[1], { speedOverride: 1.5 }); spawn('Locator', c[5], { speedOverride: 1.5 }); }
            if (sec >= 10 && sec < 24 && frame % 50 === 0) { spawn('Locator', c[2], { speedOverride: 1.5 }); spawn('Locator', c[4], { speedOverride: 1.5 }); }
            if (sec >= (diff >= 2 ? 16 : 14) && sec <= 20 && frame % (diff >= 2 ? 120 : 90) === 0) spawn(diff >= 2 ? 'TurretSwarm' : 'Turret', c[3], { speedOverride: 1.0, isDumbFire: true });
        },
        p4_swarm_cover: function (sec, frame, diff, w) {
            if (sec === 1 && frame % 60 === 0) {
                const tType = diff >= 2 ? 'TurretSwarm' : 'Turret';
                spawn(tType, 40, { isDumbFire: true, fireInterval: 30, hpMod: 0.55 });
                spawn(tType, w - 40, { isDumbFire: true, fireInterval: 30, hpMod: 0.55 });
                if (diff >= 3) spawn(tType, w / 2, { isDumbFire: true, fireInterval: 24, hpMod: 0.55 });
            }
            // 坦克纵队：左右中三路交替，留出穿插缝隙
            if (sec >= 3 && sec < 25 && frame % 200 === 0) {
                const lane = Math.floor(frame / 200) % 3;
                const xs = [[w * 0.3, w * 0.7], [w * 0.5], [w * 0.22, w * 0.5, w * 0.78]][lane];
                xs.forEach(x => spawn(diff >= 3 ? 'TankSwarm' : 'Tank', x, { speedOverride: 0.7 }));
            }
            if (sec >= 5 && frame % 70 === 0) spawn('Locator', rnd(30, w - 30), { speedOverride: 1.6 });
            if (diff >= 2 && sec >= 5 && frame % 120 === 0) spawn(diff >= 3 ? 'KamikazeSwarm' : 'Kamikaze', rnd(40, w - 40), { speedOverride: 2.0 });
        },
        p5_supply: function (sec, frame, diff, w) {
            if (sec === 1 && frame % 60 === 0) {
                const cols = 8, rows = 7, sW = w / (cols + 1);
                for (let r = 0; r < rows; r++) for (let c = 1; c <= cols; c++) {
                    if (r >= 2 && r <= 5 && Math.random() < 0.12) { spawn('CrystalLocator', sW * c, { speedOverride: 0.6, y: -40 - r * 32 }); continue; }
                    const rand = Math.random(), opt = { speedOverride: 0.6, hpMod: 0.45, y: -40 - r * 32 };
                    if (rand < 0.3) opt.forceHeal = true; else if (rand < 0.7) opt.forceBattery = true;
                    spawn('Locator', sW * c, opt);
                }
            }
        },
        p6_press: function (sec, frame, diff, w) {
            const interval = diff >= 3 ? 20 : (diff >= 2 ? 32 : (diff >= 1 ? 42 : 55));
            const eType = diff >= 2 ? 'LocatorSwarm' : 'Locator', spd = diff >= 3 ? 2.0 : (diff >= 2 ? 1.6 : 1.35);
            if (frame % interval === 0) spawn(Math.random() > 0.5 ? eType : 'Locator', rnd(20, w - 20), { speedOverride: spd });
            if (sec >= 8 && frame % 150 === 0) spawn('Kamikaze', rnd(40, w - 40));
            if (sec === 12 && frame % 60 === 0) spawn('Formation_Ambush', w / 2);
        },
        p7_synergy: function (sec, frame, diff, w) {
            const gi = diff >= 2 ? 6 : 8;
            if (sec % gi === 0 && frame % 60 === 0 && sec < 20) {
                const cx = rnd(70, w - 70), eType = diff >= 2 ? 'LocatorSwarm' : 'Locator';
                const elite = spawn(eType, cx, { speedOverride: 1.2 }); if (elite) elite.makeElite();
                const n = diff >= 3 ? 8 : 6;
                for (let i = 0; i < n; i++) { const a = TAU / n * i; spawn(eType, cx + Math.cos(a) * 52, { speedOverride: 1.2, y: -40 + Math.sin(a) * 52 }); }
                if (diff >= 3) spawn('KamikazeSwarm', cx + rnd(-40, 40), { speedOverride: 2.0, y: -80 });
            }
        },
        p8_boss: function (sec, frame, diff, w) {
            if (sec === 1 && frame % 60 === 0 && !isBossSpawned) {
                isBossSpawned = true;
                enemies = enemies.filter(e => e.isSpecial || e.isBoss);
                const mk = (getCassette() && getCassette().bossMk) || 1;
                enemies.push(Bestiary.makeBoss(mk, w / 2, -60, 1));
                if (typeof EventBus !== 'undefined') EventBus.emit('UI_UPDATE_REQUESTED', {});
            }
        },
        // 双翼夹击：Kamikaze 从左右两侧同时突袭，配合 Wanderer 推进
        p9_flanker: function (sec, frame, diff, w) {
            if (frame % 95 === 0) { spawn('Kamikaze', w * 0.08, { speedOverride: 1.8 }); spawn('Kamikaze', w * 0.92, { speedOverride: 1.8 }); }
            if (sec >= 5 && frame % 115 === 0) {
                const wType = diff >= 2 ? 'WandererSwarm' : 'WandererHigh';
                spawn(wType, w * 0.15, { speedOverride: 1.2 }); spawn(wType, w * 0.85, { speedOverride: 1.2 });
            }
            if (sec >= 12 && frame % 150 === 0) spawn(diff >= 3 ? 'KamikazeSwarm' : 'Kamikaze', w * 0.5, { speedOverride: 2.0 });
        },
        // 空中打击：ArcFlyer 纵队轰炸，考验横向走位
        p10_aerial: function (sec, frame, diff, w) {
            if (sec === 1 && frame % 60 === 0) {
                const cnt = diff >= 2 ? 4 : 3;
                for (let i = 0; i < cnt; i++) spawn('ArcFlyer', w / 2, { y: -30 - i * 20, isLeft: i % 2 === 0, progress: -i * 0.08 });
            }
            if (sec >= 6 && frame % 180 === 0) spawn(diff >= 3 ? 'ArcFlyerSwarm' : 'ArcFlyer', w / 2);
            if (sec >= 10 && frame % 100 === 0) spawn('Locator', rnd(40, w - 40), { speedOverride: 1.4 });
        },
        // 移动走廊：炮台横排留缺口，读缺口列、提前移位
        p11_corridor: function (sec, frame, diff, w) {
            if (frame % 240 === 0 && sec < 20) {
                const gap = Math.floor(Math.random() * 5), tType = diff >= 2 ? 'TurretSwarm' : 'Turret';
                for (let col = 0; col < 5; col++) {
                    if (col === gap) continue;
                    const e = spawn(tType, w * (col + 0.5) / 5, { isDumbFire: true, fireInterval: 40, speedOverride: 0.6, hpMod: 0.6 });
                    if (e) e.drift = 0.6;   // 缓慢下压，最终离场
                }
            }
            if (sec >= 4 && frame % 110 === 0) spawn('Locator', rnd(30, w - 30), { speedOverride: 1.4 });
        },
        // 交叉弹幕：先清杂兵，再拆两翼固定弹幕炮台
        p12_crossfire: function (sec, frame, diff, w) {
            if (sec < 4 && frame % 70 === 0) spawn('Locator', rnd(40, w - 40), { speedOverride: 1.4 });
            if (sec === 3 && frame % 60 === 0) {
                const n = diff >= 2 ? 3 : 2;
                for (let i = 0; i < n; i++) {
                    spawn('Turret', w * 0.1, { isDumbFire: true, y: -40 - i * 60, fireInterval: 50 + i * 10 });
                    spawn('Turret', w * 0.9, { isDumbFire: true, y: -40 - i * 60, fireInterval: 55 + i * 10 });
                }
                if (diff >= 3) spawn('TurretSwarm', w * 0.5, { isDumbFire: true, fireInterval: 35 });
            }
            if (sec >= 8 && frame % 160 === 0) spawn(diff >= 2 ? 'WandererHigh' : 'WandererLow', rnd(60, w - 60), { side: null });
        },
        // 闪电压制：8 秒循环——冲锋 → 续压 → 喘息，对准冲锋波放技能
        p13_blitz: function (sec, frame, diff, w) {
            const cycle = sec % 8;
            if (cycle === 0 && frame % 60 === 0) {
                const cnt = diff >= 2 ? 7 : 5;
                for (let i = 0; i < cnt; i++) spawn('Kamikaze', w * (i + 0.5) / cnt, { speedOverride: 2.0 + diff * 0.3 });
            }
            if (cycle >= 2 && cycle <= 5 && frame % 150 === 0) spawn('WandererHigh', rnd(40, w - 40), { speedOverride: 1.4, side: null });
            if (diff >= 2 && cycle >= 6 && frame % 120 === 0) spawn('KamikazeSwarm', rnd(40, w - 40), { speedOverride: 1.8 });
        },

        // ─── 第二扇区专属波次 ───────────────────────────────
        // 深空坠落：开场密度更低，深渊难度混入深渊流星
        s2_starfall: function (sec, frame, diff, w) {
            const dMult = [1.0, 1.15, 1.3, 1.3][diff] || 1;
            const baseD = sec < 8 ? 0.015 : (sec < 15 ? 0.04 : 0.058);
            if (Math.random() < baseD * dMult) {
                const abyss = diff >= 3 && Math.random() < 0.05, r = Math.random();
                spawn(abyss ? 'LocatorSwarm' : 'Locator', rnd(30, w - 30), { speedOverride: 3.0 + diff * 0.4 + Math.random() * 1.2, hpMod: 0.5, forceHeal: !abyss && r < 0.2, forceBattery: !abyss && r >= 0.2 && r < 0.4 });
            }
            const ci = sec < 10 ? 120 : 90;
            if (frame % ci === 0) {
                const cx = rnd(60, w - 60), cnt = Math.round((sec < 8 ? 2 : (diff >= 2 ? 4 : 3)) * dMult);
                const spd = sec < 12 ? (1.8 + diff * 0.25) : (2.8 + diff * 0.4);
                for (let i = 0; i < cnt; i++) {
                    const r2 = Math.random(), opt = { speedOverride: spd, hpMod: 0.5, y: -50 + (Math.random() - 0.5) * 20 };
                    if (diff >= 3 && Math.random() < 0.05) { spawn('LocatorSwarm', cx + (Math.random() - 0.5) * 20, opt); continue; }
                    opt.forceHeal = r2 < 0.15; opt.forceBattery = r2 >= 0.15 && r2 < 0.3;
                    spawn('Locator', cx + (Math.random() - 0.5) * 20, opt);
                }
            }
            if (sec > 8 && frame % 180 === 0 && Math.random() < 0.22) spawn('CrystalLocator', rnd(30, w - 30), { speedOverride: 1.0 + Math.random() * 0.8 });
        },
        // 补给方阵 II：8 列长阵，内藏 1–2 个水晶，深渊外圈换成深渊敌机
        s2_supply: function (sec, frame, diff, w) {
            if (sec !== 1 || frame % 60 !== 0) return;
            const dMult = [1.0, 1.15, 1.3, 1.3][diff] || 1;
            const cols = 8, rows = Math.min(16, Math.round(11 * dMult)), sW = w / (cols + 1);
            const grid = [];
            for (let r = 0; r < rows; r++) {
                grid[r] = [];
                for (let c = 0; c < cols; c++) {
                    const outer = r === 0 || r === rows - 1 || c === 0 || c === cols - 1;
                    if (outer && diff >= 3) grid[r][c] = 'abyss';
                    else { const q = Math.random(); grid[r][c] = q < 0.06 ? 'battery' : (q < 0.12 ? 'heal' : 'normal'); }
                }
            }
            const eligible = [];
            for (let r = 1; r < rows - 1; r++) for (let c = 1; c < cols - 1; c++) if (grid[r][c] === 'normal') eligible.push([r, c]);
            for (let i = eligible.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [eligible[i], eligible[j]] = [eligible[j], eligible[i]]; }
            const want = 1 + Math.floor(Math.random() * 2), chosen = [];
            for (const [r, c] of eligible) {
                if (chosen.some(([cr, cc]) => Math.abs(cr - r) <= 1 && Math.abs(cc - c) <= 1)) continue;
                chosen.push([r, c]); grid[r][c] = 'crystal';
                if (chosen.length >= want) break;
            }
            for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
                const gx = sW * (c + 1), gy = -40 - r * 32, cell = grid[r][c];
                if (cell === 'crystal') spawn('CrystalLocator', gx, { speedOverride: 0.6, y: gy });
                else if (cell === 'abyss') spawn('LocatorSwarm', gx, { speedOverride: 0.6, hpMod: 0.45, y: gy });
                else spawn('Locator', gx, { speedOverride: 0.6, hpMod: 0.45, y: gy, forceHeal: cell === 'heal', forceBattery: cell === 'battery' });
            }
        },
        // 掩护射击：炮台列阵 + 两翼变异炮台，随后持续弹出 Locator 编队
        s2_cover_fire: function (sec, frame, diff, w) {
            const dMult = [1.0, 1.15, 1.3, 1.3][diff] || 1;
            if (sec === 1 && frame % 60 === 0) {
                const n = Math.round(4 * dMult);
                for (let i = 0; i < n; i++) {
                    const abyss = diff >= 3 ? true : Math.random() < (diff >= 2 ? 0.5 : 0.2);
                    spawn(abyss ? 'TurretSwarm' : 'Turret', w * (i + 0.5) / n, { fireInterval: 64 });
                }
                const prob = [0.35, 0.7, 1, 1][diff], cnt = diff >= 2 ? 2 : 1;
                if (Math.random() < prob) {
                    const lx = w * (0.08 + Math.random() * 0.08), rx = w * (0.84 + Math.random() * 0.08);
                    if (cnt === 1) spawn('MutantTurret', Math.random() < 0.5 ? lx : rx, { isAbyss: diff >= 3 });
                    else { spawn('MutantTurret', lx, { isAbyss: diff >= 3 }); spawn('MutantTurret', rx, { isAbyss: diff >= 3 }); }
                }
            }
            const li = Math.round(120 / dMult);
            if (sec >= 8 && sec < 22 && frame % li === 0) {
                const lt = Math.random() < [0, 0, 0.1, 0.25][diff] ? 'LocatorSwarm' : 'Locator', r = Math.random() * 10;
                if (r < 5) spawn(lt, rnd(40, w - 40), { speedOverride: 1.5 });
                else if (r < 8) { const n = 3 + Math.floor(Math.random() * 2); for (let i = 0; i < n; i++) spawn(lt, w / 2 + (i - (n - 1) / 2) * 40, { speedOverride: 1.3 }); }
                else if (r < 9.5) { const n = 5 + Math.floor(Math.random() * 3), sp = Math.min(35, (w - 80) / n); for (let i = 0; i < n; i++) spawn(lt, w / 2 + (i - (n - 1) / 2) * sp, { speedOverride: 1.2 }); }
                else spawn(diff >= 3 ? 'TankSwarm' : 'Tank', rnd(40, w - 40));
            }
        },
        s2_iron_barrel: null,   // 文件末尾赋值：复用 p3_gather
        s2_flanker: null        // 文件末尾赋值：复用 p9_flanker
    },

    cassettes: {
        'sector1': {
            name: "区域 1 · 废星边缘", short: "废星边缘", mode: 'campaign', track: 'bgm',
            shopItems: 'ALL', bossMk: 1,
            state: { currentWave: 0, waveTimer: 0 },
            timeline: [
                // Act 1：发育期，建立资源基础
                { type: "p0_starfall",    duration: 20 },
                { type: "p0_rest",        duration: 8 },
                { type: "p1_intro",       duration: 20 },
                { type: "p0_rest",        duration: 8 },
                // Act 2：机制入门（补给 + 炮台 + 侧翼）
                { type: "p5_supply",      duration: 18 },
                { type: "p0_rest",        duration: 10 },
                { type: "p2_cover",       duration: 22 },
                { type: "p0_rest",        duration: 10 },
                { type: "p9_flanker",     duration: 22 },
                { type: "p0_rest",        duration: 10 },
                // Act 3：空间谜题
                { type: "p11_corridor",   duration: 22 },
                { type: "p0_rest",        duration: 10 },
                { type: "p3_gather",      duration: 25 },
                { type: "p0_rest",        duration: 10 },
                { type: "p5_supply",      duration: 15 },
                { type: "p0_rest",        duration: 12 },
                // Act 4：高压进阶
                { type: "p12_crossfire",  duration: 22 },
                { type: "p0_rest",        duration: 12 },
                { type: "p4_swarm_cover", duration: 28 },
                { type: "p0_rest",        duration: 10 },
                { type: "p13_blitz",      duration: 22 },
                { type: "p0_rest",        duration: 10 },
                // Act 5：最终高潮
                { type: "p6_press",       duration: 25 },
                { type: "p0_rest",        duration: 12 },
                { type: "p8_boss",        duration: 9999 }
            ],
            script: function (sec, frame) { campaignScript(this, frame); }
        },

        'sector2': {
            name: "区域 2 · 深邃裂隙", short: "深邃裂隙", mode: 'campaign', track: 'bgm',
            shopItems: 'ALL', bossMk: 2, levelHpBoost: 0.15,
            bossWave: { name: "主宰者 MK.II", en: "DOMINATOR MK.II", color: "#ff2a55" },
            state: { currentWave: 0, waveTimer: 0 },
            timeline: [
                // Act 1：资源建设
                { type: "s2_starfall",        duration: 25 },
                { type: "p0_rest",            duration: 10 },
                { type: "s2_supply",          duration: 20 },
                { type: "p0_rest",            duration: 10 },
                // Act 2：机制引入
                { type: "p_fragment_rain",    duration: 22 },
                { type: "p0_rest",            duration: 10 },
                { type: "s2_cover_fire",      duration: 25 },
                { type: "p0_rest",            duration: 10 },
                // Act 3：压力升级
                { type: "p_rainbow_cross",    duration: 22 },
                { type: "p0_rest",            duration: 10 },
                { type: "s2_iron_barrel",     duration: 25 },
                { type: "p0_rest",            duration: 10 },
                // Act 4：精英测试
                { type: "s2_flanker",         duration: 22 },
                { type: "p0_rest",            duration: 10 },
                { type: "s2_supply",          duration: 20 },
                { type: "p0_rest",            duration: 12 },
                // Act 5：最终冲刺
                { type: "p_phantom_assassin", duration: 25 },
                { type: "p0_rest",            duration: 10 },
                { type: "p_meat_grinder",     duration: 25 },
                { type: "p0_rest",            duration: 12 },
                { type: "p8_boss",            duration: 9999 }
            ],
            script: function (sec, frame) { campaignScript(this, frame); }
        },

        'sector3': {
            name: "区域 3 · 熔炉带", short: "熔炉带", mode: 'campaign', track: 'bgm',
            shopItems: 'ALL', bossMk: 3, levelHpBoost: 0.2,
            bossWave: { name: "熔炉巨像", en: "FORGE COLOSSUS", color: "#ff9a3c" },
            nebula: [[20, 40, 34, '255,122,40', 0.16], [80, 110, 40, '176,18,58', 0.14], [30, 170, 30, '255,210,63', 0.07], [70, 220, 36, '122,37,0', 0.18], [55, 10, 26, '255,154,60', 0.08]],
            state: { currentWave: 0, waveTimer: 0 },
            timeline: [
                // Act 1：余烬中起步
                { type: "s3_ember_fall",  duration: 25 },
                { type: "p0_rest",        duration: 10 },
                { type: "s3_fission",     duration: 22 },
                { type: "p0_rest",        duration: 10 },
                { type: "p5_supply",      duration: 16 },
                { type: "p0_rest",        duration: 10 },
                // Act 2：雷区与轰炸
                { type: "s3_minefield",   duration: 22 },
                { type: "p0_rest",        duration: 10 },
                { type: "s3_bomber_run",  duration: 24 },
                { type: "p0_rest",        duration: 10 },
                { type: "s3_shield_wall", duration: 24 },
                { type: "p0_rest",        duration: 12 },
                // Act 3：坩埚
                { type: "p5_supply",      duration: 15 },
                { type: "p0_rest",        duration: 10 },
                { type: "s3_crucible",    duration: 25 },
                { type: "p0_rest",        duration: 10 },
                { type: "s3_carrier",     duration: 30 },
                { type: "p0_rest",        duration: 12 },
                { type: "p8_boss",        duration: 9999 }
            ],
            script: function (sec, frame) { campaignScript(this, frame); }
        },

        'sector4': {
            name: "区域 4 · 静默星域", short: "静默星域", mode: 'campaign', track: 'bgm',
            shopItems: 'ALL', bossMk: 4, levelHpBoost: 0.25,
            bossWave: { name: "织网女王", en: "WEAVER QUEEN", color: "#ff3df0" },
            nebula: [[20, 40, 34, '255,61,240', 0.12], [80, 110, 40, '0,145,199', 0.14], [30, 170, 30, '180,92,255', 0.1], [70, 220, 36, '46,11,90', 0.2], [55, 10, 26, '168,247,255', 0.06]],
            state: { currentWave: 0, waveTimer: 0 },
            timeline: [
                // Act 1：静默中的猎手
                { type: "s4_drift",        duration: 25 },
                { type: "p0_rest",         duration: 10 },
                { type: "s4_dart_swarm",   duration: 22 },
                { type: "p0_rest",         duration: 10 },
                { type: "s2_supply",       duration: 18 },
                { type: "p0_rest",         duration: 10 },
                // Act 2：看不见的敌人
                { type: "s4_snipers",      duration: 24 },
                { type: "p0_rest",         duration: 10 },
                { type: "s4_wraiths",      duration: 24 },
                { type: "p0_rest",         duration: 10 },
                { type: "s4_medics",       duration: 24 },
                { type: "p0_rest",         duration: 12 },
                // Act 3：织网
                { type: "s2_supply",       duration: 18 },
                { type: "p0_rest",         duration: 10 },
                { type: "s4_web",          duration: 25 },
                { type: "p0_rest",         duration: 10 },
                { type: "s4_carrier_twin", duration: 30 },
                { type: "p0_rest",         duration: 12 },
                { type: "p8_boss",         duration: 9999 }
            ],
            script: function (sec, frame) { campaignScript(this, frame); }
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
            // 初代「导演点数」系统：预算随时间与玩家强度增长
            // powerK：火力倍率折算威胁的系数；hpPivot / hpExp：火力超过出厂 hpPivot 倍后，新敌机血量 × (火力 / hpPivot)^hpExp
            director: { rate: 1.0, bossEvery: 150, supplyChance: 0.05, maxPurchasesPerTick: 2, powerK: 6, hpPivot: 3, hpExp: 0.75 }
        },

        'debug': {
            name: "代号：调试沙盒", short: "调试沙盒", mode: 'endless', track: 'bgm',
            shopItems: 'ALL', startPT: 99, ignoreUnlocks: true,
            director: { rate: 1.0, bossEvery: 90, supplyChance: 0.08, maxPurchasesPerTick: 2 }
        }
    }
};

function rnd(a, b) { return a + Math.random() * (b - a); }
function spawn(type, x, opt) { return window.spawnEnemyByType(type, x, opt || {}); }

// 计算时间轴里「第几波 / 共几波」（休整期不计数）
function waveInfo(cassette, idx) {
    const combat = cassette.timeline.filter(w => w.type !== 'p0_rest');
    let n = 0;
    for (let i = 0; i <= idx && i < cassette.timeline.length; i++) if (cassette.timeline[i].type !== 'p0_rest') n++;
    const cur = cassette.timeline[idx];
    return { index: n, total: combat.length, isRest: !!cur && cur.type === 'p0_rest', isBoss: !!cur && cur.type === 'p8_boss' };
}

// ═══════════ 战役引擎（两个扇区共用）═══════════
// 规则：每个战斗波次「清场才推进」——
//   1) 提前清场：本波已出怪且 3 秒没有新怪，场上清空即进入下一波；
//   2) 计时结束：停止出怪，等待残敌清空（超过 30 秒强制推进，防止卡关）。
// 开场流星 / 补给方阵 / 休整期 / Boss 不允许提前结束。
const NON_EARLY_EXIT = ['p0_rest', 'p0_starfall', 's2_starfall', 's3_ember_fall', 's4_drift', 'p5_supply', 's2_supply', 'p8_boss'];
function campaignScript(cas, frame) {
    const st = cas.state, wave = cas.timeline[st.currentWave];
    if (!wave) return;
    const alive = enemies.reduce((n, e) => n + (e.active && !e.isDecor ? 1 : 0), 0);

    // —— 首帧：广播波次开始 ——
    if (!st.announced) {
        st.announced = true;
        const meta = (wave.type === 'p8_boss' && cas.bossWave) || WORKSHOP.waveNames[wave.type] || { name: `未知波次: ${wave.type}`, color: '#ffffff' };
        EventBus.emit('WAVE_STARTED', { ...meta, ...waveInfo(cas, st.currentWave), type: wave.type, duration: wave.duration });
    }

    // —— 推进判定 ——
    const early = !NON_EARLY_EXIT.includes(wave.type) && (st.spawned || 0) > 0 && frameCount - (st.lastSpawn || 0) > 180 && alive === 0;
    const supplyClear = wave.type.includes('supply') && st.waveTimer >= 3 && (st.spawned || 0) > 0 && alive === 0;
    const timerClear = st.timerDone && (alive === 0 || st.waitFrames > 1800);
    if (early || supplyClear || timerClear) { advanceWave(cas); return; }

    if (!st.timerDone && WORKSHOP.patterns[wave.type]) WORKSHOP.patterns[wave.type](st.waveTimer, frame, currentDifficulty, width);
    if (st.timerDone) {
        st.waitFrames = (st.waitFrames || 0) + 1;
        if (st.waitFrames === 240) EventBus.emit('WAVE_WAITING', { alive });
    }

    if (frame % 60 === 0 && !st.timerDone) {
        st.waveTimer++;
        if (st.waveTimer >= (wave.duration || 999)) {
            if (alive > 0 && wave.type !== 'p0_rest') { st.timerDone = true; st.waitFrames = 0; }
            else advanceWave(cas);
        }
    }
}
function advanceWave(cas) {
    const st = cas.state, wave = cas.timeline[st.currentWave], next = cas.timeline[st.currentWave + 1];
    if (next) EventBus.emit('WAVE_ENDED', { type: wave.type, nextType: next.type, nextIndex: st.currentWave + 1 });
    st.currentWave++;
    st.waveTimer = 0; st.spawned = 0; st.lastSpawn = 0; st.timerDone = false; st.waitFrames = 0; st.announced = false;
}

// ═══════════ 第二扇区复用 / 新波次 ═══════════
WORKSHOP.patterns.s2_iron_barrel = WORKSHOP.patterns.p3_gather;
WORKSHOP.patterns.s2_flanker = WORKSHOP.patterns.p9_flanker;

// 碎片雨：落点区域每 7 秒轮换（左 → 右 → 中），三列纵队 + 高速碎片
WORKSHOP.patterns.p_fragment_rain = function (sec, frame, diff, w) {
    const zone = Math.floor(sec / 7) % 3, zx = [w * 0.22, w * 0.78, w * 0.5][zone];
    if (sec >= 20) return;
    if (frame % 45 === 0) for (let i = -1; i <= 1; i++) spawn(diff >= 2 ? 'LocatorSwarm' : 'Locator', zx + i * 30, { speedOverride: 1.2 + diff * 0.1 });
    if (frame % 16 === 0 && Math.random() < 0.55) spawn('Locator', zx + rnd(-70, 70), { speedOverride: 3.4 + Math.random() * 1.4, hpMod: 0.35, vx: rnd(-0.8, 0.8), noVariant: true });
    if (sec % 7 === 6 && frame % 60 === 0) EventBus.emit('ZONE_SHIFT', { x: [w * 0.78, w * 0.5, w * 0.22][zone] });
    if (diff >= 2 && sec >= 10 && frame % 480 === 0) spawn('Tank', w / 2, { speedOverride: 0.7 });
};
// 虹桥交叉：两侧弧线机交叉轰炸 + 斜向对穿的流光编队
WORKSHOP.patterns.p_rainbow_cross = function (sec, frame, diff, w) {
    if (sec >= 20) return;
    const t = diff >= 2 ? 'ArcFlyerSwarm' : 'ArcFlyer';
    if (frame % 240 === 0) { spawn(t, 0, { y: -20, isLeft: true }); spawn(t, 0, { y: 30, isLeft: false }); }
    if (sec >= 3 && frame % 26 === 0) {
        const fromLeft = Math.floor(frame / 156) % 2 === 0;
        spawn('Locator', fromLeft ? 10 : w - 10, { speedOverride: 1.5 + diff * 0.1, vx: fromLeft ? 1.5 : -1.5, hpMod: 0.7 });
    }
    if (sec >= 12 && frame % 200 === 0) spawn(diff >= 2 ? 'KamikazeSwarm' : 'Kamikaze', w / 2, { speedOverride: 2.2 });
};
// 幻影刺客：水晶诱饵编队背后藏着特攻自爆机；中段起刺客从两侧中屏切入
WORKSHOP.patterns.p_phantom_assassin = function (sec, frame, diff, w) {
    if (sec >= 22) return;
    const clusters = sec >= 12 ? 2 : 1;
    if (frame % 420 === 0) {
        for (let k = 0; k < clusters; k++) {
            const cx = (k === 0 ? 0.35 : 0.65) * w + rnd(-30, 30);
            for (let i = -1; i <= 1; i++) spawn(i === 0 ? 'CrystalLocator' : 'Locator', cx + i * 34, { speedOverride: 0.5, y: -30 });
            spawn('KamikazeSpec', cx, { speedOverride: 0.5, y: -80 });
        }
    }
    if (sec >= 4 && frame % (diff >= 2 ? 120 : 160) === 0) {
        const left = Math.random() < 0.5;
        const e = spawn(diff >= 2 ? 'KamikazeSwarm' : 'Kamikaze', left ? 18 : w - 18, { y: height * (0.22 + Math.random() * 0.2) });
        if (e) { e.state = 'WARN'; e.timer = e.warnTime + 18; e.phantom = 40; }
    }
};
// 绞肉机：两翼固定弹幕墙 + 高密度杂兵碾压，定时压上重装坦克
WORKSHOP.patterns.p_meat_grinder = function (sec, frame, diff, w) {
    if (sec >= 23) return;
    if (sec === 1 && frame % 60 === 0) {
        const tt = diff >= 2 ? 'TurretSwarm' : 'Turret';
        spawn(tt, 24, { isDumbFire: true, fireInterval: 44, hpMod: 0.7 });
        spawn(tt, w - 24, { isDumbFire: true, fireInterval: 44, hpMod: 0.7 });
    }
    const lType = diff >= 2 ? 'LocatorSwarm' : 'Locator';
    if (frame % (diff >= 2 ? 22 : 26) === 0) spawn(Math.random() < 0.6 ? 'Locator' : lType, rnd(40, w - 40), { speedOverride: 1.0 + diff * 0.15 });
    if (sec >= 5 && frame % 600 === 0) spawn(diff >= 3 ? 'TankSwarm' : 'Tank', w / 2, { speedOverride: 0.65 });
    if (sec === 13 && frame % 60 === 0) spawn('Formation_Ambush', w / 2);
};

// ═══════════ 区域 3 · 熔炉带 ═══════════
// 流星（开局发育）：与开幕波相同的补给流星，混入裂变囊
function meteorShower(sec, frame, diff, w, extra) {
    const dens = sec < 7 ? 0.018 : (sec < 15 ? 0.04 : 0.055);
    if (Math.random() < dens) {
        const r = Math.random();
        spawn('Locator', rnd(30, w - 30), { speedOverride: 3.0 + diff * 0.35 + Math.random() * 1.2, hpMod: 0.5, forceHeal: r < 0.16, forceBattery: r >= 0.16 && r < 0.36 });
    }
    if (frame % 100 === 0) {
        const cx = rnd(60, w - 60), cnt = sec < 8 ? 2 : (diff >= 2 ? 4 : 3), spd = sec < 12 ? 1.9 + diff * 0.25 : 2.8 + diff * 0.4;
        for (let i = 0; i < cnt; i++) {
            const r2 = Math.random();
            spawn('Locator', cx + rnd(-10, 10), { speedOverride: spd, hpMod: 0.5, y: -50 + rnd(-10, 10), forceHeal: r2 < 0.15, forceBattery: r2 >= 0.15 && r2 < 0.3 });
        }
    }
    if (sec > 8 && frame % 180 === 0 && Math.random() < 0.22) spawn('CrystalLocator', rnd(30, w - 30), { speedOverride: 1.0 + Math.random() * 0.8 });
    if (extra) extra();
}
WORKSHOP.patterns.s3_ember_fall = function (sec, frame, diff, w) {
    meteorShower(sec, frame, diff, w, () => { if (sec >= 6 && frame % 200 === 0) spawn(diff >= 3 ? 'FissionSwarm' : 'Fission', rnd(50, w - 50), { speedOverride: 1.1 }); });
};
// 裂变囊：成对下压，击毁后碎片四散——穿透 / 范围武器的舞台
WORKSHOP.patterns.s3_fission = function (sec, frame, diff, w) {
    if (sec >= 20) return;
    const ft = diff >= 3 && sec >= 10 ? 'FissionSwarm' : 'Fission';
    if (frame % 160 === 0) { const off = rnd(40, 90); spawn(ft, w / 2 - off - 30, { speedOverride: 1.0 }); spawn(ft, w / 2 + off + 30, { speedOverride: 1.0 }); }
    if (sec >= 4 && frame % 60 === 0) spawn('Locator', rnd(30, w - 30), { speedOverride: 1.5 });
    if (sec >= 10 && frame % 200 === 0) spawn(diff >= 2 ? 'WandererHigh' : 'WandererLow', rnd(60, w - 60), { side: null });
};
// 雷区：布雷机横穿留下延时雷，杂兵从雷间穿过——击毁地雷即可拆除
WORKSHOP.patterns.s3_minefield = function (sec, frame, diff, w) {
    if (sec >= 20) return;
    const every = diff >= 2 ? 200 : 240;
    if (frame % every === 0) { const left = Math.floor(frame / every) % 2 === 0; spawn('Layer', left ? 10 : w - 10, { side: left ? 'left' : 'right', y: rnd(130, 250) }); }
    if (frame % 55 === 0) spawn(diff >= 2 ? 'LocatorSwarm' : 'Locator', rnd(30, w - 30), { speedOverride: 1.3 });
    if (sec >= 6 && frame % 160 === 0) spawn('Kamikaze', rnd(40, w - 40));
};
// 轰炸航线：重型轰炸机投下集束弹，自爆机伴飞
WORKSHOP.patterns.s3_bomber_run = function (sec, frame, diff, w) {
    if (sec >= 22) return;
    if (frame % 330 === 30) { const n = diff >= 2 ? 2 : 1; for (let i = 0; i < n; i++) spawn('Bomber', n === 1 ? rnd(w * 0.3, w * 0.7) : w * (0.3 + i * 0.4)); }
    if (sec >= 3 && frame % 120 === 0) spawn(diff >= 3 ? 'KamikazeSwarm' : 'Kamikaze', rnd(40, w - 40));
    if (frame % 70 === 0) spawn('Locator', rnd(30, w - 30), { speedOverride: 1.6 });
};
// 护盾墙：盾卫罩住炮台阵——先拆盾卫，或者绕到护盾外
WORKSHOP.patterns.s3_shield_wall = function (sec, frame, diff, w) {
    if (sec === 1 && frame % 60 === 0) {
        const tt = diff >= 2 ? 'TurretSwarm' : 'Turret', n = diff >= 2 ? 4 : 3;
        for (let i = 0; i < n; i++) spawn(tt, w * (i + 0.5) / n, { y: -40 - (i % 2) * 30 });
        spawn('Aegis', w * 0.5, { y: -90 });
        if (diff >= 1) spawn('Aegis', w * (Math.random() < 0.5 ? 0.25 : 0.75), { y: -140 });
    }
    if (sec >= 8 && sec < 20 && frame % 240 === 0) { spawn('Aegis', rnd(60, w - 60)); spawn('Tank', rnd(60, w - 60), { speedOverride: 0.6 }); }
    if (sec >= 3 && sec < 22 && frame % 75 === 0) spawn('Locator', rnd(30, w - 30), { speedOverride: 1.4 });
};
// 坩埚：变异炮台 + 裂变囊 + 轰炸机 + 布雷机混战
WORKSHOP.patterns.s3_crucible = function (sec, frame, diff, w) {
    if (sec >= 23) return;
    if (sec === 2 && frame % 60 === 0) { spawn('MutantTurret', w * 0.15, { isAbyss: diff >= 3 }); spawn('MutantTurret', w * 0.85, { isAbyss: diff >= 3 }); }
    if (frame % 130 === 0) spawn(diff >= 2 ? 'FissionSwarm' : 'Fission', rnd(50, w - 50), { speedOverride: 1.0 });
    if (sec >= 6 && frame % 360 === 0) spawn('Bomber', rnd(w * 0.25, w * 0.75));
    if (sec >= 10 && frame % 300 === 120) { const left = Math.random() < 0.5; spawn('Layer', left ? 10 : w - 10, { side: left ? 'left' : 'right', y: rnd(140, 240) }); }
    if (frame % (diff >= 2 ? 40 : 55) === 0) spawn('Locator', rnd(30, w - 30), { speedOverride: 1.3 + diff * 0.1 });
};
// 母舰压境：航母坐镇上空不断放出飞镖机，护航编队掩护
WORKSHOP.patterns.s3_carrier = function (sec, frame, diff, w) {
    if (sec === 1 && frame % 60 === 0) spawn('Carrier', w / 2, { force: true, y: -60 });
    if (sec >= 4 && sec < 26 && frame % 150 === 0) spawn('Formation_V_Strike', rnd(100, w - 100));
    if (diff >= 2 && sec >= 8 && sec < 26 && frame % 260 === 0) spawn('Aegis', rnd(60, w - 60));
    if (sec >= 12 && sec < 26 && frame % 200 === 0) spawn(diff >= 2 ? 'WandererHigh' : 'WandererLow', rnd(60, w - 60), { side: null });
};

// ═══════════ 区域 4 · 静默星域 ═══════════
WORKSHOP.patterns.s4_drift = function (sec, frame, diff, w) {
    meteorShower(sec, frame, diff, w, () => {
        if (sec >= 6 && frame % 140 === 0) { const cx = rnd(60, w - 60); spawn('Dart', cx - 16); spawn('Dart', cx + 16); }
    });
};
// 飞镖群：V 字飞镖编队追踪俯冲
WORKSHOP.patterns.s4_dart_swarm = function (sec, frame, diff, w) {
    if (sec >= 20) return;
    if (frame % 120 === 0) {
        const t = diff >= 3 ? 'DartSwarm' : 'Dart', cx = rnd(80, w - 80);
        [[0, 0], [-24, -22], [24, -22], [-48, -44], [48, -44]].forEach(([dx, dy]) => spawn(t, cx + dx, { y: -40 + dy }));
    }
    if (sec >= 5 && frame % 90 === 0) spawn('WandererLow', rnd(40, w - 40), { side: null });
    if (diff >= 2 && sec >= 10 && frame % 200 === 0) spawn('Turret', rnd(40, w - 40));
};
// 狙击线：两翼狙击机交替锁定——看到瞄准线停住闪烁，立刻横移
WORKSHOP.patterns.s4_snipers = function (sec, frame, diff, w) {
    if (sec >= 22) return;
    if (frame % 240 === 30) { spawn('Lancer', w * 0.15); if (diff >= 1) spawn('Lancer', w * 0.85); }
    if (diff >= 3 && frame % 240 === 150) spawn('Lancer', w * 0.5);
    if (frame % 65 === 0) spawn(diff >= 2 ? 'LocatorSwarm' : 'Locator', rnd(30, w - 30), { speedOverride: 1.4 });
    if (sec >= 8 && frame % 180 === 0) spawn('Dart', rnd(40, w - 40));
};
// 幽灵闪现：幽灵机显形射击后消失，换个位置再出现
WORKSHOP.patterns.s4_wraiths = function (sec, frame, diff, w) {
    if (sec >= 22) return;
    if (frame % (diff >= 2 ? 150 : 190) === 0) spawn('Phantom', rnd(60, w - 60));
    if (frame % 80 === 0) spawn('Locator', rnd(30, w - 30), { speedOverride: 1.5 });
    if (sec >= 6 && frame % 140 === 0) spawn(diff >= 2 ? 'KamikazeSwarm' : 'Kamikaze', rnd(40, w - 40));
};
// 医疗队：修复机跟着坦克与炮台——优先击落修复机
WORKSHOP.patterns.s4_medics = function (sec, frame, diff, w) {
    if (sec >= 22) return;
    if (sec === 2 && frame % 60 === 0) {
        const tt = diff >= 2 ? 'TurretSwarm' : 'Turret';
        spawn(tt, w * 0.2); spawn(tt, w * 0.8); spawn('Mender', w * 0.5, { y: -60 });
    }
    if (frame % 300 === 60) { const x = rnd(80, w - 80); spawn('Tank', x, { speedOverride: 0.55 }); spawn('Mender', clamp(x + rnd(-60, 60), 40, w - 40), { y: -70 }); }
    if (frame % 70 === 0) spawn('Locator', rnd(30, w - 30), { speedOverride: 1.4 });
    if (diff >= 2 && sec >= 10 && frame % 250 === 0) spawn('Phantom', rnd(60, w - 60));
};
// 蛛网阵：盾卫 + 修复机 + 炮台的合成编队，狙击机与飞镖穿插
WORKSHOP.patterns.s4_web = function (sec, frame, diff, w) {
    if (sec >= 23) return;
    if (frame % 360 === 30) { const cx = rnd(110, w - 110); spawn('Aegis', cx, { y: -60 }); spawn('Mender', cx + 50, { y: -100 }); spawn('Turret', cx - 50, { y: -40 }); }
    if (frame % 280 === 140) spawn('Lancer', Math.random() < 0.5 ? w * 0.12 : w * 0.88);
    if (frame % 120 === 0) { const t = diff >= 3 ? 'DartSwarm' : 'Dart'; for (let i = 0; i < 3; i++) spawn(t, w * (0.25 + i * 0.25), { y: -40 - i * 10 }); }
    if (frame % 60 === 0) spawn('Locator', rnd(30, w - 30), { speedOverride: 1.5 });
};
// 双子母舰：两艘航母先后入场
WORKSHOP.patterns.s4_carrier_twin = function (sec, frame, diff, w) {
    if (sec === 1 && frame % 60 === 0) spawn('Carrier', w * 0.32, { force: true, y: -60 });
    if (sec === 12 && frame % 60 === 0) spawn('Carrier', w * 0.68, { force: true, y: -60 });
    if (sec >= 4 && sec < 26 && frame % 160 === 0) spawn(diff >= 3 ? 'FissionSwarm' : 'Fission', rnd(60, w - 60));
    if (sec >= 6 && sec < 26 && frame % (diff >= 2 ? 240 : 320) === 0) spawn('Mender', rnd(60, w - 60), { y: -60 });
};
