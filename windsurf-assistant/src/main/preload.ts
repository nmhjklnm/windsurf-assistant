import { contextBridge, ipcRenderer, IpcRendererEvent } from 'electron';

contextBridge.exposeInMainWorld('api', {
  // Queue operations
  addToQueue: (message: string) => ipcRenderer.invoke('add-to-queue', message),
  getQueue: () => ipcRenderer.invoke('get-queue'),
  removeFromQueue: (index: number) => ipcRenderer.invoke('remove-from-queue', index),
  editQueueItem: (index: number, newMessage: string) => ipcRenderer.invoke('edit-queue-item', index, newMessage),
  reorderQueue: (fromIndex: number, toIndex: number) => ipcRenderer.invoke('reorder-queue', fromIndex, toIndex),
  
  // Pause/Resume
  togglePause: () => ipcRenderer.invoke('toggle-pause'),
  getPaused: () => ipcRenderer.invoke('get-paused'),
  
  // Sound
  toggleSound: () => ipcRenderer.invoke('toggle-sound'),
  getSoundEnabled: () => ipcRenderer.invoke('get-sound-enabled'),
  listSounds: () => ipcRenderer.invoke('list-sounds'),
  getSound: () => ipcRenderer.invoke('get-sound'),
  setSound: (path: string) => ipcRenderer.invoke('set-sound', path),
  chooseSoundFile: () => ipcRenderer.invoke('choose-sound-file'),
  previewSound: (path: string) => ipcRenderer.invoke('preview-sound', path),
  
  // Window management
  listWindows: () => ipcRenderer.invoke('list-windows'),
  setTargetWindow: (title: string, id: number) => ipcRenderer.invoke('set-target-window', title, id),
  getTargetWindow: () => ipcRenderer.invoke('get-target-window'),
  
  // Window & State
  getState: () => ipcRenderer.invoke('get-state'),
  togglePin: () => ipcRenderer.invoke('toggle-pin'),
  getPinned: () => ipcRenderer.invoke('get-pinned'),
  closeWindow: () => ipcRenderer.invoke('close-window'),
  minimizeWindow: () => ipcRenderer.invoke('minimize-window'),
  
  // Events
  onStateChange: (callback: (state: string) => void) => {
    ipcRenderer.on('windsurf-state', (_event: IpcRendererEvent, state: string) => callback(state));
  },
  onComplete: (callback: () => void) => {
    ipcRenderer.on('windsurf-complete', () => callback());
  },
  onQueueUpdate: (callback: (length: number) => void) => {
    ipcRenderer.on('queue-update', (_event: IpcRendererEvent, length: number) => callback(length));
  }
});
