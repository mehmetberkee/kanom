"use client";

import React from "react";

type RiskLevel = "Achtung" | "Gefahr" | "Kritisch";
type BuzzerMode = "Aus" | "Langsam" | "Schnell" | "Kontinuierlich";
type CaneStatus = "Normal" | "Geneigt" | "Gefallen";
type SensorState = "Aktiv" | "Passiv" | "Optional";

type SystemEvent = {
  id: number;
  time: string;
  message: string;
  tone: "info" | "warn" | "alert";
};

type Telemetry = {
  distance: number;
  risk: RiskLevel;
  buzzer: BuzzerMode;
  cane: CaneStatus;
  history: number[];
};

type SmartCaneApiResponse = {
  ok?: boolean;
  distance?: number | null;
  risk?: string;
  buzzer?: string;
  cane?: string;
  mpuAvailable?: boolean;
  timestamp?: string;
};

const HISTORY_LENGTH = 40;
const SMART_CANE_API_URL = "/api/smart-cane";

function deriveRisk(distance: number): RiskLevel {
  if (distance <= 20) return "Kritisch";
  if (distance <= 40) return "Gefahr";
  return "Achtung";
}

function deriveBuzzer(distance: number): BuzzerMode {
  if (distance <= 15) return "Kontinuierlich";
  if (distance <= 30) return "Schnell";
  if (distance <= 60) return "Langsam";
  return "Aus";
}

function riskTone(risk: RiskLevel): "info" | "warn" | "alert" {
  if (risk === "Kritisch") return "alert";
  if (risk === "Gefahr") return "warn";
  return "info";
}

function riskColor(risk: RiskLevel): string {
  if (risk === "Kritisch") return "var(--alert)";
  if (risk === "Gefahr") return "var(--warn)";
  return "var(--accent)";
}

function caneTone(cane: CaneStatus): "info" | "warn" | "alert" {
  if (cane === "Gefallen") return "alert";
  if (cane === "Geneigt") return "warn";
  return "info";
}

function buzzerTone(buzzer: BuzzerMode): "info" | "warn" | "alert" {
  if (buzzer === "Kontinuierlich") return "alert";
  if (buzzer === "Schnell") return "warn";
  if (buzzer === "Langsam") return "info";
  return "info";
}

function nowLabel(): string {
  return new Date().toLocaleTimeString("de-DE", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function normalizeBuzzerMode(raw: unknown, distance: number): BuzzerMode {
  if (typeof raw !== "string") return deriveBuzzer(distance);

  const value = raw.toLowerCase();
  if (value.includes("continuous") || value.includes("kontinuier") || value.includes("surekli")) {
    return "Kontinuierlich";
  }
  if (value.includes("fast") || value.includes("schnell") || value.includes("hizli")) return "Schnell";
  if (value.includes("slow") || value.includes("langsam") || value.includes("yavas")) return "Langsam";
  if (value.includes("off") || value.includes("aus") || value.includes("kapali")) return "Aus";

  return deriveBuzzer(distance);
}

function normalizeCaneStatus(raw: unknown): CaneStatus {
  if (typeof raw !== "string") return "Normal";

  const value = raw.toLowerCase();
  if (value.includes("dustu") || value.includes("fall") || value.includes("gefallen")) return "Gefallen";
  if (value.includes("egim") || value.includes("tilt") || value.includes("geneigt")) return "Geneigt";

  return "Normal";
}

export default function SmartCaneDashboard() {
  const [telemetry, setTelemetry] = React.useState<Telemetry>(() => {
    const seed = Array.from({ length: HISTORY_LENGTH }, (_, i) =>
      60 + Math.sin(i / 3) * 25 + Math.random() * 8,
    );
    const distance = 34;
    return {
      distance,
      risk: deriveRisk(distance),
      buzzer: deriveBuzzer(distance),
      cane: "Normal",
      history: seed,
    };
  });

  const [events, setEvents] = React.useState<SystemEvent[]>([
    { id: 1, time: nowLabel(), message: "Hindernis in 25 cm Abstand erkannt", tone: "warn" },
    { id: 2, time: nowLabel(), message: "Kritische Warnung aktiv", tone: "alert" },
    { id: 3, time: nowLabel(), message: "Stock in Sturzposition", tone: "alert" },
    { id: 4, time: nowLabel(), message: "System gestartet, Sensoren bereit", tone: "info" },
  ]);

  const [sensorOnline, setSensorOnline] = React.useState(false);

  const eventIdRef = React.useRef(events.length + 1);
  const prevRiskRef = React.useRef<RiskLevel>(telemetry.risk);
  const prevCaneRef = React.useRef<CaneStatus>(telemetry.cane);
  const telemetryRef = React.useRef<Telemetry>(telemetry);
  const sensorOnlineRef = React.useRef(sensorOnline);

  React.useEffect(() => {
    telemetryRef.current = telemetry;
  }, [telemetry]);

  React.useEffect(() => {
    sensorOnlineRef.current = sensorOnline;
  }, [sensorOnline]);

  const pushEvent = React.useCallback((message: string, tone: "info" | "warn" | "alert") => {
    setEvents((current) => {
      const next: SystemEvent = {
        id: eventIdRef.current++,
        time: nowLabel(),
        message,
        tone,
      };
      return [next, ...current].slice(0, 8);
    });
  }, []);

  React.useEffect(() => {
    let stopped = false;

    const pollSensor = async () => {
      try {
        const response = await fetch(`${SMART_CANE_API_URL}?t=${Date.now()}`, {
          cache: "no-store",
        });
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const data = (await response.json()) as SmartCaneApiResponse;
        if (typeof data.distance !== "number") {
          throw new Error("Distance value is missing");
        }

        const distance = Math.round(data.distance);
        const risk = deriveRisk(distance);
        const buzzer = normalizeBuzzerMode(data.buzzer, distance);
        const cane = normalizeCaneStatus(data.cane);

        if (!sensorOnlineRef.current) {
          pushEvent("Mit Raspberry-Pi-Sensordienst verbunden", "info");
        }
        setSensorOnline(true);

        if (!stopped) {
          setTelemetry((current) => ({
            distance,
            risk,
            buzzer,
            cane,
            history: [...current.history.slice(1), distance],
          }));
        }
      } catch {
        if (sensorOnlineRef.current) {
          pushEvent("Verbindung zum Raspberry-Pi-Sensordienst getrennt", "alert");
        }
        setSensorOnline(false);
      }
    };

    pollSensor();
    const timer = window.setInterval(pollSensor, 1000);

    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [pushEvent]);

  React.useEffect(() => {
    if (telemetry.risk !== prevRiskRef.current) {
      prevRiskRef.current = telemetry.risk;
      if (telemetry.risk === "Kritisch") {
        pushEvent("Kritische Warnung aktiv", "alert");
      } else if (telemetry.risk === "Gefahr") {
        pushEvent(`Hindernis in ${telemetry.distance} cm Abstand erkannt`, "warn");
      }
    }
    if (telemetry.cane !== prevCaneRef.current) {
      prevCaneRef.current = telemetry.cane;
      if (telemetry.cane === "Gefallen") {
        pushEvent("Stock in Sturzposition", "alert");
      } else if (telemetry.cane === "Geneigt") {
        pushEvent("Stock geneigt erkannt", "warn");
      } else {
        pushEvent("Stock ist in die Normalposition zurueckgekehrt", "info");
      }
    }
  }, [telemetry.risk, telemetry.cane, telemetry.distance, pushEvent]);

  return (
    <div
      style={{
        minHeight: "100vh",
        background:
          "radial-gradient(circle at top left, rgba(143, 191, 165, 0.14), transparent 26%), var(--bg)",
        padding: 20,
      }}
    >
      <div
        style={{
          maxWidth: 1480,
          margin: "0 auto",
          display: "grid",
          gap: 18,
        }}
      >
        <TopBar telemetry={telemetry} sensorOnline={sensorOnline} />

        <div
          style={{
            display: "grid",
            gap: 18,
            gridTemplateColumns: "minmax(260px, 1fr) minmax(420px, 2fr) minmax(260px, 1fr)",
            alignItems: "start",
          }}
        >
          <LeftPanel telemetry={telemetry} />
          <CenterPanel telemetry={telemetry} />
          <RightPanel sensorOnline={sensorOnline} />
        </div>

        <div
          style={{
            display: "grid",
            gap: 18,
            gridTemplateColumns: "minmax(0, 1.4fr) minmax(320px, 1fr)",
          }}
        >
          <MeasurementChart history={telemetry.history} risk={telemetry.risk} />
          <SystemEvents events={events} />
        </div>

        <AiAssistantPanel telemetryRef={telemetryRef} pushEvent={pushEvent} />
      </div>
    </div>
  );
}

function TopBar({ telemetry, sensorOnline }: { telemetry: Telemetry; sensorOnline: boolean }) {
  return (
    <div
      className="card"
      style={{
        padding: "18px 22px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 16,
        flexWrap: "wrap",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <div
          style={{
            width: 44,
            height: 44,
            borderRadius: 12,
            background: "var(--bg-sunk)",
            display: "grid",
            placeItems: "center",
            color: riskColor(telemetry.risk),
          }}
        >
          <CaneIcon size={26} />
        </div>
        <div>
          <div className="pill pill-accent" style={{ marginBottom: 6 }}>
            <span className="live-dot" />
            Live-Verbindung · Raspberry Pi
          </div>
          <div className="serif" style={{ fontSize: 28, lineHeight: 1 }}>
            Smart-Cane-Ueberwachung
          </div>
          <div style={{ fontSize: 13, color: "var(--fg-mute)", marginTop: 4 }}>
            Abstand, Balance und Warnsysteme in Echtzeit ueberwachen.
          </div>
        </div>
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <Chip tone={sensorOnline ? "info" : "alert"} label={sensorOnline ? "Sensor · Live" : "Sensor · Wartet"} />
        <Chip tone={riskTone(telemetry.risk)} label={`Risk · ${telemetry.risk}`} />
        <Chip tone={caneTone(telemetry.cane)} label={`Stock · ${telemetry.cane}`} />
        <Chip tone={buzzerTone(telemetry.buzzer)} label={`Buzzer · ${telemetry.buzzer}`} />
      </div>
    </div>
  );
}

function LeftPanel({ telemetry }: { telemetry: Telemetry }) {
  return (
    <div style={{ display: "grid", gap: 14 }}>
      <Card>
        <div className="sec-h">Aktueller Abstand</div>
        <div
          className="stat-num"
          style={{ fontSize: 44, lineHeight: 1, color: riskColor(telemetry.risk) }}
        >
          {telemetry.distance}
          <span style={{ fontSize: 18, marginLeft: 6, color: "var(--fg-mute)" }}>cm</span>
        </div>
        <div style={{ marginTop: 8, fontSize: 13, color: "var(--fg-mute)" }}>
          HC-SR04-Ultraschallmessung
        </div>
      </Card>

      <StatusBlock
        label="Risikostufe"
        value={telemetry.risk}
        tone={riskTone(telemetry.risk)}
        description={
          telemetry.risk === "Kritisch" ?
             "Sehr nahes Hindernis. Sofort die Richtung aendern."
            : telemetry.risk === "Gefahr" ?
               "Nahes Hindernis. Vorsichtig weitergehen."
              : "Freier Bereich, sicherer Abstand."
        }
      />

      <StatusBlock
        label="Buzzer-Status"
        value={telemetry.buzzer}
        tone={buzzerTone(telemetry.buzzer)}
        description={
          telemetry.buzzer === "Kontinuierlich" ?
             "Hindernis sehr nah, durchgehender Alarm."
            : telemetry.buzzer === "Schnell" ?
               "Hindernis kommt naeher, schneller Beep."
              : telemetry.buzzer === "Langsam" ?
                 "Hindernis erkannt, langsamer Beep."
                : "Kein Hindernis, Alarm deaktiviert."
        }
      />

      <StatusBlock
        label="Stockstatus"
        value={telemetry.cane}
        tone={caneTone(telemetry.cane)}
        description={
          telemetry.cane === "Gefallen" ?
             "MPU6050 hat eine Sturzposition erkannt."
            : telemetry.cane === "Geneigt" ?
               "Der Stock wird geneigt verwendet."
              : "Der Stock ist gerade und stabil."
        }
      />
    </div>
  );
}

function CenterPanel({ telemetry }: { telemetry: Telemetry }) {
  const ratio = Math.max(0, Math.min(1, telemetry.distance / 150));
  return (
    <div style={{ display: "grid", gap: 14 }}>
      <Card style={{ padding: 28 }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 12,
          }}
        >
          <div className="sec-h" style={{ margin: 0 }}>
            Grosse Abstandsanzeige
          </div>
          <div className={`pill pill-${riskTone(telemetry.risk)}`}>
            <span className="pill-dot" /> {telemetry.risk}
          </div>
        </div>
        <DistanceGauge distance={telemetry.distance} risk={telemetry.risk} />

        <div style={{ marginTop: 22 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              fontSize: 12,
              color: "var(--fg-faint)",
              marginBottom: 8,
            }}
          >
            <span>0 cm</span>
            <span>Hindernisabstand</span>
            <span>150+ cm</span>
          </div>
          <RiskBar distance={telemetry.distance} ratio={ratio} />
          <div style={{ marginTop: 8, fontSize: 12, color: "var(--fg-mute)" }}>
            Wenn das Hindernis naeher kommt, aendern sich Anzeige und Farbe dynamisch.
          </div>
        </div>
      </Card>

      <Card>
        <div className="sec-h">Naehevisualisierung</div>
        <ProximityVisual distance={telemetry.distance} risk={telemetry.risk} />
      </Card>
    </div>
  );
}

function RightPanel({ sensorOnline }: { sensorOnline: boolean }) {
  const sensors: Array<{
    name: string;
    role: string;
    state: SensorState;
    icon: React.ReactNode;
  }> = [
    { name: "HC-SR04", role: "Ultraschall-Abstandssensor", state: "Aktiv", icon: <SonarIcon /> },
    { name: "MPU6050", role: "Beschleunigung & Gyroskop (Balance)", state: "Aktiv", icon: <ChipIcon /> },
    { name: "Buzzer", role: "Akustischer Warnausgang", state: "Aktiv", icon: <BellIcon /> },
    { name: "Servo", role: "Richtungs-/Impulsmotor", state: "Optional", icon: <GearIcon /> },
  ];

  return (
    <Card>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 14,
        }}
      >
        <div className="sec-h" style={{ margin: 0 }}>
          Sensorstatus
        </div>
        <div className={sensorOnline ? "pill pill-accent" : "pill pill-alert"}>
          <span className="live-dot" /> {sensorOnline ? "3/4 Aktiv" : "Wartet"}
        </div>
      </div>

      <div style={{ display: "grid", gap: 10 }}>
        {sensors.map((sensor) => (
          <SensorRow key={sensor.name} {...sensor} />
        ))}
      </div>

      <div
        style={{
          marginTop: 16,
          padding: 14,
          borderRadius: 12,
          background: "var(--bg-sunk)",
          border: "1px solid var(--line-soft)",
        }}
      >
        <div style={{ fontWeight: 600, marginBottom: 6, fontSize: 13 }}>Zum Servo</div>
        <div style={{ fontSize: 12, color: "var(--fg-mute)", lineHeight: 1.5 }}>
          Der Servomotor ist optional. Nach Anschluss kann er als Vibrations- oder Richtungswarnung integriert werden.
        </div>
      </div>
    </Card>
  );
}

function SensorRow({
  name,
  role,
  state,
  icon,
}: {
  name: string;
  role: string;
  state: SensorState;
  icon: React.ReactNode;
}) {
  const tone: "info" | "warn" | "alert" =
    state === "Aktiv" ? "info" : state === "Optional" ? "warn" : "alert";

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 12,
        padding: 12,
        borderRadius: 12,
        background: "var(--bg-sunk)",
        border: "1px solid var(--line-soft)",
      }}
    >
      <div
        style={{
          width: 36,
          height: 36,
          borderRadius: 10,
          background: "var(--bg-elev)",
          display: "grid",
          placeItems: "center",
          color: "var(--fg-mute)",
        }}
      >
        {icon}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 600, fontSize: 13 }}>{name}</div>
        <div style={{ fontSize: 12, color: "var(--fg-mute)" }}>{role}</div>
      </div>
      <Chip tone={tone} label={state} small />
    </div>
  );
}

function DistanceGauge({ distance, risk }: { distance: number; risk: RiskLevel }) {
  const clamped = Math.max(0, Math.min(150, distance));
  const fraction = clamped / 150;
  const angle = -120 + fraction * 240;
  const color = riskColor(risk);

  return (
    <div style={{ display: "flex", justifyContent: "center", padding: "8px 0" }}>
      <svg viewBox="0 0 220 140" width="100%" style={{ maxWidth: 360 }}>
        <defs>
          <linearGradient id="gaugeGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="var(--alert)" />
            <stop offset="45%" stopColor="var(--warn)" />
            <stop offset="100%" stopColor="var(--accent)" />
          </linearGradient>
        </defs>
        <path
          d="M 20 120 A 90 90 0 0 1 200 120"
          fill="none"
          stroke="var(--line-soft)"
          strokeWidth="14"
          strokeLinecap="round"
        />
        <path
          d="M 20 120 A 90 90 0 0 1 200 120"
          fill="none"
          stroke="url(#gaugeGrad)"
          strokeWidth="14"
          strokeLinecap="round"
          strokeDasharray={`${fraction * 283} 283`}
        />
        <g transform={`rotate(${angle} 110 120)`} style={{ transition: "transform 0.6s" }}>
          <line x1="110" y1="120" x2="110" y2="44" stroke={color} strokeWidth="3" strokeLinecap="round" />
          <circle cx="110" cy="120" r="7" fill={color} />
        </g>
        <text
          x="110"
          y="100"
          textAnchor="middle"
          fontSize="32"
          fontWeight="500"
          fill="var(--fg)"
          fontFamily="Inter, sans-serif"
          style={{ fontVariantNumeric: "tabular-nums" }}
        >
          {distance}
        </text>
        <text x="110" y="120" textAnchor="middle" fontSize="11" fill="var(--fg-faint)">
          cm
        </text>
      </svg>
    </div>
  );
}

function RiskBar({ distance, ratio }: { distance: number; ratio: number }) {
  const indicator = (1 - ratio) * 100;
  return (
    <div
      style={{
        position: "relative",
        height: 16,
        borderRadius: 999,
        background: "linear-gradient(90deg, var(--alert) 0%, var(--warn) 45%, var(--accent) 100%)",
        overflow: "visible",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: `${Math.max(0, Math.min(100, indicator))}%`,
          top: -4,
          transform: "translateX(-50%)",
          transition: "left 0.6s",
        }}
      >
        <div
          style={{
            width: 4,
            height: 24,
            background: "var(--fg)",
            borderRadius: 2,
            boxShadow: "0 0 0 2px var(--bg-elev)",
          }}
        />
        <div
          style={{
            position: "absolute",
            top: 28,
            left: "50%",
            transform: "translateX(-50%)",
            fontSize: 11,
            fontWeight: 600,
            color: "var(--fg)",
            whiteSpace: "nowrap",
          }}
        >
          {distance} cm
        </div>
      </div>
    </div>
  );
}

function ProximityVisual({ distance, risk }: { distance: number; risk: RiskLevel }) {
  const clamped = Math.max(5, Math.min(150, distance));
  const proximity = 1 - clamped / 150;
  const rings = 4;
  const color = riskColor(risk);

  return (
    <div
      style={{
        position: "relative",
        height: 180,
        borderRadius: 14,
        background: "var(--bg-sunk)",
        border: "1px solid var(--line-soft)",
        overflow: "hidden",
        display: "grid",
        placeItems: "center",
      }}
    >
      {Array.from({ length: rings }).map((_, i) => {
        const layer = i + 1;
        const scale = 0.4 + layer * 0.25;
        const opacity = 0.08 + proximity * 0.25;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              width: `${scale * 100}%`,
              aspectRatio: "1 / 1",
              borderRadius: "50%",
              border: `2px solid ${color}`,
              opacity,
              transition: "opacity 0.6s, transform 0.6s",
              transform: `scale(${1 + proximity * 0.15})`,
            }}
          />
        );
      })}
      <div
        style={{
          position: "relative",
          width: 64,
          height: 64,
          borderRadius: "50%",
          background: color,
          display: "grid",
          placeItems: "center",
          color: "white",
          fontWeight: 600,
          fontSize: 14,
          boxShadow: `0 0 0 6px color-mix(in srgb, ${color} 18%, transparent)`,
          transition: "background 0.4s, box-shadow 0.4s",
        }}
      >
        <CaneIcon size={32} />
      </div>
      <div
        style={{
          position: "absolute",
          left: 14,
          bottom: 12,
          fontSize: 12,
          color: "var(--fg-mute)",
        }}
      >
        Hindernis · {distance} cm
      </div>
      <div
        style={{
          position: "absolute",
          right: 14,
          bottom: 12,
          fontSize: 12,
          color: color,
          fontWeight: 600,
        }}
      >
        {risk}
      </div>
    </div>
  );
}

function MeasurementChart({ history, risk }: { history: number[]; risk: RiskLevel }) {
  const width = 720;
  const height = 200;
  const max = 180;
  const points = history.map((v, i) => {
    const x = (i / (history.length - 1)) * width;
    const y = height - (Math.min(v, max) / max) * (height - 24) - 12;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const linePath = `M ${points.join(" L ")}`;
  const areaPath = `${linePath} L ${width},${height} L 0,${height} Z`;
  const color = riskColor(risk);

  const latest = history[history.length - 1] ?? 0;
  const min = Math.min(...history);
  const maxVal = Math.max(...history);
  const avg = Math.round(history.reduce((a, b) => a + b, 0) / history.length);

  return (
    <Card>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 12,
        }}
      >
        <div className="sec-h" style={{ margin: 0 }}>
          Letztes Messdiagramm
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <MiniStat label="Aktuell" value={`${Math.round(latest)} cm`} />
          <MiniStat label="Mittel" value={`${avg} cm`} />
          <MiniStat label="Min" value={`${Math.round(min)} cm`} />
          <MiniStat label="Max" value={`${Math.round(maxVal)} cm`} />
        </div>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} width="100%" style={{ display: "block" }}>
        <defs>
          <linearGradient id="chartFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.32" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((t) => (
          <line
            key={t}
            x1="0"
            x2={width}
            y1={height * t}
            y2={height * t}
            stroke="var(--line-soft)"
            strokeDasharray="4 6"
          />
        ))}
        <path d={areaPath} fill="url(#chartFill)" />
        <path d={linePath} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" />
        {history.length > 0 && (
          <circle
            cx={(history.length - 1) / (history.length - 1) * width}
            cy={height - (Math.min(history[history.length - 1], max) / max) * (height - 24) - 12}
            r="5"
            fill={color}
            stroke="var(--bg-elev)"
            strokeWidth="2"
          />
        )}
      </svg>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          fontSize: 11,
          color: "var(--fg-faint)",
          marginTop: 6,
        }}
      >
        <span>Alt</span>
        <span>Zeit (1.5 s Intervall)</span>
        <span>Jetzt</span>
      </div>
    </Card>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div
      style={{
        padding: "6px 10px",
        borderRadius: 8,
        background: "var(--bg-sunk)",
        border: "1px solid var(--line-soft)",
        minWidth: 64,
      }}
    >
      <div style={{ fontSize: 10, color: "var(--fg-faint)", textTransform: "uppercase", letterSpacing: "0.06em" }}>
        {label}
      </div>
      <div className="stat-num" style={{ fontSize: 13, fontWeight: 600 }}>
        {value}
      </div>
    </div>
  );
}

function SystemEvents({ events }: { events: SystemEvent[] }) {
  return (
    <Card>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 12,
        }}
      >
        <div className="sec-h" style={{ margin: 0 }}>
          Systemereignisse
        </div>
        <div className="pill pill-info">
          <span className="live-dot" /> Live-Log
        </div>
      </div>
      <div style={{ display: "grid", gap: 8, maxHeight: 240, overflow: "auto", paddingRight: 4 }}>
        {events.map((event) => (
          <EventRow key={event.id} event={event} />
        ))}
      </div>
    </Card>
  );
}

function EventRow({ event }: { event: SystemEvent }) {
  const color =
    event.tone === "alert" ? "var(--alert)" : event.tone === "warn" ? "var(--warn)" : "var(--info)";
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "8px 60px 1fr",
        alignItems: "center",
        gap: 10,
        padding: "10px 12px",
        borderRadius: 10,
        background: "var(--bg-sunk)",
        border: "1px solid var(--line-soft)",
      }}
    >
      <div style={{ width: 8, height: 8, borderRadius: "50%", background: color }} />
      <div className="mono" style={{ fontSize: 11, color: "var(--fg-faint)" }}>
        {event.time}
      </div>
      <div style={{ fontSize: 13, color: "var(--fg)" }}>{event.message}</div>
    </div>
  );
}

function StatusBlock({
  label,
  value,
  tone,
  description,
}: {
  label: string;
  value: string;
  tone: "info" | "warn" | "alert";
  description: string;
}) {
  return (
    <Card>
      <div className="sec-h">{label}</div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <div style={{ fontWeight: 600, fontSize: 18 }}>{value}</div>
        <Chip tone={tone} label={value} small />
      </div>
      <div style={{ marginTop: 8, fontSize: 12, color: "var(--fg-mute)", lineHeight: 1.5 }}>
        {description}
      </div>
    </Card>
  );
}

function Card({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: React.CSSProperties;
}) {
  return (
    <div className="card" style={{ padding: 18, ...style }}>
      {children}
    </div>
  );
}

function Chip({
  label,
  tone,
  small = false,
}: {
  label: string;
  tone: "info" | "warn" | "alert";
  small?: boolean;
}) {
  const cls = `pill pill-${tone === "alert" ? "alert" : tone === "warn" ? "warn" : "info"}`;
  return (
    <span
      className={cls}
      style={small ? { height: 20, fontSize: 10 } : undefined}
    >
      <span className="pill-dot" />
      {label}
    </span>
  );
}

function CaneIcon({ size = 20 }: { size: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M9 3h4a3 3 0 0 1 3 3v0a3 3 0 0 1-3 3h-1" />
      <path d="M12 9v12" />
      <path d="M9 21h6" />
    </svg>
  );
}

function SonarIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 12a9 9 0 0 1 18 0" />
      <path d="M6 12a6 6 0 0 1 12 0" />
      <path d="M9 12a3 3 0 0 1 6 0" />
      <circle cx="12" cy="12" r="1" />
    </svg>
  );
}

function ChipIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="6" y="6" width="12" height="12" rx="2" />
      <path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4" />
    </svg>
  );
}

function BellIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10 21a2 2 0 0 0 4 0" />
    </svg>
  );
}

function GearIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3" />
      <path d="M19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3 1a7 7 0 0 0-2-1.2L14 3h-4l-.6 2.7a7 7 0 0 0-2 1.2l-2.3-1-2 3.4 2 1.5A7 7 0 0 0 5 12c0 .4 0 .8.1 1.2l-2 1.5 2 3.4 2.3-1c.6.5 1.3.9 2 1.2L10 21h4l.6-2.7c.7-.3 1.4-.7 2-1.2l2.3 1 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z" />
    </svg>
  );
}

function MicIcon({ size = 18 }: { size: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="9" y="3" width="6" height="12" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8" />
    </svg>
  );
}

function StopIcon({ size = 18 }: { size: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor">
      <rect x="6" y="6" width="12" height="12" rx="2" />
    </svg>
  );
}

function SparklesIcon({ size = 18 }: { size: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3l1.8 4.5L18 9l-4.2 1.5L12 15l-1.8-4.5L6 9l4.2-1.5z" />
      <path d="M19 14l.9 2.1L22 17l-2.1.9L19 20l-.9-2.1L16 17l2.1-.9z" />
    </svg>
  );
}

type AiConnectionState = "idle" | "connecting" | "listening" | "speaking" | "error";

type TranscriptLine = {
  id: number;
  role: "user" | "model" | "system";
  text: string;
  time: string;
};

type GeminiLiveResponse = {
  error: {
    message: string;
    [key: string]: unknown;
  };
  setupComplete: Record<string, never>;
  serverContent: {
    modelTurn: {
      parts: Array<{
        inlineData: { data: string };
        text: string;
      }>;
    };
    inputTranscription: { text: string };
    outputTranscription: { text: string };
  };
};

function buildTelemetrySnapshot(t: Telemetry): string {
  return `[STATUS] abstand=${t.distance}cm | risiko=${t.risk} | buzzer=${t.buzzer} | stock=${t.cane}`;
}

function AiAssistantPanel({
  telemetryRef,
  pushEvent,
}: {
  telemetryRef: React.MutableRefObject<Telemetry>;
  pushEvent: (message: string, tone: "info" | "warn" | "alert") => void;
}) {
  const [state, setState] = React.useState<AiConnectionState>("idle");
  const [error, setError] = React.useState<string | null>(null);
  const [transcript, setTranscript] = React.useState<TranscriptLine[]>([]);
  const [audioLevel, setAudioLevel] = React.useState(0);

  const wsRef = React.useRef<WebSocket | null>(null);
  const audioContextRef = React.useRef<AudioContext | null>(null);
  const playbackContextRef = React.useRef<AudioContext | null>(null);
  const mediaStreamRef = React.useRef<MediaStream | null>(null);
  const processorRef = React.useRef<ScriptProcessorNode | null>(null);
  const analyserRef = React.useRef<AnalyserNode | null>(null);
  const setupCompleteRef = React.useRef(false);
  const lineIdRef = React.useRef(1);
  const telemetryIntervalRef = React.useRef<number | null>(null);
  const audioQueueRef = React.useRef<Int16Array[]>([]);
  const isPlayingRef = React.useRef(false);
  const lastSnapshotRef = React.useRef<string>("");
  const animationRef = React.useRef<number | null>(null);
  const manualClosingRef = React.useRef(false);

  const addLine = React.useCallback((role: TranscriptLine["role"], text: string) => {
    setTranscript((current) => {
      const next: TranscriptLine = {
        id: lineIdRef.current++,
        role,
        text,
        time: nowLabel(),
      };
      return [...current, next].slice(-20);
    });
  }, []);

  const stopSession = React.useCallback(
    (notify = true) => {
      if (telemetryIntervalRef.current !== null) {
        window.clearInterval(telemetryIntervalRef.current);
        telemetryIntervalRef.current = null;
      }
      if (animationRef.current !== null) {
        cancelAnimationFrame(animationRef.current);
        animationRef.current = null;
      }
      if (processorRef.current) {
        try {
          processorRef.current.disconnect();
        } catch {}
        processorRef.current = null;
      }
      if (analyserRef.current) {
        try {
          analyserRef.current.disconnect();
        } catch {}
        analyserRef.current = null;
      }
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
      }
      if (audioContextRef.current && audioContextRef.current.state !== "closed") {
        audioContextRef.current.close().catch(() => {});
        audioContextRef.current = null;
      }
      if (playbackContextRef.current && playbackContextRef.current.state !== "closed") {
        playbackContextRef.current.close().catch(() => {});
        playbackContextRef.current = null;
      }
      if (wsRef.current) {
        manualClosingRef.current = true;
        try {
          wsRef.current.close();
        } catch {}
        wsRef.current = null;
      }
      setupCompleteRef.current = false;
      audioQueueRef.current = [];
      isPlayingRef.current = false;
      setAudioLevel(0);
      setState("idle");
      if (notify) {
        pushEvent("AI-Assistent-Sitzung beendet", "info");
      }
    },
    [pushEvent],
  );

  const playAudioChunk = React.useCallback((audioData: Int16Array) => {
    audioQueueRef.current.push(audioData);
    if (isPlayingRef.current) return;

    const playNext = () => {
      if (audioQueueRef.current.length === 0) {
        isPlayingRef.current = false;
        setState((current) => (current === "speaking" ? "listening" : current));
        return;
      }
      isPlayingRef.current = true;
      setState((current) => (current === "listening" ? "speaking" : current));
      const chunk = audioQueueRef.current.shift()!;

      if (!playbackContextRef.current || playbackContextRef.current.state === "closed") {
        playbackContextRef.current = new AudioContext({ sampleRate: 24000 });
      }
      const ctx = playbackContextRef.current;
      const floatData = new Float32Array(chunk.length);
      for (let i = 0; i < chunk.length; i++) {
        floatData[i] = chunk[i] / 32768.0;
      }
      const buffer = ctx.createBuffer(1, floatData.length, 24000);
      buffer.getChannelData(0).set(floatData);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.onended = playNext;
      source.start();
    };
    playNext();
  }, []);

  const startSession = React.useCallback(async () => {
    setError(null);
    setTranscript([]);
    setState("connecting");
    manualClosingRef.current = false;

    try {
      const sessionRes = await fetch("/api/gemini-live", { method: "POST" });
      if (!sessionRes.ok) {
        const data = await sessionRes.json().catch(() => ({}));
        throw new Error(data.error ?? "API-Konfiguration konnte nicht gelesen werden");
      }
      const { apiKey, systemPrompt, model } = (await sessionRes.json()) as {
        apiKey: string;
        systemPrompt: string;
        model: string;
      };
      console.log("[Gemini Live] Model:", model);

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          sampleRate: 16000,
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });
      mediaStreamRef.current = stream;

      const recCtx = new AudioContext({ sampleRate: 16000 });
      audioContextRef.current = recCtx;
      const source = recCtx.createMediaStreamSource(stream);

      const analyser = recCtx.createAnalyser();
      analyser.fftSize = 256;
      analyserRef.current = analyser;
      source.connect(analyser);

      const meterData = new Uint8Array(analyser.frequencyBinCount);
      const updateMeter = () => {
        if (!analyserRef.current) return;
        analyserRef.current.getByteFrequencyData(meterData);
        let sum = 0;
        for (let i = 0; i < meterData.length; i++) sum += meterData[i];
        setAudioLevel(Math.min(1, sum / meterData.length / 128));
        animationRef.current = requestAnimationFrame(updateMeter);
      };
      animationRef.current = requestAnimationFrame(updateMeter);

      const wsUrl = `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentkey=${apiKey}`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      const setupTimeoutRef = { current: null as number | null };

      ws.onopen = () => {
        console.log("[Gemini Live] WebSocket geoeffnet, Setup wird gesendet:", model);
        const snapshot = buildTelemetrySnapshot(telemetryRef.current);
        lastSnapshotRef.current = snapshot;
        const setup = {
          setup: {
            model,
            generationConfig: {
              responseModalities: ["AUDIO"],
              speechConfig: {
                voiceConfig: { prebuiltVoiceConfig: { voiceName: "Aoede" } },
              },
            },
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            systemInstruction: {
              parts: [{ text: `${systemPrompt}\n\nStartstatus: ${snapshot}` }],
            },
          },
        };
        ws.send(JSON.stringify(setup));

        setupTimeoutRef.current = window.setTimeout(() => {
          if (setupCompleteRef.current) return;
          console.warn(`[Gemini Live] Setup timeout - "${model}" hat nicht geantwortet`);
          setError(`Modell "${model}" hat innerhalb von 10 Sekunden nicht geantwortet. Konsole pruefen.`);
          setState("error");
          try { ws.close(); } catch {}
        }, 10000);
      };

      ws.onmessage = async (event) => {
        try {
          let response: GeminiLiveResponse;
          if (event.data instanceof Blob) {
            const text = await event.data.text();
            try {
              response = JSON.parse(text) as GeminiLiveResponse;
            } catch {
              if (event.data.size > 100) {
                const buf = await event.data.arrayBuffer();
                playAudioChunk(new Int16Array(buf));
              }
              return;
            }
          } else {
            response = JSON.parse(event.data) as GeminiLiveResponse;
          }
          console.log("[Gemini Live] ←", response);

          if (response.error) {
            console.error("[Gemini Live] Serverfehler:", response.error);
            const msg = response.error.message ?? JSON.stringify(response.error);
            setError(msg);
            setState("error");
            return;
          }

          if (response.setupComplete !== undefined) {
            if (setupTimeoutRef.current !== null) {
              window.clearTimeout(setupTimeoutRef.current);
              setupTimeoutRef.current = null;
            }
            console.log("[Gemini Live] Setup abgeschlossen, Modell:", model);
            setupCompleteRef.current = true;
            setState("listening");
            pushEvent("AI-Assistent verbunden, hoert zu", "info");
            addLine("system", "Verbunden. Sie koennen ins Mikrofon sprechen.");
            const greet = {
              clientContent: {
                turns: [
                  {
                    role: "user",
                    parts: [
                      {
                        text: "Hallo, die Sitzung hat begonnen. Begruesse mich kurz und sage, dass du bereit bist.",
                      },
                    ],
                  },
                ],
                turnComplete: true,
              },
            };
            console.log("[Gemini Live] → greet (turnComplete:true)");
            ws.send(JSON.stringify(greet));
            return;
          }

          if (response.serverContent.modelTurn.parts) {
            for (const part of response.serverContent.modelTurn.parts) {
              if (part.inlineData.data) {
                const bin = atob(part.inlineData.data);
                const bytes = new Uint8Array(bin.length);
                for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
                playAudioChunk(new Int16Array(bytes.buffer));
              }
              if (part.text) {
                addLine("model", part.text);
              }
            }
          }

          if (response.serverContent.inputTranscription.text) {
            addLine("user", response.serverContent.inputTranscription.text);
          }
          if (response.serverContent.outputTranscription.text) {
            addLine("model", response.serverContent.outputTranscription.text);
          }
        } catch (e) {
          console.error("WS parse error", e);
        }
      };

      ws.onerror = (ev) => {
        console.error("[Gemini Live] WS onerror:", ev);
        setError("WebSocket-Verbindungsfehler (Konsole pruefen)");
        setState("error");
      };

      ws.onclose = (ev) => {
        console.log(`[Gemini Live] WS geschlossen code=${ev.code} reason="${ev.reason}"`);
        if (setupTimeoutRef.current !== null) {
          window.clearTimeout(setupTimeoutRef.current);
          setupTimeoutRef.current = null;
        }
        if (manualClosingRef.current) {
          manualClosingRef.current = false;
          return;
        }
        if (wsRef.current === ws) {
          wsRef.current = null;
        }
        if (!setupCompleteRef.current) {
          const closeMessage = `Verbindung wurde vor Abschluss des Setups geschlossen (code=${ev.code}, reason="${ev.reason || "leer"}"). Modellname oder API-Schluessel koennte ungueltig sein.`;
          stopSession(false);
          setError(
            closeMessage,
          );
          setState("error");
        } else {
          setupCompleteRef.current = false;
          if (telemetryIntervalRef.current !== null) {
            window.clearInterval(telemetryIntervalRef.current);
            telemetryIntervalRef.current = null;
          }
          if (animationRef.current !== null) {
            cancelAnimationFrame(animationRef.current);
            animationRef.current = null;
          }
          if (processorRef.current) {
            try {
              processorRef.current.disconnect();
            } catch {}
            processorRef.current = null;
          }
          if (analyserRef.current) {
            try {
              analyserRef.current.disconnect();
            } catch {}
            analyserRef.current = null;
          }
          if (mediaStreamRef.current) {
            mediaStreamRef.current.getTracks().forEach((t) => t.stop());
            mediaStreamRef.current = null;
          }
          if (audioContextRef.current && audioContextRef.current.state !== "closed") {
            audioContextRef.current.close().catch(() => {});
            audioContextRef.current = null;
          }
          if (playbackContextRef.current && playbackContextRef.current.state !== "closed") {
            playbackContextRef.current.close().catch(() => {});
            playbackContextRef.current = null;
          }
          audioQueueRef.current = [];
          isPlayingRef.current = false;
          setAudioLevel(0);
          setError(`AI-Assistent-Verbindung wurde unerwartet geschlossen (code=${ev.code}, reason="${ev.reason || "leer"}").`);
          setState("error");
          pushEvent("AI-Assistent-Verbindung beendet", "info");
        }
      };

      processorRef.current = recCtx.createScriptProcessor(4096, 1, 1);
      processorRef.current.onaudioprocess = (e) => {
        if (ws.readyState !== WebSocket.OPEN || !setupCompleteRef.current) return;
        const input = e.inputBuffer.getChannelData(0);
        const pcm = new Int16Array(input.length);
        for (let i = 0; i < input.length; i++) {
          pcm[i] = Math.max(-32768, Math.min(32767, input[i] * 32768));
        }
        const bytes = new Uint8Array(pcm.buffer);
        let binary = "";
        for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
        const b64 = btoa(binary);
        ws.send(
          JSON.stringify({
            realtimeInput: {
              audio: { mimeType: "audio/pcm;rate=16000", data: b64 },
            },
          }),
        );
      };
      source.connect(processorRef.current);
      processorRef.current.connect(recCtx.destination);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unbekannter Fehler";
      setError(message);
      setState("error");
      stopSession(false);
    }
  }, [addLine, playAudioChunk, pushEvent, stopSession, telemetryRef]);

  const sendQuickPrompt = React.useCallback(
    (text: string) => {
      const ws = wsRef.current;
      if (!ws || ws.readyState !== WebSocket.OPEN || !setupCompleteRef.current) return;
      const snap = buildTelemetrySnapshot(telemetryRef.current);
      ws.send(
        JSON.stringify({
          clientContent: {
            turns: [
              {
                role: "user",
                parts: [{ text: `Aktueller Zustand: ${snap}\nFrage: ${text}` }],
              },
            ],
            turnComplete: true,
          },
        }),
      );
      addLine("user", text);
    },
    [addLine, telemetryRef],
  );

  React.useEffect(() => {
    return () => {
      stopSession(false);
    };
  }, [stopSession]);

  const stateLabel: Record<AiConnectionState, { label: string; tone: "info" | "warn" | "alert" }> = {
    idle: { label: "Passiv", tone: "info" },
    connecting: { label: "Verbindet...", tone: "warn" },
    listening: { label: "Hoert zu", tone: "info" },
    speaking: { label: "Spricht", tone: "info" },
    error: { label: "Fehler", tone: "alert" },
  };

  const active = state === "listening" || state === "speaking";
  const connecting = state === "connecting";

  return (
    <div className="card" style={{ padding: 20 }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 16,
          marginBottom: 14,
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: 12,
              background: "var(--accent-soft)",
              color: "var(--accent-fg)",
              display: "grid",
              placeItems: "center",
            }}
          >
            <SparklesIcon size={20} />
          </div>
          <div>
            <div className="serif" style={{ fontSize: 22, lineHeight: 1 }}>
              AI-Assistent · Gemini Live
            </div>
            <div style={{ fontSize: 12, color: "var(--fg-mute)", marginTop: 4 }}>
              Stockstatus per Sprachchat abfragen und Bericht erhalten.
            </div>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <Chip tone={stateLabel[state].tone} label={`Status · ${stateLabel[state].label}`} />
          {active ? (
            <button
              type="button"
              className="btn"
              style={{ background: "var(--alert)", color: "white", borderColor: "var(--alert)" }}
              onClick={() => stopSession()}
            >
              <StopIcon size={14} /> Sitzung beenden
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void startSession()}
              disabled={connecting}
            >
              <MicIcon size={14} />
              {connecting ? "Verbindet..." : "Gespraech starten"}
            </button>
          )}
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1fr) minmax(280px, 0.7fr)",
          gap: 14,
        }}
      >
        <div
          style={{
            border: "1px solid var(--line-soft)",
            borderRadius: 12,
            padding: 14,
            background: "var(--bg-sunk)",
            minHeight: 200,
            maxHeight: 280,
            overflowY: "auto",
            display: "flex",
            flexDirection: "column",
            gap: 10,
          }}
        >
          {transcript.length === 0 ? (
            <div style={{ color: "var(--fg-faint)", fontSize: 13, margin: "auto", textAlign: "center" }}>
              Noch keine Nachricht. Starten Sie das Gespraech und fragen Sie &quot;Wie ist mein aktueller Zustand?&quot;.
            </div>
          ) : (
            transcript.map((line) => <TranscriptRow key={line.id} line={line} />)
          )}
        </div>

        <div style={{ display: "grid", gap: 12 }}>
          <div
            style={{
              border: "1px solid var(--line-soft)",
              borderRadius: 12,
              padding: 14,
              background: "var(--bg-sunk)",
            }}
          >
            <div className="sec-h">Mikrofonpegel</div>
            <AudioMeter level={audioLevel} active={state === "listening" || state === "speaking"} />
            <div style={{ fontSize: 11, color: "var(--fg-faint)", marginTop: 8 }}>
              {state === "speaking" ? "AI antwortet..." : state === "listening" ? "Hoert zu" : "Wartet"}
            </div>
          </div>

          <div
            style={{
              border: "1px solid var(--line-soft)",
              borderRadius: 12,
              padding: 14,
              background: "var(--bg-sunk)",
            }}
          >
            <div className="sec-h">Schnellbefehle</div>
            <div style={{ display: "grid", gap: 6 }}>
              <QuickAction
                label="Aktuellen Bericht geben"
                onClick={() => sendQuickPrompt("Fasse meinen aktuellen Zustand kurz zusammen.")}
                disabled={!active}
              />
              <QuickAction
                label="Gibt es ein Hindernis?"
                onClick={() => sendQuickPrompt("Gibt es vor mir ein Hindernis und wie nah ist es?")}
                disabled={!active}
              />
              <QuickAction
                label="Wie sind die Sensoren?"
                onClick={() => sendQuickPrompt("Sage mir den Zustand der Sensoren.")}
                disabled={!active}
              />
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div
          style={{
            marginTop: 12,
            padding: 12,
            borderRadius: 10,
            background: "var(--alert-soft)",
            color: "var(--alert)",
            fontSize: 13,
          }}
        >
          Fehler: {error}
        </div>
      )}
    </div>
  );
}

function TranscriptRow({ line }: { line: TranscriptLine }) {
  const isUser = line.role === "user";
  const isSystem = line.role === "system";
  const align = isUser ? "flex-end" : "flex-start";
  const bg = isSystem ? "transparent" : isUser ? "var(--info-soft)" : "var(--accent-soft)";
  const color = isSystem ? "var(--fg-faint)" : isUser ? "var(--info)" : "var(--accent-fg)";
  const label = isUser ? "Sie" : isSystem ? "System" : "Assistent";

  return (
    <div style={{ display: "flex", justifyContent: align }}>
      <div style={{ maxWidth: "85%" }}>
        <div
          style={{
            fontSize: 10,
            color: "var(--fg-faint)",
            marginBottom: 4,
            textAlign: isUser ? "right" : "left",
          }}
        >
          {label} · {line.time}
        </div>
        <div
          style={{
            padding: "8px 12px",
            borderRadius: 10,
            background: bg,
            color,
            fontSize: 13,
            lineHeight: 1.5,
            fontStyle: isSystem ? "italic" : "normal",
          }}
        >
          {line.text}
        </div>
      </div>
    </div>
  );
}

function AudioMeter({ level, active }: { level: number; active: boolean }) {
  const bars = 16;
  return (
    <div style={{ display: "flex", alignItems: "flex-end", gap: 3, height: 32, marginTop: 6 }}>
      {Array.from({ length: bars }).map((_, i) => {
        const threshold = (i + 1) / bars;
        const isOn = active && level >= threshold * 0.4;
        const baseHeight = 6 + (i % 3) * 4;
        const height = isOn ? 8 + level * 28 : baseHeight;
        return (
          <div
            key={i}
            style={{
              flex: 1,
              height,
              borderRadius: 2,
              background: isOn ? "var(--accent)" : "var(--line)",
              transition: "height 0.08s, background 0.15s",
            }}
          />
        );
      })}
    </div>
  );
}

function QuickAction({
  label,
  onClick,
  disabled,
}: {
  label: string;
  onClick: () => void;
  disabled: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      style={{
        width: "100%",
        textAlign: "left",
        padding: "8px 12px",
        borderRadius: 8,
        border: "1px solid var(--line-soft)",
        background: disabled ? "transparent" : "var(--bg-elev)",
        color: disabled ? "var(--fg-faint)" : "var(--fg)",
        cursor: disabled ? "not-allowed" : "pointer",
        fontSize: 12,
        fontWeight: 500,
        opacity: disabled ? 0.6 : 1,
        transition: "background 0.12s",
      }}
    >
      {label}
    </button>
  );
}
