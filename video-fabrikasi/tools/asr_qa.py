# Whisper ile seslendirme kalite kontrolü: her cümleyi tanıyıp metinle karşılaştırır.
import json, sys, wave, re, os, difflib
import numpy as np, sherpa_onnx
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
M = f"{ROOT}/tools/sherpa-onnx-whisper-small"
rec = sherpa_onnx.OfflineRecognizer.from_whisper(encoder=f"{M}/small-encoder.int8.onnx", decoder=f"{M}/small-decoder.int8.onnx",
        tokens=f"{M}/small-tokens.txt", language="tr", task="transcribe", num_threads=4)
wav = sys.argv[1]; tl = json.load(open(sys.argv[2]))
w = wave.open(wav); sr = w.getframerate(); a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32)/32768
def norm(s): return re.sub(r"[^\wçğıöşü ]", "", s.lower().replace("i̇","i").replace("I","ı")).split()
sys.path.insert(0, ROOT); from tools.tts import tokenize, say_text
tot_err = tot = 0
for sc in tl["scenes"]:
    for s in sc["sentences"]:
        seg = np.concatenate([np.zeros(4000,np.float32), a[int(s["t0"]*sr):int(s["t1"]*sr)], np.zeros(11025,np.float32)])
        st = rec.create_stream(); st.accept_waveform(sr, seg); rec.decode_stream(st)
        hyp = st.result.text.strip(); ref = say_text(tokenize(s["text"]))
        r, h = norm(ref), norm(hyp)
        sm = difflib.SequenceMatcher(None, r, h); err = sum(max(i2-i1, j2-j1) for op,i1,i2,j1,j2 in sm.get_opcodes() if op!="equal")
        tot_err += err; tot += len(r)
        if err: print(f"  [{err}] REF: {' '.join(r)}\n      HYP: {' '.join(h)}")
print(f"WER≈ {tot_err/tot*100:.1f}%  ({tot_err}/{tot})")
