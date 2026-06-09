# Finales Abgabe-Manifest

Diese Datei zeigt, welche Projektdateien als Nachweis fuer jeden Punkt des offiziellen finalen Formats verwendet werden.

| Abschnitt | Punkte | Abgabenachweis | Status |
|---|---:|---|---|
| A. Projektbeschreibung und Systemdesign | 15 | `docs/report_tr_de.md`, Blockdiagramme | Ergaenzt |
| B. Hardware-Integration | 20 | `docs/hardware_integration.md`, Pins in `smart_cane_api.py` | Ergaenzt |
| C. Datenerfassung mit MATLAB | 15 | `matlab/collect_smart_cane_data.m`, `matlab/README.md` | Ergaenzt |
| D. Kalibrierung und Signalverarbeitung | 20 | `calibration/calibration_measurements.csv`, `matlab/analyze_calibration.m` | Ergaenzt |
| E. Simulink und intelligente Steuerung | 20 | `simulink/create_smart_cane_model.m`, `simulink/smart_cane_fuzzy_rules.md` | Ergaenzt |
| F. Echtzeitsystem | 10 | `smart_cane_api.py`, `/api/smart-cane`, Web-Dashboard | Ergaenzt |
| G. Visualisierung | 5 | Web-Dashboard, MATLAB-Diagramme, Simulink-Scope-Bloecke | Ergaenzt |
| H. Ergebnisse und Diskussion | 5 | Abschnitt H in `docs/report_tr_de.md` | Ergaenzt |
| I. Praesentation und Demo | 10 | `docs/demo_checklist.md` | Ergaenzt |
| Bonus: Echtzeit-Simulink | +5 | Mit `simulink/create_smart_cane_model.m` erzeugtes Modell | Vorbereitung ergaenzt |
| Bonus: PID + Fuzzy | +5 | Fuzzy-Zweig + optionaler PID-Zweig | Ergaenzt |
| Bonus: AI / Machine Learning | +5 | Gemini-Live-Panel im Dashboard | Ergaenzt |

## Vor der Demo zu erzeugende Ausgaben

Das Repository enthaelt die noetigen Skripte; die Screenshots fuer die finale Datei sollten auf dem Demo-Rechner erzeugt werden.

1. In MATLAB `matlab/collect_smart_cane_data.m` ausfuehren und einen Screenshot des Live-Abstandsdiagramms erstellen.
2. In MATLAB `matlab/analyze_calibration.m` ausfuehren und `matlab/output/calibration_curve.png`, `calibration_error.png` und `filter_examples.png` in den Bericht einfuegen.
3. In MATLAB/Simulink `simulink/create_smart_cane_model.m` ausfuehren und das erzeugte Modell `SmartCaneControl.slx` sowie Scope-Screenshots in den Bericht einfuegen.
4. Ein Foto der realen Schaltung und der Pegelanpassung fuer die HC-SR04-ECHO-Leitung in den Bericht einfuegen.
5. Im Web-Dashboard die Szenarien Hindernis naeher bringen, entfernen sowie Stock neigen/stuerzen live zeigen.
