# 肉鸽战机 · pxROG

> 竖版像素弹幕射击 × Roguelite 构筑。街机柜里的一局：打波次、攒算力、在黑市里赌一把，然后去撞碎废铁主宰者。

纯原生 HTML5 Canvas + JavaScript，无构建、无依赖。手机竖屏、桌面键鼠、手柄都能玩。

---

## 快速开始

```bash
# 任意静态服务器即可（音频与字体需要 http 协议加载）
python3 -m http.server 8000
# 浏览器打开 http://localhost:8000
```

进入后点击 / 按任意键「PRESS START」，即可解锁音频并进入标题画面。

## 游戏模式

| 模式 | 说明 |
| --- | --- |
| **区域 1 · 废星边缘** | 战役。9 个战斗波次 + 休整期 + 最终 Boss「废铁主宰者」。每个波次都有专属编排（掩护、集结、侧翼、空投、压制……）。 |
| **霓虹幻灭 · 碰撞交响曲** | 节奏模式。子弹几乎无效，**撞击**才是武器；踩准鼓点撞击触发 PERFECT 音波冲击。漏怪会扣同步率，全程跟随音乐编排。 |
| **无尽深空 · 导演模式** | AI 导演根据时间与你的构筑强度实时「采购」敌人，周期性派出补给波与递增等级的 Boss。3 分钟后火力、弹速、伤害持续攀升。 |
| **调试沙盒** | 99 PT 起步、全模块解锁。`G` 召唤 Boss · `N` 算力 +10 · `X` 清屏。 |

难度：**新兵 / 老手 / 精英 / 深渊**。在「老手」及以上通关任意关卡后解锁「深渊」（残血开局、物价上浮 20%、承伤 +25%）。

## 操作

| 动作 | 键盘 | 鼠标 / 触屏 | 手柄 |
| --- | --- | --- | --- |
| 移动 | `WASD` / 方向键 | 按住拖动（触屏任意处滑动） | 左摇杆 / 十字键 |
| 精确移动 + 显示判定点 | `Shift` | — | 肩键 / 扳机 |
| 超载技能 | `Space` / `J` / `K` | 右下角按钮 | `A` / `B` |
| 战术终端（战斗暂停） | `E` / `Tab` / `B` | 左下角按钮 | `Y` / `Back` |
| 终端标签 / 刷新 | `1` `2` `3` / `R` | 点击 | — |
| 暂停 | `Esc` / `P` | 右上角按钮 | `Start` |

触屏可在「设置 → 操控」中切换 **滑动牵引 / 绝对定位**、灵敏度、手指上方偏移与多指接力。战机自动射击。

## 核心系统

- **算力 PT**：击毁敌机掉落，按敌人权重计价；连击每 40 次额外奖励一枚飞向终端的算力晶体。
- **黑市（红）**：随机货架，含稀有度、装备插槽成本与解锁时间。每次交易推高「市场热度」（通胀），热度随时间冷却；可**锁定**一件商品跨刷新保留。休整期、击破 Boss 时自动补货。
- **超频（蓝）**：射速 / 火力 / 装甲三条固定价格科技树，各 4 级。
- **装配**：模块需要占用核心插槽（默认 3 格，可购买扩容），可随时装卸，组合出散弹激光、穿透追踪、僚机爆裂等构筑。
- **超载 OVERDRIVE**：击杀与能量晶体充能，释放后清屏弹幕、短暂无敌并大幅提升射速与暴击。
- **反馈**：顿帧、震屏、闪屏、受击低通滤波、弹性 HUD、伤害飘字，均可在设置中关闭。

## 数据工坊

标题画面 → 「工坊」可直接以 JSON 热修改 `WORKSHOP.data`：

- `physics`：战机跟随、键盘速度、HUD 弹性等手感参数
- `scaling`：敌人血量随时间增长曲线 `1 + (t / hpDiv) ^ hpPow × hpMul`
- `economy`：PT 掉落系数、通胀、刷新价格、连击奖励
- `enemies`：每种敌人的血量、导演权重、解锁时间、漏怪惩罚
- `items`：模块价格与等级上限

修改会保存在浏览器本地，「恢复默认」一键还原。关卡本身是 `mod_workshop.js` 中的「磁带」（cassettes）：时间轴、节奏编排或导演参数，可自行新增。

## 项目结构

```
index.html        页面骨架：画布、HUD、各个界面
style.css         像素 UI（像素描边、CRT、HUD 动效、终端卡片）
mod_workshop.js   数据工坊：数值、波次编排、关卡磁带
config.js         难度、模块定义、像素美术（字符画 → 精灵）、图标
audio.js          音频：BGM 交叉淡入、合成音效、低通滤波
entities.js       战机、子弹、敌机、Boss、掉落物与特效
ui.js             DOM 界面：HUD、终端、设置、结算
main.js           主循环（固定 60Hz 步进）、输入、事件总线、导演、商店与流程
assets/           音乐与像素字体
```

逻辑分辨率固定宽 400，高度随屏幕比例在 600–940 之间自适应；在低 DPR 屏幕上按 0.5 倍整数步进缩放，保证像素清晰。

## 字体与授权

- **PxROG Pixel 12px**：基于 [Fusion Pixel Font](https://github.com/TakWolf/fusion-pixel-font)（© TakWolf，SIL Open Font License 1.1）按游戏用字子集化。原字体声明了保留字体名 “Fusion Pixel”，按 OFL 第 3 条，修改版（含子集）须更名，因此内部字体名改为 “PxROG Pixel”。授权全文见 `assets/fonts/LICENSE-FusionPixel.txt`。
- **Press Start 2P**（© The Press Start 2P Project Authors，SIL Open Font License 1.1）：未经修改的拉丁子集，见 `assets/fonts/LICENSE-PressStart2P.txt`。

新增中文文案后需要重新子集化字体（否则新字会回退到系统字体）：

```bash
pip install fonttools brotli
# 1. 收集所有源码中的字符
python3 -c "import glob;s=set();[s.update(open(f,encoding='utf-8').read()) for f in glob.glob('*.js')+['index.html','style.css']];open('charset.txt','w',encoding='utf-8').write(''.join(sorted(c for c in s if ord(c)>=32)))"
# 2. 源字体：@fontsource/fusion-pixel-12px-proportional-sc 中的完整 woff2
pyftsubset fusion-pixel-12px-proportional-sc-latin-400-normal.woff2 \
  --text-file=charset.txt --flavor=woff2 --output-file=subset.woff2
# 3. 更名（name 表 1/3/4/6 中的 “Fusion Pixel” → “PxROG Pixel”），输出为
#    assets/fonts/pxrog-pixel-12px-sc.woff2
```
