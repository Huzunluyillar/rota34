# Video Fabrikası (test sürümü)

`senaryo.py` içindeki metinden uçtan uca dikey (1080x1920, 30 fps) bilgi videosu üretir:
seslendirme, kelime kelime altyazı, 3D sahneler, kinetik tipografi, koddan sentezlenmiş müzik ve efektler.

```
./tools/kurulum.sh   # bir kez: bağımlılıklar + ses modeli
./uret.sh            # -> out/fon-krizi.mp4
```

Hazır çıktı: `../video-cikti/fon-krizi.mp4` (1080x1920, 79,7 sn).

## Akış
| Adım | Dosya | Ne yapar |
|---|---|---|
| 1 | `tools/tts.py` | Cümle cümle seslendirir, sessizlik analiziyle kelime zamanlarını çıkarır → `build/timeline.json` |
| 2 | `tools/fx.py` | Tüm efekt olaylarını (darbe, geçiş, sayaç…) tek listede üretir → `build/fx.json` |
| 3 | ffmpeg | Ses işleme: EQ, exciter, de-esser, kompresör, limiter |
| 4 | `tools/audio.py` | Müzik (Re minör, 96 BPM), efektler, ducking, miks |
| 5 | `web/` + `tools/render.js` | Three.js + HTML sahneleri, Chromium'da kare kare deterministik render (paralel) |
| 6 | ffmpeg | Birleştirme, -14 LUFS (YouTube/TikTok/Instagram standardı) |

Kalite kontrol araçları: `tools/asr_qa.py` (Whisper ile telaffuz kontrolü), `tools/click_scan.py` (cızırtı/tık taraması), `tools/preview.js` (tek kare önizleme).

## Senaryo işaretleme
- `{ekranda|seslendirilen}`: altyazıda soldaki görünür, seslendirmede sağdaki okunur (rakamlar için)
- `kelime^ipucu`: o kelime söylendiği anda animasyonu tetikler

## Seslendirme
Şu an: **Piper `tr_TR-fahrettin-medium`** (açık kaynak, ücretsiz, çevrimdışı).
Google Cloud TTS'e geçmek için `tools/tts.py` içindeki `synth()` fonksiyonunu değiştirmek yeterli.
Google'ın SSML `<mark>` etiketleri kelime zamanlarını doğrudan verir; bu durumda zamanlama tahmini yerine kesin olur.
Satın almadan önce Google'ın ses listesinde Türkçe için hangi seviyelerin (Standard / WaveNet / Neural2 / Chirp HD) sunulduğunu kontrol edin; en doğal olanı seçin.
