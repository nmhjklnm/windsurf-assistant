#!/usr/bin/env python3
"""Quick check if Windsurf is generating - outputs 1, 0, or -1"""
import subprocess
import sys
from ApplicationServices import AXUIElementCreateApplication, AXUIElementCopyAttributeValue
from CoreFoundation import CFArrayGetCount, CFArrayGetValueAtIndex

def get_attr(elem, attr):
    err, val = AXUIElementCopyAttributeValue(elem, attr, None)
    return val if err == 0 else None

def find_btn(elem, depth=0, found_mic=[False]):
    if depth > 30: return None
    role = get_attr(elem, 'AXRole') or ''
    if role == 'AXButton':
        title = get_attr(elem, 'AXTitle') or ''
        desc = get_attr(elem, 'AXDescription') or ''
        if 'Microphone' in title or 'Microphone' in desc:
            found_mic[0] = True
            return None
        if found_mic[0] and not title and not desc:
            dom = get_attr(elem, 'AXDOMClassList')
            if dom and 'rounded-full' in str(dom):
                return elem
    children = get_attr(elem, 'AXChildren')
    if children:
        for i in range(min(CFArrayGetCount(children), 100)):
            r = find_btn(CFArrayGetValueAtIndex(children, i), depth+1, found_mic)
            if r: return r
    return None

def get_pid():
    for n in ['Windsurf', 'Electron']:
        r = subprocess.run(['osascript', '-e', f'tell application "System Events" to get unix id of (processes whose name is "{n}")'], capture_output=True, text=True)
        if r.stdout.strip() and r.returncode == 0:
            return int(r.stdout.strip().split(',')[0])
    return None

def find_window_by_id(window_id):
    """Find window by CGWindowID using Quartz"""
    from Quartz import CGWindowListCopyWindowInfo, kCGWindowListOptionAll, kCGNullWindowID
    
    all_windows = CGWindowListCopyWindowInfo(kCGWindowListOptionAll, kCGNullWindowID)
    
    for win in all_windows:
        owner = win.get('kCGWindowOwnerName', '')
        if owner == 'Windsurf':
            win_id = win.get('kCGWindowNumber', 0)
            if win_id == window_id:
                # Found the window, now get its AX element
                title = win.get('kCGWindowName', '')
                return title
    return None

# Usage: check_state.py [window_id]
# If no arg, check first window
window_id = int(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1].isdigit() else None

# Output: 1=generating, 0=idle, -1=unknown (can't detect)
pid = get_pid()
if not pid:
    print('-1')
    sys.exit(0)

app = AXUIElementCreateApplication(pid)
wins = get_attr(app, 'AXWindows')
if not wins:
    print('-1')
    sys.exit(0)

# Find target window by ID (prefer AXWindowNumber to avoid title drift)
target_win = None

def find_ax_window_by_id(ax_wins, target_id):
    count = CFArrayGetCount(ax_wins)
    for i in range(count):
        win = CFArrayGetValueAtIndex(ax_wins, i)
        win_num = get_attr(win, 'AXWindowNumber')
        if win_num == target_id:
            return win
    return None

if window_id:
    target_win = find_ax_window_by_id(wins, window_id)
    # If not found (e.g., stale list), refresh AX windows and try again
    if not target_win:
        wins = get_attr(app, 'AXWindows')
        if wins:
            target_win = find_ax_window_by_id(wins, window_id)

    # If still not found, use title lookup as a fallback (no activation)
    if not target_win:
        target_title = find_window_by_id(window_id)
        if target_title:
            count = CFArrayGetCount(wins)
            for i in range(count):
                win = CFArrayGetValueAtIndex(wins, i)
                win_title = get_attr(win, 'AXTitle') or ''
                if win_title == target_title:
                    target_win = win
                    break
else:
    # No ID specified, use first window
    if CFArrayGetCount(wins) > 0:
        target_win = CFArrayGetValueAtIndex(wins, 0)

if not target_win:
    print('no target window', file=sys.stderr)
    print('-1')
    sys.exit(0)

def raise_window(win):
    """Briefly raise window to make UI elements accessible"""
    from ApplicationServices import AXUIElementPerformAction
    AXUIElementPerformAction(win, 'AXRaise')

btn = find_btn(target_win, found_mic=[False])

# If button not found, try raising window first (needed when app is in background)
if not btn:
    raise_window(target_win)
    import time
    time.sleep(0.1)  # Brief wait for UI to update
    btn = find_btn(target_win, found_mic=[False])

if btn:
    dom = get_attr(btn, 'AXDOMClassList')
    if dom and 'cursor-pointer' in str(dom) and 'cursor-not-allowed' not in str(dom):
        print('1')  # generating
    else:
        print('0')  # idle
else:
    print('no btn found', file=sys.stderr)
    print('-1')
