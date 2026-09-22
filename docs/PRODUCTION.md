# Production Deployment & Operations Guide

This guide details the complete procedure for deploying, configuring, and operating the **Guest Server Robot (`guestServerRobot`)** control platform in a 24/7 production environment.

---

## 1. System Requirements

### Hardware Requirements
- **Host Machine:** Main onboard robot computer (x86_64 or ARM64, Ubuntu 22.04 LTS recommended).
- **RAM:** Minimum 8 GB (16 GB recommended when running ROS 2 Nav2 and SLAM concurrently).
- **Storage:** 64 GB SSD with minimum 10 GB free space.
- **Display:** Multi-touch capable touchscreen panel (1080p or 720p).
- **Audio Input:** USB omnidirectional microphone or array mic (configured as default ALSA capture device).
- **Audio Output:** Powered speaker (configured as default ALSA/PulseAudio playback device).
- **Robot Interface:** Network interface (Ethernet or static Wi-Fi) communicating with the robot chassis and sensors.

### Software Prerequisites
- **OS:** Ubuntu 22.04 LTS (Jammy Jellyfish).
- **ROS 2 Distribution:** ROS 2 Humble Hawksbill (`ros-humble-desktop` or `ros-humble-ros-base`).
- **ROS 2 Navigation:** `ros-humble-navigation2`, `ros-humble-nav2-bringup`.
- **Node.js:** Node.js v18.x or v20.x (LTS) & npm.
- **Python:** Python 3.10+ with `pip`.
- **System Utilities:** `pactl` (pulseaudio-utils), `brightnessctl`, `espeak`, `portaudio19-dev`, `libasound2-dev`.

---

## 2. Installation & Setup

### 2.1 Install System Utilities
```bash
sudo apt-get update
sudo apt-get install -y \
  pulseaudio-utils \
  brightnessctl \
  espeak \
  portaudio19-dev \
  libasound2-dev \
  python3-pip \
  python3-dev \
  git
```

### 2.2 Sudoers Configuration for Screen Brightness
The application controls screen brightness via `brightnessctl`. To allow the `home-server` user to adjust brightness without password prompts:
```bash
sudo visudo -f /etc/sudoers.d/brightnessctl
```
Add the following line:
```text
home-server ALL=(ALL) NOPASSWD: /usr/bin/brightnessctl
```

### 2.3 Audio Permissions
Ensure the operational user belongs to the `audio` group:
```bash
sudo usermod -aG audio home-server
```

---

## 3. Application Deployment

### 3.1 Clone & Checkout Production Branch
```bash
cd /home/home-server
git clone git@github.com:Burhanudin02/guestServerRobot.git
cd guestServerRobot
git checkout re-arranged
```

### 3.2 Install Node.js Dependencies
```bash
npm install
```

### 3.3 Install Python Dependencies
Install required packages into the system environment or designated virtual environment:
```bash
pip install -r requirements.txt
```
*Key libraries installed: `openai`, `pvporcupine`, `pvrecorder`, `pyaudio`, `sounddevice`, `scipy`, `pyyaml`, `requests`.*

### 3.4 Configure Production Environment Variables
Copy the production environment template:
```bash
cp config/env.production.example .env
```
Edit `.env` with production keys:
```bash
nano .env
```
Ensure the following variables are configured:
```ini
NODE_ENV=production
OPENAI_API_KEY="sk-proj-xxxxxxxxxxxxxxxxxxxx"
PICOVOICE_ACCESS_KEY="your-picovoice-access-key"
ROS_DOMAIN_ID=0
ROS_DISTRO=humble
```

### 3.5 Compile Production Tailwind CSS
Build and minify the front-end stylesheets:
```bash
npm run build
```
This writes the optimized bundle to `dist/output.css`.

---

## 4. Kiosk Mode & Display Configuration

To ensure uninterrupted touchscreen operation in a production setting:

### 4.1 Disable Screen Sleep & Power Management
In the user's graphical session startup script (`~/.xprofile` or `~/.xsessionrc`):
```bash
# Disable screensaver and DPMS monitor powerdown
xset s off
xset s noblank
xset -dpms
```

### 4.2 Configure Automatic Login
Ensure Ubuntu is set to automatically log into the `home-server` desktop session on boot via `/etc/gdm3/custom.conf` or LightDM settings:
```ini
[daemon]
AutomaticLoginEnable=true
AutomaticLogin=home-server
```

---

## 5. Systemd Service Deployment

The repository includes a ready-to-use systemd unit in `systemd/guestserverrobot.service`.

### 5.1 Install & Enable the Service
```bash
# Copy systemd unit file
sudo cp /home/home-server/guestServerRobot/systemd/guestserverrobot.service /etc/systemd/system/

# Reload systemd daemon
sudo systemctl daemon-reload

# Enable service to run on boot
sudo systemctl enable guestserverrobot.service

# Start the service immediately
sudo systemctl start guestserverrobot.service
```

### 5.2 Verify Service Status
```bash
sudo systemctl status guestserverrobot.service
```

### 5.3 View Live Application Logs
```bash
journalctl -u guestserverrobot.service -f -o cat
```

---

## 6. External Wake Word Listener Service (Optional)

If using an external hardware unit (e.g., Raspberry Pi microphone hub) that sends wake word signals over the network:

### 6.1 Port Configuration
The Electron application listens on TCP port `5005`. Ensure the port is reachable across the local robot network:
```bash
sudo ufw allow 5005/tcp
```

### 6.2 Standalone Listener Unit
To run a secondary Python listener service independently:
```bash
sudo cp /home/home-server/guestServerRobot/systemd/guestserverrobot-pi-listener.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable guestserverrobot-pi-listener.service
sudo systemctl start guestserverrobot-pi-listener.service
```

---

## 7. Operations & Troubleshooting

### 7.1 Robot Fails to Navigate
- **Check ROS 2 Daemon:** Verify ROS 2 nodes and topics are active:
  ```bash
  source /opt/ros/humble/setup.bash
  ros2 topic list
  ros2 action list
  ```
- **Verify Nav2 Action Server:** Confirm `/navigate_to_pose` is available:
  ```bash
  ros2 action info /navigate_to_pose
  ```
- **Check Coordinates:** Validate room names in `config/coordinat.yaml`.

### 7.2 Microphone or Recording Fails
- **Test Audio Capture:**
  ```bash
  python3 scripts/record_audio.py test.wav 3
  aplay test.wav
  ```
- **Check Default Input Device:**
  ```bash
  pactl get-default-source
  pactl set-default-source <input-device-name>
  ```

### 7.3 TTS Voice Output Silent
- **Verify Volume:**
  ```bash
  pactl get-sink-volume @DEFAULT_SINK@
  pactl set-sink-volume @DEFAULT_SINK@ 80%
  ```
- **Verify MP3 Playback:**
  ```bash
  mpg123 media/sounds/speech.mp3
  ```

### 7.4 OpenAI / Whisper Connection Issues
- Verify `OPENAI_API_KEY` is loaded:
  ```bash
  python3 -c "import os; print(bool(os.getenv('OPENAI_API_KEY')))"
  ```
- Test outbound internet connectivity:
  ```bash
  curl -I https://api.openai.com
  ```

---

## 8. Backup & Maintenance

### 8.1 Configuration Backups
Regularly backup coordinate maps and environment secrets:
```bash
tar -czvf robot-config-backup-$(date +%F).tar.gz config/ .env
```

### 8.2 Clean Temporary Media
The application writes audio captures to `media/sounds/recorded.wav` and speech responses to `media/sounds/speech.mp3`. A periodic log rotation or maintenance check can ensure permissions remain consistent.

