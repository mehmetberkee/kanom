# Smart Cane Simulink Deliverables

This folder contains the Simulink/Fuzzy/PID part of the smart cane final project.

## Files

- `create_smart_cane_model.m`: MATLAB script that generates `SmartCaneControl.slx`.
- `smart_cane_fuzzy_rules.md`: fuzzy input/output memberships and rule table.
- `README.md`: usage notes for the Simulink deliverable.

## How to Generate the Model

Open MATLAB, then run:

```matlab
cd('C:\Users\dxd3d\Desktop\sensorler\simulink')
create_smart_cane_model
```

The script creates `SmartCaneControl.slx` in this folder.

## Model Structure

The generated model includes:

- `Distance_cm` input from the ultrasonic sensor.
- `Tilt_deg` input from the MPU6050 angle estimate.
- `Setpoint_cm` input for the desired minimum safe distance.
- A discrete low-pass style distance filter.
- `error = setpoint - filtered distance`.
- Fuzzy warning branch.
- Optional PID controller branch.
- Manual switch for selecting Fuzzy or PID output.
- PWM comparator for buzzer control.
- Scope blocks for distance, error, control level, and PWM output.

## Fuzzy Controller Behavior

If MATLAB has Fuzzy Logic Toolbox and the Simulink fuzzy block is available, the script creates a `SmartCaneFuzzy.fis` file and connects a Fuzzy Logic Controller block.

If the toolbox block is not available, the script creates a fallback subsystem with lookup tables. This fallback keeps the same project idea:

```text
distance + tilt -> warning level -> PWM buzzer output
```

## Suggested Demo Inputs

For a quick simulation, connect or replace the inports with test sources:

| Signal | Example value |
| --- | --- |
| `Distance_cm` | 20, 60, 120 |
| `Tilt_deg` | 5, 35, 75 |
| `Setpoint_cm` | 80 |

Expected behavior:

- Low distance increases warning level.
- High tilt increases warning level.
- PID output increases when distance is lower than the setpoint.
- PWM output becomes denser as warning level increases.

## Report Mapping

This deliverable supports the final project sections:

- Simulink model creation.
- Error calculation.
- Fuzzy Logic Controller design.
- Optional PID control branch.
- PWM output for real-time buzzer control.
- Scope visualization for screenshots.
