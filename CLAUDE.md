# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Windsurf Assistant is an Electron desktop app that provides a message queue for Windsurf IDE. Messages are automatically sent when Windsurf becomes idle (finishes generating a response).

## Development Commands

```bash
# Development (concurrent main + renderer with hot reload)
cd windsurf-assistant && npm run dev

# Build for production
cd windsurf-assistant && npm run build

# Run production build
cd windsurf-assistant && npm run start

# Build and run
cd windsurf-assistant && npm run preview

# Python environment (for testing scripts directly)
cd windsurf-assistant/automation && uv run python <script.py>
```

## Architecture

### Electron Main Process (`src/main/`)

- **index.ts**: App entry point, window creation, all IPC handlers for queue operations, sound settings, window management
- **monitor.ts**: `WindsurfMonitor` class that polls Windsurf state via Python scripts. Emits `stateChange` and `complete` events. Uses debouncing (800ms check interval, 2s minimum generating time) to avoid false triggers
- **automation.ts**: Bridge to Python scripts for `sendMessageToWindsurf()` and `listWindsurfWindows()`. Messages are base64-encoded before passing to Python
- **preload.ts**: Exposes `window.api` via contextBridge with typed IPC methods

### React Renderer (`src/renderer/`)

- **App.tsx**: Single-file React component with all UI logic. Uses Tailwind CSS. Frameless window with custom title bar controls (pin, minimize, close). Queue items are draggable for reordering, double-click to edit

### Python Scripts (`automation/`)

All scripts use macOS Accessibility APIs (pyobjc) and must run on macOS:

- **check_state.py**: Checks if Windsurf is generating by finding the send button's CSS classes. Returns `1` (generating), `0` (idle), or `-1` (unknown). Accepts optional window ID argument
- **send_message.py**: Sends message via clipboard paste + Cmd+Enter. Preserves original clipboard. Accepts base64-encoded messages with `b64:` prefix
- **list_windows.py**: Lists Windsurf windows with their CGWindowIDs (for precise window targeting)

### Data Flow

1. User types message in renderer, hits Enter
2. Main process queues message, checks if idle
3. If idle: immediately sends via Python script
4. If generating: waits for `complete` event from monitor
5. On complete: plays sound, sends next queued message

## TypeScript Configuration

Two separate configs:
- `tsconfig.json`: Renderer (Vite bundler mode, noEmit, jsx)
- `tsconfig.main.json`: Main process (CommonJS output to `dist/main/`)

## Python Dependencies

Managed with `uv` (not pip). Dependencies in `automation/pyproject.toml`:
- `pyobjc-framework-ApplicationServices`: macOS Accessibility API
- `pyautogui`, `pillow`: Screen/input automation

## macOS-Specific Notes

- Requires Accessibility permissions (System Preferences > Privacy > Accessibility)
- Uses `afplay` for sound playback
- Python scripts use CGEventPostToPid for key events, NSPasteboard for clipboard
- Window tracking uses CGWindowID to avoid issues with changing window titles
