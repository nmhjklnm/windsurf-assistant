import { exec } from 'child_process';
import { EventEmitter } from 'events';
import * as path from 'path';
import { promisify } from 'util';

const execAsync = promisify(exec);

export type WindsurfState = 'generating' | 'idle' | 'unknown';

export class WindsurfMonitor extends EventEmitter {
  private intervalId: NodeJS.Timeout | null = null;
  private state: WindsurfState = 'unknown';
  private wasGenerating = false;
  private generatingStartTime: number | null = null;
  private disabledStartTime: number | null = null;
  private pendingComplete = false;
  
  private readonly CHECK_INTERVAL = 800; // ms
  private readonly MIN_GENERATING_TIME = 2000; // ms
  private readonly DEBOUNCE_TIME = 1000; // ms - optimized for faster response

  start() {
    console.log('🚀 Windsurf Monitor Started');
    // Delay first check to avoid AX API conflict on startup
    setTimeout(() => {
      console.log('🔍 Starting monitor checks...');
      this.check();
      this.intervalId = setInterval(() => this.check(), this.CHECK_INTERVAL);
    }, 1500);
  }

  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    console.log('👋 Monitor stopped');
  }

  getState(): WindsurfState {
    return this.state;
  }

  private checkInProgress = false;

  private async check() {
    // Prevent overlapping checks
    if (this.checkInProgress) return;
    this.checkInProgress = true;
    
    try {
      const generating = await this.isGenerating();
      
      // If can't detect state (null), keep previous state but don't trigger complete
      if (generating === null) {
        return;
      }
      
      // Update state on first valid detection
      if (this.state === 'unknown') {
        this.state = generating ? 'generating' : 'idle';
        this.emit('stateChange', this.state);
        console.log('📡 Initial state:', this.state);
      }
    
      if (generating) {
        if (!this.wasGenerating) {
          if (!this.pendingComplete) {
            this.generatingStartTime = Date.now();
            this.state = 'generating';
            this.emit('stateChange', this.state);
            console.log('⏳ Generating detected...');
          } else {
            this.generatingStartTime = Date.now();
            console.log('   (user typing detected, resetting timer)');
          }
        }
        this.pendingComplete = false;
        this.disabledStartTime = null;
      } else {
        if (this.wasGenerating) {
          if (this.generatingStartTime) {
            const duration = Date.now() - this.generatingStartTime;
            if (duration >= this.MIN_GENERATING_TIME) {
              this.disabledStartTime = Date.now();
              this.pendingComplete = true;
            } else {
              console.log(`   (ignored: only ${(duration/1000).toFixed(1)}s)`);
            }
          }
          this.generatingStartTime = null;
        }
        
        if (this.pendingComplete && this.disabledStartTime) {
          if (Date.now() - this.disabledStartTime >= this.DEBOUNCE_TIME) {
            this.state = 'idle';
            this.emit('stateChange', this.state);
            this.emit('complete');
            console.log('🎉 Response complete!');
            this.pendingComplete = false;
            this.disabledStartTime = null;
          }
        }
      }
      
      this.wasGenerating = generating;
    } finally {
      this.checkInProgress = false;
    }
  }

  private windowId = 0;

  setWindowId(id: number) {
    this.windowId = id;
  }

  // Returns: true=generating, false=idle, null=unknown (can't detect)
  private async isGenerating(): Promise<boolean | null> {
    try {
      const monitorDir = path.join(__dirname, '../../automation');
      const idArg = this.windowId ? `${this.windowId}` : '';
      const cmd = `uv run python check_state.py ${idArg}`;
      const { stdout, stderr } = await execAsync(cmd, { timeout: 5000, cwd: monitorDir });
      const result = stdout.trim();
      if (stderr) console.log('⚠️ check_state stderr:', stderr);
      if (result === '1') return true;   // generating
      if (result === '0') return false;  // idle
      console.log('⚠️ check_state returned:', result);
      return null;  // -1 or unknown
    } catch (error) {
      console.error('❌ check_state error:', error);
      return null;  // error = unknown
    }
  }
}
