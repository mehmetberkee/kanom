# Smart Cane Sensor Project

Akilli baston projesi; HC-SR04 ultrasonik mesafe sensoru, MPU6050 ivme/jiroskop sensoru, Raspberry Pi, buzzer cikisi, MATLAB veri analizi, Simulink kontrol modeli ve Next.js izleme panelinden olusur.

## Klasor Yapisi

- `smart_cane_api.py`: Raspberry Pi uzerinde calisan HC-SR04 + MPU6050 + buzzer JSON API servisi.
- `smart_cane_distance_buzzer.py`: Terminal uzerinden dogrudan sensor ve buzzer demo kodu.
- `src/app`: Next.js canli izleme paneli ve API route'lari.
- `docs`: Final raporu, donanim entegrasyonu ve demo kontrol listesi.
- `matlab`: Veri toplama, filtreleme, kalibrasyon ve hata analizi scriptleri.
- `calibration`: Ornek referans/olcum verisi.
- `simulink`: Simulink modelini ureten MATLAB scripti ve Fuzzy/PID aciklamalari.
- `docs/submission_manifest.md`: Final formatindaki her puan kaleminin repo icindeki kaniti.

## Raspberry Pi Calistirma

```bash
python3 -m pip install -r requirements-rpi.txt
python3 smart_cane_api.py
```

Varsayilan API adresi Raspberry Pi uzerinde `http://0.0.0.0:5050/status` olarak acilir. Web uygulamasi tarafinda hedef adresi degistirmek icin:

```bash
SMART_CANE_API_URL=http://RASPBERRY_PI_IP:5050/status npm run dev
```

## Web Panel

```bash
npm install
npm run dev
```

Panel `http://localhost:3000` uzerinden acilir. Tarayici paneli `/api/smart-cane` proxy route'una gider; bu route Raspberry Pi sensor API'sini okur.

## Final Teslim Sirasi

1. `docs/report_tr_de.md` dosyasini rapor olarak kullan.
2. `docs/hardware_integration.md` icindeki pin tablosu ve devre semasini rapora ekle.
3. MATLAB'da `matlab/collect_smart_cane_data.m` ile canli veri topla.
4. MATLAB'da `matlab/analyze_calibration.m` ile kalibrasyon, filtreleme ve hata grafiklerini uret.
5. MATLAB/Simulink'te `simulink/create_smart_cane_model.m` scriptini calistir.
6. Demo oncesi `docs/demo_checklist.md` listesini takip et.
7. Teslim kapsaminda eksik kalem kalmadigini `docs/submission_manifest.md` ile kontrol et.
