#!/usr/bin/env python3
"""Send a message to Windsurf chat input"""
import subprocess
import sys
import time
import base64
from ApplicationServices import AXUIElementCreateApplication, AXUIElementCopyAttributeValue, AXUIElementSetAttributeValue
from CoreFoundation import CFArrayGetCount, CFArrayGetValueAtIndex

def get_attr(elem, attr):
    err, val = AXUIElementCopyAttributeValue(elem, attr, None)
    return val if err == 0 else None

def get_pid():
    for name in ["Windsurf", "Electron"]:
        result = subprocess.run(
            ["osascript", "-e", f'tell application "System Events" to get unix id of (processes whose name is "{name}")'],
            capture_output=True, text=True
        )
        if result.stdout.strip() and result.returncode == 0:
            return int(result.stdout.strip().split(",")[0])
    return None

def find_input_and_button(elem, depth=0, max_depth=35, found_mic=[False], results=None):
    """Find the chat input text area and send button"""
    if results is None:
        results = {'text_area': None, 'send_btn': None}
    
    if depth > max_depth:
        return results['text_area'], results['send_btn']
    
    role = get_attr(elem, 'AXRole') or ''
    
    # Look for the send button (after mic button)
    if role == 'AXButton':
        title = get_attr(elem, 'AXTitle') or ''
        desc = get_attr(elem, 'AXDescription') or ''
        if 'Microphone' in title or 'Microphone' in desc:
            found_mic[0] = True
        elif found_mic[0] and not title and not desc:
            dom = get_attr(elem, 'AXDOMClassList')
            if dom and 'rounded-full' in str(dom):
                results['send_btn'] = elem
    
    # Look for text area with specific DOM class
    if role == 'AXTextArea':
        dom = get_attr(elem, 'AXDOMClassList')
        if dom and 'min-h-' in str(dom):
            results['text_area'] = elem
    
    children = get_attr(elem, 'AXChildren')
    if children:
        for i in range(min(CFArrayGetCount(children), 100)):
            child = CFArrayGetValueAtIndex(children, i)
            find_input_and_button(child, depth + 1, max_depth, found_mic, results)
    
    return results['text_area'], results['send_btn']

def get_clipboard():
    """Get current clipboard content"""
    from AppKit import NSPasteboard, NSStringPboardType
    pb = NSPasteboard.generalPasteboard()
    return pb.stringForType_(NSStringPboardType)

def set_clipboard(text):
    """Set clipboard using PyObjC (faster than subprocess)"""
    from AppKit import NSPasteboard, NSStringPboardType
    pb = NSPasteboard.generalPasteboard()
    pb.clearContents()
    pb.setString_forType_(text, NSStringPboardType)

def send_key(pid, keycode, cmd=False):
    """Send a single key event to process"""
    from Quartz import CGEventCreateKeyboardEvent, CGEventPostToPid, CGEventSetFlags, kCGEventFlagMaskCommand
    event_down = CGEventCreateKeyboardEvent(None, keycode, True)
    event_up = CGEventCreateKeyboardEvent(None, keycode, False)
    if cmd:
        CGEventSetFlags(event_down, kCGEventFlagMaskCommand)
    CGEventPostToPid(pid, event_down)
    CGEventPostToPid(pid, event_up)

def find_window_by_title(wins, title_prefix):
    """Find window by project name (first part before ' — ')"""
    # Extract just project name from title like "sui — monitor.ts"
    project_name = title_prefix.split(' — ')[0] if ' — ' in title_prefix else title_prefix
    
    count = CFArrayGetCount(wins)
    for i in range(count):
        win = CFArrayGetValueAtIndex(wins, i)
        win_title = get_attr(win, 'AXTitle') or ''
        win_project = win_title.split(' — ')[0] if ' — ' in win_title else win_title
        if win_project == project_name:
            return win
    return None

def send_message(message, window_title=None):
    """Send message using CGEventPostToPid (optimized, no focus stealing)"""
    pid = get_pid()
    if not pid:
        print("ERROR: Windsurf not found")
        return False
    
    app = AXUIElementCreateApplication(pid)
    windows = get_attr(app, 'AXWindows')
    if not windows:
        print("ERROR: No windows")
        return False
    
    # Find target window by title or use first
    if window_title:
        window = find_window_by_title(windows, window_title)
        if not window:
            print(f"ERROR: Window not found: {window_title}")
            return False
    else:
        if CFArrayGetCount(windows) == 0:
            print("ERROR: No windows")
            return False
        window = CFArrayGetValueAtIndex(windows, 0)
    
    text_area, _ = find_input_and_button(window, found_mic=[False])
    
    if not text_area:
        print("ERROR: Input not found")
        return False
    
    # Save original clipboard
    original_clipboard = get_clipboard()
    
    # Focus input (AX API)
    AXUIElementSetAttributeValue(text_area, 'AXFocused', True)
    time.sleep(0.05)
    
    # Set clipboard
    set_clipboard(message)
    time.sleep(0.02)
    
    # Cmd+V paste
    send_key(pid, 9, cmd=True)  # 'v' = keycode 9
    time.sleep(0.1)  # Wait for paste to complete
    
    # Send with Cmd+Enter
    send_key(pid, 36, cmd=True)  # Return = keycode 36
    
    # Restore original clipboard
    if original_clipboard:
        time.sleep(0.05)
        set_clipboard(original_clipboard)
    
    print("OK")
    return True

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: send_message.py <message> [window_title_prefix]")
        sys.exit(1)
    
    message = sys.argv[1]
    if message.startswith('b64:'):
        message = base64.b64decode(message[4:].encode('ascii')).decode('utf-8', errors='replace')
    window_title = sys.argv[2] if len(sys.argv) > 2 else None
    
    try:
        send_message(message, window_title)
    except Exception as e:
        print(f"ERROR: {e}")
        sys.exit(1)
