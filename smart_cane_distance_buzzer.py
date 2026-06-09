import RPi.GPIO as GPIO
import math
import time

try:
    import smbus
except ImportError:
    try:
        import smbus2 as smbus
    except ImportError:
        smbus = None


# BCM pin numbers
BUZZER_PIN = 4
TRIG_PIN = 23
ECHO_PIN = 24

MPU_ADDRESS = 0x68
POWER_MGMT_1 = 0x6B
FALL_ANGLE_LIMIT = 70
FALL_TIME_LIMIT = 3.0


NOTES = {
    "C4": 262,
    "E4": 330,
    "G4": 392,
    "C5": 523,
}

mpu_bus = None
fall_started_at = None


def setup_gpio():
    GPIO.setmode(GPIO.BCM)
    GPIO.setwarnings(False)
    GPIO.setup(BUZZER_PIN, GPIO.OUT)
    GPIO.setup(TRIG_PIN, GPIO.OUT)
    GPIO.setup(ECHO_PIN, GPIO.IN)

    GPIO.output(BUZZER_PIN, GPIO.LOW)
    GPIO.output(TRIG_PIN, GPIO.LOW)
    time.sleep(0.2)


def setup_mpu6050():
    global mpu_bus

    if smbus is None:
        print("smbus-Bibliothek fehlt. MPU6050 ist deaktiviert.")
        return False

    try:
        mpu_bus = smbus.SMBus(1)
        mpu_bus.write_byte_data(MPU_ADDRESS, POWER_MGMT_1, 0)
        print("MPU6050 aktiv")
        return True
    except OSError:
        print("MPU6050 nicht gefunden. Abstand + Buzzer laufen weiter.")
        mpu_bus = None
        return False


def read_word(register):
    high = mpu_bus.read_byte_data(MPU_ADDRESS, register)
    low = mpu_bus.read_byte_data(MPU_ADDRESS, register + 1)
    return (high << 8) + low


def read_word_2c(register):
    value = read_word(register)
    if value >= 0x8000:
        return -((65535 - value) + 1)
    return value


def vector_distance(a, b):
    return math.sqrt((a * a) + (b * b))


def get_x_rotation(x, y, z):
    radians = math.atan2(y, vector_distance(x, z))
    return math.degrees(radians)


def get_y_rotation(x, y, z):
    radians = math.atan2(x, vector_distance(y, z))
    return -math.degrees(radians)


def read_mpu6050():
    if mpu_bus is None:
        return None

    try:
        accel_x = read_word_2c(0x3B) / 16384.0
        accel_y = read_word_2c(0x3D) / 16384.0
        accel_z = read_word_2c(0x3F) / 16384.0

        gyro_x = read_word_2c(0x43) / 131.0
        gyro_y = read_word_2c(0x45) / 131.0
        gyro_z = read_word_2c(0x47) / 131.0

        x_rotation = get_x_rotation(accel_x, accel_y, accel_z)
        y_rotation = get_y_rotation(accel_x, accel_y, accel_z)

        return {
            "accel_x": accel_x,
            "accel_y": accel_y,
            "accel_z": accel_z,
            "gyro_x": gyro_x,
            "gyro_y": gyro_y,
            "gyro_z": gyro_z,
            "x_rotation": x_rotation,
            "y_rotation": y_rotation,
        }
    except OSError:
        return None


def get_cane_state(mpu_data):
    global fall_started_at

    if mpu_data is None:
        return "MPU fehlt"

    x_angle = abs(mpu_data["x_rotation"])
    y_angle = abs(mpu_data["y_rotation"])
    max_angle = max(x_angle, y_angle)
    now = time.time()

    if max_angle >= FALL_ANGLE_LIMIT:
        if fall_started_at is None:
            fall_started_at = now
        if now - fall_started_at >= FALL_TIME_LIMIT:
            return "Gefallen"
        return "Stark geneigt"

    fall_started_at = None

    if max_angle >= 45:
        return "Geneigt"
    return "Normal"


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


def measure_distance_cm(timeout=0.05):
    GPIO.output(TRIG_PIN, False)
    time.sleep(0.0002)

    GPIO.output(TRIG_PIN, True)
    time.sleep(0.00001)
    GPIO.output(TRIG_PIN, False)

    pulse_start = time.time()
    start_wait = time.time()
    while GPIO.input(ECHO_PIN) == 0:
        pulse_start = time.time()
        if pulse_start - start_wait > timeout:
            return None

    pulse_end = time.time()
    start_wait = time.time()
    while GPIO.input(ECHO_PIN) == 1:
        pulse_end = time.time()
        if pulse_end - start_wait > timeout:
            return None

    pulse_duration = pulse_end - pulse_start
    distance = pulse_duration * 17150
    return round(distance - 0.5, 2)


def get_filtered_distance(sample_count=5):
    distances = []

    for _ in range(sample_count):
        distance = measure_distance_cm()
        if distance is not None and 2 <= distance <= 400:
            distances.append(distance)
        time.sleep(0.04)

    if not distances:
        return None

    return sum(distances) / len(distances)


def alert_by_system_state(distance, cane_state):
    if cane_state == "Gefallen":
        print("Stockstatus: Gefallen - kritischer Alarm")
        buzz(NOTES["C5"], 0.8)
        time.sleep(0.1)
        return

    if distance is None:
        print(f"Abstand nicht gelesen | Stock: {cane_state}")
        buzz(NOTES["C4"], 0.08)
        time.sleep(0.8)
        return

    print(f"Abstand: {distance:.1f} cm | Stock: {cane_state}")

    if distance > 80:
        GPIO.output(BUZZER_PIN, GPIO.LOW)
        time.sleep(0.3)
    elif distance > 40:
        buzz(NOTES["C4"], 0.12)
        time.sleep(0.7)
    elif distance > 20:
        buzz(NOTES["E4"], 0.12)
        time.sleep(0.3)
    elif distance > 10:
        buzz(NOTES["G4"], 0.12)
        time.sleep(0.12)
    else:
        buzz(NOTES["C5"], 0.5)
        time.sleep(0.08)


def main():
    setup_gpio()
    setup_mpu6050()
    print("HC-SR04-Abstandssensor + Buzzer-Warnung")

    try:
        while True:
            distance = get_filtered_distance()
            mpu_data = read_mpu6050()
            cane_state = get_cane_state(mpu_data)
            alert_by_system_state(distance, cane_state)

    except KeyboardInterrupt:
        pass
    finally:
        GPIO.output(BUZZER_PIN, GPIO.LOW)
        GPIO.cleanup()


if __name__ == "__main__":
    main()
