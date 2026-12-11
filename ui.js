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

const TECH_META = {
    fireRate: { name: '射击频率', en: 'FIRE RATE', icon: 'burst_core', fmt: v => `+${Math.round(v * 100)}%` },
    damage:   { name: '基础火力', en: 'BASE DAMAGE', icon: 'high_explosive', fmt: v => `+${v}` },
    maxHp:    { name: '装甲韧性', en: 'ARMOR', icon: 'hp_max', fmt: v => `+${v}` }
};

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
            'ws-text', 'ws-status', 'crt', 'panel-l', 'panel-r', 'sp-hi', 'sp-score', 'sp-stage', 'sp-wave', 'sp-wave-label', 'sp-diff', 'sp-build', 'sp-stats'];
        ids.forEach(id => { this.el[id.replace(/-([a-z])/g, (m, c) => c.toUpperCase())] = document.getElementById(id); });
        this.screens = {};
        $$('.screen').forEach(s => { this.screens[s.id.replace('scr-', '')] = s; });

        $$('img[data-icon]').forEach(img => { img.src = iconURL(img.dataset.icon, 2); });
        $$('[data-version]').forEach(n => { n.textContent = GAME_VERSION; });

        // —— 按钮委托 ——
        document.addEventListener('click', e => {
            const t = e.target.closest('[data-action],[data-diff],[data-level],[data-tab],[data-stab],[data-toggle],.seg[data-setting] button');
            if (!t || t.closest('.hud')) return;
            if (t.dataset.diff !== undefined) { selectDifficulty(+t.dataset.diff); return; }
            if (t.dataset.level) { sfx('click'); startGame(t.dataset.level); return; }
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
            case 'debug': sfx('click'); startGame('debug'); break;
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
            b.classList.toggle('locked', i === 3 && unlockedDifficulty < 2);
            b.setAttribute('aria-pressed', i === currentDifficulty);
        });
        const d = DIFF_CONFIG[currentDifficulty];
        this.el.diffDesc.textContent = d.desc;
        this.el.diffDesc.classList.toggle('abyss', currentDifficulty === 3);
        $$('[data-best]').forEach(n => {
            const rec = bestRecords[`${n.dataset.best}@${currentDifficulty}`];
            n.innerHTML = rec ? `${rec.score}<span class="r">${rec.rank}</span>` : '--';
        });
        this.el.modTag.classList.toggle('off', !workshopModded);
        this.el.titleHint.textContent = isTouchDevice ? 'TAP A MISSION' : 'SELECT A MISSION · ENTER';
        if (abyssCleared) this.el.titleHint.textContent = 'ABYSS CLEARED · 传说中的王牌';
    },
    titleNav(dy, dx) {
        if (dx) { let d = currentDifficulty + dx; if (d === 3 && unlockedDifficulty < 2) d = dx > 0 ? 2 : 2; selectDifficulty(Math.max(0, Math.min(3, d))); return; }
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
            this.set(E.bossPhase, 'bp', bossRef.phase === 2 ? 'PHASE 2 · 狂暴' : 'PHASE 1');
            this.cls(E.bossBar, 'bb', 'p2', bossRef.phase === 2);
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

        if (frameCount % 15 === 0) this.cls(E.btnTerminal, 'tm', 'afford', canAffordSomething());

        // 弹性 HUD
        applyElastic(uiOffsets.hp, E.hudHp); applyElastic(uiOffsets.pt, E.hudPt); applyElastic(uiOffsets.skill, sb);
    },

    bumpPT() { const n = this.el.hudPt; n.classList.remove('bump'); void n.offsetWidth; n.classList.add('bump'); },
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

    // ═════════ 暂停 ═════════
    openPause() {
        const cas = getCassette(), d = DIFF_CONFIG[currentDifficulty], w = currentWaveInfo();
        this.el.pauseStats.innerHTML = [
            ['关卡', cas.short, 'cn'], ['难度', d.name, 'cn'], ['进度', w.idx, 'cyan'], ['用时', fmtTime(levelFrames / 60), ''],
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
        if (!currentShopItems.length) h += `<div class="empty">货架已空 · 刷新或等待补货</div>`;
        currentShopItems.forEach((opt, i) => { h += this.cardHTML(opt, i); });
        const rc = refreshCost(), can = player.pt >= rc;
        h += `<div class="refresh-row"><button class="btn ${can ? '' : 'no'}" data-refresh>${icon('refresh')}刷新货架<b class="cost">${rc.toFixed(1)} PT</b></button></div>`;
        h += `<div class="note">锁定的商品刷新时保留。每次交易都会推高市场热度，热度随时间冷却。</div>`;
        return h;
    },
    cardHTML(opt, i) {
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
            if (opt.max >= 999 || opt.id === 'debt_protocol') delta = esc(opt.lv(1));
            else if (lvNow > 0) delta = `<span class="from">${esc(opt.lv(lvNow))}</span> → ${esc(opt.lv(next))}`;
            else delta = esc(opt.lv(next));
        }
        const state = opt.type === 'equip' && lvNow > 0 ? '升级' : (opt.type === 'equip' ? '新模块' : '');
        return `<div class="card r-${opt.rarity}${pinned ? ' pinned' : ''}">
            <div class="card-icon">${icon(opt.id)}</div>
            <div class="card-main">
                <div class="card-top"><b class="card-name">${esc(opt.name)}</b><span class="tag rar">${r.name}</span><span class="tag">${esc(typeTag)}</span>${state ? `<span class="tag">${state}</span>` : ''}</div>
                <div class="card-desc">${esc(opt.desc || '')}</div>
                <div class="card-lv">${pips}<span class="delta">${delta}</span></div>
            </div>
            <div class="card-side">
                <button class="buy ${can ? '' : 'no'}" data-buy="${i}" aria-label="购买 ${esc(opt.name)}">${icon('coin')}<b>${cost.toFixed(1)}</b></button>
                <button class="pin ${pinned ? 'on' : ''}" data-pin="${i}">${pinned ? '已锁定' : '锁定'}</button>
            </div>
        </div>`;
    },

    techHTML() {
        let h = `<div class="sec-head blue"><b>蓝轨超频</b><small>OVERCLOCK</small></div>`;
        for (const key in BLUE_TECH_TIERS) {
            const cfg = BLUE_TECH_TIERS[key], m = TECH_META[key], lv = player.techLevels[key] || 0;
            const isMax = lv >= cfg.values.length, cost = isMax ? 0 : getTechCost(key), can = !isMax && player.pt >= cost;
            let tiers = '<span class="tiers">';
            for (let k = 0; k < cfg.values.length; k++) tiers += `<i class="${k < lv ? 'on' : ''}"></i>`;
            tiers += '</span>';
            const cur = lv > 0 ? m.fmt(cfg.values[lv - 1]) : '+0';
            const delta = isMax ? `<span class="delta">${cur} · 已满级</span>` : `<span class="delta"><span class="from">${cur}</span> → ${m.fmt(cfg.values[lv])}</span>`;
            h += `<div class="tech">
                <div class="card-icon">${icon(m.icon)}</div>
                <div class="card-main"><div class="card-top"><b class="card-name" style="color:var(--c-hi)">${m.name}</b><span class="tag">${m.en}</span></div>
                    <div class="card-lv">${tiers}${delta}</div></div>
                <div class="card-side">${isMax ? '<button class="buy max" disabled><b>MAX</b></button>' : `<button class="buy blue ${can ? '' : 'no'}" data-tech="${key}">${icon('coin')}<b>${cost.toFixed(1)}</b></button>`}</div>
            </div>`;
        }
        h += `<div class="note">蓝轨是稳定成长路线：价格固定，不受市场热度影响。</div>`;
        return h;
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
            <div><span>拾取半径</span><b>${Math.round(player.magnetRadius)}</b></div>
            <div><span>闪避</span><b>${Math.round(Math.min(0.45, (player.upgrades.phase_dodge || 0) * 0.15) * 100)}%</b></div>
        </div>`;
        const ups = upgradePool.filter(u => u.type !== 'equip' && u.id !== 'heal' && (player.upgrades[u.id] || 0) > 0);
        if (ups.length) h += `<div class="chips">${ups.map(u => `<span>${icon(u.id)}${esc(u.name)}<em>${player.upgrades[u.id]}</em></span>`).join('')}</div>`;
        return h;
    },

    // ═════════ 结算 ═════════
    showResults(r) {
        const E = this.el;
        E.results.className = 'results' + (r.victory ? '' : ' fail') + (r.abyss ? ' abyss' : '');
        E.resKicker.textContent = r.kicker; E.resTitle.textContent = r.title; E.resStage.textContent = r.stage;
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
                upgradePool.forEach(u => {
                    if (u.type === 'equip' && player.equipment[u.id] && player.equipment[u.id].equipped) html += `<div>${icon(u.id)}<span>${esc(u.name)}</span><em>LV${player.equipment[u.id].level}</em></div>`;
                });
                ['wingman', 'aoe', 'afterburn', 'phase_dodge'].forEach(id => { const n = player.upgrades[id]; if (n) { const u = upgradePool.find(x => x.id === id); html += `<div>${icon(id)}<span>${esc(u.name)}</span><em>LV${n}</em></div>`; } });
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
