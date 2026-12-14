// === entities.js ===
// 游戏实体库：玩家、敌机、Boss、子弹、掉落物与特效

const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);

// ═══════════════════════ 玩家 ═══════════════════════
class Player {
    constructor(demo = false, shipId = 'rt1') {
        this.demo = demo;
        this.shipId = SHIPS[shipId] ? shipId : 'rt1';
        const ship = this.ship = SHIPS[this.shipId];
        this.sprite = sprites['ship_' + this.shipId] || sprites.player;
        this.flashSprite = sprites['ship_' + this.shipId + '_flash'] || sprites.player_flash;
        this.w = this.sprite.width; this.h = this.sprite.height;
        this.x = width / 2; this.y = height - 130;
        this.targetX = this.x; this.targetY = this.y;
        this.prevX = this.x; this.vx = 0; this.bank = 0;
        this.hitW = ship.hitW || 10; this.hitH = ship.hitH || 12; this.hitOff = 1;
        this.shootSlots = ship.shootSlots || 1;

        const d = DIFF_CONFIG[currentDifficulty];
        this.baseStats = { maxHp: Math.round((ship.hp || 100) * (d.hpMul || 1)), damage: d.p_dmg * (ship.dmgMul || 1), fireRate: ship.fireRate || 20, critRate: 0.05, critDamage: 1.5, magnetRadius: 110, healEfficiency: 1.0 };
        // 局内科技树
        this.tech = {}; TECH_TREE.forEach(t => { this.tech[t.id] = 0; });

        this.equipment = {};
        upgradePool.filter(i => i.type === 'equip').forEach(i => {
            this.equipment[i.id] = { owned: false, equipped: false, slotCost: i.slotCost, name: i.name, level: 0, canUnequip: i.canUnequip !== false };
        });
        this.upgrades = {};
        upgradePool.filter(i => i.type !== 'equip').forEach(i => { this.upgrades[i.id] = 0; });

        // 武装挂载：wingman / subweapon 按挂点展开（同组同型号）
        this.loadout = { primary: 'none', wingman: [], subweapon: [] };
        this.armor = ship.startArmor || 0;

        this.hp = this.getStat('maxHp');
        this.pt = 0; this.totalUpgradePoints = 0;
        this.skillEnergy = 0; this.maxSkillEnergy = 100;
        this.skillActiveTimer = 0; this.skillMaxTimer = 600; this.skillCdTimer = 0; this.skillCdMax = 900;
        this.baseSlots = ship.initSlots || 3;
        this.fireCooldown = 0; this.bursting = 0; this.burstTimer = 0;
        this.laserTick = 0; this.isFiringLaser = false;
        this.invincible = 0; this.muzzle = 0; this.flashT = 0;
        this.lastHurt = -9999; this.regenT = 0; this.grazeT = 0;
    }

    get maxSlots() { return this.baseSlots + (this.upgrades.slot || 0); }
    get usedSlots() {
        let s = 0; for (const id in this.equipment) { const e = this.equipment[id]; if (e.equipped) s += e.slotCost; }
        const P = this.loadout && PRIMARY_TYPES[this.loadout.primary]; if (P && P.slots) s += P.slots;   // V7 新主炮占用插槽
        return s;
    }
    get magnetRadius() { return this.getStat('magnetRadius'); }
    get maxArmor() { return 150 + Mods.armorCap(); }
    get speedMul() { return (this.ship.speed || 1) * Mods.speedMul(); }
    get maxHp() { return this.getStat('maxHp'); }
    get damage() { return this.getStat('damage'); }
    get critRate() { return this.getStat('critRate'); }
    get critDamage() { return this.getStat('critDamage'); }
    eq(id) { const e = this.equipment[id]; return e && e.equipped ? e.level : 0; }

    getStat(statName) {
        const t = this.tech;
        let base = this.baseStats[statName] || 0, inc = 1.0;
        if (statName === 'maxHp') base += (t.hp_max || 0) * 20;
        if (statName === 'magnetRadius') base += (this.upgrades.magnet || 0) * 40 + (typeof Arsenal !== 'undefined' ? Arsenal.magnetBonus() : 0);
        if (statName === 'damage') {
            base += [0, 2, 5, 9][t.atk_dmg || 0];
            if (this.eq('high_explosive')) inc += this.eq('high_explosive') * 0.20;
            if (this.eq('homing')) inc += -0.4 + (this.eq('homing') - 1) * 0.15;
            if (this.eq('spread')) inc += SPREAD_PEN[Math.min(4, this.eq('spread'))];
            inc += Mods.dmgInc();
        }
        if (statName === 'fireRate') {
            const lv = this.eq('burst_core');
            if (lv) inc += [0.20, 0.60, 1.00][Math.min(2, lv - 1)];
            inc += (t.spd_rate || 0) * 0.10;
            if (this.skillActiveTimer > 0) inc += 0.25 + (t.spd_skill ? 0.5 : 0);
            inc += Mods.rateInc();
        }
        inc = Math.max(0.1, inc);
        let v = (statName === 'fireRate') ? (base / inc) : (base * inc);
        if (statName === 'damage' && levelOverrides.stats && levelOverrides.stats.damage) v *= levelOverrides.stats.damage;
        if (statName === 'critRate') {
            v += (this.upgrades.crit_rate || 0) * 0.05 + Mods.critRate();
            if (this.skillActiveTimer > 0) v += 0.8;
            v = Math.min(1, v);
        }
        if (statName === 'critDamage') {
            v += (this.upgrades.crit_dmg || 0) * 0.25 + Mods.critDmg();
            // 暴击率溢出部分转化为暴伤
            const cr = this.baseStats.critRate + (this.upgrades.crit_rate || 0) * 0.05 + Mods.critRate() + (this.skillActiveTimer > 0 ? 0.8 : 0);
            if (cr > 1) v += cr - 1;
            if (t.atk_crit) v *= 2;
        }
        return v;
    }
    // 闪避概率：相位闪避 + 科技「概率免伤」
    get dodgeChance() { return [0, 0.02, 0.04, 0.06, 0.10][this.upgrades.phase_dodge || 0] + (this.tech.def_dodge || 0) * 0.10; }

    update() {
        this.prevX = this.x;
        const follow = WORKSHOP.data.physics.player_follow || 0.32;
        this.targetX = clamp(this.targetX, this.w / 2, width - this.w / 2);
        this.targetY = clamp(this.targetY, this.h / 2 + 30, height - this.h / 2 - 6);
        let mx = (this.targetX - this.x) * follow, my = (this.targetY - this.y) * follow;
        const cap = 16 * this.speedMul, m = Math.hypot(mx, my);
        if (m > cap) { mx *= cap / m; my *= cap / m; }
        this.x += mx; this.y += my;
        this.vx = this.x - this.prevX;
        this.bank += (clamp(this.vx * 0.09, -1, 1) - this.bank) * 0.25;

        if (!this.demo || frameCount > 30) this.processShooting();
        if (this.invincible > 0) this.invincible--;
        if (this.muzzle > 0) this.muzzle--;
        if (this.tech.hp_regen && !this.demo && this.hp > 0 && ++this.regenT >= 60) { this.regenT = 0; this.heal(this.tech.hp_regen, false, true); }
        if (this.flashT > 0) this.flashT--;

        // 尾焰粒子
        const fx = this.skillActiveTimer > 0;
        if (frameCount % (fx ? 1 : 2) === 0 && particles.length < 320) {
            particles.push(new Particle(this.x + (Math.random() - 0.5) * 6, this.y + this.h / 2 - 2, fx ? '#00e5ff' : (Math.random() < 0.5 ? '#3dff8a' : '#ffd23f'),
                (Math.random() - 0.5) * 0.8, 2 + Math.random() * 2.5, fx ? 16 : 10, 'spark'));
        }
    }

    processShooting() {
        const eq = this.equipment;
        const rate = this.getStat('fireRate');
        const dmg = this.getStat('damage');
        const cr = this.getStat('critRate'), cd = this.getStat('critDamage');
        const homingLv = this.eq('homing');
        const homingTurn = homingLv ? 0.15 + (homingLv - 1) * 0.1 : 0;
        let pCnt = 0, pRet = 1.0;
        if (this.eq('pierce')) { pCnt = this.eq('pierce') >= 3 ? 2 : 1; pRet = this.eq('pierce') >= 2 ? 0.8 : 0.5; }
        const skill = this.skillActiveTimer > 0;
        const big = (1 + Math.min(0.4, (this.tech.atk_dmg || 0) * 0.12) + (skill ? 0.3 : 0)) * (this.ship.shellScale || 1) * Mods.bulletScale();
        const slots = this.shootSlots, gap = slots > 1 ? 10 : 0;
        const p2 = this.eq('proto2') > 0;
        const pulseLv = this.eq('pulse');
        const dmgMul = pulseLv ? 1.25 : 1;
        // V7 新主炮（armory.js）接管射击
        if (this.loadout && Armory.isNew(this.loadout.primary)) {
            this.isFiringLaser = false;
            Armory.fire(this, { rate, dmg, cr, cd, big, slots, gap: slots > 1 ? 12 : 0, skill, homingLv, homingTurn, pCnt, pRet });
            return;
        }

        const spawnBullet = (vx, vy, xo) => {
            const b = new Bullet(this.x + xo, this.y - this.h / 2 + 4, p2 ? vx * 0.66 : vx, p2 ? -10 : vy, 3 * big, 10 * big, dmg * dmgMul, pCnt, pRet, cr, cd, skill ? 'gold' : (p2 ? 'orange' : 'cyan'));
            b.isHoming = homingLv > 0; b.homingTurn = homingTurn;
            if (!this.demo && Mods.lethal()) { b.forceCrit = true; b.damage *= 1.5; }
            if (p2) { b.isP2 = true; b.dmgType = 'p2'; b.p2LimitY = this.y - this.h / 2 - height * 0.4; }
            bullets.push(b);
        };
        const volley = () => {
            if (!this.demo) Mods.onVolley(this);
            if (this.eq('laser')) return;
            const sp = this.eq('spread');
            for (let s = 0; s < slots; s++) {
                const xo = (s - (slots - 1) / 2) * gap;
                if (sp) {
                    const sh = spreadShape(sp), count = sh.n, step = sh.step;
                    const start = -step * (count - 1) / 2;
                    for (let i = 0; i < count; i++) spawnBullet(start + step * i, -15, xo);
                } else spawnBullet(0, -15, xo);
            }
            this.muzzle = 3;
            if (!this.demo) sfx('shoot', { x: this.x });
        };

        // —— 激光 ——
        this.isFiringLaser = false;
        if (this.eq('laser')) {
            this.isFiringLaser = pulseLv ? this.bursting > 0 : true;
            if (this.isFiringLaser) {
                this.laserTick++;
                if (this.laserTick % 5 === 0) {
                    const mult = 0.25 + (this.eq('laser') - 1) * 0.15;
                    const ld = dmg * mult * slots, lt = !this.demo && Mods.lethal();
                    const halfW = 12 + (skill ? 6 : 0) + gap / 2;
                    for (const e of enemies) {
                        if (!e.active || e.hp <= 0 || e.y > this.y) continue;
                        let hit = Math.abs(e.x - this.x) < e.w * e.scale / 2 + halfW;
                        if (!hit && this.eq('spread')) {
                            const off = (this.y - e.y) * 0.15;
                            hit = Math.abs(e.x - (this.x - off)) < e.w * e.scale / 2 + halfW || Math.abs(e.x - (this.x + off)) < e.w * e.scale / 2 + halfW;
                        }
                        if (hit) {
                            const isCrit = lt || Math.random() < cr;
                            const fd = isCrit ? ld * cd * (lt ? 1.5 : 1) : ld;
                            e.takeDamage(fd, true, isCrit, 'laser');
                            Mods.onHit(e, fd, isCrit, 'laser');
                            if (particles.length < 300) particles.push(new Particle(e.x + (Math.random() - 0.5) * 10, e.y + e.h * e.scale / 2, '#00e5ff', (Math.random() - 0.5) * 6, Math.random() * 4, 10, 'spark'));
                            if (this.eq('aoe') > 0 && Math.random() < 0.12) triggerAOE(e.x, e.y, ld, 40);
                        }
                    }
                    if (!this.demo) sfx('laser');
                }
            }
        }

        // —— 主炮（含脉冲点射） ——
        if (pulseLv) {
            const burstCount = pulseLv >= 3 ? 4 : 3;
            const cdMult = [2.4, 2.0, 1.6][pulseLv - 1] || 1.6;
            if (this.bursting > 0) {
                this.burstTimer--;
                if (this.burstTimer <= 0) { volley(); this.bursting--; this.burstTimer = 4; }
            } else {
                this.fireCooldown--;
                if (this.fireCooldown <= 0) { this.bursting = burstCount; this.burstTimer = 0; this.fireCooldown = rate * cdMult; }
            }
        } else {
            this.fireCooldown--;
            if (this.fireCooldown <= 0) { volley(); this.fireCooldown = rate; }
        }
    }

    draw(ctx) {
        if (this.invincible > 0 && this.invincible % 6 < 3) return;
        const skill = this.skillActiveTimer > 0;
        const x = this.x, y = this.y;
        // 引擎尾焰
        const fl = 4 + Math.sin(frameCount * 0.9) * 1.5 + Math.random() * 2 + (skill ? 4 : 0);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.85;
        ctx.drawImage(skill ? sprites.glowCyan : sprites.glowGreen, x - 10, y + this.h / 2 - 8, 20, 20 + fl * 2);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = skill ? '#a8f7ff' : '#fff3b0';
        ctx.fillRect(x - 2, y + this.h / 2 - 3, 4, fl);
        ctx.fillStyle = skill ? '#00e5ff' : '#ff9a3c';
        ctx.fillRect(x - 1, y + this.h / 2 - 3 + fl, 2, fl * 0.6);
        // 机身（横向挤压模拟侧倾）
        const sx = 1 - Math.abs(this.bank) * 0.22;
        let dx = 0, dy = 0;
        if (skill) { dx = (Math.random() - 0.5) * 1.6; dy = (Math.random() - 0.5) * 1.6; }
        const spr = this.flashT > 0 ? this.flashSprite : this.sprite;
        ctx.drawImage(spr, x - this.w * sx / 2 + dx, y - this.h / 2 + dy, this.w * sx, this.h);
        // 护甲外壳
        if (this.armor > 0 && !this.demo) {
            const k = Math.min(1, this.armor / 100);
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = 0.18 + k * 0.22 + Math.sin(frameCount * 0.1) * 0.05;
            ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 1;
            const r = Math.max(this.w, this.h) * 0.62;
            ctx.beginPath();
            for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + frameCount * 0.01; const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
            ctx.closePath(); ctx.stroke();
            ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
        }
        // 枪口焰
        if (this.muzzle > 0 && !this.isFiringLaser) {
            ctx.globalCompositeOperation = 'lighter';
            ctx.drawImage(skill ? sprites.glowGold : sprites.glowCyan, x - 9, y - this.h / 2 - 9, 18, 18);
            ctx.globalCompositeOperation = 'source-over';
        }
        // 激光束
        if (this.isFiringLaser) drawLaserBeam(ctx, this);
        // 低速模式判定点
        if ((keyState.focus || keyState.focusActive) && !this.demo) {
            ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 3, y + this.hitOff - 3, 6, 6);
            ctx.fillStyle = '#ff2a55'; ctx.fillRect(x - 2, y + this.hitOff - 2, 4, 4);
        }
    }

    takeDamage(amount, isPercent = false, sourceStr = 'normal') {
        if (this.demo || this.invincible > 0 || endingState !== 'none' || gameState !== 'PLAYING') return;
        const dodge = this.dodgeChance;
        if (dodge > 0 && Math.random() < dodge) {
            pushFloatingText(this.x, this.y - 25, 'DODGE', '#00e5ff', false, false, '', 8);
            this.invincible = 24; sfx('dodge');
            for (let i = 0; i < 10; i++) particles.push(new Particle(this.x, this.y, '#00e5ff', Math.cos(i / 10 * TAU) * 3, Math.sin(i / 10 * TAU) * 3, 14, 'spark'));
            return;
        }
        const maxHp = this.getStat('maxHp');
        let actual = isPercent ? Math.max(30, Math.floor(maxHp * amount)) : amount;
        actual *= (1 - (this.tech.def_red || 0) * 0.05) * Mods.hurtMul();
        if (sourceStr === 'collision') actual *= this.ship.collideMul || 1;
        // 护甲优先承伤
        let absorbed = 0;
        if (this.armor > 0) { absorbed = Math.min(this.armor, actual); this.armor -= absorbed; actual -= absorbed; }
        this.hp -= actual;
        this.invincible = 45 + Mods.iframes(); this.flashT = 6; this.lastHurt = frameCount;
        Mods.onHurt(); if (absorbed > 0) Mods.onArmorHit(absorbed);
        stats.damageTaken += actual + absorbed; stats.hits++;
        stats.armorAbsorbed += absorbed; if (actual <= 0.5) stats.armorHits++;

        const mag = 12 + Math.min(18, (actual + absorbed) * 0.6), ang = Math.random() * TAU;
        uiOffsets.hp.x += Math.cos(ang) * mag; uiOffsets.hp.y += Math.sin(ang) * mag;
        EventBus.emit('ENTITY_DAMAGED', { isPlayer: true, amount: actual, absorbed });
        if (config.dmgText) {
            if (actual > 0.5) pushFloatingText(this.x, this.y - 20, Math.floor(actual), '#ff3355', true);
            if (absorbed > 0.5) pushFloatingText(this.x + 12, this.y - 30, Math.floor(absorbed), '#ffd23f', true);
        }
        comboCount = Math.floor(comboCount / 2);
        sfx(actual > 0.5 ? 'playerHit' : 'armor');
        if (absorbed > 0 && this.armor <= 0) { pushFloatingText(this.x, this.y - 40, 'ARMOR BREAK', '#ffd23f', false, false, '', 7); effects.push(new RingFX(this.x, this.y, 34, '#ffd23f', 14, 2)); }
        if (this.hp <= 0 && !Mods.lastStand()) { this.hp = 0; startEnding('playerDead'); }
    }

    addArmor(n) {
        const before = this.armor;
        this.armor = Math.min(this.maxArmor, this.armor + n);
        return this.armor - before;
    }

    heal(amount, isEliteDrop = false, quiet = false) {
        const maxHp = this.getStat('maxHp');
        const real = Math.min(amount * this.getStat('healEfficiency'), Math.max(0, maxHp - this.hp));
        this.hp += real;
        if (config.dmgText && real > 0 && (!quiet || real >= 1)) pushFloatingText(this.x, this.y - 22, real < 10 && real % 1 ? real.toFixed(0) : Math.floor(real), isEliteDrop ? '#ffd23f' : '#3dff8a', false, false, '+', quiet ? 7 : 8);
        return real;
    }
}

function drawLaserBeam(ctx, p) {
    const skill = p.skillActiveTimer > 0;
    const w = 8 + (skill ? 4 : 0) + Math.sin(frameCount * 0.8) * 2;
    const beams = [0];
    if (p.eq('spread')) beams.push(-1, 1);
    const offs = p.shootSlots > 1 ? [-5, 5] : [0];
    ctx.globalCompositeOperation = 'lighter';
    for (const ox of offs) for (const dir of beams) {
        const top = -20, len = p.y - top;
        ctx.save();
        ctx.translate(p.x + ox, p.y - p.h / 2);
        ctx.rotate(dir * Math.atan(0.15));
        ctx.globalAlpha = 0.35; ctx.fillStyle = skill ? '#ffd23f' : '#00e5ff'; ctx.fillRect(-w, -len, w * 2, len);
        ctx.globalAlpha = 0.8; ctx.fillStyle = skill ? '#fff3b0' : '#a8f7ff'; ctx.fillRect(-w / 2, -len, w, len);
        ctx.globalAlpha = 1; ctx.fillStyle = '#ffffff'; ctx.fillRect(-1.5, -len, 3, len);
        ctx.restore();
    }
    ctx.globalAlpha = 1;
    ctx.drawImage(skill ? sprites.glowGold : sprites.glowCyan, p.x - 14, p.y - p.h / 2 - 14, 28, 28);
    ctx.globalCompositeOperation = 'source-over';
}

// ═══════════════════════ 子弹 ═══════════════════════
class Bullet {
    constructor(x, y, vx, vy, w, h, dmg, pCount, pRet, cRate, cDmg, color) {
        this.x = x; this.y = y; this.vx = vx; this.vy = vy; this.w = w; this.h = h;
        this.damage = dmg; this.pierceCount = pCount; this.pierceRetain = pRet;
        this.critRate = cRate; this.critDamage = cDmg; this.color = color;
        this.active = true; this.hitEnemies = new Set(); this.isHoming = false; this.homingTurn = 0.15;
        this.forceCrit = false; this.noProc = false;
    }
    update() {
        if (this.isHoming && endingState === 'none') {
            let target = null, minD = 90000;
            for (const e of enemies) {
                if (!e.active || e.hp <= 0 || e.intangible || this.hitEnemies.has(e) || e.y > this.y + 40) continue;
                const d = (e.x - this.x) ** 2 + (e.y - this.y) ** 2;
                if (d < minD) { minD = d; target = e; }
            }
            if (target) {
                const dx = target.x - this.x, dy = target.y - this.y, dist = Math.sqrt(dx * dx + dy * dy) || 1;
                this.vx += (dx / dist) * this.homingTurn * 1.6; this.vy += (dy / dist) * this.homingTurn * 1.6;
                const sp = Math.hypot(this.vx, this.vy);
                if (sp > 15) { this.vx = this.vx / sp * 15; this.vy = this.vy / sp * 15; }
            }
        }
        this.x += this.vx; this.y += this.vy;
        if (this.isP2 && this.y <= this.p2LimitY) { this.active = false; triggerP2Explosion(this.x, this.y, this.damage); return; }
        if (this.y < -20 || this.y > height + 20 || this.x < -20 || this.x > width + 20) this.active = false;
    }
    drawGlow(ctx) {
        const g = (this.color === 'gold' || this.color === 'wing' || this.color === 'orange' || this.color === 'rfa') ? sprites.glowGold : sprites.glowCyan;
        const s = this.w * 5;
        ctx.drawImage(g, this.x - s / 2, this.y - this.h * 0.9, s, this.h * 1.8);
    }
    draw(ctx) {
        const ang = Math.atan2(this.vx, -this.vy);
        const warm = this.color === 'gold' || this.color === 'wing' || this.color === 'orange' || this.color === 'rfa';
        const core = warm ? '#fff3b0' : '#e6fdff';
        const edge = this.color === 'orange' || this.color === 'rfa' ? '#ff9a3c' : (warm ? '#ffd23f' : '#00e5ff');
        if (Math.abs(ang) > 0.05) { ctx.save(); ctx.translate(this.x, this.y); ctx.rotate(ang); ctx.fillStyle = edge; ctx.fillRect(-this.w / 2 - 1, -this.h / 2, this.w + 2, this.h); ctx.fillStyle = core; ctx.fillRect(-this.w / 2, -this.h / 2 + 1, this.w, this.h - 3); ctx.restore(); }
        else { ctx.fillStyle = edge; ctx.fillRect(this.x - this.w / 2 - 1, this.y - this.h / 2, this.w + 2, this.h); ctx.fillStyle = core; ctx.fillRect(this.x - this.w / 2, this.y - this.h / 2 + 1, this.w, this.h - 3); }
    }
}

// 敌方瞄准点：存在诱饵（SH-3）时优先瞄准诱饵
function aimPoint() {
    for (const d of decoys) if (d.active) return d;
    return player;
}
const EBULLET_HP = { normal: 5, homing: 10, big: 12, spiral: 6 };
class EnemyBullet {
    constructor(x, y, vx, vy, type = 'normal') {
        const k = (DIFF_CONFIG[currentDifficulty].bulletSpd || 1) * (1 + (endlessPressure() - 1) * 0.3);
        this.x = x; this.y = y; this.vx = vx * k; this.vy = vy * k; this.type = type; this.active = true;
        this.homingTimer = 70; this.hp = EBULLET_HP[type] || 5;
        this.sprite = type === 'homing' || type === 'spiral' ? sprites.ebullet_homing : (type === 'big' ? sprites.ebullet_big : sprites.ebullet);
        this.r = type === 'big' ? 6 : 4;
        this.t = Math.random() * 10;
        this.grazed = false;
    }
    get damage() { return (this.type === 'homing' ? 12 : (this.type === 'big' ? 16 : 10)) * DIFF_CONFIG[currentDifficulty].dmgMod * endlessPressure(); }
    update() {
        this.t++;
        if (this.type === 'homing' && endingState === 'none' && this.homingTimer > 0) {
            this.homingTimer--;
            const tg = aimPoint();
            const dx = tg.x - this.x, dy = tg.y - this.y, dist = Math.sqrt(dx * dx + dy * dy) || 1;
            this.vx += (dx / dist) * 0.22; this.vy += (dy / dist) * 0.22;
            const sp = Math.hypot(this.vx, this.vy);
            if (sp > 3.6) { this.vx = this.vx / sp * 3.6; this.vy = this.vy / sp * 3.6; }
        }
        this.x += this.vx; this.y += this.vy;
        if (this.type === 'spiral') this.x += Math.sin(this.t * 0.15) * 0.8;
        if (this.y > height + 20 || this.y < -40 || this.x < -20 || this.x > width + 20) { this.active = false; return; }
        // 诱饵吸收
        for (const d of decoys) {
            if (d.active && Math.abs(this.x - d.x) < 14 + this.r && Math.abs(this.y - d.y) < 14 + this.r) { d.absorb(this.damage); this.active = false; return; }
        }
        if (!player || player.demo || player.hp <= 0) return;
        const dx = Math.abs(this.x - player.x), dy = Math.abs(this.y - (player.y + player.hitOff));
        const fm = keyState.focusActive ? Mods.focusHitMul() : 1;
        if (dx < player.hitW * fm / 2 + this.r && dy < player.hitH * fm / 2 + this.r) {
            player.takeDamage(this.damage);
            this.active = false;
            createExplosion(this.x, this.y, '#ff2a55', 6, 'small');
            return;
        }
        // 擦弹（VX-3 魅影被动 / 擦弹类芯片）
        const g = Mods.grazeGain();
        if (g && !this.grazed && gameState === 'PLAYING') {
            const gr = Mods.grazeR();
            if (dx >= gr || dy >= gr) return;
            this.grazed = true;
            gainSkillEnergy(g, true);
            Mods.onGraze(this);
            stats.grazes = (stats.grazes || 0) + 1;
            if (particles.length < 300) particles.push(new Particle(this.x, this.y, '#e4c2ff', (this.x - player.x) * 0.1, (this.y - player.y) * 0.1, 12, 'spark'));
            if (frameCount - player.grazeT > 6) { player.grazeT = frameCount; sfx('graze'); }
        }
    }
    hurt(n) { this.hp -= n; if (this.hp <= 0 && this.active) { this.active = false; if (particles.length < 320) particles.push(new Particle(this.x, this.y, '#ffffff', 0, 0, 8)); return true; } return false; }
    drawGlow(ctx) {
        const g = this.type === 'homing' || this.type === 'spiral' ? sprites.glowViolet : sprites.glowRed;
        const s = this.r * 5 + Math.sin(this.t * 0.3) * 2;
        ctx.drawImage(g, this.x - s / 2, this.y - s / 2, s, s);
    }
    draw(ctx) { ctx.drawImage(this.sprite, this.x - this.sprite.width / 2, this.y - this.sprite.height / 2); }
}

// ═══════════════════════ 敌机 ═══════════════════════
// 开火间隔系数：难度 × 关卡时间（越往后火力越密）
function enemyFireScale() {
    const d = DIFF_CONFIG[currentDifficulty];
    return (d.fireMod || 1) * (1 - 0.18 * Math.min(1, gameTimeSeconds / 300)) / endlessPressure();
}
// 无尽模式压力：3 分钟后火力 / 伤害 / 弹速持续攀升（每 10 分钟约 +60%）
function endlessPressure() {
    if (typeof getCassette !== 'function' || isAttract) return 1;
    const c = getCassette();
    return c && c.mode === 'endless' ? 1 + Math.max(0, gameTimeSeconds - 180) / 600 * 0.6 : 1;
}
// 伤害数字颜色（按伤害来源）
const DMG_COLORS = { emp: '#6fb7ff', tesla: '#a8f7ff', ob3: '#e4c2ff', fl2: '#ff9a3c', mine: '#ff9a3c', beam: '#a8f7ff', charge: '#7df9ff', sn8: '#3dff8a', burn: '#ff7a3c', blast: '#ffb36b', cluster: '#ffb36b', flak: '#ffc58a', blade: '#e4c2ff', orbital: '#ffffff', seeker: '#ffe08a', flame: '#ff9a3c', laser: '#00e5ff', aoe: '#ff9a3c', zap: '#a8f7ff', rail: '#7df9ff', nuke: '#fff3b0', missile: '#e4c2ff', rocket: '#ff9aaf', wingman: '#ffe08a', gt2: '#ffe08a', rfa: '#ffc58a', well: '#c9a2ff' };

class BaseEnemy {
    constructor(x, y, sprite, hpRaw, weight, particleColor) {
        this.x = x; this.y = y; this.sprite = sprite; this.w = sprite.width; this.h = sprite.height;
        const d = DIFF_CONFIG[currentDifficulty];
        this.hp = hpRaw * d.hpMod * levelHpMultiplier; this.maxHp = this.hp;
        this.weight = weight; this.active = true;
        this.isHealer = false; this.isAbyss = false; this.isKamikaze = false; this.isSpecial = false;
        this.isBoss = false; this.isBossMinion = false; this.isBattery = false; this.isElite = false;
        this._initMods = false; this.particleColor = particleColor || '#7d86b8';
        this.scale = 1.0; this.eliteFireTimer = 0; this.flash = 0; this.age = 0;
        this.baseKey = null; this.typeKey = 'Locator';
        if (!isAttract) stats.spawned++;
    }
    // 根据 healer / battery 标记切换贴图
    applyVariant() {
        if (!this.baseKey || this.isAbyss) return;
        if (this.isHealer && sprites[this.baseKey + '_healer']) this.sprite = sprites[this.baseKey + '_healer'];
        else if (this.isBattery && sprites[this.baseKey + '_battery']) this.sprite = sprites[this.baseKey + '_battery'];
        if (this.isHealer) this.particleColor = '#3dff8a';
        else if (this.isBattery) this.particleColor = '#00e5ff';
    }
    makeElite() {
        this.isElite = true; this.scale = 1.6; this.hp *= 10; this.maxHp = this.hp; this.eliteFireTimer = 110;
    }
    checkBounds() {
        if (this.isBoss) return;
        if (this.y > height + 40 || this.y < -200 || this.x < -120 || this.x > width + 120) {
            if (this.active && this.y > height + 40 && levelOverrides.leakDamage && !isAttract) EventBus.emit('ENEMY_LEAKED', { entity: this });
            this.active = false;
            if (this.isSpecial) specialKamikazeMisses++;
        }
    }
    checkPlayerCollision(isPercent = false, overrideDmg = null, circleR = 0) {
        if (!player || player.hp <= 0 || endingState !== 'none' || (!player.demo && gameState !== 'PLAYING')) return;
        const rw = this.w * this.scale * 0.5, rh = this.h * this.scale * 0.5;
        const hit = circleR > 0 ? (this.x - player.x) ** 2 + (this.y - player.y) ** 2 < circleR * circleR
            : Math.abs(this.x - player.x) < rw + player.w * 0.32 && Math.abs(this.y - player.y) < rh + player.h * 0.32;
        if (hit) {
            if (player.demo) { if (!this.isBoss) this.die(false); return; }
            if (levelOverrides.disableCollisionDamage) { if (!this.rammed) ramEnemy(this); return; }
            let base = this.isAbyss ? 18 : 15;
            if (overrideDmg !== null) base = overrideDmg;
            let dmg = isPercent ? base : base * DIFF_CONFIG[currentDifficulty].dmgMod * endlessPressure();
            if (this.isElite) dmg *= 1.6;
            player.takeDamage(dmg, isPercent, 'collision');
            if (!this.isBoss) { if (this.isSpecial) specialKamikazeMisses = 0; this.die(false); }
        }
    }
    baseUpdate() {
        this.age++;
        if (this.flash > 0) this.flash--;
        if (!this._initMods) {
            this._initMods = true;
            if (!this.isHealer && !this.isSpecial && !this.isBoss && !this.isAbyss && !this.isBattery && !this.isKamikaze && !this.noVariant) {
                const r = Math.random();
                const healP = 0.07;
                if (r < healP) this.isHealer = true; else if (r < healP + 0.13) this.isBattery = true;
            }
            this.applyVariant();
        }
        if (this.isElite && this.y > 0 && this.y < height * 0.75 && !levelOverrides.noEnemyFire) {
            this.eliteFireTimer--;
            if (this.eliteFireTimer <= 0) {
                const off = Math.random() * TAU, n = currentDifficulty >= 2 ? 12 : 8;
                for (let i = 0; i < n; i++) { const a = off + (TAU / n) * i; enemyBullets.push(new EnemyBullet(this.x, this.y, Math.cos(a) * 2.4, Math.sin(a) * 2.4)); }
                this.eliteFireTimer = Math.round(170 * enemyFireScale());
            }
        }
    }
    draw(ctx) {
        const s = this.scale, w = this.w * s, h = this.h * s;
        if (this.isElite) {
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = 0.55 + Math.sin(frameCount * 0.15) * 0.2;
            ctx.drawImage(sprites.glowRed, this.x - w, this.y - h, w * 2, h * 2);
            ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
        } else if (this.isHealer || this.isBattery) {
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = 0.25 + Math.sin(frameCount * 0.12 + this.x) * 0.1;
            ctx.drawImage(this.isHealer ? sprites.glowGreen : sprites.glowCyan, this.x - w * 0.8, this.y - h * 0.8, w * 1.6, h * 1.6);
            ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
        }
        // 受击闪白：小型敌机整体闪白；大型目标持续挨打时只叠半透明白光，保留原画细节
        const bigFlash = this.flash > 0 && w >= 44;
        ctx.drawImage(this.flash > 0 && !bigFlash ? flashOf(this.sprite) : this.sprite, this.x - w / 2, this.y - h / 2, w, h);
        if (bigFlash) { const a0 = ctx.globalAlpha; ctx.globalAlpha = a0 * 0.42; ctx.drawImage(flashOf(this.sprite), this.x - w / 2, this.y - h / 2, w, h); ctx.globalAlpha = a0; }
        if (this.isElite || (this.maxHp > 150 && this.hp < this.maxHp && !this.isBoss)) {
            const pct = clamp(this.hp / this.maxHp, 0, 1);
            ctx.fillStyle = 'rgba(5,6,15,0.8)'; ctx.fillRect(this.x - w / 2, this.y - h / 2 - 6, w, 3);
            ctx.fillStyle = this.isElite ? '#ff2a55' : '#ffd23f'; ctx.fillRect(this.x - w / 2, this.y - h / 2 - 6, w * pct, 3);
        }
    }
    takeDamage(amount, showText = true, isCrit = false, damageType = 'normal', raw = false) {
        if (this.hp <= 0 || !this.active) return;
        if (!raw && !isAttract) amount = Mods.dmgIn(this, amount, isCrit, damageType);
        this.lastCrit = isCrit;
        this.hp -= amount; this.flash = 3;
        if (this.hp > 0 && !isAttract) Mods.postHit(this, damageType);
        if (!isAttract) stats.damageDealt += amount;
        if (particles.length < 300) {
            const n = this.isElite || this.isBoss ? 3 : 2;
            for (let i = 0; i < n; i++) particles.push(new Particle(this.x + (Math.random() - 0.5) * this.w * 0.5, this.y + this.h * 0.3, this.particleColor, (Math.random() - 0.5) * 4, Math.random() * 3, 12, 'spark'));
        }
        if (showText && config.dmgText && !isAttract) {
            const color = isCrit ? '#ffd23f' : (DMG_COLORS[damageType] || '#ffffff');
            pushFloatingText(this.x + (Math.random() - 0.5) * 16, this.y - this.h / 2 * this.scale, amount, color, false, isCrit);
        }
        if (!isAttract && damageType !== 'laser' && damageType !== 'burn') sfx('hit', { x: this.x });
        if (this.hp <= 0 && endingState === 'none') {
            if (this.isBoss) { this.hp = 0; this.onBossDefeated(); }
            else this.die(true, damageType);
        }
    }
    // 只负责广播死亡事件
    die(killedByPlayer, cause = 'normal') {
        if (!this.active) return;
        this.active = false;
        EventBus.emit('ENTITY_DIED', {
            entity: this, killedByPlayer, cause, x: this.x, y: this.y,
            isElite: this.isElite, isBoss: this.isBoss, isBattery: this.isBattery, isHealer: this.isHealer,
            isBossMinion: this.isBossMinion, particleColor: this.particleColor, weight: this.weight, big: this.w * this.scale > 30
        });
    }
}

class Locator extends BaseEnemy {
    constructor(x, y, isAbyss = false, isHealer = false, speedOverride = null) {
        const def = WORKSHOP.data.enemies[isAbyss ? 'LocatorSwarm' : 'Locator'];
        super(x, y, isAbyss ? sprites.locator_swarm : sprites.locator, def.hp, def.weight, isAbyss ? '#b45cff' : '#7d86b8');
        this.baseKey = 'locator'; this.typeKey = isAbyss ? 'LocatorSwarm' : 'Locator';
        this.speed = speedOverride || (isAbyss ? 1.5 : 1.0 + Math.random() * 0.5);
        this.isHealer = isHealer; this.isAbyss = isAbyss;
        this.wob = Math.random() * TAU; this.vx = 0;
    }
    update() {
        this.baseUpdate();
        this.y += this.speed;
        this.x += this.vx + Math.sin(this.age * 0.05 + this.wob) * 0.25;
        this.checkBounds(); this.checkPlayerCollision();
    }
}

class Wanderer extends BaseEnemy {
    constructor(x, y, isHighThreat, phase = null, isAbyss = false, isHealer = false, side = null) {
        const key = isAbyss ? 'WandererSwarm' : (isHighThreat ? 'WandererHigh' : 'WandererLow');
        const def = WORKSHOP.data.enemies[key];
        super(x, y, isAbyss ? sprites.wanderer_swarm : sprites.wanderer, def.hp, def.weight, isAbyss ? '#b45cff' : '#7d86b8');
        this.baseKey = 'wanderer'; this.typeKey = key;
        this.isHealer = isHealer; this.isAbyss = isAbyss; this.side = side;
        this.swayPhase = phase !== null ? phase : Math.random() * TAU;
        const baseSpeed = isHighThreat ? (1.5 + Math.random() * 1.2) : (0.8 + Math.random() * 0.6);
        this.swayAmp = isHighThreat ? (2.6 + Math.random() * 2.4) : (1.0 + Math.random() * 1.2);
        if (side === 'left') { this.x = -30; this.vx = 2.0; this.vy = baseSpeed; }
        else if (side === 'right') { this.x = width + 30; this.vx = -2.0; this.vy = baseSpeed; }
        else { this.vx = 0; this.vy = baseSpeed; }
    }
    update() {
        this.baseUpdate();
        this.x += this.vx; this.y += this.vy;
        if (!this.side) this.x += Math.sin(this.age * 0.04 + this.swayPhase) * this.swayAmp;
        if (this.y > 0) {
            const bW = this.w / 2 * this.scale;
            if (this.x < bW) { this.x = bW; if (this.vx < 0) this.vx *= -1; }
            if (this.x > width - bW) { this.x = width - bW; if (this.vx > 0) this.vx *= -1; }
        }
        this.checkBounds(); this.checkPlayerCollision();
    }
}

class Kamikaze extends BaseEnemy {
    constructor(x, y, vType = 'normal') {
        const key = vType === 'special' ? 'KamikazeSpec' : (vType === 'swarm' ? 'KamikazeSwarm' : 'Kamikaze');
        const def = WORKSHOP.data.enemies[key];
        super(x, y, vType === 'special' ? sprites.kamikaze_special_idle : (vType === 'swarm' ? sprites.kamikaze_swarm_idle : sprites.kamikaze_idle), def.hp, def.weight,
            vType === 'special' ? '#b0123a' : (vType === 'swarm' ? '#b45cff' : '#ff9a3c'));
        this.typeKey = key; this.vType = vType;
        this.state = 'ENTER'; this.timer = 0; this.vx = 0; this.vy = 2;
        this.warnTime = vType === 'special' ? 75 : 48;
        this.dashSpeed = vType === 'special' ? 13 : (7.5 + Math.random() * 2.5);
        this.isKamikaze = true; this.isSpecial = vType === 'special'; this.isAbyss = vType === 'swarm';
        this.enterY = 60 + Math.random() * 60;
        this.aimX = 0; this.aimY = 0;
    }
    update() {
        this.baseUpdate();
        if (this.state === 'ENTER') {
            this.y += this.vy;
            if (this.y > this.enterY) {
                this.state = 'WARN'; this.timer = this.warnTime;
                this.sprite = this.vType === 'special' ? sprites.kamikaze_special_warn : (this.vType === 'swarm' ? sprites.kamikaze_swarm_warn : sprites.kamikaze_warn);
            }
        } else if (this.state === 'WARN') {
            this.timer--;
            this.x += (Math.random() - 0.5) * (this.vType === 'special' ? 3 : 2);
            const tg = aimPoint();
            this.aimX = tg.x; this.aimY = tg.y;
            if (this.timer <= 0) {
                this.state = 'DASH';
                const dx = this.aimX - this.x, dy = this.aimY - this.y, dist = Math.sqrt(dx * dx + dy * dy) || 1;
                this.vx = dx / dist * this.dashSpeed; this.vy = dy / dist * this.dashSpeed;
                if (!isAttract) sfx('dodge');
            }
        } else {
            this.x += this.vx; this.y += this.vy;
            if (frameCount % 2 === 0 && particles.length < 300) particles.push(new Particle(this.x, this.y, this.particleColor, -this.vx * 0.1, -this.vy * 0.1, 12, 'spark'));
            this.checkBounds();
        }
        if (this.vType === 'special') this.checkPlayerCollision(true, 0.35);
        else this.checkPlayerCollision(false, 26);
    }
    draw(ctx) {
        if (this.phantom > 0) { this.phantom--; if (this.phantom % 4 < 2) return; }
        if (this.state === 'WARN' && !isAttract && this.timer < this.warnTime - 8) {
            // 冲刺预警线
            const a = 0.25 + 0.35 * (1 - this.timer / this.warnTime);
            ctx.save();
            ctx.strokeStyle = `rgba(255,42,85,${a})`; ctx.lineWidth = this.vType === 'special' ? 3 : 1.5; ctx.setLineDash([6, 6]);
            ctx.lineDashOffset = -frameCount;
            ctx.beginPath(); ctx.moveTo(this.x, this.y); ctx.lineTo(this.aimX, this.aimY); ctx.stroke();
            ctx.restore();
        }
        // 冲刺朝向
        if (this.state === 'DASH') {
            ctx.save(); ctx.translate(this.x, this.y); ctx.rotate(Math.atan2(-this.vx, this.vy));
            ctx.drawImage(this.flash > 0 ? flashOf(this.sprite) : this.sprite, -this.w / 2, -this.h / 2);
            ctx.restore();
        } else super.draw(ctx);
    }
}

class Turret extends BaseEnemy {
    constructor(x, y, isAbyss = false, isHealer = false, isDumbFire = false) {
        const def = WORKSHOP.data.enemies[isAbyss ? 'TurretSwarm' : 'Turret'];
        super(x, y, isAbyss ? sprites.turret_swarm : sprites.turret, def.hp, def.weight, isAbyss ? '#b45cff' : '#7d86b8');
        this.baseKey = 'turret'; this.typeKey = isAbyss ? 'TurretSwarm' : 'Turret';
        this.isAbyss = isAbyss; this.isHealer = isHealer; this.isDumbFire = isDumbFire;
        this.targetY = 50 + Math.random() * 90;
        this.fireInterval = Math.round((this.isAbyss ? 110 : 96) * enemyFireScale()); this.shootTimer = 40 + Math.random() * 40;
        this.charge = 0;
    }
    update() {
        this.baseUpdate();
        if (this.y < this.targetY) this.y += 1.8;
        else if (this.drift) this.y += this.drift;
        if (this.y >= this.targetY && !levelOverrides.noEnemyFire && !isAttract) {
            this.shootTimer--;
            this.charge = this.shootTimer < 18 ? 1 - this.shootTimer / 18 : 0;
            if (this.shootTimer <= 0) {
                let vx = 0, vy = 3;
                if (!this.isDumbFire) {
                    const tg = aimPoint();
                    const dx = tg.x - this.x, dy = tg.y - this.y, dist = Math.sqrt(dx * dx + dy * dy) || 1;
                    vx = dx / dist * 3; vy = dy / dist * 3;
                }
                enemyBullets.push(new EnemyBullet(this.x, this.y + this.h / 2, vx, vy, (this.isAbyss && !this.isDumbFire) ? 'homing' : 'normal'));
                this.shootTimer = this.fireInterval;
            }
        }
        this.checkBounds(); this.checkPlayerCollision();
    }
    draw(ctx) {
        super.draw(ctx);
        if (this.charge > 0) {
            ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = this.charge;
            const s = 6 + this.charge * 14;
            ctx.drawImage(this.isAbyss ? sprites.glowViolet : sprites.glowRed, this.x - s / 2, this.y + this.h / 2 - s / 2, s, s);
            ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
        }
    }
}

class ArcFlyer extends BaseEnemy {
    constructor(x, y, isLeft, progressOffset = 0, isAbyss = false) {
        const def = WORKSHOP.data.enemies[isAbyss ? 'ArcFlyerSwarm' : 'ArcFlyer'];
        super(0, y, isAbyss ? sprites.arc_swarm : sprites.arc, def.hp, def.weight, isAbyss ? '#b45cff' : '#4a5180');
        this.baseKey = 'arc'; this.typeKey = isAbyss ? 'ArcFlyerSwarm' : 'ArcFlyer'; this.noVariant = isAbyss;
        this.isLeft = isLeft; this.x = isLeft ? -30 : width + 30;
        this.startY = Math.max(40, y + 90); this.progress = progressOffset; this.bombTimer = 20; this.isAbyss = isAbyss;
    }
    update() {
        this.baseUpdate();
        this.progress += 0.0042;
        if (this.progress > 0) {
            this.x = this.isLeft ? -30 + (width + 60) * this.progress : width + 30 - (width + 60) * this.progress;
            this.y = this.startY + Math.sin(this.progress * Math.PI) * 140;
            this.bombTimer--;
            if (this.bombTimer <= 0 && this.x > 10 && this.x < width - 10 && !levelOverrides.noEnemyFire && !isAttract) {
                enemyBullets.push(new EnemyBullet(this.x, this.y + 6, 0, 3.6));
                if (this.isAbyss) { enemyBullets.push(new EnemyBullet(this.x, this.y + 6, -1.2, 3.4)); enemyBullets.push(new EnemyBullet(this.x, this.y + 6, 1.2, 3.4)); }
                this.bombTimer = Math.round((this.isAbyss ? 46 : 38) * enemyFireScale());
            }
        }
        if (this.progress >= 1) this.active = false;
        if (this.progress > 0) this.checkPlayerCollision();
    }
}

class Tank extends BaseEnemy {
    constructor(x, y, isSpecial = false, isAbyss = false) {
        const def = WORKSHOP.data.enemies[isAbyss ? 'TankSwarm' : 'Tank'];
        super(x, y, isAbyss ? sprites.tank_swarm : sprites.tank, def.hp, def.weight, isAbyss ? '#b45cff' : '#7d86b8');
        this.baseKey = 'tank'; this.typeKey = isAbyss ? 'TankSwarm' : 'Tank'; this.noVariant = isAbyss;
        this.speed = isAbyss ? 0.25 : 0.45; this.spawnTimer = 160; this.isAbyss = isAbyss;
    }
    update() {
        this.baseUpdate();
        this.y += this.speed;
        if (this.isAbyss && this.y > 0 && this.y < height * 0.65 && !isAttract) {
            this.spawnTimer--;
            if (this.spawnTimer <= 0) {
                if (Math.random() < 0.5) { enemies.push(new Kamikaze(this.x - 18, this.y + 20, 'swarm')); enemies.push(new Kamikaze(this.x + 18, this.y + 20, 'swarm')); }
                else for (let i = -1; i <= 1; i++) enemies.push(new Locator(this.x + i * 28, this.y + 22 + Math.abs(i) * -6, true));
                this.spawnTimer = 240;
            }
        }
        this.checkBounds(); this.checkPlayerCollision();
    }
}


// 水晶敌机：高耐久、慢速，击毁后迸出苍白水晶（高额 PT）
class CrystalLocator extends BaseEnemy {
    constructor(x, y, speedOverride = null) {
        const def = WORKSHOP.data.enemies.CrystalLocator;
        super(x, y, sprites.locator_crystal, def.hp, def.weight, '#e4c2ff');
        this.typeKey = 'CrystalLocator'; this.noVariant = true; this.isCrystal = true;
        this.speed = speedOverride || 0.8; this.vx = 0; this.wob = Math.random() * TAU;
    }
    update() {
        this.baseUpdate();
        this.y += this.speed;
        this.x += this.vx + Math.sin(this.age * 0.04 + this.wob) * 0.3;
        if (frameCount % 9 === 0 && particles.length < 280) particles.push(new Particle(this.x + (Math.random() - 0.5) * this.w, this.y + (Math.random() - 0.5) * this.h, Math.random() < 0.5 ? '#ffffff' : '#e4c2ff', 0, 0.3, 18, 'pixel'));
        this.checkBounds(); this.checkPlayerCollision();
    }
    draw(ctx) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.35 + Math.sin(frameCount * 0.1 + this.wob) * 0.15;
        ctx.drawImage(sprites.glowViolet, this.x - this.w, this.y - this.h, this.w * 2, this.h * 2);
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
        super.draw(ctx);
    }
}

// 变异炮台：双向螺旋弹幕
class MutantTurret extends BaseEnemy {
    constructor(x, y, isAbyss = false) {
        const def = WORKSHOP.data.enemies.MutantTurret;
        super(x, y, isAbyss ? sprites.turret_mutant_abyss : sprites.turret_mutant, def.hp * (isAbyss ? 1.5 : 1), def.weight, '#ff9a3c');
        this.typeKey = 'MutantTurret'; this.noVariant = true; this.isAbyss = isAbyss;
        this.targetY = 60 + Math.random() * 60; this.spin = Math.random() * TAU;
        this.fireInterval = Math.round(18 * Math.max(0.7, enemyFireScale())); this.shootTimer = 50;
    }
    update() {
        this.baseUpdate();
        if (this.y < this.targetY) this.y += 1.4;
        else if (!levelOverrides.noEnemyFire && !isAttract) {
            this.spin += 0.11;
            if (--this.shootTimer <= 0) {
                for (let k = 0; k < 2; k++) {
                    const a = this.spin + k * Math.PI;
                    enemyBullets.push(new EnemyBullet(this.x, this.y + 4, Math.cos(a) * 2.6, Math.abs(Math.sin(a)) * 2.6 + 0.9, 'spiral'));
                }
                this.shootTimer = this.fireInterval;
            }
        }
        this.checkBounds(); this.checkPlayerCollision();
    }
    draw(ctx) {
        super.draw(ctx);
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.6;
        const px = this.x + Math.cos(this.spin) * 8, py = this.y + 4 + Math.abs(Math.sin(this.spin)) * 6;
        ctx.drawImage(sprites.glowGold, px - 6, py - 6, 12, 12);
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
}

// ═══════════════════════ Boss：废铁主宰者 ═══════════════════════
class BossScrapDominator extends BaseEnemy {
    constructor(x, y, tier = 1, mk = 1) {
        initSprites();
        const mk2 = mk >= 2;
        super(x, y, mk2 ? sprites.boss_mk2 : sprites.boss_scrap, 1, 100, '#b45cff');
        const d = DIFF_CONFIG[currentDifficulty], B = WORKSHOP.data.boss || {};
        // 派生 Boss（熔炉巨像 / 织网女王）通过 variant() 覆盖外观与血量倍率
        const v = this.variant ? this.variant(tier, mk) : null;
        if (v) { this.sprite = v.sprite; this.w = v.sprite.width; this.h = v.sprite.height; this.particleColor = v.particle || this.particleColor; }
        this.mkMul = v ? v.hpMul : (mk2 ? 1.35 : 1);
        this.phase2Sprite = v ? v.phase2 : (mk2 ? sprites.boss_mk2_phase2 : sprites.boss_scrap_phase2);
        this.pal = v && v.pal ? v.pal : { node: ['glowViolet', 'glowRed'], core: [mk2 ? 'glowGold' : 'glowCyan', 'glowRed'], dot: ['#b45cff', '#ff2a55'], n: 6 };
        // 火力评估：按本局火力相对出击时的倍率加固装甲（亚线性，升级依然更快击破）
        this.fpRatio = !isAttract && player && typeof firepowerRatio === 'function' ? firepowerRatio() : 1;
        this.armorMul = Math.pow(clamp(this.fpRatio, 1, B.scaleCap || 120), B.scaleExp ?? 0.75);
        this.hp = d.bossHp * (1 + (tier - 1) * (B.tierStep ?? 0.15)) * this.mkMul * this.armorMul; this.maxHp = this.hp;
        this.typeKey = 'Boss'; this.tier = tier; this.mk = mk;
        // 锁血：每道阶段线都必须经过完整的转阶段演出，溢出伤害作废
        this.gates = (B.gates || [0.75, 0.5, 0.25]).slice(0, 3); this.locked = false; this.pendingPhase = 0; this.rain = null;
        this.phase = 1; this.state = 'ENTER'; this.timer = 120; this.targetX = width / 2; this.anchorY = 118;
        this.isSpecial = true; this.isBoss = true; this.noVariant = true;
        this.laserWarnTimer = 0; this.laserFireTimer = 0; this.laserX = x;
        this.attackCount = 0; this.spinAngle = 0; this.hoverT = 0;
        this.immune = 0; this.dashVX = 0; this.dashVY = 0; this.aimX = x; this.aimY = height;
        this.rushPass = 0; this.lastAttack = '';
        this.cdScale = [1, 0.85, 0.65, 0.55][currentDifficulty] * (v ? (v.cdMul || 1) : (mk2 ? 0.9 : 1));
        this.name = v ? v.name : (mk2 ? '主宰者 MK.II' : (tier > 1 ? `废铁主宰者 MK.${tier}` : '废铁主宰者'));
        this.sub = v ? v.sub : (mk2 ? 'DOMINATOR MK.II · REINFORCED' : (tier > 1 ? `SCRAP DOMINATOR MK.${tier}` : 'SCRAP DOMINATOR APPROACHING'));
        this.short = v ? v.short : '主宰者'; this.en = v ? v.en : 'DOMINATOR';
        this.alpha = 1; this.noContact = false;
        EventBus.emit('BOSS_SPAWNED', { boss: this, name: this.name });
    }
    get red() { return this.phase >= 3; }
    // 各阶段的招式权重
    attackTable(phase) {
        return {
            1: [['SPAWN', 0.22], ['RING', 0.28], ['AIMED', 0.22], ['LASER', 0.18], ['CHARGE', 0.10]],
            2: [['SPAWN', 0.12], ['RING', 0.20], ['SPIRAL', 0.22], ['LASER', 0.16], ['CHARGE', 0.12], ['TURRETS', 0.08], ['AIMED', 0.10]],
            3: [['SPAWN', 0.14], ['RING', 0.18], ['SPIRAL', 0.18], ['RUSH', 0.16], ['CHARGE', 0.14], ['LASER', 0.10], ['AIMED', 0.10]],
            4: [['RAIN', 0.22], ['SPIRAL', 0.18], ['RUSH', 0.14], ['CHARGE', 0.14], ['LASER', 0.12], ['RING', 0.10], ['AIMED', 0.10]]
        }[Math.min(4, phase)];
    }
    pickAttack() {
        const tbl = this.attackTable(this.phase);
        let pick = tbl[0][0];
        for (let tries = 0; tries < 3; tries++) {
            let r = Math.random(), acc = 0;
            for (const [n, w] of tbl) { acc += w; if (r <= acc) { pick = n; break; } }
            if (pick !== this.lastAttack) break;
        }
        this.lastAttack = pick; this.attackCount++;
        this.startAttack(pick);
    }
    startAttack(pick) {
        switch (pick) {
            case 'SPAWN': this.state = 'ATTACK_SPAWN'; this.timer = 45; break;
            case 'RING': this.state = 'ATTACK_RING'; this.timer = 75; break;
            case 'AIMED': this.state = 'ATTACK_AIMED'; this.timer = 90; break;
            case 'SPIRAL': this.state = 'ATTACK_SPIRAL'; this.timer = 150; break;
            case 'TURRETS': this.state = 'ATTACK_TURRETS'; this.timer = 30; break;
            case 'LASER': this.state = 'ATTACK_LASER'; this.laserWarnTimer = 70; this.laserFireTimer = 70; this.laserX = aimPoint().x; break;
            case 'CHARGE': this.state = 'CHARGE_WARN'; this.timer = 65; sfx('warning'); break;
            case 'RUSH': this.state = 'RUSH'; this.rushPass = 0; this.dashVX = this.x < width / 2 ? 8 : -8; this.timer = 0; break;
            case 'RAIN': this.state = 'ATTACK_RAIN'; this.timer = 110; this.startRain(); break;
        }
    }
    rest(t) { this.state = 'HOVER'; this.timer = Math.round(t * this.cdScale); }
    // 废铁雨：8 条纵向通道中 5 条落下重型残骸，先闪烁预警；保证玩家附近 1–2 条通道内有安全道
    startRain() {
        const n = 8, lw = width / n, pl = clamp(Math.floor(player.x / lw), 0, n - 1);
        const safe = new Set([clamp(pl + (Math.random() < 0.5 ? -1 : 1) * (1 + Math.floor(Math.random() * 2)), 0, n - 1)]);
        while (safe.size < 3) safe.add(Math.floor(Math.random() * n));
        const lanes = [];
        for (let i = 0; i < n; i++) if (!safe.has(i)) lanes.push(i);
        this.rain = { lanes, lw, t: 0, warn: 56, gap: 18, drops: currentDifficulty >= 2 ? 3 : 2 };
        sfx('rainWarn');
    }
    updateRain() {
        const r = this.rain;
        if (!r) return;
        const k = ++r.t - r.warn;
        if (k > 0 && (k - 1) % r.gap === 0 && k <= r.gap * r.drops) {
            for (const i of r.lanes) enemyBullets.push(new EnemyBullet((i + 0.5) * r.lw + (Math.random() - 0.5) * r.lw * 0.3, -12, 0, 3.4, 'big'));
            triggerShake(3, 4); sfx('explodeS');
        }
        if (k > r.gap * r.drops) this.rain = null;
    }
    // 触线：锁血 + 护盾展开 + 清屏，等冲锋收尾后进入转阶段演出
    lockPhase() {
        if (this.locked) return;
        this.locked = true; this.pendingPhase = this.phase + 1; this.rain = null;
        for (const b of enemyBullets) if (b.active && particles.length < 300) particles.push(new Particle(b.x, b.y, '#e4c2ff', 0, 0, 8));
        enemyBullets.length = 0;
        triggerShake(10, 14); hitStop(6); flashScreen('255,255,255', 0.3);
        effects.push(new RingFX(this.x, this.y, 96, '#ffffff', 18, 3));
        sfx('bossLock');
        EventBus.emit('BOSS_LOCK', { phase: this.pendingPhase });
    }
    beginShift() {
        const B = WORKSHOP.data.boss || {};
        this.state = 'SHIFT'; this.timer = this.shiftTotal = B.shift || 150; this.shiftAt = Math.round(this.timer * 0.55);
        this.laserWarnTimer = this.laserFireTimer = 0;
        sfx('bossCharge');
    }
    enterPhase(n) {
        this.phase = n;
        if (n >= 3 && this.phase2Sprite) this.sprite = this.phase2Sprite;
        triggerShake(18, 30); hitStop(8); flashScreen(n >= 3 ? '255,42,85' : '180,92,255', 0.55);
        createExplosion(this.x, this.y, n >= 3 ? '#ff2a55' : this.pal.dot[0], 44, 'big');
        // 阶段掉落：2 能量 + 1 修复
        for (let i = 0; i < 2; i++) items.push(new Item(this.x + (i ? 24 : -24), this.y + 20, 'energy', 20));
        items.push(new Item(this.x, this.y + 30, 'hp', { isElite: false }));
        if (!levelOverrides.noEnemyFire) this.signature(n);
        if (n >= 4) this.cdScale *= (WORKSHOP.data.boss || {}).p4Haste || 0.8;
        EventBus.emit('BOSS_PHASE', { phase: n });
        sfx('bossPhase');
    }
    // 转阶段招牌攻击（护盾仍在，玩家专心躲避）
    signature(n) {
        const ring = (cnt, sp, off, type) => { for (let i = 0; i < cnt; i++) { const a = TAU / cnt * (i + off); enemyBullets.push(new EnemyBullet(this.x, this.y, Math.cos(a) * sp, Math.sin(a) * sp, type)); } };
        if (n === 2) {
            // 装甲碎裂：两圈交错弹幕
            const cnt = currentDifficulty >= 2 ? 22 : 18;
            ring(cnt, 2.3, 0);
            pendingFX.push({ at: frameCount + 14, fn: () => { if (this.active && this.hp > 0) ring(cnt, 2.0, 0.5); } });
            for (let i = 0; i < 10 && particles.length < 300; i++) particles.push(new Particle(this.x + rnd(-40, 40), this.y + rnd(-20, 20), '#7d86b8', rnd(-3, 3), rnd(-2, 3), 30, 'debris'));
        } else if (n === 3) {
            // 半血爆发：召唤三架高威胁游荡机 + 12 发追踪弹
            for (let i = 0; i < 3; i++) window.spawnEnemyByType('WandererHigh', width * (0.25 + i * 0.25), { y: this.y + 10, side: null });
            ring(12, 2.2, 0, 'homing');
        } else if (n === 4) {
            // 核心过载：三圈加速环 + 解锁后立即进入螺旋
            for (let k = 0; k < 3; k++) pendingFX.push({ at: frameCount + k * 12, fn: () => { if (this.active && this.hp > 0) ring(16, 1.8 + k * 0.45, k * 0.33, k === 1 ? 'big' : 'normal'); } });
            this.afterShift = 'SPIRAL';
        }
    }
    takeDamage(amount, showText = true, isCrit = false, damageType = 'normal') {
        if (this.hp <= 0) return;
        if (this.locked || this.immune > 0) { if (showText && config.dmgText && frameCount % 6 === 0 && !isAttract) pushFloatingText(this.x + (Math.random() - 0.5) * 40, this.y - 30, 'IMMUNE', '#7d86b8', false, false, '', 6); return; }
        if (!isAttract) amount = Mods.dmgIn(this, amount, isCrit, damageType);
        if (this.state === 'CHARGE_DASH') amount *= 0.2;   // 冲锋时装甲闭合
        // 锁血：伤害不会越过下一道阶段线
        const gate = this.phase <= this.gates.length ? this.gates[this.phase - 1] * this.maxHp : 0;
        if (gate > 0 && this.hp - amount <= gate) {
            const real = this.hp - gate;
            if (real > 0.05) super.takeDamage(real, showText, isCrit, damageType, true);
            this.hp = gate;
            this.lockPhase();
            return;
        }
        super.takeDamage(amount, showText, isCrit, damageType, true);
    }
    update() {
        if (endingState === 'bossDead' || this.hp <= 0) return;
        this.age++; if (this.flash > 0) this.flash--;
        if (this.immune > 0) this.immune--;
        this.spinAngle += this.red ? (this.locked ? 0.09 : 0.05) : (this.locked ? 0.06 : 0.025);
        const noFire = levelOverrides.noEnemyFire;
        if (this.locked && this.state !== 'SHIFT' && this.state !== 'CHARGE_DASH' && this.state !== 'CHARGE_RETURN') this.beginShift();
        if (this.rain) this.updateRain();
        const tg = aimPoint();

        if (this.state === 'SHIFT') {
            // 转阶段：回到中央蓄能 → 释放招牌攻击 → 护盾解除
            this.timer--;
            this.x += (width / 2 - this.x) * 0.05;
            this.y += (this.anchorY - 8 - this.y) * 0.08;
            if (this.timer > this.shiftAt) {
                if (frameCount % 2 === 0 && particles.length < 300) {
                    const a = Math.random() * TAU, r = 90 + Math.random() * 40, c = this.pendingPhase >= 3 ? '#ff2a55' : '#e4c2ff';
                    particles.push(new Particle(this.x + Math.cos(a) * r, this.y + Math.sin(a) * r * 0.8, c, -Math.cos(a) * r / 13, -Math.sin(a) * r * 0.8 / 13, 13, 'spark'));
                }
            } else if (this.timer === this.shiftAt) this.enterPhase(this.pendingPhase);
            if (this.timer <= 0) {
                this.locked = false; this.pendingPhase = 0; this.targetX = width / 2;
                const after = this.afterShift; this.afterShift = null;
                if (after && !noFire) { this.startAttack(after); this.lastAttack = after; }
                else { this.state = 'HOVER'; this.timer = 30; }
            }
        } else if (this.state === 'ENTER') {
            this.y += 1.1;
            if (this.y >= this.anchorY) { this.state = 'HOVER'; this.timer = 60; }
        } else if (this.state === 'HOVER') {
            this.hoverT++;
            this.x += (this.targetX - this.x) * 0.025;
            this.y += (this.anchorY + Math.sin(this.hoverT * 0.03) * 8 - this.y) * 0.1;
            this.timer--;
            if (this.timer <= 0 && !noFire) this.pickAttack();
            if (Math.abs(this.targetX - this.x) < 10 && Math.random() < 0.03) this.targetX = 70 + Math.random() * (width - 140);
        } else if (this.state === 'ATTACK_SPAWN') {
            if (--this.timer === 0) {
                if (currentDifficulty >= 2) {
                    const colW = width / 5;
                    for (let i = 1; i <= 4; i++) { const e = new Locator(colW * i, this.y + 40, true, false, 2.0); e.isBossMinion = true; enemies.push(e); }
                } else {
                    for (let i = 0; i < 4; i++) { const e = new Locator(this.x + (i - 1.5) * 36, this.y + 40); e.isBossMinion = true; enemies.push(e); }
                }
                this.rest(70);
            }
        } else if (this.state === 'ATTACK_RING') {
            this.timer--;
            if (this.timer % 15 === 0) {
                const n = (this.phase === 1 ? 12 : 16) + (currentDifficulty >= 2 ? 4 : 0) + (this.mk >= 2 ? 4 : 0), off = (this.timer / 15) * 0.22;
                for (let i = 0; i < n; i++) { const a = TAU / n * i + off; enemyBullets.push(new EnemyBullet(this.x, this.y, Math.cos(a) * 2.6, Math.sin(a) * 2.6)); }
                sfx('enemyShot', { x: this.x });
            }
            if (this.timer <= 0) this.rest(90);
        } else if (this.state === 'ATTACK_AIMED') {
            // 两翼炮舱交替瞄准扇射
            this.timer--;
            if (this.timer % 22 === 0) {
                const side = (this.timer / 22) % 2 ? -1 : 1;
                const gx = this.x + side * 36, gy = this.y + 30;
                const base = Math.atan2(tg.y - gy, tg.x - gx);
                const n = (this.phase <= 2 ? 3 : 5) + (currentDifficulty >= 3 ? 2 : 0);
                for (let i = 0; i < n; i++) { const a = base + (i - (n - 1) / 2) * 0.18; enemyBullets.push(new EnemyBullet(gx, gy, Math.cos(a) * 3.4, Math.sin(a) * 3.4, i === (n - 1) / 2 ? 'big' : 'normal')); }
            }
            if (this.timer <= 0) this.rest(80);
        } else if (this.state === 'ATTACK_SPIRAL') {
            this.timer--;
            if (this.timer % 5 === 0) {
                const arms = this.phase >= 4 || this.mk >= 2 ? 4 : 3;
                for (let k = 0; k < arms; k++) { const a = this.spinAngle * 3 + k * TAU / arms; enemyBullets.push(new EnemyBullet(this.x, this.y, Math.cos(a) * 2.4, Math.sin(a) * 2.4, this.mk >= 2 && k % 2 ? 'spiral' : 'normal')); }
            }
            if (this.timer <= 0) this.rest(80);
        } else if (this.state === 'ATTACK_RAIN') {
            // 升空压阵；精英以上难度在残骸落下时穿插瞄准扇射
            this.timer--;
            this.x += (width / 2 - this.x) * 0.03;
            this.y += (this.anchorY - 22 - this.y) * 0.06;
            if (currentDifficulty >= 2 && (this.timer === 70 || this.timer === 34)) {
                const base = Math.atan2(tg.y - this.y, tg.x - this.x);
                for (let i = -1; i <= 1; i++) enemyBullets.push(new EnemyBullet(this.x, this.y + 24, Math.cos(base + i * 0.2) * 3, Math.sin(base + i * 0.2) * 3));
            }
            if (this.timer <= 0) this.rest(60);
        } else if (this.state === 'ATTACK_TURRETS') {
            if (--this.timer === 0) {
                window.spawnEnemyByType('TurretSwarm', 40, { y: 60, isDumbFire: true, fireInterval: 36 });
                window.spawnEnemyByType('TurretSwarm', width - 40, { y: 60, isDumbFire: true, fireInterval: 36 });
                this.rest(90);
            }
        } else if (this.state === 'ATTACK_LASER') {
            this.x += (this.laserX - this.x) * 0.06;
            if (this.laserWarnTimer > 0) {
                this.laserWarnTimer--;
                if (this.laserWarnTimer === 30) sfx('warning');
            } else if (this.laserFireTimer > 0) {
                this.laserFireTimer--;
                if (Math.abs(player.x - this.x) < 26 && player.y > this.y) player.takeDamage(20 * DIFF_CONFIG[currentDifficulty].dmgMod, false, 'special');
                for (const dcy of decoys) if (dcy.active && Math.abs(dcy.x - this.x) < 26) dcy.absorb(4);
                triggerShake(3, 2);
                if (frameCount % 3 === 0) particles.push(new Particle(this.x + (Math.random() - 0.5) * 40, height - 4, '#ff2a55', (Math.random() - 0.5) * 6, -Math.random() * 6, 16, 'spark'));
            } else { this.rest(90); this.targetX = 70 + Math.random() * (width - 140); }
        } else if (this.state === 'CHARGE_WARN') {
            // 蓄力：前 33 帧持续追踪，之后锁定冲锋方向（锁定瞬间通道闪白并提示音）
            this.timer--;
            if (this.timer > 32) { this.aimX = tg.x; this.aimY = Math.max(tg.y, this.y + 200); }
            else if (this.timer === 32 && !isAttract) sfx('bossLock', { x: this.x });
            this.x += (Math.random() - 0.5) * 2;
            if (this.timer <= 0) {
                const sp = 14 + currentDifficulty * 1.5;
                const dx = this.aimX - this.x, dy = this.aimY - this.y, d = Math.hypot(dx, dy) || 1;
                this.dashVX = dx / d * sp; this.dashVY = dy / d * sp;
                this.state = 'CHARGE_DASH'; this.timer = 0;
                triggerShake(6, 10); sfx('explodeL');
            }
        } else if (this.state === 'CHARGE_DASH') {
            this.x += this.dashVX; this.y += this.dashVY; this.timer++;
            // 冲锋路径上的己方小兵直接碾碎
            for (const e of enemies) if (e !== this && e.active && !e.isBoss && (e.x - this.x) ** 2 + (e.y - this.y) ** 2 < 1600) e.die(false);
            if (currentDifficulty >= 2 && this.timer % 4 === 0 && (!player || this.y > player.y)) {
                enemyBullets.push(new EnemyBullet(this.x - 20, this.y, -1.6, 0.6));
                enemyBullets.push(new EnemyBullet(this.x + 20, this.y, 1.6, 0.6));
            }
            if (frameCount % 2 === 0) particles.push(new Particle(this.x + (Math.random() - 0.5) * 50, this.y - 30, this.red ? '#ff2a55' : '#b45cff', -this.dashVX * 0.2, -this.dashVY * 0.2, 16, 'spark'));
            if (this.y > height - 70 || this.x < 30 || this.x > width - 30 || this.timer > 60) { this.state = 'CHARGE_RETURN'; triggerShake(10, 12); createExplosion(this.x, this.y + 30, '#ffd23f', 18); }
        } else if (this.state === 'CHARGE_RETURN') {
            this.x += (clamp(this.x, 70, width - 70) - this.x) * 0.1;
            this.y += (this.anchorY - this.y) * 0.06;
            if (Math.abs(this.y - this.anchorY) < 4) this.rest(70);
        } else if (this.state === 'RUSH') {
            // 横扫：两趟往返，沿途扇形下压
            this.x += this.dashVX; this.timer++;
            this.y += (this.anchorY + 40 - this.y) * 0.08;
            if (this.timer % 15 === 0) {
                for (let i = 0; i < 5; i++) { const a = Math.PI / 2 + (i - 2) * 0.22; enemyBullets.push(new EnemyBullet(this.x, this.y + 30, Math.cos(a) * 3, Math.sin(a) * 3)); }
            }
            if ((this.dashVX > 0 && this.x > width - 60) || (this.dashVX < 0 && this.x < 60)) {
                this.dashVX *= -1; this.rushPass++;
                if (this.rushPass >= 2) { this.rest(80); this.targetX = width / 2; }
            }
        } else if (this.updateVariant) this.updateVariant(tg, noFire);
        // 冲锋结束回收时装甲闭合、不造成撞击伤害（避免冲锋后的连续判定）
        if (player && !player.demo && this.state !== 'CHARGE_RETURN' && !this.noContact) {
            if (this.state === 'CHARGE_DASH') this.checkPlayerCollision(false, 34, this.dashR());
            else this.checkPlayerCollision(false, 40);
        }
    }
    onBossDefeated() { EventBus.emit('BOSS_DEFEATED', { boss: this }); }
    // 冲锋撞击判定半径（预警通道半宽与之相同）
    dashR() { return this.w * 0.4 + 8; }
    // 预警层：画在敌弹之上，保证在弹幕里也看得清
    drawWarn(ctx) {
        if (this.state !== 'CHARGE_WARN' || endingState !== 'none' || this.hp <= 0) return;
        const k = 1 - this.timer / 65, ang = Math.atan2(this.aimY - this.y, this.aimX - this.x), R = this.dashR();
        const locked = this.timer <= 32, flashW = locked && this.timer > 28;
        ctx.save(); ctx.translate(this.x, this.y); ctx.rotate(ang - Math.PI / 2);
        ctx.fillStyle = flashW ? 'rgba(255,255,255,0.55)' : locked ? `rgba(255,42,85,${0.38 + (frameCount % 6 < 3 ? 0.1 : 0)})` : `rgba(255,42,85,${0.1 + k * 0.18})`;
        ctx.fillRect(-R, this.h * 0.3, R * 2, height * 1.5);
        ctx.fillStyle = locked ? '#ff2a55' : 'rgba(255,42,85,0.6)';
        ctx.fillRect(-R, this.h * 0.3, 2, height * 1.5); ctx.fillRect(R - 2, this.h * 0.3, 2, height * 1.5);
        ctx.fillStyle = `rgba(255,210,63,${0.4 + k * 0.5})`;
        for (let yy = this.h * 0.3 + 20 + (frameCount * 4) % 40; yy < height * 1.5; yy += 40) { ctx.fillRect(-10, yy, 20, 3); ctx.fillRect(-6, yy + 4, 12, 3); }
        ctx.restore();
    }
    draw(ctx) {
        const red = this.red;
        // 废铁雨预警：危险通道闪烁 + 顶部下落箭头
        const rn = this.rain;
        if (rn && rn.t < rn.warn + 4 && endingState === 'none') {
            const k = Math.min(1, rn.t / rn.warn), blink = frameCount % 8 < 4;
            for (const i of rn.lanes) {
                const x0 = i * rn.lw, cx = x0 + rn.lw / 2;
                ctx.fillStyle = `rgba(255,42,85,${0.05 + k * 0.12 + (blink ? 0.05 : 0)})`;
                ctx.fillRect(x0 + 4, 0, rn.lw - 8, height);
                ctx.fillStyle = `rgba(255,154,175,${0.45 + k * 0.5})`;
                for (let j = 0; j < 3; j++) { const yy = 96 + j * 12 + (frameCount * 2) % 12; ctx.fillRect(cx - 6, yy, 12, 2); ctx.fillRect(cx - 3, yy + 2, 6, 2); }
            }
        }
        // 轨道浮游节点
        const P = this.pal, ci = red ? 1 : 0, n = P.n || 6, R = 58, A = this.alpha ?? 1;
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = A;
        for (let i = 0; i < n; i++) {
            const a = this.spinAngle + TAU / n * i;
            const px = this.x + Math.cos(a) * R, py = this.y + Math.sin(a) * R * 0.45;
            ctx.drawImage(sprites[P.node[ci]] || sprites.glowViolet, px - 7, py - 7, 14, 14);
        }
        const pulse = (this.phase === 4 ? 0.7 : 0.5) + Math.sin(this.age * (this.phase === 4 ? 0.25 : 0.12)) * 0.25;
        ctx.globalAlpha = pulse * A;
        ctx.drawImage(sprites[P.core[ci]] || sprites.glowCyan, this.x - 40, this.y - 46, 80, 80);
        if (this.immune > 0 && A >= 1) { ctx.globalAlpha = 0.35 + (this.immune % 8 < 4 ? 0.25 : 0); ctx.drawImage(sprites.glowWhite, this.x - 60, this.y - 60, 120, 120); }
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
        const shake = this.state === 'CHARGE_WARN' ? (Math.random() - 0.5) * 3 : 0;
        ctx.globalAlpha = A;
        ctx.drawImage(this.sprite, this.x - this.w / 2 + shake, this.y - this.h / 2 + 6);
        if (this.flash > 0) { ctx.globalAlpha = A * 0.4; ctx.drawImage(flashOf(this.sprite), this.x - this.w / 2 + shake, this.y - this.h / 2 + 6); ctx.globalAlpha = A; }
        for (let i = 0; i < n; i++) {
            const a = this.spinAngle + TAU / n * i;
            if (Math.sin(a) < 0) continue;
            const px = this.x + Math.cos(a) * R, py = this.y + Math.sin(a) * R * 0.45;
            ctx.fillStyle = P.dot[ci]; ctx.fillRect(px - 3, py - 3, 6, 6);
            ctx.fillStyle = '#ffffff'; ctx.fillRect(px - 1, py - 2, 2, 2);
        }
        ctx.globalAlpha = 1;
        // 锁血护盾：像素点阵椭圆 + 蓄能核心
        if (this.locked && endingState === 'none') {
            const t = this.age, R1 = 64 + Math.sin(t * 0.2) * 2, hot = this.pendingPhase >= 3;
            ctx.globalCompositeOperation = 'lighter';
            if (this.state === 'SHIFT' && this.timer > this.shiftAt) {
                const k = 1 - (this.timer - this.shiftAt) / Math.max(1, this.shiftTotal - this.shiftAt), s = 24 + k * 70;
                ctx.globalAlpha = 0.25 + k * 0.55;
                ctx.drawImage(hot ? sprites.glowRed : sprites.glowViolet, this.x - s / 2, this.y - s / 2, s, s);
            }
            ctx.globalAlpha = 0.2 + Math.sin(t * 0.3) * 0.06;
            ctx.drawImage(sprites.glowWhite, this.x - 72, this.y - 72, 144, 144);
            ctx.globalAlpha = 0.9;
            for (let i = 0; i < 32; i++) {
                const a = TAU / 32 * i + t * 0.03;
                ctx.fillStyle = (i + (t >> 2)) % 4 === 0 ? '#ffffff' : (hot ? '#ff9aaf' : '#e4c2ff');
                ctx.fillRect(Math.round(this.x + Math.cos(a) * R1) - 1, Math.round(this.y + Math.sin(a) * R1 * 0.82) - 1, 3, 3);
            }
            ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
        }
        if (this.state === 'ATTACK_LASER' && endingState === 'none') {
            if (this.laserWarnTimer > 0) {
                const k = 1 - this.laserWarnTimer / 70;
                ctx.fillStyle = `rgba(255,42,85,${0.12 + k * 0.25 + (frameCount % 6 < 3 ? 0.1 : 0)})`;
                ctx.fillRect(this.x - 26, this.y + 30, 52, height);
                ctx.fillStyle = `rgba(255,154,175,${0.5 + k * 0.5})`;
                ctx.fillRect(this.x - 1, this.y + 30, 2, height);
            } else if (this.laserFireTimer > 0) {
                const w = 26 + Math.sin(frameCount * 0.9) * 4;
                ctx.globalCompositeOperation = 'lighter';
                ctx.fillStyle = 'rgba(255,42,85,0.55)'; ctx.fillRect(this.x - w, this.y + 26, w * 2, height);
                ctx.fillStyle = 'rgba(255,154,175,0.8)'; ctx.fillRect(this.x - w * 0.5, this.y + 26, w, height);
                ctx.fillStyle = '#ffffff'; ctx.fillRect(this.x - 4, this.y + 26, 8, height);
                ctx.drawImage(sprites.glowRed, this.x - 40, this.y + 6, 80, 50);
                ctx.globalCompositeOperation = 'source-over';
            }
        }
        if (this.drawVariant) this.drawVariant(ctx);
    }
}

// ═══════════════════════ 掉落物 ═══════════════════════
class Item {
    constructor(x, y, type, value, overrideColor = null) {
        this.x = x; this.y = y; this.type = type; this.value = value; this.active = true;
        this.vy = 1.0; this.vx = (Math.random() - 0.5) * 1.6; this.color = overrideColor; this.life = type === 'combo_reward' ? 720 : 420;
        this.pop = 8;
        if (type === 'hp') this.sprite = sprites.hp;
        else if (type === 'pt_core') this.sprite = sprites.pt_core;
        else if (type === 'energy') this.sprite = sprites.energy_crystal;
        else if (type === 'crystal') this.sprite = sprites.pale_crystal;
        else this.sprite = sprites.pt_shard;
        this.w = this.sprite.width; this.h = this.sprite.height;
        this.seed = Math.random() * 10;
    }
    update() {
        if (!player || player.hp <= 0) return;
        if (this.type === 'combo_reward') {
            if (frameCount % 2 === 0) particles.push(new Particle(this.x, this.y, this.color || '#00e5ff', 0, 0, 12, 'spark'));
            const dx = shopBtnRect.x - this.x, dy = shopBtnRect.y - this.y, dist = Math.sqrt(dx * dx + dy * dy) || 1;
            const sp = Math.min(16, 4 + (720 - this.life) * 0.4);
            this.x += dx / dist * sp; this.y += dy / dist * sp; this.life--;
            if (dist < 18) {
                const v = this.value * Mods.ptMul();
                this.active = false; player.pt += v; stats.ptEarned += v;
                EventBus.emit('PT_GAINED', { amount: v, big: true });
                sfx('combo');
            }
            return;
        }
        this.life--;
        if (this.pop > 0) { this.pop--; this.x += this.vx; this.y -= this.pop * 0.25; }
        const dx = player.x - this.x, dy = player.y - this.y, distSq = dx * dx + dy * dy;
        const mr = player.magnetRadius;
        if (distSq < mr * mr || this.life < 0) {
            const dist = Math.sqrt(distSq) || 1;
            const sp = 3 + (1 - Math.min(1, dist / mr)) * 9;
            this.x += dx / dist * sp; this.y += dy / dist * sp;
        } else this.y += this.vy;
        if (distSq < 26 * 26) {
            this.active = false;
            if (this.type === 'crystal') {
                const v = this.value * Mods.ptMul();
                player.pt += v; stats.ptEarned += v; stats.crystals = (stats.crystals || 0) + 1;
                EventBus.emit('PT_GAINED', { amount: v, big: true });
                pushFloatingText(player.x, player.y - 30, '+' + v.toFixed(1), '#e4c2ff', false, false, '', 7);
                if (!isAttract) sfx('pickupEnergy');
            } else if (this.type.startsWith('pt')) {
                const v = this.value * Mods.ptMul();
                player.pt += v; stats.ptEarned += v;
                EventBus.emit('PT_GAINED', { amount: v });
                if (!isAttract) sfx('pickup');
            } else if (this.type === 'hp') {
                const amt = this.value.isElite ? player.maxHp * 0.6 : player.maxHp * 0.15 * (1 + (player.upgrades.heal_up || 0) * 0.5) * (player.ship.healMul || 1);
                player.heal(amt, this.value.isElite);
                if (!isAttract) sfx('pickupHP');
                for (let i = 0; i < 12; i++) particles.push(new Particle(player.x, player.y, '#3dff8a', Math.cos(i / 12 * TAU) * 2.5, Math.sin(i / 12 * TAU) * 2.5, 18, 'spark'));
            } else if (this.type === 'energy') {
                gainSkillEnergy(this.value * Mods.energyPickup());
                pushFloatingText(player.x, player.y - 30, '+ENG', '#00e5ff', false, false, '', 7);
                if (!isAttract) sfx('pickupEnergy');
            }
        }
        if (this.y > height + 30) this.active = false;
    }
    draw(ctx) {
        if (this.type === 'combo_reward') {
            ctx.globalCompositeOperation = 'lighter';
            ctx.drawImage(sprites.glowGold, this.x - 12, this.y - 12, 24, 24);
            ctx.globalCompositeOperation = 'source-over';
            return;
        }
        if (this.life < 120 && this.life % 10 < 5) return;
        const bob = Math.sin(frameCount * 0.12 + this.seed) * 2;
        if (this.type !== 'pt_shard') {
            const g = this.type === 'hp' ? sprites.glowGreen : (this.type === 'energy' ? sprites.glowCyan : (this.type === 'crystal' ? sprites.glowViolet : sprites.glowGold));
            ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.55;
            ctx.drawImage(g, this.x - 14, this.y - 14 + bob, 28, 28);
            ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
        }
        ctx.drawImage(this.sprite, this.x - this.w / 2, this.y - this.h / 2 + bob);
    }
}

// ═══════════════════════ 粒子 / 特效 ═══════════════════════
class Particle {
    constructor(x, y, color, vx, vy, life, kind = 'pixel') {
        this.x = x; this.y = y; this.color = color; this.vx = vx; this.vy = vy;
        this.life = life; this.maxLife = life; this.kind = kind; this.active = true;
        this.size = kind === 'debris' ? 2 + Math.random() * 3 : 1 + Math.random() * 2.5;
        this.drag = kind === 'debris' ? 0.96 : 0.9;
    }
    update() {
        this.x += this.vx; this.y += this.vy;
        this.vx *= this.drag; this.vy *= this.drag;
        if (this.kind === 'debris') this.vy += 0.06;
        if (--this.life <= 0) this.active = false;
    }
    draw(ctx) {
        const k = this.life / this.maxLife;
        ctx.globalAlpha = k;
        ctx.fillStyle = this.color;
        const s = this.size;
        if (this.kind === 'spark') {
            // 拖尾：沿速度方向叠两枚像素，避免逐粒子旋转
            ctx.fillRect(this.x - s / 2, this.y - s / 2, s, s);
            ctx.globalAlpha = k * 0.55;
            ctx.fillRect(this.x - this.vx * 1.4 - s / 2, this.y - this.vy * 1.4 - s / 2, s, s);
            ctx.globalAlpha = k * 0.25;
            ctx.fillRect(this.x - this.vx * 2.8 - s / 2, this.y - this.vy * 2.8 - s / 2, s, s);
        } else ctx.fillRect(Math.round(this.x), Math.round(this.y), s, s);
        ctx.globalAlpha = 1;
    }
}

class RingFX {
    constructor(x, y, maxR, color = '#b45cff', life = 16, width = 3) {
        this.x = x; this.y = y; this.r = 2; this.maxR = maxR; this.color = color; this.life = life; this.maxLife = life; this.lw = width; this.active = true;
    }
    update() { this.r += (this.maxR - this.r) * 0.28; if (--this.life <= 0) this.active = false; }
    draw(ctx) {
        ctx.globalAlpha = this.life / this.maxLife;
        ctx.strokeStyle = this.color; ctx.lineWidth = this.lw * (this.life / this.maxLife) + 1;
        ctx.beginPath(); ctx.arc(this.x, this.y, this.r, 0, TAU); ctx.stroke();
        ctx.globalAlpha = 1;
    }
}
const AOEEffect = RingFX; // 兼容旧名

class FlashFX {
    constructor(x, y, r, sprite, life = 10) { this.x = x; this.y = y; this.r = r; this.sprite = sprite; this.life = life; this.maxLife = life; this.active = true; this.additive = true; }
    update() { if (--this.life <= 0) this.active = false; }
    draw(ctx) {
        const k = this.life / this.maxLife, r = this.r * (1.2 - k * 0.4);
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = k;
        ctx.drawImage(this.sprite, this.x - r, this.y - r, r * 2, r * 2);
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
}

// 余烬：持续灼烧区域
class BurnZone {
    constructor(x, y, dmg, r = 30) { this.x = x; this.y = y; this.dmg = dmg; this.r = r; this.life = 54; this.active = true; }
    update() {
        this.life--; this.y += 0.4;
        if (this.life % 9 === 0) {
            for (const e of enemies) if (e.active && e.hp > 0 && (e.x - this.x) ** 2 + (e.y - this.y) ** 2 < (this.r + e.w * e.scale / 2) ** 2) { e.takeDamage(this.dmg, true, false, 'aoe'); Mods.ignite(e, this.dmg); }
        }
        if (this.life % 3 === 0 && particles.length < 300) particles.push(new Particle(this.x + (Math.random() - 0.5) * this.r * 1.4, this.y + (Math.random() - 0.5) * this.r, Math.random() < 0.5 ? '#ff9a3c' : '#ffd23f', 0, -1 - Math.random(), 16, 'spark'));
        if (this.life <= 0) this.active = false;
    }
    draw(ctx) {
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, this.life / 20) * 0.5;
        ctx.drawImage(sprites.glowGold, this.x - this.r, this.y - this.r, this.r * 2, this.r * 2);
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
}

class DamageText {
    constructor(x, y, amtStr, colStr, isP = false, isC = false, pre = "", fS = 8) {
        this.x = x; this.y = y; this.fontSize = fS;
        let disp = amtStr;
        if (typeof amtStr === 'number') disp = amtStr < 10 && amtStr % 1 !== 0 ? amtStr.toFixed(1) : Math.floor(amtStr);
        this.text = (isP ? "-" : pre) + disp + (isC && typeof amtStr === 'number' ? "!" : "");
        this.color = colStr || '#ffffff'; this.life = 42; this.maxLife = 42;
        const ph = WORKSHOP.data.physics;
        if (isP) { this.vx = (Math.random() - 0.5) * ph.dmg_text_player_speed_x; this.vy = ph.dmg_text_player_speed_y - Math.random() * 2; this.gravity = ph.dmg_text_player_gravity; }
        else { this.vx = (Math.random() - 0.5) * 1.5; this.vy = -2.4 - Math.random() * 1.5; this.gravity = 0.14; }
        this.active = true; this.isCrit = isC;
    }
    update() { this.x += this.vx; this.y += this.vy; this.vy += this.gravity; if (--this.life <= 0) this.active = false; }
    draw(ctx) {
        const p = 1 - this.life / this.maxLife;
        ctx.globalAlpha = this.life < 14 ? this.life / 14 : 1;
        let s = p < 0.15 ? 0.6 + (p / 0.15) * 0.8 : 1.4 - Math.min(1, (p - 0.15) / 0.3) * 0.4;
        if (this.isCrit) s *= 1.35;
        ctx.save(); ctx.translate(this.x, this.y); ctx.scale(s, s);
        ctx.font = `${this.fontSize}px "Press Start 2P", monospace`; ctx.textAlign = 'center';
        ctx.lineWidth = 3; ctx.strokeStyle = '#05060f'; ctx.strokeText(this.text, 0, 0);
        ctx.fillStyle = this.color; ctx.fillText(this.text, 0, 0);
        ctx.restore(); ctx.globalAlpha = 1;
    }
}

function pushFloatingText(x, y, amt, col, isP, isC = false, pre = "", fS = 8) {
    if (isAttract) return;
    if (floatingTexts.length > 60) floatingTexts.shift();
    floatingTexts.push(new DamageText(x, y, amt, col, isP, isC, pre, fS));
}

function createExplosion(x, y, col, count, size = 'mid') {
    if (particles.length > 380) count = Math.min(count, 6);
    const big = size === 'big', small = size === 'small';
    for (let i = 0; i < count; i++) {
        const a = Math.random() * TAU, sp = (small ? 0.8 : 1.4) + Math.random() * (big ? 7 : 4.5);
        particles.push(new Particle(x, y, Math.random() < 0.25 ? '#ffffff' : col, Math.cos(a) * sp, Math.sin(a) * sp, 16 + Math.random() * (big ? 34 : 18), Math.random() < 0.55 ? 'spark' : 'debris'));
    }
    if (!small) {
        effects.push(new FlashFX(x, y, big ? 70 : 26, sprites.glowWhite, big ? 16 : 9));
        effects.push(new RingFX(x, y, big ? 110 : 34, col, big ? 26 : 14, big ? 5 : 2));
    }
}

function triggerAOE(x, y, exDmg = null, exR = null) {
    const level = player.eq('aoe');
    if (level === 0 && exDmg === null) return;
    const radius = (exR !== null ? exR : (40 + level * 15)) * Mods.blastR();
    const dmg = exDmg !== null ? exDmg : player.damage * (level * 0.2);
    effects.push(new RingFX(x, y, radius, '#ff9a3c', 14, 2));
    if (exDmg === null || Math.random() < 0.4) createExplosion(x, y, '#ff9a3c', 5, 'small');
    for (const e of enemies) {
        if (!e.active || e.hp <= 0) continue;
        if ((e.x - x) ** 2 + (e.y - y) ** 2 < (radius + e.w / 2 * e.scale) ** 2) {
            const isCrit = Math.random() < player.critRate;
            e.takeDamage(isCrit ? dmg * player.critDamage : dmg, Math.random() < 0.35, isCrit, 'aoe');
        }
    }
    if ((level >= 3 || Mods.lv('p_shrapnel') >= 3) && exDmg === null) {
        for (const b of enemyBullets) if (b.active && (b.x - x) ** 2 + (b.y - y) ** 2 < (radius + 8) ** 2) { b.active = false; particles.push(new Particle(b.x, b.y, '#ffffff', 0, 0, 6)); }
    }
}

// 原型二式：短程爆破弹
function triggerP2Explosion(x, y, dmg) {
    const r = 24 * Mods.blastR(), d = dmg * (currentDifficulty === 3 ? 0.6 : 0.75);
    effects.push(new RingFX(x, y, r, '#ff9a3c', 10, 2));
    effects.push(new FlashFX(x, y, 16, sprites.glowGold, 7));
    if (particles.length < 300) for (let i = 0; i < 4; i++) particles.push(new Particle(x, y, Math.random() < 0.5 ? '#ff9a3c' : '#fff3b0', (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4, 12, 'spark'));
    for (const e of enemies) if (e.active && e.hp > 0 && (e.x - x) ** 2 + (e.y - y) ** 2 < (r + e.w * e.scale / 2) ** 2) e.takeDamage(d, Math.random() < 0.3, false, 'aoe');
    for (const b of enemyBullets) if (b.active && (b.x - x) ** 2 + (b.y - y) ** 2 < r * r) b.hurt(5);
}

// ═══════════════════════ 霓虹幻灭：撞击冲击波 ═══════════════════════
function ramEnemy(e) {
    if (e.isBoss || !e.active) return;
    e.rammed = true;
    const cas = getCassette();
    const t = musicTime();
    let perfect = false;
    if (cas && cas.bpm) {
        const beat = 60 / cas.bpm, ph = ((t - (cas.beatOffset || 0)) % beat + beat) % beat;
        perfect = Math.min(ph, beat - ph) < 0.09;
    }
    if (player.skillActiveTimer > 0) perfect = true;
    const amp = 1 + (player.upgrades.shock_amp || 0) * 0.25;
    const radius = (perfect ? 92 : 62) * amp;
    stats.rams++; if (perfect) stats.perfects++;
    triggerShake(perfect ? 7 : 4, perfect ? 8 : 5);
    hitStop(perfect ? 3 : 1);
    sfx('ram'); if (perfect) sfx('perfect');
    pushFloatingText(e.x, e.y - 14, perfect ? 'PERFECT' : 'CRASH', perfect ? '#ffd23f' : '#00e5ff', false, false, '', perfect ? 9 : 7);
    if (perfect) comboCount += 2;
    e.takeDamage(9999, false, false, perfect ? 'perfect' : 'ram');
    shockwave(e.x, e.y, radius, perfect ? 70 : 45, perfect ? 2 : 1);
}
function shockwave(x, y, radius, dmg, depth) {
    effects.push(new RingFX(x, y, radius, depth >= 2 ? '#ffd23f' : '#ff3df0', 18, 4));
    effects.push(new RingFX(x, y, radius * 0.6, '#00e5ff', 12, 2));
    effects.push(new FlashFX(x, y, radius * 0.5, depth >= 2 ? sprites.glowGold : sprites.glowViolet, 10));
    for (const o of enemies) {
        if (!o.active || o.hp <= 0 || o.isBoss) continue;
        if ((o.x - x) ** 2 + (o.y - y) ** 2 < (radius + o.w * o.scale / 2) ** 2) {
            const wasAlive = o.hp > 0;
            o.takeDamage(dmg, true, false, 'shock');
            if (wasAlive && o.hp <= 0 && depth > 0) {
                const ox = o.x, oy = o.y;
                pendingFX.push({ at: frameCount + 5, fn: () => shockwave(ox, oy, radius * 0.65, dmg * 0.8, depth - 1) });
            }
        }
    }
}
