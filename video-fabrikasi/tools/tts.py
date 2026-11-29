# -*- coding: utf-8 -*-
"""Senaryoyu seslendirir ve kelime düzeyinde zaman çizelgesi üretir.

Çıktılar:
  build/voice.wav      tek parça seslendirme (22.05 kHz mono)
  build/timeline.json  sahneler, cümleler, kelimeler (ekran metni, başlangıç/bitiş), ipuçları
"""
import json, re, sys, wave, os
import numpy as np
from piper import PiperVoice, SynthesisConfig

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
from senaryo import SCENES

VOICE = os.environ.get("VOICE", "fahrettin")
LEN_SCALE = float(os.environ.get("LEN_SCALE", "0.93"))
VDIR = f"{ROOT}/voices/vits-piper-tr_TR-{VOICE}-medium"
SR = 22050
GAP_SENT = 0.26     # cümleler arası
GAP_SCENE = 0.55    # sahneler arası (geçiş efekti için nefes)
LEAD_IN = 0.12

TOK = re.compile(r"\{([^|}]*)\|([^}]*)\}((?:\^\w+)?)|([^\s{]+)")
PUNCT_PAUSE = set(",;:?.!")


def tokenize(sentence):
    toks = []
    for m in TOK.finditer(sentence):
        if m.group(4) is not None:
            raw = m.group(4)
            cue = None
            if "^" in raw:
                raw, cue = raw.split("^", 1)
            show = say = raw
        else:
            show, say = m.group(1), m.group(2)
            cue = m.group(3)[1:] if m.group(3) else None
        toks.append({"show": show, "say": say, "cue": cue})
    return toks


def say_text(toks):
    return " ".join(t["say"] for t in toks).replace("'", "")


def weight(t):
    letters = re.sub(r"[^\wçğıöşüÇĞİÖŞÜ]", "", t["say"])
    return max(1, len(letters)) + 1.5  # +1.5: kelime başı/sonu geçiş payı


def synth(voice, text):
    cfg = SynthesisConfig(length_scale=LEN_SCALE, noise_scale=0.6, noise_w_scale=0.75)
    chunks = [c.audio_float_array for c in voice.synthesize(text, syn_config=cfg)]
    return np.concatenate(chunks).astype(np.float32)


def env(a, win=0.01):
    n = int(SR * win)
    m = len(a) // n
    return np.sqrt((a[: m * n].reshape(m, n) ** 2).mean(1) + 1e-12), win


def speech_bounds(a):
    e, w = env(a)
    th = max(e.max() * 0.04, 1e-4)
    idx = np.where(e > th)[0]
    return idx[0] * w, (idx[-1] + 1) * w


def internal_gaps(a, s0, s1):
    """Konuşma içindeki sessizlikler: [(başlangıç, bitiş)]"""
    e, w = env(a)
    th = max(e.max() * 0.05, 1e-4)
    silent = e < th
    gaps, i = [], 0
    while i < len(silent):
        if silent[i]:
            j = i
            while j < len(silent) and silent[j]:
                j += 1
            g0, g1 = i * w, j * w
            if g0 > s0 + 0.05 and g1 < s1 - 0.05 and (g1 - g0) >= 0.06:
                gaps.append((g0, g1))
            i = j
        else:
            i += 1
    return gaps


def align(toks, a):
    """Cümle içi kelime zamanlaması: noktalama duraklarını gerçek sessizliklere eşle,
    her parça içinde harf ağırlığına göre dağıt."""
    s0, s1 = speech_bounds(a)
    # noktalama sınırları (son kelime hariç)
    bounds = [i for i, t in enumerate(toks[:-1]) if t["say"][-1] in PUNCT_PAUSE]
    gaps = internal_gaps(a, s0, s1)
    chosen = []
    if bounds and gaps:
        top = sorted(gaps, key=lambda g: g[1] - g[0], reverse=True)[: len(bounds)]
        chosen = sorted(top)
    # bound sayısı kadar boşluk bulunamadıysa, bulunanları ağırlık oranına en yakın sınırlara eşle
    total_w = sum(weight(t) for t in toks)
    cum, acc = [], 0
    for t in toks:
        acc += weight(t)
        cum.append(acc / total_w)
    mapping = {}
    used = set()
    for g in chosen:
        frac = ((g[0] + g[1]) / 2 - s0) / (s1 - s0)
        best = min((b for b in bounds if b not in used), key=lambda b: abs(cum[b] - frac), default=None)
        if best is not None:
            used.add(best)
            mapping[best] = g
    # parçalar
    segs, start_tok, t_cursor = [], 0, s0
    for b in sorted(mapping):
        g = mapping[b]
        segs.append((start_tok, b, t_cursor, g[0]))
        start_tok, t_cursor = b + 1, g[1]
    segs.append((start_tok, len(toks) - 1, t_cursor, s1))
    for (i0, i1, ta, tb) in segs:
        ws = [weight(toks[k]) for k in range(i0, i1 + 1)]
        tot = sum(ws)
        t = ta
        for k, wv in zip(range(i0, i1 + 1), ws):
            d = (tb - ta) * wv / tot
            toks[k]["t0"], toks[k]["t1"] = t, t + d
            t += d
    return toks


def main():
    voice = PiperVoice.load(f"{VDIR}/tr_TR-{VOICE}-medium.onnx", config_path=f"{VDIR}/tr_TR-{VOICE}-medium.onnx.json")
    audio = [np.zeros(int(SR * LEAD_IN), np.float32)]
    t = LEAD_IN
    out = {"scenes": [], "cues": {}, "words": []}
    for si, sc in enumerate(SCENES):
        scene = {"id": sc["id"], "t0": t, "sentences": []}
        for k, sent in enumerate(sc["sentences"]):
            toks = tokenize(sent)
            a = synth(voice, say_text(toks))
            align(toks, a)
            for tk in toks:
                tk["t0"] = round(tk["t0"] + t, 3)
                tk["t1"] = round(tk["t1"] + t, 3)
                if tk["cue"]:
                    out["cues"][tk["cue"]] = {"t0": tk["t0"], "t1": tk["t1"], "scene": sc["id"]}
                out["words"].append({"show": tk["show"], "t0": tk["t0"], "t1": tk["t1"], "scene": sc["id"], "sent": f"{si}.{k}"})
            scene["sentences"].append({"t0": round(t, 3), "t1": round(t + len(a) / SR, 3), "text": sent})
            audio.append(a)
            t += len(a) / SR
            last = k == len(sc["sentences"]) - 1
            gap = (GAP_SCENE if si < len(SCENES) - 1 else 0.9) if last else GAP_SENT
            audio.append(np.zeros(int(SR * gap), np.float32))
            t += gap
        scene["t1"] = round(t, 3)
        scene["t0"] = round(scene["t0"], 3)
        out["scenes"].append(scene)
    full = np.concatenate(audio)
    out["duration"] = round(len(full) / SR, 3)
    out["voice"] = VOICE
    pcm = (np.clip(full, -1, 1) * 32767).astype(np.int16)
    with wave.open(f"{ROOT}/build/voice.wav", "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
    json.dump(out, open(f"{ROOT}/build/timeline.json", "w"), ensure_ascii=False, indent=1)
    print(f"süre: {out['duration']:.2f}s, kelime: {len(out['words'])}, ipucu: {len(out['cues'])}")
    for s in out["scenes"]:
        print(f"  {s['id']:<11} {s['t0']:6.2f} -> {s['t1']:6.2f}")


if __name__ == "__main__":
    main()
