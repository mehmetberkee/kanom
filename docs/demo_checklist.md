# Canli Demo Checklist / Live Demo Checklist

Bu liste final sunumunda akilli baston sistemini kontrollu ve tekrarlanabilir sekilde gostermek icindir.

## 1. Demo Oncesi Hazirlik

- [ ] Raspberry Pi acildi ve ayni aga baglandi.
- [ ] HC-SR04 baglantilari kontrol edildi: TRIG GPIO23, ECHO GPIO24.
- [ ] ECHO hattinda 5V -> 3.3V gerilim bolucu veya level shifter kullanildigi kontrol edildi.
- [ ] MPU6050 I2C baglantilari kontrol edildi: SDA GPIO2, SCL GPIO3, adres `0x68`.
- [ ] Buzzer GPIO4 ve GND baglantisi kontrol edildi.
- [ ] Raspberry Pi'da I2C etkinlestirildi.
- [ ] `i2cdetect -y 1` ile `0x68` goruldu.
- [ ] Web dashboard'u calistiracak bilgisayar Raspberry Pi API adresine erisebiliyor.
- [ ] Opsiyonel AI demo icin `.env.local` icinde `GEMINI_API_KEY` veya `GOOGLE_API_KEY` var.

## 2. Servisleri Baslatma

- [ ] Raspberry Pi uzerinde sensor API baslatildi:

```bash
python smart_cane_api.py
```

- [ ] Terminalde su mesaja benzer cikti goruldu:

```text
Smart cane API running at http://0.0.0.0:5050/status
```

- [ ] Baska bir cihazdan veya ayni Pi'dan status endpoint'i test edildi:

```bash
curl http://<raspberry-pi-ip>:5050/status
```

- [ ] Web dashboard baslatildi:

```bash
npm run dev
```

- [ ] Browser'da dashboard acildi:

```text
http://localhost:3000
```

## 3. Temel Sistem Demo Akisi

- [ ] Dashboard'da anlik mesafe, risk, buzzer ve baston durumu alanlari gosterildi.
- [ ] Engel 100 cm civarina kondu; sistemin guvenli/dusuk risk durumunda oldugu gosterildi.
- [ ] Engel 60-80 cm araligina getirildi; yavas uyari veya dikkat seviyesi gosterildi.
- [ ] Engel 20-40 cm araligina getirildi; tehlike/hizli buzzer durumu gosterildi.
- [ ] Engel 10-20 cm araligina getirildi; kritik risk gosterildi.
- [ ] Engel 10 cm altina getirildi; surekli veya cok yogun alarm gosterildi.
- [ ] Engel kaldirildi; sistemin tekrar daha dusuk risk durumuna dondugu gosterildi.

## 4. MPU6050 Denge ve Dusme Demo Akisi

- [ ] Baston dik tutuldu; dashboard'da baston durumu normal gosterildi.
- [ ] Baston yaklasik 45 derece egildi; egimli durum gosterildi.
- [ ] Baston 70 derece uzeri egimde 3 saniyeden fazla tutuldu; dusme/kritik durum gosterildi.
- [ ] Baston tekrar dik konuma getirildi; durumun normale dondugu gosterildi.

## 5. Kod Aciklama Sirasi

- [ ] `smart_cane_api.py` icinde pin sabitleri aciklandi:
  - `TRIG_PIN = 23`
  - `ECHO_PIN = 24`
  - `BUZZER_PIN = 4`
  - `MPU_ADDRESS = 0x68`
- [ ] `measure_distance_cm()` fonksiyonunda HC-SR04 zamanlama mantigi aciklandi.
- [ ] `get_filtered_distance()` fonksiyonunda 5 ornekli moving average aciklandi.
- [ ] `read_mpu6050()` ve aci hesaplama fonksiyonlari aciklandi.
- [ ] `derive_status()` fonksiyonunda risk ve buzzer karar kurallari aciklandi.
- [ ] `/status` endpoint'inin JSON ciktisi aciklandi.
- [ ] Web dashboard'un `/api/smart-cane` uzerinden Raspberry Pi API'sini okudugu aciklandi.

## 6. Opsiyonel Gemini Live AI Bonus Demo

- [ ] Dashboard'da AI Asistan paneli gosterildi.
- [ ] Mikrofon izni verildi.
- [ ] "Konusmaya Basla" butonuna basildi.
- [ ] "Su an durumum nasil?" sorusu soruldu.
- [ ] Asistanin mesafe, risk, buzzer ve baston durumunu kisa cevapla ozetledigi gosterildi.
- [ ] "Engel var mi?" hizli komutu denendi.
- [ ] API anahtari yoksa bu kisim opsiyonel bonus olarak anlatilip gecildi.

## 7. Soru-Cevap Icin Hazir Notlar

- [ ] Neden ADC yok? Sensorler dijitaldir: HC-SR04 zamanlama sinyali, MPU6050 I2C kullanir.
- [ ] Neden ECHO icin level shifter gerekir? Raspberry Pi GPIO girisleri 3.3V toleranslidir; HC-SR04 ECHO 5V uretir.
- [ ] Filtreleme ne ise yarar? Tekil ultrasonik okuma hatalarini azaltir.
- [ ] Dusme nasil algilanir? MPU6050 acisi 70 derece uzerinde 3 saniye kalirsa kritik dusme kabul edilir.
- [ ] Gercek zamanli cikis nedir? Buzzer olcum dongusunde aninda guncellenir, dashboard her saniye veri ceker.

## 8. Demo Sonu Kapatma

- [ ] Web dashboard durduruldu.
- [ ] Raspberry Pi sensor servisi `Ctrl+C` ile kapatildi.
- [ ] Buzzer'in sustugu kontrol edildi.
- [ ] GPIO cleanup calistigi ve pinlerin serbest kaldigi kontrol edildi.
- [ ] Donanim enerjisi kesildi.
