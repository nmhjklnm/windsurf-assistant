# Windsurf Assistant

A macOS desktop app that enhances [Windsurf IDE](https://codeium.com/windsurf) with completion notifications and an extended message queue.

## Why This Exists

Windsurf IDE has two limitations that can interrupt your workflow:

1. **No completion sound** - When Windsurf finishes generating a response, there's no audio notification. If you switch to another task while waiting, you won't know it's done.

2. **Limited message queue** - Windsurf's built-in todo queue only holds 10 messages. For longer workflows or batch operations, this isn't enough.

## What It Does

Windsurf Assistant provides:

- **Completion sound notifications** - Plays a sound when Windsurf finishes generating
- **Unlimited message queue** - Queue as many messages as you need, sent automatically one after another
- **Non-intrusive monitoring** - Works by reading Windsurf's accessibility tree to detect the send button state. No need to keep Windsurf focused or visible

## How It Works

The app monitors Windsurf's UI accessibility tree to detect the state of the "send" button:
- When generating: the button shows a stop icon
- When idle: the button shows a send icon

This approach means you don't need to keep Windsurf in focus or on the same desktop - the monitoring works in the background.

When Windsurf finishes generating:
1. A completion sound plays
2. If there are queued messages, the next one is automatically sent
3. The cycle repeats until the queue is empty

## Requirements

- **macOS only** (uses macOS Accessibility APIs)
- **Python 3.10+** with [uv](https://github.com/astral-sh/uv) package manager
- **Accessibility permissions** - Grant permission in System Preferences > Privacy & Security > Accessibility

## Installation

```bash
# Clone the repository
git clone https://github.com/YOUR_USERNAME/windsurf-assistant.git
cd windsurf-assistant/windsurf-assistant

# Install Node dependencies
npm install

# Install Python dependencies
cd automation
uv sync
cd ..
```

## Usage

### Development

```bash
npm run dev
```

### Production Build

```bash
npm run build
npm run start
```

## Known Limitations

### Cross-Desktop Window Tracking

On macOS, when you switch between virtual desktops (Spaces), the app may temporarily lose track of the Windsurf window. This is a macOS system limitation.

**Workaround:** Right-click the app in the Dock > Options > Assign To: All Desktops

This keeps the assistant window visible across all desktops and maintains stable window tracking.

## Project Structure

```
windsurf-assistant/
├── src/
│   ├── main/           # Electron main process
│   │   ├── index.ts    # App entry, IPC handlers
│   │   ├── monitor.ts  # Windsurf state monitoring
│   │   ├── automation.ts # Python script bridge
│   │   └── preload.ts  # Context bridge
│   └── renderer/       # React UI
│       └── App.tsx     # Main UI component
├── automation/         # Python scripts (macOS Accessibility)
│   ├── check_state.py  # Check if Windsurf is generating
│   ├── send_message.py # Send message to Windsurf
│   └── list_windows.py # List Windsurf windows
└── assets/            # Sound files, icons
```

## Tech Stack

- **Electron** - Desktop app framework
- **React + TypeScript** - UI
- **Tailwind CSS** - Styling
- **Python + pyobjc** - macOS Accessibility API integration

## License

MIT
