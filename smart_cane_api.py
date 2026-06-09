import json
import math
import threading
import time
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import RPi.GPIO as GPIO

try:
    import smbus
except ImportError:
    try:
        import smbus2 as smbus
    except ImportError:
        smbus = None


BUZZER_PIN = 4
TRIG_PIN = 23
ECHO_PIN = 24
BUZZER_ENABLED = False

MPU_ADDRESS = 0x68
POWER_MGMT_1 = 0x6B
FALL_ANGLE_LIMIT = 70
FALL_TIME_LIMIT = 3.0

HOST = "0.0.0.0"
PORT = 5050

NOTES = {
    "C4": 262,
    "E4": 330,
    "G4": 392,
    "C5": 523,
}

mpu_bus = None
fall_started_at = None
latest_status = {
    "ok": False,
    "distance": None,
    "risk": "Unknown",
    "buzzer": "Off",
    "cane": "MPU fehlt",
    "mpuAvailable": False,
    "timestamp": None,
}
status_lock = threading.Lock()
stop_event = threading.Event()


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
        return False

    try:
        mpu_bus = smbus.SMBus(1)
        mpu_bus.write_byte_data(MPU_ADDRESS, POWER_MGMT_1, 0)
        return True
    except OSError:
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

        return {
            "x_rotation": get_x_rotation(accel_x, accel_y, accel_z),
            "y_rotation": get_y_rotation(accel_x, accel_y, accel_z),
            "gyro_x": read_word_2c(0x43) / 131.0,
            "gyro_y": read_word_2c(0x45) / 131.0,
            "gyro_z": read_word_2c(0x47) / 131.0,
        }
    except OSError:
        return None


def get_cane_state(mpu_data):
    global fall_started_at

    if mpu_data is None:
        return "MPU fehlt"

    max_angle = max(abs(mpu_data["x_rotation"]), abs(mpu_data["y_rotation"]))
    now = time.time()

    if max_angle >= FALL_ANGLE_LIMIT:
        if fall_started_at is None:
            fall_started_at = now
        if now - fall_started_at >= FALL_TIME_LIMIT:
            return "Gefallen"
        return "Geneigt"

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
        if stop_event.is_set():
            break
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
    return round((pulse_duration * 17150) - 0.5, 2)


def get_filtered_distance(sample_count=5):
    distances = []

    for _ in range(sample_count):
        distance = measure_distance_cm()
        if distance is not None and 2 <= distance <= 400:
            distances.append(distance)
        time.sleep(0.04)

    if not distances:
        return None

    return round(sum(distances) / len(distances), 1)


def derive_status(distance, cane_state):
    if cane_state == "Gefallen":
        return "Critical", "Continuous"
    if distance is None:
        return "Unknown", "Slow"
    if distance <= 10:
        return "Critical", "Continuous"
    if distance <= 20:
        return "Critical", "Fast"
    if distance <= 40:
        return "Danger", "Fast"
    if distance <= 80:
        return "Warning", "Slow"
    return "Safe", "Off"


def alert_buzzer(buzzer_mode):
    if not BUZZER_ENABLED:
        GPIO.output(BUZZER_PIN, GPIO.LOW)
        time.sleep(0.25)
        return

    if buzzer_mode == "Off":
        GPIO.output(BUZZER_PIN, GPIO.LOW)
        time.sleep(0.25)
    elif buzzer_mode == "Slow":
        buzz(NOTES["C4"], 0.12)
        time.sleep(0.7)
    elif buzzer_mode == "Fast":
        buzz(NOTES["G4"], 0.12)
        time.sleep(0.12)
    else:
        buzz(NOTES["C5"], 0.45)
        time.sleep(0.08)


def sensor_loop():
    mpu_available = setup_mpu6050()

    while not stop_event.is_set():
        distance = get_filtered_distance()
        mpu_data = read_mpu6050()
        cane_state = get_cane_state(mpu_data)
        risk, buzzer = derive_status(distance, cane_state)

        with status_lock:
            latest_status.update(
                {
                    "ok": distance is not None,
                    "distance": distance,
                    "risk": risk,
                    "buzzer": buzzer,
                    "cane": cane_state,
                    "mpuAvailable": mpu_available and mpu_data is not None,
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                }
            )

        distance_label = "nicht gelesen" if distance is None else f"{distance:.1f} cm"
        print(f"Abstand: {distance_label} | Stock: {cane_state}", flush=True)

        alert_buzzer(buzzer)


class SmartCaneHandler(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path not in ("/", "/status"):
            self.send_response(404)
            self.end_headers()
            return

        with status_lock:
            payload = json.dumps(latest_status).encode("utf-8")

        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(payload)

    def log_message(self, format, *args):
        return


def main():
    setup_gpio()
    worker = threading.Thread(target=sensor_loop, daemon=True)
    worker.start()

    server = ThreadingHTTPServer((HOST, PORT), SmartCaneHandler)
    print(f"Smart cane API running at http://{HOST}:{PORT}/status")

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        stop_event.set()
        GPIO.output(BUZZER_PIN, GPIO.LOW)
        GPIO.cleanup()
        server.server_close()


if __name__ == "__main__":
    main()
