# -*- coding: utf-8 -*-
"""Müzik + efekt sentezi ve miksaj (tamamen koddan, telifsiz).
Girdi: build/voice_proc.wav (48k mono), build/timeline.json, build/fx.json
Çıktı: build/mix.wav (48k stereo float, normalize öncesi), build/stems/*.wav
Tıklama önlemi: her olay yumuşak zarfla başlar/biter; filtreler sabit katsayılı (SOS) ve
taramalar sabit filtre bankası arasında çapraz geçişle yapılır (zamanla değişen filtre yok)."""
import json, os, wave
import numpy as np
from scipy.signal import butter, sosfilt, sosfiltfilt

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SR = 48000
tl = json.load(open(f"{ROOT}/build/timeline.json"))
fx = json.load(open(f"{ROOT}/build/fx.json"))
SC = {s["id"]: s for s in tl["scenes"]}
C = {k: v["t0"] for k, v in tl["cues"].items()}
DUR = tl["duration"] + 0.6
N = int(DUR * SR)
rng = np.random.default_rng(1234)


def read_wav(p):
    w = wave.open(p); a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
    return a.reshape(-1, w.getnchannels()).mean(1) if w.getnchannels() > 1 else a


def write_wav(p, a):
    a = np.atleast_2d(a.T).T if a.ndim == 1 else a
    pcm = (np.clip(a, -1, 1) * 32767).astype(np.int16)
    with wave.open(p, "wb") as w:
        w.setnchannels(pcm.shape[1] if pcm.ndim > 1 else 1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())


def tvec(d):
    return np.arange(int(d * SR)) / SR


def fade(x, a=0.004, r=0.01):
    n = len(x); na, nr = min(n, int(a * SR)), min(n, int(r * SR))
    if na: x[:na] *= np.sin(np.linspace(0, np.pi / 2, na)) ** 2
    if nr: x[-nr:] *= np.cos(np.linspace(0, np.pi / 2, nr)) ** 2
    return x


def bp(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, hi], "bandpass", fs=SR, output="sos"), x)


def hp(x, f, order=2):
    return sosfilt(butter(order, f, "highpass", fs=SR, output="sos"), x)


def lp(x, f, order=2):
    return sosfilt(butter(order, f, "lowpass", fs=SR, output="sos"), x)


def glide(f0, f1, d, curve="exp"):
    t = tvec(d)
    f = f0 * (f1 / f0) ** (t / d) if curve == "exp" else f0 + (f1 - f0) * t / d
    return np.sin(2 * np.pi * np.cumsum(f) / SR)


def place(bus, x, t, pan=0.0, gain=1.0):
    """Mono sinyali stereo veriyoluna eşit-güç pan ile yerleştir."""
    i = int(t * SR)
    if i >= len(bus): return
    x = x[: len(bus) - i]
    if i < 0: x = x[-i:]; i = 0
    l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    bus[i:i + len(x), 0] += x * gain * l
    bus[i:i + len(x), 1] += x * gain * r


def sweep_noise(d, f_start, f_end, seed):
    """Sabit bant filtre bankası arasında çapraz geçişle frekans taraması (kararsızlık/cızırtı yok)."""
    g = np.random.default_rng(seed); n = g.standard_normal(int(d * SR))
    centers = np.geomspace(150, 9000, 14)
    bands = [bp(n, c / 1.5, min(c * 1.5, SR / 2 - 100)) for c in centers]
    t = tvec(d); fc = f_start * (f_end / f_start) ** (t / d)
    pos = np.interp(np.log(fc), np.log(centers), np.arange(len(centers)))
    out = np.zeros_like(n)
    for k, b in enumerate(bands):
        w = np.clip(1 - np.abs(pos - k), 0, 1)
        out += b * w
    return out


# ---------- efektler ----------
def sfx_impact(a):
    d = 2.2; t = tvec(d)
    boom = glide(95, 32, 0.9) ; boom = np.pad(boom, (0, len(t) - len(boom)), constant_values=0) if len(boom) < len(t) else boom[: len(t)]
    boom *= np.exp(-t * 2.6)
    sub = np.sin(2 * np.pi * 42 * t) * np.exp(-t * 1.6) * 0.6
    crack = hp(rng.standard_normal(len(t)), 1800) * np.exp(-t * 55) * 0.5
    body = bp(rng.standard_normal(len(t)), 120, 900) * np.exp(-t * 9) * 0.35
    tail = lp(rng.standard_normal(len(t)), 600) * np.exp(-t * 3) * 0.12
    return fade((boom + sub + crack + body + tail) * a * 0.9, 0.002, 0.3)


def sfx_hit(a):
    d = 0.35; t = tvec(d)
    th = glide(170, 60, d) * np.exp(-t * 22)
    cl = bp(rng.standard_normal(len(t)), 2000, 6000) * np.exp(-t * 120) * 0.35
    return fade((th + cl) * a * 0.55, 0.001, 0.05)


def sfx_stamp(a):
    d = 0.6; t = tvec(d)
    th = glide(130, 48, 0.25); th = np.pad(th, (0, len(t) - len(th))) * np.exp(-t * 12)
    mid = bp(rng.standard_normal(len(t)), 500, 2600) * np.exp(-t * 35) * 0.7
    return fade((th + mid) * a * 0.75, 0.001, 0.08)


def sfx_whoosh(a, d, seed):
    t = tvec(d)
    x = sweep_noise(d, 350, 5200, seed)
    env = np.sin(np.pi * np.clip(t / d, 0, 1)) ** 1.6
    return fade(x * env * a * 0.5, 0.01, 0.05)


def sfx_riser(a, d, seed):
    t = tvec(d)
    x = sweep_noise(d, 250, 7000, seed) * 0.6
    tone = glide(180, 720, d) * 0.18 + glide(181.5, 724, d) * 0.18
    env = (t / d) ** 2.2
    return fade((x + tone) * env * a * 0.6, 0.02, 0.012)


def sfx_brake(a, d):
    t = tvec(d)
    tone = glide(620, 70, d) * (0.6 + 0.4 * np.sin(2 * np.pi * 18 * t))
    nz = sweep_noise(d, 3000, 300, 77) * 0.4
    env = np.minimum(1, t / 0.05) * (1 - (t / d) ** 3)
    return fade((tone * 0.35 + nz) * env * a * 0.5, 0.01, 0.03)


def tick(f=2600):
    t = tvec(0.012)
    return fade((np.sin(2 * np.pi * f * t) + 0.5 * np.sin(2 * np.pi * f * 0.47 * t)) * np.exp(-t * 400), 0.0005, 0.004)


# ---------- müzik ----------
BPM = 96; BEAT = 60 / BPM
NOTE = lambda m: 440 * 2 ** ((m - 69) / 12)
# Dm - Bb - Gm - A (her biri 2 ölçü = 8 vuruş)
CHORDS = [[50, 53, 57, 62], [46, 50, 53, 58], [43, 50, 55, 58], [45, 49, 52, 57]]
ROOTS = [38, 34, 31, 33]


def pad_note(f, d, seed):
    t = tvec(d); g = np.random.default_rng(seed)
    out = np.zeros((len(t), 2))
    for ch, det in enumerate([-0.07, 0.07]):
        ff = f * 2 ** (det / 12)
        ph = g.random() * 6.28
        s = sum(np.sin(2 * np.pi * ff * k * t + ph * k) / k ** 1.6 for k in range(1, 9))
        s *= 1 + 0.15 * np.sin(2 * np.pi * (0.2 + 0.05 * ch) * t)
        out[:, ch] = s
    return out


def music():
    bus = np.zeros((N, 2))
    bar = BEAT * 8
    n_ch = int(np.ceil(DUR / bar)) + 1
    for i in range(n_ch):
        t0 = i * bar - 0.4
        ci = i % 4
        d = bar + 1.2
        chord = np.zeros((int(d * SR), 2))
        for k, m in enumerate(CHORDS[ci]):
            chord += pad_note(NOTE(m), d, 100 * i + k) * (0.22 if k else 0.3)
        env = np.ones(len(chord)); na = int(0.7 * SR); nr = int(1.0 * SR)
        env[:na] = np.sin(np.linspace(0, np.pi / 2, na)) ** 2; env[-nr:] = np.cos(np.linspace(0, np.pi / 2, nr)) ** 2
        chord *= env[:, None]
        chord[:, 0] = lp(chord[:, 0], 1400); chord[:, 1] = lp(chord[:, 1], 1400)
        i0 = int(t0 * SR)
        a, b = max(0, i0), min(N, i0 + len(chord))
        if b > a: bus[a:b] += chord[a - i0:b - i0] * 0.16
        # bas nabzı (her vuruş)
        for bt in range(8):
            tb = i * bar + bt * BEAT
            if tb >= DUR: break
            dd = 0.42; tt = tvec(dd)
            f = NOTE(ROOTS[ci] - 12 + 12)
            x = (np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(2 * np.pi * 2 * f * tt)) * np.exp(-tt * 7)
            place(bus, fade(x, 0.006, 0.05), tb, 0, 0.22 if bt % 2 == 0 else 0.14)
            # tik-tak (gerilim saati) – 8'lik
            for half in (0, 0.5):
                th = tb + half * BEAT
                nz = hp(rng.standard_normal(int(0.03 * SR)), 6000) * np.exp(-tvec(0.03) * 160)
                place(bus, fade(nz, 0.0005, 0.005), th, 0.35 if half else -0.35, 0.05 if half else 0.075)
    # yoğunluk eğrisi: "neden kapanmıyor" bölümünde artar, "kim var?" öncesi kısa sessizlik, kapanışta söner
    t = np.arange(N) / SR
    lvl = np.ones(N)
    lvl *= 0.75 + 0.25 * np.clip((t - SC["why"]["t0"]) / 2, 0, 1) * (t < C["who"] - 0.45)
    gap0, gap1 = C["who"] - 0.45, C["who"]
    m = (t > gap0) & (t < gap1); lvl[m] *= np.clip(1 - (t[m] - gap0) / 0.12, 0.05, 1)
    lvl *= np.clip(1 - (t - (DUR - 2.0)) / 2.0, 0, 1)
    lvl *= np.clip(t / 0.05, 0, 1)
    return bus * lvl[:, None]


def build_sfx():
    bus = np.zeros((N, 2))
    seed = 0
    for e in fx["events"]:
        seed += 1; ty, t, a = e["type"], e["t"], e["a"]
        if ty == "impact": place(bus, sfx_impact(a), t, 0, 0.9)
        elif ty == "hit": place(bus, sfx_hit(a), t, (seed % 5 - 2) * 0.15, 0.8)
        elif ty == "stamp": place(bus, sfx_stamp(a), t, 0, 0.9)
        elif ty == "whoosh":
            x = sfx_whoosh(a, e["dur"], seed)
            half = len(x) // 2
            place(bus, x[:half], t, -0.5, 0.8); place(bus, x[half:], t + half / SR, 0.5, 0.8)
        elif ty == "riser": place(bus, sfx_riser(a, e["dur"], seed), t, 0, 0.8)
        elif ty == "brake": place(bus, sfx_brake(a, e["dur"]), t, 0, 0.8)
        elif ty == "count":
            nt = 18
            for k in range(1, nt):
                pk = -np.log2(1 - k / nt) / 10
                if pk > 1: break
                place(bus, tick(2400 + 40 * k), t + pk * e["dur"], 0.2 * np.sin(k), 0.16)
    return bus


def main():
    os.makedirs(f"{ROOT}/build/stems", exist_ok=True)
    v = read_wav(f"{ROOT}/build/voice_proc.wav")
    voice = np.zeros(N); voice[: min(N, len(v))] = v[:N]
    mus = music(); sfx = build_sfx()
    # ducking: konuşma zarfına göre müziği kıs (atak 30 ms, bırakma 350 ms)
    e = np.abs(voice); e = lp(e, 12, 1)
    env = np.zeros_like(e); g = 0.0
    a_c, r_c = np.exp(-1 / (0.03 * SR)), np.exp(-1 / (0.35 * SR))
    th = np.percentile(e[e > 1e-4], 40) if np.any(e > 1e-4) else 0.01
    on = (e > th * 0.5).astype(float)
    for i in range(0, N, 48):  # 1 ms çözünürlükte yumuşatma
        x = on[i]; c = a_c if x > g else r_c; c = c ** 48; g = c * g + (1 - c) * x; env[i:i + 48] = g
    duck = 1 - 0.6 * env
    mus *= duck[:, None]
    sfx_duck = 1 - 0.25 * env
    sfx *= sfx_duck[:, None]
    mix = np.zeros((N, 2))
    mix += voice[:, None] * 1.0
    mix += mus * 1.0
    mix += sfx * 0.5
    write_wav(f"{ROOT}/build/stems/music.wav", mus * 1.0)
    write_wav(f"{ROOT}/build/stems/sfx.wav", sfx * 0.5)
    pk = np.abs(mix).max()
    mix *= 0.89 / max(pk, 1e-6)
    write_wav(f"{ROOT}/build/mix.wav", mix)
    print(f"miks: {N / SR:.2f}s, tepe öncesi {pk:.3f}")


if __name__ == "__main__":
    main()
