// === modules.js ===
// 战术芯片：每枚芯片只写清自己的机制，搭配靠机制之间的互动自然形成，界面上不显示任何流派 / 套装。
// 内部标签只用于暗中加权：黑市与「补给协议」更常给出和已有装备相关的芯片。
// 战役每隔一次休整、无尽模式每 100 秒弹出「补给协议」三选一。
// 运行时钩子集中在 Mods：dmgIn（敌机受伤）/ onHit（主炮命中）/ onKill / onGraze / onHurt / onSkill / onRest / tick。

const TAG_ORDER = ['CRIT', 'BARRAGE', 'BLAST', 'SHOCK', 'BURN', 'SWARM', 'ORDN', 'GRAZE', 'BULWARK', 'OVER', 'GREED'];
// 内部主题标签：只决定芯片配色与暗中加权，不在界面上显示
const TAGS = {
    CRIT:    { color: '#ff6b8b', lo: '#b0123a', hi: '#ffc2cf' },
    BARRAGE: { color: '#d8f4ff', lo: '#4a7c99', hi: '#ffffff' },
    BLAST:   { color: '#ff9a3c', lo: '#a3420a', hi: '#ffd2a0' },
    SHOCK:   { color: '#6fb7ff', lo: '#1d4f9c', hi: '#d2e8ff' },
    BURN:    { color: '#ff5a36', lo: '#8a1c06', hi: '#ffb19c' },
    SWARM:   { color: '#ffd23f', lo: '#a36d00', hi: '#fff3b0' },
    ORDN:    { color: '#e05cff', lo: '#7a1a99', hi: '#f3c2ff' },
    GRAZE:   { color: '#a99bff', lo: '#4c3aa8', hi: '#ddd6ff' },
    BULWARK: { color: '#d1b07a', lo: '#6e5326', hi: '#f2e2c2' },
    OVER:    { color: '#00e5ff', lo: '#00657a', hi: '#a8f7ff' },
    GREED:   { color: '#3dff8a', lo: '#11a35a', hi: '#b8ffd6' }
};

// 原有商品的内部标签（暗中加权用）
const ITEM_TAGS = {
    high_explosive: ['BARRAGE', 'BLAST'], burst_core: ['BARRAGE'], spread: ['BARRAGE'], pierce: ['BARRAGE'], homing: ['BARRAGE'],
    pulse: ['BARRAGE', 'CRIT'], laser: ['BARRAGE', 'SHOCK'], afterburn: ['BURN', 'BLAST'], aoe: ['BLAST'], proto2: ['BLAST'],
    crit_rate: ['CRIT'], crit_dmg: ['CRIT'], rapid_charge: ['OVER'], phase_dodge: ['GRAZE', 'BULWARK'], wingman: ['SWARM'],
    arms_up: ['ORDN'], magnet: ['GREED'], heal_up: ['BULWARK'], shield_gen: ['BULWARK'], skill_duration: ['OVER'], skill_cd: ['OVER']
};

// 前置条件（缺少对应武装时不会出现在黑市 / 补给协议里）
// 「大型敌机」：基础血量 ≥ 150（按图鉴数值判定，不受难度与关卡血量倍率影响）
function bigFoe(e) { if (!e) return false; const def = WORKSHOP.data.enemies[e.typeKey]; return def ? def.hp >= 150 : e.maxHp >= 150; }
const OWN = id => !!player && (player.upgrades[id] || 0) > 0;
const LO = k => (player && player.loadout && player.loadout[k]) || [];
// 会造成伤害的僚机（DS-1 护盾 / MR-5 维修 / SH-3 诱饵不输出）
const WING_HITTERS = ['as1', 'gt2', 'lz4', 'mn6', 'sn8', 'ob3', 'fl2', 'pnam', 'em5'];
const REQ = {
    manual: () => Arsenal.manual.length > 0,
    // 副武器：TM-1 时滞不造成伤害，不算
    sub: () => !!player && LO('subweapon').some(t => t !== 'tm1'),
    wing: () => !!player && (LO('wingman').length > 0 || OWN('p_hive')),
    wingDmg: () => !!player && (LO('wingman').some(t => WING_HITTERS.includes(t)) || OWN('p_hive')),
    // 电弧来源：电弧炮 / 雷暴 TS-7 / 静默 EM-5 / 自带电弧的芯片
    arcSrc: () => !!player && (player.loadout.primary === 'arc' || LO('subweapon').includes('ts7') || LO('wingman').includes('em5') ||
        ['p_arcround', 'p_staticfield', 'p_stormcall'].some(OWN)),
    // 爆炸来源：爆炸类副武器 / 僚机 / 主炮 / 模块，或会自己引发爆炸的芯片
    blastSrc: () => !!player && (LO('subweapon').some(t => ['avenger', 'asr', 'cb5', 'flk', 'gw9', 'orb'].includes(t)) ||
        LO('wingman').some(t => t === 'mn6' || t === 'pnam') || player.loadout.primary === 'charge' || player.eq('aoe') > 0 || player.eq('proto2') > 0 ||
        ['p_detonate', 'p_chain', 'p_pyre', 'p_ionburst', 'p_reactive', 'p_nova', 'p_cluster'].some(OWN)),
    // 爆炸范围：再加上 AS-1 蜂刺的撞击溅射
    blastR: () => REQ.blastSrc() || LO('wingman').includes('as1'),
    // 射速类：激光按固定节拍输出，只有侧翼 / 扇面子弹或浮游炮吃射速
    rateUse: () => !!player && (!player.eq('laser') || ['p_sidearm', 'p_fanfire', 'p_hive'].some(OWN) || LO('wingman').includes('gt2')),
    as1: () => !!player && (player.loadout.wingman || []).includes('as1'),
    blastArms: () => !!player && (player.loadout.subweapon || []).some(t => ['avenger', 'asr', 'cb5'].includes(t)),
    graze: () => Mods.grazeGain() > 0,
    // 能让敌机进入燃烧状态的来源：凝固汽油 / 铝热剂 / 喷火器 / 炎蝶 / 余烬
    // 余烬只由子弹命中（或电弧炮 / 喷火器）点燃：开着激光时只有侧翼 / 扇面子弹能触发
    burnSrc: () => !!player && (OWN('p_napalm') || (OWN('p_thermite') && REQ.sub()) ||
        player.loadout.primary === 'flame' || LO('wingman').includes('fl2') ||
        (player.eq('afterburn') > 0 && (!player.eq('laser') || OWN('p_sidearm') || OWN('p_fanfire')))),
    // 护甲来源：当前有护甲、机体自带、复合装甲、纳米编织
    armor: () => !!player && (player.armor > 0 || !!player.ship.startArmor || !!player.ship.restArmor || (player.upgrades.p_plating || 0) > 0 || (player.upgrades.p_nanoweave || 0) > 0),
    // 跳弹只对主炮子弹生效：激光模块开启时，只有侧翼 / 扇面子弹还能弹射
    bullets: () => !!player && (!player.eq('laser') || OWN('p_sidearm') || OWN('p_fanfire'))
};

// 战术芯片：r = 9×9 像素图标（# 主色 + 高光 - 暗部 o 副色）
const PERK_CAP = {};   // 芯片内建等级上限（PERKS 定义后填入）
const PERKS = [
    // —— 暴击 ——
    { id: 'p_execute', name: '处决协议', rarity: 'R', tags: ['CRIT'], max: 3, prices: [3, 5, 7], desc: '对耐久低于 30% 的敌机伤害提升（含 Boss）。', lv: n => `斩杀伤害 +${n * 20}%`,
      r: ['.#######.', '.#+++++#.', '..#+++#..', '...#+#...', '....#....', '.........', '.o.....o.', '.oo...oo.', '..ooooo..'] },
    { id: 'p_weakpoint', name: '弱点标记', rarity: 'R', tags: ['CRIT', 'SWARM'], max: 3, prices: [3, 4.5, 6], desc: '暴击会标记目标 2 秒，被标记的敌机受到所有来源的伤害提升。', lv: n => `易伤 +${5 + n * 5}%`,
      r: ['...o.o...', '..#...#..', '.#.....#.', 'o...+...o', '...+++...', 'o...+...o', '.#.....#.', '..#...#..', '...o.o...'] },
    { id: 'p_lethal', name: '致命节拍', rarity: 'E', tags: ['CRIT', 'BARRAGE'], max: 2, prices: [5, 8], desc: '主炮每隔几次攻击必定暴击，且这一次伤害 ×1.5（喷火、激光按每跳伤害计）。', lv: n => `每 ${[0, 8, 5][n]} 次必暴`,
      r: ['.........', '....#....', '....#....', '...#+#...', '####.#.##', '......#..', '......#..', '..o.o.o..', '.........'] },
    { id: 'p_overcrit', name: '超载暴击', rarity: 'L', tags: ['CRIT', 'OVER'], max: 1, prices: [9], desc: '超载期间暴击伤害 +100%；平时暴击击杀回充 1 点超载能量。', lv: () => '超载暴伤 +100%',
      r: ['...+#....', '..+#.....', '.+#####..', '...##....', '..##.o.o.', '.##...o..', '.#...o.o.', '.........', '.........'] },
    { id: 'p_fatal', name: '致命一击', rarity: 'E', tags: ['CRIT'], max: 2, prices: [5, 8], desc: '暴击时有几率打出致命一击，这一击的伤害再翻倍（任何来源都算）。', lv: n => `几率 ${[0, 12, 20][n]}%`,
      r: ['..#####..', '.#+++++#.', '#++#+#++#', '#+o#+#o+#', '#+++++++#', '.#+#+#+#.', '..#-#-#..', '..o...o..', '.o.....o.'] },
    // —— 弹幕 ——
    { id: 'p_sidearm', name: '侧翼速射', rarity: 'R', tags: ['BARRAGE'], max: 3, prices: [3, 5, 7], desc: '主炮每隔几轮齐射，从两翼追加 2 发斜向子弹。', lv: n => `每 ${[0, 3, 3, 2][n]} 轮 · ${[0, 60, 75, 75][n]}% 伤害`,
      r: ['+.......+', '.#.....#.', '..#.+.#..', '...#+#...', '....#....', '..o###o..', '.o.#-#.o.', '...-.-...', '.........'] },
    { id: 'p_ricochet', name: '跳弹', rarity: 'E', tags: ['BARRAGE', 'CRIT'], max: 2, prices: [5, 8], req: REQ.bullets, desc: '主炮子弹命中后有几率弹向附近敌机（60% 伤害）。', lv: n => `弹射 ${[0, 25, 40][n]}%`,
      r: ['.......#+', '......#..', '.....#...', 'o...#....', '.o.#.....', '..#o.....', '.#..o....', '#....o...', '......o..'] },
    { id: 'p_hollow', name: '空尖弹', rarity: 'C', tags: ['BARRAGE'], max: 3, prices: [2, 3.5, 5], desc: '主炮伤害提升，弹体变大。', lv: n => `伤害 +${n * 8}% · 弹体 +${n * 10}%`,
      r: ['...+#+...', '..+#.#-..', '..#...#..', '..#...#..', '..#####..', '..#+++#..', '..#+++#..', '..#####..', '...---...'] },
    { id: 'p_spin', name: '旋转枪管', rarity: 'E', tags: ['BARRAGE', 'OVER'], max: 2, prices: [4, 7], req: REQ.rateUse, desc: '持续作战时射速逐渐提升，5 秒达到最大；受击后重置。', lv: n => `射速最高 +${[0, 20, 35][n]}%`,
      r: ['..#####..', '.#+.#.+#.', '#..+#+..#', '#.##o##.#', '#+#ooo#+#', '#.##o##.#', '#..+#+..#', '.#+.#.+#.', '..#####..'] },
    { id: 'p_fanfire', name: '扇面齐射', rarity: 'E', tags: ['BARRAGE'], max: 2, prices: [5, 8], desc: '主炮每 8 轮齐射，额外向前方泼出一排扇形弹（每发 60% 伤害）。', lv: n => `${[0, 6, 10][n]} 发扇形弹`,
      r: ['o...o...o', '.#..#..#.', '..#.#.#..', '...###...', '....#....', '...+#-...', '..+###-..', '..#####..', '.........'] },
    // —— 爆破 ——
    { id: 'p_detonate', name: '殉爆', rarity: 'R', tags: ['BLAST'], max: 3, prices: [3, 5, 7], desc: '击毁敌机时有几率爆炸，波及周围敌机（主炮 ×3）。', lv: n => `殉爆几率 ${10 + n * 10}%`,
      r: ['#...+...#', '.#..#..#.', '..#+++#..', '.+++o+++.', '#+oo#oo+#', '.+++o+++.', '..#+++#..', '.#..#..#.', '#...-...#'] },
    { id: 'p_shrapnel', name: '破片扩散', rarity: 'C', tags: ['BLAST'], max: 3, prices: [2, 3, 4.5], req: REQ.blastR, desc: '所有爆炸范围扩大；Lv.3 起爆炸会清除范围内的敌弹。', lv: n => `爆炸范围 +${n * 12}%${n >= 3 ? ' · 清除敌弹' : ''}`,
      r: ['+...#...+', '.-.....-.', '...###...', '#.#+++#.#', '..#+o+#..', '#.#+++#.#', '...###...', '.-.....-.', '+...#...+'] },
    { id: 'p_demolition', name: '爆破专家', rarity: 'E', tags: ['BLAST', 'ORDN'], max: 3, prices: [4, 6, 8], req: REQ.blastSrc, desc: '爆炸类伤害提升：爆裂、导弹、火箭、核爆、坍缩、殉爆。', lv: n => `爆炸伤害 +${n * 15}%`,
      r: ['......o..', '.....o.o.', '....#....', '..#####..', '.#+++++#.', '.#++++-#.', '.#+++--#.', '.#-----#.', '..#####..'] },
    { id: 'p_cluster', name: '集束弹头', rarity: 'E', tags: ['BLAST', 'ORDN'], max: 2, prices: [5, 8], req: REQ.blastArms, desc: '导弹、火箭与集束炸弹爆炸时抛出子弹头（每枚 35% 伤害）。需要这三类副武器之一。', lv: n => `子弹头 ×${n + 1}`,
      r: ['....+....', '...+#-...', '...###...', '...###...', '..o.#.o..', '.o..#..o.', 'o...o...o', '..o...o..', '.........'] },
    { id: 'p_chain', name: '连环爆破', rarity: 'L', tags: ['BLAST'], max: 1, prices: [9], desc: '每击毁 6 架敌机，在最后一架的位置引发一次大爆炸（主炮 ×6），并清除范围内的敌弹。', lv: () => '每 6 次击毁',
      r: ['#.......#', '.#+#.#+#.', '.+o+.+o+.', '.#+#.#+#.', '....#....', '..#+o+#..', '..+ooo+..', '..#+o+#..', '...#.#...'] },
    // —— 雷电 ——
    { id: 'p_arcround', name: '电弧弹头', rarity: 'R', tags: ['SHOCK'], max: 3, prices: [3, 5, 7], desc: '主炮命中时有几率放出电弧（主炮 ×1.2，跳跃 2 次）。', lv: n => `触发 ${4 + n * 3}%`,
      r: ['....+....', '...+#-...', '...#o#...', '...#o#...', '..o#o#...', '.o.###.o.', 'o...#...o', '...o.o...', '..o...o..'] },
    { id: 'p_capacitor', name: '电容阵列', rarity: 'E', tags: ['SHOCK', 'ORDN'], max: 2, prices: [5, 8], req: REQ.arcSrc, desc: '所有电弧（含雷暴 TS-7）伤害提升，跳跃次数增加；Lv.2 起电弧会击碎目标周围的敌弹。', lv: n => `电弧 +${n * 30}% · 跳跃 +${n}${n >= 2 ? ' · 击碎敌弹' : ''}`,
      r: ['.#.#.#.#.', '#########', '#+++++++#', '#+#+#+#+#', '#+#+#+#+#', '#+++++++#', '#########', '..o...o..', '..o...o..'] },
    { id: 'p_staticfield', name: '静电力场', rarity: 'R', tags: ['SHOCK', 'BULWARK'], max: 3, prices: [3, 5, 7], desc: '每 0.75 秒电击机体附近的敌机，并击落 1 发敌弹。', lv: n => `电击 ${n} 个目标`,
      r: ['..o...o..', '.o.###.o.', '..#+++#..', '.#+#+#+#.', 'o#++o++#o', '.#+#+#+#.', '..#+++#..', '.o.###.o.', '..o...o..'] },
    { id: 'p_stormcall', name: '风暴召唤', rarity: 'L', tags: ['SHOCK', 'OVER'], max: 1, prices: [9], desc: '超载期间每 0.5 秒召唤落雷打击敌机（主炮 ×4）。', lv: () => '落雷 2 次/秒',
      r: ['.-#####-.', '-#+++++#-', '.-#####-.', '....#....', '...#.....', '....#....', '.....#...', '..o.#.o..', '.o.ooo.o.'] },
    { id: 'p_conductor', name: '导电涂层', rarity: 'C', tags: ['SHOCK', 'CRIT'], max: 3, prices: [2, 3, 4.5], desc: '暴击率提升；所有电弧都可以暴击。', lv: n => `暴击率 +${n * 3}%`,
      r: ['....#....', '...#+#...', '..#+o+#..', '...#o#...', '...#o#...', '...#o#...', '..##o##..', '.#+++++#.', '.#######.'] },
    { id: 'p_ionburst', name: '离子爆裂', rarity: 'R', tags: ['SHOCK', 'BLAST'], max: 2, prices: [4, 6], req: REQ.arcSrc, desc: '被电弧击毁的敌机发生离子爆炸（主炮 ×2）。', lv: n => `爆炸半径 ${30 + n * 10}`,
      r: ['o...#...o', '.o..#..o.', '..o+#+o..', '...#+#...', '####o####', '...#+#...', '..o+#+o..', '.o..#..o.', 'o...#...o'] },
    { id: 'p_fork', name: '分叉闪电', rarity: 'E', tags: ['SHOCK'], max: 2, prices: [5, 8], req: REQ.arcSrc, desc: '被电弧击毁的敌机会再放出一道电弧（主炮 ×0.9），分叉出的电弧也能继续分叉。', lv: n => `最多分叉 ${n} 层`,
      r: ['....#....', '...##....', '..##.....', '.#####...', '...#.#...', '..#...#..', '.o.....o.', 'o.......o', '.........'] },
    // —— 灼烧 ——
    { id: 'p_napalm', name: '凝固汽油', rarity: 'R', tags: ['BURN'], max: 3, prices: [3, 5, 7], desc: '主炮命中点燃敌机，持续造成伤害（不叠加，刷新时长）；所有燃烧伤害提升。', lv: n => `每秒 主炮 ×${[0, 0.25, 0.4, 0.55][n]} · 燃烧 +${n * 10}% · ${n >= 3 ? 4 : 3} 秒`,
      r: ['....#....', '...#+....', '...#+#...', '..#+o+#..', '..#ooo#..', '.#+ooo+#.', '.#++o++#.', '..#####..', '...---...'] },
    { id: 'p_wildfire', name: '野火蔓延', rarity: 'E', tags: ['BURN', 'BLAST'], max: 2, prices: [5, 8], req: REQ.burnSrc, desc: '燃烧中的敌机死亡时，火焰蔓延到附近敌机。', lv: n => `蔓延 ${n + 1} 个`,
      r: ['.#.....#.', '#+#...#+#', '#o#.#.#o#', '.#.#+#.#.', '...#o#...', '..#ooo#..', '.#+o+o+#.', '..#####..', '.........'] },
    { id: 'p_incinerate', name: '焚化炉', rarity: 'R', tags: ['BURN', 'CRIT'], max: 3, prices: [3, 4.5, 6], req: REQ.burnSrc, desc: '对燃烧中的敌机伤害提升。', lv: n => `伤害 +${n * 12}%`,
      r: ['.#######.', '#-------#', '#-.o.o.-#', '#..ooo..#', '#.o#o#o.#', '#.##+##.#', '#-------#', '#########', '.#.....#.'] },
    { id: 'p_thermite', name: '铝热剂', rarity: 'E', tags: ['BURN', 'ORDN'], max: 2, prices: [4, 7], req: REQ.sub, desc: '副武器命中会点燃敌机；所有燃烧伤害提升。需要副武器。', lv: n => `燃烧伤害 +${n * 25}%`,
      r: ['...o.o...', '..o.o.o..', '...ooo...', '..#####..', '.#+++++#.', '.#+---+#.', '.#+---+#.', '.#+++++#.', '..#####..'] },
    { id: 'p_flashpoint', name: '燃点', rarity: 'C', tags: ['BURN', 'OVER'], max: 3, prices: [2, 3, 4], req: REQ.burnSrc, desc: '燃烧中的敌机被击毁时回充超载能量。', lv: n => `每次 +${n} 能量`,
      r: ['....#....', '...#+#...', '..#+o+#..', '..#ooo#..', '...#o#...', '.........', '.o#####o.', '.#+++++#.', '.#######.'] },
    { id: 'p_heatsink', name: '热能回收', rarity: 'R', tags: ['BURN', 'GREED'], max: 2, prices: [3, 5], req: REQ.burnSrc, desc: '燃烧中的敌机被击毁时掉落更多算力。', lv: n => `算力 +${n * 15}%`,
      r: ['...#.#...', '..#.#.#..', '...#.#...', '....o....', '...ooo...', '..oo+oo..', '.ooo+ooo.', '..ooooo..', '...ooo...'] },
    { id: 'p_pyre', name: '火葬', rarity: 'E', tags: ['BURN', 'BLAST'], max: 2, prices: [4, 7], req: REQ.burnSrc, desc: '燃烧中的敌机死亡时发生火焰爆炸，伤害取决于它身上的火势。', lv: n => `爆炸半径 ${[0, 36, 50][n]}`,
      r: ['o...#...o', '...#+#...', '..#+#+#..', '.#+o#o+#.', '.#ooooo#.', '#+ooooo+#', '.#+ooo+#.', '..#####..', 'o.......o'] },
    // —— 蜂群 ——
    { id: 'p_hive', name: '蜂巢扩编', rarity: 'E', tags: ['SWARM'], max: 2, prices: [6, 10], desc: '额外部署浮游炮 GT-2（不占挂点，跟随主炮射击）；Lv.2 起浮游炮子弹穿透 1 次。', lv: n => `浮游炮 +${n}${n >= 2 ? ' · 穿透' : ''}`,
      r: ['..#.#.#..', '.#+#+#+#.', '#+o#o#o+#', '.#+#+#+#.', '#+o#o#o+#', '.#+#+#+#.', '..#.#.#..', '.........', '.........'] },
    { id: 'p_relay', name: '中继火控', rarity: 'R', tags: ['SWARM'], max: 3, prices: [3, 5, 7], req: REQ.wingDmg, desc: '全部僚机伤害提升。', lv: n => `僚机伤害 +${n * 15}%`,
      r: ['....o....', '...o.o...', '..o.#.o..', '....#....', '...#+#...', '..#+++#..', '.#.#+#.#.', '#..#.#..#', '...#.#...'] },
    { id: 'p_recycle', name: '蜂刺回收', rarity: 'R', tags: ['SWARM', 'BLAST'], max: 2, prices: [3, 5], req: REQ.as1, desc: 'AS-1 蜂刺重新部署更快，撞击溅射更大。需要 AS-1。', lv: n => `部署 -${n * 30}% · 溅射 +${n * 30}%`,
      r: ['..####...', '.#....#..', '#..+#..#.', '#.+#+#.##', '#..#+#..#', '##.#+#.#.', '.#..#...#', '..#....#.', '...####..'] },
    { id: 'p_escort', name: '护卫阵列', rarity: 'R', tags: ['SWARM', 'BULWARK'], max: 2, prices: [3, 5], req: REQ.wing, desc: '每架僚机为机体提供减伤（最多计 4 架）。', lv: n => `每架 -${[0, 3, 5][n]}%`,
      r: ['#.......#', '+#.....#+', '.........', '...ooo...', '..o###o..', '..o#+#o..', '...o#o...', '+#.....#+', '#.......#'] },
    { id: 'p_swarmlink', name: '蜂群意识', rarity: 'C', tags: ['SWARM', 'OVER'], max: 3, prices: [2, 3, 4], req: REQ.wingDmg, desc: '僚机击毁敌机时回充超载能量。', lv: n => `每次 +${(n * 0.5).toFixed(1)} 能量`,
      r: ['.#.....#.', '#+#...#+#', '.#..o..#.', '...ooo...', '..o.o.o..', '...ooo...', '.#..o..#.', '#+#...#+#', '.#.....#.'] },
    // —— 军械 ——
    { id: 'p_autoloader', name: '自动装填', rarity: 'R', tags: ['ORDN'], max: 3, prices: [3, 5, 7], req: REQ.manual, desc: '手动武装冷却缩短；Lv.3 起发射消耗 -25%。', lv: n => `冷却 -${n * 8}%${n >= 3 ? ' · 消耗 -25%' : ''}`,
      r: ['..#####..', '.#.....#.', '#..+#+..#', '#.+#.#+.#', '#.#.o.#.#', '#.+#.#+.#', '#..+#+..#', '.#.....#.', '..#####..'] },
    { id: 'p_twinlink', name: '双联击发', rarity: 'L', tags: ['ORDN'], max: 1, prices: [10], req: REQ.manual, desc: '手动武装发射时 30% 几率免费追加一轮齐射。', lv: () => '追加齐射 30%',
      r: ['.+#...+#.', '.##...##.', '.##...##.', '.##...##.', '.##...##.', '.##-o-##.', '.-o...o-.', '..o...o..', '.o.o.o.o.'] },
    { id: 'p_salvage', name: '弹药回收', rarity: 'R', tags: ['ORDN', 'GREED'], max: 2, prices: [3, 5], req: REQ.manual, desc: '击毁精英或大型敌机时，所有手动武装冷却缩短。', lv: n => `冷却 -${n + 1} 秒`,
      r: ['.#######.', '#+++++++#', '#+#.#.#+#', '#+.#.#.+#', '#+#.#.#+#', '#+++++++#', '.#######.', '...o.o...', '..o...o..'] },
    { id: 'p_heavyammo', name: '重型弹药', rarity: 'C', tags: ['ORDN'], max: 3, prices: [2, 3.5, 5], req: REQ.sub, desc: '副武器伤害提升，速射机枪射速提升。', lv: n => `副武器 +${n * 12}% · 机枪射速 +${n * 10}%`,
      r: ['..+#+....', '..###....', '..###.+#+', '..###.###', '..###.###', '.o###o###', '.ooooo###', '......ooo', '.........'] },
    // —— 擦弹 ——
    { id: 'p_grazesense', name: '擦弹感应', rarity: 'R', tags: ['GRAZE', 'OVER'], max: 2, prices: [3, 5], desc: '任何机体都能擦弹充能；擦弹充能提升。', lv: n => `擦弹半径 ${[0, 20, 24][n]}（自带擦弹 +${n * 4}） · 充能 +${(n * 0.25).toFixed(2)}`,
      r: ['o.......o', '.o..+..o.', '...+#-...', '..+###-..', '.+#####-.', '..-###-..', '...-#-...', '.o.....o.', 'o.......o'] },
    { id: 'p_adrenaline', name: '肾上腺素', rarity: 'E', tags: ['GRAZE', 'CRIT'], max: 2, prices: [4, 7], req: REQ.graze, desc: '擦弹后 2 秒内主炮伤害提升，最多叠加 5 层。', lv: n => `每层 +${[0, 6, 9][n]}%`,
      r: ['.##...##.', '#++#.#++#', '#+o###o+#', '#+#####+#', '.#######.', '..#####..', '...###...', '....#....', '.........'] },
    { id: 'p_reflect', name: '相位折射', rarity: 'E', tags: ['GRAZE', 'BULWARK'], max: 2, prices: [5, 8], req: REQ.graze, desc: '擦弹时有几率把敌弹折射回去（主炮 ×2，可穿透）。', lv: n => `折射 ${[0, 15, 25][n]}%`,
      r: ['o.......#', '.o.....#.', '..o...#..', '...o.#...', '....#....', '...#+#...', '..#+++#..', '.#+++++#.', '#########'] },
    { id: 'p_goldgraze', name: '淘金者', rarity: 'R', tags: ['GRAZE', 'GREED'], max: 2, prices: [3, 5], req: REQ.graze, desc: '擦弹时有几率掉落算力碎片。', lv: n => `掉落 ${[0, 25, 40][n]}%`,
      r: ['o.......o', '.o.....o.', '...+#-...', '..+#o#-..', '.+#ooo#-.', '..-#o#-..', '...-#-...', '.o.....o.', 'o.......o'] },
    { id: 'p_slipstream', name: '滑流', rarity: 'C', tags: ['GRAZE'], max: 3, prices: [2, 3, 4], desc: '移动速度提升；精确移动时判定点更小。', lv: n => `速度 +${n * 6}% · 判定 -${n * 8}%`,
      r: ['.........', '..++++#..', '.......#.', '.+++++++#', '.......#.', '..++++#..', '.........', '.o.o.o.o.', '.........'] },
    { id: 'p_afterimage', name: '残影', rarity: 'R', tags: ['GRAZE', 'BULWARK'], max: 2, prices: [3, 5], desc: '受击后的无敌时间延长。', lv: n => `无敌 +${(n * 0.4).toFixed(1)} 秒`,
      r: ['...o.#...', '..o.#+#..', '.o.#+++#.', 'o.#+++++#', '..#+#+#+#', '.o.#.#.#.', 'o.......#', '.........', '.........'] },
    { id: 'p_siphon', name: '汲能涂层', rarity: 'R', tags: ['GRAZE', 'BULWARK'], max: 2, prices: [3, 5], req: REQ.graze, desc: '擦弹时修复机体。需要擦弹能力。', lv: n => `每秒最多 +${[0, 1, 1.5][n]}`,
      r: ['o.......o', '.o.....o.', '...#.#...', '..#+#+#..', '..#+++#..', '...#+#...', '....#....', '.o.....o.', 'o.......o'] },
    { id: 'p_phase', name: '相位脉冲', rarity: 'E', tags: ['GRAZE'], max: 1, prices: [7], req: REQ.graze, desc: '每擦弹 20 次释放一次相位脉冲：清除周围敌弹，并获得 1 秒无敌。需要擦弹能力。', lv: () => '每 20 次擦弹',
      r: ['..#####..', '.#.....#.', '#..+++..#', '#.+ooo+.#', '#.+ooo+.#', '#.+ooo+.#', '#..+++..#', '.#.....#.', '..#####..'] },
    // —— 装甲 ——
    { id: 'p_plating', name: '复合装甲', rarity: 'C', tags: ['BULWARK'], max: 3, prices: [2, 3.5, 5], desc: '护甲上限提升；每次休整获得护甲。', lv: n => `上限 +${n * 25} · 休整 +${n * 15}`,
      r: ['#########', '#+++#+++#', '#+--#+--#', '#########', '#+--#+--#', '#+--#+--#', '.#######.', '..#####..', '...###...'] },
    { id: 'p_reactive', name: '反应装甲', rarity: 'R', tags: ['BULWARK', 'BLAST'], max: 2, prices: [4, 6], req: REQ.armor, desc: '护甲受击时引发爆炸并清除周围敌弹。', lv: n => `爆炸 主炮 ×${[0, 3, 5][n]}`,
      r: ['o..ooo..o', '.#######.', '.#+++++#.', 'o#+-o-+#o', '.#+ooo+#.', 'o#+-o-+#o', '.#+++++#.', '..#####..', 'o...#...o'] },
    { id: 'p_nanoweave', name: '纳米编织', rarity: 'E', tags: ['BULWARK'], max: 3, prices: [4, 6, 8], desc: '脱战 3 秒后持续修复护甲（最多修到护甲上限的一半）。', lv: n => `每秒 +${n + 1} 护甲`,
      r: ['#.#.#.#.#', '.#.#.#.#.', '#.#o#.#.#', '.#ooo#.#.', '#.#o#.#.#', '.#.#.#o#.', '#.#.#ooo#', '.#.#.#o#.', '#.#.#.#.#'] },
    { id: 'p_fortress', name: '堡垒火力', rarity: 'R', tags: ['BULWARK', 'BARRAGE'], max: 3, prices: [3, 5, 7], req: REQ.armor, desc: '拥有护甲时主炮伤害提升。', lv: n => `伤害 +${[0, 8, 14, 20][n]}%`,
      r: ['#.#.#.#.#', '#########', '#+++o+++#', '#++ooo++#', '#+++o+++#', '#++++++-#', '#+++++--#', '#########', '.........'] },
    { id: 'p_undying', name: '不屈', rarity: 'L', tags: ['BULWARK'], max: 1, prices: [9], desc: '受到致命伤害时保留 1 点耐久并短暂无敌。触发后要等下一次休整才会重新充能。', lv: () => '每次休整 1 次',
      r: ['.#######.', '#+++++++#', '#++oo+++#', '#+++o+++#', '#+++o+++#', '.#++o++#.', '.#+ooo+#.', '..#+++#..', '...###...'] },
    // —— 超载 ——
    { id: 'p_overflow', name: '能量回流', rarity: 'R', tags: ['OVER'], max: 3, prices: [3, 5, 7], desc: '超载结束时返还部分能量。', lv: n => `返还 ${5 + n * 10}%`,
      r: ['..#####..', '.#.....#.', '#.+++++.#', '#.+ooo+.#', '#.+ooo+.#', '#.+ooo+.#', '#.+++++.#', '.#.....#.', '..##o##..'] },
    { id: 'p_nova', name: '超载新星', rarity: 'E', tags: ['OVER', 'BLAST'], max: 2, prices: [5, 8], desc: '释放超载时对全屏敌机造成伤害。', lv: n => `主炮 ×${[0, 6, 9][n]}`,
      r: ['o...#...o', '..o.#.o..', '...+#+...', '.o+###+o.', '###ooo###', '.o+###+o.', '...+#+...', '..o.#.o..', 'o...#...o'] },
    { id: 'p_battery', name: '储能电池', rarity: 'C', tags: ['OVER'], max: 3, prices: [2, 3, 4], desc: '能量补给与自然充能提升。', lv: n => `补给 +${n * 40}% · 自然 +${n * 25}%`,
      r: ['...###...', '.#######.', '.#+++++#.', '.#+---+#.', '.#ooooo#.', '.#ooooo#.', '.#ooooo#.', '.#ooooo#.', '.#######.'] },
    { id: 'p_surge', name: '浪涌协议', rarity: 'E', tags: ['OVER', 'ORDN'], max: 2, prices: [4, 7], req: REQ.manual, desc: '超载期间手动武装冷却加快。', lv: n => `冷却速度 ×${n + 1}`,
      r: ['....#....', '...#+#...', '..#+o+#..', '.#+ooo+#.', '#########', '...ooo...', '..ooooo..', '.ooooooo.', '.........'] },
    // —— 贪婪 ——
    { id: 'p_interest', name: '复利', rarity: 'R', tags: ['GREED'], max: 3, prices: [3, 5, 7], desc: '每次休整获得当前算力 8% 的利息。', lv: n => `利息上限 ${[0, 2, 3, 4][n]} PT`,
      r: ['....#....', '..#####..', '.#+.#....', '..###....', '....##...', '....#.#..', '.#####...', '...#.....', '.........'] },
    { id: 'p_bounty', name: '赏金猎人', rarity: 'E', tags: ['GREED', 'CRIT'], max: 2, prices: [4, 7], desc: '精英与大型敌机掉落的算力提升。', lv: n => `算力 +${n * 35}%`,
      r: ['.#######.', '#+++++++#', '#+o...o+#', '#+.o.o.+#', '#+..o..+#', '#+.o.o.+#', '#+o...o+#', '#+++++++#', '.#######.'] },
    { id: 'p_haggle', name: '讨价还价', rarity: 'R', tags: ['GREED'], max: 2, prices: [4, 7], desc: '黑市商品价格降低；Lv.2 起每次休整免费刷新 1 次货架。', lv: n => `价格 -${n * 8}%${n >= 2 ? ' · 免费刷新' : ''}`,
      r: ['....#####', '...#+++#.', '..#+o+#..', '.#+++#...', '#+++#....', '.#+#.....', '..#......', '.........', '.........'] },
    { id: 'p_combo', name: '连击银行', rarity: 'R', tags: ['GREED', 'BARRAGE'], max: 2, prices: [3, 5], desc: '连击奖励提升，连击窗口延长。', lv: n => `奖励 +${n * 40}% · 窗口 +${(n * 0.5).toFixed(1)}s`,
      r: ['.........', '.#.#.#.#.', '.#.#.#.#.', '.#.#.#.##', '.#.#.####', '.#.######', '.########', '.o.o.o.o.', '.........'] }
];

// 芯片图标按稀有度着色（内部分类只用于出货权重，不在界面上体现）
const RARITY_INK = {
    C: { color: PAL.n5, hi: PAL.W, lo: PAL.n3 },
    R: { color: PAL.c3, hi: PAL.c4, lo: PAL.c2 },
    E: { color: PAL.v3, hi: PAL.v4, lo: PAL.v2 },
    L: { color: PAL.y3, hi: PAL.y4, lo: PAL.y2 }
};
// —— 注册：芯片并入商品池，价格写入工坊（可热修改）——
TYPE_TAGS.perk = '芯片';
baseUpgradePool.forEach(it => { if (ITEM_TAGS[it.id]) it.tags = ITEM_TAGS[it.id]; });
PERKS.forEach(p => {
    PERK_CAP[p.id] = p.max;
    const T = RARITY_INK[p.rarity] || RARITY_INK.C;
    ICONS[p.id] = { c: { '#': T.color, '+': T.hi, '-': T.lo, 'o': PAL.W }, r: p.r };
    baseUpgradePool.push({ id: p.id, type: 'perk', name: p.name, rarity: p.rarity, tags: p.tags, desc: p.desc, lv: p.lv, req: p.req, cap: p.max });
    if (!WORKSHOP.data.items[p.id]) WORKSHOP.data.items[p.id] = { prices: p.prices, max: p.max };
});
// 工坊：芯片系统可调参数
WORKSHOP.data.modules = { draftEveryRest: 2, endlessDraftEvery: 100, draftSkipPT: 3, draftRerollPT: 2, shopTagBias: 0.25, interestRate: 0.08, shopPerkWeight: 0.5 };
rebuildPools();

const BLAST_TYPES = new Set(['mine', 'aoe', 'missile', 'rocket', 'nuke', 'well', 'p2', 'blast', 'flak', 'cluster', 'orbital']);
const SUB_TYPES = new Set(['rfa', 'tesla', 'missile', 'rocket', 'rail', 'well', 'flak', 'cluster', 'orbital', 'blade', 'seeker']);
const ZAP_TYPES = new Set(['zap', 'tesla', 'emp']);   // 电弧：电弧炮 / 电弧类芯片 / EM-5 / 雷暴线圈
const WING_CAUSES = new Set(['wingman', 'gt2', 'beam', 'mine', 'sn8', 'ob3', 'fl2', 'nuke', 'emp']);   // 僚机造成的击杀

const Mods = {
    count: {}, st: {}, inBlast: 0, curDepth: 0,
    reset() {
        this.count = {}; this.inBlast = 0; this.curDepth = 0;
        this.st = { volley: 0, bullets: 0, kills: 0, spin: 0, adren: 0, adrenT: 0, staticT: 0, grazeN: 0, goldT: 0, healBudget: 1.5, lastStand: 0, freeRefresh: 0, arcSfx: 0, blastSfx: 0, reactT: 0 };
    },
    on() { return !!player && !player.demo && !isAttract; },
    lv(id) { const n = (player && player.upgrades[id]) || 0, c = PERK_CAP[id]; return c && n > c ? c : n; },
    // 重新统计内部标签（只用于暗中加权；购买 / 装配 / 选取后调用）
    refresh() {
        if (!player) return;
        const c = {};
        TAG_ORDER.forEach(t => { c[t] = 0; });
        for (const it of upgradePool) {
            if (!it.tags) continue;
            const owned = it.type === 'equip' ? player.eq(it.id) > 0 : (player.upgrades[it.id] || 0) > 0;
            if (owned) for (const t of it.tags) if (c[t] !== undefined) c[t]++;
        }
        const st = player.ship.tag;
        if (st && c[st] !== undefined) c[st]++;
        const pt = player.loadout && PRIMARY_TYPES[player.loadout.primary];
        if (pt && pt.tag && c[pt.tag] !== undefined) c[pt.tag]++;
        this.count = c;
        // 「不屈」到手即充能一次，之后每次休整再充能
        if (this.lv('p_undying') && !this.st.undyingInit) { this.st.undyingInit = 1; this.st.lastStand = 1; }
        if (typeof Arsenal !== 'undefined' && Arsenal.syncBonus) Arsenal.syncBonus();
    },
    // 内部标签按件数排序（补给协议暗中加权用）
    ranked() { return TAG_ORDER.filter(t => this.count[t] > 0).sort((a, b) => this.count[b] - this.count[a] || TAG_ORDER.indexOf(a) - TAG_ORDER.indexOf(b)); },

    // ═════ 属性修正（entities.js getStat 调用）═════
    dmgInc() {
        if (!player) return 0;
        let v = this.lv('p_hollow') * 0.08;
        const f = this.lv('p_fortress'); if (f && player.armor > 0) v += [0, 0.08, 0.14, 0.2][f];
        const a = this.lv('p_adrenaline'); if (a && this.st.adren) v += this.st.adren * (a >= 2 ? 0.09 : 0.06);
        return v;
    },
    rateInc() { const s = this.lv('p_spin'); return s ? (this.st.spin || 0) * (s >= 2 ? 0.35 : 0.2) : 0; },
    critRate() { return this.lv('p_conductor') * 0.03; },
    critDmg() { return this.lv('p_overcrit') && player && player.skillActiveTimer > 0 ? 1 : 0; },
    speedMul() { return 1 + this.lv('p_slipstream') * 0.06; },
    focusHitMul() { return 1 - this.lv('p_slipstream') * 0.08; },
    bulletScale() { return 1 + this.lv('p_hollow') * 0.1; },
    armorCap() { return this.lv('p_plating') * 25; },
    hurtMul() {
        const es = this.lv('p_escort');
        return es ? 1 - Math.min(4, Arsenal.units.length) * [0, 0.03, 0.05][es] : 1;
    },
    iframes() { return this.lv('p_afterimage') * 24; },
    blastR() { return 1 + this.lv('p_shrapnel') * 0.12; },
    extraJumps() { return this.lv('p_capacitor') + ((player && player.ship.arcJumps) || 0); },
    naturalCharge() { return 1 + this.lv('p_battery') * 0.25; },
    energyPickup() { return 1 + this.lv('p_battery') * 0.4; },
    // 武装
    wingDmg() { return this.lv('p_relay') * 0.15; },
    subDmg() { return this.lv('p_heavyammo') * 0.12; },
    rfaRate() { return 1 + this.lv('p_heavyammo') * 0.1; },
    manualCdMul() { return Math.max(0.4, 1 - this.lv('p_autoloader') * 0.08); },
    armsCostMul() { return this.lv('p_autoloader') >= 3 ? 0.75 : 1; },
    // 手动武装每帧冷却量：超载期间「浪涌协议」加速
    cdTick() { return player && player.skillActiveTimer > 0 ? 1 + this.lv('p_surge') : 1; },
    bonusGT() { return this.lv('p_hive'); },
    gtPierce() { return this.lv('p_hive') >= 2 ? 1 : 0; },
    zapMul() { return 1 + this.lv('p_capacitor') * 0.3; },
    blastMul() { return 1 + this.lv('p_demolition') * 0.15; },
    // 火力评估（Boss 装甲适配）：触发类芯片对单个大型目标的等效主炮增伤
    fpMain() {
        const cr = player ? Math.min(1, player.critRate) : 0, L = id => this.lv(id);
        let m = 1 + L('p_execute') * 0.06;
        if (L('p_weakpoint')) m += (0.05 + L('p_weakpoint') * 0.05) * Math.min(1, cr * 3);
        m += cr * [0, 0.18, 0.3][L('p_fatal')];
        if (L('p_napalm')) m += [0, 0.1, 0.15, 0.2][L('p_napalm')] * (1 + L('p_thermite') * 0.25 + L('p_napalm') * 0.1);
        if (REQ.burnSrc()) m += L('p_incinerate') * 0.12;
        if (L('p_arcround')) m += (0.04 + L('p_arcround') * 0.03) * 1.2 * this.zapMul();
        m += [0, 0.2, 0.25, 0.35][L('p_sidearm')] + [0, 0.12, 0.2][L('p_fanfire')];
        if (L('p_lethal') && player) {
            // 每 N 次攻击一次「必暴 ×1.5」，相对期望暴击的增益
            const cd = player.critDamage, avg = 1 + cr * (cd - 1);
            m += (cd * 1.5 - avg) / avg / (L('p_lethal') >= 2 ? 5 : 8);
        }
        if (L('p_stormcall')) m += 0.15 * this.zapMul();
        if (L('p_nova')) m += 0.05;
        return m;
    },
    // 经济
    ptMul() { return 1 + ((player && player.ship.ptBonus) || 0); },
    dropMul(d) {
        let m = 1; const e = d.entity;
        if (d.isElite || bigFoe(e)) m += this.lv('p_bounty') * 0.35;
        if (e && e.burnT > 0) m += this.lv('p_heatsink') * 0.15;
        return m;
    },
    priceMul() { return 1 - this.lv('p_haggle') * 0.08; },
    comboWindow() { return this.lv('p_combo') * 30; },
    comboMul() { return 1 + this.lv('p_combo') * 0.4; },
    shopBias(it) {
        if (!it.tags || !player) return 1;
        const k = (WORKSHOP.data.modules || {}).shopTagBias ?? 0.25;
        let s = 0; for (const t of it.tags) s += Math.min(3, this.count[t] || 0);
        return Math.min(2.5, 1 + s * k);
    },

    // ═════ 伤害钩子 ═════
    // 敌机受到任何来源的伤害前调用（BaseEnemy / Boss takeDamage）
    dmgIn(e, a, crit, type) {
        if (!this.on()) return a;
        let m = 1;
        const ex = this.lv('p_execute'); if (ex && e.hp < e.maxHp * 0.3) m += ex * 0.2;
        if (e.vulnT > frameCount) m += e.vulnAmt || 0;
        if (e.markT > frameCount) m += e.markAmt || 0;
        if (e.burnT > 0) m += this.lv('p_incinerate') * 0.12;
        if (BLAST_TYPES.has(type)) m += this.lv('p_demolition') * 0.15;
        if (ZAP_TYPES.has(type)) m += this.lv('p_capacitor') * 0.3;
        const wp = this.lv('p_weakpoint');
        if (crit && wp) { e.markT = frameCount + 120; e.markAmt = 0.05 + wp * 0.05; }
        const fa = this.lv('p_fatal');
        if (crit && fa && Math.random() < [0, 0.12, 0.2][fa]) {
            m *= 2;
            if (config.dmgText && frameCount % 3 === 0) pushFloatingText(e.x, e.y - 20, 'FATAL', TAGS.CRIT.color, false, false, '', 7);
        }
        return a * m;
    },
    // 伤害结算之后（目标仍存活）
    postHit(e, type) {
        if (SUB_TYPES.has(type) && this.lv('p_thermite') && this.on()) this.ignite(e, player.getStat('damage') * 0.3);
    },
    // 主炮子弹 / 激光命中（不含副武器与僚机）
    // kk：触发系数（多弹丸 / 持续伤害主炮按命中频率折算，使每秒触发次数与标准主炮相当）
    onHit(e, dmg, crit, src, kk = 1) {
        if (!this.on()) return;
        const k = (src === 'laser' ? 0.3 : 1) * kk;
        const ar = this.lv('p_arcround');
        if (ar && Math.random() < (0.04 + ar * 0.03) * k) this.arc(e, player.getStat('damage') * 1.2, 2);
        const np = this.lv('p_napalm');
        if (np && e.hp > 0) this.ignite(e, player.getStat('damage') * [0, 0.25, 0.4, 0.55][np]);
        const rc = this.lv('p_ricochet');
        if (rc && src === 'bullet' && Math.random() < [0, 0.25, 0.4][rc] * kk) this.ricochet(e, dmg * 0.6, crit);
    },
    // 致命节拍：每 N 发主炮子弹必定暴击
    lethal() {
        const l = this.lv('p_lethal'); if (!l) return false;
        return ++this.st.bullets % (l >= 2 ? 5 : 8) === 0;
    },
    // 每轮主炮齐射（含激光的射击节拍）
    onVolley(p) {
        if (!this.on()) return;
        const st = this.st; st.volley++;
        const dmg = p.getStat('damage'), cr = p.critRate, cd = p.critDamage;
        const sa = this.lv('p_sidearm');
        if (sa && st.volley % (sa >= 3 ? 2 : 3) === 0) {
            for (const s of [-1, 1]) bullets.push(new Bullet(p.x + s * 12, p.y - 2, s * 3.2, -13, 3, 9, dmg * (sa >= 2 ? 0.75 : 0.6), 0, 1, cr, cd, 'cyan'));
        }
        const ff = this.lv('p_fanfire');
        if (ff && st.volley % 8 === 0) {
            const n = ff >= 2 ? 10 : 6;
            for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (i - (n - 1) / 2) * 0.17; bullets.push(new Bullet(p.x, p.y - 6, Math.cos(a) * 12, Math.sin(a) * 12, 3, 8, dmg * 0.6, 0, 1, cr, cd, 'gold')); }
        }
    },
    ignite(e, dps) {
        if (!e.active || e.hp <= 0 || e.isDecor || e.intangible) return;
        const mul = 1 + this.lv('p_thermite') * 0.25 + this.lv('p_napalm') * 0.1;
        if (!(e.burnT > 0) || dps >= (e.burnBase || 0)) { e.burnBase = dps; e.burnDps = dps * mul; }
        e.burnT = this.lv('p_napalm') >= 3 ? 240 : 180;
    },
    // 电弧：src 为敌机（先击中它）或坐标点；沿途跳向最近的敌机
    // opt.crit：每次放电都按机体暴击判定（电弧炮）；opt.falloff：每跳伤害衰减；opt.quiet：不播放音效
    arc(src, dmg, jumps, depth = 0, opt = {}) {
        if (!player) return;
        jumps += this.extraJumps();
        const isE = !!src.takeDamage, hit = new Set(), pts = [[src.x, src.y]];
        let cur = src, d = dmg;
        const prev = this.curDepth; this.curDepth = depth;
        const strike = e => {
            const forced = opt.force && e === src;
            const crit = forced || ((opt.crit || this.lv('p_conductor') > 0) && Math.random() < player.critRate);
            hit.add(e);
            e.takeDamage(crit ? d * player.critDamage * (forced ? 1.5 : 1) : d, true, crit, 'zap');
            if (this.lv('p_capacitor') >= 2) for (const b of enemyBullets) if (b.active && (b.x - e.x) ** 2 + (b.y - e.y) ** 2 < 576) b.hurt(99);
        };
        if (isE) strike(src); else jumps++;
        for (let j = 0; j < jumps; j++) {
            let nx = null, nd = 130 * 130;
            for (const e of enemies) { if (hit.has(e) || !onField(e)) continue; const q = (e.x - cur.x) ** 2 + (e.y - cur.y) ** 2; if (q < nd) { nd = q; nx = e; } }
            if (!nx) break;
            if (isE || j > 0) d *= opt.falloff || 0.8;
            pts.push([nx.x, nx.y]); strike(nx); cur = nx;
        }
        this.curDepth = prev;
        if (pts.length > 1) Arsenal.fx.push({ kind: 'bolt', pts, life: 9, max: 9 });
        else if (isE) Arsenal.fx.push({ kind: 'bolt', pts: [[src.x + rnd(-12, 12), src.y - 26], [src.x, src.y]], life: 7, max: 7 });
        if (!opt.quiet && frameCount - this.st.arcSfx > 5) { this.st.arcSfx = frameCount; sfx('arc', { x: src.x }); }
    },
    // 跳弹：dmg 已含本次命中的暴击倍率，crit 只用于显示与「暴击时」类效果
    ricochet(e, dmg, crit) {
        let tg = null, bd = 150 * 150;
        for (const o of enemies) { if (o === e || !onField(o)) continue; const q = (o.x - e.x) ** 2 + (o.y - e.y) ** 2; if (q < bd) { bd = q; tg = o; } }
        if (!tg) return;
        const dx = tg.x - e.x, dy = tg.y - e.y, d = Math.hypot(dx, dy) || 1;
        const b = new Bullet(e.x, e.y, dx / d * 13, dy / d * 13, 3, 8, dmg, 0, 1, 0, 1, 'cyan');
        b.forceCrit = !!crit;
        b.hitEnemies.add(e); b.noProc = true; bullets.push(b);
    },
    // 通用爆炸（殉爆 / 大爆炸 / 反应装甲 / 离子爆裂 / 子弹头）
    blast(x, y, r, dmg, opt = {}) {
        r *= this.blastR();
        const col = opt.color || '#ff9a3c';
        effects.push(new RingFX(x, y, r, col, opt.big ? 22 : 14, opt.big ? 4 : 2));
        if (opt.big) { effects.push(new FlashFX(x, y, r * 0.8, sprites.glowGold, 14)); triggerShake(6, 8); }
        createExplosion(x, y, col, opt.big ? 18 : 6, opt.big ? 'mid' : 'small');
        this.inBlast++;
        for (const e of enemies) if (e.active && e.hp > 0 && (e.x - x) ** 2 + (e.y - y) ** 2 < (r + e.w * e.scale / 2) ** 2) e.takeDamage(dmg, Math.random() < 0.4, false, opt.type || 'blast');
        this.inBlast--;
        if (this.lv('p_shrapnel') >= 3 || opt.clear) for (const b of enemyBullets) if (b.active && (b.x - x) ** 2 + (b.y - y) ** 2 < r * r) b.hurt(99);
        if (frameCount - this.st.blastSfx > 4) { this.st.blastSfx = frameCount; sfx(opt.big ? 'explodeL' : 'explodeS', { x }); }
    },
    // 集束弹头：导弹 / 火箭 / 炸弹爆炸后抛出子弹头
    cluster(x, y, dmg) {
        const n = this.lv('p_cluster'); if (!n) return;
        for (let i = 0; i <= n; i++) {
            const a = Math.random() * TAU, r = 22 + Math.random() * 18, bx = x + Math.cos(a) * r, by = y + Math.sin(a) * r;
            pendingFX.push({ at: frameCount + 8 + i * 4, fn: () => this.blast(bx, by, 22, dmg * 0.35, { type: 'cluster', color: '#ffb36b' }) });
        }
    },

    // ═════ 事件钩子 ═════
    onKill(d) {
        if (!d.killedByPlayer || d.isBoss || !this.on()) return;
        const e = d.entity || {}, dmg = player.getStat('damage');
        if (!this.inBlast) {
            const dt = this.lv('p_detonate'); if (dt && Math.random() < 0.1 + dt * 0.1) this.blast(d.x, d.y, 45, dmg * 3);
            if (this.lv('p_chain') && ++this.st.kills >= 6) { this.st.kills = 0; this.blast(d.x, d.y, 80, dmg * 6, { big: true, color: '#ffd23f', clear: true }); }
        }
        if (e.burnT > 0) {
            const wf = this.lv('p_wildfire');
            if (wf) {
                const near = enemies.filter(o => o !== e && onField(o) && !(o.burnT > 0) && (o.x - d.x) ** 2 + (o.y - d.y) ** 2 < 110 * 110).slice(0, wf + 1);
                for (const o of near) { this.ignite(o, e.burnBase || dmg * 0.3); if (particles.length < 300) particles.push(new Particle(o.x, o.y, '#ff5a36', 0, -1, 14, 'spark')); }
            }
            const py = this.lv('p_pyre');
            if (py && !this.inBlast) this.blast(d.x, d.y, py >= 2 ? 50 : 36, (e.burnDps || 0) * 2 + dmg, { color: '#ff5a36' });
            const fp = this.lv('p_flashpoint'); if (fp) gainSkillEnergy(fp);
        }
        if (ZAP_TYPES.has(d.cause)) {
            const ib = this.lv('p_ionburst');
            if (ib && !this.inBlast) this.blast(d.x, d.y, 30 + ib * 10, dmg * 2, { color: '#6fb7ff' });
            const fk = this.lv('p_fork');
            if (fk && this.curDepth < fk && (this.st.forkF !== frameCount || this.st.forkN < 6)) {
                if (this.st.forkF !== frameCount) { this.st.forkF = frameCount; this.st.forkN = 0; }
                this.st.forkN++;
                const x = d.x, y = d.y, dep = this.curDepth + 1;
                pendingFX.push({ at: frameCount + 4, fn: () => { if (player && player.hp > 0 && gameState === 'PLAYING') this.arc({ x, y }, dmg * 0.9, 1, dep); } });
            }
        }
        if (WING_CAUSES.has(d.cause) && this.lv('p_swarmlink')) gainSkillEnergy(this.lv('p_swarmlink') * 0.5);
        if (e.lastCrit && this.lv('p_overcrit') && player.skillActiveTimer <= 0) gainSkillEnergy(1);
        if ((d.isElite || bigFoe(e)) && this.lv('p_salvage')) { const f = (1 + this.lv('p_salvage')) * 60; for (const g of Arsenal.manual) g.cd = Math.max(0, g.cd - f); }
    },
    grazeGain() {
        if (!player) return 0;
        const s = player.ship, gs = this.lv('p_grazesense');
        let g = s.graze || 0;
        if (!g && gs) g = 0.4;
        return g ? g + gs * 0.25 : 0;
    },
    grazeR() {
        if (!player) return 0;
        const gs = this.lv('p_grazesense');
        const base = player.ship.grazeR || 0;
        return base ? base + gs * 4 : (gs ? [0, 20, 24][gs] : 0);
    },
    onGraze(b) {
        if (!this.on()) return;
        const st = this.st;
        if (this.lv('p_adrenaline')) { st.adren = Math.min(5, st.adren + 1); st.adrenT = 120; }
        const rf = this.lv('p_reflect');
        if (rf && b.active && Math.random() < [0, 0.15, 0.25][rf]) {
            b.active = false;
            const nb = new Bullet(b.x, b.y, -b.vx * 0.4, -9 - Math.abs(b.vy), 4, 9, player.getStat('damage') * 2, 1, 1, player.critRate, player.critDamage, 'gold');
            nb.noProc = true; bullets.push(nb);
            effects.push(new RingFX(b.x, b.y, 14, TAGS.GRAZE.color, 8, 1));
        }
        const gg = this.lv('p_goldgraze');
        if (gg && frameCount - st.goldT > 8 && Math.random() < [0, 0.25, 0.4][gg]) { st.goldT = frameCount; items.push(new Item(b.x, b.y, 'pt_shard', 0.1 * DIFF_CONFIG[currentDifficulty].ptMod)); }
        if (this.lv('p_siphon') && st.healBudget > 0) { const h = Math.min(0.3, st.healBudget); st.healBudget -= h; player.heal(h, false, true); }
        if (this.lv('p_phase') && ++st.grazeN >= 20) { st.grazeN = 0; this.phasePulse(); }
    },
    phasePulse() {
        const x = player.x, y = player.y;
        for (const b of enemyBullets) if (b.active && (b.x - x) ** 2 + (b.y - y) ** 2 < 120 * 120) { b.active = false; if (particles.length < 320) particles.push(new Particle(b.x, b.y, TAGS.GRAZE.color, (b.x - x) * 0.05, (b.y - y) * 0.05, 12, 'spark')); }
        player.invincible = Math.max(player.invincible, 60);
        effects.push(new RingFX(x, y, 120, TAGS.GRAZE.color, 20, 4));
        pushFloatingText(x, y - 30, 'PHASE', TAGS.GRAZE.color, false, false, '', 8);
        sfx('cloak');
    },
    onArmorHit() {
        const ra = this.lv('p_reactive');
        if (!ra || frameCount - this.st.reactT < 30) return;
        this.st.reactT = frameCount;
        this.blast(player.x, player.y, 70, player.getStat('damage') * [0, 3, 5][ra], { clear: true, color: TAGS.BULWARK.color });
    },
    onHurt() { this.st.spin = 0; },
    // 不屈：致命伤害时保留 1 耐久（每次休整充能一次）
    lastStand() {
        if (!this.st.lastStand) return false;
        this.st.lastStand = 0;
        player.hp = 1; player.invincible = 120;
        effects.push(new RingFX(player.x, player.y, 90, TAGS.BULWARK.color, 24, 4));
        flashScreen('209,176,122', 0.4);
        showSystemMessage('>> 不屈协议：致命伤害已拦截', TAGS.BULWARK.color);
        sfx('bossLock');
        return true;
    },
    onSkill() {
        const nv = this.lv('p_nova');
        if (nv) {
            const dmg = player.getStat('damage') * [0, 6, 9][nv];
            for (const e of enemies) if (onField(e)) e.takeDamage(dmg, true, false, 'blast');
            effects.push(new RingFX(player.x, player.y, 420, TAGS.OVER.color, 30, 6));
        }
    },
    onSkillEnd() {
        const of = this.lv('p_overflow');
        if (of) { player.skillEnergy = Math.min(player.maxSkillEnergy, player.skillEnergy + player.maxSkillEnergy * (0.05 + of * 0.1)); }
    },
    onRest() {
        if (!this.on()) return;
        const it = this.lv('p_interest');
        if (it) {
            const rate = (WORKSHOP.data.modules || {}).interestRate ?? 0.08;
            const gain = Math.round(Math.min([0, 2, 3, 4][it], player.pt * rate) * 10) / 10;
            if (gain >= 0.1) { player.pt += gain; stats.ptEarned += gain; EventBus.emit('PT_GAINED', { amount: gain, big: true }); setTimeout(() => showSystemMessage(`>> 复利结算：算力 +${gain.toFixed(1)}`, TAGS.GREED.color), 1200); }
        }
        const pl = this.lv('p_plating'); if (pl) player.addArmor(pl * 15);
        if (this.lv('p_undying')) this.st.lastStand = 1;
        if (this.lv('p_haggle') >= 2) this.st.freeRefresh = 1;
    },
    tick() {
        if (!this.on() || player.hp <= 0) return;
        const st = this.st;
        // 燃烧结算（每 0.25 秒）
        if (frameCount % 15 === 0) {
            for (const e of enemies) {
                if (!(e.burnT > 0) || !e.active || e.hp <= 0) continue;
                e.burnT -= 15;
                e.takeDamage(e.burnDps / 4, frameCount % 30 === 0, false, 'burn');
                if (e.burnT <= 0) { e.burnDps = 0; e.burnBase = 0; }
            }
        }
        if (st.adrenT > 0 && --st.adrenT === 0) st.adren = 0;
        if (this.lv('p_spin')) st.spin = Math.min(1, st.spin + 1 / 300);
        if (frameCount % 60 === 0) st.healBudget = this.lv('p_siphon') >= 2 ? 1.5 : 1;
        // 静电力场
        const sf = this.lv('p_staticfield');
        if (sf && ++st.staticT >= 45) {
            st.staticT = 0;
            const near = enemies.filter(e => onField(e) && (e.x - player.x) ** 2 + (e.y - player.y) ** 2 < 85 * 85).slice(0, sf);
            for (const e of near) this.arc(e, player.getStat('damage'), 0);
            let bb = null, bd = 85 * 85;
            for (const b of enemyBullets) { if (!b.active) continue; const q = (b.x - player.x) ** 2 + (b.y - player.y) ** 2; if (q < bd) { bd = q; bb = b; } }
            if (bb) { bb.hurt(99); Arsenal.fx.push({ kind: 'bolt', pts: [[player.x, player.y], [bb.x, bb.y]], life: 6, max: 6 }); }
        }
        // 纳米编织
        const nw = this.lv('p_nanoweave'), half = player.maxArmor / 2;
        if (nw && frameCount % 60 === 0 && frameCount - player.lastHurt > 180 && player.armor < half) player.addArmor(Math.min(nw + 1, half - player.armor));
        // 风暴召唤
        if (this.lv('p_stormcall') && player.skillActiveTimer > 0 && frameCount % 30 === 0) {
            const pool = enemies.filter(onField);
            if (pool.length) {
                const e = pool[Math.floor(Math.random() * pool.length)];
                Arsenal.fx.push({ kind: 'bolt', pts: [[e.x + rnd(-20, 20), 0], [e.x + rnd(-10, 10), e.y * 0.5], [e.x, e.y]], life: 10, max: 10 });
                const sc = this.lv('p_conductor') > 0 && Math.random() < player.critRate;
                e.takeDamage(player.getStat('damage') * 4 * (sc ? player.critDamage : 1), true, sc, 'zap');
                effects.push(new FlashFX(e.x, e.y, 24, sprites.glowCyan, 8));
                if (frameCount - st.arcSfx > 5) { st.arcSfx = frameCount; sfx('arc', { x: e.x }); }
            }
        }
        Draft.poll();
    },
    // 状态特效：燃烧火苗 / 弱点准星
    drawStatus(g) {
        if (isAttract) return;
        for (const e of enemies) {
            if (!e.active) continue;
            if (e.burnT > 0) {
                const s = e.w * e.scale;
                if (frameCount % 4 === 0 && particles.length < 300) particles.push(new Particle(e.x + (Math.random() - 0.5) * s * 0.7, e.y + (Math.random() - 0.5) * e.h * e.scale * 0.5, Math.random() < 0.5 ? '#ff5a36' : '#ffd23f', 0, -0.8 - Math.random(), 14, 'spark'));
                g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.28 + Math.sin(frameCount * 0.4 + e.x) * 0.1;
                g.drawImage(sprites.glowGold, e.x - s * 0.6, e.y - s * 0.6, s * 1.2, s * 1.2);
                g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
            }
            if (e.vulnT > frameCount || e.markT > frameCount) {
                const r = e.w * e.scale * 0.55 + 4, a = frameCount * 0.06;
                g.strokeStyle = TAGS.CRIT.color; g.lineWidth = 1; g.globalAlpha = 0.85;
                for (let k = 0; k < 4; k++) { const q = a + k * Math.PI / 2; g.beginPath(); g.arc(e.x, e.y, r, q, q + 0.7); g.stroke(); }
                g.globalAlpha = 1;
            }
        }
    }
};
Mods.reset();

// ═════ 补给协议：三选一 ═════
const DRAFT_RARITY = { C: 40, R: 35, E: 18, L: 7 };
const Draft = {
    opts: [], pending: 0, at: 0, rerolled: false, reason: '', openT: 0, q: [], cur: null,
    // 打开后 0.45 秒内忽略输入，防止战斗中的按键误选
    ready() { return performance.now() - this.openT > 450; },
    notMaxed(it) { return (player.upgrades[it.id] || 0) < (it.max || 1); },
    eligible(it) {
        if (it.type !== 'perk') return false;
        const PT = PRIMARY_TYPES[player.loadout.primary];
        if (PT && PT.no && PT.no.includes(it.id)) return false;
        if (it.req && !it.req()) return false;
        return (player.upgrades[it.id] || 0) < (it.max || 1);
    },
    queue(reason, delay = 70) {
        if (!player || isAttract || player.demo || getCassette().mode === 'rhythm') return;
        // 选项在排队这一刻就抽好，每次补给用一条独立随机流：之后卸装备、刷黑市都改变不了它，读档也只会复现同一组
        const rand = makeRand((econRand() * 4294967296) >>> 0);
        this.q.push({ rand, opts: this.roll(rand) });
        this.pending++; this.reason = reason || ''; this.at = Math.max(this.at, frameCount + delay);
    },
    poll() {
        if (this.pending <= 0 || frameCount < this.at || gameState !== 'PLAYING' || endingState !== 'none' || bossRef) return;
        this.pending--;
        this.open();
    },
    weighted(list, rand) {
        const w = it => (DRAFT_RARITY[it.rarity] || 10) * (1 + 0.5 * it.tags.reduce((s, t) => s + Math.min(4, Mods.count[t] || 0), 0)) * ((player.upgrades[it.id] || 0) > 0 ? 1.3 : 1);
        let roll = rand() * list.reduce((s, it) => s + w(it), 0);
        for (const it of list) { roll -= w(it); if (roll <= 0) return it; }
        return list[list.length - 1];
    },
    // keep：沿用的选项（已满级的被剔除后用同一条随机流补位）
    roll(rand, keep = []) {
        const n = player.ship.draftN || 3;
        const pool = upgradePool.filter(it => this.eligible(it));
        const out = keep.slice();
        const top = Mods.ranked()[0];
        if (top && !out.length) { const c = pool.filter(it => it.tags.includes(top)); if (c.length) out.push(this.weighted(c, rand)); }
        while (out.length < n) { const rest = pool.filter(it => !out.includes(it)); if (!rest.length) break; out.push(this.weighted(rest, rand)); }
        if (!keep.length) for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
        return out;
    },
    open() {
        const d = this.q.shift();
        if (!d) return;
        this.cur = d;
        const still = d.opts.filter(it => this.notMaxed(it));
        this.opts = still.length < d.opts.length ? this.roll(d.rand, still) : still;
        if (!this.opts.length) return;
        this.rerolled = false; this.openT = performance.now(); UI.draftSel = 0;
        gameState = 'DRAFT';
        EventBus.emit('UI_OPENED');
        sfx('draft');
        UI.showDraft();
        UI.clearHint();
    },
    skipPT() { return Math.round(((WORKSHOP.data.modules || {}).draftSkipPT ?? 3) * DIFF_CONFIG[currentDifficulty].ptMod * 10) / 10; },
    rerollPT() { return (WORKSHOP.data.modules || {}).draftRerollPT ?? 2; },
    pick(i) {
        const it = this.opts[i];
        if (!it || gameState !== 'DRAFT') return;
        if (!this.notMaxed(it)) { this.opts = this.roll(this.cur ? this.cur.rand : econRand, this.opts.filter(o => this.notMaxed(o))); UI.showDraft(); return; }
        const n = player.upgrades[it.id] = (player.upgrades[it.id] || 0) + 1;
        stats.drafts = (stats.drafts || 0) + 1;
        sfx(it.rarity === 'L' || it.rarity === 'E' ? 'rare' : 'pick');
        this.close();
        Mods.refresh();
        showSystemMessage(`>> 补给协议：${it.name}${n > 1 ? ` Lv.${n}` : ''}`, (RARITY[it.rarity] || RARITY.C).color);
    },
    skip() {
        if (gameState !== 'DRAFT') return;
        const v = this.skipPT();
        player.pt += v; stats.ptEarned += v;
        EventBus.emit('PT_GAINED', { amount: v, big: true });
        sfx('coinBig');
        this.close();
        showSystemMessage(`>> 放弃协议：算力 +${v.toFixed(1)}`, '#ffd23f');
    },
    reroll() {
        if (gameState !== 'DRAFT' || this.rerolled) return;
        const c = this.rerollPT();
        if (player.pt + 1e-6 < c) { denyBuy(); return; }
        spend(c); this.rerolled = true; this.openT = performance.now() - 250;
        this.opts = this.roll(this.cur.rand); sfx('refresh'); UI.showDraft();
    },
    close() {
        gameState = 'PLAYING';
        EventBus.emit('UI_CLOSED');
        UI.show(null);
        if (player) { player.targetX = player.x; player.targetY = player.y; }
        Input.ctrl = null; Input.pointers.clear();
    }
};
