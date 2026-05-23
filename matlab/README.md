# MATLAB Calibration and Data Collection

This folder contains the MATLAB deliverables for the smart cane final project.

## Files

- `collect_smart_cane_data.m`: Continuously reads smart cane data from the Raspberry Pi HTTP API and plots distance/risk live. If the API is not reachable, it uses `../calibration/calibration_measurements.csv` as a repeatable CSV fallback.
- `analyze_calibration.m`: Reads `../calibration/calibration_measurements.csv`, fits a linear calibration model, calculates error metrics, demonstrates moving average and first-order low-pass filtering, and exports result tables/figures.

## Expected Raspberry Pi API

Default endpoint:

```text
http://192.168.22.129:5050/status
```

Expected JSON fields:

```json
{
  "ok": true,
  "distance": 62.4,
  "risk": "Warning",
  "buzzer": "Slow",
  "cane": "Normal",
  "timestamp": "2026-05-18T08:00:00Z"
}
```

Change `apiUrl` at the top of `collect_smart_cane_data.m` if the Raspberry Pi address is different.

## Run Order

1. Open MATLAB in the repository root or directly in this `matlab` folder.
2. Run:

```matlab
analyze_calibration
```

3. For live collection, start the Raspberry Pi API first, then run:

```matlab
collect_smart_cane_data
```

Press `Ctrl+C` to stop live collection.

## Generated Outputs

The scripts create `matlab/output/` at runtime. Typical outputs are:

- `calibration_error_table.csv`
- `calibration_summary.csv`
- `filter_examples.csv`
- `calibration_curve.png`
- `calibration_error.png`
- `filter_examples.png`
- `live_capture.csv`
