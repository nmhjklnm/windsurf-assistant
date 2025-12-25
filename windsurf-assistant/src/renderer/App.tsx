import { useState, useEffect, useRef } from 'react'

interface WindsurfWindow {
  index: number
  title: string
  id: number
}

declare global {
  interface Window {
    api: {
      addToQueue: (message: string) => Promise<number>
      getQueue: () => Promise<string[]>
      removeFromQueue: (index: number) => Promise<string[]>
      editQueueItem: (index: number, newMessage: string) => Promise<string[]>
      reorderQueue: (fromIndex: number, toIndex: number) => Promise<string[]>
      togglePause: () => Promise<boolean>
      getPaused: () => Promise<boolean>
      toggleSound: () => Promise<boolean>
      getSoundEnabled: () => Promise<boolean>
      listSounds: () => Promise<Array<{name: string, path: string}>>
      getSound: () => Promise<string>
      setSound: (path: string) => Promise<string>
      chooseSoundFile: () => Promise<string | null>
      previewSound: (path: string) => void
      listWindows: () => Promise<WindsurfWindow[]>
      setTargetWindow: (title: string, id: number) => Promise<string>
      getTargetWindow: () => Promise<string>
      getState: () => Promise<string>
      togglePin: () => Promise<boolean>
      getPinned: () => Promise<boolean>
      closeWindow: () => void
      minimizeWindow: () => void
      onStateChange: (callback: (state: string) => void) => void
      onComplete: (callback: () => void) => void
      onQueueUpdate: (callback: (length: number) => void) => void
    }
  }
}

export default function App() {
  const [input, setInput] = useState('')
  const [queue, setQueue] = useState<string[]>([])
  const [state, setState] = useState<string>('unknown')
  const [isPaused, setIsPaused] = useState(false)
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [editingIndex, setEditingIndex] = useState<number | null>(null)
  const [editValue, setEditValue] = useState('')
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [windows, setWindows] = useState<WindsurfWindow[]>([])
  const [targetWindow, setTargetWindow] = useState('')
  const [showWindowPicker, setShowWindowPicker] = useState(false)
  const [showHelp, setShowHelp] = useState(false)
  const [isPinned, setIsPinned] = useState(true)
  const [sounds, setSounds] = useState<Array<{name: string, path: string}>>([])
  const [currentSound, setCurrentSound] = useState('')
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    window.api?.onStateChange((newState) => setState(newState))
    window.api?.onQueueUpdate(async () => {
      const q = await window.api?.getQueue()
      setQueue(q || [])
    })
    window.api?.getQueue().then(q => setQueue(q || []))
    window.api?.getPaused().then(p => setIsPaused(p))
    window.api?.getSoundEnabled().then(s => setSoundEnabled(s))
    window.api?.getTargetWindow().then(t => setTargetWindow(t))
    window.api?.getPinned().then(p => setIsPinned(p))
    window.api?.listSounds().then(s => setSounds(s || []))
    window.api?.getSound().then(s => setCurrentSound(s || ''))
    refreshWindows()
  }, [])

  const refreshWindows = async () => {
    const wins = await window.api?.listWindows()
    setWindows(wins || [])
  }

  const selectWindow = async (title: string, id: number) => {
    await window.api?.setTargetWindow(title, id)
    setTargetWindow(title)
    setShowWindowPicker(false)
  }

  const addToQueue = async () => {
    if (!input.trim()) return
    await window.api?.addToQueue(input.trim())
    const q = await window.api?.getQueue()
    setQueue(q || [])
    setInput('')
    inputRef.current?.focus()
  }

  useEffect(() => {
    const el = inputRef.current
    if (!el) return
    el.style.height = '0px'
    const next = Math.min(el.scrollHeight, 140)
    el.style.height = `${next}px`
  }, [input])

  const removeItem = async (index: number) => {
    const q = await window.api?.removeFromQueue(index)
    setQueue(q || [])
  }

  const startEdit = (index: number) => {
    setEditingIndex(index)
    setEditValue(queue[index])
  }

  const saveEdit = async () => {
    if (editingIndex !== null && editValue.trim()) {
      const q = await window.api?.editQueueItem(editingIndex, editValue.trim())
      setQueue(q || [])
    }
    setEditingIndex(null)
    setEditValue('')
  }

  const handleDragStart = (index: number) => setDragIndex(index)
  
  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault()
    if (dragIndex !== null && dragIndex !== index) {
      window.api?.reorderQueue(dragIndex, index).then(q => {
        setQueue(q || [])
        setDragIndex(index)
      })
    }
  }

  const handleDragEnd = () => setDragIndex(null)

  const togglePause = async () => {
    const paused = await window.api?.togglePause()
    setIsPaused(paused)
  }

  const toggleSound = async () => {
    const enabled = await window.api?.toggleSound()
    setSoundEnabled(enabled)
  }

  const togglePin = async () => {
    const pinned = await window.api?.togglePin()
    setIsPinned(pinned)
  }

  const selectSound = async (path: string) => {
    await window.api?.setSound(path)
    setCurrentSound(path)
  }

  const chooseCustomSound = async () => {
    const path = await window.api?.chooseSoundFile()
    if (path) {
      setCurrentSound(path)
    }
  }

  const previewSound = (path: string) => {
    window.api?.previewSound(path)
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      addToQueue()
    }
  }

  return (
    <div className="h-full bg-black/90 backdrop-blur-xl rounded-2xl border border-white/10 flex flex-col overflow-hidden shadow-2xl relative">
      {/* Minimal title bar */}
      <div className="h-10 flex items-center justify-between px-4" 
           style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}>
        <div className="flex items-center gap-3" style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
          {state === 'unknown' ? (
            <div className="w-3 h-3 border-2 border-white/30 border-t-white/80 rounded-full animate-spin" />
          ) : (
            <div className={`w-2 h-2 rounded-full transition-all duration-500 ${
              state === 'generating' ? 'bg-amber-400 shadow-lg shadow-amber-400/50 animate-pulse' : 
              'bg-emerald-400 shadow-lg shadow-emerald-400/30'
            }`} />
          )}
          <button 
            onClick={() => { refreshWindows(); setShowWindowPicker(!showWindowPicker) }}
            className="text-[11px] text-white/40 hover:text-white/70 font-light tracking-wide truncate max-w-[120px] transition-colors"
            title="Select target window"
          >
            {targetWindow ? targetWindow.split(' — ')[0] : 'First Window'}
          </button>
        </div>
        <div className="flex items-center gap-1" style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
          <button
            onClick={togglePin}
            title={isPinned ? 'Pinned: always on top' : 'Unpinned: normal window'}
            className={`w-7 h-7 flex items-center justify-center rounded-lg transition-all ${isPinned ? 'bg-white/10 text-white/80' : 'text-white/40 hover:text-white/80'}`}
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeWidth="2" d="M16 3l5 5-4 4v7l-2 2-2-2v-7L9 8l5-5zM9 8l-4 4"/></svg>
          </button>
          <button
            onClick={() => setShowHelp(!showHelp)}
            title="Help"
            className={`w-7 h-7 flex items-center justify-center rounded-lg transition-all ${showHelp ? 'bg-white/10 text-white/80' : 'text-white/40 hover:text-white/80'}`}
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeWidth="2" d="M12 18h.01M12 14a4 4 0 10-4-4"/></svg>
          </button>
          <button
            onClick={toggleSound}
            title={soundEnabled ? 'Sound: on' : 'Sound: off'}
            className="w-7 h-7 flex items-center justify-center text-white/40 hover:text-white/80 transition-colors"
          >
            {soundEnabled ? (
              <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 20 20"><path d="M9.383 3.076A1 1 0 0110 4v12a1 1 0 01-1.707.707L4.586 13H2a1 1 0 01-1-1V8a1 1 0 011-1h2.586l3.707-3.707a1 1 0 011.09-.217zM14.657 2.929a1 1 0 011.414 0A9.972 9.972 0 0119 10a9.972 9.972 0 01-2.929 7.071 1 1 0 01-1.414-1.414A7.971 7.971 0 0017 10c0-2.21-.894-4.208-2.343-5.657a1 1 0 010-1.414z"/></svg>
            ) : (
              <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M9.383 3.076A1 1 0 0110 4v12a1 1 0 01-1.707.707L4.586 13H2a1 1 0 01-1-1V8a1 1 0 011-1h2.586l3.707-3.707a1 1 0 011.09-.217zM12.293 7.293a1 1 0 011.414 0L15 8.586l1.293-1.293a1 1 0 111.414 1.414L16.414 10l1.293 1.293a1 1 0 01-1.414 1.414L15 11.414l-1.293 1.293a1 1 0 01-1.414-1.414L13.586 10l-1.293-1.293a1 1 0 010-1.414z" clipRule="evenodd"/></svg>
            )}
          </button>
          <button
            onClick={togglePause}
            title={isPaused ? 'Queue: paused' : 'Queue: running'}
            className={`w-7 h-7 flex items-center justify-center rounded-lg transition-all ${isPaused ? 'bg-amber-500/20 text-amber-400' : 'text-white/40 hover:text-white/80'}`}
          >
            {isPaused ? (
              <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd"/></svg>
            ) : (
              <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zM7 8a1 1 0 012 0v4a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd"/></svg>
            )}
          </button>
          <div className="w-px h-4 bg-white/10 mx-1" />
          <button
            onClick={() => window.api?.minimizeWindow()}
            title="Minimize"
            className="w-7 h-7 flex items-center justify-center text-white/40 hover:text-amber-400 transition-colors"
          >
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeWidth="2" d="M20 12H4"/></svg>
          </button>
          <button
            onClick={() => window.api?.closeWindow()}
            title="Close"
            className="w-7 h-7 flex items-center justify-center text-white/40 hover:text-rose-400 transition-colors"
          >
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"/></svg>
          </button>
        </div>
      </div>

      {showHelp && (
        <div
          className="absolute top-10 left-3 right-3 bg-black/95 border border-white/10 rounded-xl p-4 z-20 shadow-xl"
          style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="text-xs text-white/70 leading-relaxed">
              <div className="text-white/80 font-medium mb-2">Shortcuts</div>
              <div className="space-y-1">
                <div><span className="text-white/50">Enter</span> — enqueue</div>
                <div><span className="text-white/50">Shift+Enter</span> — newline</div>
                <div><span className="text-white/50">Double-click</span> — edit item</div>
                <div><span className="text-white/50">Drag</span> — reorder queue</div>
              </div>
              <div className="text-white/80 font-medium mt-3 mb-2">Behavior</div>
              <div className="space-y-1">
                <div>Idle: sends immediately</div>
                <div>Generating: waits for completion</div>
                <div>Paused: holds until resumed</div>
              </div>
              <div className="text-white/80 font-medium mt-3 mb-2">Target</div>
              <div className="space-y-1">
                <div>Click window name to select Windsurf window</div>
              </div>
              <div className="text-white/80 font-medium mt-3 mb-2">Sound</div>
              <div className="space-y-1">
                <select
                  value={currentSound}
                  onChange={(e) => selectSound(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-white/70 focus:outline-none focus:ring-1 focus:ring-white/20"
                >
                  {sounds.map(s => (
                    <option key={s.path} value={s.path} className="bg-black">{s.name}</option>
                  ))}
                </select>
                <div className="flex gap-2 mt-2">
                  <button
                    onClick={() => previewSound(currentSound)}
                    className="flex-1 px-2 py-1 bg-white/5 hover:bg-white/10 rounded-lg text-[10px] text-white/50 hover:text-white/70 transition-colors"
                  >
                    Preview
                  </button>
                  <button
                    onClick={chooseCustomSound}
                    className="flex-1 px-2 py-1 bg-white/5 hover:bg-white/10 rounded-lg text-[10px] text-white/50 hover:text-white/70 transition-colors"
                  >
                    Custom…
                  </button>
                </div>
              </div>
            </div>
            <button
              onClick={() => setShowHelp(false)}
              title="Close help"
              className="w-7 h-7 flex items-center justify-center text-white/40 hover:text-white/80 transition-colors"
            >
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"/></svg>
            </button>
          </div>
        </div>
      )}

      {/* Window picker dropdown */}
      {showWindowPicker && (
        <div className="absolute top-10 left-3 right-3 bg-black/95 border border-white/10 rounded-xl overflow-hidden z-10 shadow-xl">
          {windows.map((win) => (
            <button
              key={win.index}
              onClick={() => selectWindow(win.title, win.id)}
              className={`w-full px-4 py-2.5 text-left text-xs truncate transition-colors ${
                win.title === targetWindow 
                  ? 'bg-white/10 text-white' 
                  : 'hover:bg-white/5 text-white/70'
              }`}
            >
              {win.title}
            </button>
          ))}
        </div>
      )}

      {/* Queue list */}
      <div className="flex-1 overflow-y-auto px-3 pb-2 space-y-1.5">
        {queue.length === 0 ? (
          <div className="h-full flex items-center justify-center">
            <span className="text-white/20 text-xs font-light">
              {isPaused ? 'paused' : 'empty'}
            </span>
          </div>
        ) : (
          queue.map((msg, idx) => (
            <div 
              key={idx}
              draggable
              onDragStart={() => handleDragStart(idx)}
              onDragOver={(e) => handleDragOver(e, idx)}
              onDragEnd={handleDragEnd}
              className={`group p-3 rounded-xl text-sm flex items-start gap-3 cursor-move transition-all duration-200 ${
                dragIndex === idx 
                  ? 'bg-white/10 scale-[1.02]' 
                  : 'bg-white/5 hover:bg-white/[0.07]'
              }`}
            >
              <span className="text-white/20 text-[10px] mt-0.5 opacity-0 group-hover:opacity-100 transition-opacity">⋮⋮</span>
              {editingIndex === idx ? (
                <textarea
                  value={editValue}
                  onChange={(e) => setEditValue(e.target.value)}
                  onBlur={saveEdit}
                  onKeyDown={(e) => e.key === 'Enter' && (e.metaKey || e.ctrlKey) && saveEdit()}
                  className="flex-1 bg-transparent border border-white/10 rounded-lg px-2 py-1 text-sm text-white/90 focus:outline-none focus:ring-1 focus:ring-white/20 resize-none"
                  rows={2}
                  autoFocus
                />
              ) : (
                <div className="flex-1 text-white/70 leading-relaxed" onDoubleClick={() => startEdit(idx)}>{msg}</div>
              )}
              <button
                onClick={() => removeItem(idx)}
                title="Remove"
                className="text-white/0 group-hover:text-white/30 hover:!text-rose-400 transition-all text-xs"
              >
                ×
              </button>
            </div>
          ))
        )}
      </div>

      {/* Input area */}
      <div className="p-3 border-t border-white/5">
        <div className="flex gap-2">
          <textarea
            ref={inputRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Write message…"
            className="flex-1 bg-white/5 border-0 rounded-xl px-4 py-3 text-sm text-white placeholder-white/30 resize-none focus:outline-none focus:ring-1 focus:ring-white/20 transition-all leading-relaxed"
            rows={2}
          />
          <button
            onClick={addToQueue}
            disabled={!input.trim()}
            title="Enqueue (Enter)"
            className="w-11 bg-white/10 hover:bg-white/20 disabled:bg-white/5 disabled:text-white/20 text-white/80 rounded-xl text-sm font-medium transition-all flex items-center justify-center"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeWidth="2" d="M4 12h16M12 4v16"/></svg>
          </button>
        </div>
        <div className="mt-2 px-1 text-[10px] text-white/25 font-light tracking-wide">
          Enter: enqueue · Shift+Enter: newline
        </div>
      </div>
    </div>
  )
}
