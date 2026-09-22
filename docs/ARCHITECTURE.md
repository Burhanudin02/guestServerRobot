# System Architecture & Technical Specification

This document provides a comprehensive architectural breakdown of the **Guest Server Robot (`guestServerRobot`)** desktop control platform.

---

## 1. System Overview

`guestServerRobot` is an integrated cyber-physical control platform operating on the robot's main on-board computer (Ubuntu 22.04 LTS). It acts as the central orchestrator connecting:
1. **Interactive Touchscreen UI:** Built with Electron, HTML5, and Tailwind CSS.
2. **Audio & Speech Pipeline:** Voice recording, Picovoice Porcupine wake-word detection, OpenAI Whisper speech-to-text, and OpenAI/espeak text-to-speech.
3. **Cognitive Agent & Navigation Planner:** OpenAI Assistants & GPT-4 for natural language intent resolution and multi-step plan generation.
4. **Robot Navigation Stack:** ROS 2 Humble Nav2 action clients, AMCL localization feedback, velocity command publishers, and camera object detection integration.
5. **External Hardware Remote:** Dedicated TCP socket server on port `5005` receiving wake-word pulses from external peripheral microcontrollers or Raspberry Pi modules.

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

---

## 2. Process & Component Breakdown

### 2.1 Front-End (Renderer Process)
- **Engine:** Chromium instance running inside Electron in fullscreen kiosk mode (`kiosk: true`, `frame: false`).
- **Security:** Node integration disabled (`nodeIntegration: false`), context isolation strictly enforced (`contextIsolation: true`).
- **Pages:**
  - `front-end/index.html`: Main 5-button touch menu layout with responsive CSS grid.
  - `front-end/idle.html`: Screensaver view displaying `media/pictures/idle.gif` when inactive.
  - `front-end/number1.html`: System control interface for volume and screen brightness adjustments.
  - `front-end/number2.html`: Text query input interface communicating with GPT-4.
  - `front-end/number3.html`: Interactive voice recording and microphone input status screen.
  - `front-end/number4.html`: Item directory and destination status screen.
  - `front-end/number5.html`: Completion and acknowledgment view ("Thank You").
- **Shared Logic:** `front-end/renderer.js` implements `IdleTimer`, automatically navigating to `idle.html` after a configured inactivity period (default: 100 seconds) and waking up on touch/keyboard events.

### 2.2 Secure IPC Bridge (`back-end/preload.js`)
Exposes safe, explicit APIs to the renderer window via `window.electronAPI`:
| API Method | Channel | Type | Description |
|---|---|---|---|
| `executePython(scriptName)` | `execute-python` | invoke | Runs `scripts/<scriptName>.py` |
| `resetIdleTimer()` | `reset-idle-timer` | send | Resets inactivity timeout |
| `sendWakewordDetected()` | `wakeword-detected` | send | Emits wake word event |
| `onWakewordDetected(cb)` | `wakeword-detected` | on | Listens for wake-word trigger from main |
| `onStartRecording(cb)` | `start-recording` | on | Listens for audio record trigger |
| `recordWav()` | `record-wav` | invoke | Spawns `record_audio.py` for 5s capture |
| `processWav()` | `process-wav` | invoke | Runs `process_audio.py` through Whisper & GPT |
| `setVolume(value)` | `set-volume` | send | Sets system volume via `pactl` (0-100%) |
| `setBrightness(value)` | `set-brightness` | send | Sets display brightness via `brightnessctl` |
| `sendText(text)` | `send-text` | invoke | Passes text input to `process_text.py` |
| `getRooms()` | `get-rooms` | invoke | Loads room directory from `config/rooms.yaml` |
| `runScript(roomIndex)` | `run-script` | invoke | Triggers navigation to room by 1-based index |

---

## 3. Autonomous Navigation & ROS 2 Architecture

The Electron main process (`back-end/main.js`) interfaces directly with the ROS 2 Humble DDS bus through native shell executions of ROS 2 CLI tools.

### 3.1 Coordinates & Room Mapping
- **File:** `config/coordinat.yaml` and `config/coordinat2.yaml`
- **Format:**
  ```yaml
  meeting_room:
    x: 1.02
    y: -13.9
    theta: 47.95
  ```
- **Orientation Conversion:** The system reads orientation angle `theta` in degrees, converts it to radians `\theta_{rad} = \theta \times \frac{\pi}{180}`, and computes standard 2D planar quaternion components:
  $$z = \sin(\theta_{rad} / 2)$$
  $$w = \cos(\theta_{rad} / 2)$$

### 3.2 Navigation Goal Dispatch (`navigateToRoomAsync`)
- **Action Server:** `/navigate_to_pose` (`nav2_msgs/action/NavigateToPose`)
- **Execution Command:**
  ```bash
  ros2 action send_goal /navigate_to_pose nav2_msgs/action/NavigateToPose \
    "{pose: {header: {frame_id: 'map'}, pose: {position: {x: X, y: Y, z: 0.0}, orientation: {x: 0.0, y: 0.0, z: QZ, w: QW}}}}"
  ```
- **Progress Monitoring (`checkSpawnCondition`):**
  Polls action feedback for remaining distance:
  ```bash
  ros2 topic echo --once /navigate_to_pose/_action/feedback | grep "distance_remaining:" | awk '{print $2}'
  ```
  When `distance_remaining < 0.1` meters, arrival is confirmed and the promise resolves.

### 3.3 Localization & Plan Execution
- **AMCL Localization:** Queried dynamically via `/amcl_pose` topic.
- **Autonomous Patrol State Machine:** A background monitor runs every 5 seconds. If the robot remains stationary (`distance < 0.1`) across a configurable spawn threshold, `onPatrolActivated()` selects a random waypoint from `config/coordinat2.yaml` and commands navigation with accompanying voice announcement.
- **Camera & Vision Interop:** Dynamically updates camera target classes via ROS 2 parameters:
  ```bash
  ros2 param set /camera_subscriber target_class "<class_name>"
  ```
- **Direct Velocity Commands:** Fallback rotations use `/cmd_vel` (`geometry_msgs/msg/Twist`):
  ```bash
  ros2 topic pub --once /cmd_vel geometry_msgs/msg/Twist "{linear: {x: 0.0}, angular: {z: 0.5}}"
  ```

---

## 4. Voice, Speech & Cognitive Pipeline

### 4.1 Wake Word Detection
Dual-path wake word trigger:
1. **On-board Mic:** `scripts/wakeword_listener.py` runs Picovoice Porcupine listening for the configured keyword (`alexa` by default). On detection, it writes `wakeword_detected` to stdout, which the Electron process forwards to the UI.
2. **External Remote (Raspberry Pi):** A dedicated TCP socket server runs on port `5005` in `back-end/main.js`. An external sensor sends `wakeword-detected\n`, triggering page navigation to `number3.html` and firing audio capture.

### 4.2 Speech Processing Flow
```
+----------------+      5s Audio       +-----------------------+
| Hardware Mic   | ------------------> | media/sounds/         |
| (sounddevice)  |                     | recorded.wav          |
+----------------+                     +-----------+-----------+
                                                   |
                                                   v
                                       +-----------------------+
                                       | OpenAI Whisper API    |
                                       | (Audio -> Text)       |
                                       +-----------+-----------+
                                                   |
                                                   v
                                       +-----------------------+
                                       | OpenAI Assistant /    |
                                       | GPT-4 Reasoning       |
                                       +-----------+-----------+
                                                   |
                                                   v
                                       +-----------------------+
                                       | Navigation Goal /     |
                                       | Plan JSON Extraction  |
                                       +-----------+-----------+
                                                   |
                                                   v
                                       +-----------------------+
                                       | OpenAI TTS (speech.mp3|
                                       | -> Speaker Output     |
                                       +-----------------------+
```

1. **Audio Capture:** `scripts/record_audio.py` records 16-bit PCM WAV at 44.1 kHz.
2. **Transcription:** `scripts/process_audio.py` calls OpenAI Whisper (`model="whisper-1"`) to transcribe user voice input.
3. **Intent Parsing & Reasoning:** User request is submitted to an OpenAI Assistant or local planning endpoint (`http://127.0.0.1:8080/agent/`).
4. **Multi-Step Plan Execution:** The planner returns structured steps:
   - `move`: Dispatches robot to target room.
   - `vision`: Activates camera recognition targeting specific object classes.
   - `speak`: Synthesizes voice audio response via OpenAI TTS (`media/sounds/speech.mp3`).

---

## 5. File System Structure & Mapping

```
guestServerRobot/
├── back-end/                    # Node.js Electron main process
│   ├── main.js                  # Core daemon, window management, ROS2, socket server
│   └── preload.js               # IPC context bridge
│
├── front-end/                   # HTML/CSS user interface
│   ├── index.html               # Main 5-button dashboard
│   ├── idle.html                # Screensaver screen
│   ├── number1.html             # Volume & brightness settings
│   ├── number2.html             # User text input
│   ├── number3.html             # Voice input & microphone
│   ├── number4.html             # Item listing
│   ├── number5.html             # Thank you acknowledgment
│   └── renderer.js              # Idle timer & client logic
│
├── config/                      # System & Robot Configuration
│   ├── coordinat.yaml           # Primary room navigation coordinates
│   ├── coordinat2.yaml          # Patrol & secondary coordinates
│   ├── rooms.yaml               # Room metadata directory
│   └── env.production.example   # Production environment template
│
├── scripts/                     # Python Subsystems
│   ├── record_audio.py          # Audio capture utility
│   ├── process_audio.py         # Whisper STT & speech pipeline
│   ├── process_text.py          # Text-based GPT interface
│   ├── wakeword_listener.py     # Picovoice Porcupine listener
│   ├── wakeword.py              # Alternative wake-word handler
│   ├── assistant_respond.py     # OpenAI Assistants integration
│   ├── nav_gpt.py               # ROS 2 service action client
│   ├── gptdemo.py               # ROS 2 goal publisher utilities
│   ├── testtts.py               # Local TTS diagnostic
│   ├── button1.py - button5.py  # Button action handlers
│   └── ruangan1.py - ruangan3.py# Room notification scripts
│
├── media/                       # Static & Generated Media
│   ├── pictures/                # Image assets (idle.gif)
│   ├── sounds/                  # Audio files (speech.mp3, recorded.wav)
│   └── videos/                  # Video animations (idle.gif)
│
├── assets/                      # Static Vector Assets
│   ├── icons/                   # SVG icons for UI buttons (icon1-5.svg, menu.svg)
│   └── README.md                # Asset documentation
│
├── docs/                        # Project Documentation
│   ├── ARCHITECTURE.md          # Technical specifications (this document)
│   └── PRODUCTION.md            # Production deployment & operations guide
│
├── systemd/                     # Production Systemd Units
│   ├── guestserverrobot.service # Main kiosk application autostart
│   └── guestserverrobot-pi-listener.service # External wake-word daemon
│
├── src/                         # Tailwind CSS source
│   └── input.css                # CSS entrypoint
│
├── tailwind.config.js           # Tailwind CSS configuration
├── package.json                 # Node.js dependencies & scripts
├── requirements.txt             # Python dependencies
└── README.md                    # Primary project overview & quickstart
```

