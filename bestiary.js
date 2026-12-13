// === bestiary.js ===
// V7 敌机图鉴：新敌机、战场危害、两位新 Boss（熔炉巨像 / 织网女王）
// 继承 entities.js 的 BaseEnemy / EnemyBullet / BossScrapDominator，复用 config.js 的像素调色。
// 数值全部在 WORKSHOP.data.enemies 与 WORKSHOP.data.bestiary 中，可在数据工坊热修改。

// ═══════════════════ 数据 ═══════════════════
// role: child = 只由其他敌机生成，导演不会单独购买
Object.assign(WORKSHOP.data.enemies, {
    "Dart":         { hp: 12,  weight: 2,   unlockTime: 40,   role: 'fodder',   leak: 2, ptw: 3 },
    "DartSwarm":    { hp: 20,  weight: 9,   unlockTime: 80,   role: 'swarm',    leak: 2, ptw: 5 },
    "Fission":      { hp: 70,  weight: 9,   unlockTime: 60,   role: 'special',  leak: 3 },
    "FissionSwarm": { hp: 110, weight: 18,  unlockTime: 150,  role: 'swarm',    leak: 4, ptw: 15 },
    "Shard":        { hp: 14,  weight: 1,   unlockTime: 9999, role: 'child',    leak: 1 },
    "Lancer":       { hp: 55,  weight: 14,  unlockTime: 90,   role: 'elite',    leak: 0, ptw: 18 },
    "Layer":        { hp: 90,  weight: 13,  unlockTime: 100,  role: 'special',  leak: 0 },
    "Mine":         { hp: 8,   weight: 0.3, unlockTime: 9999, role: 'child',    leak: 0 },
    "Mender":       { hp: 70,  weight: 12,  unlockTime: 110,  role: 'support',  leak: 3 },
    "Aegis":        { hp: 110, weight: 14,  unlockTime: 120,  role: 'support',  leak: 4 },
    "Phantom":      { hp: 60,  weight: 13,  unlockTime: 130,  role: 'special',  leak: 3, ptw: 18 },
    "Bomber":       { hp: 260, weight: 26,  unlockTime: 140,  role: 'tank',     leak: 8 },
    "Carrier":      { hp: 700, weight: 60,  unlockTime: 240,  role: 'miniboss', leak: 12, ptw: 85 }
});
// 行为参数（帧 = 1/60 秒）
WORKSHOP.data.bestiary = {
    dart:    { homeT: 50, turn: 0.08, speed: 2.3, top: 5.5 },
    fission: { shards: 2, shardsSwarm: 3, hunt: 80 },
    lancer:  { track: 70, lock: 22, speed: 8.5, dmg: 16, shots: 3, rest: 60, cycles: 2 },
    layer:   { every: 38, armT: 36, fuse: 300, trigR: 44, ring: 8, speed: 2.2 },
    mender:  { r: 130, every: 110, heal: 0.08, cap: 0.35, lock: 90, stay: 900 },
    aegis:   { r: 92, dr: 0.55, carrierMul: 0.7, stay: 1080 },
    phantom: { visible: 140, fade: 18, shots: 3, cycles: 3 },
    bomber:  { every: 84, fuse: 54, frags: 8, speed: 0.75, exit: 1.5 },
    carrier: { launch: 130, fan: 160, life: 1500, ram: 28, dartPtw: 1, maxDarts: 6 },
    forge:   { hpMul: 1.25, pool: 160, poolR: 30, poolDmg: 12, wallGap: 66, wallRows: 6 },
    weaver:  { hpMul: 1.3, warn: 66, beam: 34, strandDmg: 20, needleDmg: 16 }
};
rebuildPools();

// ═══════════════════ 贴图 ═══════════════════
// 敌机语义调色沿用 ENEMY_PALS：a–e 机体明暗，x/y/z 眼核，k 描边
const BX_PALS = {
    lancer:  { k: PAL.k, a: '#1a0b2a', b: PAL.n2, c: PAL.n3, d: PAL.n5, e: PAL.W, x: '#ff3df0', y: PAL.W, z: '#b0127a' },
    layer:   { k: PAL.k, a: PAL.o1, b: '#4a2a12', c: '#8a4a1a', d: PAL.o3, e: PAL.y4, x: PAL.y3, y: PAL.W, z: PAL.y2 },
    mine:    { a: PAL.n2, b: PAL.n3, c: PAL.n4, x: PAL.r2 },
    mineHot: { a: PAL.r1, b: PAL.r2, c: PAL.r3, x: PAL.W },
    mender:  { k: '#031414', a: '#062a2a', b: '#0b4d4d', c: '#13998a', d: '#2de0c8', e: '#b8fff2', x: PAL.W, y: '#b8fff2', z: '#2de0c8' },
    aegis:   { k: '#050a1a', a: '#0a1a33', b: '#1d3f80', c: '#2f6fd0', d: '#6fb7ff', e: '#d2e8ff', x: PAL.W, y: PAL.c4, z: PAL.c3 },
    phantom: { k: PAL.k, a: PAL.n2, b: PAL.n4, c: PAL.n5, d: '#e4e8ff', e: PAL.W, x: '#ff3df0', y: PAL.W, z: '#b0127a' },
    bomber:  { k: '#000000', a: '#2a0006', b: PAL.r1, c: '#8a0c22', d: PAL.r2, e: PAL.r4, x: PAL.o3, y: PAL.y4, z: PAL.o2 },
    carrier: { k: '#000000', a: PAL.k, b: PAL.n1, c: PAL.n2, d: PAL.n3, e: PAL.n4, x: PAL.y3, y: PAL.y4, z: PAL.o3, w: PAL.W }
};
Object.assign(ART, {
    dart: mirror(['b..e', 'cb.d', '.cbd', '..cd', '..bc', '..bz', '...x', '...y', '...e']),
    fission: mirror(['..abk', '.abck', 'abcdk', 'bcdek', 'bcxyk', 'bczxk', 'abcck', '.abbk', '..aak']),
    shard: mirror(['..a', '.bc', 'bcx', 'bdy', '.bc', '..a']),
    lancer: mirror(['a....', 'b....', 'ba..c', '.bacd', '.bcde', '..cde', '.abcd', 'abc.d', 'ab..c', '....k', '....z', '....x', '....y']),
    layer: mirror(['...abb', '.abbcc', 'abccdd', 'bcddee', 'abczzx', '.ab.zy', '..a..k']),
    mine: ['...a...', '.a.b.a.', '..bcb..', 'abcxcba', '..bcb..', '.a.b.a.', '...a...'],
    mender: mirror(['..aab', '.abcc', 'abcdx', 'bcdex', 'bxxxy', 'bcdex', 'abcdx', '.abcc', '..aab']),
    aegis: mirror(['dd.....', 'dea..ab', 'dea.abc', 'deaabcx', 'deaabcy', 'deaabcx', 'dea.abc', 'dea..ab', 'dd.....']),
    phantom: mirror(['b...b', 'cb.bc', '.cbcd', '.bcde', 'bcdde', 'bcxye', 'bcdde', '.bcde', '..bcd', '...bc', '....b']),
    bomber: mirror(['a.......', 'ba......', 'cba..abb', 'dcbaabcc', '.dcbbcdd', '..dccdee', '...ddcxz', '....bcyx', '...abcxz', '....abbb', '.....aa.'])
});

// 航母（俯视，舰首朝下）：三台引擎、飞行甲板灯带、右舷舰桥、两舷炮廓、舰首机库口
function buildCarrierRows() {
    const W = 34, H = 22, cx = 16.5, rows = [];
    const HW = [0, 0, 0, 9, 12, 14, 15, 16, 16, 16, 16, 15, 14, 12, 10, 8, 7, 6, 5, 0, 0, 0];
    for (let y = 0; y < H; y++) {
        let r = '';
        for (let x = 0; x < W; x++) {
            const dx = x - cx, adx = Math.abs(dx), hw = HW[y];
            let ch = '.';
            if (y <= 3 && (adx < 2.5 || (adx > 7 && adx < 11))) ch = y === 0 ? 'y' : (y === 1 ? 'z' : 'a');
            if (adx < hw) {
                const edge = adx > hw - 1;
                ch = edge ? 'a' : (dx < -hw * 0.45 ? 'd' : (dx > hw * 0.45 ? 'b' : 'c'));
                if (!edge && (y === 6 || y === 11)) ch = 'b';
                if (!edge && adx < 2 && y >= 3 && y <= 13) ch = y % 3 === 1 ? 'x' : 'a';
                if (adx > 10.5 && adx < 14.5 && y >= 8 && y <= 10) ch = adx > 13.5 ? 'a' : (y === 8 ? 'e' : 'c');
                if (y >= 14 && y <= 17 && adx < 4) ch = adx > 3 ? 'a' : (y === 17 ? 'z' : 'k');
            }
            if (y >= 11 && y <= 13 && adx > 11 && adx < 13) ch = y === 13 ? 'x' : 'e';
            if (dx > 4 && dx < 9 && y >= 4 && y <= 7) ch = y === 5 ? 'w' : (dx < 5.5 ? 'e' : 'd');
            r += ch;
        }
        rows.push(r);
    }
    return rows;
}

// 熔炉巨像：烟囱、倒梯形躯干、熔炉格栅口、巨拳
function buildForgeRows(phase) {
    const W = 52, H = 44, cx = 25.5, rows = [];
    for (let y = 0; y < H; y++) {
        let r = '';
        for (let x = 0; x < W; x++) {
            const dx = x - cx, adx = Math.abs(dx), lit = dx < 0;
            let ch = '.';
            // 烟囱
            if (y < 12 && adx >= 9.5 && adx < 14.5) {
                const edge = adx < 10.5 || adx >= 13.5 || y === 0;
                ch = edge ? 'a' : (y === 1 ? 'y' : (y === 2 ? 'x' : (y === 6 || y === 9 ? 'b' : (adx < 12 ? (lit ? 'd' : 'c') : (lit ? 'c' : 'b')))));
            }
            // 肩甲 + 躯干
            const sh = 19.5 - Math.max(0, 11 - y) * 0.6, hw = 17 - (y - 13) * 0.25;
            const shoulder = y >= 9 && y < 15 && adx < sh, torso = y >= 13 && y < 37 && adx < hw;
            if (shoulder || torso) {
                const lim = torso ? hw : sh;
                if (adx >= lim - 1 || y === 9 || y === 36) ch = 'a';
                else {
                    ch = dx < -lim * 0.45 ? 'd' : (dx < lim * 0.25 ? 'c' : 'b');
                    if (y % 6 === 0) ch = 'b';
                    if (dx < -lim + 3 && y < 20) ch = 'e';
                    if (Math.round(adx) === Math.round(lim - 3) && y % 4 === 1) ch = 's';
                }
            }
            // 眼缝
            if (y >= 15 && y < 17 && adx >= 3 && adx < 7) ch = y === 15 ? 'y' : 'x';
            // 熔炉格栅
            if (y >= 20 && y < 32 && adx < 8.5) {
                if (adx >= 7.5 || y === 20 || y === 31) ch = 'a';
                else if ((y - 20) % 3 === 0) ch = 'm';
                else ch = adx < 3.5 && y > 22 && y < 30 ? 'y' : (adx < 6 ? 'x' : 'z');
            }
            // 手臂与巨拳
            const upper = y >= 11 && y < 18 && adx >= 18 && adx < 23;
            const fore = y >= 18 && y < 29 && adx >= 19 && adx < 24;
            const fist = y >= 28 && y < 38 && adx >= 18 && adx < 25.5;
            if (fist) {
                ch = (adx >= 24.5 || adx < 19 || y === 28 || y === 37) ? 'a' : ((y - 28) % 3 === 0 && adx > 20 && adx < 24 ? 's' : (lit ? 'd' : 'c'));
                if (y === 36 && adx > 19.5 && adx < 24) ch = 'b';
            } else if (upper || fore) {
                const edge = upper ? (adx >= 22 || y === 11) : (adx >= 23 || adx < 20);
                ch = edge ? 'a' : (y % 4 === 0 ? 'b' : (lit ? 'd' : 'c'));
            }
            // 履带腿
            if (y >= 37 && adx >= 5 && adx < 14) ch = (adx < 6 || adx >= 13 || y === H - 1) ? 'a' : ((x + y) % 3 === 0 ? 'b' : 'c');
            // 二阶段：熔岩裂痕
            if (phase === 2 && ch !== '.' && ch !== 'a' && 'xyzmw'.indexOf(ch) < 0) {
                const crack = (Math.abs(dx * 0.7 + (y - 24) - 2) < 0.6 && y > 14 && y < 34)
                    || (Math.abs(-dx * 0.5 + (y - 26)) < 0.55 && y > 20 && y < 36)
                    || ((x * 5 + y * 11) % 47 === 0);
                if (crack) ch = 'x';
            }
            r += ch;
        }
        rows.push(r);
    }
    return rows;
}
// 点到线段距离（贴图与丝线判定共用）
function bxSegD(px, py, ax, ay, bx, by) {
    const vx = bx - ax, vy = by - ay, L = vx * vx + vy * vy || 1;
    const t = clamp(((px - ax) * vx + (py - ay) * vy) / L, 0, 1);
    return Math.hypot(px - ax - vx * t, py - ay - vy * t);
}
// 织网女王：沙漏腹部、复眼头胸、每侧四条分节长腿
function buildWeaverRows(phase) {
    const W = 56, H = 46, cx = 27.5, rows = [], legs = [], knees = [];
    for (let i = 0; i < 4; i++) {
        const root = [7, 27 + i * 2], knee = [15 + i * 2.2, 15 + i * 5.5], foot = [24 + i * 0.9, 25 + i * 6];
        legs.push([root, knee], [knee, foot]); knees.push(knee);
    }
    for (let y = 0; y < H; y++) {
        let r = '';
        for (let x = 0; x < W; x++) {
            const dx = x - cx, adx = Math.abs(dx), lit = dx < 0;
            let ch = '.';
            let ld = 9;
            for (const [a, b] of legs) ld = Math.min(ld, bxSegD(adx, y, a[0], a[1], b[0], b[1]));
            if (ld < 1.9) ch = ld < 1.15 ? (lit ? 'd' : 'c') : 'a';
            for (const k of knees) if (Math.hypot(adx - k[0], y - k[1]) < 1.3) ch = 's';
            // 腹部 + 沙漏纹
            const ax = dx / 12.5, ay = (y - 12.5) / 11.5, ab = ax * ax + ay * ay;
            if (ab < 1) {
                ch = ab > 0.8 ? 'a' : (dx < -4 && y < 12 ? 'd' : (dx < 3 ? 'c' : 'b'));
                if (ab <= 0.8 && ab > 0.2 && (y - 12) % 5 === 0) ch = 'b';
                const hy = Math.abs(y - 13);
                if (hy < 5.5 && adx < hy * 0.55 + 0.8) ch = hy < 1.2 ? 'y' : 'x';
            }
            if (y >= 23 && y < 26 && adx < 2.5) ch = adx < 1.5 ? 'b' : 'a';
            // 头胸部 + 复眼
            const cxr = dx / 9.5, cyr = (y - 31) / 7.5, cb = cxr * cxr + cyr * cyr;
            if (cb < 1) {
                ch = cb > 0.75 ? 'a' : (dx < -3 && y < 31 ? 'd' : (dx < 2 ? 'c' : 'b'));
                if (y === 27 && (Math.abs(adx - 1.5) < 0.6 || Math.abs(adx - 4.5) < 0.6)) ch = 'y';
                if ((y === 29 || y === 30) && Math.abs(adx - 3) < 1.1) ch = y === 29 && lit ? 'w' : 'x';
            }
            // 螯牙
            if (y >= 37 && y < 42 && adx >= 1.5 && adx < 4.5 - (y - 37) * 0.45) ch = y >= 40 ? 'e' : 'd';
            // 二阶段：发光脉络
            if (phase === 2 && (ch === 'c' || ch === 'd' || ch === 'b') && (ld < 0.6 || (x * 7 + y * 3) % 37 === 0)) ch = 'x';
            r += ch;
        }
        rows.push(r);
    }
    return rows;
}
Object.assign(BOSS_PALS, {
    forge:      { a: '#000000', b: '#2a160c', c: '#4a2a18', d: '#7a4a2a', e: '#b98258', m: '#140804', n: '#3a1206', o: '#5a1a08', s: PAL.y2, x: PAL.o3, y: PAL.y4, z: PAL.o2, w: PAL.W, k: '#000000' },
    forge_hot:  { a: '#000000', b: '#3a0c06', c: '#5c1a0a', d: '#8c3414', e: '#d0683a', m: '#1a0402', n: PAL.r1, o: PAL.r2, s: PAL.y3, x: PAL.r3, y: PAL.y3, z: PAL.r2, w: PAL.W, k: '#000000' },
    weaver:     { a: '#000000', b: '#0e0620', c: '#24104a', d: '#43207a', e: '#7a52c0', m: '#1d0838', n: PAL.v2, o: PAL.v3, s: PAL.c3, x: '#ff3df0', y: '#ffc2f8', z: '#b0127a', w: PAL.W, k: '#000000' },
    weaver_hot: { a: '#000000', b: '#1a0410', c: '#3a0a24', d: '#6a1440', e: '#b0306a', m: '#2a0612', n: PAL.r2, o: PAL.r3, s: PAL.y3, x: PAL.r3, y: PAL.y4, z: PAL.r2, w: PAL.W, k: '#000000' }
});

const _bxBaseSprites = initSprites;
initSprites = function () {
    const ready = sprites._ready;
    _bxBaseSprites();
    if (ready && sprites.dart) return;
    for (const name of ['dart', 'fission', 'shard']) for (const v of ['normal', 'swarm', 'healer', 'battery']) sprites[v === 'normal' ? name : `${name}_${v}`] = pxArt(ART[name], ENEMY_PALS[v], 2);
    for (const name of ['lancer', 'layer', 'mender', 'aegis', 'phantom', 'bomber']) sprites[name] = pxArt(ART[name], BX_PALS[name], 2);
    sprites.mine = pxArt(ART.mine, BX_PALS.mine, 2);
    sprites.mine_hot = pxArt(ART.mine, BX_PALS.mineHot, 2);
    sprites.carrier = pxArt(buildCarrierRows(), BX_PALS.carrier, 2);
    sprites.ebullet_ember = pxArt(['.oOo.', 'oOyOo', 'OyWyO', 'oOyOo', '.oOo.'], { o: '#8a0f2e', O: '#ff2a55', y: '#ffb36b', W: PAL.W }, 2);
    sprites.ebullet_needle = pxArt(['.m.', '.m.', 'mMm', 'mMm', 'MWM', 'MWM', '.W.', '.W.'], { m: '#b0127a', M: '#ff3df0', W: PAL.W }, 2);
    sprites.ebullet_shell = pxArt(['..rRRr..', '.rRRRRr.', 'rRRyyRRr', 'RRyWWyRR', 'RRyWWyRR', 'rRRyyRRr', '.rRRRRr.', '..rRRr..'], { r: PAL.o1, R: PAL.o2, y: PAL.y3, W: PAL.W }, 2);
    sprites.boss_forge = pxArt(buildForgeRows(1), BOSS_PALS.forge, 2);
    sprites.boss_forge_hot = pxArt(buildForgeRows(2), BOSS_PALS.forge_hot, 2);
    sprites.boss_weaver = pxArt(buildWeaverRows(1), BOSS_PALS.weaver, 2);
    sprites.boss_weaver_hot = pxArt(buildWeaverRows(2), BOSS_PALS.weaver_hot, 2);
    sprites.glowMagenta = glowSprite(24, 'rgba(255,61,240,0.9)');
};

// ═══════════════════ 工具 ═══════════════════
const BX = () => WORKSHOP.data.bestiary;
function bxWaveOver() { const c = typeof getCassette === 'function' && getCassette(); return !!(c && c.mode === 'campaign' && c.state && c.state.timerDone); }
function bxExit(e) { if (e.active && !isAttract) stats.spawned--; e.active = false; }
function bxFireScale() { return Math.max(0.6, enemyFireScale()); }
function bxCanFire() { return !levelOverrides.noEnemyFire && !isAttract && endingState === 'none'; }
function bxLive() { return player && !player.demo && player.hp > 0 && gameState === 'PLAYING' && endingState === 'none'; }
function bxDmg(n) { return n * DIFF_CONFIG[currentDifficulty].dmgMod * endlessPressure(); }
function bxShot(x, y, a, sp, type, Cls) { enemyBullets.push(Cls ? new Cls(x, y, Math.cos(a) * sp, Math.sin(a) * sp) : new EnemyBullet(x, y, Math.cos(a) * sp, Math.sin(a) * sp, type || 'normal')); }
function bxRing(x, y, n, sp, off = 0, type = 'normal', Cls = null) { for (let i = 0; i < n; i++) bxShot(x, y, TAU / n * (i + off), sp, type, Cls); }
function bxFan(x, y, ang, n, spread, sp, type = 'normal', Cls = null) { for (let i = 0; i < n; i++) bxShot(x, y, ang + (i - (n - 1) / 2) * spread, sp, type, Cls); }
// 像素点阵圆环（护盾 / 光环 / 预警）
function bxDots(g, x, y, r, col, n, rot = 0, sq = 1) {
    g.fillStyle = col;
    for (let i = 0; i < n; i++) { const a = rot + TAU / n * i; g.fillRect(Math.round(x + Math.cos(a) * r) - 1, Math.round(y + Math.sin(a) * r * sq) - 1, 2, 2); }
}
// 按朝向旋转绘制（贴图默认机头朝下）
function bxDrawRot(ctx, e, ang) {
    const s = e.scale, w = e.w * s, h = e.h * s;
    if (e.isElite || e.isHealer || e.isBattery) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = e.isElite ? 0.55 + Math.sin(frameCount * 0.15) * 0.2 : 0.25 + Math.sin(frameCount * 0.12 + e.x) * 0.1;
        const gs = e.isElite ? sprites.glowRed : (e.isHealer ? sprites.glowGreen : sprites.glowCyan), k = e.isElite ? 1 : 0.8;
        ctx.drawImage(gs, e.x - w * k, e.y - h * k, w * k * 2, h * k * 2);
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
    ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(ang - Math.PI / 2);
    ctx.drawImage(e.flash > 0 ? flashOf(e.sprite) : e.sprite, -w / 2, -h / 2, w, h);
    ctx.restore();
}
// 横贯全屏的直线（丝线）端点
function bxAcross(x, y, ang) { const c = Math.cos(ang) * 1400, s = Math.sin(ang) * 1400; return [x - c, y - s, x + c, y + s]; }

// 护盾减伤 / 相位无形：包裹所有敌机的受伤入口（Boss 不受护盾影响）
const _bxTakeDamage = BaseEnemy.prototype.takeDamage;
BaseEnemy.prototype.takeDamage = function (amount, showText = true, isCrit = false, damageType = 'normal', raw = false) {
    if (this.intangible) return;
    if (this.aegisT >= frameCount && !this.isBoss) {
        amount *= this.isCarrier ? Math.max(BX().aegis.carrierMul ?? 0.7, 1 - BX().aegis.dr) : 1 - BX().aegis.dr;
        if (frameCount - (this._shT || 0) > 12 && !isAttract) { this._shT = frameCount; sfx('shieldHit', { x: this.x }); }
    }
    return _bxTakeDamage.call(this, amount, showText, isCrit, damageType, raw);
};

// ═══════════════════ 敌弹 ═══════════════════
// 余烬弹：熔炉系敌机的橙色弹
class EmberBullet extends EnemyBullet {
    constructor(x, y, vx, vy) { super(x, y, vx, vy, 'normal'); this.sprite = sprites.ebullet_ember; }
    drawGlow(ctx) { const s = this.r * 5 + Math.sin(this.t * 0.3) * 2; ctx.drawImage(sprites.glowOrange || sprites.glowRed, this.x - s / 2, this.y - s / 2, s, s); }
}
// 狙击针：高速细长弹，沿飞行方向绘制
class NeedleBullet extends EnemyBullet {
    constructor(x, y, vx, vy, dmg) { super(x, y, vx, vy, 'normal'); this.sprite = sprites.ebullet_needle; this.r = 3; this.hp = 4; this.nd = dmg || 16; this.ang = Math.atan2(vy, vx); }
    get damage() { return bxDmg(this.nd); }
    drawGlow(ctx) { ctx.drawImage(sprites.glowMagenta, this.x - 10, this.y - 10, 20, 20); }
    draw(ctx) { const s = this.sprite; ctx.save(); ctx.translate(this.x, this.y); ctx.rotate(this.ang - Math.PI / 2); ctx.drawImage(s, -s.width / 2, -s.height / 2); ctx.restore(); }
}
// 集束弹：落下一段后炸成一圈余烬弹；可被击落
class ClusterShell extends EnemyBullet {
    constructor(x, y, vx, vy) { super(x, y, vx, vy, 'big'); this.sprite = sprites.ebullet_shell; this.hp = 14; this.fuse = BX().bomber.fuse; }
    update() {
        super.update();
        if (!this.active || --this.fuse > 0) return;
        this.active = false;
        bxRing(this.x, this.y, BX().bomber.frags + (currentDifficulty >= 2 ? 2 : 0), 2.3, Math.random(), 'normal', EmberBullet);
        createExplosion(this.x, this.y, '#ff9a3c', 10, 'small');
        effects.push(new RingFX(this.x, this.y, 28, '#ff9a3c', 10, 2));
        sfx('flak', { x: this.x });
    }
    draw(ctx) { const s = this.fuse < 18 && this.fuse % 4 < 2 ? flashOf(this.sprite) : this.sprite; ctx.drawImage(s, this.x - s.width / 2, this.y - s.height / 2); }
}

// ═══════════════════ 战场危害 ═══════════════════
// 熔池：落地的熔渣，站在里面会持续受伤（受击无敌帧限制频率）
class MoltenPool {
    constructor(x, y, r, life, dmg) { this.x = x; this.y = y; this.r = r; this.life = life; this.dmg = dmg; this.t = 0; this.active = true; this.under = true; this.boss = true; }
    k() { return Math.max(0, Math.min(1, this.t / 12, (this.life - this.t) / 30)); }
    update() {
        if (++this.t >= this.life) { this.active = false; return; }
        if (this.k() > 0.6 && bxLive()) {
            const dx = (player.x - this.x) / this.r, dy = (player.y + player.hitOff - this.y) / (this.r * 0.72);
            if (dx * dx + dy * dy < 1) player.takeDamage(bxDmg(this.dmg), false, 'hazard');
        }
        if (this.t % 7 === 0 && particles.length < 280) particles.push(new Particle(this.x + rnd(-0.8, 0.8) * this.r, this.y + rnd(-0.5, 0.5) * this.r, Math.random() < 0.5 ? '#ff9a3c' : '#ffd23f', 0, -0.6, 16, 'pixel'));
    }
    draw(g) {
        const k = this.k(), R = this.r * (0.6 + 0.4 * Math.min(1, this.t / 12));
        g.globalAlpha = 0.9 * k;
        for (const [f, col] of [[1, '#7a2500'], [0.78, '#e0560b'], [0.45, '#ffb36b']]) {
            const rx = R * f, ry = rx * 0.72;
            g.fillStyle = col;
            for (let yy = -ry; yy < ry; yy += 2) { const hw = Math.round(rx * Math.sqrt(Math.max(0, 1 - (yy / ry) ** 2)) / 2) * 2; g.fillRect(Math.round(this.x - hw), Math.round(this.y + yy), hw * 2, 2); }
        }
        // 气泡
        g.fillStyle = '#fff3b0';
        for (let i = 0; i < 3; i++) { const a = this.t * 0.05 + i * 2.1, q = (this.t * 0.7 + i * 23) % 30; if (q < 8) g.fillRect(Math.round(this.x + Math.cos(a) * R * 0.4), Math.round(this.y + Math.sin(a) * R * 0.25), 2, 2); }
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.35 * k;
        g.drawImage(sprites.glowOrange || sprites.glowRed, this.x - R * 1.3, this.y - R, R * 2.6, R * 2);
        g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    }
    danger(out) { out.push({ c: [this.x, this.y, this.r + 10] }); }
}
// 熔渣团：抛物线飞行，落点有缩圈预警；落地生成熔池
class SlagGlob {
    constructor(x0, y0, x1, y1, T) { this.x0 = x0; this.y0 = y0; this.x1 = x1; this.y1 = y1; this.T = T; this.t = 0; this.active = true; this.under = false; this.boss = true; }
    update() {
        if (++this.t < this.T) return;
        this.active = false;
        const F = BX().forge;
        Bestiary.hazards.push(new MoltenPool(this.x1, this.y1, F.poolR, F.pool, F.poolDmg));
        createExplosion(this.x1, this.y1, '#ff9a3c', 12, 'mid');
        triggerShake(3, 4); sfx('explodeS', { x: this.x1 });
        if (currentDifficulty >= 2 && bxCanFire()) bxRing(this.x1, this.y1, 6, 1.7, Math.random(), 'normal', EmberBullet);
    }
    draw(g) {
        const k = this.t / this.T, F = BX().forge, rr = F.poolR * (1.6 - k * 0.6);
        // 落点预警
        if (k < 0.85 || frameCount % 4 < 2) bxDots(g, this.x1, this.y1, rr, `rgba(255,122,40,${0.35 + k * 0.5})`, 20, frameCount * 0.05, 0.72);
        g.fillStyle = `rgba(255,42,85,${0.3 + k * 0.4})`; g.fillRect(this.x1 - 4, this.y1 - 1, 8, 2); g.fillRect(this.x1 - 1, this.y1 - 4, 2, 8);
        // 熔渣本体
        const px = this.x0 + (this.x1 - this.x0) * k, py = this.y0 + (this.y1 - this.y0) * k - Math.sin(k * Math.PI) * 90, s = 1.6 + Math.sin(k * Math.PI) * 0.8;
        g.globalCompositeOperation = 'lighter';
        g.drawImage(sprites.glowOrange || sprites.glowRed, px - 12 * s, py - 12 * s, 24 * s, 24 * s);
        g.globalCompositeOperation = 'source-over';
        const sp = sprites.ebullet_ember;
        g.drawImage(sp, px - sp.width * s / 2, py - sp.height * s / 2, sp.width * s, sp.height * s);
    }
    danger(out) { out.push({ c: [this.x1, this.y1, BX().forge.poolR + 14] }); }
}
// 丝线：先显示虚线预警，随后化为光束；每根丝线只会命中一次
class WebStrand {
    constructor(x1, y1, x2, y2, delay = 0) {
        const Wv = BX().weaver;
        this.x1 = x1; this.y1 = y1; this.x2 = x2; this.y2 = y2; this.t = -delay; this.warn = Wv.warn; this.beam = Wv.beam;
        this.hit = false; this.active = true; this.under = false; this.boss = true;
    }
    update() {
        this.t++;
        if (this.t < this.warn) return;
        if (this.t === this.warn) { sfx('beam', { x: (this.x1 + this.x2) / 2 }); triggerShake(2, 4); }
        if (this.t >= this.warn + this.beam + 10) { this.active = false; return; }
        if (this.t < this.warn + this.beam && !this.hit && bxLive()) {
            const fm = keyState.focusActive ? Mods.focusHitMul() : 1;
            if (bxSegD(player.x, player.y + player.hitOff, this.x1, this.y1, this.x2, this.y2) < player.hitW * fm / 2 + 3) {
                this.hit = true; player.takeDamage(bxDmg(BX().weaver.strandDmg), false, 'beam');
            }
        }
    }
    draw(g) {
        if (this.t < 0) return;
        g.save();
        if (this.t < this.warn) {
            const k = this.t / this.warn, blink = this.t > this.warn - 18 && frameCount % 6 < 3;
            g.strokeStyle = `rgba(255,61,240,${0.35 + k * 0.45 + (blink ? 0.2 : 0)})`; g.lineWidth = 2;
            g.setLineDash([6, 6]); g.lineDashOffset = -frameCount * 0.8;
            g.beginPath(); g.moveTo(this.x1, this.y1); g.lineTo(this.x2, this.y2); g.stroke();
        } else {
            const left = this.warn + this.beam - this.t, a = left > 0 ? 1 : Math.max(0, 1 + left / 10);
            g.globalCompositeOperation = 'lighter';
            g.strokeStyle = `rgba(255,61,240,${0.45 * a})`; g.lineWidth = 8 + Math.sin(frameCount * 0.8) * 2;
            g.beginPath(); g.moveTo(this.x1, this.y1); g.lineTo(this.x2, this.y2); g.stroke();
            g.strokeStyle = `rgba(255,255,255,${0.9 * a})`; g.lineWidth = 2;
            g.beginPath(); g.moveTo(this.x1, this.y1); g.lineTo(this.x2, this.y2); g.stroke();
        }
        g.restore();
    }
    danger(out) { if (this.t > -12 && this.t < this.warn + this.beam) out.push({ l: [this.x1, this.y1, this.x2, this.y2, 14] }); }
}

// ═══════════════════ 新敌机 ═══════════════════
// 飞镖机：入场后短暂追踪玩家，随后锁定方向加速俯冲
class Dart extends BaseEnemy {
    constructor(x, y, abyss = false) {
        const key = abyss ? 'DartSwarm' : 'Dart', def = WORKSHOP.data.enemies[key], D = BX().dart;
        super(x, y, abyss ? sprites.dart_swarm : sprites.dart, def.hp, def.weight, abyss ? '#b45cff' : '#7d86b8');
        this.baseKey = 'dart'; this.typeKey = key; this.isAbyss = abyss; this.noVariant = abyss;
        this.speed = D.speed * (abyss ? 1.2 : 1); this.ang = Math.PI / 2; this.homeT = Math.round(D.homeT * (abyss ? 1.3 : 1));
    }
    update() {
        this.baseUpdate();
        const D = BX().dart;
        if (this.homeT > 0) {
            if (this.y > -20) {
                this.homeT--;
                const tg = aimPoint();
                if (tg && tg.y > this.y + 40) {
                    let da = Math.atan2(tg.y - this.y, tg.x - this.x) - this.ang;
                    da = Math.atan2(Math.sin(da), Math.cos(da));
                    this.ang = clamp(this.ang + clamp(da, -D.turn, D.turn), 0.35, Math.PI - 0.35);
                }
            }
        } else this.speed = Math.min(D.top * (this.isAbyss ? 1.2 : 1), this.speed + 0.12);
        this.x += Math.cos(this.ang) * this.speed; this.y += Math.sin(this.ang) * this.speed;
        if (frameCount % 3 === 0 && particles.length < 280) particles.push(new Particle(this.x - Math.cos(this.ang) * 7, this.y - Math.sin(this.ang) * 7, this.isAbyss ? '#b45cff' : '#ff9a3c', 0, 0, 10, 'pixel'));
        this.checkBounds(); this.checkPlayerCollision(false, 14);
    }
    draw(ctx) { bxDrawRot(ctx, this, this.ang); }
}
// 裂变囊：被击毁时裂成碎片四散（深渊型碎片会追击）
class Fission extends BaseEnemy {
    constructor(x, y, abyss = false) {
        const key = abyss ? 'FissionSwarm' : 'Fission', def = WORKSHOP.data.enemies[key];
        super(x, y, abyss ? sprites.fission_swarm : sprites.fission, def.hp, def.weight, abyss ? '#b45cff' : '#7d86b8');
        this.baseKey = 'fission'; this.typeKey = key; this.isAbyss = abyss; this.noVariant = abyss;
        this.speed = 0.9 + Math.random() * 0.3; this.vx = 0; this.wob = Math.random() * TAU;
    }
    update() {
        this.baseUpdate();
        this.y += this.speed; this.x += this.vx + Math.sin(this.age * 0.035 + this.wob) * 0.3;
        this.checkBounds(); this.checkPlayerCollision();
    }
    die(killedByPlayer, cause = 'normal') {
        const was = this.active;
        super.die(killedByPlayer, cause);
        if (!was || !killedByPlayer || cause === 'clear' || isAttract) return;
        const F = BX().fission, n = this.isAbyss ? F.shardsSwarm : F.shards;
        for (let i = 0; i < n; i++) {
            const a = Math.PI / 2 + (i - (n - 1) / 2) * (n > 2 ? 0.9 : 1.6) + Math.PI;
            enemies.push(new Shard(this.x + Math.cos(a) * 6, this.y, Math.cos(a) * 1.8, Math.abs(Math.sin(a)) * -0.4 + 0.6, this.isAbyss));
        }
        sfx('split', { x: this.x });
    }
}
class Shard extends BaseEnemy {
    constructor(x, y, vx, vy, hunt) {
        const def = WORKSHOP.data.enemies.Shard;
        super(x, y, hunt ? sprites.shard_swarm : sprites.shard, def.hp, def.weight, hunt ? '#b45cff' : '#7d86b8');
        this.typeKey = 'Shard'; this.noVariant = true; this.isAbyss = hunt;
        this.vx = vx; this.vy = vy; this.hunt = hunt; this.t = 0;
    }
    update() {
        this.baseUpdate();
        const H = BX().fission.hunt;
        if (++this.t > 26 && this.hunt && this.t < 26 + H) {
            const tg = aimPoint(), dx = tg.x - this.x, dy = tg.y - this.y, d = Math.hypot(dx, dy) || 1;
            this.vx += dx / d * 0.16; this.vy += dy / d * 0.16;
            const sp = Math.hypot(this.vx, this.vy); if (sp > 3.4) { this.vx *= 3.4 / sp; this.vy *= 3.4 / sp; }
        } else if (!this.hunt || this.t <= 26) { this.vx *= 0.97; this.vy += (1.8 - this.vy) * 0.04; }
        this.x += this.vx; this.y += this.vy;
        this.checkBounds(); this.checkPlayerCollision(false, 10);
    }
}
// 狙击机：瞄准线追踪 → 锁定闪烁 → 三连狙击针；两轮后撤离
class Lancer extends BaseEnemy {
    constructor(x, y) {
        const def = WORKSHOP.data.enemies.Lancer;
        super(x, y, sprites.lancer, def.hp, def.weight, '#ff3df0');
        this.typeKey = 'Lancer'; this.noVariant = true; this.noElite = true;
        this.state = 'ENTER'; this.ty = 70 + Math.random() * 60; this.timer = 0; this.cycles = 0; this.aimA = Math.PI / 2; this.shots = 0;
    }
    muzzle() { return [this.x, this.y + this.h / 2]; }
    update() {
        this.baseUpdate();
        const L = BX().lancer, [mx, my] = this.muzzle();
        if (this.state === 'ENTER') {
            this.y += 1.6;
            if (this.y >= this.ty) { this.state = 'TRACK'; this.timer = L.track; }
        } else if (this.state === 'TRACK' || this.state === 'LOCK') {
            this.x += Math.sin(this.age * 0.03) * 0.2;
            if (this.state === 'TRACK') {
                const tg = aimPoint();
                let da = Math.atan2(tg.y - my, tg.x - mx) - this.aimA; da = Math.atan2(Math.sin(da), Math.cos(da));
                this.aimA += clamp(da, -0.06, 0.06);
            }
            if (--this.timer <= 0) {
                if (this.state === 'TRACK') { this.state = 'LOCK'; this.timer = L.lock; if (!isAttract) sfx('enemyCharge', { x: this.x }); }
                else { this.state = 'FIRE'; this.timer = 0; this.shots = L.shots; }
            }
        } else if (this.state === 'FIRE') {
            if (this.timer-- <= 0) {
                if (this.shots-- > 0 && bxCanFire()) { enemyBullets.push(new NeedleBullet(mx, my, Math.cos(this.aimA) * L.speed, Math.sin(this.aimA) * L.speed, L.dmg)); sfx('rail', { x: this.x }); }
                this.timer = 5;
                if (this.shots <= 0) { this.state = 'REST'; this.timer = Math.round(L.rest * bxFireScale()); this.cycles++; }
            }
        } else if (this.state === 'REST') {
            if (--this.timer <= 0) { if (this.cycles >= L.cycles) this.state = 'LEAVE'; else { this.state = 'TRACK'; this.timer = L.track; } }
        } else if (this.state === 'LEAVE') {
            this.y -= 2.2;
            if (this.y < -60) { bxExit(this); return; }
        }
        if (this.state !== 'LEAVE') this.checkBounds();
        this.checkPlayerCollision();
    }
    draw(ctx) {
        if ((this.state === 'TRACK' || this.state === 'LOCK') && !isAttract && endingState === 'none') {
            const [mx, my] = this.muzzle(), lock = this.state === 'LOCK', L = BX().lancer;
            const k = lock ? 1 : 1 - this.timer / L.track;
            ctx.save();
            ctx.strokeStyle = lock ? `rgba(255,61,240,${frameCount % 6 < 3 ? 0.95 : 0.5})` : `rgba(255,61,240,${0.15 + k * 0.35})`;
            ctx.lineWidth = lock ? 2 : 1; if (!lock) { ctx.setLineDash([4, 6]); ctx.lineDashOffset = -frameCount; }
            ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + Math.cos(this.aimA) * 1000, my + Math.sin(this.aimA) * 1000); ctx.stroke();
            ctx.restore();
            ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.4 + k * 0.5;
            ctx.drawImage(sprites.glowMagenta, mx - 8, my - 8, 16, 16);
            ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
        }
        super.draw(ctx);
    }
    danger(out) {
        if (this.state !== 'TRACK' && this.state !== 'LOCK' && this.state !== 'FIRE') return;
        const [mx, my] = this.muzzle();
        out.push({ l: [mx, my, mx + Math.cos(this.aimA) * 1000, my + Math.sin(this.aimA) * 1000, 12], ray: true });
    }
}
// 布雷机：横穿屏幕上半部，沿途投下延时雷
class Layer extends BaseEnemy {
    constructor(x, y, side) {
        const def = WORKSHOP.data.enemies.Layer;
        super(x, y, sprites.layer, def.hp, def.weight, '#ff9a3c');
        this.typeKey = 'Layer'; this.noVariant = true; this.noElite = true;
        this.dir = side === 'right' ? -1 : 1; this.x = this.dir > 0 ? -30 : width + 30; this.speed = 1.5; this.dropT = Math.round(24 * bxFireScale());
    }
    update() {
        this.baseUpdate();
        this.x += this.dir * this.speed; this.y += Math.sin(this.age * 0.05) * 0.4;
        if (this.x > 16 && this.x < width - 16 && bxCanFire() && --this.dropT <= 0) {
            enemies.push(new SpaceMine(this.x, this.y + 10)); this.dropT = Math.round(BX().layer.every * bxFireScale());
        }
        if ((this.dir > 0 && this.x > width + 40) || (this.dir < 0 && this.x < -40)) { bxExit(this); return; }
        this.checkPlayerCollision();
    }
}
// 延时雷：到时或被靠近时引爆成一圈弹幕；被击毁视为拆除（不给奖励、不计入击杀统计）
class SpaceMine extends BaseEnemy {
    constructor(x, y) {
        const def = WORKSHOP.data.enemies.Mine;
        super(x, y, sprites.mine, def.hp, def.weight, '#ff9a3c');
        this.typeKey = 'Mine'; this.noVariant = true; this.isMine = true; this.isDecor = true;
        this.t = 0; this.fuse = -1;
        if (!isAttract) stats.spawned--;
    }
    update() {
        this.age++; if (this.flash > 0) this.flash--;
        const M = BX().layer;
        this.t++; this.y += 0.35;
        if (this.fuse < 0) {
            const near = player && !player.demo && Math.hypot(player.x - this.x, player.y - this.y) < M.trigR;
            if ((this.t > M.armT && near) || this.t > M.fuse) { this.fuse = 24; if (!isAttract) sfx('mine', { x: this.x }); }
        } else if (--this.fuse <= 0) { this.detonate(); return; }
        if (this.y > height + 20) this.active = false;
    }
    detonate() {
        this.active = false;
        if (!bxCanFire()) return;
        const M = BX().layer;
        bxRing(this.x, this.y, M.ring + (currentDifficulty >= 2 ? 2 : 0), M.speed, Math.random());
        createExplosion(this.x, this.y, '#ff9a3c', 10, 'small');
        effects.push(new RingFX(this.x, this.y, 30, '#ff2a55', 10, 2));
        sfx('explodeS', { x: this.x });
    }
    takeDamage(amount) {
        if (!this.active) return;
        this.hp -= amount; this.flash = 3;
        if (this.hp > 0) return;
        this.active = false;
        createExplosion(this.x, this.y, '#7d86b8', 6, 'small');
        if (!isAttract) pushFloatingText(this.x, this.y - 10, 'DEFUSED', '#9fb3c8', false, false, '', 6);
    }
    // 被清屏 / 碾碎时直接消失：地雷从不触发击杀事件（不给算力、不计连击）
    die() { if (!this.active) return; this.active = false; createExplosion(this.x, this.y, '#7d86b8', 6, 'small'); }
    draw(ctx) {
        const armed = this.t > BX().layer.armT, hot = this.fuse >= 0 ? frameCount % 4 < 2 : (armed && this.t % 30 < 6);
        const s = hot ? sprites.mine_hot : sprites.mine;
        ctx.drawImage(this.flash > 0 ? flashOf(s) : s, this.x - s.width / 2, this.y - s.height / 2);
        if (this.fuse >= 0) bxDots(ctx, this.x, this.y, 10 + (24 - this.fuse) * 0.8, 'rgba(255,42,85,0.7)', 12, frameCount * 0.1);
    }
    danger(out) { out.push({ c: [this.x, this.y, this.fuse >= 0 ? 40 : BX().layer.trigR] }); }
}
// 修复机：周期性为范围内血量最低的友军回血
class Mender extends BaseEnemy {
    constructor(x, y) {
        const def = WORKSHOP.data.enemies.Mender;
        super(x, y, sprites.mender, def.hp, def.weight, '#2de0c8');
        this.typeKey = 'Mender'; this.noVariant = true; this.noElite = true;
        this.ty = 70 + Math.random() * 90; this.healT = Math.round(60 * bxFireScale()); this.beam = null; this.vx = (Math.random() < 0.5 ? -1 : 1) * 0.5; this.hover = 0;
    }
    update() {
        this.baseUpdate();
        if (this.leaving) { this.y -= 1.4; if (this.y < -50) { bxExit(this); return; } }
        else if (this.y < this.ty) this.y += 1.2;
        else {
            this.x += this.vx; if (this.x < 30 || this.x > width - 30) this.vx *= -1; this.y += 0.12;
            if (++this.hover > BX().mender.stay || bxWaveOver()) this.leaving = true;
        }
        if (!this.leaving && --this.healT <= 0 && !isAttract) {
            const M = BX().mender, r2 = M.r * M.r;
            let best = null, bv = 0.98;
            for (const e of enemies) {
                if (e === this || !e.active || e.hp <= 0 || e.isBoss || e.isMine || e instanceof Mender || (e._healLock || 0) > frameCount) continue;
                if ((e.x - this.x) ** 2 + (e.y - this.y) ** 2 > r2) continue;
                const k = e.hp / e.maxHp; if (k < bv) { bv = k; best = e; }
            }
            if (best) {
                const mini = best.isCarrier || (WORKSHOP.data.enemies[best.typeKey] || {}).role === 'miniboss';
                const amt = Math.min(best.maxHp * M.heal * (mini ? 0.5 : 1), this.maxHp * M.cap, best.maxHp - best.hp);
                best.hp += amt; best._healLock = frameCount + M.lock; this.beam = { tg: best, t: 20 };
                sfx('heal', { x: this.x });
                if (config.dmgText) pushFloatingText(best.x, best.y - 12, Math.round(amt), '#2de0c8', false, false, '+', 7);
            }
            this.healT = Math.round(M.every * bxFireScale());
        }
        if (this.beam && --this.beam.t <= 0) this.beam = null;
        if (!this.leaving) this.checkBounds();
        this.checkPlayerCollision();
    }
    draw(ctx) {
        const M = BX().mender;
        ctx.globalAlpha = 0.35; bxDots(ctx, this.x, this.y, M.r, '#2de0c8', 40, frameCount * 0.004); ctx.globalAlpha = 1;
        const b = this.beam;
        if (b && b.tg.active) {
            const a = b.t / 20;
            ctx.save(); ctx.globalCompositeOperation = 'lighter';
            ctx.strokeStyle = `rgba(45,224,200,${0.7 * a})`; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.moveTo(this.x, this.y); ctx.lineTo(b.tg.x, b.tg.y); ctx.stroke();
            ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(this.x, this.y); ctx.lineTo(b.tg.x, b.tg.y); ctx.stroke();
            ctx.globalAlpha = a; ctx.drawImage(sprites.glowGreen, b.tg.x - 16, b.tg.y - 16, 32, 32);
            ctx.restore();
        }
        super.draw(ctx);
    }
}
// 盾卫：护盾范围内的友军（不含 Boss 与其他盾卫）受到的伤害大幅降低
class Aegis extends BaseEnemy {
    constructor(x, y) {
        const def = WORKSHOP.data.enemies.Aegis;
        super(x, y, sprites.aegis, def.hp, def.weight, '#6fb7ff');
        this.typeKey = 'Aegis'; this.noVariant = true; this.noElite = true;
        this.ty = 60 + Math.random() * 70; this.vx = (Math.random() < 0.5 ? -1 : 1) * 0.4; this.hover = 0;
    }
    update() {
        this.baseUpdate();
        const A = BX().aegis, r2 = A.r * A.r;
        if (this.leaving) { this.y -= 1.4; if (this.y < -50) { bxExit(this); return; } }
        else if (this.y < this.ty) this.y += 1.1;
        else {
            this.x += this.vx; if (this.x < 40 || this.x > width - 40) this.vx *= -1; this.y += 0.1;
            if (++this.hover > A.stay || bxWaveOver()) this.leaving = true;
        }
        if (!this.leaving) for (const e of enemies) if (e !== this && e.active && !e.isBoss && !(e instanceof Aegis) && (e.x - this.x) ** 2 + (e.y - this.y) ** 2 < r2) e.aegisT = frameCount + 4;
        if (!this.leaving) this.checkBounds();
        this.checkPlayerCollision();
    }
    draw(ctx) {
        const A = BX().aegis;
        ctx.globalAlpha = 0.5 + Math.sin(frameCount * 0.1) * 0.15;
        bxDots(ctx, this.x, this.y, A.r, '#6fb7ff', 36, -frameCount * 0.01);
        ctx.globalAlpha = 0.18; bxDots(ctx, this.x, this.y, A.r - 4, '#d2e8ff', 36, frameCount * 0.01);
        ctx.globalAlpha = 1;
        super.draw(ctx);
    }
}
// 幽灵机：显形射击 → 淡出（无形）→ 闪现到别处 → 淡入；三次闪现后离场
class Phantom extends BaseEnemy {
    constructor(x, y) {
        const def = WORKSHOP.data.enemies.Phantom;
        super(x, y, sprites.phantom, def.hp, def.weight, '#e4e8ff');
        this.typeKey = 'Phantom'; this.noVariant = true; this.noElite = true;
        this.state = 'ENTER'; this.ty = 80 + Math.random() * 120; this.timer = 0; this.alpha = 1; this.fired = false; this.cycles = 0; this.shown = 0;
    }
    showT() { this.shown = Math.round(BX().phantom.visible * Math.max(0.75, enemyFireScale())); return this.shown; }
    update() {
        this.baseUpdate();
        const P = BX().phantom;
        if (this.state === 'ENTER') {
            this.y += 1.4;
            if (this.y >= this.ty) { this.state = 'SHOW'; this.timer = this.showT(); this.fired = false; }
        } else if (this.state === 'SHOW') {
            this.x += Math.sin(this.age * 0.05) * 0.4;
            if (!this.fired && this.timer < this.shown - 50 && bxCanFire()) {
                this.fired = true;
                const tg = aimPoint();
                bxFan(this.x, this.y + 8, Math.atan2(tg.y - this.y, tg.x - this.x), P.shots + (currentDifficulty >= 2 ? 2 : 0), 0.2, 3.0);
                sfx('enemyShot', { x: this.x });
            }
            if (--this.timer <= 0) { this.state = 'OUT'; this.timer = P.fade; this.intangible = true; if (!isAttract) sfx('cloak', { x: this.x }); }
        } else if (this.state === 'OUT') {
            this.alpha = Math.max(0, --this.timer / P.fade);
            if (this.timer <= 0) {
                if (++this.cycles >= P.cycles) { bxExit(this); return; }
                const top = Math.max(70, Math.min(height * 0.45, (player ? player.y : height) - 180));
                let nx = this.x, tries = 0;
                while (Math.abs(nx - this.x) < 90 && tries++ < 8) nx = rnd(40, width - 40);
                this.x = nx; this.y = rnd(60, top);
                this.state = 'IN'; this.timer = P.fade;
            }
        } else if (this.state === 'IN') {
            this.alpha = 1 - Math.max(0, --this.timer) / P.fade;
            if (this.timer <= 0) { this.state = 'SHOW'; this.timer = this.showT(); this.fired = false; this.intangible = false; this.alpha = 1; }
        }
        this.checkBounds();
        if (!this.intangible) this.checkPlayerCollision();
    }
    draw(ctx) {
        const a = this.alpha, s = this.sprite;
        if (a <= 0.02) return;
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.25 * a;
        ctx.drawImage(sprites.glowMagenta, this.x - this.w, this.y - this.h, this.w * 2, this.h * 2);
        ctx.globalCompositeOperation = 'source-over';
        // 淡入淡出时扫描线闪烁
        if (a < 1) {
            for (let y = 0; y < s.height; y += 2) {
                if ((y + frameCount) % 4 < 2) continue;
                ctx.globalAlpha = a; ctx.drawImage(s, 0, y, s.width, 2, this.x - s.width / 2 + (Math.random() - 0.5) * 4 * (1 - a), this.y - s.height / 2 + y, s.width, 2);
            }
        } else { ctx.globalAlpha = 1; ctx.drawImage(this.flash > 0 ? flashOf(s) : s, this.x - s.width / 2, this.y - s.height / 2); }
        ctx.globalAlpha = 1;
    }
}
// 轰炸机：缓慢下压，周期性投下集束弹
class Bomber extends BaseEnemy {
    constructor(x, y) {
        const def = WORKSHOP.data.enemies.Bomber;
        super(x, y, sprites.bomber, def.hp, def.weight, '#ff2a55');
        this.typeKey = 'Bomber'; this.noVariant = true; this.noElite = true;
        this.speed = BX().bomber.speed; this.dropT = Math.round(50 * bxFireScale()); this.bay = 0;
    }
    update() {
        this.baseUpdate();
        this.y += this.y > height * 0.6 ? Math.max(BX().bomber.exit, this.speed) : this.speed; this.x += Math.sin(this.age * 0.02) * 0.3;
        if (this.y > 20 && this.y < height * 0.6 && bxCanFire() && --this.dropT <= 0) {
            const tg = aimPoint();
            enemyBullets.push(new ClusterShell(this.x, this.y + 12, clamp((tg.x - this.x) / 90, -1.2, 1.2), 1.9));
            this.dropT = Math.round(BX().bomber.every * bxFireScale()); this.bay = 14;
            sfx('launch', { x: this.x });
        }
        if (this.bay > 0) this.bay--;
        this.checkBounds(); this.checkPlayerCollision();
    }
    draw(ctx) {
        super.draw(ctx);
        if (this.bay > 0) {
            ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = this.bay / 14;
            ctx.drawImage(sprites.glowOrange || sprites.glowRed, this.x - 12, this.y + 2, 24, 24);
            ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
        }
    }
}
// 航母：坐镇上空放出飞镖机、两舷扇射；半血时舱体破裂爆发；一段时间后撤离
class Carrier extends BaseEnemy {
    constructor(x, y) {
        const def = WORKSHOP.data.enemies.Carrier;
        super(x, y, sprites.carrier, def.hp, def.weight, '#ffd23f');
        this.typeKey = 'Carrier'; this.noVariant = true; this.noElite = true; this.isCarrier = true;
        this.state = 'ENTER'; this.ty = 140 + Math.random() * 24; this.launchT = Math.round(80 * bxFireScale()); this.fanT = Math.round(120 * bxFireScale()); this.breached = false; this.vx = 0.35; this.hatch = 0;
    }
    launch(n) {
        for (let i = 0; i < n; i++) {
            const d = new Dart(this.x + (i - (n - 1) / 2) * 16, this.y + this.h * 0.35, currentDifficulty >= 3);
            d.ang = Math.PI / 2 + (i - (n - 1) / 2) * 0.35;
            // 舰载机：不出补给变种、只给少量算力（算力集中在航母本体）
            d.noVariant = true; d.noElite = true; d.ptw = BX().carrier.dartPtw; d.mother = this;
            enemies.push(d);
        }
        this.hatch = 16; sfx('launch', { x: this.x });
    }
    update() {
        this.baseUpdate();
        const C = BX().carrier;
        if (this.state === 'ENTER') { this.y += 0.9; if (this.y >= this.ty) this.state = 'HOLD'; }
        else if (this.state === 'HOLD') {
            this.x += this.vx; if (this.x < 70 || this.x > width - 70) this.vx *= -1;
            this.y += (this.ty + Math.sin(this.age * 0.02) * 6 - this.y) * 0.05;
            if (bxCanFire()) {
                if (--this.launchT <= 0) {
                    const mine = enemies.reduce((n, e) => n + (e.active && e.mother === this ? 1 : 0), 0);
                    if (this.age < C.life * 0.75 && mine < (C.maxDarts || 6)) this.launch(2);
                    this.launchT = Math.round(C.launch * bxFireScale());
                }
                if (--this.fanT <= 0) {
                    const tg = aimPoint();
                    for (const s of [-1, 1]) { const gx = this.x + s * this.w * 0.36, gy = this.y + 8; bxFan(gx, gy, Math.atan2(tg.y - gy, tg.x - gx), 3 + (currentDifficulty >= 2 ? 2 : 0), 0.16, 2.8); }
                    this.fanT = Math.round(C.fan * bxFireScale()); sfx('enemyShot', { x: this.x });
                }
                if (!this.breached && this.hp < this.maxHp * 0.5) {
                    this.breached = true;
                    bxRing(this.x, this.y, 16 + (currentDifficulty >= 2 ? 4 : 0), 2.4, Math.random());
                    this.launch(2); triggerShake(8, 12); sfx('explodeL', { x: this.x });
                    createExplosion(this.x, this.y, '#ffd23f', 24, 'big');
                }
            }
            if (this.age > C.life || bxWaveOver()) this.state = 'LEAVE';
        } else { this.y -= 1.2; if (this.y < -80) { bxExit(this); return; } }
        if (this.hatch > 0) this.hatch--;
        // 接触伤害（航母本身不会因撞击坠毁）
        if (bxLive() && Math.abs(this.x - player.x) < this.w * 0.42 + player.w * 0.3 && Math.abs(this.y - player.y) < this.h * 0.4 + player.h * 0.3) player.takeDamage(bxDmg(C.ram), false, 'collision');
    }
    draw(ctx) {
        super.draw(ctx);
        // 舷灯与机库口
        ctx.globalCompositeOperation = 'lighter';
        const blink = frameCount % 40 < 20;
        ctx.globalAlpha = blink ? 0.9 : 0.35;
        ctx.drawImage(sprites.glowGold, this.x - this.w * 0.42 - 6, this.y - 6, 12, 12);
        ctx.globalAlpha = blink ? 0.35 : 0.9;
        ctx.drawImage(sprites.glowGold, this.x + this.w * 0.42 - 6, this.y - 6, 12, 12);
        if (this.hatch > 0) { ctx.globalAlpha = this.hatch / 16; ctx.drawImage(sprites.glowOrange || sprites.glowGold, this.x - 18, this.y + this.h * 0.2, 36, 30); }
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
}

// ═══════════════════ Boss：熔炉巨像 ═══════════════════
// 招牌：熔渣抛射（熔池封走位）、余烬墙（蜿蜒缺口）、熔炉喷吐（扇面扫射，缺口角度固定）
class BossForge extends BossScrapDominator {
    variant(tier) {
        return {
            sprite: sprites.boss_forge, phase2: sprites.boss_forge_hot, hpMul: BX().forge.hpMul, cdMul: 1,
            name: tier > 1 ? `熔炉巨像 MK.${tier}` : '熔炉巨像', sub: 'FORGE COLOSSUS · CORE MELTDOWN', short: '巨像', en: 'COLOSSUS',
            particle: '#ff9a3c', pal: { node: ['glowOrange', 'glowRed'], core: ['glowGold', 'glowRed'], dot: ['#ff9a3c', '#ff2a55'], n: 6 }
        };
    }
    attackTable(ph) {
        const t = {
            1: [['F_SLAG', 0.26], ['F_WALL', 0.22], ['AIMED', 0.2], ['RING', 0.17], ['CHARGE', 0.15]],
            2: [['F_SLAG', 0.2], ['F_WALL', 0.18], ['F_FURNACE', 0.2], ['SPIRAL', 0.14], ['AIMED', 0.14], ['CHARGE', 0.14]],
            3: [['F_FURNACE', 0.2], ['F_SLAG', 0.18], ['F_WALL', 0.16], ['RUSH', 0.16], ['CHARGE', 0.14], ['SPIRAL', 0.16]],
            4: [['F_FURNACE', 0.22], ['RAIN', 0.18], ['F_SLAG', 0.16], ['F_WALL', 0.16], ['RUSH', 0.14], ['CHARGE', 0.14]]
        }[Math.min(4, ph)];
        if (!this.afterWall) return t;
        // 余烬墙还在下落：不接冲锋 / 横扫 / 熔渣 / 第二道墙，避免逼玩家离开缺口
        const f = t.filter(([n]) => n !== 'CHARGE' && n !== 'RUSH' && n !== 'F_WALL' && n !== 'F_SLAG'), sum = f.reduce((a, [, w]) => a + w, 0);
        return f.map(([n, w]) => [n, w / sum]);
    }
    startAttack(pick) {
        this.afterWall = pick === 'F_WALL';
        const F = BX().forge, tg = aimPoint();
        if (pick === 'F_SLAG') { this.state = pick; this.timer = 0; this.slagLeft = 3 + (currentDifficulty >= 2 ? 1 : 0) + (this.phase >= 3 ? 1 : 0); return; }
        if (pick === 'F_WALL') { this.state = pick; this.timer = 0; this.wallRow = 0; this.gapX = clamp(tg.x, 60, width - 60); this.wallRows = F.wallRows + (this.phase >= 3 ? 2 : 0); sfx('warning'); return; }
        if (pick === 'F_FURNACE') { this.state = pick; this.timer = 0; this.sweepDir = tg.x < this.x ? 1 : -1; sfx('bossCharge'); return; }
        super.startAttack(pick);
    }
    bob() { this.x += (clamp(this.x, 90, width - 90) - this.x) * 0.05; this.y += (this.anchorY + Math.sin(this.age * 0.03) * 6 - this.y) * 0.08; }
    // 熔炉喷吐：前 24 帧蓄力，之后 90 帧扇面 120° 扫射；每 6 帧开关一次，缺口角度固定
    furnaceAngle(f) { const k = f / 90, A0 = Math.PI / 6, A1 = Math.PI * 5 / 6; return this.sweepDir > 0 ? A0 + (A1 - A0) * k : A1 - (A1 - A0) * k; }
    updateVariant(tg, noFire) {
        const F = BX().forge;
        if (this.state === 'F_SLAG') {
            this.bob(); this.timer++;
            if (this.timer % 22 === 1 && this.slagLeft > 0 && !noFire) {
                this.slagLeft--;
                const first = this.timer === 1;
                const tx = clamp(tg.x + (first ? 0 : rnd(-90, 90)), 30, width - 30), ty = clamp(tg.y + (first ? 0 : rnd(-70, 50)), height * 0.4, height - 50);
                Bestiary.hazards.push(new SlagGlob(this.x + rnd(-20, 20), this.y + 20, tx, ty, 50));
                sfx('launch', { x: this.x });
            }
            if ((this.slagLeft <= 0 || noFire) && this.timer > 70) this.rest(80);
        } else if (this.state === 'F_WALL') {
            this.bob(); this.timer++;
            if (this.timer % 16 === 1 && this.wallRow < this.wallRows && !noFire) {
                const gap = F.wallGap - (currentDifficulty >= 2 ? 6 : 0);
                if (this.wallRow > 0) this.gapX = clamp(this.gapX + (Math.random() < 0.5 ? -1 : 1) * rnd(20, 36), gap / 2 + 12, width - gap / 2 - 12);
                for (let x = 9; x < width; x += 18) if (Math.abs(x - this.gapX) >= gap / 2) enemyBullets.push(new EmberBullet(x, this.y + 34, 0, 1.9));
                this.wallRow++; sfx('enemyShot', { x: this.x });
            }
            if (this.timer > this.wallRows * 16 + 30) this.rest(150);
        } else if (this.state === 'F_FURNACE') {
            this.y += (this.anchorY - this.y) * 0.08; this.timer++;
            const f = this.timer - 24;
            if (f < 0) {
                if (particles.length < 300) particles.push(new Particle(this.x + rnd(-14, 14), this.y + 24, Math.random() < 0.5 ? '#ff9a3c' : '#ffd23f', rnd(-1, 1), rnd(-2, 0), 14, 'spark'));
            } else if (f <= 90) {
                if (f === 0) sfx('flame', { x: this.x });
                if (Math.floor(f / 6) % 2 === 0 && !noFire) {
                    const a = this.furnaceAngle(f), mx = this.x, my = this.y + 24;
                    enemyBullets.push(new EmberBullet(mx, my, Math.cos(a) * 3, Math.sin(a) * 3));
                    if (this.phase >= 4) enemyBullets.push(new EmberBullet(mx, my, Math.cos(Math.PI - a) * 3, Math.sin(Math.PI - a) * 3));
                }
                if (f % 24 === 12) sfx('flame', { x: this.x });
            } else this.rest(90);
        }
    }
    drawVariant(ctx) {
        if (this.state !== 'F_FURNACE' || endingState !== 'none' || this.timer > 24 + 90) return;
        // 预警：亮扇区 = 会喷火的角度，暗缝 = 安全缝
        const mx = this.x, my = this.y + 24, R = 900, charge = this.timer < 24;
        ctx.save();
        for (let j = 0; j < 15; j += 2) {
            const a0 = this.furnaceAngle(j * 6), a1 = this.furnaceAngle(j * 6 + 6);
            ctx.fillStyle = `rgba(255,42,85,${charge ? 0.12 + (this.timer / 24) * 0.18 : 0.16})`;
            ctx.strokeStyle = 'rgba(255,42,85,0.55)'; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + Math.cos(a0) * R, my + Math.sin(a0) * R); ctx.lineTo(mx + Math.cos(a1) * R, my + Math.sin(a1) * R); ctx.closePath(); ctx.fill(); ctx.stroke();
            if (this.phase >= 4) {
                ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + Math.cos(Math.PI - a0) * R, my + Math.sin(Math.PI - a0) * R); ctx.lineTo(mx + Math.cos(Math.PI - a1) * R, my + Math.sin(Math.PI - a1) * R); ctx.closePath(); ctx.fill();
            }
        }
        ctx.restore();
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = charge ? this.timer / 24 : 0.8;
        ctx.drawImage(sprites.glowOrange || sprites.glowGold, mx - 22, my - 16, 44, 32);
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
    lockPhase() { if (this.locked) return; super.lockPhase(); Bestiary.clearBoss(); }
    signature(n) {
        if (n === 2) {
            // 熔渣暴雨：6 团熔渣落在玩家周围（避开玩家），外加一圈慢速余烬
            const tg = aimPoint();
            for (let i = 0; i < 6; i++) {
                let tx = 0, ty = 0, tries = 0;
                do { tx = rnd(40, width - 40); ty = rnd(height * 0.45, height - 60); } while (Math.hypot(tx - tg.x, ty - tg.y) < 90 && ++tries < 12);
                pendingFX.push({ at: frameCount + i * 6, fn: () => { if (this.active && this.hp > 0) Bestiary.hazards.push(new SlagGlob(this.x, this.y + 20, tx, ty, 54)); } });
            }
            bxRing(this.x, this.y, 16, 1.6, 0, 'normal', EmberBullet);
        } else if (n === 3) {
            // 熔毁：两架轰炸机护航 + 追踪弹
            for (const s of [-1, 1]) window.spawnEnemyByType('Bomber', width / 2 + s * 110, { y: this.y - 10, hpMod: 0.6 });
            bxRing(this.x, this.y, 10, 2.2, 0, 'homing');
        } else if (n === 4) {
            for (let k = 0; k < 3; k++) pendingFX.push({ at: frameCount + k * 12, fn: () => { if (this.active && this.hp > 0) bxRing(this.x, this.y, 16, 1.8 + k * 0.45, k * 0.33, 'normal', EmberBullet); } });
            this.afterShift = 'F_FURNACE';
        }
    }
}

// ═══════════════════ Boss：织网女王 ═══════════════════
// 招牌：丝线网（先预警后成束）、狙击针、闪现、孵化飞镖
class BossWeaver extends BossScrapDominator {
    variant(tier) {
        return {
            sprite: sprites.boss_weaver, phase2: sprites.boss_weaver_hot, hpMul: BX().weaver.hpMul, cdMul: 1,
            name: tier > 1 ? `织网女王 MK.${tier}` : '织网女王', sub: 'WEAVER QUEEN · SILENT WEB', short: '女王', en: 'WEAVER',
            particle: '#ff3df0', pal: { node: ['glowMagenta', 'glowRed'], core: ['glowViolet', 'glowRed'], dot: ['#ff3df0', '#ff2a55'], n: 8 }
        };
    }
    attackTable(ph) {
        return {
            1: [['W_WEB', 0.26], ['W_NEEDLES', 0.2], ['AIMED', 0.18], ['RING', 0.16], ['W_BROOD', 0.12], ['W_BLINK', 0.08]],
            2: [['W_WEB', 0.24], ['W_NEEDLES', 0.18], ['W_BLINK', 0.14], ['SPIRAL', 0.16], ['W_BROOD', 0.1], ['LASER', 0.1], ['AIMED', 0.08]],
            3: [['W_WEB', 0.26], ['W_NEEDLES', 0.16], ['W_BLINK', 0.16], ['SPIRAL', 0.14], ['W_BROOD', 0.12], ['LASER', 0.08], ['RING', 0.08]],
            4: [['W_WEB', 0.28], ['W_BLINK', 0.16], ['W_NEEDLES', 0.14], ['RAIN', 0.14], ['SPIRAL', 0.14], ['W_BROOD', 0.08], ['LASER', 0.06]]
        }[Math.min(4, ph)];
    }
    startAttack(pick) {
        if (pick === 'W_WEB') { this.state = pick; this.timer = 0; this.webSets = this.phase >= 3 ? 2 : 1; this.castWeb(0); return; }
        if (pick === 'W_NEEDLES') {
            this.state = pick; this.timer = 0;
            const n = 4 + (this.phase >= 3 ? 2 : 0), tg = aimPoint(), base = Math.atan2(tg.y - this.y, tg.x - this.x);
            this.needles = []; for (let i = 0; i < n; i++) this.needles.push({ off: (i - (n - 1) / 2) * 0.24, a: base + (i - (n - 1) / 2) * 0.24 });
            return;
        }
        if (pick === 'W_BLINK') { this.state = pick; this.timer = 0; this.immune = 22; this.noContact = true; if (!isAttract) sfx('cloak', { x: this.x }); return; }
        if (pick === 'W_BROOD') { this.state = pick; this.timer = 30; return; }
        super.startAttack(pick);
    }
    strand(x, y, ang, delay = 0) { const [a, b, c, d] = bxAcross(x, y, ang); Bestiary.hazards.push(new WebStrand(a, b, c, d, delay)); }
    castWeb(set, delay = 0) {
        const tg = aimPoint(), kind = pick(['fan', 'grid', 'cross']);
        if (kind === 'fan') {
            const n = 5 + (this.phase >= 2 ? 1 : 0), base = Math.PI / 2 + rnd(-0.15, 0.15);
            for (let i = 0; i < n; i++) this.strand(this.x, this.y, base + (i - (n - 1) / 2) * 0.32, delay);
        } else if (kind === 'grid') {
            const ox = rnd(-30, 30);
            for (let i = 1; i <= 3; i++) this.strand(width * i / 4 + ox, 0, Math.PI / 2, delay);
            const cy = clamp(tg.y, height * 0.35 + 60, height - 100);
            for (const s of [-1, 1]) this.strand(0, cy + s * rnd(40, 60), 0, delay);
        } else {
            for (const a of [Math.PI / 4, Math.PI * 3 / 4]) this.strand(tg.x, tg.y, a, delay);
        }
    }
    brood() {
        const n = 4;
        for (let i = 0; i < n; i++) {
            const d = new Dart(this.x + (i - (n - 1) / 2) * 18, this.y + 30, currentDifficulty >= 3);
            d.ang = Math.PI / 2 + (i - (n - 1) / 2) * 0.3; d.isBossMinion = true;
            enemies.push(d);
        }
        sfx('spawn', { x: this.x });
    }
    updateVariant(tg, noFire) {
        const Wv = BX().weaver;
        if (this.state === 'W_WEB') {
            this.y += (this.anchorY + Math.sin(this.age * 0.03) * 6 - this.y) * 0.08; this.timer++;
            if (this.timer === 40 && this.webSets > 1 && !noFire) this.castWeb(1, 0);
            if (this.phase >= 2 && this.timer === 30 && !noFire) bxFan(this.x, this.y + 20, Math.atan2(tg.y - this.y, tg.x - this.x), 3, 0.22, 3.0);
            if (this.timer > Wv.warn + Wv.beam + (this.webSets - 1) * 40 + 10) this.rest(70);
        } else if (this.state === 'W_NEEDLES') {
            this.timer++;
            const T = 50, Lk = 20;
            if (this.timer < T) { const base = Math.atan2(tg.y - this.y, tg.x - this.x); for (const nd of this.needles) nd.a += (base + nd.off - nd.a) * 0.15; }
            else if (this.timer === T) sfx('enemyCharge', { x: this.x });
            if ((this.timer === T + Lk || this.timer === T + Lk + 6) && !noFire) {
                for (const nd of this.needles) enemyBullets.push(new NeedleBullet(this.x, this.y + 20, Math.cos(nd.a) * 8, Math.sin(nd.a) * 8, Wv.needleDmg));
                sfx('rail', { x: this.x });
            }
            if (this.timer > T + Lk + 14) { this.needles = null; this.rest(80); }
        } else if (this.state === 'W_BLINK') {
            this.timer++;
            if (this.timer <= 20) this.alpha = 1 - this.timer / 20;
            else if (this.timer === 21) {
                let nx = this.x, tries = 0;
                while (Math.abs(nx - this.x) < 120 && tries++ < 10) nx = rnd(80, width - 80);
                this.x = nx; this.targetX = nx;
            } else if (this.timer <= 41) this.alpha = (this.timer - 21) / 20;
            else {
                this.alpha = 1; this.noContact = false;
                if (!noFire) {
                    bxRing(this.x, this.y, 18, 2.4, Math.random());
                    if (this.phase >= 3) bxRing(this.x, this.y, 6, 2, 0.5, 'homing');
                }
                effects.push(new RingFX(this.x, this.y, 80, '#ff3df0', 16, 3));
                this.rest(70);
            }
        } else if (this.state === 'W_BROOD') {
            if (--this.timer === 0) {
                if (!noFire) { this.brood(); if (this.phase >= 3) window.spawnEnemyByType('Phantom', clamp(this.x + rnd(-80, 80), 40, width - 40), { y: this.y + 20 }); }
                this.rest(80);
            }
        }
    }
    beginShift() { this.alpha = 1; this.noContact = false; this.needles = null; super.beginShift(); }
    lockPhase() { if (this.locked) return; super.lockPhase(); Bestiary.clearBoss(); }
    drawWarn(ctx) {
        super.drawWarn(ctx);
        if (this.state !== 'W_NEEDLES' || !this.needles || endingState !== 'none') return;
        const lock = this.timer >= 50, k = Math.min(1, this.timer / 50);
        ctx.save();
        ctx.strokeStyle = lock ? `rgba(255,61,240,${frameCount % 6 < 3 ? 0.9 : 0.45})` : `rgba(255,61,240,${0.12 + k * 0.3})`;
        ctx.lineWidth = lock ? 2 : 1; if (!lock) { ctx.setLineDash([4, 6]); ctx.lineDashOffset = -frameCount; }
        for (const nd of this.needles) { ctx.beginPath(); ctx.moveTo(this.x, this.y + 20); ctx.lineTo(this.x + Math.cos(nd.a) * 1000, this.y + 20 + Math.sin(nd.a) * 1000); ctx.stroke(); }
        ctx.restore();
    }
    danger(out) {
        if (this.state === 'W_NEEDLES' && this.needles && this.timer > 30) for (const nd of this.needles) out.push({ l: [this.x, this.y + 20, this.x + Math.cos(nd.a) * 1000, this.y + 20 + Math.sin(nd.a) * 1000, 12], ray: true });
    }
    signature(n) {
        const tg = aimPoint();
        if (n === 2) {
            // 囚笼：四道丝线框住玩家，再放一圈慢弹——在笼子里躲
            const bx = clamp(tg.x, 100, width - 100), by = clamp(tg.y, height * 0.45, height - 100);
            for (const s of [-1, 1]) { this.strand(bx + s * 72, 0, Math.PI / 2); this.strand(0, by + s * 72, 0); }
            bxRing(this.x, this.y, 16, 1.5, 0);
        } else if (n === 3) {
            for (const s of [-1, 1]) window.spawnEnemyByType('Lancer', width / 2 + s * 130, { y: this.y - 20 });
            this.brood();
            bxRing(this.x, this.y, 10, 2.2, 0, 'homing');
        } else if (n === 4) {
            for (const [rot, delay] of [[0.16, 0], [-0.16, 50]]) for (let i = 0; i < 6; i++) this.strand(this.x, this.y, Math.PI / 2 + rot + (i - 2.5) * 0.3, delay);
        }
    }
}

// ═══════════════════ 管理器 ═══════════════════
const Bestiary = {
    hazards: [],
    make(type, x, y, o = {}) {
        const side = o.side || (x < width / 2 ? 'left' : 'right');
        switch (type) {
            case 'Dart': return new Dart(x, y, false);
            case 'DartSwarm': return new Dart(x, y, true);
            case 'Fission': return new Fission(x, y, false);
            case 'FissionSwarm': return new Fission(x, y, true);
            case 'Shard': return new Shard(x, y, o.vx || 0, o.vy || 1.6, !!o.hunt);
            case 'Lancer': return new Lancer(x, y);
            case 'Layer': return new Layer(x, y > 0 ? y : rnd(130, 270), side);
            case 'Mine': return new SpaceMine(x, y > 0 ? y : 140);
            case 'Mender': return new Mender(x, y);
            case 'Aegis': return new Aegis(x, y);
            case 'Phantom': return new Phantom(x, y);
            case 'Bomber': return new Bomber(x, y);
            case 'Carrier': return !o.force && enemies.some(e => e.active && e.isCarrier) ? null : new Carrier(x, y);
        }
        return null;
    },
    // mk：1 主宰者 / 2 主宰者 MK.II / 3 熔炉巨像 / 4 织网女王
    makeBoss(mk, x, y, tier = 1) {
        if (mk === 3) return new BossForge(x, y, tier, 3);
        if (mk === 4) return new BossWeaver(x, y, tier, 4);
        return new BossScrapDominator(x, y, tier, mk);
    },
    update() {
        if (!this.hazards.length) return;
        for (const h of this.hazards) if (h.active) h.update();
        this.hazards = this.hazards.filter(h => h.active);
    },
    drawUnder(g) { for (const h of this.hazards) if (h.under) h.draw(g); },
    drawOver(g) {
        for (const h of this.hazards) if (!h.under) h.draw(g);
        // 受盾卫保护的敌机：外圈蓝色护盾点阵
        for (const e of enemies) {
            if (!e.active || !(e.aegisT >= frameCount)) continue;
            g.globalAlpha = 0.55; bxDots(g, e.x, e.y, Math.max(e.w, e.h) * e.scale * 0.6 + 4, '#6fb7ff', 10, frameCount * 0.05); g.globalAlpha = 1;
        }
    },
    reset() { this.hazards = []; },
    clearBoss() { this.hazards = this.hazards.filter(h => !h.boss); },
    // 危险区（供自动测试机器人参考）：{ c: [x, y, r] } 圆形 / { l: [x1, y1, x2, y2, 半宽] } 直线
    dangers() {
        const out = [];
        for (const h of this.hazards) if (h.danger) h.danger(out);
        for (const e of enemies) if (e.active && e.danger) e.danger(out);
        return out;
    }
};
