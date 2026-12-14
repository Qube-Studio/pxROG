// === config.js ===
// 纯净数据库：系统级开关、难度/稀有度枚举、机体 / 僚机 / 副武器 / 科技树文本、商品静态文本与像素贴图矩阵
// （数值与关卡逻辑由 mod_workshop.js 管理，可在「数据工坊」内热修改）

const GAME_VERSION = 'V7.0';

// ── 玩家可调设置（会持久化到 localStorage） ──
const DEFAULT_CONFIG = {
    dmgText: true, shake: true, flash: true, crt: true,
    controlMode: 'relative',   // relative = 滑动牵引, absolute = 绝对定位
    controlSens: 1.5,          // 滑动灵敏度
    controlOffsetY: 90,        // 绝对定位时手指上方偏移
    touchMode: 'single',       // single = 单点锁定, multi = 多指映射
    volMaster: 0.8, volBgm: 0.7, volSfx: 0.8
};
const config = Object.assign({}, DEFAULT_CONFIG);

// ── 经济随机数：黑市货架的可复现序列（存档时记录状态，读档后结果不变）──
// 补给协议在排队时从这里取一个种子，之后用自己的独立随机流（makeRand），黑市刷新不会影响它
let econSeed = 1;
function mulberry(s) {
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function econRand() { econSeed = (econSeed + 0x6D2B79F5) >>> 0; return mulberry(econSeed); }
function econReseed() { econSeed = (Math.random() * 4294967296) >>> 0; }
function makeRand(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; return mulberry(s); }; }

// ── 散弹模组：各级弹数与张角（Lv3 起带中线弹，单体输出不再倒退）──
const SPREAD_SHAPE = [null, { n: 2, step: 1.6 }, { n: 3, step: 1.6 }, { n: 5, step: 1.1 }, { n: 5, step: 1.3 }];
const SPREAD_PEN = [0, -0.2, -0.15, -0.1, 0];   // 散弹单发伤害修正（Lv.4 无惩罚）
function spreadShape(lv) { return SPREAD_SHAPE[Math.max(1, Math.min(4, lv))]; }

// ── 难度 ──
// hpMul：机体耐久倍率；hpCap：关卡推进带来的敌机血量成长上限
const DIFF_CONFIG = [
    { name: "新兵", en: "ROOKIE",  desc: "敌机更脆，算力掉落 +20%。适合熟悉机体与武装。", hpMod: 0.8, dmgMod: 0.8, spawnMod: 0.8, ptMod: 1.2, fireMod: 1.2, bulletSpd: 0.9, hpMul: 1, p_dmg: 12, maxEnemies: 24, bossHp: 4300, hpCap: 2.0 },
    { name: "老手", en: "VETERAN", desc: "标准战斗强度。推荐首次通关使用。",               hpMod: 1.0, dmgMod: 1.0, spawnMod: 1.0, ptMod: 1.0, fireMod: 1.0, bulletSpd: 1.0, hpMul: 1, p_dmg: 12, maxEnemies: 36, bossHp: 5600, hpCap: 2.5 },
    { name: "精英", en: "ELITE",   desc: "集群敌机加入，火力与血量全面提升，算力掉落 -10%。", hpMod: 1.35, dmgMod: 1.1, spawnMod: 1.3, ptMod: 0.9, fireMod: 0.8, bulletSpd: 1.12, hpMul: 1, p_dmg: 12, maxEnemies: 50, bossHp: 5900, hpCap: 3.0 },
    { name: "深渊", en: "ABYSS",   desc: "机体耐久 -15%、主炮基础伤害 -17%、物价上浮 20%、承伤 +20%、算力掉落 -10%。",hpMod: 1.5, dmgMod: 1.2, spawnMod: 1.5, ptMod: 0.9, fireMod: 0.66, bulletSpd: 1.22, hpMul: 0.85, p_dmg: 10, maxEnemies: 70, bossHp: 6800, hpCap: 3.5 }
];

const RARITY = {
    C: { name: '普通', color: '#d6dcff', weight: 50 },
    R: { name: '稀有', color: '#34b8ff', weight: 30 },
    E: { name: '史诗', color: '#b45cff', weight: 15 },
    L: { name: '传说', color: '#ffd23f', weight: 5 }
};
const TYPE_TAGS = { equip: '模块', stat: '属性', utility: '辅助', upgrade: '超载' };

// ══════════════════════════════════════════════════════
//  机体（数值见工坊 ships）
// ══════════════════════════════════════════════════════
const SHIP_ORDER = ['rt1', 'rtg2', 'vx3', 'hb4'];
const SHIPS_TEXT = {
    rt1:  { name: '拯救者', en: 'RT-1 RESCUER', role: '均衡', color: '#00e5ff',
            desc: '三组独立僚机、两组双联副武器，插槽最多，什么打法都能接住。',
            passive: '急救协议', passiveDesc: '修复包回复量 +30%；补给协议多给 1 个选项' },
    rtg2: { name: '双子座', en: 'RTG-II GEMINI', role: '火力', color: '#3dff8a',
            desc: '双联主炮全伤害齐射，两架僚机锁定同一目标；副武器挂点只有一个。',
            passive: '双联主炮', passiveDesc: '主炮两路齐射，激光改为双束', tag: 'BARRAGE' },
    vx3:  { name: '魅影', en: 'VX-3 PHANTOM', role: '机动', color: '#b45cff',
            desc: '体型最小、速度最快，靠擦弹给超载充能；耐久最低，容错很小。',
            passive: '擦弹充能', passiveDesc: '敌弹贴身掠过时为超载充能', tag: 'GRAZE' },
    hb4:  { name: '堡垒', en: 'HB-4 BASTION', role: '重装', color: '#ffd23f',
            desc: '重型主炮射速慢、单发伤害高；开局自带护甲，休整期持续加固。移动迟缓、插槽偏少。',
            passive: '壁垒', passiveDesc: '开局 50 护甲，每次休整 +25', tag: 'BULWARK' }
};

// ══════════════════════════════════════════════════════
//  僚机与副武器（数值见工坊 arsenal）
//  mode: auto = 自动作战；manual = 手动发射，消耗 PT 并进入冷却
// ══════════════════════════════════════════════════════
const WINGMAN_TYPES = {
    as1:  { code: 'AS-1',   name: '蜂刺', mode: 'auto',   color: '#ffd23f',
            desc: '自爆僚机。环绕待命，预判弧线俯冲撞击敌机，撞毁后自动重新部署。' },
    ds1:  { code: 'DS-1',   name: '盾卫', mode: 'auto',   color: '#00e5ff',
            desc: '拦截僚机。伴飞护卫，定时射出拦截弹击落威胁最大的敌弹；出现自爆机时集火拦截。' },
    gt2:  { code: 'GT-2',   name: '浮游炮', mode: 'auto', color: '#a8f7ff',
            desc: '射击僚机。跟随主炮节奏，自动瞄准前方最近的敌机，继承暴击与追踪。' },
    mr5:  { code: 'MR-5',   name: '织补', mode: 'auto',   color: '#3dff8a',
            desc: '维修僚机。脱战 2.5 秒后持续修复机体，并扩大拾取范围。' },
    pnam: { code: 'PNAM-1', name: '寂星', mode: 'manual', color: '#b9c1e6',
            desc: '核打击无人机。后撤蓄力后高速冲锋，接触敌机即核爆并清除敌弹。蓄力阶段被击中只会小爆。' },
    sh3:  { code: 'SH-3',   name: '蜃楼', mode: 'manual', color: '#e4c2ff',
            desc: '诱饵僚机。投放全息诱饵，敌机改为瞄准诱饵、自爆机转向撞击，诱饵还会吸收子弹。' }
};
const SUBWEAPON_TYPES = {
    rfa:     { code: 'RF-A',    name: '速射机枪', mode: 'auto',   color: '#ff9a3c',
               desc: '自动机枪。持续点射威胁最大的敌机，单发伤害低、射速高。' },
    ts7:     { code: 'TS-7',    name: '雷暴',     mode: 'auto',   color: '#a8f7ff',
               desc: '特斯拉线圈。周期放电攻击附近敌机，电弧可在敌机之间跳跃。射程较短。' },
    avenger: { code: 'AVENGER', name: '复仇者',   mode: 'manual', color: '#b45cff',
               desc: '制导导弹。同组导弹锁定同一目标，加速追踪并爆炸溅射。' },
    asr:     { code: 'ASR-1',   name: '鳄鱼',     mode: 'manual', color: '#ff2a55',
               desc: '火箭弹巢。齐射 4 枚，展开后平行推进；爆炸摧毁范围内敌弹，碰到敌弹也会引爆。' },
    rg2:     { code: 'RG-2',    name: '裂空',     mode: 'manual', color: '#00e5ff',
               desc: '磁轨炮。短暂充能后贯穿整列，伤害沿途所有敌机并抹除弹道上的敌弹。' },
    gw9:     { code: 'GW-9',    name: '奇点',     mode: 'manual', color: '#e4c2ff',
               desc: '引力井。射出后展开奇点，吞噬敌弹、牵引并磨损敌机，结束时坍缩爆炸。' }
};
// 主炮可选型（机库中选择，占用核心插槽）
const PRIMARY_TYPES = {
    none:   { code: 'VULCAN', name: '标准机炮', color: '#ffffff', desc: '直射机炮。无需插槽，可在终端里继续改装。' },
    proto2: { code: 'P-2',    name: '原型二式', color: '#ff9a3c', desc: '短程爆破弹。飞行到 40% 屏高或命中时爆炸，爆炸可以击落敌弹。占 2 插槽。' }
};
const ARSENAL_LABEL = { auto: '自动', manual: '手动' };

// ══════════════════════════════════════════════════════
//  科技树（局内用 PT 解锁；核心等级决定分支可升到几级，Lv.4 解锁特化）
// ══════════════════════════════════════════════════════
const TECH_TREE = [
    { id: 'root',      branch: 'root', maxLevel: 4, costs: [3, 8, 18, 35], prereq: null, cap: false,
      name: '系统核心', icon: 'chip',         desc: '决定各分支可升到的等级；Lv.4 开放特化。', lv: n => `核心 Lv.${n}` },
    { id: 'atk_dmg',   branch: 'atk', maxLevel: 3, costs: [4, 8, 14], prereq: 'root', cap: false,
      name: '基础攻击', icon: 'high_explosive', desc: '主炮基础伤害平值提升，僚机与副武器同步受益一半。',  lv: n => `伤害 +${[0, 2, 5, 9][n]}` },
    { id: 'atk_crit',  branch: 'atk', maxLevel: 1, costs: [18], prereq: 'atk_dmg', cap: true,
      name: '暴击锐化', icon: 'crit_dmg',     desc: '特化：暴击伤害再 ×2。',   lv: () => '暴击 ×2' },
    { id: 'def_red',   branch: 'def', maxLevel: 3, costs: [4, 8, 14], prereq: 'root', cap: false,
      name: '伤害减免', icon: 'shield_gen',   desc: '受到的伤害降低。',        lv: n => `承伤 -${n * 5}%` },
    { id: 'def_dodge', branch: 'def', maxLevel: 3, costs: [12, 18, 28], prereq: 'def_red', cap: true,
      name: '概率免伤', icon: 'phase_dodge',  desc: '特化：受击时概率完全免疫。', lv: n => `免疫 ${n * 10}%` },
    { id: 'hp_max',    branch: 'hp',  maxLevel: 3, costs: [4, 8, 14], prereq: 'root', cap: false,
      name: '最大耐久', icon: 'hp_max',       desc: '耐久上限提升，购买时补满增量。', lv: n => `耐久 +${n * 20}` },
    { id: 'hp_regen',  branch: 'hp',  maxLevel: 3, costs: [6, 10, 16], prereq: 'hp_max', cap: true,
      name: '纳米修复', icon: 'heal',         desc: '特化：持续自动回复耐久。', lv: n => `每秒 +${n}` },
    { id: 'spd_rate',  branch: 'spd', maxLevel: 3, costs: [4, 8, 14], prereq: 'root', cap: false,
      name: '基础射速', icon: 'burst_core',   desc: '主炮射速提升。',          lv: n => `射速 +${n * 10}%` },
    { id: 'spd_skill', branch: 'spd', maxLevel: 1, costs: [18], prereq: 'spd_rate', cap: true,
      name: '技能超载', icon: 'skill_duration', desc: '特化：超载期间射速额外提升。', lv: () => '超载射速 +50%' }
];
const TECH_BRANCHES = [
    { id: 'atk', name: '火力', color: '#ff2a55' },
    { id: 'def', name: '防护', color: '#00e5ff' },
    { id: 'hp',  name: '耐久', color: '#3dff8a' },
    { id: 'spd', name: '射速', color: '#ffd23f' }
];

// ── 商品静态描述（价格/上限由工坊数据混入） ──
// lv(n) 返回第 n 级的效果摘要，用于终端里「当前 → 下一级」的对比。
const pct = v => `${Math.round(v * 100)}%`;
const baseUpgradePool = [
    // —— 装备模块（占用核心插槽） ——
    { id: 'high_explosive', type: 'equip', name: '高能弹头', rarity: 'R', slotCost: 1,
      desc: '主炮伤害提升，僚机与副武器同步受益一半。', lv: n => `伤害 +${n * 20}%` },
    { id: 'burst_core', type: 'equip', name: '连发核心', rarity: 'E', slotCost: 1,
      desc: '大幅提升射速。', lv: n => `射速 +${pct([0.2, 0.6, 1.0][n - 1] || 1)}` },
    { id: 'spread', type: 'equip', name: '散弹模组', rarity: 'E', slotCost: 2,
      desc: '扇形散射，单发伤害略降（满级无惩罚）。', lv: n => `${spreadShape(n).n} 发${n >= 4 ? '（广角）' : ''} · 单发 ${SPREAD_PEN[Math.min(4, n)] ? pct(SPREAD_PEN[Math.min(4, n)]) : '无惩罚'}` },
    { id: 'pierce', type: 'equip', name: '穿透弹头', rarity: 'E', slotCost: 1,
      desc: '子弹贯穿敌机，穿透后伤害衰减。', lv: n => `穿透 ${n >= 3 ? 2 : 1} · 保留 ${n >= 2 ? '80%' : '50%'}` },
    { id: 'homing', type: 'equip', name: '追踪模块', rarity: 'E', slotCost: 2,
      desc: '子弹自动修正弹道，伤害降低。', lv: n => `制导 ${n} 级 · 伤害 ${pct(-0.4 + (n - 1) * 0.15)}` },
    { id: 'pulse', type: 'equip', name: '脉冲发射', rarity: 'R', slotCost: 2,
      desc: '点射模式，每发伤害 +25%。', lv: n => `${n >= 3 ? 4 : 3} 连发 · 间隔 ×${[2.4, 2.0, 1.6][n - 1] || 1.6}` },
    { id: 'laser', type: 'equip', name: '高能激光', rarity: 'L', slotCost: 3,
      desc: '持续光束，贯穿整列敌机。', lv: n => `每跳 ${pct(0.25 + (n - 1) * 0.15)} · 12 跳/秒` },
    { id: 'afterburn', type: 'equip', name: '余烬', rarity: 'E', slotCost: 1,
      desc: '命中时概率留下灼烧区域。', lv: n => `触发 ${n * 25}% · 持续灼烧` },
    { id: 'aoe', type: 'equip', name: '爆裂引信', rarity: 'L', slotCost: 2,
      desc: '命中时引发范围爆炸。3 级可抹除弹幕。', lv: n => `半径 ${40 + n * 15} · 伤害 ${n * 20}%` },
    { id: 'proto2', type: 'equip', name: '原型二式', rarity: 'R', slotCost: 2, hangarOnly: true,
      desc: '短程爆破主炮（机库选装）。', lv: () => '射程 40% · 爆炸可击落敌弹' },

    // —— 属性 / 辅助（即时生效，无需插槽） ——
    { id: 'crit_rate', type: 'stat', name: '精准校准', rarity: 'C', desc: '提升暴击概率。', lv: n => `暴击率 +${n * 5}%` },
    { id: 'crit_dmg', type: 'stat', name: '弱点分析', rarity: 'C', desc: '提升暴击伤害。', lv: n => `暴伤 +${n * 25}%` },
    { id: 'rapid_charge', type: 'stat', name: '快速充能', rarity: 'C', desc: '所有途径获得的超载能量提升。', lv: n => `充能 +${n * 15}%` },
    { id: 'phase_dodge', type: 'stat', name: '相位闪避', rarity: 'E', desc: '受击时概率完全免疫伤害。', lv: n => `闪避 ${[0, 2, 4, 6, 10][n]}%` },
    { id: 'wingman', type: 'stat', name: '僚机强化', rarity: 'L', desc: '全部僚机伤害、效果与冷却效率提升。', lv: n => `僚机 Lv.${n} · 效果 +${n * 25}%` },
    { id: 'arms_up', type: 'stat', name: '军械强化', rarity: 'E', desc: '全部副武器伤害提升、冷却缩短。', lv: n => `伤害 +${n * 25}% · 冷却 -${n * 10}%` },
    { id: 'magnet', type: 'utility', name: '引力场', rarity: 'C', desc: '扩大算力与补给的拾取范围。', lv: n => `半径 ${110 + n * 40}` },
    { id: 'heal', type: 'utility', name: '紧急修复', rarity: 'C', listOnly: true, desc: '立刻回复 25% 耐久。', lv: () => '耐久 +25%' },
    { id: 'heal_up', type: 'utility', name: '修复增幅', rarity: 'C', desc: '修复包回复量提升。', lv: n => `修复包 ×${(1 + n * 0.5).toFixed(1)}` },
    { id: 'shield_gen', type: 'utility', name: '屏障再生', rarity: 'R', desc: '每次进入休整期回复耐久。', lv: n => `休整 +${n * 8}% 耐久` },
    { id: 'slot', type: 'utility', name: '系统插槽', rarity: 'R', desc: '核心插槽容量 +1。', lv: n => `插槽 +${n}` },
    { id: 'temp_armor', type: 'utility', name: '临时装甲', rarity: 'R', desc: '立刻获得 50 点护甲，护甲优先承伤（上限 150）。', lv: () => '护甲 +50' },
    { id: 'skill_duration', type: 'upgrade', name: '超载延时', rarity: 'R', desc: '技能「超载」持续时间延长。', lv: n => `持续 +${n} 秒` },
    { id: 'skill_cd', type: 'upgrade', name: '超载速冷', rarity: 'C', desc: '超载冷却缩短。', lv: n => `冷却 -${Math.min(50, n * 10)}%` },
    // —— 霓虹幻灭专属 ——
    { id: 'shock_amp', type: 'stat', name: '音波增幅', rarity: 'R', listOnly: true, desc: '撞击冲击波半径扩大。', lv: n => `冲击波 +${n * 25}%` }
];

// 【动态拼装】从工坊读取数值
let ENEMY_TYPES = [];
let upgradePool = [];
let SHIPS = {};
function rebuildPools() {
    ENEMY_TYPES = Object.keys(WORKSHOP.data.enemies).map(key => ({ type: key, ...WORKSHOP.data.enemies[key] }));
    upgradePool = baseUpgradePool.map(item => {
        const it = { ...item, ...(WORKSHOP.data.items[item.id] || {}) };
        if (item.cap) it.max = Math.max(1, Math.min(it.max || item.cap, item.cap));
        return it;
    });
    SHIPS = {};
    for (const id of SHIP_ORDER) SHIPS[id] = { id, ...SHIPS_TEXT[id], ...(WORKSHOP.data.ships[id] || {}) };
}
rebuildPools();

// ══════════════════════════════════════════════════════
//  调色板与像素贴图
// ══════════════════════════════════════════════════════
const PAL = {
    void: '#05060f', k: '#0e1022', n1: '#1b1e3a', n2: '#2c3157', n3: '#4a5180', n4: '#7d86b8', n5: '#b9c1e6', W: '#ffffff',
    c4: '#a8f7ff', c3: '#00e5ff', c2: '#0091c7', c1: '#004b6b',
    r4: '#ff9aaf', r3: '#ff2a55', r2: '#b0123a', r1: '#5a0a1e',
    y4: '#fff3b0', y3: '#ffd23f', y2: '#d99800', y1: '#7a4a00',
    g4: '#b8ffd6', g3: '#3dff8a', g2: '#11a35a', g1: '#0b4d2c',
    v4: '#e4c2ff', v3: '#b45cff', v2: '#6a22c9', v1: '#2e0b5a',
    o3: '#ff9a3c', o2: '#e0560b', o1: '#7a2500'
};

// 将「左半边 + 中轴」镜像成完整行
function mirror(rows) { return rows.map(r => r + r.slice(0, -1).split('').reverse().join('')); }

function pxArt(rows, pal, size = 2) {
    const h = rows.length, w = Math.max(...rows.map(r => r.length));
    const c = document.createElement('canvas'); c.width = w * size; c.height = h * size;
    const g = c.getContext('2d');
    for (let y = 0; y < h; y++) for (let x = 0; x < rows[y].length; x++) {
        const col = pal[rows[y][x]];
        if (col) { g.fillStyle = col; g.fillRect(x * size, y * size, size, size); }
    }
    return c;
}
// 兼容旧接口：数字矩阵 → 贴图
function createPixelTexture(grid, colors, pixelSize) {
    return pxArt(grid.map(r => r.map(v => v > 0 ? String.fromCharCode(64 + v) : '.').join('')),
        Object.fromEntries(colors.map((c, i) => [String.fromCharCode(65 + i), c])), pixelSize);
}
// 纯白剪影（受击闪白用）
function silhouette(src, color = '#ffffff') {
    const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
    const g = c.getContext('2d'); g.drawImage(src, 0, 0);
    g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
    return c;
}
// 径向辉光（加色混合用，预渲染避免 shadowBlur）
function glowSprite(radius, color, falloff = 2) {
    const s = radius * 2, c = document.createElement('canvas'); c.width = s; c.height = s;
    const g = c.getContext('2d'); const grd = g.createRadialGradient(radius, radius, 0, radius, radius, radius);
    grd.addColorStop(0, color); grd.addColorStop(1 / (falloff + 1), color.replace(/[\d.]+\)$/, '0.35)')); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(0, 0, s, s); return c;
}

// 敌机语义调色：a-e 机体明暗，x/y/z 眼核，k 描边
const ENEMY_PALS = {
    normal:  { k: PAL.k, a: PAL.n1, b: PAL.n2, c: PAL.n3, d: PAL.n4, e: PAL.n5, x: PAL.r3, y: PAL.r4, z: PAL.r2 },
    swarm:   { k: '#0e0620', a: '#1d0838', b: PAL.v1, c: PAL.v2, d: PAL.v3, e: PAL.v4, x: PAL.c3, y: PAL.c4, z: PAL.c2 },
    healer:  { k: '#03140b', a: '#062a18', b: PAL.g1, c: PAL.g2, d: PAL.g3, e: PAL.g4, x: PAL.W, y: PAL.g4, z: PAL.g3 },
    battery: { k: '#001421', a: '#00223a', b: PAL.c1, c: PAL.c2, d: PAL.c3, e: PAL.c4, x: PAL.W, y: PAL.c4, z: PAL.c3 },
    kamikaze:{ k: PAL.k, a: PAL.o1, b: PAL.o2, c: PAL.o3, d: PAL.y3, e: PAL.y4, x: PAL.W, y: PAL.y4, z: PAL.y3 },
    warn:    { k: PAL.k, a: PAL.r1, b: PAL.r2, c: PAL.r3, d: PAL.r4, e: PAL.W, x: PAL.W, y: PAL.W, z: PAL.r4 },
    special: { k: '#000000', a: '#2a0006', b: PAL.r1, c: '#8a0c22', d: PAL.r2, e: PAL.r3, x: PAL.y3, y: PAL.y4, z: PAL.o2 },
    swarmWarn: { k: '#0e0620', a: PAL.v1, b: PAL.v2, c: PAL.v3, d: PAL.o3, e: PAL.y4, x: PAL.W, y: PAL.W, z: PAL.o3 }
};

const ART = {
    player: mirror([
        '.......W',
        '......Wc',
        '......cC',
        '......cC',
        '.....cCg',
        '.....cCG',
        '....kcCC',
        '...kWcCb',
        '..kWccCb',
        '.kWccbCb',
        'kWccbdbC',
        'kccbd.dW',
        'kbbd...k',
        '.kk.....'
    ]),
    locator: mirror([
        'e....',
        'dc...',
        '.cdee',
        '.bdzx',
        'abdxy',
        '.bczx',
        '..bcc',
        '.ab..',
        '.a...'
    ]),
    wanderer: mirror([
        'd....',
        '.c...',
        '..cdd',
        '..bde',
        '...bc',
        '.abcd',
        'abczx',
        'bcdxy',
        'abczx',
        '.abbb',
        '.a.a.'
    ]),
    turret: mirror([
        '.abbbb',
        'abcddd',
        'bcdeee',
        'bcdzzx',
        'bcdzxy',
        'bcdzzx',
        'abcddd',
        '.abbcc',
        '....bd',
        '....ac'
    ]),
    kamikaze: mirror([
        'a....',
        'ba...',
        'cba..',
        'dcbax',
        '.dcbx',
        '..dcy',
        '...dx',
        '....e'
    ]),
    arc: mirror([
        'a......',
        'ba.....',
        'cba....',
        'dcbba..',
        '.dccbbx',
        '..dddcy',
        '....aaz'
    ]),
    tank: mirror([
        '.aabbbb',
        'abccccc',
        'bcdeedc',
        'bcdeedc',
        'bcddddc',
        'bccccza',
        'abbbbxy',
        'abbbbxy',
        'bccccza',
        'bcddddc',
        'abccccc',
        '.aab.ab',
        '..aa..a'
    ]),
    // —— V6 机体 ——
    rtg2: mirror(['...W.....', '...c....W', '..kCk...c', '..kCk..cC', '..kbk..cC', '..kbk.kcg', '.kWbbkkCG', 'kWccbbcCC', 'kccbbbcCb', 'kcbbbdcCb', '.kbd.kdCb', '..k...kdW', '.......kk']),
    vx3: mirror(['......W', '......c', '.....cC', '..k..cC', '..kW.cg', '...kcCG', '...kcCC', '..kWcCb', '.kWcbbC', 'kWcbd.C', 'kcbd..W', 'kk....k']),
    hb4: mirror(['.......kW', '......kcC', '......kcC', '.kkk.kccC', 'kWcckkcCg', 'kccbbkcCG', 'kccbbbcCC', 'kcbbbbcCb', 'kcbbdbcCb', 'kbbddkbCb', 'kbdd.kdbC', '.kk..kddW', '......kkk']),
    // —— 僚机 / 弹药 ——
    as1: mirror(['...W', '..yY', '.kYk', 'kyYy', '.kYk', '..y.']),
    ds1: mirror(['..cc', '.cCC', 'cCbk', 'cCkW', 'cCbk', '.cCC', '..cc']),
    mr5: mirror(['..kk', '.kgG', 'kgGW', 'kGWW', 'kgGW', '.kgG', '..kk']),
    pnam: mirror(['...rR', '..kRW', '.knnn', 'knnNW', 'kn.nN', 'k..kn']),
    missile: mirror(['.W', 'vV', 'vV', 'vV', 'oO']),
    rocket: mirror(['.W', 'rR', 'rR', 'oO']),
    // —— 掉落物 ——
    pt_shard: ['.Y.', 'YyY', '.o.'],
    pt_core: mirror(['..y', '.yY', 'yYW', 'oYY', '.oo', '..o']),
    hp: ['..GG..', '..gG..', 'GgggGG', 'GGgGGh', '..GG..', '..hh..'],
    energy: mirror(['..c', '.cC', 'cCW', 'bCC', '.bb', '..b']),
    wingman: mirror(['...W', '..cC', '.cCy', 'kCyY', '.bCC', '..b.']),
    rock: ['..aab...', '.abbcb..', 'abbccbb.', 'abcddcba', '.abccbba', '..abbaa.', '...aa...'],
    rock2: ['...aab....', '.aabbcba..', 'abbccddba.', 'abcddddcba', 'abccddccba', '.abbccbbaa', '..aabbaa..', '....aa....']
};
const ROCK_PAL = { a: '#121428', b: '#1c2040', c: '#272c52', d: '#353c6a' };
const ITEM_PALS = {
    pt: { Y: PAL.y3, y: PAL.y4, o: PAL.y2, W: PAL.W },
    hp: { G: PAL.g3, g: PAL.g4, h: PAL.g2 },
    energy: { c: PAL.c4, C: PAL.c3, b: PAL.c2, W: PAL.W }
};
const PLAYER_PAL = { W: PAL.W, c: PAL.c4, C: PAL.c3, b: PAL.c2, d: PAL.c1, g: PAL.g4, G: PAL.g3, k: PAL.n2 };
const SHIP_PALS = {
    rt1: PLAYER_PAL,
    rtg2: { W: PAL.W, c: PAL.g4, C: PAL.g3, b: PAL.g2, d: PAL.g1, g: PAL.c4, G: PAL.c3, k: PAL.n2 },
    vx3: { W: PAL.W, c: PAL.v4, C: PAL.v3, b: PAL.v2, d: PAL.v1, g: PAL.c4, G: PAL.c3, k: PAL.n2 },
    hb4: { W: PAL.W, c: PAL.y4, C: PAL.y3, b: PAL.y2, d: PAL.y1, g: PAL.c4, G: PAL.c3, k: PAL.n2 }
};

// 程序化生成 Boss「废铁主宰者」：八角装甲 + 核心眼 + 两翼炮舱
function buildBossRows(phase) {
    const W = 48, H = 40, cx = 23.5, cy = 17.5, rows = [];
    for (let y = 0; y < H; y++) {
        let r = '';
        for (let x = 0; x < W; x++) {
            const dx = x - cx, dy = y - cy, adx = Math.abs(dx), ady = Math.abs(dy);
            const oct = adx < 15.5 && ady < 14.5 && adx + ady < 22;
            const dist = Math.hypot(dx, dy * 1.05);
            let ch = '.';
            // 两翼炮舱
            const pod = adx >= 13.5 && adx < 22.5 && y >= 13 && y < 27;
            const barrel = (adx >= 16.5 && adx < 19.5) && y >= 27 && y < 33;
            const horn = y < 8 && adx > 6 && adx < 12 && (adx - 6) > (8 - y) * 0.55 && (12 - adx) > (8 - y) * 0.2;
            const jaw = y >= 30 && y < 36 && adx < 10 - (y - 30) * 1.1;
            if (pod) {
                const edge = adx >= 21.5 || y === 13 || y === 26 || adx < 14.5;
                ch = edge ? 'a' : (y < 17 ? 'd' : (y < 22 ? 'c' : 'b'));
                if (y === 19 && adx > 16 && adx < 20) ch = 'z';
                if (y === 20 && adx > 16.5 && adx < 19.5) ch = 'x';
            }
            if (barrel) ch = (adx < 17.5 || adx >= 18.5) ? 'b' : (y > 30 ? 'x' : 'k');
            if (horn) ch = (y < 3) ? 'e' : 'c';
            if (oct) {
                const edge = !(adx < 14.5 && ady < 13.5 && adx + ady < 21);
                if (edge) ch = 'a';
                else {
                    // 横向装甲带 + 左上受光
                    const band = (y % 5 === 0) ? 'b' : (dy < -6 ? 'd' : (dy < 2 ? 'c' : 'b'));
                    ch = band;
                    if ((y % 5 === 0) && (x % 6 === 1)) ch = 's';
                    if (dx < -9 && dy < -4 && !(y % 5 === 0)) ch = 'e';
                    // 紫色内环
                    if (dist < 10.5) ch = dist < 9.5 ? 'm' : 'n';
                    if (dist < 8.2) ch = 'o';
                    // 核心眼
                    if (dist < 6.8) ch = 'z';
                    if (dist < 5.4) ch = 'x';
                    if (dist < 2.6) ch = 'y';
                    if (dx > -3.5 && dx < -1.2 && dy > -4.2 && dy < -2.0) ch = 'w';
                }
            }
            if (jaw) {
                const slot = (y === 32 || y === 33) && (Math.round(adx) % 3 === 1) && adx < 8;
                ch = slot ? 'x' : (y === 30 ? 'a' : 'b');
            }
            // 二阶段：装甲裂痕
            if (phase === 2 && ch !== '.' && ch !== 'x' && ch !== 'y' && ch !== 'z' && ch !== 'w') {
                const crack = ((x * 7 + y * 13) % 53 === 0) || (Math.abs(dx + dy * 0.6 - 9) < 0.6 && dy < 0 && dy > -12) || (Math.abs(dx - dy * 0.5 + 10) < 0.6 && dy > 2 && dy < 12);
                if (crack) ch = 'x';
            }
            r += ch;
        }
        rows.push(r);
    }
    return rows;
}
const BOSS_PALS = {
    1: { a: PAL.k, b: PAL.n2, c: PAL.n3, d: PAL.n4, e: PAL.n5, m: PAL.v1, n: PAL.v2, o: '#3a1670', s: PAL.y2, x: PAL.c3, y: PAL.c4, z: PAL.c1, w: PAL.W, k: '#000000' },
    2: { a: PAL.k, b: PAL.n2, c: PAL.n3, d: PAL.n4, e: PAL.n5, m: PAL.r1, n: PAL.r2, o: '#3a0612', s: PAL.y3, x: PAL.r3, y: PAL.y3, z: PAL.r2, w: PAL.W, k: '#000000' },
    // 第二扇区「深渊」改型：冷色装甲 + 紫/金核心
    mk2: { a: '#000000', b: PAL.v1, c: PAL.v2, d: PAL.n4, e: PAL.v4, m: PAL.c1, n: PAL.c2, o: '#06263a', s: PAL.c3, x: PAL.y3, y: PAL.y4, z: PAL.y2, w: PAL.W, k: '#000000' },
    mk2b: { a: '#000000', b: PAL.v1, c: PAL.v2, d: PAL.n4, e: PAL.v4, m: PAL.r1, n: PAL.r2, o: '#3a0612', s: PAL.y3, x: PAL.y3, y: PAL.W, z: PAL.o2, w: PAL.W, k: '#000000' }
};

// ══════════════════════════════════════════════════════
//  像素图标（9×9）——商店 / HUD / 按钮
// ══════════════════════════════════════════════════════
const ICONS = {
    bolt:      { c: { '#': PAL.y3, '+': PAL.y4, '-': PAL.y2 }, r: ['....##-..', '...##-...', '..+#-....', '.+#####-.', '....##-..', '...##-...', '..##-....', '.#-......', '#........'] },
    pause:     { c: { '#': PAL.W, '-': PAL.n4 }, r: ['.........', '.##-.##-.', '.##-.##-.', '.##-.##-.', '.##-.##-.', '.##-.##-.', '.##-.##-.', '.##-.##-.', '.........'] },
    terminal:  { c: { '#': PAL.c3, '+': PAL.c4, '-': PAL.c1, 'o': PAL.y3 }, r: ['#########', '#-------#', '#-+-----#', '#--+----#', '#-+--oo-#', '#-------#', '#########', '...#-#...', '.#######.'] },
    coin:      { c: { '#': PAL.y3, '+': PAL.y4, '-': PAL.y2, 'o': PAL.W }, r: ['....+....', '...+#+...', '..+###-..', '.+##o##-.', '+##ooo##-', '.-##o##-.', '..-###-..', '...-#-...', '....-....'] },
    heart:     { c: { '#': PAL.g3, '+': PAL.g4, '-': PAL.g2 }, r: ['.##...##.', '#++#.##-#', '#+######-', '########-', '.######-.', '..####-..', '...##-...', '....-....', '.........'] },
    lock:      { c: { '#': PAL.n4, '+': PAL.n5, '-': PAL.n2, 'o': PAL.y3 }, r: ['...###...', '..#...#..', '..#...#..', '.#######.', '.#+++++#.', '.#++o++#.', '.#++o++#.', '.#-----#.', '.#######.'] },
    star:      { c: { '#': PAL.y3, '+': PAL.y4, '-': PAL.y2 }, r: ['....+....', '....#....', '...+#-...', '++####--.', '.+####-..', '..##-#-..', '.##-.-#-.', '.#-...-#.', '.........'] },
    refresh:   { c: { '#': PAL.r3, '+': PAL.r4 }, r: ['...###.+.', '..#...#++', '.#....+++', '.#.......', '.#.....#.', '.#.....#.', '..#...#..', '...###...', '.........'] },
    close:     { c: { '#': PAL.r3, '+': PAL.r4 }, r: ['.........', '.#+...+#.', '..#+.+#..', '...#+#...', '....#....', '...#+#...', '..#+.+#..', '.#+...+#.', '.........'] },
    chip:      { c: { '#': PAL.c3, '+': PAL.c4, '-': PAL.c1, '=': PAL.n3 }, r: ['.=.=.=.=.', '=#######=', '.#+----#.', '=#-+---#=', '.#--+--#.', '=#---+-#=', '.#----+#.', '=#######=', '.=.=.=.=.'] },
    // —— 商品 ——
    high_explosive: { c: { '#': PAL.y3, '+': PAL.W, '-': PAL.o2, 'o': PAL.r3 }, r: ['....+....', '...+#-...', '...+#-...', '...+#-...', '...+#-...', '..o+#-o..', '.o.###.o.', 'o..-o-..o', '...o.o...'] },
    burst_core:     { c: { '#': PAL.c3, '+': PAL.c4, '-': PAL.c1 }, r: ['+#..+#...', '.+#..+#..', '..+#..+#.', '...+#..+#', '..-#..-#.', '.-#..-#..', '-#..-#...', '.........', '.........'] },
    spread:         { c: { '#': PAL.o3, '+': PAL.y4, '-': PAL.o2 }, r: ['+...+...+', '#...#...#', '.#..#..#.', '.#..#..#.', '..#.#.#..', '..#-#-#..', '...###...', '...-#-...', '....-....'] },
    hp_max:         { c: { '#': PAL.g3, '+': PAL.g4, '-': PAL.g2, 'o': PAL.W }, r: ['.#######.', '#+++++++#', '#+--o--+#', '#+-ooo-+#', '#+--o--+#', '.#+---+#.', '..#+-+#..', '...#+#...', '....#....'] },
    pierce:         { c: { '#': PAL.W, '+': PAL.c4, '-': PAL.n4, 'o': PAL.c3 }, r: ['....+....', '...+#+...', '..-.#.-..', '.-o.#.o-.', '.-o.#.o-.', '..-.#.-..', '....#....', '...-#-...', '....-....'] },
    homing:         { c: { '#': PAL.v3, '+': PAL.v4, '-': PAL.v2, 'o': PAL.r3 }, r: ['...#+#...', '.##...##.', '.#.....#.', '#...o...#', '+..ooo..+', '#...o...#', '.#.....#.', '.##...##.', '...#+#...'] },
    pulse:          { c: { '#': PAL.c3, '+': PAL.c4, '-': PAL.c1 }, r: ['....+....', '...+#-...', '....-....', '....+....', '...+#-...', '....-....', '....+....', '...+#-...', '....-....'] },
    laser:          { c: { '#': PAL.r3, '+': PAL.W, '-': PAL.r2 }, r: ['...-+-...', '...-+-...', '...-+-...', '...-+-...', '...-+-...', '...-+-...', '..##+##..', '.#######.', '..#####..'] },
    crit_rate:      { c: { '#': PAL.y3, '+': PAL.y4, '-': PAL.y2, 'o': PAL.r3 }, r: ['....#....', '..+.#.-..', '.+..#..-.', '....o....', '###ooo###', '....o....', '.+..#..-.', '..+.#.-..', '....#....'] },
    crit_dmg:       { c: { '#': PAL.r3, '+': PAL.r4, '-': PAL.r2, 'o': PAL.W }, r: ['....+....', '...+#-...', '..+#o#-..', '.+#o.o#-.', '+#o...o#-', '.-#o.o#-.', '..-#o#-..', '...-#-...', '....-....'] },
    aoe:            { c: { '#': PAL.o3, '+': PAL.y4, '-': PAL.o2, 'o': PAL.y3 }, r: ['#...#...#', '.#..#..#.', '..#ooo#..', '..o+++o..', '##o+++o##', '..o+++o..', '..#ooo#..', '.#..#..#.', '#...#...#'] },
    wingman:        { c: { '#': PAL.y3, '+': PAL.y4, '-': PAL.y2, 'o': PAL.c3 }, r: ['....+....', '...+#-...', '..+#o#-..', '.+##o##-.', '+###o###-', '.-.###.-.', '...-#-...', '..o...o..', '.........'] },
    rapid_charge:   { c: { '#': PAL.c3, '+': PAL.c4, '-': PAL.c1, 'o': PAL.y3 }, r: ['...###...', '.#######.', '.#----o#.', '.#---o-#.', '.#--ooo#.', '.#--o--#.', '.#-o---#.', '.#o----#.', '.#######.'] },
    phase_dodge:    { c: { '#': PAL.c3, '+': PAL.c4, '-': PAL.c1 }, r: ['.....+...', '....+#-..', '-..+###-.', '..+#####-', '-.##-#-##', '..-..-..-', '-........', '..-.-.-..', '.........'] },
    afterburn:      { c: { '#': PAL.o3, '+': PAL.y4, '-': PAL.o2, 'o': PAL.r3 }, r: ['....o....', '...o#....', '...##o...', '..o#+#o..', '..#+++#..', '.o#+y+#o.', '.##+++##.', '..-###-..', '...---...'].map(r => r.replace(/y/g, '+')) },
    magnet:         { c: { '#': PAL.r3, '+': PAL.W, '-': PAL.r2, 'o': PAL.n4 }, r: ['.##...##.', '+##...##+', '+##...##+', '-#-...-#-', '-#-...-#-', '-##...##-', '.-##.##-.', '..-###-..', '.........'].map((r, i) => i < 3 ? r.replace(/\+/g, '+') : r) },
    heal:           { c: { '#': PAL.g3, '+': PAL.g4, '-': PAL.g2 }, r: ['...+#+...', '...+#-...', '...+#-...', '+++##-+++', '#########', '-------#-', '...+#-...', '...+#-...', '...-#-...'] },
    heal_up:        { c: { '#': PAL.g3, '+': PAL.g4, '-': PAL.g2, 'o': PAL.y3 }, r: ['..+#-..o.', '..+#-.ooo', '++##-+.o.', '#######o.', '--##---..', '..+#-....', '..+#-....', '..-#-....', '.........'] },
    shield_gen:     { c: { '#': PAL.c3, '+': PAL.c4, '-': PAL.c1, 'o': PAL.g3 }, r: ['#########', '#+++++++#', '#+--o--+#', '#+-ooo-+#', '#+--o--+#', '.#+---+#.', '..#+-+#..', '...#+#...', '....#....'] },
    slot:           { c: { '#': PAL.v3, '+': PAL.v4, '-': PAL.v2, '=': PAL.n4 }, r: ['.=.=.=.=.', '=#######=', '.#++-++#.', '=#+-+-+#=', '.#-+++-#.', '=#+-+-+#=', '.#++-++#.', '=#######=', '.=.=.=.=.'] },
    skill_duration: { c: { '#': PAL.c3, '+': PAL.c4, '-': PAL.c1, 'o': PAL.y3 }, r: ['.#######.', '..#+++#..', '...#o#...', '....o....', '...#.#...', '..#.o.#..', '.#.ooo.#.', '.#######.', '.........'] },
    skill_cd:       { c: { '#': PAL.y3, '+': PAL.y4, '-': PAL.y2 }, r: ['..#####..', '.#-----#.', '#---+---#', '#---+---#', '#---+++-#', '#-------#', '.#-----#.', '..#####..', '.........'] },
    // —— V6 武装 ——
    as1: { c: { '#': PAL.y3, '+': PAL.W, '-': PAL.y2, 'k': PAL.n1 }, r: ['....#....', '...#+#...', '...#+#...', '..-k#k-..', '.-.#+#.-.', '-..k#k..-', '...#+#...', '....#....', '...-.-...'] },
    ds1: { c: { '#': PAL.c3, '+': PAL.c4, '-': PAL.c1, 'o': PAL.W }, r: ['....+....', '....#....', '.........', '...+#+...', '..+###-..', '.+##o##-.', '..-###-..', '...-#-...', '.........'] },
    gt2: { c: { '#': PAL.c3, '+': PAL.c4, '-': PAL.c1, 'o': PAL.c2, 'W': PAL.W }, r: ['...+.+...', '...#.#...', '..+###-..', '.+#o+o#-.', '.#o+W+o#.', '.#oo+oo#.', '.-#ooo#-.', '..-###-..', '.........'] },
    mr5: { c: { '#': PAL.g3, '-': PAL.g1, '+': PAL.g4, 'W': PAL.W }, r: ['..#####..', '.#-----#.', '#---+---#', '#--+W+--#', '#-+WWW+-#', '#--+W+--#', '#---+---#', '.#-----#.', '..#####..'] },
    pnam: { c: { '#': PAL.y3, 'o': PAL.W, '-': PAL.y2 }, r: ['.##...##.', '####.####', '.###.###.', '..#.o.#..', '...ooo...', '....o....', '...###...', '..#####..', '...-#-...'] },
    sh3: { c: { '#': PAL.v3, '+': PAL.v2, 'o': PAL.v4 }, r: ['....#....', '...#.#...', '...#o#...', '..#.+.#..', '.#.+++.#.', '#.+++++.#', '#.+.+.+.#', '.#.....#.', '.........'] },
    rfa: { c: { '#': PAL.o3, '+': PAL.y4, '-': PAL.o2 }, r: ['.+..+..+.', '.#..#..#.', '.#..#..#.', '.-..-..-.', '.........', '.+..+..+.', '.#..#..#.', '.#..#..#.', '.-..-..-.'] },
    ts7: { c: { '#': PAL.c3, '+': PAL.W }, r: ['.....#+..', '....#+...', '...#+....', '..#+++++.', '.....+#..', '....+#...', '...+#....', '..+#.....', '.+.......'] },
    avenger: { c: { '#': PAL.v3, '+': PAL.v4, '-': PAL.v2, 'o': PAL.v4, 'W': PAL.W, 'r': PAL.o3 }, r: ['....+....', '...+#-...', '...#W#...', '...#o#...', '...#o#...', '..-#o#-..', '.-.#o#.-.', '....r....', '...r.r...'] },
    asr: { c: { '#': PAL.r3, '+': PAL.r4, '-': PAL.r2, 'o': PAL.o3 }, r: ['..+...+..', '.+#-.+#-.', '.##-.##-.', '.##-.##-.', '.##-.##-.', '.-o-.-o-.', '..o...o..', '.o.o.o.o.', '.........'] },
    rg2: { c: { '#': PAL.c3, '+': PAL.c4, '-': PAL.c1, 'W': PAL.W }, r: ['...+W+...', '...+W+...', '..#+W+#..', '...+W+...', '..#+W+#..', '...+W+...', '.##-#-##.', '.#######.', '..-----..'] },
    gw9: { c: { '#': PAL.v3, 'W': PAL.W, '+': PAL.v4 }, r: ['...####..', '..#....#.', '.#..++..#', '#..#..#.#', '#.#.W.#.#', '#.#..#..#', '#..++..#.', '.#....#..', '..####...'] },
    proto2: { c: { '#': PAL.o3, '+': PAL.y4, 'o': PAL.y3, 'W': PAL.W, '-': PAL.o2 }, r: ['.#..+..#.', '..#.#.#..', '#..o+o..#', '..o+W+o..', '...o+o...', '...#o#...', '...#o#...', '...###...', '...-#-...'] },
    vulcan: { c: { '#': PAL.c4, '+': PAL.W, '-': PAL.c2, 'W': PAL.W }, r: ['....+....', '...+W-...', '...#W#...', '...#W#...', '...###...', '...#-#...', '...---...', '.........', '.........'] },
    temp_armor: { c: { '#': PAL.y2, '+': PAL.y3, '-': PAL.n3, 'o': PAL.W }, r: ['.#######.', '#+++++++#', '#+-----+#', '#+-###-+#', '#+-#o#-+#', '#+-###-+#', '#+-----+#', '#+++++++#', '.#######.'] },
    arms_up: { c: { '#': PAL.o3, '+': PAL.y4, '-': PAL.o2, 'o': PAL.n4 }, r: ['....+....', '...+#-...', '..+###-..', '.+#####-.', '...###...', '...###...', '.o.###.o.', 'o..###..o', '.........'] },
    armor: { c: { '#': PAL.n5, '+': PAL.W, '-': PAL.n3 }, r: ['.#######.', '#+++++++#', '#+-----+#', '#+-----+#', '#+-----+#', '.#+---+#.', '..#+-+#..', '...#+#...', '....#....'] },
    hangar: { c: { '#': PAL.c3, '+': PAL.c4, '-': PAL.c1, 'o': PAL.y3 }, r: ['....+....', '...+#-...', '..+###-..', '.+#####-.', '#########', '#-#-o-#-#', '#########', '.-.....-.', '.........'] },
    shock_amp:      { c: { '#': PAL.v3, '+': PAL.c3, '-': PAL.v2, 'o': PAL.W }, r: ['..#####..', '.#.....#.', '#..+++..#', '#.+...+.#', '#.+.o.+.#', '#.+...+.#', '#..+++..#', '.#.....#.', '..#####..'] }
};
ICONS.default = ICONS.chip;

const sprites = {};
const _iconUrlCache = {};
function iconCanvas(id, size = 2) {
    const def = ICONS[id] || ICONS.default;
    return pxArt(def.r, def.c, size);
}
function iconURL(id, size = 2) {
    const key = id + '@' + size;
    if (!_iconUrlCache[key]) _iconUrlCache[key] = iconCanvas(id, size).toDataURL();
    return _iconUrlCache[key];
}

function initSprites() {
    if (sprites._ready) return;
    sprites.player = pxArt(ART.player, PLAYER_PAL, 2);
    sprites.player_flash = silhouette(sprites.player);
    // 机体：ship_<id> 与对应闪白、全息诱饵（紫色剪影）
    for (const id of SHIP_ORDER) {
        const s = id === 'rt1' ? sprites.player : pxArt(ART[id], SHIP_PALS[id], 2);
        sprites['ship_' + id] = s;
        sprites['ship_' + id + '_flash'] = silhouette(s);
        sprites['ship_' + id + '_holo'] = silhouette(s, '#e4c2ff');
    }
    sprites.drone_as1 = pxArt(ART.as1, { W: PAL.W, y: PAL.y2, Y: PAL.y3, k: PAL.n1 }, 2);
    sprites.drone_ds1 = pxArt(ART.ds1, { W: PAL.W, c: PAL.c2, C: PAL.c3, b: PAL.c1, k: PAL.k }, 2);
    sprites.drone_mr5 = pxArt(ART.mr5, { k: PAL.g1, g: PAL.g2, G: PAL.g3, W: PAL.W }, 2);
    sprites.drone_pnam = pxArt(ART.pnam, { r: PAL.r2, R: PAL.r3, W: PAL.W, k: PAL.n2, n: PAL.n4, N: PAL.n5 }, 2);
    sprites.drone_pnam_hot = pxArt(ART.pnam, { r: PAL.y2, R: PAL.y3, W: PAL.W, k: PAL.r1, n: PAL.r2, N: PAL.r3 }, 2);
    sprites.locator_crystal = pxArt(ART.locator, { k: '#1a0b33', a: PAL.v1, b: PAL.v2, c: PAL.v4, d: '#f3e8ff', e: PAL.W, x: PAL.c3, y: PAL.W, z: PAL.c4 }, 3);
    sprites.turret_mutant = pxArt(ART.turret, { k: PAL.k, a: PAL.o1, b: PAL.o2, c: PAL.o3, d: PAL.y3, e: PAL.y4, x: PAL.r3, y: PAL.W, z: PAL.r2 }, 3);
    sprites.turret_mutant_abyss = pxArt(ART.turret, ENEMY_PALS.swarmWarn, 3);
    sprites.pale_crystal = pxArt(ART.energy, { c: PAL.W, C: PAL.v4, b: PAL.v3, W: PAL.W }, 2);
    sprites.missile = pxArt(ART.missile, { W: PAL.W, v: PAL.v2, V: PAL.v3, o: PAL.o2, O: PAL.o3 }, 2);
    sprites.rocket = pxArt(ART.rocket, { W: PAL.W, r: PAL.r2, R: PAL.r3, o: PAL.o2, O: PAL.o3 }, 2);

    const variants = ['normal', 'swarm', 'healer', 'battery'];
    for (const name of ['locator', 'wanderer', 'turret', 'arc', 'tank']) {
        for (const v of variants) {
            const key = v === 'normal' ? name : `${name}_${v}`;
            sprites[key] = pxArt(ART[name], ENEMY_PALS[v], 2);
        }
    }
    sprites.kamikaze_idle = pxArt(ART.kamikaze, ENEMY_PALS.kamikaze, 2);
    sprites.kamikaze_warn = pxArt(ART.kamikaze, ENEMY_PALS.warn, 2);
    sprites.kamikaze_swarm_idle = pxArt(ART.kamikaze, ENEMY_PALS.swarm, 2);
    sprites.kamikaze_swarm_warn = pxArt(ART.kamikaze, ENEMY_PALS.swarmWarn, 2);
    sprites.kamikaze_special_idle = pxArt(ART.kamikaze, ENEMY_PALS.special, 3);
    sprites.kamikaze_special_warn = pxArt(ART.kamikaze, ENEMY_PALS.warn, 3);

    sprites.boss_scrap = pxArt(buildBossRows(1), BOSS_PALS[1], 2);
    sprites.boss_scrap_phase2 = pxArt(buildBossRows(2), BOSS_PALS[2], 2);
    sprites.boss_mk2 = pxArt(buildBossRows(1), BOSS_PALS.mk2, 2);
    sprites.boss_mk2_phase2 = pxArt(buildBossRows(2), BOSS_PALS.mk2b, 2);

    sprites.pt_shard = pxArt(ART.pt_shard, ITEM_PALS.pt, 2);
    sprites.pt_core = pxArt(ART.pt_core, ITEM_PALS.pt, 2);
    sprites.hp = pxArt(ART.hp, ITEM_PALS.hp, 2);
    sprites.energy_crystal = pxArt(ART.energy, ITEM_PALS.energy, 2);
    sprites.wingman = pxArt(ART.wingman, { W: PAL.W, c: PAL.y4, C: PAL.y3, y: PAL.c3, Y: PAL.c4, b: PAL.y2, k: PAL.n3 }, 2);
    sprites.drone_gt2 = pxArt(ART.wingman, { W: PAL.W, c: PAL.c4, C: PAL.c3, y: PAL.W, Y: PAL.c4, b: PAL.c2, k: PAL.n3 }, 2);
    sprites.rock1 = pxArt(ART.rock, ROCK_PAL, 2);
    sprites.rock2 = pxArt(ART.rock2, ROCK_PAL, 3);

    // 预渲染辉光与弹丸
    sprites.glowCyan = glowSprite(24, 'rgba(0,229,255,0.9)');
    sprites.glowGold = glowSprite(24, 'rgba(255,210,63,0.9)');
    sprites.glowRed = glowSprite(24, 'rgba(255,42,85,0.9)');
    sprites.glowViolet = glowSprite(24, 'rgba(180,92,255,0.9)');
    sprites.glowGreen = glowSprite(24, 'rgba(61,255,138,0.9)');
    sprites.glowWhite = glowSprite(24, 'rgba(255,255,255,0.95)');
    sprites.ebullet = pxArt(['.rRr.', 'rRyRr', 'RyWyR', 'rRyRr', '.rRr.'], { r: PAL.r2, R: PAL.r3, y: PAL.y3, W: PAL.W }, 2);
    sprites.ebullet_homing = pxArt(['.pVp.', 'pVcVp', 'VcWcV', 'pVcVp', '.pVp.'], { p: PAL.v2, V: PAL.v3, c: PAL.c3, W: PAL.W }, 2);
    sprites.ebullet_big = pxArt(['..rRRr..', '.rRRRRr.', 'rRRyyRRr', 'RRyWWyRR', 'RRyWWyRR', 'rRRyyRRr', '.rRRRRr.', '..rRRr..'], { r: PAL.r2, R: PAL.r3, y: PAL.y3, W: PAL.W }, 2);

    // 白色剪影缓存（受击闪烁）
    sprites._flash = new Map();
    sprites._ready = true;
}
function flashOf(sprite) {
    let f = sprites._flash.get(sprite);
    if (!f) { f = silhouette(sprite); sprites._flash.set(sprite, f); }
    return f;
}
