// === arsenal.js ===
// 武装系统：僚机（AS-1 / DS-1 / GT-2 / MR-5 / PNAM-1 / SH-3）与副武器（RF-A / TS-7 / AVENGER / ASR-1 / RG-2 / GW-9）
// 规则：同一组挂点同型号、同目标；自动单位每帧作战，手动武装消耗 PT 发射并进入冷却。
// 数值全部来自 WORKSHOP.data.arsenal，可在「数据工坊」热修改。

const decoys = [];   // SH-3 全息诱饵（entities.js 的 aimPoint() 读取）

// 威胁度：距离越近、接近速度越快，威胁越高
function threatOf(x, y, vx, vy) {
    const dx = player.x - x, dy = player.y - y, d = Math.hypot(dx, dy) || 1;
    const closing = (vx * dx + vy * dy) / d;
    return closing * 40 + (1 - Math.min(1, d / 700)) * 100;
}
function enemyThreat(e) { return threatOf(e.x, e.y, e._vx || 0, e._vy || 0) + (e.isKamikaze && e.state !== 'ENTER' ? 60 : 0) + (e.isBoss ? 20 : 0); }
function onField(e) { return e.active && e.hp > 0 && !e.intangible && e.y > -10 && e.y < height - 10 && e.x > -10 && e.x < width + 10; }
// 当前火力 ÷ 出击时火力（Boss 出场时据此加固装甲）
function firepowerRatio() { const b = Arsenal.firepower(true); return b > 0 ? Arsenal.firepower(false) / b : 1; }

const Arsenal = {
    units: [], shots: [], fx: [], queue: [], groups: [], manual: [], t: 0,
    A() { return WORKSHOP.data.arsenal; },

    // —— 强化系数 ——
    wingEff() { return 1 + (player.upgrades.wingman || 0) * this.A().wingLv.effect + Mods.wingDmg(); },
    wingCd() { return Math.max(0.4, 1 - (player.upgrades.wingman || 0) * this.A().wingLv.cd) * (player.ship.wingCdMul || 1); },
    wingLv() { return Math.min(3, player.upgrades.wingman || 0); },
    // 主炮伤害加成倍率（基础攻击科技 + 高能弹头），按比例传导给武装
    mainMul() {
        const p = player, b = p.baseStats.damage || 12;
        return (b + [0, 2, 5, 9][p.tech.atk_dmg || 0]) * (1 + p.eq('high_explosive') * 0.2) / b;
    },
    subMul() { return (1 + (player.upgrades.arms_up || 0) * this.A().armsLv.dmg) * (1 + this.A().subShare * (this.mainMul() - 1)) * (1 + Mods.subDmg()); },
    // 手动武装：实际消耗 / 冷却（含芯片）
    costOf(g) { return Math.round(this.A()[g.type].cost * Mods.armsCostMul() * 100) / 100; },
    // MS-9「弹药库」：1 发弹药抵 1 PT；payOf = 扣除弹药后实际要花的算力
    ammoCap() { const a = player && player.ship.ammo; return a ? a.cap : 0; },
    ammoUse(g) { return Math.min(Math.floor(player.ammo || 0), Math.ceil(this.costOf(g) - 1e-6)); },
    payOf(g) { return Math.max(0, Math.round((this.costOf(g) - this.ammoUse(g)) * 100) / 100); },
    cdOf(g) { return Math.round(this.A()[g.type].cd * (g.kind === 'wingman' ? this.wingCd() : this.subCd()) * Mods.manualCdMul()); },
    wingShare() { return 1 + (this.A().wingShare || 0) * (this.mainMul() - 1); },
    subCd() { return Math.max(0.4, 1 - (player.upgrades.arms_up || 0) * this.A().armsLv.cd); },
    magnetBonus() { let n = 0; for (const u of this.units) if (u.type === 'mr5') n += this.A().mr5.magnet; return n; },

    // —— 火力评估：对单个大型目标的持续输出估算（伤害/秒）——
    // base=true 按出击时的状态估算（无科技、无黑市模块、强化 0 级），作为 Boss 血量适配的基准。
    // 主炮与浮游炮按「常态 75% + 超载 25%」的时间占比折算；手动武装按冷却利用率 60% 计；防御类僚机不计输出。
    firepower(base = false) {
        const p = player;
        if (!p) return 1;
        // 旋转枪管按满转、肾上腺素按 0 层、有护甲来源时堡垒火力按生效计算
        const st = Mods.st || {}, keep = [st.spin, st.adren, p.armor];
        if (!base) { st.spin = 1; st.adren = 0; if (REQ.armor()) p.armor = Math.max(1, p.armor || 0); }
        try { return this._firepower(base); } finally { st.spin = keep[0]; st.adren = keep[1]; p.armor = keep[2]; }
    },
    _firepower(base) {
        const p = player, A = this.A();
        const eq = id => base ? (id === 'proto2' && p.loadout.primary === 'proto2' ? 1 : 0) : p.eq(id);
        // 常态 / 超载两套主炮属性（基准状态按出击时数值手算）
        const sk = p.skillActiveTimer, S = p.baseStats;
        const stat = over => {
            if (base) { const cr = S.critRate + (over ? 0.8 : 0), cd = S.critDamage + Math.max(0, cr - 1); return { dmg: S.damage, rate: S.fireRate / (over ? 1.25 : 1), cr: Math.min(1, cr), cd, crit: 1 + Math.min(1, cr) * (cd - 1) }; }
            p.skillActiveTimer = over ? 1 : 0;
            const r = { dmg: p.getStat('damage'), rate: p.getStat('fireRate'), cr: Math.min(1, p.getStat('critRate')), cd: p.getStat('critDamage'), crit: 1 + Math.min(1, p.getStat('critRate')) * (p.getStat('critDamage') - 1) };
            p.skillActiveTimer = sk;
            return r;
        };
        const lw = base ? 0 : this.wingLv(), la = base ? ((p.ship.startUps || {}).arms_up || 0) : (p.upgrades.arms_up || 0), mm = base ? 1 : this.mainMul();
        const M = base ? null : Mods;
        const wEff = 1 + lw * A.wingLv.effect + (M ? M.wingDmg() : 0), wCd = Math.max(0.4, 1 - lw * A.wingLv.cd) * (p.ship.wingCdMul || 1), wSh = 1 + (A.wingShare || 0) * (mm - 1);
        const sMul = (1 + la * A.armsLv.dmg) * (1 + A.subShare * (mm - 1)) * (1 + (M ? M.subDmg() : 0)), sCd = Math.max(0.4, 1 - la * A.armsLv.cd);
        const mCd = M ? M.manualCdMul() : 1, zap = M ? M.zapMul() : 1, bl = M ? M.blastMul() : 1, rfaR = M ? M.rfaRate() : 1;
        const slots = p.shootSlots || 1, lz = eq('laser'), pu = eq('pulse'), sp = eq('spread');
        const gtN = this.groups.reduce((n, g) => n + (g.type === 'gt2' ? g.size : 0), 0);
        // 主炮（激光 / 脉冲点射 / 散射 / 爆裂 / 原型二式）+ 浮游炮
        const prim = p.loadout && Armory.isNew(p.loadout.primary) ? p.loadout.primary : null;
        const gun = ({ dmg, rate, crit, cr, cd }) => {
            rate = Math.max(1, rate);
            if (prim) {
                // V7 新主炮：各自的单体输出公式（armory.js）
                let main = Armory.mainDPS(prim, { dmg, rate, crit, cr, cd, aoe: eq('aoe'), zap, bl }, sp, slots);
                if (M) main *= M.fpMain();
                return main + gtN * dmg / (p.ship.dmgMul || 1) * A.gt2.dmgMul * wEff * crit * 60 / Math.max(6, rate * A.gt2.rateMul * wCd);
            }
            const bc = pu >= 3 ? 4 : 3, cyc = pu ? rate * ([2.4, 2.0, 1.6][pu - 1] || 1.6) + bc * 4 : 1;
            let main;
            if (lz) main = dmg * (0.25 + (lz - 1) * 0.15) * slots * 12 * crit * (pu ? bc * 4 / cyc : 1);
            else {
                // 散射命中数：按约 450px 交战距离推算各弹道横向偏移，超出 Boss 半宽（≈51px）的弹道视为落空
                let shots = slots;
                if (sp) {
                    const sh = spreadShape(sp), c = sh.n, gap = slots > 1 ? 10 : 0, lat = (eq('proto2') ? 20 : 30) * sh.step;
                    shots = 0;
                    for (let s = 0; s < slots; s++) for (let i = 0; i < c; i++) if (Math.abs((i - (c - 1) / 2) * lat + (s - (slots - 1) / 2) * gap) <= 51) shots++;
                }
                main = (pu ? bc * 60 / cyc * 1.25 : 60 / rate) * shots * dmg * crit * (1 + eq('aoe') * 0.2);
            }
            if (eq('proto2')) main *= currentDifficulty === 3 ? 1.6 : 1.75;
            if (M) main *= M.fpMain();
            return main + gtN * dmg / (p.ship.dmgMul || 1) * A.gt2.dmgMul * wEff * crit * 60 / Math.max(6, rate * A.gt2.rateMul * wCd);
        };
        const U = 0.25, s0 = stat(false);
        let arms = gun(s0) * (1 - U) + gun(stat(true)) * U;
        // 其余武装
        const USE = 0.6;
        for (const g of this.groups) {
            const n = g.size, d = A[g.type];
            switch (g.type) {
                case 'as1': arms += n * d.dmg[lw] * wSh * (M ? 1 + M.wingDmg() : 1) * 60 / (d.swoopCD[lw] * (1 + d.respawn * (1 - 0.3 * (M ? M.lv('p_recycle') : 0))) + d.arc[lw]); break;
                case 'rfa': arms += n * d.dmg * sMul * 60 / (d.interval * sCd / rfaR); break;
                case 'ts7': arms += n * d.dmg * sMul * zap * 60 / (d.interval * sCd) * 0.4; break;   // 射程短，只有贴近时生效
                case 'avenger': arms += n * d.dmg * sMul * bl * 60 / (d.cd * sCd * mCd) * USE; break;
                case 'asr': arms += n * d.fan.length * d.dmg * 0.8 * sMul * bl * 60 / (d.cd * sCd * mCd) * USE; break;
                case 'rg2': arms += n * d.dmg * sMul * 60 / (d.cd * sCd * mCd) * USE; break;
                case 'gw9': arms += n * (d.implode + d.tickDmg * 20) * sMul * bl * 60 / (d.cd * sCd * mCd) * USE; break;
                case 'pnam': arms += n * d.nukeDmg * wEff * wSh * bl * 60 / (d.cd * wCd * mCd) * USE * 0.6; break;   // 6 PT 一发，用得更省
                default: arms += Armory.fp(g, { A, wingBase: s0.dmg / (p.ship.dmgMul || 1), wEff, wSh, wCd, sMul, sCd, mCd, bl, zap, cr: s0.cr, cd: s0.cd, USE });
            }
        }
        return arms;
    },

    // —— 根据玩家挂载生成单位与手动组 ——
    reset(p) {
        this.units = []; this.shots = []; this.fx = []; this.queue = []; this.groups = []; this.manual = []; this.t = 0;
        decoys.length = 0; Armory.reset();
        if (!p || !p.ship) return;
        p.ammo = p.ship.ammo && !p.demo ? Math.min(p.ship.ammo.cap, p.ship.ammo.start || 0) : 0;
        const lo = p.loadout || {}, ship = p.ship;
        let slot = 0;
        (ship.subweaponGroups || []).forEach((size, gi) => {
            const type = (lo.subweapon || [])[gi];
            if (!type || !SUBWEAPON_TYPES[type]) return;
            const g = { kind: 'subweapon', type, gi, size, cd: 0, cdMax: 1, slot0: slot, target: null, timers: new Array(size).fill(0).map((_, i) => 10 + i * 5) };
            this.groups.push(g); slot += size;
            if (SUBWEAPON_TYPES[type].mode === 'manual') this.manual.push(g);
        });
        let wi = 0;
        (ship.wingmanGroups || []).forEach((size, gi) => {
            const type = (lo.wingman || [])[gi];
            if (!type || !WINGMAN_TYPES[type]) return;
            const g = { kind: 'wingman', type, gi, size, cd: 0, cdMax: 1, target: null };
            this.groups.push(g);
            if (WINGMAN_TYPES[type].mode === 'manual') this.manual.push(g);
            for (let s = 0; s < size; s++) this.units.push(this.makeUnit(type, g, s, wi++));
        });
        // 手动组按键顺序：副武器在前，僚机在后
        this.manual.forEach((g, i) => { g.key = i + 1; });
        EventBus.emit('ARSENAL_CHANGED', {});
    },
    // 蜂巢扩编 / 蜂群 II：额外浮游炮（不占挂点）
    syncBonus() {
        if (!player || player.demo || !player.ship) return;
        const n = Mods.bonusGT();
        let g = this.groups.find(x => x.bonus);
        if ((g ? g.size : 0) === n) return;
        if (g) { this.groups.splice(this.groups.indexOf(g), 1); this.units = this.units.filter(u => u.g !== g); }
        if (n > 0) {
            g = { kind: 'wingman', type: 'gt2', gi: 99, size: n, cd: 0, cdMax: 1, target: null, bonus: true };
            this.groups.push(g);
            for (let s = 0; s < n; s++) { const u = this.makeUnit('gt2', g, s, this.units.length); this.units.push(u); }
            if (gameState === 'PLAYING' || gameState === 'DRAFT' || gameState === 'TERMINAL') effects.push(new RingFX(player.x, player.y, 40, '#ffd23f', 14, 2));
        }
        EventBus.emit('ARSENAL_CHANGED', {});
    },
    makeUnit(type, g, s, idx) {
        return { type, g, s, idx, x: player.x, y: player.y + 20, vx: 0, vy: 0, state: type === 'as1' ? 'orbit' : 'idle',
                 cd: 30 + idx * 12, timer: 20 + idx * 9, ang: idx * 1.9, bob: Math.random() * TAU, arc: null, target: null };
    },

    // —— 手动发射（按键 1–5 / HUD 按钮）——
    fire(n) {
        const g = this.manual[n - 1];
        if (!g || !player || player.hp <= 0 || gameState !== 'PLAYING' || endingState !== 'none') return false;
        const def = this.A()[g.type];
        if (g.cd > 0) { sfx('deny'); EventBus.emit('ARMS_DENY', { key: g.key, reason: 'cd' }); return false; }
        const cost = this.payOf(g), use = this.ammoUse(g);
        if (player.pt + 1e-6 < cost) { sfx('deny'); EventBus.emit('ARMS_DENY', { key: g.key, reason: 'pt' }); return false; }
        player.pt = Math.max(0, Math.round((player.pt - cost) * 1000) / 1000);
        if (use) player.ammo -= use;
        stats.ptSpent += cost; stats.armsFired = (stats.armsFired || 0) + 1;
        g.cdMax = this.cdOf(g);
        g.cd = g.cdMax;
        const share = { target: this.pickTarget(g.type === 'avenger' || g.type === 'orb' ? 'tough' : 'threat') };
        for (let s = 0; s < g.size; s++) this.queue.push({ at: this.t + s * (def.stagger || 0), fn: () => this.launch(g, s, share) });
        // 双联击发：免费追加一轮齐射
        if (Mods.lv('p_twinlink') && Math.random() < 0.3) {
            const d0 = 24 + g.size * (def.stagger || 0);
            for (let s = 0; s < g.size; s++) this.queue.push({ at: this.t + d0 + s * (def.stagger || 0), fn: () => this.launch(g, s, share) });
            pushFloatingText(player.x, player.y - 30, 'TWIN-LINK', '#e05cff', false, false, '', 7);
        }
        EventBus.emit('ARMS_FIRED', { key: g.key, type: g.type });
        return true;
    },
    // 演示模式（标题画面）免费发射
    demoFire(n) { const g = this.manual[n - 1]; if (!g || g.cd > 0) return; g.cdMax = g.cd = this.A()[g.type].cd; const share = { target: this.pickTarget('threat') }; for (let s = 0; s < g.size; s++) this.queue.push({ at: this.t + s * (this.A()[g.type].stagger || 0), fn: () => this.launch(g, s, share) }); },

    pickTarget(mode, exclude) {
        let best = null, bv = -Infinity;
        for (const e of enemies) {
            if (!onField(e) || (exclude && exclude.has(e))) continue;
            const v = mode === 'tough' ? e.hp + enemyThreat(e) * 2 : enemyThreat(e);
            if (v > bv) { bv = v; best = e; }
        }
        return best;
    },
    launch(g, s, share) {
        if (!player || player.hp <= 0) return;
        const side = s % 2 ? 1 : -1, ox = g.size > 1 ? side * 9 : 0;
        switch (g.type) {
            case 'avenger': this.shots.push(new Missile(player.x + ox, player.y - 6, side, share)); sfx('missile'); break;
            case 'asr':
                for (const deg of this.A().asr.fan) this.shots.push(new Rocket(player.x + ox + deg * 0.4, player.y - 8, deg));
                sfx('rocket'); triggerShake(2, 3); break;
            case 'rg2': this.shots.push(new RailShot(ox)); sfx('railCharge'); break;
            case 'gw9': this.shots.push(new WellShot(player.x + ox, player.y - 10)); sfx('well'); break;
            case 'pnam': {
                const u = this.units.find(u => u.g === g && u.s === s);
                this.shots.push(new PnamDrone(u ? u.x : player.x, u ? u.y : player.y + 16)); sfx('missile'); break;
            }
            case 'sh3': decoys.push(new Decoy(player.x + ox * 2, player.y - 20)); sfx('decoy'); break;
            default: Armory.launch(g, s, share);
        }
    },

    update() {
        if (!player) return;
        this.t++;
        // 敌机速度采样（威胁度计算用）
        for (const e of enemies) { e._vx = e.x - (e._lx === undefined ? e.x : e._lx); e._vy = e.y - (e._ly === undefined ? e.y : e._ly); e._lx = e.x; e._ly = e.y; }
        for (let i = this.queue.length - 1; i >= 0; i--) if (this.queue[i].at <= this.t) { const q = this.queue[i]; this.queue.splice(i, 1); q.fn(); }
        const ct = Mods.cdTick();
        for (const g of this.groups) if (g.cd > 0) g.cd = Math.max(0, g.cd - ct);
        const am = player.ship.ammo;
        if (am && !player.demo) player.ammo = Math.min(am.cap, (player.ammo || 0) + ct / am.every);
        if (player.hp <= 0) return;

        // 组目标：按威胁排名分配，不同组锁定不同敌机
        const ranked = enemies.filter(onField).sort((a, b) => enemyThreat(b) - enemyThreat(a));
        let ri = 0;
        for (const g of this.groups) {
            if (g.type === 'as1' || g.type === 'rfa' || ARMORY_TARGETED.has(g.type)) {
                if (!g.target || !onField(g.target) || this.t % 30 === 0) g.target = ranked[Math.min(ri, ranked.length - 1)] || null;
                ri++;
            }
        }
        this.updateSubweapons(ranked);
        this.updateUnits(ranked);
        for (const s of this.shots) s.update();
        for (const f of this.fx) f.life--;
        for (const d of decoys) d.update();
        this.shots = this.shots.filter(s => s.active);
        this.fx = this.fx.filter(f => f.life > 0);
        for (let i = decoys.length - 1; i >= 0; i--) if (!decoys[i].active) decoys.splice(i, 1);
        Armory.update();
    },

    updateSubweapons(ranked) {
        const A = this.A(), mul = this.subMul(), cdm = this.subCd();
        for (const g of this.groups) {
            if (g.kind !== 'subweapon') continue;
            if (g.type === 'rfa') {
                const tg = g.target;
                for (let s = 0; s < g.size; s++) {
                    if (--g.timers[s] > 0) continue;
                    if (!tg || tg.y > player.y + 30) { g.timers[s] = 4; continue; }
                    const gx = player.x + (s - (g.size - 1) / 2) * 8 + (g.gi % 2 ? 6 : -6), gy = player.y - 4;
                    const lead = Math.hypot(tg.x - gx, tg.y - gy) / A.rfa.speed;
                    const tx = tg.x + (tg._vx || 0) * lead, ty = tg.y + (tg._vy || 0) * lead;
                    const dx = tx - gx, dy = ty - gy, d = Math.hypot(dx, dy) || 1;
                    const b = new Bullet(gx, gy, dx / d * A.rfa.speed, dy / d * A.rfa.speed, 2, 7, A.rfa.dmg * mul, 0, 1, 0, 1, 'rfa');
                    b.isRFA = true; b.dmgType = 'rfa'; bullets.push(b);
                    g.timers[s] = Math.round(A.rfa.interval * cdm / Mods.rfaRate());
                    if (!player.demo && this.t % 3 === 0) sfx('rfa');
                }
            } else if (g.type === 'ts7') {
                for (let s = 0; s < g.size; s++) {
                    if (--g.timers[s] > 0) continue;
                    const cx = player.x + (s - (g.size - 1) / 2) * 14, cy = player.y - 6;
                    let first = null, bd = A.ts7.range * A.ts7.range;
                    for (const e of ranked) { const d = (e.x - cx) ** 2 + (e.y - cy) ** 2; if (d < bd) { bd = d; first = e; } }
                    if (!first) { g.timers[s] = 6; continue; }
                    const hit = new Set([first]), pts = [[cx, cy], [first.x, first.y]];
                    let dmg = A.ts7.dmg * mul, cur = first;
                    const cond = Mods.lv('p_conductor') > 0, zap = (e, d) => { const c = cond && Math.random() < player.critRate; e.takeDamage(c ? d * player.critDamage : d, true, c, 'tesla'); };
                    zap(cur, dmg);
                    for (let j = 0, nj = A.ts7.jumps + Mods.extraJumps(); j < nj; j++) {
                        let nx = null, nd = A.ts7.jumpR * A.ts7.jumpR;
                        for (const e of ranked) { if (hit.has(e)) continue; const d = (e.x - cur.x) ** 2 + (e.y - cur.y) ** 2; if (d < nd) { nd = d; nx = e; } }
                        if (!nx) break;
                        dmg *= A.ts7.falloff; hit.add(nx); pts.push([nx.x, nx.y]); zap(nx, dmg); cur = nx;
                    }
                    this.fx.push({ kind: 'bolt', pts, life: 9, max: 9 });
                    g.timers[s] = Math.round(A.ts7.interval * cdm);
                    if (!player.demo) sfx('zap');
                }
            } else Armory.autoSub(g, { A, cdm, ranked, mul });
        }
    },

    updateUnits(ranked) {
        const A = this.A(), eff = this.wingEff(), cdm = this.wingCd(), lv = this.wingLv();
        const orbiters = this.units.filter(u => u.type === 'as1' && u.state === 'orbit');
        // DS-1 目标：有自爆机时集火最危险的一架；否则各自拦截不同的高威胁敌弹
        const dsUnits = this.units.filter(u => u.type === 'ds1');
        let dsTargets = [];
        if (dsUnits.length) {
            const kz = enemies.filter(e => onField(e) && e.isKamikaze && e.state !== 'ENTER');
            if (kz.length) { const k = kz.sort((a, b) => enemyThreat(b) - enemyThreat(a))[0]; dsTargets = dsUnits.map(() => k); }
            else {
                const eb = enemyBullets.filter(b => b.active && b.y < player.y + 30 && (b.x - player.x) ** 2 + (b.y - player.y) ** 2 < 300 * 300)
                    .sort((a, b) => threatOf(b.x, b.y, b.vx, b.vy) - threatOf(a.x, a.y, a.vx, a.vy));
                dsTargets = dsUnits.map((u, i) => eb[i] || eb[0] || null);
            }
        }
        let gtSide = 0;
        for (const u of this.units) {
            u.bob += 0.08;
            switch (u.type) {
                case 'as1': this.updateAS1(u, orbiters, eff, lv); break;
                case 'ds1': {
                    const OFF = [[-30, 12], [30, 12], [0, 24], [-20, 26], [20, 26]];
                    const o = OFF[dsUnits.indexOf(u) % OFF.length];
                    this.follow(u, player.x + o[0], player.y + o[1], 0.18);
                    if (--u.timer <= 0) {
                        const tg = dsTargets[dsUnits.indexOf(u)];
                        const fast = u.vx * u.vx + u.vy * u.vy > 9;
                        if (tg && !fast) { this.shots.push(new Interceptor(u.x, u.y - 4, tg, eff)); u.timer = Math.round(A.ds1.interval * cdm); if (!player.demo) sfx('intercept'); }
                        else u.timer = 3;
                    }
                    break;
                }
                case 'gt2': {
                    const side = gtSide++ % 2 ? 1 : -1, rank = Math.floor((gtSide - 1) / 2);
                    this.follow(u, player.x + side * (34 + rank * 20), player.y + 8 + rank * 14 + Math.sin(u.bob) * 2, 0.22);
                    if (--u.cd <= 0) {
                        u.cd = Math.max(6, Math.round(player.getStat('fireRate') * A.gt2.rateMul * cdm));
                        // 锁定前方锥形范围内最近的敌机；没有目标时直射
                        let tg = null, bd = Infinity;
                        for (const e of ranked) {
                            const dy = u.y - e.y, dx = e.x - u.x;
                            if (dy < 20 || Math.abs(dx) > dy * A.gt2.cone + 12) continue;
                            if (dx * dx + dy * dy < bd) { bd = dx * dx + dy * dy; tg = e; }
                        }
                        let bvx = 0, bvy = -13;
                        if (tg) { const dx = tg.x - u.x, dy = tg.y - u.y + 6, d = Math.hypot(dx, dy) || 1; bvx = dx / d * 13; bvy = dy / d * 13; }
                        const b = new Bullet(u.x, u.y - 6, bvx, bvy, 2, 7, player.getStat('damage') / (player.ship.dmgMul || 1) * A.gt2.dmgMul * eff, Mods.gtPierce(), 0.8, player.critRate, player.critDamage, 'wing');
                        b.dmgType = 'gt2';
                        if (player.eq('homing')) { b.isHoming = true; b.homingTurn = 0.12; }
                        bullets.push(b);
                    }
                    break;
                }
                case 'mr5': {
                    this.follow(u, player.x + (u.idx % 2 ? 16 : -16), player.y + 30 + Math.sin(u.bob) * 3, 0.15);
                    if (frameCount - player.lastHurt > A.mr5.safeDelay && player.hp < player.maxHp) {
                        if (--u.timer <= 0) {
                            u.timer = Math.round(A.mr5.interval * cdm);
                            const healed = player.heal(A.mr5.heal * eff, false, true);
                            if (healed > 0) { this.fx.push({ kind: 'mend', x: u.x, y: u.y, life: 16, max: 16 }); stats.mended = (stats.mended || 0) + healed; }
                        }
                    } else u.timer = Math.max(u.timer, 30);
                    break;
                }
                case 'pnam': case 'sh3': {
                    // 手动僚机待命：停靠在机体两翼后方
                    const since = u.g.cdMax - u.g.cd;
                    const side = u.idx % 2 ? 1 : -1;
                    this.follow(u, player.x + side * (22 + u.s * 10), player.y + 22 + u.s * 6, 0.2);
                    u.hidden = u.g.cd > 0 && since >= (A[u.type].stagger || 0) * u.s;
                    break;
                }
                default: Armory.unit(u, { A, eff, cdm, ranked });
            }
        }
    },
    follow(u, tx, ty, k) {
        const dx = tx - u.x, dy = ty - u.y;
        u.vx = dx * k; u.vy = dy * k;
        const sp = Math.hypot(u.vx, u.vy); if (sp > 9) { u.vx *= 9 / sp; u.vy *= 9 / sp; }
        u.x += u.vx; u.y += u.vy;
    },
    updateAS1(u, orbiters, eff, lv) {
        // AS-1 直接按「僚机强化」等级查表（伤害 / 溅射 / 冷却 / 弧线速度）
        const A = this.A().as1, swoopCD = A.swoopCD[lv], arcF = A.arc[lv];
        if (u.state === 'orbit') {
            const n = Math.max(1, orbiters.length), k = orbiters.indexOf(u);
            u.ang += 0.04;
            const a = u.ang + (k >= 0 ? k / n * TAU : 0);
            this.follow(u, player.x + Math.cos(a) * A.orbitR, player.y + Math.sin(a) * A.orbitR * 0.8, 0.3);
            if (--u.cd <= 0) {
                const tg = u.g.target;
                if (tg && onField(tg)) {
                    const px = tg.x + (tg._vx || 0) * arcF, py = tg.y + (tg._vy || 0) * arcF;
                    u.arc = { sx: u.x, sy: u.y, cx: (u.x + px) / 2 + (Math.random() - 0.5) * 80, cy: Math.min(u.y, py) - 60 - Math.random() * 40, ex: px, ey: py, p: 0 };
                    u.target = tg; u.state = 'arc';
                } else u.cd = 12;
            }
        } else if (u.state === 'arc') {
            const arc = u.arc, tg = u.target;
            if (tg && tg.active) { arc.ex = tg.x + (tg._vx || 0) * (arcF - arc.p); arc.ey = tg.y + (tg._vy || 0) * (arcF - arc.p); }
            arc.p++;
            const t = Math.min(1, Math.pow(arc.p / arcF, 1.5));
            const bx = (1 - t) * (1 - t) * arc.sx + 2 * (1 - t) * t * arc.cx + t * t * arc.ex;
            const by = (1 - t) * (1 - t) * arc.sy + 2 * (1 - t) * t * arc.cy + t * t * arc.ey;
            u.vx = bx - u.x; u.vy = by - u.y; u.x = bx; u.y = by;
            if (frameCount % 2 === 0 && particles.length < 320) particles.push(new Particle(u.x, u.y, '#ffd23f', -u.vx * 0.15, -u.vy * 0.15, 10, 'spark'));
            // 撞上 PNAM 无人机：直接引爆核弹
            for (const s of this.shots) if (s instanceof PnamDrone && s.active && (s.x - bx) ** 2 + (s.y - by) ** 2 < 400) { s.nuke(); this.as1Die(u, swoopCD); return; }
            const hit = tg && tg.active && (bx - tg.x) ** 2 + (by - tg.y) ** 2 < 100 + (tg.w * tg.scale / 2) ** 2 * 0.4;
            if (hit || t >= 1) {
                const sh = this.wingShare() * (1 + Mods.wingDmg()), rc = Mods.lv('p_recycle'), dmg = A.dmg[lv] * sh, spl = A.splash[lv] * sh * (1 + rc * 0.3), sr = A.splashR * Mods.blastR() * (1 + rc * 0.15);
                if (tg && tg.active && hit) tg.takeDamage(dmg, true, false, 'wingman');
                for (const e of enemies) if (e.active && e !== tg && (e.x - u.x) ** 2 + (e.y - u.y) ** 2 < sr * sr) e.takeDamage(spl, Math.random() < 0.4, false, 'wingman');
                effects.push(new RingFX(u.x, u.y, sr, '#ffd23f', 14, 2));
                createExplosion(u.x, u.y, '#ffd23f', 8, 'small');
                if (!player.demo) sfx('explodeS');
                this.as1Die(u, swoopCD);
            }
        } else if (u.state === 'dead') {
            if (--u.timer <= 0) { u.state = 'orbit'; u.cd = swoopCD; u.x = player.x; u.y = player.y + 10; u.ang = Math.random() * TAU; }
        }
    },
    as1Die(u, swoopCD) { u.state = 'dead'; u.timer = Math.round(swoopCD * this.A().as1.respawn * (1 - 0.3 * Mods.lv('p_recycle'))); u.arc = null; u.target = null; },

    // —— 绘制 ——
    drawUnder(ctx) {
        for (const s of this.shots) if (s.under) s.draw(ctx);
        for (const d of decoys) d.draw(ctx);
    },
    draw(ctx) {
        for (const s of this.shots) if (!s.under) s.draw(ctx);
        Armory.draw(ctx);
        for (const u of this.units) this.drawUnit(ctx, u);
        for (const f of this.fx) {
            const k = f.life / f.max;
            if (f.kind === 'bolt') {
                ctx.globalCompositeOperation = 'lighter';
                ctx.strokeStyle = `rgba(168,247,255,${k})`; ctx.lineWidth = 2;
                ctx.beginPath();
                for (let i = 0; i < f.pts.length - 1; i++) {
                    const [x0, y0] = f.pts[i], [x1, y1] = f.pts[i + 1];
                    ctx.moveTo(x0, y0);
                    for (let j = 1; j < 5; j++) { const t = j / 5; ctx.lineTo(x0 + (x1 - x0) * t + (Math.random() - 0.5) * 12, y0 + (y1 - y0) * t + (Math.random() - 0.5) * 12); }
                    ctx.lineTo(x1, y1);
                }
                ctx.stroke();
                ctx.lineWidth = 1; ctx.strokeStyle = `rgba(255,255,255,${k})`; ctx.stroke();
                for (let i = 1; i < f.pts.length; i++) ctx.drawImage(sprites.glowCyan, f.pts[i][0] - 10, f.pts[i][1] - 10, 20, 20);
                ctx.globalCompositeOperation = 'source-over';
            } else if (f.kind === 'mend') {
                ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = k;
                ctx.strokeStyle = '#3dff8a'; ctx.lineWidth = 1; ctx.setLineDash([3, 3]); ctx.lineDashOffset = -frameCount;
                ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(player.x, player.y); ctx.stroke(); ctx.setLineDash([]);
                ctx.drawImage(sprites.glowGreen, player.x - 16, player.y - 16, 32, 32);
                ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
            }
        }
        ctx.globalAlpha = 1;
    },
    drawUnit(ctx, u) {
        if (u.hidden || u.state === 'dead') return;
        if (Armory.drawUnit(ctx, u)) return;
        const spr = { as1: sprites.drone_as1, ds1: sprites.drone_ds1, gt2: sprites.drone_gt2, mr5: sprites.drone_mr5, pnam: sprites.drone_pnam, sh3: sprites['ship_' + player.shipId + '_holo'] }[u.type] || sprites['drone_' + u.type];
        if (!spr) return;
        const glow = ARMS_GLOW(u.type);
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.45 + Math.sin(u.bob * 2) * 0.12;
        ctx.drawImage(glow, u.x - 9, u.y - 9, 18, 18);
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
        if (u.type === 'sh3') {
            ctx.globalAlpha = 0.55; ctx.drawImage(spr, u.x - spr.width / 4, u.y - spr.height / 4, spr.width / 2, spr.height / 2); ctx.globalAlpha = 1; return;
        }
        if (u.type === 'as1' && u.state === 'arc') {
            ctx.save(); ctx.translate(u.x, u.y); ctx.rotate(Math.atan2(u.vx, -u.vy)); ctx.drawImage(spr, -spr.width / 2, -spr.height / 2); ctx.restore();
        } else ctx.drawImage(spr, u.x - spr.width / 2, u.y - spr.height / 2);
        if (u.type === 'ds1' && u.timer < 10) { ctx.fillStyle = '#ffffff'; ctx.fillRect(u.x - 1, u.y - 7, 2, 2); }
    }
};

// ═══════════════════ 弹体 ═══════════════════
// DS-1 拦截弹：追踪敌弹 / 自爆机
class Interceptor {
    constructor(x, y, target, eff) { this.x = x; this.y = y; this.target = target; this.eff = eff; this.life = 46; this.active = true; this.vx = 0; this.vy = -6; }
    update() {
        const A = WORKSHOP.data.arsenal.ds1, tg = this.target;
        if (tg && tg.active) {
            const dx = tg.x - this.x, dy = tg.y - this.y, d = Math.hypot(dx, dy) || 1;
            this.vx = dx / d * A.speed; this.vy = dy / d * A.speed;
            if (d < 16) { this.burst(tg); return; }
        }
        this.x += this.vx; this.y += this.vy;
        // 途经其他敌弹也会引爆
        for (const b of enemyBullets) if (b.active && (b.x - this.x) ** 2 + (b.y - this.y) ** 2 < 144) { this.burst(b); return; }
        if (--this.life <= 0 || this.y < -20 || this.y > height + 20) this.active = false;
    }
    burst(tg) {
        const A = WORKSHOP.data.arsenal.ds1;
        this.active = false;
        if (tg instanceof EnemyBullet) tg.hurt(A.bulletDmg * this.eff);
        else if (tg.takeDamage) tg.takeDamage(A.enemyDmg * this.eff * Arsenal.wingShare(), true, false, 'wingman');
        for (const b of enemyBullets) if (b.active && (b.x - this.x) ** 2 + (b.y - this.y) ** 2 < A.splashR * A.splashR) b.hurt(A.bulletDmg * this.eff);
        effects.push(new RingFX(this.x, this.y, A.splashR, '#00e5ff', 9, 1));
        stats.intercepts = (stats.intercepts || 0) + 1;
    }
    draw(ctx) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(sprites.glowCyan, this.x - 6, this.y - 6, 12, 12);
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = '#ffffff'; ctx.fillRect(this.x - 1, this.y - 1, 3, 3);
        ctx.fillStyle = '#00e5ff'; ctx.fillRect(this.x - this.vx * 0.3 - 1, this.y - this.vy * 0.3 - 1, 2, 2);
    }
}

// AVENGER 制导导弹：同组共享目标，加速追踪
class Missile {
    constructor(x, y, side, share) { this.x = x; this.y = y; this.vx = side * 2.2; this.vy = 1.2; this.t = 0; this.share = share; this.active = true; this.ang = 0; }
    update() {
        const A = WORKSHOP.data.arsenal.avenger;
        this.t++;
        let tg = this.share.target;
        if (!tg || !tg.active || tg.hp <= 0) { tg = this.share.target = Arsenal.pickTarget('threat'); }
        const speed = Math.min(12.8, 2 + this.t * 0.1);
        let ang = Math.atan2(this.vy, this.vx);
        if (this.t > 30 && tg) {
            const want = Math.atan2(tg.y - this.y, tg.x - this.x);
            let da = want - ang; while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
            const turn = Math.min(0.15, 0.025 + this.t * 0.00035) * 2.2;
            ang += clamp(da, -turn, turn);
        } else if (this.t > 8) {
            let da = -Math.PI / 2 - ang; while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
            ang += clamp(da, -0.12, 0.12);
        }
        this.vx = Math.cos(ang) * speed; this.vy = Math.sin(ang) * speed; this.ang = ang;
        this.x += this.vx; this.y += this.vy;
        if (frameCount % 2 === 0 && particles.length < 330) particles.push(new Particle(this.x - this.vx, this.y - this.vy, Math.random() < 0.5 ? '#ff9a3c' : '#b45cff', -this.vx * 0.1, -this.vy * 0.1, 12, 'spark'));
        for (const e of enemies) if (e.active && e.hp > 0 && !e.intangible && Math.abs(e.x - this.x) < e.w * e.scale / 2 + 4 && Math.abs(e.y - this.y) < e.h * e.scale / 2 + 4) { this.explode(e); return; }
        if (this.t > 260 || this.y < -40 || this.y > height + 40 || this.x < -40 || this.x > width + 40) this.active = false;
    }
    explode(hitE) {
        const A = WORKSHOP.data.arsenal.avenger, mul = Arsenal.subMul();
        this.active = false;
        const sr = A.splashR * Mods.blastR();
        if (hitE) hitE.takeDamage(A.dmg * mul, true, false, 'missile');
        for (const e of enemies) if (e.active && e !== hitE && (e.x - this.x) ** 2 + (e.y - this.y) ** 2 < sr * sr) e.takeDamage(A.splash * mul, Math.random() < 0.4, false, 'missile');
        createExplosion(this.x, this.y, '#b45cff', 10);
        effects.push(new RingFX(this.x, this.y, sr, '#e4c2ff', 14, 2));
        Mods.cluster(this.x, this.y, A.dmg * mul);
        sfx('explodeS');
    }
    draw(ctx) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(sprites.glowViolet, this.x - 8 - this.vx * 0.6, this.y - 8 - this.vy * 0.6, 16, 16);
        ctx.globalCompositeOperation = 'source-over';
        ctx.save(); ctx.translate(this.x, this.y); ctx.rotate(this.ang + Math.PI / 2);
        ctx.drawImage(sprites.missile, -sprites.missile.width / 2, -sprites.missile.height / 2);
        ctx.restore();
    }
}

// ASR-1 火箭：扇形展开后平行飞行，命中爆炸，爆炸摧毁敌弹；碰到敌弹也会引爆
class Rocket {
    constructor(x, y, deg) {
        const sp = 6.66, a = -Math.PI / 2 + deg * Math.PI / 180;
        this.x = x; this.y = y; this.vx = Math.cos(a) * sp; this.vy = Math.sin(a) * sp; this.ang = a; this.active = true; this.t = 0;
    }
    update() {
        this.t++;
        const k = Math.min(1, this.t / 12);
        // 扇形展开约 10 帧后转为平行飞行，形成一道 40px 宽的火箭走廊
        if (this.t > 8) { this.ang += clamp(-Math.PI / 2 - this.ang, -0.04, 0.04); const sp = Math.hypot(this.vx, this.vy); this.vx = Math.cos(this.ang) * sp; this.vy = Math.sin(this.ang) * sp; }
        this.x += this.vx * (0.5 + 0.5 * k); this.y += this.vy * (0.5 + 0.5 * k);
        if (frameCount % 2 === 0 && particles.length < 330) particles.push(new Particle(this.x - this.vx, this.y - this.vy, Math.random() < 0.5 ? '#ff9a3c' : '#ffd23f', -this.vx * 0.15 + (Math.random() - 0.5), -this.vy * 0.15, 10, 'spark'));
        for (const e of enemies) if (e.active && e.hp > 0 && !e.intangible && Math.abs(e.x - this.x) < e.w * e.scale / 2 + 3 && Math.abs(e.y - this.y) < e.h * e.scale / 2 + 3) { this.explode(e); return; }
        for (const b of enemyBullets) if (b.active && (b.x - this.x) ** 2 + (b.y - this.y) ** 2 < 49) { this.explode(null); return; }
        if (this.y < -30 || this.x < -30 || this.x > width + 30) this.active = false;
    }
    explode(hitE) {
        const A = WORKSHOP.data.arsenal.asr, mul = Arsenal.subMul();
        this.active = false;
        const ar = A.aoeR * Mods.blastR();
        if (hitE) hitE.takeDamage(A.dmg * mul, true, false, 'rocket');
        for (const e of enemies) if (e.active && e !== hitE && (e.x - this.x) ** 2 + (e.y - this.y) ** 2 < ar * ar) e.takeDamage(A.aoe * mul, false, false, 'rocket');
        for (const b of enemyBullets) if (b.active && (b.x - this.x) ** 2 + (b.y - this.y) ** 2 < ar * ar) b.hurt(999);
        createExplosion(this.x, this.y, '#ff2a55', 7);
        effects.push(new RingFX(this.x, this.y, ar, '#ff9aaf', 12, 2));
        if (hitE) Mods.cluster(this.x, this.y, A.dmg * mul);
        if (frameCount % 2 === 0) sfx('explodeS');
    }
    draw(ctx) {
        ctx.save(); ctx.translate(this.x, this.y); ctx.rotate(this.ang + Math.PI / 2);
        ctx.drawImage(sprites.rocket, -sprites.rocket.width / 2, -sprites.rocket.height / 2);
        ctx.restore();
    }
}

// RG-2 磁轨炮：跟随机体蓄力，之后整列贯穿
class RailShot {
    constructor(ox) { this.ox = ox; this.t = 0; this.active = true; this.x = player.x + ox; this.fired = false; this.fade = 0; }
    update() {
        const A = WORKSHOP.data.arsenal.rg2;
        this.t++;
        if (!this.fired) {
            this.x = player.x + this.ox;
            if (particles.length < 320 && this.t % 2 === 0) { const a = Math.random() * TAU; particles.push(new Particle(this.x + Math.cos(a) * 18, player.y - 20 + Math.sin(a) * 18, '#a8f7ff', -Math.cos(a) * 1.6, -Math.sin(a) * 1.6, 11, 'spark')); }
            if (this.t >= A.charge) {
                this.fired = true; this.fade = 16; this.y0 = player.y - 18;
                const mul = Arsenal.subMul(), hw = A.halfW;
                for (const e of enemies) if (e.active && e.hp > 0 && e.y < this.y0 + 10 && Math.abs(e.x - this.x) < hw + e.w * e.scale / 2) e.takeDamage(A.dmg * mul, true, false, 'rail');
                for (const b of enemyBullets) if (b.active && b.y < this.y0 + 10 && Math.abs(b.x - this.x) < hw + 6) b.hurt(999);
                triggerShake(4, 6); sfx('rail');
                effects.push(new FlashFX(this.x, this.y0, 30, sprites.glowCyan, 10));
            }
        } else if (--this.fade <= 0) this.active = false;
    }
    draw(ctx) {
        const A = WORKSHOP.data.arsenal.rg2;
        ctx.globalCompositeOperation = 'lighter';
        if (!this.fired) {
            const k = this.t / A.charge;
            ctx.fillStyle = `rgba(0,229,255,${0.15 + k * 0.3})`; ctx.fillRect(this.x - 0.5, 0, 1 + k * 2, player.y - 20);
            ctx.drawImage(sprites.glowCyan, this.x - 8 - k * 8, player.y - 28 - k * 8, 16 + k * 16, 16 + k * 16);
        } else {
            const k = this.fade / 16, w = A.halfW * (0.4 + k);
            ctx.globalAlpha = k * 0.5; ctx.fillStyle = '#00e5ff'; ctx.fillRect(this.x - w, 0, w * 2, this.y0);
            ctx.globalAlpha = k; ctx.fillStyle = '#a8f7ff'; ctx.fillRect(this.x - w * 0.45, 0, w * 0.9, this.y0);
            ctx.fillStyle = '#ffffff'; ctx.fillRect(this.x - 1.5, 0, 3, this.y0);
            for (let yy = (frameCount * 9) % 36; yy < this.y0; yy += 36) { ctx.fillRect(this.x - w, yy, w * 2, 2); }
            ctx.globalAlpha = 1;
        }
        ctx.globalCompositeOperation = 'source-over';
    }
}

// GW-9 引力井：射出 → 展开奇点（吞弹 / 牵引 / 磨损）→ 坍缩爆炸
class WellShot {
    constructor(x, y) { this.x = x; this.y = y; this.t = 0; this.active = true; this.open = false; this.under = true; this.spin = 0; }
    update() {
        const A = WORKSHOP.data.arsenal.gw9;
        this.t++; this.spin += 0.2;
        if (!this.open) {
            this.y -= 7;
            if (this.t >= 22 || this.y < 120) { this.open = true; this.t = 0; effects.push(new RingFX(this.x, this.y, A.pullR, '#e4c2ff', 18, 3)); }
            return;
        }
        const life = A.life, mul = Arsenal.subMul();
        for (const e of enemies) {
            if (!e.active || e.hp <= 0 || e.isBoss) continue;
            const dx = this.x - e.x, dy = this.y - e.y, d = Math.hypot(dx, dy) || 1;
            if (d < A.pullR) {
                const heavy = e instanceof Turret || e instanceof Tank || e instanceof MutantTurret || e.isElite;
                const f = (1 - d / A.pullR) * (heavy ? 0.35 : 1.6);
                e.x += dx / d * f; e.y += dy / d * f;
                if (d < A.coreR && this.t % A.tick === 0) e.takeDamage(A.tickDmg * mul, false, false, 'well');
            }
        }
        for (const b of enemyBullets) if (b.active && (b.x - this.x) ** 2 + (b.y - this.y) ** 2 < A.eatR * A.eatR) { b.active = false; if (particles.length < 320) particles.push(new Particle(b.x, b.y, '#e4c2ff', (this.x - b.x) * 0.15, (this.y - b.y) * 0.15, 8, 'spark')); }
        if (particles.length < 320 && this.t % 2 === 0) { const a = Math.random() * TAU, r = A.pullR * (0.6 + Math.random() * 0.4); particles.push(new Particle(this.x + Math.cos(a) * r, this.y + Math.sin(a) * r, Math.random() < 0.5 ? '#b45cff' : '#e4c2ff', -Math.cos(a) * 3 - Math.sin(a) * 2, -Math.sin(a) * 3 + Math.cos(a) * 2, 16, 'spark')); }
        if (this.t >= life) {
            this.active = false;
            for (const e of enemies) if (e.active && e.hp > 0 && (e.x - this.x) ** 2 + (e.y - this.y) ** 2 < A.pullR * A.pullR) e.takeDamage(A.implode * mul, true, false, 'well');
            createExplosion(this.x, this.y, '#b45cff', 26, 'big');
            triggerShake(8, 10); sfx('explodeL');
        }
    }
    draw(ctx) {
        const A = WORKSHOP.data.arsenal.gw9;
        if (!this.open) { ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(sprites.glowViolet, this.x - 10, this.y - 10, 20, 20); ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#ffffff'; ctx.fillRect(this.x - 2, this.y - 2, 4, 4); return; }
        const k = Math.min(1, this.t / 12), end = this.t > A.life - 20 ? (A.life - this.t) / 20 : 1;
        const r = A.coreR * k * (0.8 + 0.2 * end);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.5 * end; ctx.drawImage(sprites.glowViolet, this.x - A.pullR, this.y - A.pullR, A.pullR * 2, A.pullR * 2);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = 'rgba(228,194,255,0.6)'; ctx.lineWidth = 1;
        for (let i = 0; i < 3; i++) { const rr = (A.pullR * ((this.t * 0.02 + i / 3) % 1)); ctx.globalAlpha = (1 - rr / A.pullR) * 0.7 * end; ctx.beginPath(); ctx.arc(this.x, this.y, A.pullR - rr, 0, TAU); ctx.stroke(); }
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = '#05060f'; ctx.beginPath(); ctx.arc(this.x, this.y, r * 0.7, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#e4c2ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(this.x, this.y, r * 0.7 + 1, this.spin, this.spin + Math.PI * 1.4); ctx.stroke();
        ctx.strokeStyle = '#b45cff'; ctx.beginPath(); ctx.arc(this.x, this.y, r * 0.95, -this.spin, -this.spin + Math.PI); ctx.stroke();
    }
}

// PNAM-1「寂星」：后撤蓄力 → 冲锋 → 接触核爆
class PnamDrone {
    constructor(x, y) {
        const A = WORKSHOP.data.arsenal.pnam;
        this.x = x; this.y = y; this.vx = (Math.random() - 0.5) * 1.5; this.vy = 2.4; this.t = 0; this.phase = 0; this.hp = A.hp * Arsenal.wingEff(); this.active = true; this.flash = 0;
    }
    update() {
        this.t++; if (this.flash > 0) this.flash--;
        if (this.phase === 0) {
            this.vy *= 0.96; this.vx *= 0.95; if (this.t >= 96) { this.phase = 1; this.t = 0; sfx('nukeArm'); }
        } else {
            const sp = this.phase === 1 ? Math.min(11.2, 1 + this.t * 0.0775) : 11.2;
            if (this.phase === 1 && this.t >= 132) this.phase = 2;
            let tg = null, bv = -1;
            for (const e of enemies) if (onField(e) && e.y < this.y) { const v = e.hp - Math.abs(e.x - this.x) * 0.5; if (v > bv) { bv = v; tg = e; } }
            let ang = Math.atan2(this.vy, this.vx) || -Math.PI / 2;
            const want = tg ? Math.atan2(tg.y - this.y, tg.x - this.x) : -Math.PI / 2;
            let da = want - ang; while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
            ang += clamp(da, -0.05, 0.05);
            this.vx = Math.cos(ang) * sp; this.vy = Math.sin(ang) * sp;
            if (frameCount % 2 === 0 && particles.length < 330) particles.push(new Particle(this.x, this.y + 6, Math.random() < 0.5 ? '#ffd23f' : '#ff2a55', -this.vx * 0.2, -this.vy * 0.2, 14, 'spark'));
        }
        this.x += this.vx; this.y += this.vy;
        this.x = clamp(this.x, 10, width - 10);
        // 敌弹会击伤无人机
        for (const b of enemyBullets) if (b.active && (b.x - this.x) ** 2 + (b.y - this.y) ** 2 < 100) { b.active = false; this.hp -= b.damage; this.flash = 4; if (this.hp <= 0) { this.small(); return; } }
        for (const e of enemies) {
            if (e.active && e.hp > 0 && !e.intangible && Math.abs(e.x - this.x) < e.w * e.scale / 2 + 6 && Math.abs(e.y - this.y) < e.h * e.scale / 2 + 6) {
                if (this.phase === 0) this.small(); else this.nuke();
                return;
            }
        }
        if (this.phase >= 1 && this.y < 50) { this.nuke(); return; }
        if (this.y > height + 40) this.active = false;
    }
    small() {
        const A = WORKSHOP.data.arsenal.pnam;
        this.active = false;
        for (const e of enemies) if (e.active && (e.x - this.x) ** 2 + (e.y - this.y) ** 2 < A.smallR * A.smallR) e.takeDamage(A.smallDmg * Arsenal.wingShare(), true, false, 'nuke');
        createExplosion(this.x, this.y, '#ff9a3c', 14); sfx('explodeS');
    }
    nuke() {
        if (!this.active) return;
        const A = WORKSHOP.data.arsenal.pnam, eff = Arsenal.wingEff() * Arsenal.wingShare();
        this.active = false;
        for (const e of enemies) {
            if (!e.active || e.hp <= 0) continue;
            const d2 = (e.x - this.x) ** 2 + (e.y - this.y) ** 2;
            if (d2 < A.nukeR * A.nukeR) e.takeDamage(A.nukeDmg * eff, true, false, 'nuke');
            else if (d2 < A.outerR * A.outerR) e.takeDamage(A.outerDmg * eff, true, false, 'nuke');
        }
        for (const b of enemyBullets) if (b.active && (b.x - this.x) ** 2 + (b.y - this.y) ** 2 < A.outerR * A.outerR) b.hurt(A.bulletDmg);
        effects.push(new FlashFX(this.x, this.y, A.outerR * 1.2, sprites.glowWhite, 22));
        effects.push(new RingFX(this.x, this.y, A.outerR * 1.3, '#fff3b0', 30, 6));
        effects.push(new RingFX(this.x, this.y, A.nukeR, '#ff2a55', 20, 4));
        createExplosion(this.x, this.y, '#ffd23f', 50, 'big');
        triggerShake(20, 30); hitStop(6); flashScreen('255,255,255', 0.8);
        nuclearBW = 60;
        sfx('nuke');
        stats.nukes = (stats.nukes || 0) + 1;
    }
    draw(ctx) {
        const spr = this.phase >= 1 && frameCount % 10 < 5 ? sprites.drone_pnam_hot : sprites.drone_pnam;
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(this.phase >= 1 ? sprites.glowRed : sprites.glowWhite, this.x - 12, this.y - 12, 24, 24);
        ctx.globalCompositeOperation = 'source-over';
        ctx.save(); ctx.translate(this.x, this.y);
        if (this.phase >= 1) ctx.rotate(Math.atan2(this.vx, -this.vy));
        ctx.drawImage(this.flash > 0 ? flashOf(spr) : spr, -spr.width / 2, -spr.height / 2);
        ctx.restore();
    }
}

// SH-3「蜃楼」全息诱饵：前出悬停，吸引瞄准、吸收子弹
class Decoy {
    constructor(x, y) {
        const A = WORKSHOP.data.arsenal.sh3, eff = Arsenal.wingEff();
        this.x = x; this.y = y; this.tx = clamp(x, 30, width - 30); this.ty = Math.max(height * 0.42, y - 150);
        this.hp = this.maxHp = A.hp * eff; this.life = this.maxLife = Math.round(A.life * (0.8 + 0.2 * eff)); this.active = true; this.flash = 0; this.t = 0;
        effects.push(new RingFX(x, y, 30, '#e4c2ff', 12, 2));
    }
    update() {
        this.t++; if (this.flash > 0) this.flash--;
        this.x += (this.tx + Math.sin(this.t * 0.05) * 30 - this.x) * 0.06;
        this.y += (this.ty - this.y) * 0.06;
        if (--this.life <= 0) this.pop();
    }
    absorb(dmg) { this.hp -= dmg; this.flash = 4; if (this.hp <= 0) this.pop(); }
    pop() {
        if (!this.active) return;
        this.active = false;
        createExplosion(this.x, this.y, '#e4c2ff', 14);
        effects.push(new RingFX(this.x, this.y, 40, '#b45cff', 14, 2));
    }
    draw(ctx) {
        const spr = sprites['ship_' + player.shipId + '_holo'] || sprites.ship_rt1_holo;
        const k = this.life < 60 ? this.life / 60 : 1;
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.35 * k; ctx.drawImage(sprites.glowViolet, this.x - 24, this.y - 24, 48, 48);
        ctx.globalAlpha = (0.45 + (this.t % 20 < 10 ? 0.15 : 0)) * k;
        ctx.drawImage(this.flash > 0 ? flashOf(spr) : spr, this.x - spr.width / 2 + (Math.random() < 0.08 ? 3 : 0), this.y - spr.height / 2);
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
        // 全息扫描线 + 耐久条
        ctx.fillStyle = 'rgba(228,194,255,0.35)';
        for (let yy = -spr.height / 2; yy < spr.height / 2; yy += 3) ctx.fillRect(this.x - spr.width / 2, this.y + yy + (this.t % 3), spr.width, 1);
        ctx.fillStyle = 'rgba(5,6,15,0.8)'; ctx.fillRect(this.x - 14, this.y + spr.height / 2 + 4, 28, 2);
        ctx.fillStyle = '#e4c2ff'; ctx.fillRect(this.x - 14, this.y + spr.height / 2 + 4, 28 * clamp(this.hp / this.maxHp, 0, 1), 2);
    }
}
