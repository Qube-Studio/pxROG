// === config.js ===
// 纯净数据库：系统级开关、难度/稀有度枚举、商品静态文本与像素贴图矩阵
// （数值与关卡逻辑由 mod_workshop.js 管理，可在「数据工坊」内热修改）

const GAME_VERSION = 'V5.0';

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

// ── 难度 ──
const DIFF_CONFIG = [
    { name: "新兵", en: "ROOKIE",    desc: "敌机更脆，算力掉落 +20%。适合熟悉操作。", hpMod: 0.8, dmgMod: 0.8, spawnMod: 0.8, ptMod: 1.2, fireMod: 1.2, bulletSpd: 0.9, p_hp: 100, p_dmg: 12, maxEnemies: 24, bossHp: 4200 },
    { name: "老手", en: "VETERAN",   desc: "标准战斗强度。通关后解锁「深渊」。",       hpMod: 1.0, dmgMod: 1.0, spawnMod: 1.0, ptMod: 1.0, fireMod: 1.0, bulletSpd: 1.0, p_hp: 100, p_dmg: 12, maxEnemies: 36, bossHp: 5600 },
    { name: "精英", en: "ELITE",     desc: "集群敌机加入，火力与血量全面提升。",       hpMod: 1.35, dmgMod: 1.15, spawnMod: 1.3, ptMod: 1.0, fireMod: 0.8, bulletSpd: 1.12, p_hp: 100, p_dmg: 12, maxEnemies: 50, bossHp: 7600 },
    { name: "深渊", en: "ABYSS",     desc: "残血开局、物价上浮 20%、承伤 +25%。",     hpMod: 1.5, dmgMod: 1.25, spawnMod: 1.5, ptMod: 0.85, fireMod: 0.66, bulletSpd: 1.22, p_hp: 80,  p_dmg: 10, maxEnemies: 70, bossHp: 9200 }
];

const RARITY = {
    C: { name: '普通', color: '#d6dcff', weight: 50 },
    R: { name: '稀有', color: '#34b8ff', weight: 30 },
    E: { name: '史诗', color: '#b45cff', weight: 15 },
    L: { name: '传说', color: '#ffd23f', weight: 5 }
};
const TYPE_TAGS = { equip: '模块', stat: '属性', utility: '辅助', upgrade: '超频' };

// ── 商品静态描述（价格/上限由工坊数据混入） ──
// lv(n) 返回第 n 级的效果摘要，用于终端里「当前 → 下一级」的对比。
const pct = v => `${Math.round(v * 100)}%`;
const baseUpgradePool = [
    // —— 装备模块（占用核心插槽） ——
    { id: 'high_explosive', type: 'equip', name: '高能弹头', rarity: 'R', slotCost: 1, unlockTime: 0,
      desc: '主炮伤害提升。', lv: n => `伤害 +${pct(0.2 + (n - 1) * 0.1)}` },
    { id: 'burst_core', type: 'equip', name: '连发核心', rarity: 'E', slotCost: 1, unlockTime: 0,
      desc: '大幅提升射速。', lv: n => `射速 +${pct([0.2, 0.6, 1.0][n - 1] || 1)}` },
    { id: 'spread', type: 'equip', name: '散弹模组', rarity: 'E', slotCost: 2, unlockTime: 0,
      desc: '扇形散射，单发伤害略降。', lv: n => `${Math.min(5, n + 1)} 发 · 单发 ${pct(-0.2 + (n - 1) * 0.05)}` },
    { id: 'hp_max', type: 'equip', name: '装甲重塑', rarity: 'E', slotCost: 1, unlockTime: 0,
      desc: '提升耐久上限，获取时补满增量。', lv: n => `耐久 +${getHpMaxBoost(n)}` },
    { id: 'pierce', type: 'equip', name: '穿透弹头', rarity: 'E', slotCost: 1, unlockTime: 45,
      desc: '子弹贯穿敌机，穿透后伤害衰减。', lv: n => `穿透 ${n >= 3 ? 2 : 1} · 保留 ${n >= 2 ? '80%' : '50%'}` },
    { id: 'homing', type: 'equip', name: '追踪模块', rarity: 'E', slotCost: 2, unlockTime: 45,
      desc: '子弹自动修正弹道，伤害降低。', lv: n => `制导 ${n} 级 · 伤害 ${pct(-0.4 + (n - 1) * 0.15)}` },
    { id: 'pulse', type: 'equip', name: '脉冲发射', rarity: 'R', slotCost: 2, unlockTime: 45,
      desc: '点射模式，每发伤害 +25%。', lv: n => `${n >= 3 ? 4 : 3} 连发 · 间隔 ×${[2.4, 2.0, 1.6][n - 1] || 1.6}` },
    { id: 'laser', type: 'equip', name: '高能激光', rarity: 'L', slotCost: 3, unlockTime: 120, unlockPT: 10,
      desc: '持续光束，贯穿整列敌机。', lv: n => `每跳 ${pct(0.25 + (n - 1) * 0.15)} · 12 跳/秒` },
    { id: 'debt_protocol', type: 'equip', name: '恶魔剥削', rarity: 'E', slotCost: 0, canUnequip: false, unlockTime: 40,
      desc: '立刻获得 3.0 PT。外置绑定，不可卸下。代价：火力永久 -20%。', lv: () => '+3.0 PT · 火力 ×0.8' },

    // —— 属性 / 辅助（即时生效，无需插槽） ——
    { id: 'crit_rate', type: 'stat', name: '精准校准', rarity: 'R', unlockTime: 0, desc: '提升暴击概率。', lv: n => `暴击率 +${n * 5}%` },
    { id: 'crit_dmg', type: 'stat', name: '弱点分析', rarity: 'E', unlockTime: 30, desc: '提升暴击伤害。', lv: n => `暴伤 +${n * 20}%` },
    { id: 'aoe', type: 'stat', name: '爆裂引信', rarity: 'L', unlockTime: 90, unlockPT: 6, desc: '命中时引发范围爆炸。3 级可抹除弹幕。', lv: n => `半径 ${40 + n * 15} · 伤害 ${n * 20}%` },
    { id: 'wingman', type: 'stat', name: '战斗僚机', rarity: 'L', unlockTime: 100, unlockPT: 8, desc: '部署环绕射击的浮游炮。', lv: n => `僚机 ×${n}` },
    { id: 'rapid_charge', type: 'stat', name: '快速充能', rarity: 'R', unlockTime: 0, desc: '击毁与能量晶体提供更多技能能量。', lv: n => `击毁 +${n + 1} · 晶体 +${n * 5}` },
    { id: 'phase_dodge', type: 'stat', name: '相位闪避', rarity: 'E', unlockTime: 60, desc: '受击时概率完全免疫伤害。', lv: n => `闪避 ${n * 15}%` },
    { id: 'afterburn', type: 'stat', name: '余烬', rarity: 'E', unlockTime: 60, desc: '命中时概率留下灼烧区域。', lv: n => `触发 ${n * 25}% · 持续灼烧` },
    { id: 'magnet', type: 'utility', name: '引力场', rarity: 'C', unlockTime: 0, desc: '扩大算力与补给的拾取范围。', lv: n => `半径 ${110 + n * 40}` },
    { id: 'heal', type: 'utility', name: '紧急修复', rarity: 'C', unlockTime: 0, desc: '立刻恢复 25% 耐久。', lv: () => '耐久 +25%' },
    { id: 'heal_up', type: 'utility', name: '修复增幅', rarity: 'R', unlockTime: 0, desc: '修复包恢复量提升。', lv: n => `修复包 ${20 + n * 5}%` },
    { id: 'healer_rate', type: 'utility', name: '补给雷达', rarity: 'E', unlockTime: 30, desc: '携带修复包的敌机更常出现。', lv: n => `补给机 +${n * 3}%` },
    { id: 'shield_gen', type: 'utility', name: '屏障再生', rarity: 'R', unlockTime: 0, desc: '每次进入休整期回复耐久。', lv: n => `休整 +${n * 8}% 耐久` },
    { id: 'slot', type: 'utility', name: '系统插槽', rarity: 'E', unlockTime: 30, desc: '核心插槽容量 +1。', lv: n => `插槽 ${3 + n}` },
    { id: 'skill_duration', type: 'upgrade', name: '超频运转', rarity: 'R', unlockTime: 0, desc: '技能「超载」持续时间延长。', lv: n => `持续 +${n} 秒` },
    { id: 'skill_cd', type: 'upgrade', name: '超频缩减', rarity: 'R', unlockTime: 0, desc: '超载充能更快，冷却更短。', lv: n => `充能 +${n * 15}% · 冷却 -${Math.min(45, n * 15)}%` },
    // —— 霓虹幻灭专属 ——
    { id: 'shock_amp', type: 'stat', name: '音波增幅', rarity: 'R', unlockTime: 0, desc: '撞击冲击波半径扩大。', lv: n => `冲击波 +${n * 25}%` }
];

function getHpMaxBoost(level) {
    if (level <= 0) return 0; if (level === 1) return 30; if (level === 2) return 60; return 100;
}

// 【动态拼装】从工坊读取数值
let ENEMY_TYPES = [];
let upgradePool = [];
function rebuildPools() {
    ENEMY_TYPES = Object.keys(WORKSHOP.data.enemies).map(key => ({ type: key, ...WORKSHOP.data.enemies[key] }));
    upgradePool = baseUpgradePool.map(item => ({ ...item, ...(WORKSHOP.data.items[item.id] || {}) }));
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
    2: { a: PAL.k, b: PAL.n2, c: PAL.n3, d: PAL.n4, e: PAL.n5, m: PAL.r1, n: PAL.r2, o: '#3a0612', s: PAL.y3, x: PAL.r3, y: PAL.y3, z: PAL.r2, w: PAL.W, k: '#000000' }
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
    debt_protocol:  { c: { '#': PAL.r3, '+': PAL.r4, '-': PAL.r2, 'o': PAL.y3 }, r: ['#.......#', '#+.....+#', '.#######.', '#+o###o+#', '#########', '#-#-#-#-#', '.#######.', '..#.#.#..', '.........'] },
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
    healer_rate:    { c: { '#': PAL.g3, '+': PAL.g4, '-': PAL.g2, 'o': PAL.W }, r: ['..#####..', '.#-----#.', '#--+----#', '#-+.+-o-#', '#-+.o.+-#', '#--+--+-#', '#-------#', '.#-----#.', '..#####..'] },
    shield_gen:     { c: { '#': PAL.c3, '+': PAL.c4, '-': PAL.c1, 'o': PAL.g3 }, r: ['#########', '#+++++++#', '#+--o--+#', '#+-ooo-+#', '#+--o--+#', '.#+---+#.', '..#+-+#..', '...#+#...', '....#....'] },
    slot:           { c: { '#': PAL.v3, '+': PAL.v4, '-': PAL.v2, '=': PAL.n4 }, r: ['.=.=.=.=.', '=#######=', '.#++-++#.', '=#+-+-+#=', '.#-+++-#.', '=#+-+-+#=', '.#++-++#.', '=#######=', '.=.=.=.=.'] },
    skill_duration: { c: { '#': PAL.c3, '+': PAL.c4, '-': PAL.c1, 'o': PAL.y3 }, r: ['.#######.', '..#+++#..', '...#o#...', '....o....', '...#.#...', '..#.o.#..', '.#.ooo.#.', '.#######.', '.........'] },
    skill_cd:       { c: { '#': PAL.y3, '+': PAL.y4, '-': PAL.y2 }, r: ['..#####..', '.#-----#.', '#---+---#', '#---+---#', '#---+++-#', '#-------#', '.#-----#.', '..#####..', '.........'] },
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

    sprites.pt_shard = pxArt(ART.pt_shard, ITEM_PALS.pt, 2);
    sprites.pt_core = pxArt(ART.pt_core, ITEM_PALS.pt, 2);
    sprites.hp = pxArt(ART.hp, ITEM_PALS.hp, 2);
    sprites.energy_crystal = pxArt(ART.energy, ITEM_PALS.energy, 2);
    sprites.wingman = pxArt(ART.wingman, { W: PAL.W, c: PAL.y4, C: PAL.y3, y: PAL.c3, Y: PAL.c4, b: PAL.y2, k: PAL.n3 }, 2);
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
