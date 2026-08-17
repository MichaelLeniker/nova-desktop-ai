# Nova — Private Local AI Desktop Companion

> A fully local, privacy-first AI desktop companion for macOS: voice-activated from any app, with zero data ever leaving the device.

## What it does

Nova lives in the macOS menu bar and activates with **Option+Space** from any screen. You speak naturally — Nova listens, understands, and responds in both text and voice. All AI runs entirely on your Mac.

- **Answer questions** — general knowledge, maths, science, history
- **Solve problems** — works through mathematical problems step by step with a clear final answer
- **See your screen** — describes what application or content is currently visible
- **Search your files** — finds documents by meaning, not just exact filename
- **Guide you** — step-by-step instructions tailored to your installed apps
- **Open apps** — opens any installed application on your behalf after confirmation
- **Search the web** — searches through your browser on command
- **Remember things** — retains facts you share across sessions

Everything runs locally. Nothing you say, show, or ask is ever sent to a server.

---

## Requirements

Before running Nova, install the following on your Mac:

### 1. Node.js 18+
Download from [nodejs.org](https://nodejs.org) and install.

### 2. Homebrew
```bash
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
```

### 3. SoX (audio recording)
```bash
brew install sox
```

### 4. Ollama (local AI engine)
```bash
brew install ollama
```

### 5. Llama 3.2 3B model (~2GB download)
```bash
ollama pull llama3.2:3b
```

---

## Installation

```bash
# Clone the repository
git clone https://github.com/MichaelLeniker/nova-desktop-ai.git
cd nova-desktop-ai

# Install Node dependencies
npm install
```

---

## Running Nova

Open **two Terminal windows**:

**Window 1 — Start Ollama:**
```bash
ollama serve
```

**Window 2 — Start Nova:**
```bash
npm start
```

Nova will appear as an **N icon** in your macOS menu bar.

---

## First-time setup

1. Click the **N icon** in the menu bar
2. Go to **Profile** → enter your name, tech level, and primary use
3. Go to **Search Folders** → add folders you want Nova to be able to search (e.g. Desktop, Documents, Downloads)
4. Close settings
5. Press **Option+Space** from any screen to activate Nova
6. Speak your question or command, then press **Option+Space** again to send

---

## Example commands

| What you say | What Nova does |
|---|---|
| *"What is the capital of Japan?"* | Answers directly |
| *"How do I solve the integral of x squared?"* | Works through it step by step |
| *"Do I have any PDF files on my desktop?"* | Searches your approved folders |
| *"How do I create a new email in Gmail?"* | Gives step-by-step guide using your installed browsers |
| *"Open Spotify"* | Shows confirmation card, then opens Spotify |
| *"Look up the weather in Stockholm"* | Searches in Chrome |
| *"What can you see on my screen?"* | Describes the currently active app and content |
| *"My favourite colour is blue"* | Remembers it for future sessions |
| *"What's my favourite colour?"* | Recalls from memory |

---

## Settings

| Setting | What it does |
|---|---|
| Voice responses | Nova speaks answers aloud using Samantha TTS |
| Agent mode | Enables app opening and web search |
| Memory | Remembers facts you share across sessions |
| Proactive hints | Nova notices things unprompted (future feature) |
| Profile | Your name, tech level, primary use |
| Search folders | Which folders Nova is allowed to search |

---

## Tech stack

| Technology | Purpose |
|---|---|
| Electron | Desktop app framework |
| TypeScript | Main language |
| React | Settings and response UI |
| Ollama + Llama 3.2 3B | Local text AI |
| llama.cpp + LLaVA 1.6 Mistral 7B | Local vision AI |
| Whisper | Local speech-to-text |
| SQLite (better-sqlite3) | Persistent memory |
| Metal GPU | Apple Silicon acceleration |
| AppleScript | Active app detection |
| SoX | Audio recording |
| electron-builder | App packaging |
| Vite | Build tooling |

---

## Privacy

Zero data leaves your device. All AI inference runs locally on your Mac's chip. No accounts required. No API keys. No usage limits. No ongoing cost after installation.

---

## Notes for reviewers

- The Llama 3.2 3B model is a fast, lightweight local model — first response after startup takes ~10 seconds to load, subsequent responses are fast
- Vision features require the LLaVA model (~5GB) which is not bundled — vision falls back to active-app name detection if the model is not present
- The app stores user settings and memory at `~/Library/Application Support/aura-app/`
- Your personal settings (name, folders) are stored locally only and are not included in this repository
