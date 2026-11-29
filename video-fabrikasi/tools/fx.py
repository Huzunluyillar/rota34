# -*- coding: utf-8 -*-
"""Görsel ve ses efektleri için ortak olay listesi (tek doğruluk kaynağı).
Hem render motoru (sarsıntı, flaş, sayaçlar) hem ses tasarımı bu dosyayı kullanır."""
import json, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
tl = json.load(open(f"{ROOT}/build/timeline.json"))
C = {k: v["t0"] for k, v in tl["cues"].items()}
SC = {s["id"]: s for s in tl["scenes"]}
S = lambda sid, k: SC[sid]["sentences"][k]["t0"]

ev = []
def add(t, typ, a=1.0, **kw):
    ev.append(dict(t=round(t, 3), type=typ, a=a, **kw))

# Büyük darbeler (ekran sarsıntısı + flaş + derin bas vuruşu)
for t, a in [(0.08, 1.0), (C["lock"], 0.9), (SC["title"]["t0"] + 0.05, 0.8), (C["crash"], 0.85),
             (C["funds"], 0.7), (C["siyasi"], 0.9), (S("why", 0) + 0.04, 0.85), (C["who"], 1.0),
             (C["notclosed"], 0.8)]:
    add(t, "impact", a)
# Kart/öğe girişleri (kısa vurgu)
for k in ["q1", "q2", "q3", "gain", "pct98", "paid", "poll", "resign", "minister", "opp", "cost",
          "list", "resignq", "gov", "govq", "suspects", "arrested", "paidend", "follow", "investors"]:
    add(C[k] - 0.02, "hit", 0.6)
add(C["indict"], "stamp", 0.9)
add(C["lock"] + 0.12, "stamp", 0.8)
# Sahne geçişleri
for s in tl["scenes"][1:]:
    add(s["t0"] - 0.22, "whoosh", 0.8, dur=0.55)
# Alt sahne geçişleri
for sid, ks in [("what", [1, 2]), ("bill", [1]), ("politics", [1, 2]), ("why", [1, 2, 3])]:
    for k in ks:
        add(S(sid, k) - 0.12, "whoosh", 0.45, dur=0.4)
# Gerilim yükselişleri
add(S("why", 0) - 1.4, "riser", 0.7, dur=1.4)
add(C["who"] - 1.6, "riser", 0.8, dur=1.6)
# Fren (ödemeler durdu)
add(C["stop"] - 0.75, "brake", 0.8, dur=0.75)
# Sayaçlar: görsel sayma süresi + tik sesi
counts = {"investors": 1.1, "crash": 0.9, "funds": 1.3, "gain": 1.5, "pct98": 1.1, "paid": 1.1,
          "poll": 1.0, "cost": 1.1, "suspects": 1.5, "arrested": 1.1}
for k, d in counts.items():
    add(C[k], "count", 0.5, dur=d, name=k)

ev.sort(key=lambda e: e["t"])
json.dump({"events": ev, "counts": {k: {"t": C[k], "dur": d} for k, d in counts.items()}},
          open(f"{ROOT}/build/fx.json", "w"), ensure_ascii=False, indent=1)
print(len(ev), "olay")
