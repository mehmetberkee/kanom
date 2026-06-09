import json
import math
import time
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer


HOST = "127.0.0.1"
PORT = 5050
PROFILE_LENGTH = 96


def interpolate(start, end, position, length):
    if length <= 1:
        return end
    return start + ((end - start) * (position / (length - 1)))


def hand_test_noise(sample):
    return (
        1.2 * math.sin(sample * 1.65)
        + 0.8 * math.sin(sample * 0.38)
        + 0.25 * math.sin(sample * 3.1)
    )


def realistic_distance(sample):
    phase = sample % PROFILE_LENGTH

    if phase < 10:
        base = 154 + 4 * math.sin(phase * 0.75)
    elif phase < 24:
        base = interpolate(150, 72, phase - 10, 14)
    elif phase < 32:
        base = 69 + 2.6 * math.sin((phase - 24) * 0.8)
    elif phase < 43:
        base = interpolate(66, 31, phase - 32, 11)
    elif phase < 52:
        base = interpolate(32, 13, phase - 43, 9)
    elif phase < 58:
        base = 12 + 1.6 * math.sin((phase - 52) * 1.1)
    elif phase < 70:
        base = interpolate(15, 74, phase - 58, 12)
    elif phase < 78:
        base = 82 + 3.0 * math.sin((phase - 70) * 0.8)
    elif phase < 86:
        base = 101 + 2.5 * math.sin((phase - 78) * 0.7)
    else:
        base = interpolate(98, 158, phase - 86, 10)

    distance = base + hand_test_noise(sample)

    # Manual hand tests produce small spikes when the palm angle changes.
    if phase in (28, 44, 68):
        distance += 7
    if phase in (50, 55):
        distance -= 3

    return round(max(6.0, min(distance, 180.0)), 1)


def cane_state(sample):
    phase = sample % PROFILE_LENGTH
    if 72 <= phase <= 87:
        return "Geneigt"
    return "Normal"


def measurement_available(sample):
    phase = sample % PROFILE_LENGTH
    return phase not in (18, 19, 60, 61)


STARTED_AT = time.time()


def derive_state(distance, cane):
    if distance is None:
        return "Unknown", "Slow"
    if cane == "Gefallen":
        return "Critical", "Continuous"
    if distance <= 10:
        return "Critical", "Continuous"
    if distance <= 20:
        return "Critical", "Fast"
    if distance <= 40:
        return "Danger", "Fast"
    if distance <= 80:
        return "Warning", "Slow"
    return "Safe", "Off"


def current_payload():
    elapsed = time.time() - STARTED_AT
    sample = int(elapsed * 2)
    cane = cane_state(sample)
    distance = realistic_distance(sample) if measurement_available(sample) else None
    risk, buzzer = derive_state(distance, cane)

    return {
        "ok": distance is not None,
        "distance": distance,
        "risk": risk,
        "buzzer": buzzer,
        "cane": cane,
        "mpuAvailable": True,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "source": "mock-manual-bench-simulation",
    }


class MockSmartCaneHandler(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path.split("?", 1)[0] not in ("/", "/status"):
            self.send_response(404)
            self.end_headers()
            return

        payload = json.dumps(current_payload()).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(payload)

    def log_message(self, format, *args):
        return


def main():
    server = ThreadingHTTPServer((HOST, PORT), MockSmartCaneHandler)
    print(f"Mock smart cane API running at http://{HOST}:{PORT}/status")
    print("Press Ctrl+C to stop.")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
