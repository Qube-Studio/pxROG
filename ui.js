// === ui.js ===
// 界面层：屏幕切换、HUD、播报、战术终端、设置、结算、机台侧面板
// 只读游戏状态 + 调用 main.js 暴露的动作函数，不直接改写战斗数据

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const pad = (n, len = 7) => String(Math.max(0, Math.floor(n))).padStart(len, '0');
const pad2 = n => String(n).padStart(2, '0');
const fmtTime = sec => `${pad2(Math.floor(Math.max(0, sec) / 60))}:${pad2(Math.floor(Math.max(0, sec) % 60))}`;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const icon = (id, size = 2) => `<img src="${iconURL(id, size)}" alt="">`;

const sec1 = f => `${(f / 60).toFixed(f % 60 ? 1 : 0)}s`;
// 武装类型查询（僚机 / 副武器 / 主炮）
function armsType(kind, id) { return kind === 'wingman' ? WINGMAN_TYPES[id] : (kind === 'primary' ? PRIMARY_TYPES[id] : SUBWEAPON_TYPES[id]); }
// 武装规格（机库与终端共用，数值实时读取工坊数据）
function armsSpecs(id) {
    const A = WORKSHOP.data.arsenal, a = A[id] || {};
    const manual = a.cost !== undefined ? [['消耗', `${a.cost} PT`], ['冷却', sec1(a.cd)]] : [];
    switch (id) {
        case 'as1': return [['俯冲', a.dmg[0]], ['溅射', a.splash[0]], ['周期', sec1(a.swoopCD[0])]];
        case 'ds1': return [['拦截间隔', sec1(a.interval)], ['击落', '敌弹 / 自爆机']];
        case 'gt2': return [['伤害', `主炮 ×${a.dmgMul}`], ['射速', `主炮 ×${(1 / a.rateMul).toFixed(2)}`], ['继承', '暴击 / 追踪']];
        case 'mr5': return [['脱战', sec1(a.safeDelay)], ['修复', `${a.heal} / ${sec1(a.interval)}`], ['拾取', `+${a.magnet}`]];
        case 'pnam': return [...manual, ['核爆', a.nukeDmg], ['外圈', a.outerDmg]];
        case 'sh3': return [...manual, ['持续', sec1(a.life)], ['诱饵耐久', a.hp]];
        case 'rfa': return [['射速', `${(60 / a.interval).toFixed(1)} 发/秒`], ['单发', a.dmg]];
        case 'ts7': return [['放电', sec1(a.interval)], ['伤害', a.dmg], ['跳跃', `${a.jumps} 次`], ['射程', a.range]];
        case 'avenger': return [...manual, ['命中', a.dmg], ['溅射', a.splash]];
        case 'asr': return [...manual, ['齐射', `${(a.fan || [0, 0, 0, 0]).length} × ${a.dmg}`], ['清弹', '爆炸范围']];
        case 'rg2': return [...manual, ['贯穿', a.dmg], ['清弹', '整条弹道']];
        case 'gw9': return [...manual, ['持续', sec1(a.life)], ['坍缩', a.implode]];
        case 'none': return [['插槽', '0'], ['弹道', '直射']];
        case 'proto2': return [['插槽', '2'], ['射程', '40% 屏高'], ['爆炸', '75% 伤害']];
    }
    return Armory.specs(id) || [];
}
// 主炮占用的插槽数（原型二式按模块计 2 格；V7 新主炮见 PRIMARY_TYPES.slots）
function primarySlots(id) { return id === 'proto2' ? 2 : ((PRIMARY_TYPES[id] || {}).slots || 0); }

const UI = {
    el: {}, current: null, termTab: 'shop', settingsFrom: null, setTab: 'control',
    _hud: {}, _msgTimer: null, _msgType: null, _hintTimer: null, _bannerTimer: null,

    init() {
        const ids = ['stage', 'game', 'hud', 'hud-hp', 'hud-hp-label', 'hud-hp-num', 'hud-hp-fill', 'hud-hp-ghost', 'hud-pt', 'hud-pt-val',
            'hud-score', 'hud-combo', 'hud-combo-n', 'hud-combo-t', 'hud-wave', 'hud-wave-idx', 'hud-wave-name', 'hud-wave-prog',
            'boss-bar', 'boss-name', 'boss-phase', 'boss-fill', 'boss-ghost', 'btn-terminal', 'btn-skill', 'skill-fill', 'skill-lbl',
            'banner', 'bn-idx', 'bn-name', 'bn-en', 'bn-sub', 'warning', 'wr-name', 'wr-en', 'sysmsg', 'hint', 'hint-text', 'debug-hud',
            'boot-log', 'boot-bar', 'boot-start', 'diff-desc', 'mod-tag', 'title-hint', 'pause-stats', 'term-body', 'term-pt', 'heat-bar', 'heat-val', 'term-tip',
            'results', 'res-kicker', 'res-title', 'res-stage', 'res-rank', 'res-score', 'res-record', 'res-stats', 'res-unlock',
            'ws-text', 'ws-status', 'crt', 'panel-l', 'panel-r', 'sp-hi', 'sp-score', 'sp-stage', 'sp-wave', 'sp-wave-label', 'sp-diff', 'sp-build', 'sp-stats',
            'hud-ar', 'hud-ar-fill', 'hud-ar-num', 'hud-arms', 'draft-cards', 'draft-sets', 'draft-reroll', 'draft-reroll-cost', 'draft-skip-pt', 'hg-mission', 'hg-ships', 'hg-body', 'hg-preview', 'hg-info', 'hg-desc', 'hg-slots', 'hg-tray', 'hg-ckpt', 'hg-launch', 'res-ckpt'];
        ids.forEach(id => { this.el[id.replace(/-([a-z])/g, (m, c) => c.toUpperCase())] = document.getElementById(id); });
        this.screens = {};
        $$('.screen').forEach(s => { this.screens[s.id.replace('scr-', '')] = s; });

        $$('img[data-icon]').forEach(img => { img.src = iconURL(img.dataset.icon, 2); });
        $$('[data-version]').forEach(n => { n.textContent = GAME_VERSION; });

        // —— 按钮委托 ——
        document.addEventListener('click', e => {
            const t = e.target.closest('[data-action],[data-diff],[data-level],[data-tab],[data-stab],[data-toggle],.seg[data-setting] button,[data-ship],[data-slot],[data-pick]');
            if (!t || t.closest('.hud')) return;
            if (t.dataset.diff !== undefined) { selectDifficulty(+t.dataset.diff); return; }
            if (t.dataset.level) { openMode(t.dataset.level); return; }
            if (t.dataset.ship) { this.setHangarShip(t.dataset.ship); return; }
            if (t.dataset.slot) { this.hangarSlot(t.dataset.slot); return; }
            if (t.dataset.pick) { this.hangarPick(t.dataset.pick); return; }
            if (t.dataset.tab) { sfx('click'); this.termTab = t.dataset.tab; this.renderTerminal(); return; }
            if (t.dataset.stab) { sfx('click'); this.setTab = t.dataset.stab; this.syncSettings(); return; }
            if (t.dataset.toggle) { config[t.dataset.toggle] = !config[t.dataset.toggle]; sfx('click'); saveSettings(); applySettings(); this.syncSettings(); return; }
            const seg = t.closest('.seg[data-setting]');
            if (seg && t.dataset.val) { config[seg.dataset.setting] = t.dataset.val; sfx('click'); saveSettings(); applySettings(); this.syncSettings(); return; }
            if (t.dataset.confirm && !t.classList.contains('armed')) {
                sfx('click'); t.classList.add('armed'); t.dataset.label = t.dataset.label || t.textContent; t.textContent = t.dataset.confirm;
                clearTimeout(t._armT); t._armT = setTimeout(() => this.disarm(t), 2600); return;
            }
            if (t.dataset.confirm) this.disarm(t);
            this.act(t.dataset.action, t);
        });
        // HUD 按钮用 pointerdown，响应更快且不打断拖动
        $$('.hud [data-action]').forEach(b => {
            b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); this.act(b.dataset.action, b); });
            b.addEventListener('click', e => e.preventDefault());
        });
        // 终端内容委托
        this.el.termBody.addEventListener('click', e => {
            const t = e.target.closest('[data-buy],[data-pin],[data-refresh],[data-tech],[data-equip]');
            if (!t) return;
            if (t.dataset.buy !== undefined) buyShopItem(+t.dataset.buy);
            else if (t.dataset.pin !== undefined) toggleTag(+t.dataset.pin);
            else if (t.dataset.refresh !== undefined) refreshShop();
            else if (t.dataset.tech) buyTech(t.dataset.tech);
            else if (t.dataset.equip) toggleEquip(t.dataset.equip);
        });
        // 设置滑块
        $$('input[type=range][data-setting]').forEach(inp => {
            inp.addEventListener('input', () => {
                config[inp.dataset.setting] = parseFloat(inp.value);
                this.syncSettings(); applySettings();
            });
            inp.addEventListener('change', () => { saveSettings(); sfx('click'); });
        });
        this.el.wsText.addEventListener('keydown', e => e.stopPropagation());
        this.el.crt.classList.toggle('off', !config.crt);
        // 手动武装按钮：pointerdown 立即发射，不打断拖动操控
        this.el.hudArms.addEventListener('pointerdown', e => {
            const b = e.target.closest('[data-arm]'); if (!b) return;
            e.preventDefault(); e.stopPropagation(); Arsenal.fire(+b.dataset.arm);
        });
        EventBus.on('ARSENAL_CHANGED', () => this.buildArms());
        // 补给协议：点击选取，悬停高亮
        this.el.draftCards.addEventListener('click', e => { const c = e.target.closest('[data-draft]'); if (c && Draft.ready()) Draft.pick(+c.dataset.draft); });
        this.el.draftCards.addEventListener('pointerover', e => { const c = e.target.closest('[data-draft]'); if (c && e.pointerType === 'mouse') this.draftNav(0, +c.dataset.draft); });
        EventBus.on('ARMS_DENY', d => { const b = this._arms && this._arms[d.key - 1]; if (b) { b.classList.remove('deny'); void b.offsetWidth; b.classList.add('deny'); } if (d.reason === 'pt') uiOffsets.pt.x += 6; });
        EventBus.on('ARMS_FIRED', d => { const b = this._arms && this._arms[d.key - 1]; if (b) { b.classList.remove('fired'); void b.offsetWidth; b.classList.add('fired'); } });
    },

    disarm(t) { clearTimeout(t._armT); t.classList.remove('armed'); if (t.dataset.label) t.textContent = t.dataset.label; },

    act(action, el) {
        switch (action) {
            case 'pause': togglePause(); break;
            case 'resume': sfx('click'); togglePause(); break;
            case 'terminal': case 'terminal-close': toggleTerminal(); break;
            case 'skill': activateSkill(); break;
            case 'settings': sfx('click'); this.openSettings(); break;
            case 'settings-back': sfx('click'); this.closeSettings(); break;
            case 'settings-reset': sfx('refresh'); resetSettings(); this.syncSettings(); break;
            case 'restart': case 'retry': sfx('click'); restartGame(); break;
            case 'quit': case 'title': sfx('click'); quitToTitle(); break;
            case 'workshop': sfx('click'); this.openWorkshop(); break;
            case 'ws-apply': this.applyWorkshop(); break;
            case 'ws-reset': resetWorkshop(); this.el.wsText.value = JSON.stringify(WORKSHOP.data, null, 2); this.wsStatus('已恢复默认数据', 'ok'); sfx('refresh'); break;
            case 'ws-back': sfx('click'); this.show('title'); break;
            case 'debug': sfx('click'); startGame('debug', { ship: Store.get('pxrog.ship', 'rt1'), loadout: loadoutFor(Store.get('pxrog.ship', 'rt1')) }); break;
            case 'hangar-back': sfx('click'); this.show('title'); break;
            case 'launch': launchFromHangar(); break;
            case 'draft-reroll': if (Draft.ready()) Draft.reroll(); break;
            case 'draft-skip': if (Draft.ready()) Draft.skip(); break;
            case 'resume-ckpt': sfx('click'); resumeCheckpoint(this.current === 'hangar' && this.hangar ? this.hangar.level : currentLevel); break;
        }
    },

    show(id) {
        for (const k in this.screens) this.screens[k].classList.toggle('on', k === id);
        this.current = id || null;
        // 局内打开任意界面（暂停/终端/设置/结算）时，HUD 退到幕后，避免透过半透明遮罩干扰阅读
        this.el.hud.classList.toggle('under', !!id);
        if (id === 'title') this.refreshTitle();
        const first = id && this.screens[id] && this.screens[id].querySelector('.btn.primary, .mode-card');
        if (first && !isTouchDevice && id !== 'title') first.focus({ preventScroll: true });
    },
    setHUD(on) { this.el.hud.classList.toggle('off', !on); if (!on) { this.el.hint.classList.add('off'); this.el.sysmsg.classList.remove('on'); } },

    // ═════════ 启动 ═════════
    bootLine(text, cls = '') {
        const d = document.createElement('div'); if (cls) d.className = cls; d.textContent = text;
        this.el.bootLog.appendChild(d);
    },
    bootProgress(p) { this.el.bootBar.style.width = `${Math.round(p * 100)}%`; },
    bootReady() { this.el.bootStart.classList.remove('off'); },

    // ═════════ 标题 ═════════
    refreshTitle() {
        $$('.diff').forEach(b => {
            const i = +b.dataset.diff;
            b.classList.toggle('sel', i === currentDifficulty);
            b.setAttribute('aria-pressed', i === currentDifficulty);
        });
        const d = DIFF_CONFIG[currentDifficulty];
        this.el.diffDesc.textContent = d.desc;
        this.el.diffDesc.classList.toggle('abyss', currentDifficulty === 3);
        $$('[data-best]').forEach(n => {
            const rec = bestRecords[`${n.dataset.best}@${currentDifficulty}`];
            n.innerHTML = rec ? `${rec.score}<span class="r">${rec.rank}</span>` : '--';
        });
        $$('[data-ckpt]').forEach(n => {
            const ck = getCheckpoint(n.dataset.ckpt);
            n.classList.toggle('off', !ck);
            if (ck) n.textContent = `存档 W${pad2(waveInfo(WORKSHOP.cassettes[ck.level], ck.wave).index)}`;
        });
        this.el.modTag.classList.toggle('off', !workshopModded);
        this.el.titleHint.textContent = isTouchDevice ? 'TAP A MISSION' : 'SELECT A MISSION · ENTER';
        if (abyssCleared) this.el.titleHint.textContent = 'ABYSS CLEARED · 传说中的王牌';
    },
    titleNav(dy, dx) {
        if (dx) { selectDifficulty(Math.max(0, Math.min(3, currentDifficulty + dx))); return; }
        const cards = $$('.mode-card');
        let i = cards.indexOf(document.activeElement);
        i = i < 0 ? 0 : (i + dy + cards.length) % cards.length;
        cards[i].focus({ preventScroll: true }); sfx('click');
    },

    // ═════════ HUD ═════════
    set(node, key, val) { if (this._hud[key] !== val) { this._hud[key] = val; node.textContent = val; } },
    style(node, key, prop, val) { if (this._hud[key] !== val) { this._hud[key] = val; node.style[prop] = val; } },
    cls(node, key, name, on) { const k = key + name; if (this._hud[k] !== on) { this._hud[k] = on; node.classList.toggle(name, on); } },
    resetHUDCache() { this._hud = {}; },

    updateHUD() {
        if (!player) return;
        const E = this.el, maxHp = player.maxHp, hp = Math.max(0, player.hp), k = Math.max(0, Math.min(1, hp / maxHp));
        const rhythmMode = getCassette() && getCassette().mode === 'rhythm';
        this.set(E.hudHpNum, 'hpn', rhythmMode ? `${Math.ceil(k * 100)}%` : `${Math.ceil(hp)}`);
        this.set(E.hudHpLabel, 'hpl', rhythmMode ? 'SYNC' : 'HP');
        const sx = `scaleX(${k.toFixed(3)})`;
        this.style(E.hudHpFill, 'hpf', 'transform', sx); this.style(E.hudHpGhost, 'hpg', 'transform', sx);
        this.cls(E.hudHp, 'hp', 'low', k < 0.3); this.cls(E.hudHp, 'hp', 'mid', k >= 0.3 && k < 0.6); this.cls(E.hudHp, 'hp', 'sync', rhythmMode && k >= 0.3);
        this.set(E.hudPtVal, 'pt', player.pt.toFixed(1));
        this.set(E.hudScore, 'sc', pad(score));
        // 护甲
        const ar = Math.max(0, player.armor), showAr = ar > 0.5 || (player.ship.startArmor || 0) > 0;
        this.cls(E.hudAr, 'ar', 'off', !showAr || rhythmMode);
        if (showAr) {
            this.set(E.hudArNum, 'arn', `${Math.ceil(ar)}`);
            this.style(E.hudArFill, 'arf', 'transform', `scaleX(${(ar / player.maxArmor).toFixed(3)})`);
            if (this._lastAr !== undefined && ar < this._lastAr - 0.5) { E.hudAr.classList.remove('hit'); void E.hudAr.offsetWidth; E.hudAr.classList.add('hit'); }
        }
        this._lastAr = ar;
        this.updateArms();

        // 连击
        const showCombo = comboCount >= 3;
        this.cls(E.hudCombo, 'cb', 'on', showCombo);
        if (showCombo) {
            this.set(E.hudComboN, 'cbn', `${comboCount}`);
            this.cls(E.hudCombo, 'cb', 'hot', comboCount >= 40 && comboCount < 100);
            this.cls(E.hudCombo, 'cb', 'fire', comboCount >= 100);
            E.hudComboT.style.transform = `scaleX(${(comboTimer / COMBO_WINDOW).toFixed(3)})`;
        }

        // 波次 / Boss
        const bossOn = !!(bossRef && bossRef.active && bossRef.hp > 0 && endingState !== 'bossDead');
        this.cls(E.bossBar, 'bb', 'off', !bossOn);
        this.cls(E.hudWave, 'wv', 'off', bossOn);
        if (bossOn) {
            const bk = Math.max(0, bossRef.hp / bossRef.maxHp).toFixed(3);
            this.style(E.bossFill, 'bf', 'transform', `scaleX(${bk})`); this.style(E.bossGhost, 'bg', 'transform', `scaleX(${bk})`);
            const lock = !!bossRef.locked;
            this.set(E.bossPhase, 'bp', lock ? `SHIELD · PHASE ${bossRef.pendingPhase || bossRef.phase + 1}` : ['PHASE 1', 'PHASE 2 · BREACH', 'PHASE 3 · BERSERK', 'PHASE 4 · OVERLOAD'][Math.min(4, bossRef.phase) - 1]);
            this.cls(E.bossBar, 'bb', 'p2', bossRef.phase >= 3);
            this.cls(E.bossBar, 'bb', 'lock', lock);
        } else {
            const w = currentWaveInfo();
            this.set(E.hudWaveIdx, 'wi', w.idx); this.set(E.hudWaveName, 'wn', w.name);
            this.style(E.hudWaveName, 'wc', 'color', w.color || '#ffffff');
            this.style(E.hudWaveProg, 'wp', 'transform', `scaleX(${Math.max(0, Math.min(1, w.prog)).toFixed(3)})`);
            this.cls(E.hudWave, 'wv', 'rest', !!w.rest);
        }

        // 技能
        const sb = E.btnSkill, active = player.skillActiveTimer > 0, cool = !active && player.skillCdTimer > 0;
        const ready = !active && !cool && player.skillEnergy >= player.maxSkillEnergy;
        this.cls(sb, 'sk', 'active', active); this.cls(sb, 'sk', 'cool', cool); this.cls(sb, 'sk', 'ready', ready);
        const fill = active ? player.skillActiveTimer / player.skillMaxTimer : (cool ? 0 : player.skillEnergy / player.maxSkillEnergy);
        this.style(E.skillFill, 'skf', 'transform', `scaleY(${fill.toFixed(3)})`);
        this.set(E.skillLbl, 'skl', active ? `${Math.ceil(player.skillActiveTimer / 60)}s` : (cool ? `${Math.ceil(player.skillCdTimer / 60)}s` : (ready ? 'READY' : '超载')));

        if (frameCount % 15 === 0) {
            this.cls(E.btnTerminal, 'tm', 'afford', canAffordSomething());
            this.cls(E.btnTerminal, 'tm', 'shop', getCassette().mode === 'campaign' && !shopLocked());
        }

        // 弹性 HUD
        applyElastic(uiOffsets.hp, E.hudHp); applyElastic(uiOffsets.pt, E.hudPt); applyElastic(uiOffsets.skill, sb);
    },

    bumpPT() { const n = this.el.hudPt; n.classList.remove('bump'); void n.offsetWidth; n.classList.add('bump'); },
    pulseTerminal() { const n = this.el.btnTerminal; n.classList.remove('shake'); void n.offsetWidth; n.classList.add('shake'); },

    // ═════════ 手动武装按钮 ═════════
    buildArms() {
        const box = this.el.hudArms;
        box.innerHTML = Arsenal.manual.map(g => {
            const T = armsType(g.kind, g.type), def = WORKSHOP.data.arsenal[g.type] || {};
            return `<button class="arm" data-arm="${g.key}" style="--ac:${T.color}" aria-label="${esc(T.name)}">${icon(g.type)}<i class="arm-cd"></i><span class="arm-t"></span>`
                + `<b class="arm-cost">${Arsenal.costOf(g)}</b>${g.size > 1 ? `<em class="arm-n">×${g.size}</em>` : ''}<kbd class="khint">${g.key}</kbd></button>`;
        }).join('') + (Arsenal.ammoCap() && Arsenal.manual.length ? `<div class="ammo" aria-label="弹药">${'<i></i>'.repeat(Arsenal.ammoCap())}</div>` : '');
        this._ammo = $$('.ammo i', box); this._ammoK = -1;
        this._arms = $$('.arm', box);
        this._armState = [];
    },
    updateArms() {
        if (!this._arms) return;
        Arsenal.manual.forEach((g, i) => {
            const b = this._arms[i]; if (!b) return;
            const cost = Arsenal.payOf(g), cool = g.cd > 0, nopt = !cool && player.pt + 1e-6 < cost;
            const st = (this._armState[i] = this._armState[i] || {});
            if (st.cost !== cost) { st.cost = cost; const cb = b.querySelector('.arm-cost'); if (cb) cb.textContent = cost; }
            const k = cool ? (g.cd / Math.max(1, g.cdMax)).toFixed(2) : '0';
            if (st.k !== k) { st.k = k; b.children[1].style.transform = `scaleY(${k})`; }
            const t = cool ? `${Math.ceil(g.cd / 60)}` : '';
            if (st.t !== t) { st.t = t; b.children[2].textContent = t; }
            const cls = cool ? 'cool' : (nopt ? 'nopt' : 'ready');
            if (st.c !== cls) { b.classList.remove('cool', 'nopt', 'ready'); b.classList.add(cls); st.c = cls; }
        });
        // 弹药格：整发亮起，正在装填的一格显示进度
        if (this._ammo && this._ammo.length) {
            const a = player.ammo || 0, k = Math.round(a * 10);
            if (k !== this._ammoK) { this._ammoK = k; this._ammo.forEach((n, i) => { n.className = a >= i + 1 ? 'on' : ''; n.style.setProperty('--f', a > i && a < i + 1 ? (a - i).toFixed(2) : 0); }); }
        }
    },
    shakeSkill() { const n = this.el.btnSkill; n.classList.remove('shake'); void n.offsetWidth; n.classList.add('shake'); },

    // ═════════ 播报 ═════════
    waveBanner(meta) {
        const b = this.el.banner;
        b.style.setProperty('--bc', meta.color || '#00e5ff');
        this.el.bnIdx.textContent = meta.isRest ? 'STANDBY' : (meta.isToast ? (meta.kicker || '') : (meta.total ? `WAVE ${pad2(meta.index)} / ${pad2(meta.total)}` : ''));
        this.el.bnName.textContent = meta.name || '';
        this.el.bnEn.textContent = meta.isToast ? '' : (meta.en || '');
        this.el.bnSub.textContent = meta.sub || '';
        b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
    },
    bossWarning(name, en) {
        const w = this.el.warning;
        this.el.wrName.textContent = name; this.el.wrEn.textContent = en || 'HOSTILE APPROACHING';
        w.classList.add('off'); void w.offsetWidth; w.classList.remove('off');
        clearTimeout(this._warnT); this._warnT = setTimeout(() => w.classList.add('off'), 3300);
    },
    message(text, color = '#00e5ff', ms = 3200) {
        const m = this.el.sysmsg;
        m.style.color = color; m.classList.add('on');
        clearInterval(this._msgType); clearTimeout(this._msgTimer);
        let i = 0; const chars = Array.from(text);
        const step = () => { i = Math.min(chars.length, i + 2); m.innerHTML = esc(chars.slice(0, i).join('')) + '<i class="caret"></i>'; if (i >= chars.length) clearInterval(this._msgType); };
        step(); this._msgType = setInterval(step, 28);
        this._msgTimer = setTimeout(() => m.classList.remove('on'), ms);
    },
    hint(html, ms = 5200, mid = false) {
        const h = this.el.hint;
        this.el.hintText.innerHTML = html;
        h.classList.toggle('mid', mid);
        h.classList.add('off'); void h.offsetWidth; h.classList.remove('off');
        clearTimeout(this._hintTimer); this._hintTimer = setTimeout(() => h.classList.add('off'), ms);
    },
    clearHint() { clearTimeout(this._hintTimer); this.el.hint.classList.add('off'); },

    // ═════════ 机库 ═════════
    hangar: null, _pv: null,
    openHangar(level) {
        const last = Store.get('pxrog.ship', 'rt1');
        const ship = SHIPS[last] ? last : 'rt1';
        this.hangar = { level, ship, loadout: loadoutFor(ship), slot: null };
        this.renderHangar();
        this.show('hangar');
        this.el.hgBody.scrollTop = 0;
        this.startPreview();
        if (!isTouchDevice) this.el.hgLaunch.focus({ preventScroll: true });
    },
    hangarShip(d) {
        if (!this.hangar) return;
        const i = SHIP_ORDER.indexOf(this.hangar.ship);
        this.setHangarShip(SHIP_ORDER[(i + d + SHIP_ORDER.length) % SHIP_ORDER.length]);
    },
    setHangarShip(id) {
        const h = this.hangar;
        if (!h || !SHIPS[id] || h.ship === id) return;
        sfx('equip');
        h.ship = id; h.loadout = loadoutFor(id); h.slot = null;
        if (this._pv) this._pv.swap = 1;
        this.renderHangar();
    },
    hangarSlot(key) {
        const h = this.hangar; if (!h) return;
        sfx('click');
        h.slot = h.slot === key ? null : key;
        this.renderHangar();
        if (h.slot) requestAnimationFrame(() => { const t = this.el.hgTray; if (t.scrollIntoView) t.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); });
    },
    hangarPick(id) {
        const h = this.hangar; if (!h || !h.slot) return;
        const [kind, gi] = h.slot.split(':');
        if (kind === 'primary') h.loadout.primary = id;
        else if (kind === 'sub') h.loadout.subweapon[+gi] = id;
        else h.loadout.wingman[+gi] = id;
        sfx('equip');
        this.renderHangar();
    },
    shipSprite(id) {
        this._shipURL = this._shipURL || {};
        if (!this._shipURL[id]) this._shipURL[id] = sprites['ship_' + id].toDataURL();
        return this._shipURL[id];
    },
    // 机体六维（相对最强机体归一化，用于分段条）
    shipBars(ship) {
        const sum = a => (a || []).reduce((x, y) => x + y, 0);
        return [
            ['耐久', (ship.hp + (ship.startArmor || 0) * 0.5) / 175],
            ['机动', ship.speed / 1.25],
            ['主炮', (ship.shootSlots || 1) * 12 * (ship.dmgMul || 1) * 60 / ship.fireRate / 72],
            ['挂点', (sum(ship.wingmanGroups) + sum(ship.subweaponGroups)) / 7],
            ['插槽', (ship.initSlots || 3) / 5]
        ];
    },
    renderHangar() {
        const h = this.hangar; if (!h) return;
        const ship = SHIPS[h.ship], cas = WORKSHOP.cassettes[h.level];
        this.el.hgMission.textContent = `${cas.short} · ${DIFF_CONFIG[currentDifficulty].name}`;
        // 机体页签
        this.el.hgShips.innerHTML = SHIP_ORDER.map(id => {
            const S = SHIPS[id];
            return `<button class="hg-tab${id === h.ship ? ' sel' : ''}" data-ship="${id}" style="--sc:${S.color}" aria-label="${esc(S.name)}"><img src="${this.shipSprite(id)}" alt=""><small>${esc(S.en.split(' ')[0])}</small></button>`;
        }).join('');
        // 机体信息
        const bars = this.shipBars(ship).map(([k, v]) => {
            const on = Math.max(1, Math.min(6, Math.round(v * 6)));
            let seg = ''; for (let i = 0; i < 6; i++) seg += `<i class="${i < on ? 'on' : ''}"></i>`;
            return `<span>${k}</span><span class="segbar">${seg}</span>`;
        }).join('');
        this.el.hgInfo.style.setProperty('--sc', ship.color);
        this.el.hgInfo.innerHTML = `<div class="hg-name"><b>${esc(ship.name)}</b><span class="tag">${esc(ship.role)}</span></div>
            <div class="hg-en">${esc(ship.en)}</div>
            <div class="hg-stats">${bars}</div>`;
        this.el.hgDesc.innerHTML = `<span class="hg-passive" style="--sc:${ship.color};display:block"><b>${esc(ship.passive)}</b>${esc(ship.passiveDesc)}</span><span style="display:block;margin-top:8px">${esc(ship.desc)}</span>`;
        // 挂点
        const slotBtn = (key, kind, id, size, label) => {
            const T = armsType(kind, id), def = WORKSHOP.data.arsenal[id] || {};
            const mode = kind === 'primary' ? (primarySlots(id) ? `占 ${primarySlots(id)} 插槽${T.tag ? ` · ${TAGS[T.tag].name}` : ''}` : '无需插槽') : `${ARSENAL_LABEL[T.mode]}${T.mode === 'manual' ? ' · 按键发射' : ''}`;
            const right = kind === 'primary' ? '' : `×${size} 挂点${T.mode === 'manual' ? `<br><span class="m">${def.cost} PT / 次</span>` : ''}`;
            return `<button class="hg-slot${h.slot === key ? ' sel' : ''}" data-slot="${key}" style="--ac:${T.color}" aria-label="${label}：${esc(T.name)}">
                ${icon(id === 'none' ? 'vulcan' : id)}<span><b>${esc(T.code)} · ${esc(T.name)}</b><small>${mode}</small></span><em>${right}</em></button>`;
        };
        let html = `<div class="hg-group"><div class="hg-glabel"><span>主炮</span><small>PRIMARY</small></div>${slotBtn('primary', 'primary', h.loadout.primary, 1, '主炮')}</div>`;
        if ((ship.subweaponGroups || []).length) html += `<div class="hg-group"><div class="hg-glabel"><span>副武器 <i class="hg-gnote">受「军械强化」加成</i></span><small>SUBWEAPON</small></div>${ship.subweaponGroups.map((n, i) => slotBtn(`sub:${i}`, 'subweapon', h.loadout.subweapon[i], n, `副武器 ${i + 1}`)).join('')}</div>`;
        if ((ship.wingmanGroups || []).length) html += `<div class="hg-group"><div class="hg-glabel"><span>僚机 <i class="hg-gnote">受「僚机强化」加成</i></span><small>WINGMAN</small></div>${ship.wingmanGroups.map((n, i) => slotBtn(`wing:${i}`, 'wingman', h.loadout.wingman[i], n, `僚机 ${i + 1}`)).join('')}</div>`;
        this.el.hgSlots.innerHTML = html;
        // 选型托盘
        let tray = '';
        if (h.slot) {
            const [kind, gi] = h.slot.split(':');
            const K = kind === 'primary' ? 'primary' : (kind === 'sub' ? 'subweapon' : 'wingman');
            const table = K === 'primary' ? PRIMARY_TYPES : (K === 'subweapon' ? SUBWEAPON_TYPES : WINGMAN_TYPES);
            const cur = K === 'primary' ? h.loadout.primary : (K === 'subweapon' ? h.loadout.subweapon[+gi] : h.loadout.wingman[+gi]);
            const size = K === 'primary' ? 1 : (K === 'subweapon' ? ship.subweaponGroups[+gi] : ship.wingmanGroups[+gi]);
            const title = K === 'primary' ? '选择主炮' : `选择${K === 'subweapon' ? '副武器' : '僚机'} · 第 ${+gi + 1} 组`;
            tray += `<div class="hg-tray-head"><span>${title}</span><small>${K === 'primary' ? 'PRIMARY' : `${size} 挂点 · 同型号`}</small></div>`;
            for (const id in table) {
                const T = table[id];
                const sub = K === 'primary' ? (primarySlots(id) ? `${primarySlots(id)} SLOT` : 'FREE') : (T.mode === 'manual' ? `${WORKSHOP.data.arsenal[id].cost}PT` : 'AUTO');
                tray += `<button class="hg-opt${id === cur ? ' on' : ''}" data-pick="${id}" style="--ac:${T.color}">${icon(id === 'none' ? 'vulcan' : id)}<span><b>${esc(T.name)}</b><small>${esc(T.code)} · ${sub}</small></span></button>`;
            }
            const T = table[cur];
            const specs = armsSpecs(cur).map(([k, v]) => `<span>${k} <i>${esc(v)}</i></span>`).join('');
            let extra = '';
            if (K === 'primary' && T.tag) { const G = TAGS[T.tag]; extra += `<p class="hg-note"><span class="tchip" style="--tc:${G.color}">${icon('tag_' + T.tag)}${esc(G.name)}</span> 自带「${esc(G.name)}」流派 1 件</p>`; }
            if (K === 'primary' && T.no && T.no.length) extra += `<p class="hg-note dim">不兼容模块：${T.no.map(n => esc((upgradePool.find(i => i.id === n) || { name: n }).name)).join('、')}</p>`;
            tray += `<div class="hg-detail" style="--ac:${T.color}"><p>${esc(T.desc)}</p>${extra}<div class="specs">${specs}</div></div>`;
        }
        this.el.hgTray.innerHTML = tray;
        // 存档点
        const ck = getCheckpoint(h.level), cb = this.el.hgCkpt;
        cb.classList.toggle('off', !ck);
        if (ck) {
            const S = SHIPS[ck.ship], wi = waveInfo(WORKSHOP.cassettes[ck.level], ck.wave);
            cb.innerHTML = `继续存档<small>W${pad2(wi.index)} · ${esc(S.name)} · ${DIFF_CONFIG[ck.diff].name}</small>`;
        }
        this.el.hgLaunch.innerHTML = `${ck ? '新的出击' : '出击'}<kbd>ENTER</kbd>`;
    },
    // 机体预览：悬停的机体 + 僚机编队 + 主炮试射
    startPreview() {
        if (this._pvRAF) return;
        this._pv = { t: 0, shots: [], swap: 0 };
        const loop = () => {
            if (this.current !== 'hangar') { this._pvRAF = 0; return; }
            this.drawPreview();
            this._pvRAF = requestAnimationFrame(loop);
        };
        this._pvRAF = requestAnimationFrame(loop);
    },
    drawPreview() {
        const h = this.hangar, pv = this._pv, c = this.el.hgPreview; if (!h || !c) return;
        const g = c.getContext('2d'), CW = c.width, CH = c.height, ship = SHIPS[h.ship];
        pv.t++;
        const t = pv.t;
        g.imageSmoothingEnabled = false;
        g.fillStyle = '#03040b'; g.fillRect(0, 0, CW, CH);
        // 滚动网格
        g.fillStyle = 'rgba(0,229,255,0.09)';
        for (let y = (t * 2) % 32 - 32; y < CH; y += 32) g.fillRect(0, y, CW, 2);
        for (let x = 8; x < CW; x += 32) g.fillRect(x, 0, 2, CH);
        g.fillStyle = 'rgba(168,247,255,0.5)';
        for (let i = 0; i < 14; i++) { const sx = (i * 97) % CW, sy = (i * 61 + t * (2 + i % 3)) % CH; g.fillRect(sx, sy, 2, 2 + (i % 3) * 2); }
        const spr = sprites['ship_' + h.ship], sc = 3;
        const swap = pv.swap > 0 ? (pv.swap = Math.max(0, pv.swap - 0.06)) : 0;
        const cx = CW / 2, cy = CH * 0.6 + Math.sin(t * 0.05) * 4 + swap * 60;
        // 主炮试射（V7 新主炮各有专属演示）
        const custom = Armory.preview(g, h.loadout.primary, cx, cy - spr.height * sc / 2 + 30, t, pv, ship.color);
        if (!custom && t % Math.max(6, Math.round(ship.fireRate * 0.6)) === 0) {
            const n = ship.shootSlots || 1;
            for (let k = 0; k < n; k++) pv.shots.push({ x: cx + (n > 1 ? (k ? 15 : -15) : 0), y: cy - spr.height * sc / 2 });
        }
        g.fillStyle = ship.color;
        pv.shots = pv.shots.filter(b => (b.y -= 12) > -20);
        for (const b of pv.shots) { g.fillRect(b.x - 2, b.y, 4, 14); g.fillStyle = '#ffffff'; g.fillRect(b.x - 1, b.y + 2, 2, 10); g.fillStyle = ship.color; }
        // 尾焰
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = 0.8 + Math.sin(t * 0.9) * 0.2;
        g.drawImage(sprites.glowCyan, cx - 26, cy + spr.height * sc / 2 - 30, 52, 60 + (t % 4) * 4);
        g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
        // 僚机编队（V 字）
        const units = [];
        (ship.wingmanGroups || []).forEach((n, gi) => { for (let s = 0; s < n; s++) units.push({ type: h.loadout.wingman[gi], gi }); });
        const selG = h.slot && h.slot.startsWith('wing:') ? +h.slot.split(':')[1] : -1;
        units.forEach((u, i) => {
            const side = i % 2 ? 1 : -1, rank = Math.floor(i / 2);
            const ux = cx + side * (70 + rank * 36), uy = cy + 22 + rank * 30 + Math.sin(t * 0.07 + i) * 5;
            const ds = u.type === 'sh3' ? null : sprites['drone_' + u.type];
            const glow = ARMS_GLOW(u.type);
            g.globalCompositeOperation = 'lighter'; g.globalAlpha = u.gi === selG ? 0.9 : 0.45;
            g.drawImage(glow, ux - 22, uy - 22, 44, 44);
            g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
            if (ds) g.drawImage(ds, ux - ds.width, uy - ds.height, ds.width * 2, ds.height * 2);
            else { const hs = sprites['ship_' + h.ship + '_holo']; g.globalAlpha = 0.6; g.drawImage(hs, ux - hs.width * 0.75, uy - hs.height * 0.75, hs.width * 1.5, hs.height * 1.5); g.globalAlpha = 1; }
            if (u.gi === selG && t % 30 < 15) { g.strokeStyle = '#ffd23f'; g.lineWidth = 2; g.strokeRect(ux - 18, uy - 18, 36, 36); }
        });
        g.drawImage(spr, Math.round(cx - spr.width * sc / 2), Math.round(cy - spr.height * sc / 2), spr.width * sc, spr.height * sc);
        if (h.slot && !h.slot.startsWith('wing:') && t % 30 < 15) { g.strokeStyle = '#ffd23f'; g.lineWidth = 2; g.strokeRect(cx - spr.width * sc / 2 - 6, cy - spr.height * sc / 2 - 6, spr.width * sc + 12, spr.height * sc + 12); }
    },

    // ═════════ 暂停 ═════════
    openPause() {
        const cas = getCassette(), d = DIFF_CONFIG[currentDifficulty], w = currentWaveInfo();
        this.el.pauseStats.innerHTML = [
            ['关卡', cas.short, 'cn'], ['难度', d.name, 'cn'], ['机体', player.ship.name, 'cn'], ['进度', w.idx, 'cyan'], ['用时', fmtTime(levelFrames / 60), ''],
            ['得分', pad(score), ''], ['击毁', `${stats.kills}`, ''], ['算力', `${player.pt.toFixed(1)} PT`, 'gold']
        ].map(([k, v, c]) => `<dt>${k}</dt><dd class="${c}">${esc(v)}</dd>`).join('');
        $$('#scr-pause [data-confirm]').forEach(b => this.disarm(b));
        this.show('pause');
    },

    // ═════════ 设置 ═════════
    openSettings() { this.settingsFrom = this.current; this.syncSettings(); this.show('settings'); },
    closeSettings() {
        const from = this.settingsFrom || 'title';
        if (from === 'pause') this.openPause(); else this.show(from);
    },
    syncSettings() {
        $$('#set-tabs [data-stab]').forEach(b => b.classList.toggle('sel', b.dataset.stab === this.setTab));
        $$('.stab').forEach(s => s.classList.toggle('on', s.dataset.stabBody === this.setTab));
        $$('.seg[data-setting]').forEach(seg => $$('button', seg).forEach(b => b.classList.toggle('sel', config[seg.dataset.setting] === b.dataset.val)));
        $$('input[type=range][data-setting]').forEach(inp => {
            const key = inp.dataset.setting; inp.value = config[key];
            const p = (config[key] - inp.min) / (inp.max - inp.min) * 100; inp.style.setProperty('--p', `${p}%`);
        });
        $$('[data-out]').forEach(o => {
            const key = o.dataset.out, v = config[key];
            o.textContent = key.startsWith('vol') ? `${Math.round(v * 100)}%` : (key === 'controlSens' ? `×${(+v).toFixed(1)}` : `${v}px`);
        });
        $$('.toggle[data-toggle]').forEach(t => { t.classList.toggle('on', !!config[t.dataset.toggle]); t.setAttribute('aria-pressed', !!config[t.dataset.toggle]); });
        $$('[data-when]').forEach(r => { const [k, v] = r.dataset.when.split('='); r.classList.toggle('hide', config[k] !== v); });
        this.el.crt.classList.toggle('off', !config.crt);
    },

    // ═════════ 数据工坊 ═════════
    openWorkshop() {
        this.el.wsText.value = JSON.stringify(WORKSHOP.data, null, 2);
        this.wsStatus(workshopModded ? '当前已加载自定义数据 (MOD)' : '当前为默认数据', workshopModded ? 'ok' : '');
        this.show('workshop');
    },
    applyWorkshop() {
        const r = applyWorkshopJSON(this.el.wsText.value);
        if (r.ok) { this.wsStatus('已应用并保存。下一局生效。', 'ok'); sfx('buy'); }
        else { this.wsStatus(`解析失败：${r.error}`, 'err'); sfx('deny'); }
    },
    wsStatus(t, cls) { const s = this.el.wsStatus; s.textContent = t; s.className = 'ws-status ' + (cls || ''); },

    // ═════════ 战术终端 ═════════
    renderTerminal() {
        if (!player) return;
        $$('.term-tab').forEach(t => t.classList.toggle('sel', t.dataset.tab === this.termTab));
        this.el.termPt.textContent = player.pt.toFixed(1);
        const heat = Math.max(0, shopInflation);
        this.el.heatBar.style.width = `${Math.min(100, heat)}%`;
        this.el.heatVal.textContent = `+${Math.round(heat)}%`;
        const hb = this.el.heatBar.closest('.heat');
        hb.classList.toggle('warm', heat >= 30 && heat < 60); hb.classList.toggle('hot', heat >= 60);
        const body = this.el.termBody, st = body.scrollTop;
        if (this.termTab === 'shop') body.innerHTML = this.shopHTML();
        else if (this.termTab === 'tech') body.innerHTML = this.techHTML();
        else body.innerHTML = this.loadoutHTML();
        if (this._lastTab === this.termTab) body.scrollTop = st; else body.scrollTop = 0;
        this._lastTab = this.termTab;
        this.el.termTip.textContent = getCassette().mode === 'rhythm' ? '终端开启时音乐与战斗暂停' : '终端开启时战斗暂停';
    },

    itemLevel(opt) {
        if (opt.type === 'equip') { const e = player.equipment[opt.id]; return e && e.owned ? e.level : 0; }
        return player.upgrades[opt.id] || 0;
    },

    shopHTML() {
        let h = `<div class="sec-head red"><b>黑市网络</b><small>BLACK MARKET</small></div>`;
        const locked = shopLocked();
        if (locked) h += `<div class="lockbar"><b>⚠ 战场锁定 · 黑市仅在休整期开放</b><small>清除本波敌机后进入休整期。科技树与装配随时可用。</small></div>`;
        if (!currentShopItems.length) h += `<div class="empty">货架已空 · 刷新或等待补货</div>`;
        currentShopItems.forEach((opt, i) => { h += this.cardHTML(opt, i, locked); });
        const rc = refreshCost(), can = player.pt >= rc && !locked;
        h += `<div class="refresh-row"><button class="btn ${can ? '' : 'no'}" data-refresh ${locked ? 'disabled' : ''}>${icon('refresh')}刷新货架<b class="cost">${rc.toFixed(1)} PT</b></button></div>`;
        h += `<div class="note">锁定的商品刷新时保留。每次交易都会推高市场热度，热度随时间冷却。</div>`;
        return h;
    },
    cardHTML(opt, i, locked) {
        if (opt.soldOut) return `<div class="card sold r-${opt.rarity || 'C'}"><div class="card-icon">${icon(opt.id || 'chip')}</div><div class="card-main"><b class="card-name">${esc(opt.name || '')}</b><div class="card-desc">本栏商品已成交</div></div><div class="card-side"></div></div>`;
        const r = RARITY[opt.rarity] || RARITY.C, lvNow = this.itemLevel(opt), next = lvNow + 1;
        const cost = getShopCost(opt), can = player.pt >= cost, pinned = taggedItemId === opt.id;
        let typeTag = TYPE_TAGS[opt.type] || '';
        if (opt.type === 'equip') typeTag += opt.slotCost ? ` · ${opt.slotCost} 槽` : ' · 外置';
        let pips = '';
        if (opt.max && opt.max < 20) {
            pips = '<span class="pips">';
            for (let k = 1; k <= opt.max; k++) pips += `<i class="${k <= lvNow ? 'on' : (k === next ? 'next' : '')}"></i>`;
            pips += '</span>';
        }
        let delta = '';
        if (opt.lv) {
            if (opt.max >= 999) delta = esc(opt.lv(1));
            else if (lvNow > 0) delta = `<span class="from">${esc(opt.lv(lvNow))}</span> → ${esc(opt.lv(next))}`;
            else delta = esc(opt.lv(next));
        }
        const state = opt.type === 'equip' && lvNow > 0 ? '升级' : (opt.type === 'equip' ? '新模块' : '');
        return `<div class="card r-${opt.rarity}${pinned ? ' pinned' : ''}${locked ? ' locked' : ''}">
            <div class="card-icon">${icon(opt.id)}</div>
            <div class="card-main">
                <div class="card-top"><b class="card-name">${esc(opt.name)}</b><span class="tag rar">${r.name}</span><span class="tag">${esc(typeTag)}</span>${state ? `<span class="tag">${state}</span>` : ''}</div>
                <div class="card-desc">${esc(opt.desc || '')}</div>
                ${this.tagChips(opt, lvNow)}
                <div class="card-lv">${pips}<span class="delta">${delta}</span></div>
            </div>
            <div class="card-side">
                <button class="buy ${can ? '' : 'no'}" data-buy="${i}" aria-label="购买 ${esc(opt.name)}">${icon('coin')}<b>${cost.toFixed(1)}</b></button>
                <button class="pin ${pinned ? 'on' : ''}" data-pin="${i}">${pinned ? '已锁定' : '锁定'}</button>
            </div>
        </div>`;
    },

    techHTML() {
        const root = TECH_TREE.find(t => t.id === 'root'), ri = techInfo(root);
        let pips = ''; for (let k = 0; k < root.maxLevel; k++) pips += `<i class="${k < ri.lv ? 'on' : ''}"></i>`;
        const can = !ri.maxed && player.pt + 1e-6 >= ri.cost;
        let h = `<div class="sec-head blue"><b>科技树</b><small>TECH TREE</small></div>
            <div class="tt-root"><div class="card-icon">${icon(root.icon)}</div>
                <div class="card-main"><div class="card-top"><b class="card-name" style="color:var(--c-hi)">${root.name}</b><span class="tag">Lv.${ri.lv} / ${root.maxLevel}</span></div>
                    <div class="card-desc">${esc(root.desc)}</div><div class="card-lv"><span class="tiers">${pips}</span></div></div>
                <div class="card-side">${ri.maxed ? '<button class="buy max" disabled><b>MAX</b></button>' : `<button class="buy blue ${can ? '' : 'no'}" data-tech="root">${icon('coin')}<b>${ri.cost.toFixed(1)}</b></button>`}</div>
            </div>`;
        for (const br of TECH_BRANCHES) {
            const nodes = TECH_TREE.filter(t => t.branch === br.id);
            h += `<div class="tt-row" style="--bc:${br.color}"><div class="tt-label">${br.name}</div>${nodes.map(n => this.techNodeHTML(n)).join('')}</div>`;
        }
        h += `<div class="note">核心等级决定分支能升到几级，核心 Lv.4 开放特化。科技价格固定，不受市场热度影响。</div>`;
        return h;
    },
    techNodeHTML(n) {
        const i = techInfo(n);
        let pips = ''; for (let k = 0; k < n.maxLevel; k++) pips += `<i class="${k < i.lv ? 'on' : ''}"></i>`;
        const eff = i.maxed ? esc(n.lv(i.lv)) : (i.lv > 0 ? `<span class="from">${esc(n.lv(i.lv))}</span> → ${esc(n.lv(i.lv + 1))}` : esc(n.lv(1)));
        let foot;
        if (i.maxed) foot = `<div class="tt-lock">已满级</div>`;
        else if (i.lock) foot = `<div class="tt-lock">${icon('lock')}${esc(i.lock)}</div>`;
        else foot = `<button class="buy blue ${player.pt + 1e-6 >= i.cost ? '' : 'no'}" data-tech="${n.id}">${icon('coin')}<b>${i.cost.toFixed(1)}</b></button>`;
        return `<div class="tt-node${n.cap ? ' cap' : ''}${i.maxed ? ' maxed' : ''}${i.lock ? ' locked' : ''}">
            <div class="tt-top">${icon(n.icon)}<b>${esc(n.name)}</b>${n.cap ? '<span class="tag">特化</span>' : ''}</div>
            <div class="tt-desc">${esc(n.desc)}</div>
            <div class="card-lv"><span class="tiers">${pips}</span></div>
            <div class="tt-eff">${eff}</div>${foot}</div>`;
    },

    loadoutHTML() {
        const used = player.usedSlots, max = player.maxSlots;
        let blocks = '';
        for (let k = 0; k < max; k++) blocks += `<i class="${k < used ? 'on' : ''}"></i>`;
        let h = `<div class="sec-head green"><b>模块装配</b><small>LOADOUT</small></div>
            <div class="slots"><span>核心插槽</span><span class="slot-blocks">${blocks}</span><b style="font-family:var(--f-8);font-size:8px;font-weight:normal;color:var(--white)">${used}/${max}</b></div>`;
        const owned = upgradePool.filter(u => u.type === 'equip' && player.equipment[u.id] && player.equipment[u.id].owned);
        if (!owned.length) h += `<div class="empty">尚未拥有任何装备模块<br>前往「黑市」购入</div>`;
        else {
            h += '<div class="mods">';
            owned.forEach(u => {
                const e = player.equipment[u.id];
                const bound = e.equipped && e.canUnequip === false;
                const full = !e.equipped && used + e.slotCost > max;
                let costBlocks = ''; for (let k = 0; k < e.slotCost; k++) costBlocks += '<i></i>';
                const state = bound ? '外置绑定' : (e.equipped ? '装备中' : (full ? '插槽不足' : '点击装备'));
                h += `<button class="mod r-${u.rarity}${e.equipped ? ' on' : ''}${full ? ' full' : ''}${bound ? ' bound' : ''}" data-equip="${u.id}">
                    <span class="mod-top">${icon(u.id)}<b>${esc(u.name)}</b></span>
                    <span class="mod-meta"><span>Lv.${e.level}</span><span class="mod-cost">${costBlocks || '<span style="color:var(--n3)">0 槽</span>'}</span></span>
                    <span class="mod-state">${state}</span></button>`;
            });
            h += '</div>';
        }
        h += this.synergyHTML();
        if (Arsenal.groups.length) {
            h += `<div class="sec-head"><b>武装挂载</b><small>WING LV${player.upgrades.wingman || 0} · ARMS LV${player.upgrades.arms_up || 0}</small></div><div class="arsenal-list">`;
            for (const g of Arsenal.groups) {
                const T = armsType(g.kind, g.type), def = WORKSHOP.data.arsenal[g.type] || {};
                const right = T.mode === 'manual' ? `[${g.key}] ${Arsenal.costOf(g)} PT<br>CD ${sec1(Arsenal.cdOf(g))}` : (g.bonus ? '蜂巢 · AUTO' : 'AUTO');
                h += `<div class="ars-row" style="--ac:${T.color}">${icon(g.type)}<span><b>${esc(T.code)} · ${esc(T.name)} ×${g.size}</b><small>${g.kind === 'wingman' ? '僚机' : '副武器'} · ${ARSENAL_LABEL[T.mode]}</small></span><em>${right}</em></div>`;
            }
            h += '</div>';
        }
        const rate = 60 / player.getStat('fireRate');
        const volley = player.eq('laser') ? '激光' : (player.eq('spread') ? `${Math.min(5, player.eq('spread') + 1)} 发` : '1 发');
        const rhythmMode = getCassette().mode === 'rhythm';
        h += `<div class="sec-head"><b>机体参数</b><small>STATUS</small></div><div class="stat-grid">
            <div><span>单发伤害</span><b>${player.getStat('damage').toFixed(1)}</b></div>
            <div><span>射速</span><b>${rate.toFixed(1)}/s</b></div>
            <div><span>暴击率</span><b>${Math.round(player.critRate * 100)}%</b></div>
            <div><span>暴击伤害</span><b>×${player.critDamage.toFixed(2)}</b></div>
            <div><span>${rhythmMode ? '同步率' : '耐久'}</span><b>${Math.ceil(player.hp)}/${Math.round(player.maxHp)}</b></div>
            <div><span>弹道</span><b style="font-family:var(--f-cn);font-size:12px">${volley}</b></div>
            <div><span>护甲</span><b>${Math.ceil(player.armor)}/${player.maxArmor}</b></div>
            <div><span>闪避</span><b>${Math.round(player.dodgeChance * 100)}%</b></div>
            <div><span>拾取半径</span><b>${Math.round(player.magnetRadius)}</b></div>
            <div><span>减伤</span><b>${(player.tech.def_red || 0) * 5}%</b></div>
        </div>`;
        const ups = upgradePool.filter(u => u.type !== 'equip' && u.id !== 'heal' && (player.upgrades[u.id] || 0) > 0);
        if (ups.length) h += `<div class="chips">${ups.map(u => `<span>${icon(u.id)}${esc(u.name)}<em>${player.upgrades[u.id]}</em></span>`).join('')}</div>`;
        return h;
    },

    // ═════════ 流派 / 补给协议 ═════════
    // 商品与芯片的流派标签：显示当前件数，若购买后会激活新一档套装则高亮
    tagChips(opt, lvNow) {
        if (!opt.tags || !opt.tags.length || !player) return '';
        const owned = opt.type === 'equip' ? lvNow > 0 : lvNow > 0;
        return `<div class="tchips">${opt.tags.map(t => {
            const T = TAGS[t], c = Mods.count[t] || 0, n = owned ? c : c + 1;
            const up = !owned && SET_STEPS.includes(n);
            return `<span class="tchip${up ? ' up' : ''}" style="--tc:${T.color}">${icon('tag_' + t)}${T.name}<em>${owned ? c : `${c}→${n}`}</em></span>`;
        }).join('')}</div>`;
    },
    tierOf(c) { let k = 0; while (k < 3 && c >= SET_STEPS[k]) k++; return k; },
    synergyHTML() {
        const list = Mods.ranked();
        let h = `<div class="sec-head"><b>流派协同</b><small>SYNERGY · 2 / 4 / 6 件</small></div>`;
        if (!list.length) return h + `<div class="empty">购入带流派标签的模块或芯片<br>同流派凑齐 2 件激活第一档套装</div>`;
        h += '<div class="syn-list">';
        for (const t of list) {
            const T = TAGS[t], c = Mods.count[t], k = Mods.t(t);
            let pips = ''; for (let i = 1; i <= 6; i++) pips += `<i class="${i <= c ? 'on' : ''}${SET_STEPS.includes(i) ? ' step' : ''}"></i>`;
            const sets = T.sets.map((d, i) => `<li class="${i < k ? 'on' : ''}"><b>${SET_STEPS[i]}</b>${esc(d)}</li>`).join('');
            h += `<div class="syn" style="--tc:${T.color}"><div class="syn-head">${icon('tag_' + t)}<b>${T.name}</b><small>${T.en}</small><span class="syn-pips">${pips}</span><em>${c} 件</em></div><ul>${sets}</ul></div>`;
        }
        return h + '</div>';
    },
    draftSel: 0,
    showDraft() {
        const opts = Draft.opts;
        this.draftSel = Math.max(0, Math.min(this.draftSel, opts.length - 1));
        this.el.draftCards.innerHTML = opts.map((it, i) => this.draftCardHTML(it, i)).join('');
        const top = Mods.ranked().slice(0, 4);
        this.el.draftSets.innerHTML = top.length ? top.map(t => {
            const T = TAGS[t], c = Mods.count[t], k = Mods.t(t), next = SET_STEPS[k];
            return `<span class="set-pill${k ? ' on' : ''}" style="--tc:${T.color}">${icon('tag_' + t)}${T.name}<em>${next ? `${c}/${next}` : 'MAX'}</em>${k ? `<b>${['', 'I', 'II', 'III'][k]}</b>` : ''}</span>`;
        }).join('') : '<span class="set-none">尚未形成流派 · 第一枚芯片决定方向</span>';
        const rc = Draft.rerollPT(), canR = !Draft.rerolled && player.pt + 1e-6 >= rc;
        this.el.draftReroll.classList.toggle('no', !canR);
        this.el.draftReroll.disabled = Draft.rerolled;
        this.el.draftRerollCost.textContent = Draft.rerolled ? '已使用' : `${rc} PT`;
        this.el.draftSkipPt.textContent = `+${Draft.skipPT().toFixed(1)} PT`;
        this.show('draft');
        this.draftNav(0);
    },
    draftCardHTML(it, i) {
        const r = RARITY[it.rarity] || RARITY.C, lvNow = player.upgrades[it.id] || 0, next = lvNow + 1;
        let pips = '';
        if (it.max > 1) { pips = '<span class="pips">'; for (let k = 1; k <= it.max; k++) pips += `<i class="${k <= lvNow ? 'on' : (k === next ? 'next' : '')}"></i>`; pips += '</span>'; }
        const delta = lvNow > 0 ? `<span class="from">${esc(it.lv(lvNow))}</span> → ${esc(it.lv(next))}` : esc(it.lv(next));
        // 选取后会激活的套装
        let unlock = '';
        if (!lvNow) for (const t of it.tags) {
            const c = (Mods.count[t] || 0) + 1, k = SET_STEPS.indexOf(c);
            if (k >= 0) unlock += `<div class="dcard-up" style="--tc:${TAGS[t].color}">激活 ${TAGS[t].name} ${['I', 'II', 'III'][k]}：${esc(TAGS[t].sets[k])}</div>`;
        }
        return `<button class="dcard card r-${it.rarity}" data-draft="${i}" style="--d:${i * 70}ms">
            <div class="card-icon">${icon(it.id)}</div>
            <div class="card-main">
                <div class="card-top"><b class="card-name">${esc(it.name)}</b><span class="tag rar">${r.name}</span><span class="tag">${lvNow ? `升级 Lv.${next}` : '新芯片'}</span></div>
                ${this.tagChips(it, lvNow)}
                <div class="card-desc">${esc(it.desc)}</div>
                <div class="card-lv">${pips}<span class="delta">${delta}</span></div>
                ${unlock}
            </div>
            <kbd class="dkey">${i + 1}</kbd>
        </button>`;
    },
    draftNav(d, abs) {
        const cards = $$('.dcard', this.el.draftCards);
        if (!cards.length) return;
        const n = cards.length;
        this.draftSel = abs !== undefined ? abs : (this.draftSel + d + n) % n;
        if (d) sfx('click');
        cards.forEach((c, i) => c.classList.toggle('sel', i === this.draftSel));
        if (d && !isTouchDevice) cards[this.draftSel].scrollIntoView({ block: 'nearest' });
    },

    // ═════════ 结算 ═════════
    showResults(r) {
        const E = this.el;
        E.results.className = 'results' + (r.victory ? '' : ' fail') + (r.abyss ? ' abyss' : '');
        E.resKicker.textContent = r.kicker; E.resTitle.textContent = r.title;
        E.resStage.innerHTML = esc(r.stage) + (r.ship ? `<span class="res-ship"><img src="${this.shipSprite(r.ship.id)}" alt="">${esc(r.ship.name)}<small>${esc(r.ship.en)}</small></span>` : '');
        E.resCkpt.classList.toggle('off', !r.canResume);
        E.resRank.className = `rank r-${r.rank}`; E.resRank.querySelector('b').textContent = r.rank;
        E.resRecord.classList.toggle('off', !r.isRecord);
        E.resStats.innerHTML = r.stats.map(([k, v, c]) => `<dt>${k}</dt><dd class="${c || ''}">${esc(v)}</dd>`).join('');
        E.resUnlock.classList.toggle('off', !r.unlock); E.resUnlock.textContent = r.unlock || '';
        // 分数滚动
        const target = r.score, t0 = performance.now(), dur = 900;
        const tick = now => {
            const k = Math.min(1, (now - t0) / dur), v = Math.floor(target * (1 - Math.pow(1 - k, 3)));
            E.resScore.textContent = pad(v);
            if (k < 1 && this.current === 'results') requestAnimationFrame(tick);
        };
        E.resScore.textContent = pad(0);
        this.show('results');
        requestAnimationFrame(tick);
    },

    // ═════════ 机台侧面板 ═════════
    updatePanels() {
        if (!document.body.classList.contains('wide')) return;
        const E = this.el, inRun = !!(player && !isAttract);
        const level = inRun ? currentLevel : null;
        let hi = 0;
        if (level) { const rec = bestRecords[`${level}@${currentDifficulty}`]; hi = rec ? rec.score : 0; }
        else for (const k in bestRecords) hi = Math.max(hi, bestRecords[k].score || 0);
        this.set(E.spHi, 'sphi', pad(Math.max(hi, inRun ? score : 0)));
        this.set(E.spScore, 'spsc', pad(inRun ? score : 0));
        this.set(E.spStage, 'spst', inRun ? getCassette().short : '待机中');
        this.set(E.spDiff, 'spdf', DIFF_CONFIG[currentDifficulty].name);
        if (inRun) {
            const w = currentWaveInfo();
            this.set(E.spWaveLabel, 'spwl', w.panelLabel); this.set(E.spWave, 'spwv', w.panel);
        } else { this.set(E.spWaveLabel, 'spwl', 'WAVE'); this.set(E.spWave, 'spwv', '--'); }
        if (frameCount % 30 === 0) {
            let html = '';
            if (inRun) {
                if (getCassette().mode !== 'rhythm') html += `<div><img src="${this.shipSprite(player.shipId)}" alt=""><span>${esc(player.ship.name)}</span><em>${esc(player.ship.en.split(' ')[0])}</em></div>`;
                for (const g of Arsenal.groups) { const T = armsType(g.kind, g.type); html += `<div>${icon(g.type)}<span>${esc(T.name)} ×${g.size}</span><em>${T.mode === 'manual' ? `KEY ${g.key}` : 'AUTO'}</em></div>`; }
                upgradePool.forEach(u => {
                    if (u.type === 'equip' && player.equipment[u.id] && player.equipment[u.id].equipped) html += `<div>${icon(u.id)}<span>${esc(u.name)}</span><em>LV${player.equipment[u.id].level}</em></div>`;
                });
                for (const t of Mods.ranked()) { const k = Mods.t(t); if (k) html += `<div>${icon('tag_' + t)}<span style="color:${TAGS[t].color}">${TAGS[t].name} ${['', 'I', 'II', 'III'][k]}</span><em>${Mods.count[t]} 件</em></div>`; }
                ['wingman', 'arms_up', 'phase_dodge'].forEach(id => { const n = player.upgrades[id]; if (n) { const u = upgradePool.find(x => x.id === id); html += `<div>${icon(id)}<span>${esc(u.name)}</span><em>LV${n}</em></div>`; } });
            }
            const key = html || '<span class="sp-empty">尚未装配模块</span>';
            if (this._hud.spb !== key) { this._hud.spb = key; E.spBuild.innerHTML = key; }
            const st = inRun ? `<span>DMG</span><b>${player.getStat('damage').toFixed(1)}</b><span>RATE</span><b>${(60 / player.getStat('fireRate')).toFixed(1)}/S</b><span>CRIT</span><b>${Math.round(player.critRate * 100)}%</b><span>KILLS</span><b>${stats.kills}</b>` : '';
            if (this._hud.sps !== st) { this._hud.sps = st; E.spStats.innerHTML = st; }
        }
    }
};

// 原版「弹性 HUD」：受击/获得算力时面板被弹开再回弹
function applyElastic(obj, node) {
    const ph = WORKSHOP.data.physics;
    obj.vx += -obj.x * ph.hp_bounce_force; obj.vy += -obj.y * ph.hp_bounce_force;
    obj.vx *= ph.hp_damping; obj.vy *= ph.hp_damping;
    obj.x += obj.vx; obj.y += obj.vy;
    if (Math.abs(obj.x) < 0.05 && Math.abs(obj.vx) < 0.05) { obj.x = 0; obj.vx = 0; }
    if (Math.abs(obj.y) < 0.05 && Math.abs(obj.vy) < 0.05) { obj.y = 0; obj.vy = 0; }
    const v = (obj.x || obj.y) ? `${obj.x.toFixed(1)}px ${obj.y.toFixed(1)}px` : '';
    if (node._el !== v) { node._el = v; node.style.translate = v; }
}
