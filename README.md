# Pocket TTS Local Reader (Chrome MV3 Extension v0.0.2-preview)

## Features
- Local and LAN server support (`http://localhost:8000`, `http://test.local:<port>`, LAN IPs, etc.)
- Live server health indicator with manual refresh
- Highlight text on any webpage to read via floating button or right-click menu
- Live "Now Reading" text display and Stop controls in both the extension popup and a floating webpage bar
- Isolated TTS playground and custom voice manager (Hugging Face URL, path, or WAV upload)

## Setup
1. Start the Pocket TTS server:
   - Locally:
     ```bash
     uvx pocket-tts serve
     ```
   - On a LAN server:
     ```bash
     uvx pocket-tts serve --host 0.0.0.0 --port 8000
     ```

2. Load into Chrome:
   - Open `chrome://extensions/`
   - Enable **Developer mode**
   - Click **Load unpacked** and select this extracted folder.
