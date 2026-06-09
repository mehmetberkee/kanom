import RPi.GPIO as GPIO
import time


# BCM pin numbers
BUZZER_PIN = 4


NOTES = {
    "C4": 262,
    "CS4": 277,
    "D4": 294,
    "DS4": 311,
    "E4": 330,
    "F4": 349,
    "FS4": 370,
    "G4": 392,
    "GS4": 415,
    "A4": 440,
    "AS4": 466,
    "B4": 494,
    "C5": 523,
}


def buzz(frequency, length):
    if frequency == 0:
        time.sleep(length)
        return

    period = 1.0 / frequency
    delay_value = period / 2
    cycles = int(length * frequency)

    for _ in range(cycles):
        GPIO.output(BUZZER_PIN, GPIO.HIGH)
        time.sleep(delay_value)
        GPIO.output(BUZZER_PIN, GPIO.LOW)
        time.sleep(delay_value)


def setup_gpio():
    GPIO.setmode(GPIO.BCM)
    GPIO.setup(BUZZER_PIN, GPIO.OUT)
    GPIO.output(BUZZER_PIN, GPIO.LOW)


def alert_pattern(name, frequency, beep_length, pause_length, repeat_count):
    print(name)

    for _ in range(repeat_count):
        buzz(frequency, beep_length)
        GPIO.output(BUZZER_PIN, GPIO.LOW)
        time.sleep(pause_length)


def main():
    setup_gpio()

    try:
        while True:
            alert_pattern("Entferntes Hindernis: langsame Warnung", NOTES["C4"], 0.15, 0.8, 3)
            time.sleep(1)

            alert_pattern("Mittlerer Abstand: mittlere Warnung", NOTES["E4"], 0.15, 0.35, 5)
            time.sleep(1)

            alert_pattern("Nahes Hindernis: schnelle Warnung", NOTES["G4"], 0.12, 0.12, 8)
            time.sleep(1)

            alert_pattern("Sehr nahes Hindernis: kritische Warnung", NOTES["C5"], 0.6, 0.15, 3)
            time.sleep(2)

    except KeyboardInterrupt:
        pass
    finally:
        GPIO.output(BUZZER_PIN, GPIO.LOW)
        GPIO.cleanup()


if __name__ == "__main__":
    main()
