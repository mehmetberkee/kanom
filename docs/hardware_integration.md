# Hardware-Integration

Dieses Dokument beschreibt die Verdrahtung des Smart-Cane-Projekts mit Raspberry Pi, HC-SR04, MPU6050 und Buzzer. Die Pin-Nummern entsprechen den BCM-GPIO-Nummern im Code.

## Pin-Tabelle

| Modul | Signal | Raspberry-Pi-Pin | BCM GPIO | Protokoll / Typ | Hinweis |
|---|---:|---:|---:|---|---|
| HC-SR04 | VCC | 5V | - | Versorgung | Der Sensor wird mit 5V versorgt. |
| HC-SR04 | GND | GND | - | Masse | Gemeinsame Masse mit dem Raspberry Pi ist erforderlich. |
| HC-SR04 | TRIG | Pin 16 | GPIO23 | Digitaler Ausgang | Der Raspberry Pi sendet einen Triggerimpuls von ca. 10 us. |
| HC-SR04 | ECHO | Pin 18 | GPIO24 | Digitaler Eingang | Das 5V-ECHO-Signal muss per Spannungsteiler oder Level-Shifter auf 3,3V reduziert werden. |
| MPU6050 | VCC | 3.3V oder, falls vom Modul unterstuetzt, 5V | - | Versorgung | Viele GY-521-Module unterstuetzen 3.3V/5V; das Modul-Label pruefen. |
| MPU6050 | GND | GND | - | Masse | Gemeinsame Masse ist erforderlich. |
| MPU6050 | SDA | Pin 3 | GPIO2 / SDA1 | I2C | Standard-Datenleitung I2C-1. |
| MPU6050 | SCL | Pin 5 | GPIO3 / SCL1 | I2C | Standard-Taktleitung I2C-1. |
| Buzzer | + | Pin 7 | GPIO4 | Digitaler Ausgang / PWM-aehnlich | Der Code erzeugt Frequenz und Beep-Rhythmus. |
| Buzzer | - | GND | - | Masse | Aktiver Buzzer direkt moeglich; bei passivem Buzzer ist eine geeignete Treiberstufe empfohlen. |

## Verwendete Protokolle

### HC-SR04: GPIO-Zeitmessung

Der HC-SR04 verwendet kein klassisches serielles, I2C- oder SPI-Protokoll. Der Raspberry Pi sendet einen HIGH-Impuls von ca. 10 Mikrosekunden an `TRIG`. Der Sensor haelt `ECHO` fuer die Laufzeit des Schallsignals HIGH. Der Code misst diese Zeit und rechnet sie in Zentimeter um:

```text
distance_cm = pulse_duration * 17150
```

`17150` ist der auf Hin- und Rueckweg bezogene halbe Schallgeschwindigkeitsfaktor in Zentimeter pro Sekunde.

### MPU6050: I2C

Der MPU6050 wird ueber I2C gelesen. Die Standardadresse ist `0x68`. Auf dem Raspberry Pi wird I2C-1 verwendet:

- SDA: GPIO2
- SCL: GPIO3
- Adresse: `0x68`
- Startregister: `POWER_MGMT_1` / `0x6B`
- Beschleunigungsregister: `0x3B`, `0x3D`, `0x3F`
- Gyroskopregister: `0x43`, `0x45`, `0x47`

### Buzzer: Digitaler Ausgang

Der Buzzer wird ueber GPIO4 gesteuert. Der Code schaltet den Pin schnell HIGH/LOW und erzeugt dadurch eine Frequenz. Die Warnstufe haengt von Abstand und Stockstatus ab:

| Zustand | Buzzer-Modus | Bedeutung |
|---|---|---|
| Abstand > 80 cm | Off | Sicher oder kein Hindernis |
| 40-80 cm | Slow | Entferntes Hindernis |
| 20-40 cm | Fast | Nahes Hindernis |
| 10-20 cm | Fast / Critical | Kritische Naehe |
| <= 10 cm oder Sturz | Continuous | Kritischer Alarm |

## Erklaerung: Kein ADC erforderlich

In diesem Projekt wird kein ADC verwendet. Gruende:

- Der HC-SR04 erzeugt keine analoge Spannung; er arbeitet mit digitalen TRIG/ECHO-Zeitmesssignalen.
- Der MPU6050 gibt keine analogen Signale aus; Beschleunigungs- und Gyroskopdaten werden digital aus I2C-Registern gelesen.
- Der Buzzer ist kein Sensor, sondern ein digital angesteuerter Ausgang.
- Der Raspberry Pi besitzt keinen internen ADC, aber da kein analoger Sensor verwendet wird, ist kein externer ADC wie MCP3008 erforderlich.

## Schaltbild

```mermaid
flowchart LR
    Pi["Raspberry Pi"]
    Power5["5V"]
    Power33["3.3V"]
    GND["Gemeinsame Masse"]
    HCSR["HC-SR04 Ultraschallsensor"]
    Divider["Spannungsteiler / Level-Shifter\n5V ECHO -> 3.3V"]
    MPU["MPU6050 IMU\nI2C-Adresse 0x68"]
    Buzzer["Buzzer"]

    Power5 -->|"VCC"| HCSR
    GND -->|"GND"| HCSR
    Pi -->|"GPIO23 TRIG"| HCSR
    HCSR -->|"ECHO 5V"| Divider
    Divider -->|"GPIO24 ECHO 3.3V"| Pi

    Power33 -->|"VCC"| MPU
    GND -->|"GND"| MPU
    Pi <-->|"GPIO2 SDA"| MPU
    Pi -->|"GPIO3 SCL"| MPU

    Pi -->|"GPIO4 +"| Buzzer
    Buzzer -->|"GND"| GND
```

## Integrationskontrollen

- Die I2C-Schnittstelle muss auf dem Raspberry Pi aktiviert sein.
- `i2cdetect -y 1` muss fuer den MPU6050 die Adresse `0x68` anzeigen.
- Die HC-SR04-ECHO-Leitung darf den Raspberry-Pi-Eingang nicht direkt mit 5V belasten.
- Alle Module muessen dieselbe Masseleitung teilen.
- Wenn der Buzzer zu viel Strom zieht, sollte eine Transistor-Treiberstufe mit Schutzbeschaltung verwendet werden.
- Lockere Sensorkabel koennen zu `None`, `Unknown` oder sprunghaften Messwerten fuehren.
