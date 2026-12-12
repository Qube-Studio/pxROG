#!/usr/bin/env python3
"""生成音效图集 assets/audio/sfx.mp3，并把偏移表写回 audio.js。

素材：SFX Kit by Wyzowl（CC0 1.0），通过 npm 包 @fastmotion/sfx 获取：
    npm pack @fastmotion/sfx && tar -xzf fastmotion-sfx-*.tgz
用法：
    python3 tools/build_sfx.py <解包后的 package 目录> assets/audio/sfx.mp3 audio.js
依赖：numpy、scipy、ffmpeg（libmp3lame）。

每个游戏音效都是用真实录音分层合成的：枪声 = 机械撞击瞬态 + 带通噪声爆鸣 + 低频冲击，
爆炸 = 录音轰鸣 + 碎片 + 噼啪残响，等等。图集开头有一个定位脉冲，运行时据此
校正 MP3 编解码延迟。
"""
import json
import os
import subprocess
import sys
from fractions import Fraction

import numpy as np
from scipy import signal

SR = 44100
PKG, OUT_MP3, AUDIO_JS = sys.argv[1], sys.argv[2], sys.argv[3]
META = json.load(open(os.path.join(PKG, 'sounds.json')))
FILES = {s['id']: s['file'] for s in META['sounds']}
_cache = {}


def S(sid):
    """读取一个素材（单声道 44.1 kHz float64）。"""
    if sid not in FILES:
        raise KeyError('missing source sound: ' + sid)
    if sid not in _cache:
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(PKG, FILES[sid]), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
                             capture_output=True, check=True).stdout
        _cache[sid] = np.frombuffer(raw, dtype=np.float32).astype(np.float64)
    return _cache[sid].copy()


# ───────────── DSP 小工具 ─────────────
def dbg(v): return 10 ** (v / 20)


def pitch(x, ratio):
    """变调（同时变速）：ratio > 1 更高更短。"""
    if abs(ratio - 1) < 1e-4:
        return x
    f = Fraction(ratio).limit_denominator(160)
    return signal.resample_poly(x, f.denominator, f.numerator)


def trim(x, a=0.0, b=None):
    return x[int(a * SR): (len(x) if b is None else int(b * SR))].copy()


def fade(x, fin=0.001, fout=0.02):
    x = x.copy()
    n1, n2 = min(len(x), int(fin * SR)), min(len(x), int(fout * SR))
    if n1 > 0:
        x[:n1] *= np.linspace(0, 1, n1)
    if n2 > 0:
        x[-n2:] *= np.linspace(1, 0, n2) ** 2
    return x


def _f(x, kind, f, order):
    return signal.sosfilt(signal.butter(order, f, btype=kind, fs=SR, output='sos'), x)


def hp(x, f, o=2): return _f(x, 'highpass', f, o)
def lp(x, f, o=2): return _f(x, 'lowpass', f, o)
def bp(x, f1, f2, o=2): return _f(x, 'bandpass', [f1, f2], o)


def peak_eq(x, f, gain_db, q=1.0):
    a = dbg(gain_db / 2)
    w = 2 * np.pi * f / SR
    al = np.sin(w) / (2 * q)
    b = [1 + al * a, -2 * np.cos(w), 1 - al * a]
    aa = [1 + al / a, -2 * np.cos(w), 1 - al / a]
    return signal.lfilter(b, aa, x)


def noise(dur, seed, color='white'):
    r = np.random.default_rng(seed)
    w = r.standard_normal(int(dur * SR))
    if color == 'pink':
        w = signal.lfilter([0.049922035, -0.095993537, 0.050612699, -0.004408786], [1, -2.494956002, 2.017265875, -0.522189400], w)
    elif color == 'brown':
        w = signal.lfilter([1], [1, -0.985], w)
    return w / (np.max(np.abs(w)) + 1e-12)


def env(dur, tau, attack=0.0008):
    t = np.arange(int(dur * SR)) / SR
    e = np.exp(-t / tau)
    na = int(attack * SR)
    if na > 0:
        e[:na] *= np.linspace(0, 1, na)
    return e


def burst(dur, tau, f1, f2, seed, attack=0.0006, color='white'):
    return bp(noise(dur, seed, color), f1, f2) * env(dur, tau, attack)


def thump(f0, f1, dur, tau):
    t = np.arange(int(dur * SR)) / SR
    f = f0 * (f1 / f0) ** (t / dur)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / tau)


def modal(freqs, taus, amps, dur, seed=1):
    """金属振铃：一组非谐和频率的衰减正弦。"""
    r = np.random.default_rng(seed)
    t = np.arange(int(dur * SR)) / SR
    y = np.zeros_like(t)
    for f, tau, a in zip(freqs, taus, amps):
        y += a * np.sin(2 * np.pi * f * t + r.random() * 6.283) * np.exp(-t / tau)
    return y


def crackle(dur, rate, seed, decay=0.6):
    """噼啪碎屑：稀疏随机脉冲，整体按指数衰减。"""
    r = np.random.default_rng(seed)
    n = int(dur * SR)
    y = np.zeros(n)
    k = int(rate * dur)
    pos = np.sort(r.integers(0, n, k))
    y[pos] = r.uniform(-1, 1, k) * np.exp(-pos / (decay * SR))
    y = lp(hp(y, 900), 7000)
    return y / (np.max(np.abs(y)) + 1e-12)


def mix(*layers):
    """layers: (signal, offset_sec, gain_db)"""
    end = max(int(o * SR) + len(a) for a, o, g in layers)
    y = np.zeros(end)
    for a, o, g in layers:
        i = int(o * SR)
        y[i:i + len(a)] += a * dbg(g)
    return y


def rev(x): return x[::-1].copy()


def onsets(x, rel=0.25, gap=0.03):
    e = np.abs(signal.hilbert(x)) if len(x) < 400000 else np.abs(x)
    e = signal.lfilter([1], [1, -0.97], e) * 0.03
    th = rel * np.max(e)
    res, last = [], -1e9
    for i in range(1, len(e)):
        if e[i] >= th > e[i - 1] and i - last > gap * SR:
            res.append(i)
            last = i
    return res


def nth(x, n, dur, pre=0.003):
    o = onsets(x)
    i = max(0, o[min(n, len(o) - 1)] - int(pre * SR))
    return fade(x[i:i + int(dur * SR)], 0.001, min(0.03, dur / 3))


def loud(x, target):
    """按最响 40 ms 窗口的 RMS 归一到 target dBFS。"""
    w = max(1, min(len(x), int(0.04 * SR)))
    e = np.convolve(x * x, np.ones(w) / w, mode='valid')
    return x * dbg(target) / (np.sqrt(np.max(e)) + 1e-12)


def finish(x, target=-14.0, tail_db=-58):
    x = np.asarray(x, dtype=np.float64)
    x = x - np.mean(x[: min(len(x), 64)]) * 0
    x = loud(x, target)
    a = np.abs(x)
    th = dbg(tail_db) * np.max(a)
    nz = np.nonzero(a > th)[0]
    if len(nz):
        x = x[: nz[-1] + int(0.01 * SR)]
    x = fade(x, 0.0005, min(0.04, len(x) / SR / 4))
    c = dbg(-0.8)
    over = np.abs(x) > c * 0.7
    if np.any(over):   # 软限幅：只压超出部分
        k = c * 0.7
        x = np.where(over, np.sign(x) * (k + (c - k) * np.tanh((np.abs(x) - k) / (c - k))), x)
    return x


# ───────────── 音效设计 ─────────────
SOUNDS = {}


def snd(name, target=-14.0, variants=1):
    def deco(fn):
        SOUNDS[name] = (fn, target, variants)
        return fn
    return deco


def gun_core(seed, snap='mechanical-switch-light', sp=0.78, f1=900, f2=4200, tau=0.007, th=(170, 70), tg=-7):
    r = np.random.default_rng(seed)
    p = 1 + r.uniform(-0.05, 0.05)
    tr = pitch(S(snap), sp * p)
    return mix((tr, 0, 0), (burst(0.06, tau, f1, f2, seed), 0.0004, -3), (thump(th[0] * p, th[1], 0.07, 0.016), 0, tg))


@snd('shoot', -21, 3)                       # 主炮：短促的闷声击发
def _(v): return lp(gun_core(10 + v), 9000)


@snd('rfa', -19, 3)                         # 速射机枪：更脆的金属击发 + 弹壳
def _(v):
    core = gun_core(20 + v, 'mechanical-switch-heavy', 1.35, 1400, 6500, 0.005, (220, 90), -9)
    shell = modal([5200, 7900, 11300], [0.012, 0.009, 0.006], [0.3, 0.2, 0.12], 0.05, 30 + v)
    return mix((core, 0, 0), (shell, 0.03, -12))


@snd('laser', -20)                          # 光束：电流嗡鸣脉冲
def _(v):
    buzz = hp(trim(S('digital-interference'), 0.05, 0.2), 250)
    hum = thump(118, 112, 0.15, 0.08)
    return fade(mix((buzz, 0, 0), (hum, 0, -8)), 0.004, 0.05)


@snd('hit', -20, 3)                         # 命中装甲：清脆的“叮”
def _(v):
    tick = pitch(S('impact-light-hard'), 1.35 + v * 0.08)
    ring = modal([2900 + v * 170, 4300 + v * 90, 7100], [0.03, 0.02, 0.012], [0.5, 0.35, 0.2], 0.08, 40 + v)
    return mix((tick, 0, 0), (ring, 0.001, -9))


@snd('explodeS', -12, 3)                    # 小型爆炸
def _(v):
    hit = pitch(S('impact-medium-hard'), 0.92 + v * 0.05)
    debris = pitch(fade(trim(S('appear-burst'), 0, 0.55), 0.001, 0.15), 0.9 + v * 0.06)
    roar = lp(noise(0.4, 50 + v, 'brown'), 1600) * env(0.4, 0.09, 0.002)
    return mix((hit, 0, 0), (debris, 0.005, -3), (roar, 0, -4), (thump(120, 42, 0.18, 0.05), 0, -5), (crackle(0.35, 70, 60 + v, 0.15), 0.03, -16))


@snd('explodeL', -9)                        # 大型爆炸
def _(v):
    boom = S('boom-hit-strong')
    crack = trim(S('impact-deep-hard'), 0, 0.9)
    debris = fade(trim(S('appear-burst'), 0, 0.8), 0.001, 0.2)
    return mix((boom, 0, 0), (crack, 0, -3), (debris, 0.02, -4), (crackle(1.2, 90, 70, 0.4), 0.05, -14), (thump(90, 28, 0.6, 0.18), 0, -4))


@snd('playerHit', -11)                      # 机体受击：重击 + 系统故障
def _(v):
    return mix((S('impact-heavy-hard'), 0, 0), (pitch(S('digital-glitch-clear'), 0.9), 0.02, -6),
               (fade(trim(pitch(S('cinematic-metal-big'), 1.2), 0, 0.3), 0.001, 0.12), 0, -10))


@snd('armor', -13)                          # 护甲吸收：钢板闷响
def _(v):
    plate = fade(trim(pitch(S('cinematic-metal-big'), 1.35), 0, 0.4), 0.001, 0.15)
    return mix((plate, 0, 0), (S('impact-medium-hard'), 0, -3))


@snd('pickup', -19)                         # 算力碎片：硬币的一声轻响（运行时按连拾升调）
def _(v): return hp(nth(S('money-coin-stack'), 0, 0.11), 900)


@snd('coinBig', -14)                        # 大块算力：一把硬币
def _(v): return S('money-coins-pour')


@snd('pickupHP', -15)                       # 维修：卡扣 + 晶莹的光
def _(v): return mix((S('mechanical-latch-light'), 0, -2), (S('shimmer-short-soft'), 0.02, -1))


@snd('pickupEnergy', -16)
def _(v): return mix((S('shimmer-short-sparkle'), 0, 0), (S('digital-blip-clear'), 0, -6))


@snd('skill', -10)                          # 超载启动：轰鸣 + 气浪 + 能量
def _(v):
    return mix((S('boom-hit-medium'), 0, 0), (S('whoosh-medium-hard'), 0, -3), (S('shimmer-short-bright'), 0.06, -8),
               (trim(S('digital-power-up'), 0.75), 0.25, -6))


@snd('skillReady', -15)
def _(v): return mix((trim(S('digital-power-up'), 0.8), 0, 0), (fade(trim(S('tone-ding-high'), 0, 0.45), 0.001, 0.15), 0.02, -6))


@snd('skillEnd', -15)
def _(v): return S('digital-power-down')


@snd('buy', -13)
def _(v): return S('money-register')


@snd('deny', -15)
def _(v): return S('digital-denied')


@snd('refresh', -15)                        # 黑市刷新 / 抽取重掷
def _(v): return mix((S('mechanical-ratchet-light'), 0, 0), (S('appear-flip-quick'), 0.18, -3))


@snd('click', -17)
def _(v): return S('click-button-medium')


@snd('equip', -14)
def _(v): return S('mechanical-latch-heavy')


@snd('unequip', -15)
def _(v): return pitch(S('mechanical-latch-light'), 0.85)


@snd('wave', -13)                           # 新一波：吸气 → 重击
def _(v): return mix((S('reverse-whoosh-short-strong'), 0, 0), (S('impact-heavy-firm'), 0.47, 0))


@snd('rest', -17)
def _(v): return S('shimmer-long-soft')


@snd('warning', -12)                        # Boss 警报：基地两音警笛 ×2
def _(v): b = S('digital-breach'); return mix((b, 0, 0), (b, 0.95, 0))


@snd('rainWarn', -13)
def _(v): return pitch(S('digital-breach'), 1.12)


@snd('bossPhase', -9)
def _(v): return mix((S('cinematic-metal-big'), 0, 0), (S('boom-hit-medium'), 0, -2))


@snd('bossLock', -10)                       # 锁血：门闩落锁 + 钢铁回响
def _(v): return mix((S('mechanical-lock-heavy'), 0, 0), (fade(trim(S('cinematic-metal-big'), 0, 1.4), 0.001, 0.5), 0.33, -5))


@snd('bossCharge', -13)
def _(v): return mix((S('reverse-whoosh-long-strong'), 0, 0), (S('digital-power-up'), 0.2, -6))


@snd('ram', -10)                            # 撞击
def _(v): return mix((S('impact-heavy-hard'), 0, 0), (fade(trim(S('appear-burst'), 0, 0.4), 0.001, 0.12), 0, -5))


@snd('perfect', -14)
def _(v): return mix((fade(trim(S('tone-ding-high'), 0, 0.6), 0.001, 0.2), 0, 0), (S('shimmer-short-bright'), 0, -5))


@snd('leak', -14)
def _(v): return S('notification-failure-knock')


@snd('dodge', -15)
def _(v): return S('whoosh-fast-soft')


@snd('graze', -20)                          # 擦弹：子弹贴身掠过的风声
def _(v): return pitch(S('swish-soft'), 1.15)


@snd('combo', -15)
def _(v): return mix((S('tone-step-5'), 0, 0), (S('shimmer-short-sparkle'), 0.02, -7))


@snd('victory', -11)
def _(v): return S('sting-bold-long')


@snd('defeat', -12)
def _(v): return mix((S('faller-2s-strong'), 0, 0), (fade(trim(S('boom-drop-soft'), 0, 2.2), 0.001, 0.6), 0.05, -3))


@snd('zap', -14)                            # 特斯拉放电
def _(v):
    return mix((hp(trim(S('digital-interference'), 0.1, 0.42), 400), 0, 0), (hp(trim(S('digital-static'), 0, 0.14), 2500), 0, -2),
               (burst(0.05, 0.006, 3000, 12000, 81), 0, -4))


@snd('arc', -15, 2)                         # 电弧枪：短促的电火花
def _(v):
    return fade(mix((hp(trim(S('digital-static'), 0.05 + v * 0.1, 0.16 + v * 0.1), 1800), 0, 0), (burst(0.04, 0.005, 2500, 11000, 90 + v), 0, -1),
                    (pitch(S('digital-glitch-subtle'), 1.3), 0.005, -8)), 0.001, 0.03)


@snd('missile', -13)                        # 导弹点火升空
def _(v): return mix((S('whoosh-medium-hard'), 0, 0), (S('impact-light-hard'), 0, -2), (lp(noise(0.5, 100, 'pink'), 5000) * env(0.5, 0.15, 0.01), 0.02, -9))


@snd('rocket', -11)                         # 火箭弹齐射
def _(v):
    w = S('whoosh-fast-hard')
    return mix((S('impact-medium-firm'), 0, 0), (pitch(w, 0.92), 0, 0), (pitch(w, 1.04), 0.05, -1), (pitch(w, 0.98), 0.1, -2), (pitch(w, 1.1), 0.15, -3))


@snd('railCharge', -15)
def _(v): return fade(trim(S('digital-power-up'), 0, 0.6), 0.002, 0.12)


@snd('rail', -9)                            # 磁轨炮：撕裂空气的雷鸣
def _(v):
    return mix((fade(trim(S('cinematic-thunder-big'), 0, 1.1), 0.0005, 0.5), 0, 0), (pitch(S('swish-hard'), 0.8), 0, -2), (trim(S('impact-deep-hard'), 0, 0.7), 0, -4))


@snd('well', -12)                           # 引力井：空气被吸入 + 次低频下坠
def _(v): return mix((S('reverse-whoosh-medium-soft'), 0, 0), (S('bass-sub-drop-short'), 0.5, 0))


@snd('decoy', -15)
def _(v): return fade(trim(S('appear-materialise'), 0, 0.8), 0.002, 0.25)


@snd('intercept', -17)
def _(v): return mix((S('pop-small-out'), 0, 0), (pitch(S('impact-light-hard'), 1.6), 0, -6))


@snd('nukeArm', -15)
def _(v):
    beep = nth(S('time-countdown'), 0, 0.12)
    return mix(*[(beep, i * 0.12, 0) for i in range(4)])


@snd('nuke', -8)
def _(v):
    return fade(mix((S('cinematic-thunder-massive'), 0, 0), (S('boom-drop-strong'), 0, -2), (thump(70, 20, 1.6, 0.5), 0, -4)), 0.0005, 0.8)


@snd('heartbeat', -14)
def _(v):
    b = lp(pitch(trim(S('bass-808-short'), 0, 0.3), 0.72), 220)
    return mix((b, 0, 0), (b, 0.17, -3))


# —— 新武装 ——
@snd('shotgun', -11, 2)                     # 霰弹炮：爆裂 + 泵动上膛
def _(v):
    return mix((gun_core(110 + v, 'mechanical-switch-heavy', 0.7, 400, 5000, 0.02, (120, 45), -3), 0, 0),
               (fade(trim(S('impact-deep-hard'), 0, 0.5), 0.0005, 0.2), 0, -3), (S('mechanical-shutter-heavy'), 0.26, -12))


@snd('cannon', -11, 2)                      # 重炮：低沉的炮击
def _(v):
    return mix((fade(trim(S('impact-deep-hard'), 0, 0.6), 0.0005, 0.25), 0, 0), (thump(95 - v * 8, 38, 0.35, 0.09), 0, -2),
               (burst(0.12, 0.03, 300, 3000, 120 + v), 0, -6))


@snd('flak', -13, 2)                        # 高射弹空爆
def _(v):
    return mix((pitch(S('impact-medium-hard'), 1.1), 0, 0), (S('pop-large-out'), 0, -4), (lp(noise(0.25, 130 + v, 'brown'), 2500) * env(0.25, 0.05), 0, -5),
               (crackle(0.25, 60, 140 + v, 0.08), 0.01, -14))


@snd('flame', -16)                          # 喷火：气流 + 燃烧噼啪
def _(v):
    roar = fade(trim(S('whoosh-slow-soft'), 0.25, 0.65), 0.03, 0.12)
    return mix((roar, 0, 0), (lp(noise(0.4, 150, 'pink'), 3000) * env(0.4, 0.2, 0.03), 0, -6), (crackle(0.4, 90, 160, 0.3), 0, -12))


@snd('beam', -17)                           # 激光僚机：扫描束
def _(v): return mix((fade(trim(S('digital-scan-clear'), 0.1, 0.42), 0.005, 0.08), 0, 0), (thump(160, 150, 0.3, 0.2), 0, -12))


@snd('mine', -15)                           # 布雷
def _(v): return mix((S('mechanical-latch-light'), 0, 0), (S('pop-large-in'), 0.03, -4))


@snd('emp', -10)                            # 电磁脉冲
def _(v): return mix((S('boom-hit-soft'), 0, 0), (S('digital-power-down'), 0, -3), (hp(trim(S('digital-static'), 0, 0.4), 1500), 0, -5))


@snd('slow', -13)                           # 时滞场
def _(v): return mix((S('reverse-whoosh-long-soft'), 0, 0), (S('bass-sub-drop-short'), 1.1, -2))


@snd('orbitLock', -15)                      # 轨道打击锁定
def _(v): return fade(trim(S('riser-1s-strong'), 0.2), 0.01, 0.05)


@snd('orbitHit', -8)                        # 轨道打击命中
def _(v): return mix((fade(trim(S('cinematic-thunder-big'), 0, 1.6), 0.0005, 0.6), 0, 0), (S('boom-hit-strong'), 0, -3))


@snd('blade', -18)                          # 回旋刃
def _(v): return S('swish-medium')


@snd('charge', -15)                         # 蓄能炮蓄力完成
def _(v): return mix((trim(S('digital-power-up'), 0.55), 0, 0), (S('shimmer-short-bright'), 0.25, -10))


@snd('launch', -16)                         # 僚机弹射
def _(v): return mix((S('mechanical-slider-light'), 0, 0), (S('whoosh-fast-medium'), 0.1, -4))


# —— 模块 / 系统 ——
@snd('draft', -13)                          # 模块解密（抽取界面打开）
def _(v): return S('digital-decrypt')


@snd('pick', -13)                           # 选中模块
def _(v): return mix((S('appear-flip-quick'), 0, 0), (S('shimmer-short-bright'), 0.04, -3), (S('mechanical-latch-heavy'), 0.02, -6))


@snd('synergy', -11)                        # 流派协同激活
def _(v): return S('sting-bold-short')


@snd('rare', -14)                           # 稀有掉落
def _(v): return S('shimmer-medium-bright')


@snd('sectorClear', -12)
def _(v): return fade(trim(S('sting-tech-short'), 0, 2.6), 0.002, 0.6)


# —— 敌方 ——
@snd('shieldHit', -17, 2)                   # 子弹打在敌方护盾上
def _(v): return fade(trim(pitch(S('cinematic-metal-big'), 1.7 + v * 0.15), 0, 0.22), 0.0005, 0.1)


@snd('enemyCharge', -17)                    # 狙击 / 激光蓄力
def _(v): return fade(trim(S('digital-scan-subtle'), 0, 0.6), 0.005, 0.1)


@snd('enemyShot', -16)                      # 重型敌弹发射
def _(v): return mix((pitch(S('swish-hard'), 0.85), 0, 0), (pitch(S('impact-light-hard'), 0.8), 0, -4))


@snd('split', -14)                          # 分裂
def _(v): return pitch(fade(trim(S('appear-burst'), 0, 0.5), 0.001, 0.15), 1.2)


@snd('heal', -18)                           # 敌方维修
def _(v): return pitch(S('shimmer-short-soft'), 0.8)


@snd('cloak', -16)                          # 隐形
def _(v): return fade(trim(S('appear-dissolve'), 0, 0.7), 0.002, 0.25)


@snd('spawn', -16)                          # 母舰放出无人机
def _(v): return mix((S('mechanical-shutter-light'), 0, 0), (S('whoosh-fast-soft'), 0.03, -4))


@snd('gate', -18)                           # 激光门充能
def _(v): return fade(trim(S('digital-interference'), 0, 0.5), 0.01, 0.1)


# ───────────── 打包 ─────────────
def build():
    marker_at, first_at, gap = 0.05, 0.2, 0.09
    clips, sprite = [], {}
    t = first_at
    for name, (fn, target, nv) in SOUNDS.items():
        sprite[name] = []
        for v in range(nv):
            x = finish(fn(v), target)
            clips.append((t, x))
            sprite[name].append([round(t, 4), round(len(x) / SR, 4)])
            t += len(x) / SR + gap
    total = np.zeros(int((t + 0.2) * SR))
    total[int(marker_at * SR)] = 0.98            # 定位脉冲
    for st, x in clips:
        i = int(round(st * SR))
        total[i:i + len(x)] += x
    pcm = (np.clip(total, -1, 1) * 32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '112k', OUT_MP3],
                   input=pcm, check=True)
    src = open(AUDIO_JS, encoding='utf-8').read()
    a, b = src.index('/*SFXMAP*/'), src.index('/*ENDSFXMAP*/')
    body = json.dumps({'marker': marker_at, 'clips': sprite}, separators=(',', ':'))
    src = src[:a] + '/*SFXMAP*/' + body + src[b:]
    open(AUDIO_JS, 'w', encoding='utf-8').write(src)
    n = sum(len(v) for v in sprite.values())
    print(f'{len(sprite)} sounds / {n} clips, {t:.1f}s of audio -> {OUT_MP3} ({os.path.getsize(OUT_MP3) // 1024} KB)')


if __name__ == '__main__':
    build()
