#!/usr/bin/env bash
# Bağımlılıkları kurar: Python paketleri, Türkçe Piper ses modeli, Whisper (kalite kontrol), npm paketleri.
set -euo pipefail
P="$(cd "$(dirname "$0")/.." && pwd)"; cd "$P"
pip install piper-tts sherpa-onnx scipy numpy
mkdir -p voices build out
V=fahrettin-medium
[ -d voices/vits-piper-tr_TR-$V ] || { curl -sL https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-tr_TR-$V.tar.bz2 | tar xj -C voices; }
[ -d tools/sherpa-onnx-whisper-small ] || { curl -sL https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-whisper-small.tar.bz2 | tar xj -C tools; }
(cd web && npm ci)
echo "Kurulum tamam. Video üretmek için: ./uret.sh"
