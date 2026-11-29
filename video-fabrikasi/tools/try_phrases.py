import sys, os, numpy as np, sherpa_onnx
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, ROOT)
from tools.tts import synth, PiperVoice, VDIR, VOICE, SR
v = PiperVoice.load(f"{VDIR}/tr_TR-{VOICE}-medium.onnx", config_path=f"{VDIR}/tr_TR-{VOICE}-medium.onnx.json")
M = f"{ROOT}/tools/sherpa-onnx-whisper-small"
rec = sherpa_onnx.OfflineRecognizer.from_whisper(encoder=f"{M}/small-encoder.int8.onnx", decoder=f"{M}/small-decoder.int8.onnx", tokens=f"{M}/small-tokens.txt", language="tr", num_threads=4)
for p in sys.argv[1:]:
    a = synth(v, p); a = np.concatenate([np.zeros(4000,np.float32), a, np.zeros(11025,np.float32)]); s = rec.create_stream(); s.accept_waveform(SR, a); rec.decode_stream(s); print(f"{p!r:55} -> {s.result.text.strip()}")
