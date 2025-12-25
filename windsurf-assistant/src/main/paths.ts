import { app } from 'electron';
import * as path from 'path';

export function getAutomationDir(): string {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, 'automation');
  }
  return path.join(__dirname, '../../automation');
}
