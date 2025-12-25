#!/usr/bin/env python3
"""List all Windsurf windows with their indices, titles, and CGWindowIDs"""
import json
from Quartz import CGWindowListCopyWindowInfo, kCGWindowListOptionAll, kCGNullWindowID

def list_windows():
    # Get all windows using Quartz
    all_windows = CGWindowListCopyWindowInfo(kCGWindowListOptionAll, kCGNullWindowID)
    
    result = []
    index = 0
    
    for win in all_windows:
        owner = win.get('kCGWindowOwnerName', '')
        if owner == 'Windsurf':
            win_id = win.get('kCGWindowNumber', 0)
            title = win.get('kCGWindowName', '')
            # Only include windows with titles (actual editor windows)
            if title:
                result.append({
                    'index': index,
                    'title': str(title),
                    'id': win_id
                })
                index += 1
    
    return result

if __name__ == "__main__":
    windows = list_windows()
    print(json.dumps(windows))
