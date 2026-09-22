# Guest Server Robot - Desktop Control Platform

A production-grade desktop control application for an autonomous indoor service robot, featuring voice-command interaction, touchscreen interface, AI cognitive planning, and ROS 2 Nav2 autonomous navigation.

---

## 📋 Table of Contents
- [Overview](#-overview)
- [Key Features](#-key-features)
- [System Architecture](#-system-architecture)
- [Project Structure](#-project-structure)
- [Prerequisites](#-prerequisites)
- [Quick Start](#-quick-start)
- [Production Deployment](#-production-deployment)
- [Configuration](#-configuration)
- [Documentation Index](#-documentation-index)
- [Troubleshooting](#-troubleshooting)
- [License](#-license)

---

## 🤖 Overview

**`guestServerRobot`** runs on the robot's main onboard computer (Ubuntu 22.04 LTS). It acts as the central intelligence and user interaction hub, integrating:
- **Touchscreen Interface:** Modern, responsive Electron kiosk application styled with Tailwind CSS.
- **Voice & Speech Engine:** Dual wake-word trigger (on-device Picovoice Porcupine + external TCP socket listener), OpenAI Whisper STT, and OpenAI/espeak TTS.
- **Cognitive Agent & Navigation Planner:** OpenAI GPT-4 & Assistants API for natural language command parsing, reasoning, and multi-step plan execution.
- **ROS 2 Navigation Stack:** Direct integration with ROS 2 Humble Nav2 action servers, AMCL localization, velocity publishers, and vision parameter control.

---

## ✨ Key Features

- **Autonomous Navigation:** Real-time goal dispatching to Nav2 (`/navigate_to_pose`) with distance monitoring and completion feedback.
- **Intelligent Voice Assistant:** Wake-word triggered speech recording, Whisper transcription, and spoken audio responses (`speech.mp3`).
- **Autonomous Patrol Routine:** Configurable idle state monitor that initiates patrol tours across waypoints defined in `config/coordinat2.yaml`.
- **Kiosk Mode Display:** Borderless, fullscreen touchscreen UI with automatic idle screensaver (`idle.gif`) and touch-reactivation.
- **Hardware Integration:** On-screen controls for system volume (`pactl`) and backlight brightness (`brightnessctl`).
- **Remote Wake-Word Socket:** Built-in TCP socket server on port `5005` accepting wake-word pulses from peripheral hardware (e.g., Raspberry Pi).

---

## 🏗️ System Architecture

```
+-----------------------------------------------------------------------------------+
|                            GUEST SERVER ROBOT PLATFORM                            |
+-----------------------------------------------------------------------------------+
|                                                                                   |
|  +--------------------+        +---------------------+      +------------------+  |
|  |   Touchscreen UI   |<------>| Electron Preload    |<---->|  Electron Main   |  |
|  | (Renderer Process) |  IPC   | (Context Isolation) |  IPC |     Process      |  |
|  +--------------------+        +---------------------+      +--------+---------+  |
|                                                                      |            |
|               +-----------------------+------------------------------+            |
|               |                       |                              |            |
|               v                       v                              v            |
|     +-------------------+    +--------------------+       +--------------------+  |
|     |  Python AI Engine |    | ROS 2 Humble Stack |       |  Hardware Controls |  |
|     |  - record_audio   |    | - Nav2 Action      |       |  - pactl (Volume)  |  |
|     |  - Whisper STT    |    | - /amcl_pose       |       |  - brightnessctl   |  |
|     |  - GPT-4 / Assist |    | - /cmd_vel         |       |  - TCP Port 5005   |  |
|     |  - OpenAI TTS     |    | - /camera_param    |       |    (Pi Wakeword)   |  |
|     +-------------------+    +--------------------+       +--------------------+  |
|                                                                                   |
+-----------------------------------------------------------------------------------+
```

For the comprehensive technical specification, see the [Architecture Documentation](docs/ARCHITECTURE.md).

---

## 📁 Project Structure

```
guestServerRobot/
├── back-end/                    # Electron main process & system integration
│   ├── main.js                  # App lifecycle, IPC handlers, ROS2, socket server
│   └── preload.js               # Secure IPC context bridge
│
├── front-end/                   # User interface (Renderer process)
│   ├── index.html               # Main menu (5 responsive action buttons)
│   ├── idle.html                # Idle screensaver screen
│   ├── number1.html             # Volume & brightness hardware controls
│   ├── number2.html             # Text query input interface
│   ├── number3.html             # Voice recording & assistant interface
│   ├── number4.html             # Room directory & item listing
│   ├── number5.html             # Acknowledgment & thank-you screen
│   └── renderer.js              # Idle timer & client event handling
│
├── config/                      # Configurations & environment templates
│   ├── coordinat.yaml           # Primary room navigation coordinates
│   ├── coordinat2.yaml          # Patrol waypoints
│   ├── rooms.yaml               # Room metadata directory
│   └── env.production.example   # Production environment template
│
├── scripts/                     # Python subsystem utilities
│   ├── record_audio.py          # 16-bit 44.1kHz microphone recording
│   ├── process_audio.py         # Whisper transcription & TTS speech pipeline
│   ├── process_text.py          # Text-based GPT interface
│   ├── wakeword_listener.py     # Picovoice Porcupine wake-word listener
│   ├── wakeword.py              # Alternative wake-word handler
│   ├── assistant_respond.py     # OpenAI Assistants integration
│   ├── nav_gpt.py               # ROS 2 service action client
│   ├── gptdemo.py               # ROS 2 goal publisher utilities
│   ├── testtts.py               # Local TTS diagnostic script
│   ├── button1.py - button5.py  # Button action handlers
│   └── ruangan1.py - ruangan3.py# Room notification scripts
│
├── media/                       # Application media assets
│   ├── pictures/                # Picture assets (idle.gif for idle screen)
│   ├── sounds/                  # Audio files (speech.mp3, recorded.wav)
│   └── videos/                  # Animation files (idle.gif)
│
├── assets/                      # Static UI vector assets
│   ├── icons/                   # SVG icons (icon1-5.svg, menu.svg)
│   └── README.md                # Asset directory documentation
│
├── docs/                        # Complete project documentation
│   ├── ARCHITECTURE.md          # Technical architecture & IPC reference
│   └── PRODUCTION.md            # Production deployment & operations guide
│
├── systemd/                     # Linux systemd production service files
│   ├── guestserverrobot.service # Kiosk application autostart unit
│   └── guestserverrobot-pi-listener.service # External wake-word daemon
│
├── src/                         # Tailwind CSS source files
│   └── input.css                # Tailwind directives
│
├── .env.example                 # Sample environment variables
├── .gitignore                   # Git exclusion rules
├── package.json                 # Node.js dependencies & scripts
├── requirements.txt             # Python dependencies
├── tailwind.config.js           # Tailwind CSS configuration
└── README.md                    # Primary project documentation
```

---

## 🔧 Prerequisites

### System Requirements
- **OS:** Ubuntu 22.04 LTS (Jammy Jellyfish)
- **Node.js:** v18.x or v20.x (LTS) & npm
- **Python:** 3.10+
- **ROS 2:** Humble Hawksbill with Navigation2 (`nav2_msgs`)
- **Audio Stack:** PulseAudio / PipeWire (`pactl`), ALSA, `espeak`
- **Display Control:** `brightnessctl`

---

## 🚀 Quick Start

### 1. Installation
```bash
# Clone the repository
git clone git@github.com:Burhanudin02/guestServerRobot.git
cd guestServerRobot
git checkout re-arranged

# Install Node.js dependencies
npm install

# Install Python dependencies
pip install -r requirements.txt
```

### 2. Configure Environment
```bash
cp config/env.production.example .env
# Edit .env and supply your API keys
nano .env
```
Ensure `OPENAI_API_KEY` and `PICOVOICE_ACCESS_KEY` are populated.

### 3. Build Front-End CSS
```bash
npm run build
```

### 4. Run Development Mode
```bash
npm start
```

---

## 🏭 Production Deployment

For continuous 24/7 autonomous kiosk operation, deploy via the included systemd service:

```bash
# 1. Install systemd service
sudo cp systemd/guestserverrobot.service /etc/systemd/system/

# 2. Reload and enable service
sudo systemctl daemon-reload
sudo systemctl enable guestserverrobot.service

# 3. Start service
sudo systemctl start guestserverrobot.service

# 4. View live logs
journalctl -u guestserverrobot.service -f
```

For full production details (including auto-login, screen blanking prevention, audio permissions, and sudoers setup), consult [docs/PRODUCTION.md](docs/PRODUCTION.md).

---

## ⚙️ Configuration

### Coordinate Configuration (`config/coordinat.yaml`)
Room coordinates are specified in meters and degrees:
```yaml
meeting_room:
  x: 1.02
  y: -13.9
  theta: 47.95
```
Orientation angles (`theta`) are automatically converted to quaternion orientations $(z, w)$ upon dispatch to Nav2.

---

## 📖 Documentation Index

- **[System Architecture](docs/ARCHITECTURE.md):** Complete technical specifications, IPC channel directory, state machine, and data flow diagrams.
- **[Production Operations Guide](docs/PRODUCTION.md):** Complete deployment, service installation, hardware setup, and troubleshooting manual.
- **[UI Asset Guidelines](assets/README.md):** Vector icon inventory, resolutions, and design standards.

---

## 🐛 Troubleshooting

| Issue | Likely Cause | Resolution |
|---|---|---|
| **Robot does not move** | Nav2 action server not active | Ensure ROS 2 Humble is sourced and `/navigate_to_pose` is available (`ros2 action list`). |
| **No microphone audio** | Wrong default audio input | Run `pactl get-default-source` and set to USB microphone. |
| **TTS speech silent** | Volume muted or zeroed | Check with `pactl get-sink-volume @DEFAULT_SINK@`. |
| **Wake word not triggered** | Invalid access key | Set valid `PICOVOICE_ACCESS_KEY` in `.env`. |
| **Missing CSS styles** | `dist/output.css` missing | Execute `npm run build` before starting. |

For detailed diagnostic workflows, see [docs/PRODUCTION.md#7-operations--troubleshooting](docs/PRODUCTION.md#7-operations--troubleshooting).

---

## 📄 License

ISC License - See [package.json](package.json).
