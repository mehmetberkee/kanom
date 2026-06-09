# Live-Demo-Checkliste

Diese Liste dient dazu, das Smart-Cane-System in der finalen Praesentation kontrolliert und wiederholbar zu zeigen.

## 1. Vorbereitung vor der Demo

- [ ] Raspberry Pi eingeschaltet und mit demselben Netzwerk verbunden.
- [ ] HC-SR04-Verbindungen geprueft: TRIG GPIO23, ECHO GPIO24.
- [ ] Geprueft, dass auf der ECHO-Leitung ein 5V -> 3.3V Spannungsteiler oder Level-Shifter verwendet wird.
- [ ] MPU6050-I2C-Verbindungen geprueft: SDA GPIO2, SCL GPIO3, Adresse `0x68`.
- [ ] Buzzer-Verbindung an GPIO4 und GND geprueft.
- [ ] I2C auf dem Raspberry Pi aktiviert.
- [ ] Mit `i2cdetect -y 1` die Adresse `0x68` gesehen.
- [ ] Der Computer fuer das Web-Dashboard kann die Raspberry-Pi-API erreichen.
- [ ] Fuer die optionale AI-Demo ist in `.env.local` `GEMINI_API_KEY` oder `GOOGLE_API_KEY` vorhanden.

## 2. Dienste starten

- [ ] Sensor-API auf dem Raspberry Pi gestartet:

```bash
python smart_cane_api.py
```

- [ ] Im Terminal wurde eine Ausgabe wie diese gesehen:

```text
Smart cane API running at http://0.0.0.0:5050/status
```

- [ ] Status-Endpunkt von einem anderen Geraet oder vom Pi selbst getestet:

```bash
curl http://<raspberry-pi-ip>:5050/status
```

- [ ] Web-Dashboard gestartet:

```bash
npm run dev
```

- [ ] Dashboard im Browser geoeffnet:

```text
http://localhost:3000
```

## 3. Grundlegender System-Demoablauf

- [ ] Im Dashboard wurden aktueller Abstand, Risiko, Buzzer und Stockstatus gezeigt.
- [ ] Hindernis ca. 100 cm entfernt platziert; sicherer bzw. niedriger Risikozustand gezeigt.
- [ ] Hindernis auf 60-80 cm gebracht; langsame Warnung oder Aufmerksamkeitsstufe gezeigt.
- [ ] Hindernis auf 20-40 cm gebracht; Gefahr bzw. schneller Buzzer gezeigt.
- [ ] Hindernis auf 10-20 cm gebracht; kritisches Risiko gezeigt.
- [ ] Hindernis unter 10 cm gebracht; kontinuierlicher oder sehr dichter Alarm gezeigt.
- [ ] Hindernis entfernt; Rueckkehr zu niedrigerem Risiko gezeigt.

## 4. MPU6050-Demo fuer Balance und Sturz

- [ ] Stock gerade gehalten; im Dashboard wurde der Status normal gezeigt.
- [ ] Stock ungefaehr 45 Grad geneigt; geneigter Zustand gezeigt.
- [ ] Stock ueber 70 Grad laenger als 3 Sekunden geneigt; Sturz bzw. kritischer Zustand gezeigt.
- [ ] Stock wieder gerade gehalten; Rueckkehr zum Normalzustand gezeigt.

## 5. Reihenfolge fuer die Code-Erklaerung

- [ ] In `smart_cane_api.py` die Pin-Konstanten erklaert:
  - `TRIG_PIN = 23`
  - `ECHO_PIN = 24`
  - `BUZZER_PIN = 4`
  - `MPU_ADDRESS = 0x68`
- [ ] In `measure_distance_cm()` die Zeitmesslogik des HC-SR04 erklaert.
- [ ] In `get_filtered_distance()` den Moving Average mit 5 Messwerten erklaert.
- [ ] `read_mpu6050()` und die Winkelberechnungsfunktionen erklaert.
- [ ] In `derive_status()` die Entscheidungsregeln fuer Risiko und Buzzer erklaert.
- [ ] JSON-Ausgabe des Endpunkts `/status` erklaert.
- [ ] Erklaert, dass das Web-Dashboard die Raspberry-Pi-API ueber `/api/smart-cane` liest.

## 6. Optionale Gemini-Live-AI-Bonusdemo

- [ ] AI-Assistent-Panel im Dashboard gezeigt.
- [ ] Mikrofonberechtigung erteilt.
- [ ] Button "Gespraech starten" gedrueckt.
- [ ] Frage "Wie ist mein aktueller Zustand?" gestellt.
- [ ] Der Assistent fasst Abstand, Risiko, Buzzer und Stockstatus kurz zusammen.
- [ ] Schnellbefehl "Gibt es ein Hindernis?" getestet.
- [ ] Falls kein API-Schluessel vorhanden ist, diesen Teil als optionalen Bonus erklaert und uebersprungen.

## 7. Vorbereitete Notizen fuer Fragen und Antworten

- [ ] Warum kein ADC? Die Sensoren sind digital: HC-SR04 nutzt Zeitmesssignale, MPU6050 nutzt I2C.
- [ ] Warum braucht ECHO einen Level-Shifter? Raspberry-Pi-GPIO-Eingaenge sind 3.3V-tolerant; HC-SR04-ECHO liefert 5V.
- [ ] Was bringt Filterung? Sie reduziert einzelne fehlerhafte Ultraschallmessungen.
- [ ] Wie wird ein Sturz erkannt? Wenn der MPU6050-Winkel laenger als 3 Sekunden ueber 70 Grad liegt, wird ein kritischer Sturz angenommen.
- [ ] Was ist der Echtzeitausgang? Der Buzzer wird in der Messschleife sofort aktualisiert, das Dashboard ruft jede Sekunde Daten ab.

## 8. Abschalten nach der Demo

- [ ] Web-Dashboard gestoppt.
- [ ] Raspberry-Pi-Sensordienst mit `Ctrl+C` beendet.
- [ ] Geprueft, dass der Buzzer stumm ist.
- [ ] Geprueft, dass GPIO-Cleanup ausgefuehrt wurde und die Pins freigegeben sind.
- [ ] Hardware-Stromversorgung getrennt.
