# Akilli Baston Final Proje Raporu / Abschlussprojektbericht Smart Cane

**Ders / Modul:** Sensoren und Intelligente Systeme (INF 608)  
**Proje / Projekt:** Raspberry Pi tabanli akilli baston / Raspberry-Pi-basierter Smart Cane  
**Kapsam / Umfang:** HC-SR04 mesafe algilama, MPU6050 egim-dusme algilama, buzzer uyari, web dashboard, opsiyonel Gemini Live AI asistan.

## Genel Kurallar / Allgemeine Regeln

**TR:** Bu rapor final proje formatina gore hazirlanmistir. Proje kendi calismamiz olarak sunulur; kullanilan kod, kutuphane, dokuman ve kaynaklar kaynakcada belirtilir. Raporun Turnitin benzerlik orani sinav kurallarina gore %20'nin altinda tutulmalidir.

**DE:** Dieser Bericht folgt dem offiziellen Abschlussprojektformat. Das Projekt wird als eigene Arbeit eingereicht; verwendeter Code, Bibliotheken, Dokumentationen und Quellen werden im Literaturverzeichnis angegeben. Die Turnitin-Aehnlichkeitsrate muss gemaess Pruefungsregeln unter 20 Prozent liegen.

## A. Proje Tanimi ve Sistem Tasarimi / Projektbeschreibung und Systemdesign

**TR:** Projenin amaci gorme engelli veya dusuk gorus kabiliyetine sahip kullanicilar icin yakindaki engelleri algilayan, bastonun egim/dusme durumunu izleyen ve sesli uyari veren tasinabilir bir yardimci sistem gelistirmektir. Sistem Raspberry Pi uzerinde calisir. HC-SR04 ultrasonik sensor engel mesafesini olcer, MPU6050 ivme-jiroskop modulu bastonun egimini izler, buzzer kullaniciya farkli alarm ritimleriyle geri bildirim verir. Web dashboard anlik mesafe, risk seviyesi, buzzer modu ve baston durumunu gosterir.

**DE:** Ziel des Projekts ist ein tragbares Assistenzsystem fuer sehbehinderte Nutzerinnen und Nutzer. Es erkennt nahe Hindernisse, ueberwacht Neigung bzw. Sturzlage des Stocks und gibt akustische Warnungen aus. Das System laeuft auf einem Raspberry Pi. Der HC-SR04 misst den Abstand, das MPU6050-Modul ueberwacht Bewegung und Neigung, der Buzzer gibt Warnsignale aus. Das Web-Dashboard zeigt Abstand, Risikostufe, Buzzer-Modus und Stockstatus in Echtzeit.

**Sistem akisi / Systemfluss:**

```mermaid
flowchart LR
    A["HC-SR04 + MPU6050 sensor verisi"] --> B["Raspberry Pi veri okuma"]
    B --> C["Filtreleme ve kalibrasyon"]
    C --> D["Risk ve kontrol karari"]
    D --> E["Buzzer uyarisi"]
    D --> F["Web dashboard"]
    F --> G["Opsiyonel Gemini Live AI asistan"]
```

**Sinav formatindaki blok diyagrama uyarlama / Anpassung an das geforderte Blockdiagramm:**

```mermaid
flowchart LR
    S["Sensor: HC-SR04, MPU6050"] --> R["Raspberry Pi"]
    R --> M["MATLAB / Python veri toplama"]
    M --> F["Moving average filter"]
    F --> K["Kalibrasyon"]
    K --> C["Kontrol: risk sinifi, alarm modu"]
    C --> O["Cikis: buzzer, dashboard, AI asistan"]
```

## B. Donanim Entegrasyonu / Hardware Integration

**TR:** Donanim Raspberry Pi GPIO pinleri uzerinden baglanir. HC-SR04 dijital TRIG/ECHO sinyalleriyle calisir. MPU6050 I2C hattini kullanir ve varsayilan adresi `0x68`'dir. Buzzer GPIO4 uzerinden dijital cikis olarak surulur. Ayrintili pin tablosu, protokol aciklamasi ve devre semasi `docs/hardware_integration.md` dosyasindadir.

**DE:** Die Hardware wird ueber die GPIO-Pins des Raspberry Pi verbunden. Der HC-SR04 arbeitet mit digitalen TRIG/ECHO-Signalen. Das MPU6050 verwendet den I2C-Bus mit der Standardadresse `0x68`. Der Buzzer wird als digitaler Ausgang ueber GPIO4 angesteuert. Pin-Tabelle, Protokollerlaeuterung und Schaltbild stehen in `docs/hardware_integration.md`.

## C. MATLAB ile Veri Toplama / Datenerfassung mit MATLAB

**TR:** Final formatinda MATLAB ile veri toplama beklenmektedir. Bu projeye `matlab/collect_smart_cane_data.m` dosyasi eklenmistir. Script, Raspberry Pi HTTP endpoint'inden mesafe/risk/buzzer/baston durumunu surekli okur, canli grafik cizer ve `matlab/output/live_capture.csv` dosyasina log kaydeder. API kapaliysa `calibration/calibration_measurements.csv` dosyasini tekrarli fallback veri kaynagi olarak kullanir. MATLAB akisi:

1. Raspberry Pi ile ag veya donanim destek paketi uzerinden baglanti kurulur.
2. HC-SR04 mesafe degeri ve MPU6050 egim degerleri periyodik okunur.
3. Okunan veriler zaman damgasiyla tabloya kaydedilir.
4. Mesafe-zaman ve egim-zaman grafikleri canli olarak cizilir.

**DE:** Das offizielle Format verlangt Datenerfassung mit MATLAB. Dafuer wurde `matlab/collect_smart_cane_data.m` ergaenzt. Das Skript liest Abstand, Risiko, Buzzerstatus und Stockstatus zyklisch vom Raspberry-Pi-HTTP-Endpunkt, zeichnet Live-Diagramme und speichert Messwerte in `matlab/output/live_capture.csv`. Wenn die API nicht erreichbar ist, nutzt es `calibration/calibration_measurements.csv` als wiederholbare Fallback-Datenquelle.

## D. Kalibrasyon ve Sinyal Isleme / Kalibrierung und Signalverarbeitung

**TR:** HC-SR04 icin temel kalibrasyon, olculen mesafenin referans cetvel/metre degerleriyle karsilastirilmasidir. Kodda mesafe olcumu `pulse_duration * 17150` formuluyle santimetreye cevrilir ve kucuk offset duzeltmesi uygulanir. Filtreleme icin 5 ornekli moving average kullanilir; 2-400 cm disindaki gecersiz olcumler atilir. MPU6050 icin ivme degerleri aciya cevrilir ve 45 derece uzeri egik, 70 derece ve 3 saniye uzeri kritik dusme olarak yorumlanir.

**DE:** Fuer den HC-SR04 erfolgt die Kalibrierung durch Vergleich der Messwerte mit Referenzabstaenden. Im Code wird die Pulsdauer mit `pulse_duration * 17150` in Zentimeter umgerechnet und ein kleiner Offset korrigiert. Zur Filterung wird ein gleitender Mittelwert ueber 5 Messungen verwendet; ungueltige Werte ausserhalb von 2-400 cm werden verworfen. Beim MPU6050 werden Beschleunigungswerte in Winkel umgerechnet. Ab 45 Grad gilt der Stock als geneigt, ab 70 Grad ueber 3 Sekunden als kritische Sturzlage.

## E. Simulink ve Akilli Kontrol / Simulink und Intelligente Steuerung

**TR:** Simulink bolumu icin `simulink/create_smart_cane_model.m` dosyasi eklenmistir. Script MATLAB/Simulink icinde `SmartCaneControl.slx` modelini uretir: mesafe ve egim girisleri, hedef guvenli mesafe ile hata hesabi, Fuzzy uyari dali, opsiyonel PID dali, PWM buzzer cikisi ve Scope bloklari bulunur. Fuzzy Logic Controller icin ornek kurallar:

- Mesafe cok yakin ve baston egikse risk kritiktir.
- Mesafe orta seviyedeyse buzzer yavas veya hizli calar.
- Mesafe guvenliyse buzzer kapali kalir.
- Dusme algilanirsa mesafeden bagimsiz kritik alarm verilir.

**DE:** Fuer den Simulink-Teil wurde `simulink/create_smart_cane_model.m` ergaenzt. Das Skript erzeugt in MATLAB/Simulink das Modell `SmartCaneControl.slx` mit Abstand- und Neigungseingang, Fehlerberechnung gegen den sicheren Sollabstand, Fuzzy-Warnzweig, optionalem PID-Zweig, PWM-Buzzer-Ausgang und Scope-Bloecken. Beispielregeln fuer einen Fuzzy Controller: sehr nah plus geneigt ergibt kritisch; mittlere Entfernung aktiviert langsame oder schnelle Warnung; sichere Entfernung deaktiviert den Buzzer; ein erkannter Sturz erzeugt immer kritischen Alarm.

## F. Gercek Zamanli Sistem / Echtzeitsystem

**TR:** Sistem Raspberry Pi uzerinde surekli donguyle gercek zamanli calisir. HC-SR04 olcumleri alinir, moving average uygulanir, MPU6050 durumu okunur ve buzzer modu aninda guncellenir. Web API `/status` endpoint'i guncel durum JSON verisini yayinlar. Buzzer cikisi yazilim tabanli frekans uretimiyle PWM benzeri kare dalga olarak surulur.

**DE:** Das System arbeitet auf dem Raspberry Pi in einer kontinuierlichen Echtzeitschleife. HC-SR04-Messungen werden gelesen und gefiltert, das MPU6050 wird ausgewertet und der Buzzer-Modus wird sofort aktualisiert. Der Web-API-Endpunkt `/status` liefert den aktuellen Zustand als JSON. Der Buzzer wird softwareseitig mit einer PWM-aehnlichen Rechteckfrequenz angesteuert.

## G. Gorsellestirme / Visualisierung

**TR:** Web dashboard anlik mesafeyi, risk seviyesini, baston pozisyonunu, buzzer durumunu, gecmis mesafe grafigini ve olay listesini gosterir. MATLAB tarafinda ayrica mesafe-zaman, egim-zaman ve filtrelenmis/ham veri karsilastirma grafikleri eklenebilir.

**DE:** Das Web-Dashboard visualisiert aktuellen Abstand, Risikostufe, Stockposition, Buzzer-Status, Abstandshistorie und Ereignisliste. In MATLAB koennen zusaetzlich Abstand-Zeit-, Neigung-Zeit- und Rohdaten-gegen-gefilterte-Daten-Diagramme dargestellt werden.

## H. Sonuc ve Tartisma / Ergebnisse und Diskussion

**TR:** Sistem, yakin engeller icin mesafeye gore farkli alarm seviyeleri uretir ve bastonun egik/dusmus durumunu algilayabilir. En kritik teknik nokta HC-SR04 ECHO sinyalinin Raspberry Pi icin 3.3 V seviyesine dusurulmesidir. Olasi hatalar; ultrasonik sensorun yumusak yuzeylerde zayif yansima almasi, dar acili engellerde yanlis okuma, MPU6050'nin titreseme duyarli olmasi ve ag gecikmesinin dashboard'u etkilemesidir. Gelistirme olarak titresimli motor, pil yonetimi, su gecirmez muhafaza, daha iyi sensor fuzyonu ve dis ortam testleri eklenebilir.

**DE:** Das System erzeugt abstandsabhaengige Warnstufen und kann geneigte bzw. gestuerzte Stocklagen erkennen. Ein wichtiger technischer Punkt ist die Pegelanpassung des HC-SR04-ECHO-Signals auf 3,3 V fuer den Raspberry Pi. Moegliche Fehlerquellen sind schwache Ultraschallreflexionen auf weichen Oberflaechen, Fehlmessungen bei schmalen Hindernissen, Vibrationsempfindlichkeit des MPU6050 und Netzwerkverzoegerungen im Dashboard. Verbesserungen waeren Vibrationsmotor, Batteriemanagement, wetterfestes Gehaeuse, bessere Sensorfusion und umfangreiche Aussentests.

## I. Sunum ve Demo / Praesentation und Demo

**TR:** Canli demo icin Raspberry Pi sensor servisi baslatilir, web dashboard acilir ve engel mesafesi degistirilerek risk ve buzzer tepkisi gosterilir. Baston egilerek MPU6050 durum degisimi gosterilir. Kodda GPIO pinleri, olcum fonksiyonu, filtreleme, risk siniflandirmasi ve web API aciklanir. Ayrintili demo akisi `docs/demo_checklist.md` dosyasindadir.

**DE:** Fuer die Live-Demo wird der Raspberry-Pi-Sensordienst gestartet, das Web-Dashboard geoeffnet und die Hindernisentfernung veraendert, um Risiko- und Buzzer-Reaktionen zu zeigen. Durch Neigen des Stocks wird der MPU6050-Status demonstriert. Im Code werden GPIO-Pins, Messfunktion, Filterung, Risikoklassifikation und Web-API erlaeutert. Die detaillierte Demo-Checkliste befindet sich in `docs/demo_checklist.md`.

## Bonus: AI / Machine Learning ve Gelismis Kontrol

**TR:** Bonus kapsaminda Gemini Live AI asistan opsiyonel olarak eklenmistir. Dashboard uzerinden mikrofonla baslatilan asistan, anlik telemetriyi metin olarak alir ve kullaniciya Turkce kisa sesli cevaplar verir. Bu kisim AI/Machine Learning bonusuna adaydir. Ayrica Simulink tarafinda gercek zamanli model veya PID + Fuzzy kontrol eklenirse ek bonus puanlari desteklenebilir.

**DE:** Als Bonus ist optional ein Gemini-Live-AI-Assistent integriert. Der im Dashboard per Mikrofon gestartete Assistent erhaelt aktuelle Telemetriedaten als Text und antwortet kurz auf Tuerkisch per Sprache. Dieser Teil kann den AI/Machine-Learning-Bonus unterstuetzen. Zusaetzlich koennen ein Echtzeit-Simulink-Modell oder eine PID-plus-Fuzzy-Regelung weitere Bonuspunkte absichern.

## Kaynakca / Literaturverzeichnis

1. Raspberry Pi Ltd. (2026). *Raspberry Pi GPIO documentation*. https://www.raspberrypi.com/documentation/computers/os.html
2. TDK InvenSense. (2013). *MPU-6000 and MPU-6050 Product Specification*. https://invensense.tdk.com/products/motion-tracking/6-axis/mpu-6050/
3. ElecFreaks. (2011). *HC-SR04 Ultrasonic Ranging Module Datasheet*.
4. MathWorks. (2026). *MATLAB Support Package for Raspberry Pi Hardware*. https://www.mathworks.com/hardware-support/raspberry-pi-matlab.html
5. MathWorks. (2026). *Fuzzy Logic Toolbox Documentation*. https://www.mathworks.com/help/fuzzy/
6. Google AI for Developers. (2026). *Gemini API and Live API documentation*. https://ai.google.dev/
