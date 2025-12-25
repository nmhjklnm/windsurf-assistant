import { exec } from 'child_process';
import { promisify } from 'util';
import * as path from 'path';

const execAsync = promisify(exec);

export async function sendMessageToWindsurf(message: string, windowTitle: string = ''): Promise<boolean> {
  try {
    console.log(`📤 Sending to window "${windowTitle || 'first'}":`, message);
    
    const monitorDir = path.join(__dirname, '../../automation');
    const messageArg = `b64:${Buffer.from(message, 'utf8').toString('base64')}`;
    const titleArg = windowTitle ? `'${windowTitle}'` : '';

    const { stdout } = await execAsync(
      `uv run python send_message.py '${messageArg}' ${titleArg}`,
      { cwd: monitorDir, timeout: 10000 }
    );
    
    if (stdout.trim() === 'OK') {
      console.log('✅ Message sent');
      return true;
    } else {
      console.error('❌ Failed:', stdout);
      return false;
    }
  } catch (error) {
    console.error('❌ Failed to send message:', error);
    return false;
  }
}

export async function listWindsurfWindows(): Promise<Array<{index: number, title: string, id: number}>> {
  try {
    const monitorDir = path.join(__dirname, '../../automation');
    const { stdout } = await execAsync(`uv run python list_windows.py`, { cwd: monitorDir, timeout: 5000 });
    const windows = JSON.parse(stdout);
    return windows.map((w: {index: number, title: string, id: number}) => ({ index: w.index, title: w.title, id: w.id }));
  } catch {
    return [];
  }
}

