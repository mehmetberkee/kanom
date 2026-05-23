#!/usr/bin/env python3
import json
import os
import sys
import time

try:
    import adafruit_dht
    import board
except Exception as exc:
    print(f"Import error: {exc}", file=sys.stderr)
    sys.exit(1)


# Current user wiring uses GPIO14 (physical pin 8) as the data line.
PIN_NAME = os.environ.get("SENSOR_DHT_PIN", "D14")


def resolve_pin(pin_name: str):
    try:
        return getattr(board, pin_name)
    except AttributeError as exc:
        raise RuntimeError(f"Unsupported pin name: {pin_name}") from exc


def main():
    pin = resolve_pin(PIN_NAME)
    sensor = adafruit_dht.DHT11(pin, use_pulseio=False)

    last_error = None

    try:
        for _ in range(5):
            try:
                temperature = sensor.temperature
                humidity = sensor.humidity

                if temperature is None or humidity is None:
                    raise RuntimeError("Received empty reading from DHT11.")

                print(
                    json.dumps(
                        {
                            "temperatureC": float(temperature),
                            "humidity": float(humidity),
                            "timestamp": time.strftime("%Y-%m-%dT%H:%M:%S"),
                        }
                    )
                )
                return
            except Exception as exc:
                last_error = exc
                time.sleep(1.5)
    finally:
        sensor.exit()

    raise RuntimeError(f"DHT11 read failed after retries: {last_error}")


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(str(exc), file=sys.stderr)
        sys.exit(1)
