# Demo Artifacts

This folder contains generated evidence files for the final demo/report.

## Generated locally

- `dashboard_live_demo.png`: Web dashboard screenshot captured from `http://localhost:3000` while the mock smart-cane API was running at `http://127.0.0.1:5050/status`.

## Requires MATLAB + Simulink

The local machine did not expose a full MATLAB/Simulink installation through `matlab`, `winget`, or Chocolatey. Package managers only showed MATLAB Runtime/Connector packages, which cannot generate a Simulink `.slx` model from `create_smart_cane_model.m`.

Run this command on a machine with MATLAB + Simulink installed:

```matlab
cd('C:\Users\dxd3d\Desktop\sensorler\simulink')
create_smart_cane_model
```

Expected output:

- `simulink/SmartCaneControl.slx`

The report-ready Simulink scope plots are already available under `simulink/output/`.
