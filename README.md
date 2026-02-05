# Guest Server Robot - Desktop Control Application

A desktop application for controlling an indoor navigation robot with voice commands, touchscreen interface, and AI-powered responses.

## 📋 Table of Contents
- [Overview](#overview)
- [Features](#features)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Running the Application](#running-the-application)
- [Project Organization](#project-organization)
- [Configuration](#configuration)
- [Component Details](#component-details)

---

## 🤖 Overview

**guestServerRobot** is an Electron-based desktop application that serves as the main control interface for an indoor navigation robot. It combines:
- **Front-end UI** - Touchscreen interface for user interaction
- **Back-end Logic** - Electron main process for system integration
- **Python Scripts** - Audio processing, TTS, wake word detection, and navigation
- **OpenAI Integration** - GPT-4 for natural language processing and navigation planning

## ✨ Features

- **Voice-Activated Commands** - Wake word detection with Picovoice Porcupine
- **Natural Language Processing** - GPT-4 powered command understanding
- **Text-to-Speech** - AI voice responses with OpenAI TTS
- **Robot Navigation** - ROS2 integration for autonomous navigation
- **Touchscreen Interface** - Responsive 5-button interface + main menu
- **Idle Timeout** - Auto-return to idle screen after inactivity
- **Multi-Room Support** - 15+ predefined rooms with coordinates
- **Real-Time Navigation Feedback** - Distance tracking and navigation monitoring

---

## 📁 Project Structure

```
guestServerRobot/
├── back-end/                    # Electron main process & IPC handlers
│   ├── main.js                  # Electron app, window management, IPC
│   ├── preload.js               # Secure context bridge to renderer
│   └── tailwind.config.js        # (Legacy, use root tailwind.config.js)
│
├── front-end/                   # UI & Renderer process
│   ├── index.html               # Main menu with 5 buttons
│   ├── idle.html                # Idle/welcome screen
│   ├── number1-5.html           # Button feature pages
│   ├── renderer.js              # Idle timer & shared UI logic
│   └── renderer.js              # Idle timer & shared UI logic
│
├── scripts/                     # Python utility scripts
│   ├── process_audio.py         # Audio transcription & TTS
│   ├── record_audio.py          # Microphone recording
│   ├── process_text.py          # Text processing via GPT
│   ├── button1-5.py             # Button action handlers
│   ├── wakeword_listener.py     # Wake word detection (Picovoice)
│   ├── wakeword.py              # Alternative wake word script
│   ├── assistant_respond.py     # OpenAI Assistant integration
│   ├── nav_gpt.py               # Navigation with GPT
│   ├── gptdemo.py               # GPT demo/testing
│   └── testtts.py               # TTS testing
│
├── config/                      # Configuration files
│   ├── coordinat.yaml           # Robot coordinates (with rotation)
│   ├── coordinat2.yaml          # Alternative coordinates (patrol mode)
│   └── rooms.yaml               # Room metadata & positions
│
├── media/                       # Media assets
│   ├── pictures/                # Image files (idle.gif)
│   ├── sounds/                  # Audio files (speech.mp3, recorded.wav)
│   └── videos/                  # Video files
│
├── assets/                      # Static assets
│   ├── icons/                   # SVG icons for UI buttons
│   └── readme.md                # Asset documentation
│
├── src/                         # Tailwind CSS source
│   └── input.css                # Tailwind directives
│
├── dist/                        # Build output
│   └── output.css               # Compiled CSS
│
├── package.json                 # Node.js dependencies & npm scripts
├── package-lock.json            # Locked dependency versions
├── tailwind.config.js           # Tailwind CSS configuration
└── README.md                    # This file
```

---

## 🔧 Prerequisites

### System Requirements
- **Node.js** v18 or higher
- **Python** 3.8+
- **ROS2** (for robot navigation)
- **OpenAI API Key** (for GPT & TTS features)
- **Picovoice Access Key** (for wake word detection)

### Dependencies (Auto-installed with npm)
```json
{
  "@picovoice/porcupine-node": "^3.0.6",
  "@picovoice/pvrecorder-node": "^1.2.8",
  "electron": "^36.4.0",
  "openai": "^6.17.0",
  "js-yaml": "^4.1.0",
  "tailwindcss": "^4.1.8",
  "concurrently": "^9.1.2",
  "cross-env": "^7.0.3"
}
```

### Python Dependencies
```bash
pip install openai pyyaml sounddevice scipy pyaudio
```

---

## 📦 Installation

### 1. Clone & Install Dependencies
```bash
cd guestServerRobot
npm install
```

### 2. Set Environment Variables
Create a `.env` file or export the following:
```bash
export OPENAI_API_KEY="your-openai-api-key"
export PICOVOICE_ACCESS_KEY="your-picovoice-key"
```

### 3. Verify Structure
```bash
npm run check-setup  # (optional - checks required directories)
```

---

## 🚀 Running the Application

### Start Development Mode
```bash
npm start
```
This will:
- Watch for Tailwind CSS changes
- Launch Electron with hot reload
- Start Electron main process from `back-end/main.js`
- Load front-end from `front-end/index.html`

### Build CSS Only
```bash
npm run build
```
Generates minified CSS to `dist/output.css`

### Watch CSS Changes
```bash
npm run watch
```
Watches `src/input.css` for changes and rebuilds

---

## 📂 Project Organization

### Back-end (`back-end/`)
**Purpose:** Electron main process & system integration

**Key Files:**
- `main.js` - Electron app window, IPC handlers, ROS2 commands, navigation logic
- `preload.js` - Secure context bridge exposing APIs to renderer

**Responsibilities:**
- Window management & fullscreen kiosk mode
- IPC communication with front-end
- Python script execution
- ROS2 navigation commands
- Audio processing coordination
- Idle timer management

### Front-end (`front-end/`)
**Purpose:** User interface & renderer process

**Key Files:**
- `index.html` - Main menu (5 buttons)
- `idle.html` - Idle/welcome screen
- `number1-5.html` - Button feature pages
- `renderer.js` - Idle timer & UI event handlers

**Responsibilities:**
- User interaction handling
- Button event dispatching
- Voice command display
- Navigation status updates
- Idle timeout management

### Scripts (`scripts/`)
**Purpose:** Python utilities for AI, audio, and robot control

**Audio Processing:**
- `record_audio.py` - Records microphone input to WAV
- `process_audio.py` - Transcribes audio, generates TTS, executes assistant

**AI & Navigation:**
- `assistant_respond.py` - OpenAI Assistant integration
- `nav_gpt.py` - GPT-powered navigation planning
- `process_text.py` - Direct text input to GPT

**Wake Word Detection:**
- `wakeword_listener.py` - Picovoice Porcupine listener
- `wakeword.py` - Alternative implementation

**Button Actions:**
- `button1.py` - `button5.py` - Individual button handlers

**Testing:**
- `gptdemo.py` - GPT testing utilities
- `testtts.py` - Text-to-speech testing

### Configuration (`config/`)
**Purpose:** Robot coordinates and room metadata

**Files:**
- `coordinat.yaml` - Room coordinates with rotation angles
- `coordinat2.yaml` - Alternative coordinates (patrol mode)
- `rooms.yaml` - Room names, positions, and metadata

### Media (`media/`)
**Purpose:** Application media assets

**Subdirectories:**
- `pictures/` - Images (idle.gif)
- `sounds/` - Audio files (speech.mp3, recorded.wav)
- `videos/` - Video files

### Assets (`assets/`)
**Purpose:** Static UI assets

**Subdirectory:**
- `icons/` - SVG icon files for buttons (icon1-5.svg, menu.svg)

---

## ⚙️ Configuration

### Environment Variables
```bash
OPENAI_API_KEY          # Required for GPT & TTS
PICOVOICE_ACCESS_KEY    # Required for wake word detection
NODE_ENV                # "development" or "production"
```

### Room Configuration
Edit `config/coordinat.yaml` or `config/coordinat2.yaml`:
```yaml
front_office:
  x: 1.23
  y: -5.81
  theta: -160.98
```

### UI Customization
- **Colors:** Edit `front-end/*.html` `<style>` sections
- **Tailwind:** Modify `tailwind.config.js`
- **Animations:** Add to `tailwind.config.js` `theme.extend.animation`

---

## 🔌 Component Details

### IPC (Inter-Process Communication)

**Main Process → Renderer:**
- `wakeword-detected` - Wake word was detected
- `start-recording` - Begin audio recording

**Renderer → Main Process:**
- `set-volume` - Set system volume
- `set-brightness` - Set screen brightness
- `reset-idle-timer` - Reset inactivity timeout
- `execute-python` - Run Python script
- `record-wav` - Record audio
- `process-wav` - Process recorded audio
- `send-text` - Send text to GPT
- `run-script` - Navigate to room
- `get-rooms` - Fetch room list

### Navigation Flow

1. **User Input** → Button press or voice command
2. **Processing** → Python script (GPT analysis)
3. **Planning** → AI generates navigation plan
4. **Execution** → ROS2 commands to robot
5. **Monitoring** → Real-time distance checking
6. **Feedback** → UI updates & TTS responses

### Audio Pipeline

```
Microphone → record_audio.py → recorded.wav
                                    ↓
                            process_audio.py
                                    ↓
                    Transcription (Whisper API)
                                    ↓
                    GPT Processing & Analysis
                                    ↓
                    TTS Generation (speech.mp3)
                                    ↓
                            Speaker Output
```

---

## 🐛 Troubleshooting

### npm start fails
- Verify `src/input.css` exists
- Check `tailwind.config.js` is in root directory
- Ensure Node.js v18+ is installed: `node --version`

### Audio not working
- Check `OPENAI_API_KEY` is set
- Verify microphone permissions
- Test with: `python3 scripts/record_audio.py test.wav`

### Robot not responding
- Verify ROS2 is running
- Check ROS2 topic availability: `ros2 topic list`
- Verify room coordinates in `config/coordinat.yaml`

### Wake word not detecting
- Set `PICOVOICE_ACCESS_KEY` in `scripts/wakeword_listener.py`
- Uncomment `startWakewordDetection()` in `back-end/main.js` line 645

---

## 📝 Development Notes

### Adding a New Room
1. Add coordinates to `config/coordinat.yaml`:
   ```yaml
   new_room:
     x: 10.5
     y: 20.3
     theta: 45.0
   ```
2. Update `config/rooms.yaml` with metadata
3. Restart application

### Adding a New Button Feature
1. Create `scripts/button6.py`
2. Create `front-end/number6.html`
3. Update `front-end/index.html` to add button
4. Wire up IPC in `back-end/main.js`

### File Paths
All file paths in Node.js use `path.join(__dirname, '..', 'path/to/file')` for proper relative resolution from `back-end/main.js`

---

## 📄 License

ISC License - See package.json

---

## 🤝 Contributing

For contributions or bug reports, please document:
- Changes to file paths or structure
- New environment variables required
- Python dependency additions
- Configuration file changes

---

**Last Updated:** February 5, 2026  
**Version:** 1.0.0
