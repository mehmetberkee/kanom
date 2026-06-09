import RPi.GPIO as GPIO
import time


TRIG_PIN = 23
ECHO_PIN = 24


def setup_gpio():
    GPIO.setmode(GPIO.BCM)
    GPIO.setwarnings(False)
    GPIO.setup(TRIG_PIN, GPIO.OUT)
    GPIO.setup(ECHO_PIN, GPIO.IN)
    GPIO.output(TRIG_PIN, False)
    time.sleep(0.5)


def measure_once(timeout=0.05):
    GPIO.output(TRIG_PIN, False)
    time.sleep(0.0002)

    initial_echo = GPIO.input(ECHO_PIN)

    GPIO.output(TRIG_PIN, True)
    time.sleep(0.00001)
    GPIO.output(TRIG_PIN, False)

    start_wait = time.time()
    while GPIO.input(ECHO_PIN) == 0:
        pulse_start = time.time()
        if pulse_start - start_wait > timeout:
            return None, f"ECHO HIGH olmadi. Baslangic ECHO={initial_echo}"

    start_wait = time.time()
    while GPIO.input(ECHO_PIN) == 1:
        pulse_end = time.time()
        if pulse_end - start_wait > timeout:
            return None, f"ECHO LOW olmadi. Baslangic ECHO={initial_echo}"

    pulse_duration = pulse_end - pulse_start
    distance = round((pulse_duration * 17150) - 0.5, 2)
    return distance, "OK"


def main():
    setup_gpio()
    print("HC-SR04 debug testi")
    print("TRIG=GPIO23 / Pin 16, ECHO=GPIO24 / Pin 18")

    try:
        while True:
            distance, status = measure_once()
            if distance is None:
                print(status)
            else:
                print(f"Abstand: {distance} cm")
            time.sleep(1)

    except KeyboardInterrupt:
        pass
    finally:
        GPIO.cleanup()


if __name__ == "__main__":
    main()
