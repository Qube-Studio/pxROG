// === armory.js ===
// V7 扩充武器库：6 种主炮、6 种僚机、6 种副武器、4 架新机体。
// 规则与 arsenal.js 一致：同组挂点同型号；自动武装每帧作战，手动武装消耗 PT 发射并进入冷却。
// 数值全部在 WORKSHOP.data.arsenal（主炮在 .primary 下），可在「数据工坊」热修改。

// ═══════════════════ 类型注册 ═══════════════════
// no：与该主炮不兼容的黑市模块（不会出现在黑市里）
Object.assign(PRIMARY_TYPES, {
    scatter: { code: 'SG-3', name: '霰弹炮', color: '#ff9a3c', slots: 1, tag: 'BARRAGE', no: ['laser', 'pulse'],
               desc: '扇形霰弹，贴近敌机时几乎全数命中；弹丸飞出约 1/3 屏后伤害衰减并消散。散弹模组增加弹丸。' },
    wave:    { code: 'WV-1', name: '波动炮', color: '#b45cff', slots: 1, tag: 'BARRAGE', no: ['laser', 'pulse', 'homing'],
               desc: '左右摆动的波动弹，扫过一整片区域并穿透 1 个目标。散弹模组增加波束（双螺旋）。' },
    arc:     { code: 'AC-7', name: '电弧炮', color: '#6fb7ff', slots: 1, tag: 'SHOCK', no: ['laser', 'pulse', 'pierce', 'homing', 'spread', 'p_ricochet'],
               desc: '自动锁定前方最近的敌机放电（射程内有 Boss 时先打 Boss），必定命中并跳跃到附近敌机；射程约半屏。伤害按电弧结算。' },
    flame:   { code: 'FL-9', name: '喷火器', color: '#ff5a36', slots: 1, tag: 'BURN', no: ['laser', 'pulse', 'pierce', 'homing', 'spread', 'p_ricochet'],
               desc: '持续喷射火焰，灼烧锥形范围内的所有敌机并点燃它们，还能烧掉部分敌弹；射程很短，需要贴近。' },
    needle:  { code: 'NX-2', name: '针刺', color: '#ff6b8b', slots: 1, tag: 'CRIT', no: ['laser', 'pulse'],
               desc: '高射速穿甲针，射速约为标准炮的 1.8 倍；单发伤害低，自带暴击率 +12%、暴击伤害 +30%。' },
    charge:  { code: 'CH-1', name: '蓄能炮', color: '#00e5ff', slots: 1, tag: 'BLAST', no: ['laser', 'pulse'],
               desc: '自动蓄能约 1.2 秒后射出巨型等离子球：贯穿被它击毁的敌机，撞上打不穿的目标（或飞到尽头）时爆炸。爆发高、射速慢。' }
});
Object.assign(WINGMAN_TYPES, {
    lz4: { code: 'LZ-4', name: '光矛', mode: 'auto', color: '#a8f7ff',
           desc: '光束僚机。持续照射前方最近的敌机，照射同一目标越久伤害越高（最高 ×1.8），专克精英与 Boss。' },
    mn6: { code: 'MN-6', name: '布雷者', mode: 'auto', color: '#ff9a3c',
           desc: '布雷僚机。在机体前方布下缓慢上浮的感应雷，敌机靠近即爆炸；被敌弹击中也会引爆并清除周围敌弹。' },
    sn8: { code: 'SN-8', name: '鹰眼', mode: 'auto', color: '#3dff8a',
           desc: '狙击僚机。瞄准场上耐久最高的敌机，定时射出高速穿甲弹；暴击率为机体的两倍。' },
    ob3: { code: 'OB-3', name: '环刃', mode: 'auto', color: '#b45cff',
           desc: '近卫僚机。环刃绕机体高速旋转，切割贴近的敌机并挡下敌弹。' },
    fl2: { code: 'FL-2', name: '炎蝶', mode: 'auto', color: '#ff5a36',
           desc: '喷火僚机。在机体前方伴飞，向上喷出短程火焰并点燃敌机。' },
    em5: { code: 'EM-5', name: '静默', mode: 'manual', color: '#6fb7ff',
           desc: '电磁脉冲无人机。前冲后释放 EMP：瘫痪范围内敌机 2.5 秒（Boss 0.4 秒）、清除敌弹，并使它们易伤 20%。' }
});
Object.assign(SUBWEAPON_TYPES, {
    flk: { code: 'FK-88', name: '高射炮', mode: 'auto', color: '#ffc58a',
           desc: '近炸高射炮。向威胁最大的敌机射出炮弹，到达预判点或擦过敌机时空爆，伤害范围内敌机并击落敌弹。' },
    htr: { code: 'HT-3', name: '猎手', mode: 'auto', color: '#ffe08a',
           desc: '微型导弹巢。每轮发射 2 枚追踪导弹，分别锁定不同的敌机。' },
    cb5: { code: 'CB-5', name: '冰雹', mode: 'manual', color: '#ff9a3c',
           desc: '集束炸弹。抛射后在高处分裂成 8 枚子弹头，覆盖一大片区域。' },
    tm1: { code: 'TM-1', name: '时滞', mode: 'manual', color: '#e4c2ff',
           desc: '时滞力场。在当前位置展开 4.5 秒：场内敌弹减速到 1/3、敌机减速一半，并受到额外 15% 伤害。' },
    orb: { code: 'OS-9', name: '天罚', mode: 'manual', color: '#ffffff',
           desc: '天基打击。锁定场上最强的敌机约 1 秒后从天而降一道光柱，贯穿整列并抹除敌弹。' },
    bmr: { code: 'BM-2', name: '回旋刃', mode: 'manual', color: '#ffd23f',
           desc: '回旋飞刃。同组飞刃向两侧画弧飞出再飞回机体，沿途反复切割敌机并挡下敌弹。' }
});

Object.assign(WORKSHOP.data.arsenal, {
    lz4: { range: 620, tick: 5, dmgMul: 0.075, ramp: 0.8, rampT: 120 },
    mn6: { interval: 150, dmg: 44, r: 46, arm: 24, life: 480, max: 5, seek: 230, speed: 3.2 },
    sn8: { interval: 126, dmgMul: 2.4, critMul: 2, speed: 30, aim: 24 },
    ob3: { r: 46, spin: 0.085, dmg: 7, hitCd: 10, blockCd: 30 },
    fl2: { tick: 6, dmg: 1.8, burn: 3, range: 130, cone: 0.5 },
    em5: { cost: 2, cd: 720, stagger: 30, r: 130, stun: 150, bossStun: 24, dmg: 16, vuln: 0.2, vulnT: 180 },
    flk: { interval: 72, dmg: 12, r: 38, speed: 11 },
    htr: { interval: 96, dmg: 9, speed: 8, turn: 0.18 },
    cb5: { cost: 1, cd: 420, stagger: 20, n: 8, dmg: 20, r: 30 },
    tm1: { cost: 2, cd: 900, stagger: 0, r: 115, life: 270, vuln: 0.15 },
    orb: { cost: 3, cd: 1200, stagger: 0, lock: 54, dmg: 240, halfW: 18 },
    bmr: { cost: 1, cd: 300, stagger: 10, dmg: 16, hitCd: 12, life: 84, reach: 460, side: 60, block: 6 },
    primary: {
        scatter: { rateMul: 1.5, pellets: 5, perSpread: 2, dmgMul: 0.42, cone: 0.32, coneStep: 0.06, life: 24, fall: 14, fallMul: 0.6 },
        wave:    { rateMul: 1.15, dmgMul: 1.0, amp: 18, ampStep: 6, period: 30, pierce: 1 },
        arc:     { rateMul: 1.3, dmgMul: 1.22, range: 255, jumps: 1, jumpMul: 0.7 },
        flame:   { tick: 4, dmgMul: 0.3, burn: 0.35, range: 220, near: 120, farMul: 0.55, cone: 0.42, melt: 0.3 },
        needle:  { rateMul: 0.55, dmgMul: 0.52, crit: 0.12, critDmg: 0.3, speed: 22, step: 2.2 },
        charge:  { rateMul: 3.6, dmgMul: 3.4, retain: 0.85, maxHits: 4, boomMul: 1.0, boomR: 40, speed: 9 }
    }
});

// —— 新机体 ——
SHIP_ORDER.push('sp5', 'es6', 'cv7', 'ms9');
Object.assign(SHIPS_TEXT, {
    sp5: { name: '火蜥', en: 'SP-5 SALAMANDER', role: '近战', color: '#ff5a36', tag: 'BURN',
           desc: '默认搭载喷火器与炎蝶，贴脸把一切点燃。外壳耐热，敢于近身缠斗。',
           passive: '耐热外壳', passiveDesc: '撞击伤害 -40%' },
    es6: { name: '风暴', en: 'ES-6 TEMPEST', role: '游击', color: '#6fb7ff', tag: 'SHOCK',
           desc: '电弧炮必中，配合光矛与 EMP 控场。机动好但耐久偏低，需要压近到半屏射程内。',
           passive: '过载线圈', passiveDesc: '所有电弧多跳 1 次' },
    cv7: { name: '方舟', en: 'CV-7 CARRIER', role: '母舰', color: '#2de0c8', tag: 'SWARM',
           desc: '四组挂点共 6 架僚机，主炮偏弱、没有副武器。体型大、移动慢，靠舰载机群推进。',
           passive: '舰载甲板', passiveDesc: '僚机冷却 -15%' },
    ms9: { name: '军火库', en: 'MS-9 ARSENAL', role: '炮艇', color: '#e05cff', tag: 'ORDN',
           desc: '三个独立的手动挂点，导弹、炸弹、磁轨轮番上阵。弹药库定时免费装填，算力充足时可以连续齐射。',
           passive: '弹药库', passiveDesc: '每 3.5 秒装填 1 发弹药（最多 5 发），1 发抵 1 PT；开局「军械强化」Lv.1' }
});
Object.assign(WORKSHOP.data.ships, {
    sp5: { hp: 125, speed: 1.0, hitW: 10, hitH: 12, fireRate: 20, shootSlots: 1, wingmanGroups: [1, 1], subweaponGroups: [1], initSlots: 4, collideMul: 0.6,
           defaults: { wingman: ['fl2', 'mr5'], subweapon: ['cb5'], primary: 'flame' } },
    es6: { hp: 90, speed: 1.12, hitW: 9, hitH: 11, fireRate: 21, shootSlots: 1, wingmanGroups: [1, 1], subweaponGroups: [2], initSlots: 4, arcJumps: 1,
           defaults: { wingman: ['lz4', 'em5'], subweapon: ['ts7'], primary: 'arc' } },
    cv7: { hp: 130, speed: 0.9, hitW: 13, hitH: 14, fireRate: 24, dmgMul: 0.8, shootSlots: 1, wingmanGroups: [1, 1, 2, 2], subweaponGroups: [], initSlots: 3, wingCdMul: 0.85,
           defaults: { wingman: ['gt2', 'as1', 'as1', 'ds1'], subweapon: [], primary: 'none' } },
    ms9: { hp: 115, speed: 0.95, hitW: 11, hitH: 13, fireRate: 20, dmgMul: 1.2, shootSlots: 1, wingmanGroups: [1], subweaponGroups: [1, 1, 1], initSlots: 3, startUps: { arms_up: 1 }, ammo: { every: 210, cap: 5, start: 3 },
           defaults: { wingman: ['ds1'], subweapon: ['avenger', 'cb5', 'rg2'], primary: 'none' } }
});
Object.assign(ART, {
    sp5: mirror(['........W', '.......kc', '.......cC', '......kcC', '......kcg', '.....kccG', '..kk.kcCC', '.kcCkkcCb', 'kcCbbbbCb', 'kCbbdbbbb', 'kWbd.kbdb', '.kk...kdd', '.......kW']),
    es6: mirror(['..W.....W', '..c.....c', '..C....kC', '..C...kcC', '.kC..kccg', '.kCk.kcCG', '..kCkcCCb', '...kcbbCb', '..kcbbdCb', '.kcbd.kbd', '.kbd...kW', '.kk.....k']),
    cv7: mirror(['......kkW', '.....kccC', '.....kcCC', '.kkkkkcCg', 'kccccccCG', 'kCbbbbbCC', 'kCbWbWbCb', 'kCbbbbbCb', 'kCbdbdbbb', 'kbbbbbbdb', '.kddddddd', '..kk..kkW', '......kkk']),
    ms9: mirror(['.......kW', '.......cC', '.W....kcC', '.c....kcg', 'kCk..kcCG', 'kCk..kcCC', 'kCk.kccCb', 'kbkkcbbCb', 'kbbbbbdCb', 'kddbdd.bb', '.k.kd..kd', '....k..kW', '.......kk']),
    lz4: mirror(['...W', '..cC', '.cCW', 'kCbC', '.kbk', '..k.']),
    mn6: mirror(['.kkk', 'kooO', 'koRW', 'kooO', '.kkk']),
    sn8: mirror(['...W', '...c', '...C', '..kC', '.kbC', 'kbbC', '.kkb']),
    fl2: mirror(['.o..', 'oOkW', 'OOkC', '.okc', '..k.']),
    em5: mirror(['.kkk', 'kcCW', 'kC.C', 'kcCW', '.kkk']),
    ob3: ['...W...', '...c...', '..cCc..', 'WcCkCcW', '..cCc..', '...c...', '...W...'],
    bmr: ['##.....', '#+#....', '.#+#...', '..#W#..', '.#+#...', '#+#....', '##.....']
});
Object.assign(SHIP_PALS, {
    sp5: { W: PAL.W, c: '#ffb19c', C: '#ff5a36', b: '#b02a10', d: '#5a1206', g: PAL.y4, G: PAL.y3, k: PAL.n2 },
    es6: { W: PAL.W, c: '#d2e8ff', C: '#6fb7ff', b: '#2f6fd0', d: '#1d3f80', g: PAL.c4, G: PAL.c3, k: PAL.n2 },
    cv7: { W: PAL.W, c: '#b8fff2', C: '#2de0c8', b: '#13998a', d: '#0a4d46', g: PAL.y4, G: PAL.y3, k: PAL.n2 },
    ms9: { W: PAL.W, c: '#f3c2ff', C: '#e05cff', b: '#9a2bc0', d: '#4f1466', g: PAL.r4, G: PAL.r3, k: PAL.n2 }
});
// 商店 / 机库图标（9×9）
Object.assign(ICONS, {
    scatter: { c: { '#': PAL.o3, '+': PAL.y4, '-': PAL.o2, 'o': PAL.W }, r: ['.+..+..+.', '..#.#.#..', '...###...', '..+###+..', '...###...', '...#o#...', '...#o#...', '..-###-..', '...-.-...'] },
    wave:    { c: { '#': PAL.v3, '+': PAL.v4 }, r: ['..+......', '.#.#.....', '#...#...#', '.....#.#.', '......+..', '..+......', '.#.#.....', '#...#...#', '.....#.#.'] },
    arc:     { c: { '#': '#6fb7ff', '+': PAL.W, 'o': PAL.n4 }, r: ['....#+...', '...#+....', '..#++#...', '.....#+..', '....#+...', '...#+....', '...+.....', '..ooo....', '.ooooo...'] },
    flame:   { c: { '#': PAL.o3, '+': PAL.r3, 'o': PAL.y4 }, r: ['....+....', '...+#....', '...##+...', '..+###...', '..#o##+..', '.+#oo##..', '.##ooo#+.', '..#ooo#..', '...###...'] },
    needle:  { c: { '#': '#ff6b8b', '+': PAL.W, '-': PAL.r2 }, r: ['....+....', '....#....', '....#....', '..+.#.+..', '..#.#.#..', '..#.-.#..', '..#...#..', '..-...-..', '.........'] },
    charge:  { c: { '-': PAL.c1, '+': PAL.c2, 'o': PAL.c3, 'W': PAL.W }, r: ['...---...', '..-+++-..', '.-+ooo+-.', '.+ooWoo+.', '.+oWWWo+.', '.+ooWoo+.', '.-+ooo+-.', '..-+++-..', '...---...'] },
    lz4:     { c: { '#': PAL.c3, '+': PAL.W, '-': PAL.c2 }, r: ['....W....', '....+....', '....+....', '...#+#...', '..##+##..', '.#-###-#.', '#-.###.-#', '....#....', '...-.-...'] },
    mn6:     { c: { '#': PAL.n4, 'o': PAL.o2, '+': PAL.r3, 'W': PAL.W }, r: ['....#....', '..#####..', '.##ooo##.', '.#oo+oo#.', '##o+W+o##', '.#oo+oo#.', '.##ooo##.', '..#####..', '....#....'] },
    sn8:     { c: { '#': PAL.g3, '+': PAL.W, 'o': PAL.g4, '-': PAL.g2 }, r: ['....+....', '....#....', '....#....', '..o.#.o..', '...o#o...', '..o#+#o..', '...o#o...', '..o.#.o..', '...-#-...'] },
    ob3:     { c: { '#': PAL.v3, '+': PAL.v4, 'W': PAL.W }, r: ['...#.....', '..##.....', '.#+#..##.', '#..+.#+.#', '...+W+...', '#.+#.+..#', '.##..#+#.', '.....##..', '.....#...'] },
    fl2:     { c: { '#': PAL.o3, 'o': PAL.y3, '+': PAL.W, '-': PAL.r3 }, r: ['#.......#', '##.....##', '#o#.+.#o#', '#oo#+#oo#', '.#oo+oo#.', '..#o+o#..', '.#o#+#o#.', '.##.-.##.', '.........'] },
    em5:     { c: { '#': '#6fb7ff', '+': PAL.c4, 'W': PAL.W }, r: ['..#####..', '.#.....#.', '#..+++..#', '#.+...+.#', '#.+.W.+.#', '#.+...+.#', '#..+++..#', '.#.....#.', '..#####..'] },
    flk:     { c: { '#': PAL.n4, 'o': PAL.o3, '+': PAL.y3, 'W': PAL.W, '-': PAL.n3 }, r: ['#..+.+..#', '.#..o..#.', '..+ooo+..', '.+ooWoo+.', '..+ooo+..', '.#..o..#.', '#...#...#', '....#....', '...-#-...'] },
    htr:     { c: { '#': PAL.y3, 'W': PAL.W, '+': PAL.y4, 'o': PAL.o3 }, r: ['..+...+..', '..#...#..', '.#W#.#W#.', '.###.###.', '.###.###.', '.###.###.', '..o...o..', '.o.o.o.o.', '.........'] },
    cb5:     { c: { '#': PAL.o2, '+': PAL.o3, 'W': PAL.y4, 'o': PAL.y3 }, r: ['...###...', '..#+++#..', '.#+WW++#.', '.#+W+++#.', '.#+++++#.', '..#+++#..', '.o.###.o.', 'o.o...o.o', '.o.o.o.o.'] },
    tm1:     { c: { '#': PAL.v3, '+': PAL.v4, 'W': PAL.W }, r: ['..#####..', '.#.....#.', '#...+...#', '#...+...#', '#...W++.#', '#.......#', '#.......#', '.#.....#.', '..#####..'] },
    orb:     { c: { '#': PAL.c4, 'W': PAL.W, '+': PAL.c3, 'o': PAL.y3 }, r: ['.+..W..+.', '...###...', '....#....', '....#....', '....#....', '....#....', '..#.#.#..', '.#..o..#.', '#..ooo..#'] },
    bmr:     { c: { '#': PAL.o3, '+': PAL.y4, 'W': PAL.W }, r: ['##.......', '#+#......', '.#+#.....', '..#+#....', '...#W#...', '..#+#....', '.#+#.....', '#+#......', '##.......'] }
});
rebuildPools();

// 新增贴图（挂在 initSprites 之后，切换关卡重建贴图时一并生成）
const _armoryBaseSprites = initSprites;
initSprites = function () {
    const ready = sprites._ready;
    _armoryBaseSprites();
    if (ready && sprites.drone_lz4) return;
    sprites.drone_lz4 = pxArt(ART.lz4, { W: PAL.W, c: PAL.c4, C: PAL.c3, b: PAL.c2, k: PAL.n2 }, 2);
    sprites.drone_mn6 = pxArt(ART.mn6, { k: PAL.n2, o: PAL.o2, O: PAL.o3, R: PAL.r3, W: PAL.W }, 2);
    sprites.drone_sn8 = pxArt(ART.sn8, { W: PAL.W, c: PAL.g4, C: PAL.g3, b: PAL.g2, k: PAL.n2 }, 2);
    sprites.drone_fl2 = pxArt(ART.fl2, { o: PAL.r3, O: PAL.o3, k: PAL.r1, W: PAL.W, C: PAL.y3, c: PAL.y4 }, 2);
    sprites.drone_em5 = pxArt(ART.em5, { k: '#1d3f80', c: '#d2e8ff', C: '#6fb7ff', W: PAL.W }, 2);
    sprites.drone_ob3 = pxArt(ART.ob3, { W: PAL.W, c: PAL.v4, C: PAL.v3, k: PAL.v2 }, 2);
    sprites.blade_bmr = pxArt(ART.bmr, { '#': PAL.o3, '+': PAL.y4, 'W': PAL.W }, 2);
    sprites.glowOrange = glowSprite(24, 'rgba(255,122,40,0.9)');
    sprites.glowBlue = glowSprite(24, 'rgba(111,183,255,0.9)');
};

// ═══════════════════ 弹体 ═══════════════════
// SG-3 霰弹：飞出一段距离后衰减并消散
class Pellet extends Bullet {
    constructor(x, y, vx, vy, w, h, dmg, pc, pr, cr, cd, color, life, fall, fallMul) {
        super(x, y, vx, vy, w, h, dmg, pc, pr, cr, cd, color);
        this.age = 0; this.life = life; this.fall = fall; this.fallMul = fallMul;
    }
    update() {
        super.update();
        this.vx *= 0.985; this.vy *= 0.985;
        if (++this.age === this.fall) this.damage *= this.fallMul;
        if (this.age >= this.life) this.active = false;
    }
    drawGlow(ctx) { const s = this.w * 3.4 * (1 - this.age / this.life * 0.5); ctx.drawImage(sprites.glowGold, this.x - s / 2, this.y - s / 2, s, s); }
    draw(ctx) {
        const k = this.age < this.fall ? 1 : 0.55;
        ctx.globalAlpha = k;
        ctx.fillStyle = '#ff9a3c'; ctx.fillRect(this.x - this.w / 2 - 1, this.y - this.h / 2 - 1, this.w + 2, this.h + 2);
        ctx.fillStyle = '#fff3b0'; ctx.fillRect(this.x - this.w / 2, this.y - this.h / 2, this.w, this.h);
        ctx.globalAlpha = 1;
    }
}
// WV-1 波动弹：沿直线推进并左右摆动
class WaveShot extends Bullet {
    constructor(x, y, vy, w, h, dmg, pc, pr, cr, cd, amp, period, phase) {
        super(x, y, 0, vy, w, h, dmg, pc, pr, cr, cd, 'cyan');
        this.x0 = x; this.t = 0; this.amp = amp; this.period = period; this.phase = phase;
    }
    update() {
        this.t++;
        this.y += this.vy;
        const nx = this.x0 + Math.sin(this.t / this.period * TAU + this.phase) * this.amp * Math.min(1, this.t / 10);
        this.vx = nx - this.x; this.x = nx;
        if (this.y < -20 || this.y > height + 20) this.active = false;
    }
    drawGlow(ctx) { const s = this.w * 4.5; ctx.drawImage(sprites.glowViolet, this.x - s / 2, this.y - s / 2, s, s); }
    draw(ctx) {
        const w = this.w, h = this.h;
        ctx.fillStyle = '#b45cff'; ctx.fillRect(this.x - w / 2 - 1, this.y - h / 2, w + 2, h);
        ctx.fillStyle = '#e4c2ff'; ctx.fillRect(this.x - w / 2, this.y - h / 2 + 1, w, h - 2);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(this.x - 1, this.y - h / 2 + 1, 2, h - 3);
        ctx.globalAlpha = 0.4; ctx.fillStyle = '#b45cff'; ctx.fillRect(this.x - this.vx * 2 - w / 2, this.y + h / 2, w, 6); ctx.globalAlpha = 1;
    }
}
// NX-2 穿甲针：细长、高速
class Needle extends Bullet {
    drawGlow(ctx) { ctx.drawImage(sprites.glowRed, this.x - 5, this.y - this.h * 0.8, 10, this.h * 1.6); }
    draw(ctx) {
        const ang = Math.atan2(this.vx, -this.vy);
        ctx.save(); ctx.translate(this.x, this.y); if (Math.abs(ang) > 0.02) ctx.rotate(ang);
        ctx.fillStyle = '#ff6b8b'; ctx.fillRect(-this.w / 2 - 0.5, -this.h / 2, this.w + 1, this.h);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(-this.w / 2 + 0.5, -this.h / 2, Math.max(1, this.w - 1), this.h * 0.6);
        ctx.restore();
    }
}
// CH-1 等离子球：贯穿，命中 maxHits 次或飞到顶端后爆炸
class PlasmaOrb extends Bullet {
    constructor(x, y, vx, vy, r, dmg, cr, cd, maxHits, retain, boom, boomR) {
        super(x, y, vx, vy, r * 2, r * 2, dmg, 999, retain, cr, cd, 'cyan');
        this.r = r; this.hits = 0; this.maxHits = maxHits; this.boom = boom; this.boomR = boomR; this.t = 0; this.dmgType = 'charge';
    }
    update() {
        this.t++;
        super.update();
        // 贯穿被击毁的目标；撞上没打死的目标（Boss、重甲）或贯穿次数用尽时就地引爆
        if (this.hitEnemies.size > this.hits) {
            this.hits = this.hitEnemies.size;
            let tough = false; for (const e of this.hitEnemies) if (e.active && e.hp > 0) { tough = true; break; }
            if (tough || this.hits >= this.maxHits) { this.explode(); return; }
        }
        if (this.active && this.y < 30) this.explode();
        if (particles.length < 320 && this.t % 2 === 0) particles.push(new Particle(this.x + rnd(-this.r, this.r), this.y + this.r, Math.random() < 0.5 ? '#00e5ff' : '#a8f7ff', rnd(-0.6, 0.6), 1.5, 12, 'spark'));
    }
    explode() {
        if (!this.done) {
            this.done = true;
            const r = this.boomR * Mods.blastR(), d = this.boom;
            for (const e of enemies) if (e.active && e.hp > 0 && (e.x - this.x) ** 2 + (e.y - this.y) ** 2 < (r + e.w * e.scale / 2) ** 2) e.takeDamage(d, true, false, 'blast');
            for (const b of enemyBullets) if (b.active && (b.x - this.x) ** 2 + (b.y - this.y) ** 2 < r * r) b.hurt(99);
            effects.push(new RingFX(this.x, this.y, r, '#a8f7ff', 16, 3));
            effects.push(new FlashFX(this.x, this.y, r * 0.9, sprites.glowCyan, 12));
            createExplosion(this.x, this.y, '#00e5ff', 12, 'mid');
            sfx('explodeS', { x: this.x }); triggerShake(3, 4);
        }
        this.active = false;
    }
    drawGlow(ctx) { const s = this.r * 5; ctx.drawImage(sprites.glowCyan, this.x - s / 2, this.y - s / 2, s, s); }
    draw(ctx) {
        const r = this.r, p = 1 + Math.sin(this.t * 0.5) * 0.12;
        ctx.fillStyle = '#0091c7'; ctx.beginPath(); ctx.arc(this.x, this.y, r * p, 0, TAU); ctx.fill();
        ctx.fillStyle = '#00e5ff'; ctx.beginPath(); ctx.arc(this.x, this.y, r * 0.75 * p, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(this.x - r * 0.2, this.y - r * 0.2, r * 0.38, 0, TAU); ctx.fill();
    }
}

// MN-6 磁吸雷：布下后缓慢上浮，武装后被附近的敌机吸引并贴近引爆
class Mine {
    constructor(x, y, eff) {
        this.x = x; this.y = y; this.vx = rnd(-0.6, 0.6); this.vy = -2.4; this.t = 0; this.eff = eff; this.active = true; this.under = true; this.lock = null;
    }
    update() {
        const A = WORKSHOP.data.arsenal.mn6;
        this.t++;
        if (this.t >= A.arm) {
            if (!this.lock || !onField(this.lock) || this.t % 20 === 0) {
                let best = null, bd = A.seek * A.seek;
                for (const e of enemies) { if (!onField(e)) continue; const q = (e.x - this.x) ** 2 + (e.y - this.y) ** 2; if (q < bd) { bd = q; best = e; } }
                this.lock = best;
            }
        }
        if (this.lock) {
            const dx = this.lock.x - this.x, dy = this.lock.y - this.y, d = Math.hypot(dx, dy) || 1;
            this.vx += dx / d * 0.16; this.vy += dy / d * 0.16;
            const sp = Math.hypot(this.vx, this.vy); if (sp > A.speed) { this.vx *= A.speed / sp; this.vy *= A.speed / sp; }
        } else { this.vy += (-0.6 - this.vy) * 0.05; this.vx *= 0.97; }
        this.x += this.vx; this.y += this.vy;
        if (this.t >= A.life || this.y < -20) { this.boom(); return; }
        if (this.t < A.arm) return;
        for (const e of enemies) if (e.active && e.hp > 0 && !e.intangible && (e.x - this.x) ** 2 + (e.y - this.y) ** 2 < (14 + e.w * e.scale / 2) ** 2) { this.boom(); return; }
        for (const b of enemyBullets) if (b.active && (b.x - this.x) ** 2 + (b.y - this.y) ** 2 < 64) { this.boom(); return; }
    }
    boom() {
        if (!this.active) return;
        this.active = false;
        const A = WORKSHOP.data.arsenal.mn6, r = A.r * Mods.blastR(), d = A.dmg * this.eff * Arsenal.wingShare();
        for (const e of enemies) if (e.active && e.hp > 0 && (e.x - this.x) ** 2 + (e.y - this.y) ** 2 < (r + e.w * e.scale / 2) ** 2) e.takeDamage(d, true, false, 'mine');
        for (const b of enemyBullets) if (b.active && (b.x - this.x) ** 2 + (b.y - this.y) ** 2 < r * r) b.hurt(99);
        effects.push(new RingFX(this.x, this.y, r, '#ff9a3c', 14, 2));
        createExplosion(this.x, this.y, '#ff9a3c', 10, 'mid');
        if (!player.demo) sfx('explodeS', { x: this.x });
    }
    draw(ctx) {
        const A = WORKSHOP.data.arsenal.mn6, armed = this.t >= A.arm, blink = armed && (this.t % 24 < 6 || this.t > A.life - 60 && this.t % 8 < 4);
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = blink ? 0.9 : 0.35;
        ctx.drawImage(sprites.glowOrange, this.x - 9, this.y - 9, 18, 18);
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = '#2c3157'; ctx.fillRect(this.x - 4, this.y - 4, 8, 8);
        ctx.fillStyle = '#7d86b8'; ctx.fillRect(this.x - 5, this.y - 1, 10, 2); ctx.fillRect(this.x - 1, this.y - 5, 2, 10);
        ctx.fillStyle = blink ? '#ffffff' : '#ff2a55'; ctx.fillRect(this.x - 2, this.y - 2, 4, 4);
    }
}
// SN-8 穿甲弹
class SniperRound extends Bullet {
    drawGlow(ctx) { ctx.drawImage(sprites.glowGreen, this.x - 6, this.y - 6, 12, 12); }
    draw(ctx) {
        const L = 3;
        ctx.strokeStyle = '#3dff8a'; ctx.lineWidth = 3; ctx.globalAlpha = 0.45;
        ctx.beginPath(); ctx.moveTo(this.x - this.vx * L, this.y - this.vy * L); ctx.lineTo(this.x, this.y); ctx.stroke();
        ctx.globalAlpha = 1; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(this.x - this.vx * 0.8, this.y - this.vy * 0.8); ctx.lineTo(this.x, this.y); ctx.stroke();
    }
}
// FK-88 高射炮弹：飞向预判点，到点或擦过敌机时空爆
class FlakShell {
    constructor(x, y, tx, ty) {
        const A = WORKSHOP.data.arsenal.flk, dx = tx - x, dy = ty - y, d = Math.hypot(dx, dy) || 1;
        this.x = x; this.y = y; this.vx = dx / d * A.speed; this.vy = dy / d * A.speed; this.left = d / A.speed; this.active = true; this.t = 0;
    }
    update() {
        this.t++; this.x += this.vx; this.y += this.vy;
        if (--this.left <= 0) { this.burst(); return; }
        for (const e of enemies) if (e.active && e.hp > 0 && !e.intangible && (e.x - this.x) ** 2 + (e.y - this.y) ** 2 < (14 + e.w * e.scale / 2) ** 2) { this.burst(); return; }
        if (this.y < -30 || this.x < -30 || this.x > width + 30) this.active = false;
    }
    burst() {
        this.active = false;
        const A = WORKSHOP.data.arsenal.flk, r = A.r * Mods.blastR(), d = A.dmg * Arsenal.subMul();
        for (const e of enemies) if (e.active && e.hp > 0 && (e.x - this.x) ** 2 + (e.y - this.y) ** 2 < (r + e.w * e.scale / 2) ** 2) e.takeDamage(d, Math.random() < 0.5, false, 'flak');
        for (const b of enemyBullets) if (b.active && (b.x - this.x) ** 2 + (b.y - this.y) ** 2 < r * r * 0.36) b.hurt(99);
        effects.push(new RingFX(this.x, this.y, r, '#ffc58a', 10, 2));
        for (let i = 0; i < 6 && particles.length < 330; i++) particles.push(new Particle(this.x, this.y, i % 2 ? '#4a5180' : '#ffc58a', rnd(-2.5, 2.5), rnd(-2.5, 2.5), 16, 'debris'));
        if (!player.demo && frameCount % 2 === 0) sfx('flak', { x: this.x });
    }
    draw(ctx) {
        ctx.fillStyle = '#ffc58a'; ctx.fillRect(this.x - 1.5, this.y - 3, 3, 6);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(this.x - 0.5, this.y - 3, 1, 2);
    }
}
// HT-3 微型追踪导弹
class Seeker {
    constructor(x, y, side, target) { this.x = x; this.y = y; this.vx = side * 2.6; this.vy = 0.6; this.t = 0; this.target = target; this.active = true; this.ang = Math.atan2(this.vy, this.vx); }
    update() {
        const A = WORKSHOP.data.arsenal.htr;
        this.t++;
        if (!this.target || !onField(this.target)) this.target = Arsenal.pickTarget('threat');
        const sp = Math.min(A.speed + 3, 2 + this.t * 0.25);
        if (this.target && this.t > 6) {
            const want = Math.atan2(this.target.y - this.y, this.target.x - this.x);
            let da = want - this.ang; while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
            this.ang += clamp(da, -A.turn, A.turn);
        } else if (this.t > 6) this.ang += clamp(-Math.PI / 2 - this.ang, -0.1, 0.1);
        this.vx = Math.cos(this.ang) * sp; this.vy = Math.sin(this.ang) * sp;
        this.x += this.vx; this.y += this.vy;
        if (frameCount % 2 === 0 && particles.length < 330) particles.push(new Particle(this.x - this.vx, this.y - this.vy, '#ffe08a', -this.vx * 0.1, -this.vy * 0.1, 9, 'spark'));
        for (const e of enemies) if (e.active && e.hp > 0 && !e.intangible && Math.abs(e.x - this.x) < e.w * e.scale / 2 + 3 && Math.abs(e.y - this.y) < e.h * e.scale / 2 + 3) {
            this.active = false;
            e.takeDamage(A.dmg * Arsenal.subMul(), true, false, 'seeker');
            createExplosion(this.x, this.y, '#ffe08a', 4, 'small');
            return;
        }
        if (this.t > 200 || this.y < -30 || this.y > height + 30 || this.x < -30 || this.x > width + 30) this.active = false;
    }
    draw(ctx) {
        ctx.save(); ctx.translate(this.x, this.y); ctx.rotate(this.ang + Math.PI / 2);
        ctx.fillStyle = '#ffe08a'; ctx.fillRect(-1, -3, 2, 6); ctx.fillStyle = '#ffffff'; ctx.fillRect(-1, -3, 2, 2);
        ctx.restore();
    }
}
// CB-5 集束炸弹：抛向目标上空，到点分裂成子弹头
class ClusterBomb {
    constructor(x, y, tx, ty) {
        const T = 36, g = 0.26;
        this.x = x; this.y = y; this.t = 0; this.T = T; this.active = true;
        this.vy = clamp((ty - y - 0.5 * g * T * T) / T, -17, -6);
        this.vx = clamp((tx - x) / T, -5, 5);
    }
    update() {
        this.t++; this.x += this.vx; this.y += this.vy; this.vy += 0.26;
        if (this.t >= this.T || this.y < 40) this.split();
    }
    split() {
        this.active = false;
        const A = WORKSHOP.data.arsenal.cb5;
        const cl = Math.floor(Math.random() * A.n);   // 集束弹头芯片：每次分裂只有一枚子炸弹会再抛出子弹头
        for (let i = 0; i < A.n; i++) {
            const a = -Math.PI / 2 + (i - (A.n - 1) / 2) * 0.42, sp = 3 + Math.random() * 1.6;
            const bl = new Bomblet(this.x, this.y, Math.cos(a) * sp, Math.sin(a) * sp * 0.6 + 0.4, 16 + Math.floor(Math.random() * 14));
            bl.cluster = i === cl; Arsenal.shots.push(bl);
        }
        effects.push(new RingFX(this.x, this.y, 18, '#ffd23f', 8, 2));
        if (!player.demo) sfx('launch', { x: this.x });
    }
    draw(ctx) {
        ctx.fillStyle = '#e0560b'; ctx.fillRect(this.x - 4, this.y - 4, 8, 8);
        ctx.fillStyle = '#ff9a3c'; ctx.fillRect(this.x - 3, this.y - 3, 6, 6);
        ctx.fillStyle = '#fff3b0'; ctx.fillRect(this.x - 2, this.y - 3, 2, 2);
    }
}
class Bomblet {
    constructor(x, y, vx, vy, fuse) { this.x = x; this.y = y; this.vx = vx; this.vy = vy; this.fuse = fuse; this.active = true; }
    update() {
        this.x += this.vx; this.y += this.vy; this.vx *= 0.94; this.vy = this.vy * 0.94 + 0.05;
        for (const e of enemies) if (e.active && e.hp > 0 && !e.intangible && Math.abs(e.x - this.x) < e.w * e.scale / 2 + 3 && Math.abs(e.y - this.y) < e.h * e.scale / 2 + 3) { this.boom(); return; }
        if (--this.fuse <= 0) this.boom();
    }
    boom() {
        this.active = false;
        const A = WORKSHOP.data.arsenal.cb5, r = A.r * Mods.blastR(), d = A.dmg * Arsenal.subMul();
        for (const e of enemies) if (e.active && e.hp > 0 && (e.x - this.x) ** 2 + (e.y - this.y) ** 2 < (r + e.w * e.scale / 2) ** 2) e.takeDamage(d, Math.random() < 0.4, false, 'cluster');
        if (this.cluster && !player.demo) Mods.cluster(this.x, this.y, A.dmg * 2.5 * Arsenal.subMul());
        for (const b of enemyBullets) if (b.active && (b.x - this.x) ** 2 + (b.y - this.y) ** 2 < r * r * 0.5) b.hurt(99);
        effects.push(new RingFX(this.x, this.y, r, '#ff9a3c', 10, 2));
        createExplosion(this.x, this.y, '#ff9a3c', 5, 'small');
        if (!player.demo && frameCount % 2 === 0) sfx('explodeS', { x: this.x });
    }
    draw(ctx) { ctx.fillStyle = this.fuse % 6 < 3 ? '#ffd23f' : '#ff9a3c'; ctx.fillRect(this.x - 1.5, this.y - 1.5, 3, 3); }
}
// TM-1 时滞力场
class TimeField {
    constructor(x, y) { const A = WORKSHOP.data.arsenal.tm1; this.x = x; this.y = y; this.t = 0; this.life = A.life; this.active = true; this.under = true; }
    update() {
        const A = WORKSHOP.data.arsenal.tm1, r2 = A.r * A.r;
        if (++this.t >= this.life) { this.active = false; effects.push(new RingFX(this.x, this.y, A.r, '#e4c2ff', 12, 2)); return; }
        for (const b of enemyBullets) if (b.active && (b.x - this.x) ** 2 + (b.y - this.y) ** 2 < r2) b.tSlow = frameCount + 2;
        for (const e of enemies) if (e.active && (e.x - this.x) ** 2 + (e.y - this.y) ** 2 < r2) { e.tSlow = frameCount + 2; if (!e.isBoss || frameCount % 2 === 0) { e.vulnT = Math.max(e.vulnT || 0, frameCount + 2); e.vulnAmt = Math.max(e.vulnT > frameCount + 2 ? e.vulnAmt || 0 : 0, A.vuln); } }
    }
    draw(ctx) {
        const A = WORKSHOP.data.arsenal.tm1, k = Math.min(1, this.t / 10), end = this.life - this.t < 30 ? (this.life - this.t) / 30 : 1, r = A.r * k;
        ctx.globalAlpha = 0.12 * end; ctx.fillStyle = '#b45cff'; ctx.beginPath(); ctx.arc(this.x, this.y, r, 0, TAU); ctx.fill();
        ctx.globalAlpha = 0.55 * end; ctx.strokeStyle = '#e4c2ff'; ctx.lineWidth = 1; ctx.setLineDash([4, 6]); ctx.lineDashOffset = this.t * 0.3;
        ctx.beginPath(); ctx.arc(this.x, this.y, r, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
        // 时针 / 分针
        const a1 = this.t * 0.02, a2 = this.t * 0.16;
        ctx.globalAlpha = 0.35 * end; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(this.x, this.y); ctx.lineTo(this.x + Math.cos(a1) * r * 0.45, this.y + Math.sin(a1) * r * 0.45); ctx.stroke();
        ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(this.x, this.y); ctx.lineTo(this.x + Math.cos(a2) * r * 0.75, this.y + Math.sin(a2) * r * 0.75); ctx.stroke();
        for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; ctx.fillStyle = '#e4c2ff'; ctx.fillRect(this.x + Math.cos(a) * (r - 5) - 1, this.y + Math.sin(a) * (r - 5) - 1, 2, 2); }
        ctx.globalAlpha = 1;
    }
}
// OS-9 天基打击：锁定 → 光柱
class OrbitalStrike {
    constructor(target) { this.target = target; this.x = target ? target.x : player.x; this.y = target ? target.y : height * 0.3; this.t = 0; this.active = true; this.fired = false; this.fade = 0; }
    update() {
        const A = WORKSHOP.data.arsenal.orb;
        this.t++;
        if (!this.fired) {
            if (this.target && onField(this.target)) { this.x += (this.target.x - this.x) * 0.25; this.y += (this.target.y - this.y) * 0.25; }
            if (this.t >= A.lock) {
                this.fired = true; this.fade = 22;
                const hw = A.halfW, bottom = this.y + 30, d = A.dmg * Arsenal.subMul();
                for (const e of enemies) if (e.active && e.hp > 0 && e.y < bottom + e.h * e.scale / 2 && Math.abs(e.x - this.x) < hw + e.w * e.scale / 2) e.takeDamage(d, true, false, 'orbital');
                for (const b of enemyBullets) if (b.active && b.y < bottom && Math.abs(b.x - this.x) < hw + 6) b.hurt(999);
                effects.push(new FlashFX(this.x, this.y, 60, sprites.glowWhite, 16));
                createExplosion(this.x, this.y, '#ffffff', 18, 'mid');
                triggerShake(9, 12); flashScreen('255,255,255', 0.25);
                if (!player.demo) sfx('orbitHit', { x: this.x });
            }
        } else if (--this.fade <= 0) this.active = false;
    }
    draw(ctx) {
        const A = WORKSHOP.data.arsenal.orb;
        if (!this.fired) {
            const k = this.t / A.lock, r = 26 - k * 12, a = this.t * 0.12;
            ctx.strokeStyle = this.t % 8 < 4 ? '#ffffff' : '#a8f7ff'; ctx.lineWidth = 1;
            for (let i = 0; i < 4; i++) { const q = a + i * Math.PI / 2; ctx.beginPath(); ctx.arc(this.x, this.y, r, q, q + 0.9); ctx.stroke(); }
            ctx.fillRect(this.x - 1, this.y - r - 6, 2, 6); ctx.fillRect(this.x - 1, this.y + r, 2, 6);
            ctx.globalAlpha = 0.15 + k * 0.25; ctx.fillStyle = '#a8f7ff'; ctx.fillRect(this.x - 1, 0, 2, this.y - r); ctx.globalAlpha = 1;
        } else {
            const k = this.fade / 22, w = A.halfW * (0.5 + k), bottom = this.y + 30;
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = k * 0.6; ctx.fillStyle = '#a8f7ff'; ctx.fillRect(this.x - w, 0, w * 2, bottom);
            ctx.globalAlpha = k; ctx.fillStyle = '#ffffff'; ctx.fillRect(this.x - w * 0.4, 0, w * 0.8, bottom);
            ctx.drawImage(sprites.glowWhite, this.x - w * 2, bottom - w * 2, w * 4, w * 4);
            ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
        }
    }
}
// BM-2 回旋刃：画弧飞向目标，再飞回机体
class Boomerang {
    constructor(side, target) {
        this.side = side; this.t = 0; this.active = true; this.x = player.x; this.y = player.y; this.hitCd = new Map(); this.blocked = 0; this.spin = 0;
        this.target = target; this.vx0 = 0; this.vy0 = -WORKSHOP.data.arsenal.bmr.reach; this.aim();
    }
    aim() {
        const A = WORKSHOP.data.arsenal.bmr, tg = this.target;
        if (!tg || !onField(tg)) return;
        let dx = tg.x - player.x, dy = tg.y - player.y; const d = Math.hypot(dx, dy) || 1;
        if (d > A.reach) { dx *= A.reach / d; dy *= A.reach / d; }
        this.vx0 = dx; this.vy0 = Math.min(-60, dy);
    }
    update() {
        const A = WORKSHOP.data.arsenal.bmr;
        this.t++; this.spin += 0.45;
        const p = this.t / A.life;
        if (p >= 1) { this.active = false; return; }
        if (p < 0.45) this.aim();
        const L = Math.hypot(this.vx0, this.vy0) || 1, px = -this.vy0 / L, py = this.vx0 / L, out = Math.sin(p * Math.PI), bend = this.side * A.side * Math.sin(p * TAU) * (1 - p * 0.3);
        this.x = player.x + this.vx0 * out + px * bend;
        this.y = player.y + this.vy0 * out + py * bend;
        const d = A.dmg * Arsenal.subMul();
        for (const e of enemies) {
            if (!e.active || e.hp <= 0) continue;
            if (Math.abs(e.x - this.x) > e.w * e.scale / 2 + 8 || Math.abs(e.y - this.y) > e.h * e.scale / 2 + 8) continue;
            const last = this.hitCd.get(e) || -99;
            if (this.t - last < A.hitCd) continue;
            this.hitCd.set(e, this.t);
            e.takeDamage(d, true, false, 'blade');
            if (particles.length < 320) particles.push(new Particle(this.x, this.y, '#ffd23f', rnd(-2, 2), rnd(-2, 2), 10, 'spark'));
        }
        if (this.blocked < A.block) for (const b of enemyBullets) if (b.active && (b.x - this.x) ** 2 + (b.y - this.y) ** 2 < 100) { b.hurt(99); this.blocked++; if (this.blocked >= A.block) break; }
    }
    draw(ctx) {
        const s = sprites.blade_bmr;
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5; ctx.drawImage(sprites.glowGold, this.x - 12, this.y - 12, 24, 24);
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
        ctx.save(); ctx.translate(this.x, this.y); ctx.rotate(this.spin * this.side); ctx.drawImage(s, -s.width / 2, -s.height / 2); ctx.restore();
    }
}
// EM-5 电磁脉冲无人机：飞向威胁最大的敌机，抵近后释放 EMP
class EmpDrone {
    constructor(x, y, target) { this.x = x; this.y = y; this.vx = 0; this.vy = -4; this.t = 0; this.active = true; this.target = target; }
    update() {
        this.t++;
        const tg = this.target;
        if (tg && onField(tg)) {
            const dx = tg.x - this.x, dy = tg.y - this.y, d = Math.hypot(dx, dy) || 1, sp = Math.min(11, 4 + this.t * 0.4);
            this.vx = dx / d * sp; this.vy = dy / d * sp;
            if (d < 40) { this.x += this.vx; this.y += this.vy; this.pulse(); return; }
        } else { this.vx *= 0.9; this.vy = this.vy * 0.92 - 0.3; }
        this.x += this.vx; this.y += this.vy;
        if (frameCount % 2 === 0 && particles.length < 320) particles.push(new Particle(this.x, this.y + 4, '#6fb7ff', -this.vx * 0.1, 1, 10, 'spark'));
        if (this.t >= 40 || this.y < 50) this.pulse();
    }
    pulse() {
        this.active = false;
        const A = WORKSHOP.data.arsenal.em5, r = A.r, eff = Arsenal.wingEff();
        for (const e of enemies) {
            if (!e.active || e.hp <= 0 || (e.x - this.x) ** 2 + (e.y - this.y) ** 2 > (r + e.w * e.scale / 2) ** 2) continue;
            e.stunT = frameCount + Math.round((e.isBoss ? A.bossStun : A.stun) * Math.min(1.5, eff));
            e.vulnT = Math.max(e.vulnT || 0, frameCount + A.vulnT); e.vulnAmt = Math.max(e.vulnAmt || 0, A.vuln);
            e.takeDamage(A.dmg * eff * Arsenal.wingShare(), true, false, 'emp');
        }
        for (const b of enemyBullets) if (b.active && (b.x - this.x) ** 2 + (b.y - this.y) ** 2 < r * r) b.hurt(999);
        effects.push(new RingFX(this.x, this.y, r, '#6fb7ff', 22, 4));
        effects.push(new RingFX(this.x, this.y, r * 0.6, '#d2e8ff', 16, 2));
        effects.push(new FlashFX(this.x, this.y, r * 0.7, sprites.glowBlue, 14));
        for (let i = 0; i < 5; i++) { const a = Math.random() * TAU, rr = r * (0.5 + Math.random() * 0.5); Arsenal.fx.push({ kind: 'bolt', pts: [[this.x, this.y], [this.x + Math.cos(a) * rr * 0.5 + rnd(-10, 10), this.y + Math.sin(a) * rr * 0.5 + rnd(-10, 10)], [this.x + Math.cos(a) * rr, this.y + Math.sin(a) * rr]], life: 10, max: 10 }); }
        triggerShake(5, 8); flashScreen('111,183,255', 0.18);
        if (!player.demo) sfx('emp', { x: this.x });
    }
    draw(ctx) {
        const s = sprites.drone_em5;
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.6 + (this.t % 6 < 3 ? 0.3 : 0); ctx.drawImage(sprites.glowBlue, this.x - 12, this.y - 12, 24, 24);
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
        ctx.drawImage(s, this.x - s.width / 2, this.y - s.height / 2);
    }
}

// ═══════════════════ 调度 ═══════════════════
const ARMORY_TARGETED = new Set(['flk', 'htr']);
// 僚机光晕（游戏内与机库预览共用）
function ARMS_GLOW(type) {
    return ({ as1: sprites.glowGold, ds1: sprites.glowCyan, gt2: sprites.glowCyan, mr5: sprites.glowGreen, pnam: sprites.glowWhite, sh3: sprites.glowViolet,
              lz4: sprites.glowCyan, mn6: sprites.glowOrange, sn8: sprites.glowGreen, ob3: sprites.glowViolet, fl2: sprites.glowOrange, em5: sprites.glowBlue })[type] || sprites.glowCyan;
}
const Armory = {
    puffs: [], beams: [],
    A() { return WORKSHOP.data.arsenal; },
    P(id) { return (WORKSHOP.data.arsenal.primary || {})[id]; },
    isNew(id) { return !!this.P(id); },
    reset() { this.puffs.length = 0; this.beams.length = 0; },
    // 主炮去掉 ship.dmgMul 的伤害（僚机继承用，与 GT-2 一致）
    wingBase() { return player.getStat('damage') / (player.ship.dmgMul || 1); },
    // 齐射节拍：射速不同的主炮按「标准主炮的齐射次数」折算，侧翼速射等芯片的触发频率保持一致
    volley(p, mul) {
        if (p.demo) return;
        p.volAcc = (p.volAcc || 0) + mul;
        let n = 0; while (p.volAcc >= 1 && n < 4) { p.volAcc -= 1; n++; Mods.onVolley(p); }
    },

    // —— 火焰粒子（喷火器 / 炎蝶共用）——
    puff(x, y, vx, vy, life, s) { if (this.puffs.length < 110) this.puffs.push({ x, y, vx, vy, life, max: life, s }); },
    update() {
        for (const p of this.puffs) { p.x += p.vx; p.y += p.vy; p.vx *= 0.94; p.vy *= 0.94; p.life--; }
        this.puffs = this.puffs.filter(p => p.life > 0);
        for (const b of this.beams) b.life--;
        this.beams = this.beams.filter(b => b.life > 0);
    },
    draw(ctx) {
        ctx.globalCompositeOperation = 'lighter';
        for (const p of this.puffs) {
            const k = p.life / p.max, s = p.s * (1.6 - k * 0.8);
            ctx.globalAlpha = k * 0.75;
            ctx.drawImage(k > 0.55 ? sprites.glowGold : (k > 0.25 ? sprites.glowOrange : sprites.glowRed), p.x - s, p.y - s, s * 2, s * 2);
        }
        for (const b of this.beams) {
            const k = b.life / b.max, w = b.w || 1;
            ctx.globalAlpha = 0.5 * k; ctx.strokeStyle = b.color; ctx.lineWidth = 3 * w;
            ctx.beginPath(); ctx.moveTo(b.x0, b.y0); ctx.lineTo(b.x1, b.y1); ctx.stroke();
            ctx.globalAlpha = k; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = w;
            ctx.beginPath(); ctx.moveTo(b.x0, b.y0); ctx.lineTo(b.x1, b.y1); ctx.stroke();
            ctx.drawImage(sprites.glowCyan, b.x1 - 7, b.y1 - 7, 14, 14);
        }
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    },

    // ═════ 主炮 ═════
    // 由 Player.processShooting 调用；返回 true 表示已接管射击
    fire(p, s) {
        const id = p.loadout && p.loadout.primary, P = this.P(id);
        if (!P) return false;
        const demo = p.demo;
        const sp = p.eq('spread');
        switch (id) {
            case 'scatter': {
                if (--p.fireCooldown > 0) return true;
                p.fireCooldown = s.rate * P.rateMul;
                this.volley(p, P.rateMul);
                const n = P.pellets + P.perSpread * sp, cone = P.cone + P.coneStep * sp, pk = Math.min(1, 2 / n);
                for (let k = 0; k < s.slots; k++) {
                    const xo = (k - (s.slots - 1) / 2) * s.gap;
                    for (let i = 0; i < n; i++) {
                        const a = -Math.PI / 2 + (n > 1 ? (i / (n - 1) - 0.5) * 2 * cone : 0) + rnd(-0.05, 0.05), v = 12 + Math.random() * 2.5;
                        const b = new Pellet(p.x + xo, p.y - p.h / 2 + 4, Math.cos(a) * v, Math.sin(a) * v, 3 * s.big, 3 * s.big, s.dmg * P.dmgMul, s.pCnt, s.pRet, s.cr, s.cd, s.skill ? 'gold' : 'orange', P.life, P.fall, P.fallMul);
                        b.isHoming = s.homingLv > 0; b.homingTurn = s.homingTurn * 0.6; b.procK = pk;
                        if (!demo && Mods.lethal()) { b.forceCrit = true; b.damage *= 1.5; }
                        bullets.push(b);
                    }
                }
                p.muzzle = 4;
                if (!demo) sfx('shotgun', { x: p.x });
                return true;
            }
            case 'wave': {
                if (--p.fireCooldown > 0) return true;
                p.fireCooldown = s.rate * P.rateMul;
                this.volley(p, P.rateMul);
                const n = Math.min(4, 1 + sp), amp = P.amp + P.ampStep * sp;
                for (let k = 0; k < s.slots; k++) {
                    const xo = (k - (s.slots - 1) / 2) * s.gap * 1.6;
                    for (let i = 0; i < n; i++) {
                        const b = new WaveShot(p.x + xo, p.y - p.h / 2 + 2, -11, 5 * s.big, 9 * s.big, s.dmg * P.dmgMul, s.pCnt + P.pierce, Math.max(0.7, s.pRet), s.cr, s.cd, amp, P.period, i * TAU / n);
                        if (!demo && Mods.lethal()) { b.forceCrit = true; b.damage *= 1.5; }
                        bullets.push(b);
                    }
                }
                p.muzzle = 3;
                if (!demo) sfx('shoot', { x: p.x });
                return true;
            }
            case 'needle': {
                if (--p.fireCooldown > 0) return true;
                p.fireCooldown = s.rate * P.rateMul;
                this.volley(p, P.rateMul);
                const n = Math.min(5, 1 + sp);
                for (let k = 0; k < s.slots; k++) {
                    const xo = (k - (s.slots - 1) / 2) * s.gap;
                    for (let i = 0; i < n; i++) {
                        const vx = (i - (n - 1) / 2) * P.step + rnd(-0.15, 0.15);
                        const b = new Needle(p.x + xo + rnd(-2, 2), p.y - p.h / 2 + 2, vx, -P.speed, 2 * s.big, 13 * s.big, s.dmg * P.dmgMul, s.pCnt, s.pRet, Math.min(1, s.cr + P.crit), s.cd + P.critDmg, 'cyan');
                        b.isHoming = s.homingLv > 0; b.homingTurn = s.homingTurn; b.procK = P.rateMul;
                        if (!demo && Mods.lethal()) { b.forceCrit = true; b.damage *= 1.5; }
                        bullets.push(b);
                    }
                }
                p.muzzle = 2;
                if (!demo && frameCount % 2 === 0) sfx('rfa', { x: p.x });
                return true;
            }
            case 'charge': {
                p.chargeT = (p.chargeT || 0) + 1;
                const need = s.rate * P.rateMul;
                if (p.chargeT % 4 === 0 && particles.length < 320) { const a = Math.random() * TAU; particles.push(new Particle(p.x + Math.cos(a) * 16, p.y - p.h / 2 - 6 + Math.sin(a) * 16, '#a8f7ff', -Math.cos(a) * 1.4, -Math.sin(a) * 1.4, 10, 'spark')); }
                if (p.chargeT < need) return true;
                p.chargeT = 0;
                this.volley(p, P.rateMul);
                const n = sp >= 3 ? 3 : (sp >= 1 ? 2 : 1), mul = [1, 1, 0.72, 0.58][n];
                for (let k = 0; k < s.slots; k++) {
                    const xo = (k - (s.slots - 1) / 2) * s.gap * 1.4;
                    for (let i = 0; i < n; i++) {
                        const vx = (i - (n - 1) / 2) * 1.3;
                        const b = new PlasmaOrb(p.x + xo, p.y - p.h / 2 - 4, vx, -P.speed, 7 * s.big, s.dmg * P.dmgMul * mul, s.cr, s.cd, P.maxHits + s.pCnt, P.retain, s.dmg * P.boomMul * mul, P.boomR);
                        b.isHoming = s.homingLv > 0; b.homingTurn = s.homingTurn * 0.4; b.procK = 1;
                        if (!demo && Mods.lethal()) { b.forceCrit = true; b.damage *= 1.5; }
                        bullets.push(b);
                    }
                }
                p.muzzle = 6; triggerShake(2, 3);
                if (!demo) sfx('charge', { x: p.x });
                return true;
            }
            case 'arc': {
                if (--p.fireCooldown > 0) return true;
                p.fireCooldown = s.rate * P.rateMul;
                this.volley(p, P.rateMul);
                for (let k = 0; k < s.slots; k++) {
                    const ox = p.x + (k - (s.slots - 1) / 2) * s.gap, oy = p.y - p.h / 2;
                    // Boss 在射程内时首跳优先打 Boss（按机体下沿量距离），再由跳跃带到附近的杂兵
                    let tg = null, bd = P.range * P.range, boss = null;
                    for (const e of enemies) {
                        if (!onField(e) || (e.isBoss && (e.locked || e.immune > 0))) continue;
                        const dy = oy - (e.isBoss ? e.y + e.h * e.scale * 0.4 : e.y), dx = e.x - ox;
                        if (dy < -10 || Math.abs(dx) > dy * 0.9 + 40 + (e.isBoss ? e.w * e.scale * 0.4 : 0)) continue;
                        const q = dx * dx + dy * dy;
                        if (e.isBoss && q < P.range * P.range) boss = e;
                        if (q < bd) { bd = q; tg = e; }
                    }
                    if (boss) tg = boss;
                    if (!tg) { if (k === 0) this.beams.push({ x0: ox, y0: oy, x1: ox + rnd(-14, 14), y1: oy - 34, life: 4, max: 4, color: '#6fb7ff', w: 1 }); continue; }
                    Arsenal.fx.push({ kind: 'bolt', pts: [[ox, oy], [(ox + tg.x) / 2 + rnd(-12, 12), (oy + tg.y) / 2], [tg.x, tg.y]], life: 6, max: 6 });
                    const d0 = s.dmg * P.dmgMul * (s.skill ? 1.15 : 1), lt = !demo && Mods.lethal();
                    if (!demo) Mods.onHit(tg, d0, false, 'arc', P.rateMul);
                    Mods.arc(tg, d0, P.jumps, 0, { crit: true, force: lt, falloff: P.jumpMul, quiet: true });
                    if (!demo) this.procAOE(tg, P.rateMul * 0.7);
                }
                p.muzzle = 2;
                if (!demo && frameCount % 2 === 0) sfx('zap', { x: p.x });
                return true;
            }
            case 'flame': {
                p.flameT = (p.flameT || 0) + 1;
                const range = P.range, cone = P.cone, ox = p.x, oy = p.y - p.h / 2 - 2;
                // 视觉：每帧喷出火焰粒子
                for (let i = 0; i < 2; i++) {
                    const a = -Math.PI / 2 + rnd(-cone, cone) * 0.8, v = 7 + Math.random() * 3;
                    this.puff(ox + rnd(-2, 2), oy, Math.cos(a) * v, Math.sin(a) * v, 14 + Math.floor(Math.random() * 6), 5 + Math.random() * 3);
                }
                if (p.flameT % P.tick === 0) this.volley(p, P.tick / Math.max(4, s.rate));
                if (p.flameT % P.tick !== 0) return true;
                const tickDmg = s.dmg * P.dmgMul * (p.baseStats.fireRate / Math.max(4, s.rate)) * (s.skill ? 1.15 : 1) * s.slots;
                const lt = !demo && Mods.lethal();
                for (const e of enemies) {
                    if (!e.active || e.hp <= 0 || e.intangible) continue;
                    const dx = e.x - ox, dy = oy - e.y, R = e.w * e.scale / 2;
                    if (dy < -R || dx * dx + dy * dy > (range + R) ** 2) continue;
                    if (Math.abs(Math.atan2(dx, Math.max(1, dy))) > cone + R / Math.max(30, dy)) continue;
                    const dist = Math.sqrt(dx * dx + dy * dy), fall = dist <= P.near ? 1 : 1 - (1 - P.farMul) * Math.min(1, (dist - P.near) / (range - P.near));   // 火焰末端伤害衰减
                    const crit = lt || Math.random() < s.cr, d = (crit ? tickDmg * s.cd * (lt ? 1.5 : 1) : tickDmg) * fall;
                    e.takeDamage(d, frameCount % 8 === 0, crit, 'flame');
                    if (!demo) { Mods.ignite(e, s.dmg * P.burn); Mods.onHit(e, d, crit, 'flame', 0.2); this.procAOE(e, 0.12); }
                }
                for (const b of enemyBullets) {
                    if (!b.active || Math.random() > P.melt) continue;
                    const dx = b.x - ox, dy = oy - b.y;
                    if (dy > 0 && dx * dx + dy * dy < range * range * 0.6 && Math.abs(dx) < dy * cone + 8) b.hurt(2);
                }
                if (!demo && p.flameT % 10 === 0) sfx('flame', { x: p.x });
                return true;
            }
        }
        return false;
    },
    // 非子弹主炮的模块触发（爆裂引信、余烬）；k = 相对一发标准子弹的触发系数
    procAOE(e, k) {
        const a = player.eq('aoe'), b = player.eq('afterburn');
        if (a && Math.random() < k) triggerAOE(e.x, e.y);
        if (b && Math.random() < b * 0.25 * 0.35 * k) {
            let n = 0; for (const f of effects) if (f instanceof BurnZone) n++;
            if (n < 6) effects.push(new BurnZone(e.x, e.y, player.getStat('damage') * 0.3, 26));
        }
    },
    // 火力评估：新主炮对单个大型目标（Boss）的每秒伤害；st 含 dmg / rate / crit(期望暴击倍率) / cr / cd / aoe / zap / bl
    mainDPS(id, st, sp, slots) {
        const P = this.P(id), rate = Math.max(1, st.rate), c = st.crit, dmg = st.dmg, aoe = 1 + (st.aoe || 0) * 0.2;
        const per = 60 / (rate * (P.rateMul || 1));
        switch (id) {
            // 霰弹：贴近时约 55% 弹丸有效命中（含飞行衰减）
            case 'scatter': return per * (P.pellets + P.perSpread * sp) * P.dmgMul * dmg * c * slots * 0.55 * (1 + (aoe - 1) * 0.5);
            // 波动弹不发散，散弹模组的每道波束都能打到 Boss
            case 'wave': return per * Math.min(4, 1 + sp) * dmg * c * slots * 0.9 * aoe;
            case 'needle': {
                const cr = Math.min(1, st.cr + P.crit), cn = 1 + cr * (st.cd + P.critDmg - 1), n = Math.min(5, 1 + sp);
                return per * (n > 3 ? 3 + (n - 3) * 0.5 : n) * P.dmgMul * dmg * cn * slots * aoe;
            }
            case 'charge': {
                const n = sp >= 3 ? 3 : (sp >= 1 ? 2 : 1), mul = [1, 1, 0.72, 0.58][n];
                return per * n * mul * (P.dmgMul * c + P.boomMul * (st.bl || 1)) * dmg * slots * aoe;
            }
            case 'arc': return per * P.dmgMul * dmg * c * slots * (st.zap || 1) * (1 + (aoe - 1) * 0.7);
            // 喷火器：需要贴近 Boss，按 75% 在射程内估算；另计燃烧
            case 'flame': return (60 / P.tick * P.dmgMul * dmg * (player.baseStats.fireRate / rate) * c * slots * (1 + (aoe - 1) * 0.12) + P.burn * dmg) * 0.6;
        }
        return 0;
    },

    // 武装规格（机库与终端共用）
    specs(id) {
        const A = WORKSHOP.data.arsenal, a = A[id] || {}, P = this.P(id), s1 = f => `${(f / 60).toFixed(f % 60 ? 1 : 0)}s`;
        const manual = a.cost !== undefined ? [['消耗', `${a.cost} PT`], ['冷却', s1(a.cd)]] : [];
        if (P) {
            const base = [['插槽', '1']];
            switch (id) {
                case 'scatter': return [...base, ['弹丸', `${P.pellets} × ${Math.round(P.dmgMul * 100)}%`], ['射程', '约 1/3 屏']];
                case 'wave': return [...base, ['伤害', `${Math.round(P.dmgMul * 100)}%`], ['贯穿', `${P.pierce}`]];
                case 'arc': return [...base, ['伤害', `${Math.round(P.dmgMul * 100)}%`], ['跳跃', `${P.jumps} 次`], ['射程', P.range]];
                case 'flame': return [...base, ['每秒', `${Math.round(60 / P.tick * P.dmgMul * 100)}%`], ['射程', P.range]];
                case 'needle': return [...base, ['射速', `×${(1 / P.rateMul).toFixed(1)}`], ['暴击', `+${Math.round(P.crit * 100)}%`]];
                case 'charge': return [...base, ['直击', `${Math.round(P.dmgMul * 100)}%`], ['爆炸', `${Math.round(P.boomMul * 100)}%`]];
            }
        }
        switch (id) {
            case 'lz4': return [['伤害', `主炮 ×${a.dmgMul} / 0.08s`], ['聚焦', `最高 ×${1 + a.ramp}`], ['射程', a.range]];
            case 'mn6': return [['布雷', s1(a.interval)], ['爆炸', a.dmg], ['上限', `${a.max} 枚/架`]];
            case 'sn8': return [['伤害', `主炮 ×${a.dmgMul}`], ['间隔', s1(a.interval)], ['暴击率', `×${a.critMul}`]];
            case 'ob3': return [['切割', a.dmg], ['挡弹', `每 ${s1(a.blockCd)} 1 发`]];
            case 'fl2': return [['每秒', Math.round(a.dmg * 60 / a.tick)], ['点燃', `${a.burn}/s`], ['射程', a.range]];
            case 'em5': return [...manual, ['瘫痪', s1(a.stun)], ['易伤', `+${Math.round(a.vuln * 100)}%`]];
            case 'flk': return [['间隔', s1(a.interval)], ['空爆', a.dmg], ['清弹', '爆点附近']];
            case 'htr': return [['间隔', s1(a.interval)], ['导弹', `2 × ${a.dmg}`]];
            case 'cb5': return [...manual, ['子弹头', `${a.n} × ${a.dmg}`]];
            case 'tm1': return [...manual, ['持续', s1(a.life)], ['敌弹', '1/3 速度']];
            case 'orb': return [...manual, ['光柱', a.dmg], ['清弹', '整列']];
            case 'bmr': return [...manual, ['切割', a.dmg], ['挡弹', `${a.block} 发`]];
        }
        return null;
    },

    // ═════ 僚机 ═════
    unit(u, ctx) {
        const A = ctx.A, eff = ctx.eff, cdm = ctx.cdm;
        const mates = this.mates(u), k = mates.indexOf(u), side = k % 2 ? 1 : -1, rank = Math.floor(k / 2);
        switch (u.type) {
            case 'lz4': {
                Arsenal.follow(u, player.x + side * (40 + rank * 18), player.y - 4 + rank * 12 + Math.sin(u.bob) * 2, 0.22);
                const D = A.lz4;
                if (frameCount % D.tick !== u.idx % D.tick) break;
                let tg = null, bd = D.range * D.range;
                for (const e of ctx.ranked) { const dx = e.x - u.x, dy = u.y - e.y; if (dy < 0) continue; const q = dx * dx + dy * dy; if (q < bd) { bd = q; tg = e; } }
                if (u.target && onField(u.target) && (u.target.x - u.x) ** 2 + (u.target.y - u.y) ** 2 < D.range * D.range && u.target.y < u.y) tg = u.target;
                if (!tg) { u.target = null; u.ramp = 0; break; }
                u.ramp = tg === u.target ? Math.min(1, (u.ramp || 0) + D.tick / D.rampT) : 0;
                u.target = tg;
                const d = this.wingBase() * D.dmgMul * eff * (1 + u.ramp * D.ramp);
                tg.takeDamage(d, frameCount % 15 === 0, false, 'beam');
                this.beams.push({ x0: u.x, y0: u.y - 4, x1: tg.x + rnd(-2, 2), y1: tg.y + rnd(-2, 2), life: D.tick + 1, max: D.tick + 1, color: u.ramp >= 1 ? '#ffffff' : '#00e5ff', w: 1 + u.ramp });
                if (!player.demo && frameCount % 12 === 0) sfx('beam', { x: u.x });
                break;
            }
            case 'mn6': {
                Arsenal.follow(u, player.x + side * (26 + rank * 16), player.y + 24 + rank * 10 + Math.sin(u.bob) * 2, 0.16);
                if (--u.timer > 0) break;
                u.timer = Math.round(A.mn6.interval * cdm);
                const mine = Arsenal.shots.filter(s => s instanceof Mine).length;
                if (mine >= A.mn6.max * mates.length) { u.timer = 20; break; }
                Arsenal.shots.push(new Mine(u.x, u.y - 8, eff));
                if (!player.demo) sfx('mine', { x: u.x });
                break;
            }
            case 'sn8': {
                Arsenal.follow(u, player.x + side * (14 + rank * 22), player.y + 34 + rank * 8, 0.14);
                const D = A.sn8;
                if (--u.timer > D.aim) break;
                if (!u.target || !onField(u.target)) {
                    let best = null, bv = -1;
                    for (const e of ctx.ranked) { if (e.y > u.y - 30) continue; const v = e.hp + (e.isBoss ? 1e6 : 0) + (e.isElite ? 1e4 : 0); if (v > bv) { bv = v; best = e; } }
                    u.target = best;
                }
                if (!u.target) { u.timer = D.aim + 6; break; }
                if (u.timer > 0) break;
                u.timer = Math.round(D.interval * cdm);
                const tg = u.target, dist = Math.hypot(tg.x - u.x, tg.y - u.y), lead = dist / D.speed;
                const tx = tg.x + (tg._vx || 0) * lead, ty = tg.y + (tg._vy || 0) * lead, dx = tx - u.x, dy = ty - u.y, dd = Math.hypot(dx, dy) || 1;
                const b = new SniperRound(u.x, u.y - 6, dx / dd * D.speed, dy / dd * D.speed, 3, 10, this.wingBase() * D.dmgMul * eff, 1, 0.8, Math.min(1, player.critRate * D.critMul), player.critDamage, 'wing');
                b.dmgType = 'sn8'; bullets.push(b);
                effects.push(new FlashFX(u.x, u.y - 8, 10, sprites.glowGreen, 6));
                u.target = null;
                if (!player.demo) sfx('cannon', { x: u.x });
                break;
            }
            case 'ob3': {
                const D = A.ob3, n = mates.length;
                u.ang = (u.ang || 0) + D.spin;
                const a = frameCount * D.spin + k * TAU / n, r = D.r + Math.sin(frameCount * 0.05) * 4;
                u.x = player.x + Math.cos(a) * r; u.y = player.y + Math.sin(a) * r * 0.85; u.vx = 0; u.vy = 0;
                u.hit = u.hit || new Map();
                const dmg = D.dmg * eff * Arsenal.wingShare();
                for (const e of enemies) {
                    if (!e.active || e.hp <= 0) continue;
                    if (Math.abs(e.x - u.x) > e.w * e.scale / 2 + 7 || Math.abs(e.y - u.y) > e.h * e.scale / 2 + 7) continue;
                    const last = u.hit.get(e) || -99;
                    if (frameCount - last < D.hitCd) continue;
                    u.hit.set(e, frameCount);
                    e.takeDamage(dmg, true, false, 'ob3');
                    if (particles.length < 320) particles.push(new Particle(u.x, u.y, '#e4c2ff', rnd(-2, 2), rnd(-2, 2), 9, 'spark'));
                    if (!player.demo && frameCount % 4 === 0) sfx('blade', { x: u.x });
                }
                if (u.hit.size > 40) u.hit.clear();
                if (frameCount - (u.block || -99) >= D.blockCd) for (const b of enemyBullets) if (b.active && (b.x - u.x) ** 2 + (b.y - u.y) ** 2 < 90) { b.hurt(99); u.block = frameCount; effects.push(new RingFX(u.x, u.y, 10, '#e4c2ff', 6, 1)); break; }
                break;
            }
            case 'fl2': {
                const D = A.fl2;
                Arsenal.follow(u, player.x + side * (24 + rank * 20), player.y - 56 - rank * 10 + Math.sin(u.bob * 1.3) * 4, 0.18);
                if (frameCount % 2 === 0) { const a = -Math.PI / 2 + rnd(-D.cone, D.cone) * 0.8, v = 5 + Math.random() * 2; this.puff(u.x, u.y - 6, Math.cos(a) * v, Math.sin(a) * v, 11, 3.5); }
                if (--u.timer > 0) break;
                u.timer = Math.max(2, Math.round(D.tick * cdm));
                const d = D.dmg * eff * Arsenal.wingShare();
                for (const e of enemies) {
                    if (!e.active || e.hp <= 0 || e.intangible) continue;
                    const dx = e.x - u.x, dy = u.y - e.y, R = e.w * e.scale / 2;
                    if (dy < -R || dx * dx + dy * dy > (D.range + R) ** 2 || Math.abs(Math.atan2(dx, Math.max(1, dy))) > D.cone + R / Math.max(30, dy)) continue;
                    e.takeDamage(d, frameCount % 12 === 0, false, 'fl2');
                    if (!player.demo) Mods.ignite(e, D.burn * eff);
                }
                break;
            }
            case 'em5': {
                const since = u.g.cdMax - u.g.cd;
                Arsenal.follow(u, player.x + side * (22 + u.s * 10), player.y + 22 + u.s * 6, 0.2);
                u.hidden = u.g.cd > 0 && since >= (A.em5.stagger || 0) * u.s;
                break;
            }
        }
    },
    mates(u) { return Arsenal.units.filter(o => o.type === u.type); },
    drawUnit(ctx, u) {
        if (u.type === 'ob3') {
            const s = sprites.drone_ob3;
            ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5; ctx.drawImage(sprites.glowViolet, u.x - 10, u.y - 10, 20, 20);
            ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
            ctx.save(); ctx.translate(u.x, u.y); ctx.rotate(frameCount * 0.35); ctx.drawImage(s, -s.width / 2, -s.height / 2); ctx.restore();
            return true;
        }
        return false;
    },

    // ═════ 副武器 ═════
    autoSub(g, ctx) {
        const A = ctx.A;
        if (g.type === 'flk') {
            for (let s = 0; s < g.size; s++) {
                if (--g.timers[s] > 0) continue;
                const tg = g.target;
                if (!tg || !onField(tg) || tg.y > player.y - 20) { g.timers[s] = 6; continue; }
                const gx = player.x + (s - (g.size - 1) / 2) * 10, gy = player.y - 6, dist = Math.hypot(tg.x - gx, tg.y - gy), lead = dist / A.flk.speed;
                Arsenal.shots.push(new FlakShell(gx, gy, tg.x + (tg._vx || 0) * lead, tg.y + (tg._vy || 0) * lead));
                g.timers[s] = Math.round(A.flk.interval * ctx.cdm);
            }
        } else if (g.type === 'htr') {
            for (let s = 0; s < g.size; s++) {
                if (--g.timers[s] > 0) continue;
                if (!ctx.ranked.length) { g.timers[s] = 10; continue; }
                const t1 = ctx.ranked[0], t2 = ctx.ranked[1] || t1;
                const gx = player.x + (s - (g.size - 1) / 2) * 12;
                Arsenal.shots.push(new Seeker(gx - 6, player.y, -1, t1), new Seeker(gx + 6, player.y, 1, t2));
                g.timers[s] = Math.round(A.htr.interval * ctx.cdm);
                if (!player.demo) sfx('launch', { x: gx });
            }
        }
    },
    launch(g, s, share) {
        const side = s % 2 ? 1 : -1, ox = g.size > 1 ? side * 9 : 0;
        switch (g.type) {
            case 'cb5': {
                const tg = s === 0 ? share.target : (Arsenal.pickTarget('threat', new Set([share.target])) || share.target);
                const tx = tg && onField(tg) ? tg.x + (tg._vx || 0) * 30 : player.x + ox * 4, ty = tg && onField(tg) ? tg.y + (tg._vy || 0) * 30 : player.y - 320;
                Arsenal.shots.push(new ClusterBomb(player.x + ox, player.y - 10, clamp(tx, 20, width - 20), Math.max(50, Math.min(player.y - 90, ty))));
                if (!player.demo) sfx('launch', { x: player.x }); return true;
            }
            case 'tm1': Arsenal.shots.push(new TimeField(player.x, player.y - 40)); if (!player.demo) sfx('slow', { x: player.x }); return true;
            case 'orb': {
                const tg = s === 0 ? share.target : Arsenal.pickTarget('tough', new Set([share.target]));
                Arsenal.shots.push(new OrbitalStrike(tg || share.target));
                if (!player.demo) sfx('orbitLock', { x: player.x });
                return true;
            }
            case 'bmr': Arsenal.shots.push(new Boomerang(side, s === 0 ? share.target : (Arsenal.pickTarget('threat', new Set([share.target])) || share.target))); if (!player.demo) sfx('blade', { x: player.x }); return true;
            case 'em5': {
                const u = Arsenal.units.find(o => o.g === g && o.s === s);
                Arsenal.shots.push(new EmpDrone(u ? u.x : player.x, u ? u.y : player.y - 10, s === 0 ? share.target : Arsenal.pickTarget('threat', new Set([share.target])) || share.target));
                if (!player.demo) sfx('launch', { x: player.x });
                return true;
            }
        }
        return false;
    },
    // 火力评估：新武装的持续伤害（对单个大型目标）
    fp(g, F) {
        const n = g.size, d = F.A[g.type];
        switch (g.type) {
            case 'lz4': return n * F.wingBase * d.dmgMul * (60 / d.tick) * (1 + d.ramp * 0.7) * F.wEff;
            case 'mn6': return n * d.dmg * F.wEff * F.wSh * F.bl * 60 / (d.interval * F.wCd) * 0.4;
            case 'sn8': { const cr = Math.min(1, F.cr * d.critMul); return n * F.wingBase * d.dmgMul * F.wEff * (1 + cr * (F.cd - 1)) * 60 / (d.interval * F.wCd); }
            case 'ob3': return n * d.dmg * F.wEff * F.wSh * 6 * 0.1;
            case 'fl2': return n * (d.dmg * 60 / d.tick * F.wSh + d.burn) * F.wEff * 0.45;
            case 'em5': return n * d.dmg * F.wEff * 60 / (d.cd * F.wCd * F.mCd) * F.USE;
            case 'flk': return n * d.dmg * F.sMul * F.bl * 60 / (d.interval * F.sCd);
            case 'htr': return n * 2 * d.dmg * F.sMul * 60 / (d.interval * F.sCd);
            case 'cb5': return n * d.n * d.dmg * 0.45 * F.sMul * F.bl * 60 / (d.cd * F.sCd * F.mCd) * F.USE;
            case 'orb': return n * d.dmg * F.sMul * F.bl * 60 / (d.cd * F.sCd * F.mCd) * F.USE;
            case 'bmr': return n * d.dmg * 3 * F.sMul * 60 / (d.cd * F.sCd * F.mCd) * F.USE;
        }
        return 0;
    },

    // ═════ 控制效果：EMP 瘫痪 / 时滞减速 ═════
    // 返回 true 表示本帧跳过该敌机的更新
    skipEnemy(e) {
        if (e.stunT > frameCount) { if (frameCount % 5 === 0 && particles.length < 300) particles.push(new Particle(e.x + rnd(-e.w * 0.4, e.w * 0.4), e.y + rnd(-e.h * 0.4, e.h * 0.4), '#a8d8ff', 0, -0.5, 10, 'spark')); return true; }
        return e.tSlow > frameCount && (frameCount + (e.age || 0)) % 2 === 1;
    },
    skipBullet(b) { return b.tSlow > frameCount && frameCount % 3 !== 0; },
    drawStatus(g) {
        for (const e of enemies) {
            if (!e.active || !(e.stunT > frameCount)) continue;
            const r = e.w * e.scale * 0.55 + 2;
            g.strokeStyle = frameCount % 6 < 3 ? '#6fb7ff' : '#ffffff'; g.lineWidth = 1; g.globalAlpha = 0.8;
            g.beginPath();
            for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + frameCount * 0.2, rr = r + (i % 2 ? 4 : 0); if (i) g.lineTo(e.x + Math.cos(a) * rr, e.y + Math.sin(a) * rr); else g.moveTo(e.x + Math.cos(a) * rr, e.y + Math.sin(a) * rr); }
            g.closePath(); g.stroke(); g.globalAlpha = 1;
        }
    },

    // ═════ 机库预览：新主炮的试射效果 ═════
    preview(g, id, cx, cy, t, pv, color) {
        const P = this.P(id); if (!P) return false;
        const top = cy - 30;
        pv.fx = pv.fx || [];
        const per = { scatter: 34, wave: 22, needle: 8, charge: 64, arc: 26, flame: 2 }[id] || 20;
        if (t % per === 0) {
            if (id === 'scatter') for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i / 4 - 0.5) * 0.64; pv.fx.push({ k: 'p', x: cx, y: top, vx: Math.cos(a) * 11, vy: Math.sin(a) * 11, life: 22 }); }
            else if (id === 'wave') pv.fx.push({ k: 'w', x: cx, y: top, x0: cx, t: 0, life: 60 });
            else if (id === 'needle') pv.fx.push({ k: 'n', x: cx + rnd(-3, 3), y: top, life: 40 });
            else if (id === 'charge') pv.fx.push({ k: 'c', x: cx, y: top, life: 60 });
            else if (id === 'arc') pv.fx.push({ k: 'a', x: cx, y: top, life: 7, pts: [[cx, top], [cx + rnd(-30, 30), top - 60], [cx + rnd(-50, 50), top - 120], [cx + rnd(-40, 40), top - 170]] });
            else if (id === 'flame') { const a = -Math.PI / 2 + rnd(-0.32, 0.32), v = 8 + Math.random() * 3; pv.fx.push({ k: 'f', x: cx + rnd(-3, 3), y: top, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 16, max: 16 }); }
        }
        g.globalCompositeOperation = 'lighter';
        for (const f of pv.fx) {
            f.life--;
            if (f.k === 'p') { f.x += f.vx; f.y += f.vy; g.fillStyle = '#ff9a3c'; g.fillRect(f.x - 3, f.y - 3, 6, 6); g.fillStyle = '#fff3b0'; g.fillRect(f.x - 2, f.y - 2, 4, 4); }
            else if (f.k === 'w') { f.t++; f.y -= 9; f.x = f.x0 + Math.sin(f.t / 12 * TAU) * 34; g.fillStyle = '#b45cff'; g.fillRect(f.x - 5, f.y - 9, 10, 18); g.fillStyle = '#ffffff'; g.fillRect(f.x - 2, f.y - 7, 4, 14); }
            else if (f.k === 'n') { f.y -= 20; g.fillStyle = '#ff6b8b'; g.fillRect(f.x - 1.5, f.y, 3, 22); g.fillStyle = '#ffffff'; g.fillRect(f.x - 0.5, f.y, 1, 14); }
            else if (f.k === 'c') { f.y -= 7; const r = 15; g.drawImage(sprites.glowCyan, f.x - r * 2.5, f.y - r * 2.5, r * 5, r * 5); g.fillStyle = '#00e5ff'; g.beginPath(); g.arc(f.x, f.y, r, 0, TAU); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(f.x - 4, f.y - 4, r * 0.4, 0, TAU); g.fill(); }
            else if (f.k === 'a') { g.strokeStyle = `rgba(168,216,255,${f.life / 7})`; g.lineWidth = 3; g.beginPath(); f.pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); }
            else if (f.k === 'f') { f.x += f.vx; f.y += f.vy; f.vx *= 0.95; f.vy *= 0.95; const k = f.life / f.max, s = 12 * (1.6 - k); g.globalAlpha = k; g.drawImage(k > 0.5 ? sprites.glowGold : sprites.glowOrange, f.x - s, f.y - s, s * 2, s * 2); g.globalAlpha = 1; }
        }
        g.globalCompositeOperation = 'source-over';
        pv.fx = pv.fx.filter(f => f.life > 0 && f.y > -30);
        if (id === 'charge') { const k = (t % per) / per; g.globalCompositeOperation = 'lighter'; g.drawImage(sprites.glowCyan, cx - 8 - k * 14, top - 8 - k * 14, 16 + k * 28, 16 + k * 28); g.globalCompositeOperation = 'source-over'; }
        return true;
    }
};
