#!/usr/bin/env bash
# Video Fabrikası: senaryo.py'den uçtan uca video üretir.
#   ./uret.sh            -> out/fon-krizi.mp4
# Adımlar: TTS + zamanlama -> efekt olayları -> ses işleme -> müzik/efekt/miks -> 3D kare render -> birleştirme
set -euo pipefail
P="$(cd "$(dirname "$0")" && pwd)"
cd "$P"
WORKERS="${WORKERS:-4}"
FPS=30
mkdir -p build/seg out

echo "1/6 Seslendirme ve kelime zamanlaması"
python3 tools/tts.py
echo "2/6 Efekt olay listesi"
python3 tools/fx.py
cp build/timeline.json build/fx.json web/

echo "3/6 Ses işleme (EQ, exciter, de-esser, kompresör, limiter)"
ffmpeg -v error -y -i build/voice.wav -af "volume=0.6,aresample=48000:resampler=soxr,highpass=f=75:p=2,equalizer=f=220:t=q:w=1.1:g=-2.5,equalizer=f=3300:t=q:w=1.0:g=3,equalizer=f=7500:t=q:w=0.8:g=2.5,aexciter=amount=1.2:drive=6:blend=0:freq=5000:ceil=16000,deesser=i=0.4,acompressor=threshold=-21dB:ratio=3.2:attack=4:release=90:makeup=2,alimiter=limit=0.89:attack=2:release=40:level=disabled" -ac 1 build/voice_proc.wav

echo "4/6 Müzik, efektler, miks"
python3 tools/audio.py

echo "5/6 3D kare render ($WORKERS işçi)"
DUR=$(python3 -c "import json;print(json.load(open('build/timeline.json'))['duration'])")
N=$(python3 -c "import math;print(math.ceil($DUR*$FPS))")
for i in $(seq 0 $((WORKERS-1))); do
  a=$((N*i/WORKERS)); b=$((N*(i+1)/WORKERS))
  node tools/render.js $a $b $FPS "$P/build/seg/s$i.mp4" > "$P/build/seg/log$i.txt" 2>&1 &
done
wait

echo "6/6 Birleştirme + -14 LUFS ses normalizasyonu"
: > build/seg/list.txt
for i in $(seq 0 $((WORKERS-1))); do echo "file '$P/build/seg/s$i.mp4'" >> build/seg/list.txt; done
ffmpeg -v error -y -f concat -safe 0 -i build/seg/list.txt -c copy build/video_only.mp4
M=$(ffmpeg -hide_banner -i build/mix.wav -af loudnorm=I=-14:TP=-1.5:LRA=9:print_format=json -f null - 2>&1 | python3 -c "import sys,json,re;t=sys.stdin.read();d=json.loads(t[t.rindex('{'):]);print(f\"measured_I={d['input_i']}:measured_TP={d['input_tp']}:measured_LRA={d['input_lra']}:measured_thresh={d['input_thresh']}:offset={d['target_offset']}\")")
ffmpeg -v error -y -i build/video_only.mp4 -i build/mix.wav \
  -af "loudnorm=I=-14:TP=-1.5:LRA=9:$M:linear=true,aresample=48000" \
  -map 0:v -map 1:a -c:v libx264 -preset slow -crf 17 -profile:v high -pix_fmt yuv420p -r $FPS \
  -c:a aac -b:a 256k -movflags +faststart -shortest out/fon-krizi.mp4
echo "Hazır: $P/out/fon-krizi.mp4"
