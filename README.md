# Smart Cane Sensor Project

Das Smart-Cane-Projekt besteht aus einem HC-SR04-Ultraschall-Abstandssensor, einem MPU6050-Beschleunigungs-/Gyroskopsensor, Raspberry Pi, Buzzer-Ausgang, MATLAB-Datenanalyse, Simulink-Kontrollmodell und Next.js-Ueberwachungspanel.

## Ordnerstruktur

- `smart_cane_api.py`: JSON-API-Dienst fuer HC-SR04, MPU6050 und Buzzer auf dem Raspberry Pi.
- `smart_cane_distance_buzzer.py`: Direkter Sensor- und Buzzer-Democode fuer das Terminal.
- `src/app`: Next.js-Live-Ueberwachungspanel und API-Routen.
- `docs`: Abschlussbericht, Hardware-Integration und Demo-Checkliste.
- `matlab`: Skripte fuer Datenerfassung, Filterung, Kalibrierung und Fehleranalyse.
- `calibration`: Beispielwerte fuer Referenz- und Messdaten.
- `simulink`: MATLAB-Skript zur Erzeugung des Simulink-Modells und Beschreibung von Fuzzy/PID.
- `docs/submission_manifest.md`: Nachweisdatei fuer alle Bewertungspunkte im finalen Format.

## Raspberry Pi starten

```bash
python3 -m pip install -r requirements-rpi.txt
python3 smart_cane_api.py
```

Die API wird standardmaessig unter `http://0.0.0.0:5050/status` gestartet. Um die Zieladresse der Webanwendung zu aendern:

```bash
SMART_CANE_API_URL=http://RASPBERRY_PI_IP:5050/status npm run dev
```

## Web-Panel

```bash
npm install
npm run dev
```

Das Panel ist unter `http://localhost:3000` erreichbar. Der Browser ruft die Proxy-Route `/api/smart-cane` auf; diese Route liest die Sensor-API des Raspberry Pi.

## Reihenfolge fuer die finale Abgabe

1. `docs/report_tr_de.md` als Bericht verwenden.
2. Pin-Tabelle und Schaltbild aus `docs/hardware_integration.md` in den Bericht einfuegen.
3. In MATLAB mit `matlab/collect_smart_cane_data.m` Live-Daten erfassen.
4. In MATLAB mit `matlab/analyze_calibration.m` Kalibrierungs-, Filter- und Fehlerdiagramme erzeugen.
5. In MATLAB/Simulink das Skript `simulink/create_smart_cane_model.m` ausfuehren.
6. Vor der Demo `docs/demo_checklist.md` durchgehen.
7. Mit `docs/submission_manifest.md` pruefen, ob kein Bewertungspunkt fehlt.
