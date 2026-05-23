import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { NextResponse } from "next/server";
import path from "node:path";

const execFileAsync = promisify(execFile);

type SensorResponse = {
  ok: boolean;
  source: "local" | "ssh";
  pin: string;
  host?: string;
  measurement?: {
    temperatureC: number;
    humidity: number;
    timestamp: string;
  };
  error?: string;
  hint?: string;
};

// Current user wiring: DHT11 DATA -> GPIO14 (physical pin 8).
const DEFAULT_PIN = process.env.SENSOR_DHT_PIN ?? "D14";

export async function GET() {
  const mode = process.env.SENSOR_READ_MODE === "ssh" ? "ssh" : "local";

  try {
    const measurement =
      mode === "ssh" ? await readRemoteMeasurement(DEFAULT_PIN) : await readLocalMeasurement(DEFAULT_PIN);

    return NextResponse.json<SensorResponse>({
      ok: true,
      source: mode,
      pin: DEFAULT_PIN,
      host: mode === "ssh" ? process.env.SENSOR_SSH_HOST : undefined,
      measurement,
    });
  } catch (error) {
    return NextResponse.json<SensorResponse>({
      ok: false,
      source: mode,
      pin: DEFAULT_PIN,
      host: mode === "ssh" ? process.env.SENSOR_SSH_HOST : undefined,
      error: error instanceof Error ? error.message : "Unknown sensor read error",
      hint:
        mode === "ssh"
          ? "Set SENSOR_SSH_HOST and SENSOR_SSH_USER, copy the Python reader script to Raspberry Pi, and make sure passwordless SSH works."
          : "Run this Next.js server on the Raspberry Pi itself, or switch to SENSOR_READ_MODE=ssh for remote reads.",
    });
  }
}

async function readLocalMeasurement(pin: string) {
  const scriptPath = path.join(process.cwd(), "scripts", "read_dht11.py");
  const { stdout } = await execFileAsync("python3", [scriptPath], {
    env: { ...process.env, SENSOR_DHT_PIN: pin },
    timeout: 15000,
  });

  return parseMeasurement(stdout);
}

async function readRemoteMeasurement(pin: string) {
  const host = process.env.SENSOR_SSH_HOST;
  const user = process.env.SENSOR_SSH_USER;
  const remoteScript = process.env.SENSOR_SSH_REMOTE_SCRIPT ?? "~/read_dht11.py";

  if (!host || !user) {
    throw new Error("Missing SENSOR_SSH_HOST or SENSOR_SSH_USER environment variable.");
  }

  const remoteCommand = `SENSOR_DHT_PIN=${pin} python3 ${remoteScript}`;
  const { stdout } = await execFileAsync(
    "ssh",
    ["-o", "BatchMode=yes", "-o", "ConnectTimeout=8", `${user}@${host}`, remoteCommand],
    { timeout: 15000 },
  );

  return parseMeasurement(stdout);
}

function parseMeasurement(raw: string) {
  const parsed = JSON.parse(raw) as {
    temperatureC: number;
    humidity: number;
    timestamp: string;
  };

  if (typeof parsed.temperatureC !== "number" || typeof parsed.humidity !== "number") {
    throw new Error("Sensor script returned invalid measurement JSON.");
  }

  return parsed;
}
