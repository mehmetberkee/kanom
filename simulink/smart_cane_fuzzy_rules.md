# Smart Cane Fuzzy Rules

This document defines the fuzzy control concept for the smart cane Simulink model. The controller estimates a `warning_level` from two inputs:

- `distance_cm`: measured obstacle distance from the ultrasonic sensor.
- `tilt_deg`: estimated cane/body tilt angle from the MPU6050.

The output is:

- `warning_level`: buzzer intensity command from `0` to `100`. Higher values create a stronger or denser PWM buzzer warning.

## Input Memberships

### Distance

| Fuzzy set | Range idea | Meaning |
| --- | --- | --- |
| `very_close` | 0-45 cm | Immediate obstacle, high collision risk |
| `near` | 30-110 cm | Obstacle is close enough to warn |
| `safe` | 90-200 cm | No immediate obstacle warning needed |

### Tilt

| Fuzzy set | Range idea | Meaning |
| --- | --- | --- |
| `upright` | 0-20 deg | Cane/user posture is normal |
| `tilted` | 15-55 deg | Possible instability or intentional movement |
| `fall_risk` | 50-90 deg | Strong fall or abnormal tilt risk |

## Output Memberships

| Fuzzy set | Output range idea | Buzzer behavior |
| --- | --- | --- |
| `low` | 0-25 | Off or slow pulse |
| `medium` | 20-70 | Medium pulse warning |
| `high` | 60-100 | Fast/continuous warning |

## Rule Table

| Rule | Distance | Tilt | Warning level | Reason |
| --- | --- | --- | --- | --- |
| 1 | `very_close` | `upright` | `high` | Close obstacle must warn even if posture is stable. |
| 2 | `very_close` | `tilted` | `high` | Close obstacle plus movement increases risk. |
| 3 | `very_close` | `fall_risk` | `high` | Collision and fall risks are both critical. |
| 4 | `near` | `upright` | `medium` | User has time to react, so warning is moderate. |
| 5 | `near` | `tilted` | `medium` | Moderate distance and tilt need a clear warning. |
| 6 | `near` | `fall_risk` | `high` | Fall risk should dominate the distance condition. |
| 7 | `safe` | `upright` | `low` | No urgent warning is needed. |
| 8 | `safe` | `tilted` | `medium` | Tilt can still indicate instability even without an obstacle. |
| 9 | `safe` | `fall_risk` | `high` | Fall-risk warning is required even when distance is safe. |

## Control Interpretation

The fuzzy output is used as a PWM duty command:

- `0-25`: buzzer off or slow intermittent beep.
- `25-70`: medium frequency beep.
- `70-100`: fast or continuous beep.

In the generated Simulink model, the Fuzzy branch can be compared with the optional PID branch. The PID branch uses:

```text
error = setpoint_cm - filtered_distance_cm
```

This makes the PID output higher when the measured distance is below the desired safety setpoint.
