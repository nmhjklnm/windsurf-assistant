import { app, BrowserWindow, ipcMain, dialog } from 'electron';
import * as fs from 'fs';
import * as path from 'path';
import { exec } from 'child_process';
import { WindsurfMonitor } from './monitor';
import { sendMessageToWindsurf, listWindsurfWindows } from './automation';

let mainWindow: BrowserWindow | null = null;
let monitor: WindsurfMonitor | null = null;

// Message queue in main process
const messageQueue: string[] = [];
let isSending = false;
let isPaused = false;
let soundEnabled = true;
let soundPath = '/System/Library/Sounds/Glass.aiff';
let targetWindowTitle = '';  // for display only
let targetWindowId = 0;  // CGWindowID for precise tracking
let isPinned = true;

// System sounds directory
const SYSTEM_SOUNDS_DIR = '/System/Library/Sounds';

async function sendNextFromQueue() {
  console.log(`📋 sendNextFromQueue called: paused=${isPaused}, sending=${isSending}, queue=${messageQueue.length}`);
  if (isPaused) {
    console.log('⏸ Queue is paused');
    return;
  }
  if (isSending || messageQueue.length === 0) {
    return;
  }
  
  isSending = true;
  const message = messageQueue.shift()!;
  console.log('📤 Auto-sending:', message);
  
  // Notify renderer
  mainWindow?.webContents.send('queue-update', messageQueue.length);
  
  try {
    const success = await sendMessageToWindsurf(message, targetWindowTitle);
    if (success) {
      console.log('✅ Sent successfully');
    } else {
      console.log('❌ Failed to send, putting back in queue');
      messageQueue.unshift(message);
    }
  } catch (error) {
    console.error('❌ Send error:', error);
    messageQueue.unshift(message);
  } finally {
    isSending = false;
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 400,
    height: 300,
    frame: false,
    transparent: false,
    alwaysOnTop: true,
    resizable: true,
    hasShadow: true,
    backgroundColor: '#1a1a2e',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.setAlwaysOnTop(isPinned);

  // Load from vite dev server in development, or built files in production
  if (process.env.NODE_ENV === 'development') {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  } else {
    mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Disable accessibility to prevent SIGSEGV crash
app.commandLine.appendSwitch('force-renderer-accessibility', 'false');

app.whenReady().then(() => {
  createWindow();

  // Start monitoring
  monitor = new WindsurfMonitor();
  monitor.on('stateChange', (state: string) => {
    console.log('📡 State:', state);
    mainWindow?.webContents.send('windsurf-state', state);
  });
  monitor.on('complete', async () => {
    console.log('📡 Complete! Queue length:', messageQueue.length);
    mainWindow?.webContents.send('windsurf-complete');
    
    // Play sound if enabled
    if (soundEnabled && soundPath) {
      exec(`afplay "${soundPath}"`);
    }
    
    // Auto-send next message from queue
    await sendNextFromQueue();
  });
  monitor.start();
});

app.on('window-all-closed', () => {
  monitor?.stop();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

// IPC handlers
ipcMain.handle('add-to-queue', async (_event: Electron.IpcMainInvokeEvent, message: string) => {
  messageQueue.push(message);
  console.log('➕ Added to queue:', message, '| Queue size:', messageQueue.length);
  
  // If idle, try to send immediately
  const state = monitor?.getState();
  if (state === 'idle' && messageQueue.length === 1) {
    console.log('📤 Idle state, sending immediately...');
    await sendNextFromQueue();
  }
  
  return messageQueue.length;
});

ipcMain.handle('get-queue', () => {
  return [...messageQueue];
});

ipcMain.handle('get-state', () => {
  return monitor?.getState() ?? 'unknown';
});

ipcMain.handle('close-window', () => {
  mainWindow?.close();
});

ipcMain.handle('minimize-window', () => {
  mainWindow?.minimize();
});

// Pin (always on top)
ipcMain.handle('toggle-pin', () => {
  isPinned = !isPinned;
  mainWindow?.setAlwaysOnTop(isPinned);
  console.log(isPinned ? '📌 Pinned (always on top)' : '📍 Unpinned');
  return isPinned;
});

ipcMain.handle('get-pinned', () => {
  return isPinned;
});

// Queue management
ipcMain.handle('remove-from-queue', (_event: Electron.IpcMainInvokeEvent, index: number) => {
  if (index >= 0 && index < messageQueue.length) {
    messageQueue.splice(index, 1);
    console.log('🗑 Removed from queue at index:', index);
  }
  return [...messageQueue];
});

ipcMain.handle('edit-queue-item', (_event: Electron.IpcMainInvokeEvent, index: number, newMessage: string) => {
  if (index >= 0 && index < messageQueue.length) {
    messageQueue[index] = newMessage;
    console.log('✏️ Edited queue item at index:', index);
  }
  return [...messageQueue];
});

ipcMain.handle('reorder-queue', (_event: Electron.IpcMainInvokeEvent, fromIndex: number, toIndex: number) => {
  if (fromIndex >= 0 && fromIndex < messageQueue.length && toIndex >= 0 && toIndex < messageQueue.length) {
    const [item] = messageQueue.splice(fromIndex, 1);
    messageQueue.splice(toIndex, 0, item);
    console.log('↕️ Reordered queue:', fromIndex, '->', toIndex);
  }
  return [...messageQueue];
});

// Pause/Resume
ipcMain.handle('toggle-pause', async () => {
  isPaused = !isPaused;
  console.log(isPaused ? '⏸ Queue paused' : '▶️ Queue resumed');
  
  // If resumed and idle with messages, send immediately
  if (!isPaused && monitor?.getState() === 'idle' && messageQueue.length > 0) {
    console.log('📤 Resuming, sending queued messages...');
    await sendNextFromQueue();
  }
  
  return isPaused;
});

ipcMain.handle('get-paused', () => {
  return isPaused;
});

// Sound settings
ipcMain.handle('toggle-sound', () => {
  soundEnabled = !soundEnabled;
  console.log(soundEnabled ? '🔊 Sound enabled' : '🔇 Sound disabled');
  return soundEnabled;
});

ipcMain.handle('get-sound-enabled', () => {
  return soundEnabled;
});

ipcMain.handle('list-sounds', () => {
  try {
    const files = fs.readdirSync(SYSTEM_SOUNDS_DIR)
      .filter(f => f.endsWith('.aiff'))
      .map(f => ({
        name: f.replace('.aiff', ''),
        path: `${SYSTEM_SOUNDS_DIR}/${f}`
      }));
    return files;
  } catch {
    return [];
  }
});

ipcMain.handle('get-sound', () => {
  return soundPath;
});

ipcMain.handle('set-sound', (_event: Electron.IpcMainInvokeEvent, path: string) => {
  soundPath = path;
  console.log('🔔 Sound set to:', path);
  return soundPath;
});

ipcMain.handle('choose-sound-file', async () => {
  const result = await dialog.showOpenDialog(mainWindow!, {
    properties: ['openFile'],
    filters: [{ name: 'Audio', extensions: ['aiff', 'mp3', 'wav', 'm4a'] }]
  });
  if (!result.canceled && result.filePaths.length > 0) {
    soundPath = result.filePaths[0];
    console.log('🔔 Custom sound selected:', soundPath);
    return soundPath;
  }
  return null;
});

ipcMain.handle('preview-sound', (_event: Electron.IpcMainInvokeEvent, path: string) => {
  exec(`afplay "${path}"`);
});

// Window management
ipcMain.handle('list-windows', async () => {
  return await listWindsurfWindows();
});

ipcMain.handle('set-target-window', (_event: Electron.IpcMainInvokeEvent, title: string, id: number) => {
  targetWindowTitle = title;
  targetWindowId = id;
  monitor?.setWindowId(id);
  console.log('🎯 Target window set to:', title, `(ID: ${id})`);
  return targetWindowTitle;
});

ipcMain.handle('get-target-window', () => {
  return targetWindowTitle;
});
