# -*- coding: utf-8 -*-
"""
Video senaryosu: 2026 Türkiye Fon Krizi (28 Kasım 2026 itibarıyla).

İşaretleme:
  {ekranda|seslendirilen}  -> altyazıda solda yazan, seslendirmede sağdaki okunur
  ^ipucu                   -> o kelime söylendiği anda görsel ipucu (animasyon tetikleyici)

Doğrulanan bilgiler ve kaynakları (çoklu kaynakla çapraz kontrol):
  - 15 Eylül 2026: fon ödemelerinde temerrüt; 15-16 Eylül Borsa İstanbul'da %10'a varan düşüş
    (Vikipedi "2026 Türkiye fon krizi", Euronews 26.09.2026)
  - SPK: 7 portföy yönetim şirketine ait 131 fon tasfiye (Euronews, SPK bültenleri 2026/60-61)
  - 455.758 yatırımcı, %98'ine ödeme, 199,25 milyar TL (Yılmaz-Şimşek-Gürlek ortak basın toplantısı 26.11.2026; NTV, Oksijen)
  - 638 şüpheli, 138 tutuklu, iddianame yazım aşaması (Adalet Bakanı Gürlek, 26.11.2026)
  - Haksız kazanç 187,6 milyar TL (Adalet Bakanı Gürlek açıklaması; Euronews)
  - BDDK Başkanı Kavcıoğlu 11 Kasım'da istifa; 26 Kasım soruşturma izni (Diken, Vikipedi)
  - Eski bakan 6 Kasım tutuklandı, 24 Kasım adli kontrolle tahliye (Diken infografik)
  - ASAL: AK Parti %33,8 (Eylül) -> %29,7 (Kasım); GENAR ~3 puan; diğer tahminler ~6 puana kadar (BirGün, Cumhuriyet, TR Haberleri)
  - Özgür Özel: 90 milyar $ maliyet İDDİASI, isim listesi ve istifa çağrısı (Sözcü, Yeni Ankara)
  - Erdoğan: "sorumlular tek tek hesap verecek" (Bloomberg aktarımı)
"""

SCENES = [
    {"id": "hook", "sentences": [
        "{15|On beş} {Eylül.|Eylül.}^date",
        "{455|Dört yüz elli beş}^investors bin yatırımcının parası, bir gecede kilitlendi.^lock",
    ]},
    {"id": "title", "sentences": [
        "Türkiye, son yılların en büyük fon skandalını^title konuşuyor.",
        "Ne oldu?^q1 Kim kaybetti?^q2 Ve bu dosya, neden kapanmıyor?^q3",
    ]},
    {"id": "what", "sentences": [
        "Hisse değerlerinin şişirildiği iddia edilen fonlarda, ödemeler durdu.^stop",
        "Borsa İstanbul, iki günde {%10'a|yüzde ona}^crash varan düşüş yaşadı.",
        "{SPK,|Sermaye Piyasası Kurulu,} yedi portföy şirketine ait, {131|yüz otuz bir}^funds fonu tasfiyeye aldı.",
    ]},
    {"id": "bill", "sentences": [
        "Adalet Bakanlığına göre haksız kazanç, {187,6|yüz seksen yedi virgül altı}^gain milyar liraya ulaştı.",
        "Hükümet ise yatırımcıların {%98'ine,|yüzde doksan sekizine,}^pct98 toplam {199|yüz doksan dokuz}^paid milyar lira ödendiğini açıkladı.",
    ]},
    {"id": "politics", "sentences": [
        "Ama asıl fatura,^bill2 siyasi.^siyasi",
        "Anketlere göre {AK Parti,|Ak Parti,} Eylül ayından bu yana {3|üç}^poll ila {6|altı} puan kaybetti.",
        "{BDDK|Be De De Ka} Başkanı istifa etti.^resign Eski bir bakan tutuklandı,^minister sonra adli kontrolle serbest bırakıldı.",
    ]},
    {"id": "opposition", "sentences": [
        "Muhalefet^opp cephesinde ise sert bir dil var.",
        "Özgür Özel, ekonomiye maliyetin {90|doksan}^cost milyar dolar olduğunu iddia ediyor; isim listesinin^list açıklanmasını ve istifa istiyor.^resignq",
        "İktidar^gov ise, sorumluların tek tek hesap vereceğini söylüyor.^govq",
    ]},
    {"id": "why", "sentences": [
        "Peki bu dosya neden kapanmıyor?^why",
        "Çünkü soruşturma büyüyor:^grow {638|altı yüz otuz sekiz}^suspects şüpheli, {138|yüz otuz sekiz}^arrested tutuklu.",
        "Ve iddianame,^indict hâlâ yazılıyor.",
        "Ve en kritik soru cevapsız:^key bu sistemin arkasında kim var?^who",
    ]},
    {"id": "outro", "sentences": [
        "Ödemeler bitti.^paidend Ama hesap, henüz kapanmadı.^notclosed",
        "{Gelişmeleri kaçırmamak için|Gelişmeleri kaçırmamak için,} takip et.^follow",
    ]},
]
