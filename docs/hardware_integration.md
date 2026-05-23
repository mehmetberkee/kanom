# Donanim Entegrasyonu / Hardware Integration

Bu dokuman akilli baston projesinin Raspberry Pi, HC-SR04, MPU6050 ve buzzer baglantilarini aciklar. Pin numaralari kodla uyumlu olarak BCM GPIO numaralaridir.

## Pin Tablosu

| Modul | Sinyal | Raspberry Pi pini | BCM GPIO | Protokol / tip | Not |
|---|---:|---:|---:|---|---|
| HC-SR04 | VCC | 5V | - | Besleme | Sensor 5V ile beslenir. |
| HC-SR04 | GND | GND | - | Toprak | Raspberry Pi ile ortak GND gerekir. |
| HC-SR04 | TRIG | Pin 16 | GPIO23 | Dijital cikis | Raspberry Pi 10 us tetikleme sinyali verir. |
| HC-SR04 | ECHO | Pin 18 | GPIO24 | Dijital giris | 5V ECHO sinyali 3.3V'a bolucu/level shifter ile dusurulmelidir. |
| MPU6050 | VCC | 3.3V veya modul destekliyorsa 5V | - | Besleme | Cogu GY-521 modul 3.3V/5V destekler; kart etiketini kontrol edin. |
| MPU6050 | GND | GND | - | Toprak | Ortak GND gerekir. |
| MPU6050 | SDA | Pin 3 | GPIO2 / SDA1 | I2C | Varsayilan I2C veri hatti. |
| MPU6050 | SCL | Pin 5 | GPIO3 / SCL1 | I2C | Varsayilan I2C saat hatti. |
| Buzzer | + | Pin 7 | GPIO4 | Dijital cikis / PWM benzeri | Kod frekans uretip bip ritmini belirler. |
| Buzzer | - | GND | - | Toprak | Aktif buzzer ise dogrudan, pasif buzzer ise uygun surme devresi tercih edilir. |

## Kullanilan Protokoller

### HC-SR04: GPIO zamanlama

HC-SR04 klasik seri/I2C/SPI protokolu kullanmaz. Raspberry Pi, `TRIG` pinine yaklasik 10 mikrosaniyelik HIGH darbesi gonderir. Sensor, `ECHO` pinini ses dalgasinin gidis-donus suresi kadar HIGH tutar. Kod bu sureyi olcer ve mesafeyi santimetreye cevirir:

```text
mesafe_cm = pulse_duration * 17150
```

`17150`, ses hizinin gidis-donus mesafesine gore santimetre/saniye cinsinden yarilanmis katsayisidir.

### MPU6050: I2C

MPU6050 I2C uzerinden okunur. Varsayilan adres `0x68`'dir. Raspberry Pi'da I2C-1 hatti kullanilir:

- SDA: GPIO2
- SCL: GPIO3
- Adres: `0x68`
- Baslatma register'i: `POWER_MGMT_1` / `0x6B`
- Ivme register'lari: `0x3B`, `0x3D`, `0x3F`
- Jiroskop register'lari: `0x43`, `0x45`, `0x47`

### Buzzer: Dijital cikis

Buzzer GPIO4 uzerinden kontrol edilir. Kod, pini hizli HIGH/LOW yaparak frekans uretir. Alarm seviyesi mesafe ve baston durumuna gore degisir:

| Durum | Buzzer modu | Anlam |
|---|---|---|
| Mesafe > 80 cm | Off | Guvenli veya engel yok |
| 40-80 cm | Slow | Uzak engel |
| 20-40 cm | Fast | Yakin engel |
| 10-20 cm | Fast / Critical | Kritik yakinlik |
| <= 10 cm veya dusme | Continuous | Kritik alarm |

## ADC Kullanilmama Aciklamasi

Bu projede ADC kullanilmaz. Sebepler:

- HC-SR04 analog gerilim uretmez; TRIG/ECHO dijital zamanlama sinyalleriyle calisir.
- MPU6050 analog cikis vermez; ivme ve jiroskop verileri I2C uzerinden dijital register olarak okunur.
- Buzzer sensor degil cikistir; GPIO uzerinden dijital olarak surulur.
- Raspberry Pi'nin dahili ADC'si yoktur, fakat bu proje analog sensor kullanmadigi icin MCP3008 gibi harici ADC gerekli degildir.

## Devre Semasi

```mermaid
flowchart LR
    Pi["Raspberry Pi"]
    Power5["5V"]
    Power33["3.3V"]
    GND["GND ortak toprak"]
    HCSR["HC-SR04 Ultrasonik Sensor"]
    Divider["Gerilim bolucu / level shifter\n5V ECHO -> 3.3V"]
    MPU["MPU6050 IMU\nI2C adres 0x68"]
    Buzzer["Buzzer"]

    Power5 -->|"VCC"| HCSR
    GND -->|"GND"| HCSR
    Pi -->|"GPIO23 TRIG"| HCSR
    HCSR -->|"ECHO 5V"| Divider
    Divider -->|"GPIO24 ECHO 3.3V"| Pi

    Power33 -->|"VCC"| MPU
    GND -->|"GND"| MPU
    Pi <-->|"GPIO2 SDA"| MPU
    Pi -->|"GPIO3 SCL"| MPU

    Pi -->|"GPIO4 +"| Buzzer
    Buzzer -->|"GND"| GND
```

## Entegrasyon Kontrol Noktalari

- Raspberry Pi'da I2C arayuzu etkin olmalidir.
- `i2cdetect -y 1` komutu MPU6050 icin `0x68` adresini gostermelidir.
- HC-SR04 ECHO hatti Raspberry Pi'ya dogrudan 5V vermemelidir.
- Tum moduller ayni GND hattini paylasmalidir.
- Buzzer cok akim cekiyorsa transistorlu surucu ve diyot/direnc korumasi kullanilmalidir.
- Sensor kablolari gevsekse olcumde `None`, `Unknown` veya ani sicramalar gorulebilir.
