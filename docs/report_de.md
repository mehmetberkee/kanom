# Abschlussprojektbericht Smart Cane

**Modul:** Sensoren und Intelligente Systeme (INF 608)  
**Projekt:** Raspberry-Pi-basierter Smart Cane  
**Umfang:** HC-SR04-Abstandserkennung, MPU6050-Neigungs- und Sturzerkennung, Buzzer-Warnung, Web-Dashboard, optionaler Gemini-Live-AI-Assistent.

## Allgemeine Regeln

Dieser Bericht folgt dem offiziellen Abschlussprojektformat. Das Projekt wird als eigene Arbeit eingereicht; verwendete Bibliotheken, Dokumentationen und Quellen werden im Literaturverzeichnis angegeben. Die Turnitin-Aehnlichkeitsrate muss gemaess Pruefungsregeln unter 20 Prozent liegen.

## A. Projektbeschreibung und Systemdesign

Ziel des Projekts ist ein tragbares Assistenzsystem fuer sehbehinderte Nutzerinnen und Nutzer. Es erkennt nahe Hindernisse, ueberwacht die Neigung bzw. Sturzlage des Stocks und gibt akustische Warnungen aus. Das System laeuft auf einem Raspberry Pi. Der HC-SR04 misst den Abstand, das MPU6050-Modul ueberwacht Bewegung und Neigung, der Buzzer gibt Warnsignale aus. Das Web-Dashboard zeigt Abstand, Risikostufe, Buzzer-Modus und Stockstatus in Echtzeit.

**Systemfluss:**

```mermaid
flowchart LR
    A["HC-SR04- und MPU6050-Sensordaten"] --> B["Raspberry Pi Datenerfassung"]
    B --> C["Filterung und Kalibrierung"]
    C --> D["Risiko- und Kontrollentscheidung"]
    D --> E["Buzzer-Warnung"]
    D --> F["Web-Dashboard"]
    F --> G["Optionaler Gemini-Live-AI-Assistent"]
```

**Anpassung an das geforderte Blockdiagramm:**

```mermaid
flowchart LR
    S["Sensor: HC-SR04, MPU6050"] --> R["Raspberry Pi"]
    R --> M["MATLAB / Python Datenerfassung"]
    M --> F["Moving-Average-Filter"]
    F --> K["Kalibrierung"]
    K --> C["Kontrolle: Risikoklasse, Alarmmodus"]
    C --> O["Ausgang: Buzzer, Dashboard, AI-Assistent"]
```

## B. Hardware-Integration

Die Hardware wird ueber die GPIO-Pins des Raspberry Pi verbunden. Der HC-SR04 arbeitet mit digitalen TRIG/ECHO-Signalen. Das MPU6050 verwendet den I2C-Bus mit der Standardadresse `0x68`. Der Buzzer wird als digitaler Ausgang ueber GPIO4 angesteuert. Die detaillierte Pin-Tabelle, Protokollbeschreibung und Schaltung befinden sich in `docs/hardware_integration.md`.

## C. Datenerfassung mit MATLAB

Das offizielle Format verlangt eine Datenerfassung mit MATLAB. Dafuer wurde `matlab/collect_smart_cane_data.m` ergaenzt. Das Skript liest Abstand, Risiko, Buzzerstatus und Stockstatus zyklisch vom Raspberry-Pi-HTTP-Endpunkt, zeichnet Live-Diagramme und speichert Messwerte in `matlab/output/live_capture.csv`. Wenn die API nicht erreichbar ist, nutzt es `calibration/calibration_measurements.csv` als wiederholbare Fallback-Datenquelle.

Der MATLAB-Ablauf:

1. Verbindung zum Raspberry Pi ueber Netzwerk oder Hardware-Support-Paket herstellen.
2. HC-SR04-Abstandswerte und MPU6050-Neigungswerte periodisch lesen.
3. Gelesene Werte mit Zeitstempel in einer Tabelle speichern.
4. Abstand-Zeit- und Neigung-Zeit-Diagramme live darstellen.

## D. Kalibrierung und Signalverarbeitung

Die grundlegende Kalibrierung des HC-SR04 erfolgt durch den Vergleich gemessener Abstaende mit Referenzwerten aus Lineal oder Meterstab. Im Code wird die Pulsdauer mit `pulse_duration * 17150` in Zentimeter umgerechnet und eine kleine Offset-Korrektur angewendet. Zur Filterung wird ein gleitender Mittelwert ueber 5 Messungen verwendet; ungueltige Werte ausserhalb von 2 bis 400 cm werden verworfen. Beim MPU6050 werden Beschleunigungswerte in Winkel umgerechnet. Ab 45 Grad gilt der Stock als geneigt, ab 70 Grad ueber 3 Sekunden als kritische Sturzlage.

## E. Simulink und intelligente Steuerung

Fuer den Simulink-Teil wurde `simulink/create_smart_cane_model.m` ergaenzt. Das Skript erzeugt in MATLAB/Simulink das Modell `SmartCaneControl.slx` mit Abstand- und Neigungseingang, Fehlerberechnung gegen den sicheren Sollabstand, Fuzzy-Warnzweig, optionalem PID-Zweig, PWM-Buzzer-Ausgang und Scope-Bloecken.

Beispielregeln fuer den Fuzzy Logic Controller:

- Sehr geringer Abstand und geneigter Stock ergeben ein kritisches Risiko.
- Mittlerer Abstand aktiviert langsame oder schnelle Buzzer-Warnung.
- Bei sicherem Abstand bleibt der Buzzer ausgeschaltet.
- Ein erkannter Sturz erzeugt unabhaengig vom Abstand einen kritischen Alarm.

## F. Echtzeitsystem

Das System arbeitet auf dem Raspberry Pi in einer kontinuierlichen Echtzeitschleife. HC-SR04-Messungen werden gelesen und gefiltert, das MPU6050 wird ausgewertet und der Buzzer-Modus wird sofort aktualisiert. Der Web-API-Endpunkt `/status` liefert den aktuellen Zustand als JSON. Der Buzzer wird softwareseitig mit einer PWM-aehnlichen Rechteckfrequenz angesteuert.

## G. Visualisierung

Das Web-Dashboard visualisiert den aktuellen Abstand, die Risikostufe, die Stockposition, den Buzzer-Status, die Abstandshistorie und die Ereignisliste. In MATLAB koennen zusaetzlich Abstand-Zeit-, Neigung-Zeit- und Rohdaten-gegen-gefilterte-Daten-Diagramme dargestellt werden.

## H. Ergebnisse und Diskussion

Das System erzeugt abstandsabhaengige Warnstufen und kann geneigte bzw. gestuerzte Stocklagen erkennen. Ein wichtiger technischer Punkt ist die Pegelanpassung des HC-SR04-ECHO-Signals auf 3,3 V fuer den Raspberry Pi. Moegliche Fehlerquellen sind schwache Ultraschallreflexionen auf weichen Oberflaechen, Fehlmessungen bei schmalen Hindernissen, Vibrationsempfindlichkeit des MPU6050 und Netzwerkverzoegerungen im Dashboard. Verbesserungen waeren ein Vibrationsmotor, Batteriemanagement, wetterfestes Gehaeuse, bessere Sensorfusion und umfangreiche Aussentests.

## I. Praesentation und Demo

Fuer die Live-Demo wird der Raspberry-Pi-Sensordienst gestartet, das Web-Dashboard geoeffnet und die Hindernisentfernung veraendert, um Risiko- und Buzzer-Reaktionen zu zeigen. Durch Neigen des Stocks wird die MPU6050-Zustandsaenderung demonstriert. Im Code werden GPIO-Pins, Messfunktion, Filterung, Risikoklassifikation und Web-API erlaeutert. Die detaillierte Demo-Checkliste befindet sich in `docs/demo_checklist.md`.

## Bonus: AI / Machine Learning und erweiterte Kontrolle

Als Bonus ist optional ein Gemini-Live-AI-Assistent integriert. Der im Dashboard per Mikrofon gestartete Assistent erhaelt aktuelle Telemetriedaten als Text und antwortet kurz auf Deutsch per Sprache. Dieser Teil kann den AI/Machine-Learning-Bonus unterstuetzen. Zusaetzlich koennen ein Echtzeit-Simulink-Modell oder eine PID-plus-Fuzzy-Regelung weitere Bonuspunkte absichern.

## Literaturverzeichnis

1. Raspberry Pi Ltd. (2026). *Raspberry Pi GPIO documentation*. https://www.raspberrypi.com/documentation/computers/os.html
2. TDK InvenSense. (2013). *MPU-6000 and MPU-6050 Product Specification*. https://invensense.tdk.com/products/motion-tracking/6-axis/mpu-6050/
3. ElecFreaks. (2011). *HC-SR04 Ultrasonic Ranging Module Datasheet*.
4. MathWorks. (2026). *MATLAB Support Package for Raspberry Pi Hardware*. https://www.mathworks.com/hardware-support/raspberry-pi-matlab.html
5. MathWorks. (2026). *Fuzzy Logic Toolbox Documentation*. https://www.mathworks.com/help/fuzzy/
6. Google AI for Developers. (2026). *Gemini API and Live API documentation*. https://ai.google.dev/
