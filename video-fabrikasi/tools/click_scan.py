# Ani süreksizlik (tık/cızırtı) taraması: 2. fark sinyalinin yerel RMS'e oranı
import sys, wave, numpy as np
w = wave.open(sys.argv[1]); sr = w.getframerate(); ch = w.getnchannels()
a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32).reshape(-1, ch) / 32768
x = a.mean(1); d2 = np.abs(np.diff(x, 2))
win = int(0.02 * sr); k = np.ones(win) / win
loc = np.sqrt(np.convolve(x ** 2, k, 'same'))[1:-1] + 1e-4
r = d2 / loc
idx = np.where(r > float(sys.argv[2]) if len(sys.argv) > 2 else r > 1.2)[0]
groups = []
for i in idx:
    if not groups or i - groups[-1][-1] > sr * 0.05: groups.append([i])
    else: groups[-1].append(i)
print(f"{sys.argv[1].split('/')[-1]}: tepe {np.abs(a).max():.3f}, şüpheli nokta {len(groups)}")
for g in groups[:12]: print(f"   t={g[0]/sr:7.3f}s oran={r[g].max():.2f}")
