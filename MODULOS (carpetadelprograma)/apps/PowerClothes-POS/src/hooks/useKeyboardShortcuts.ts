import { useEffect } from 'react';

type KeyHandler = (e: KeyboardEvent) => void;

interface ShortcutMap {
  [key: string]: KeyHandler;
}

export function useKeyboardShortcuts(shortcuts: ShortcutMap) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Create a string representation of the key event to match against the map
      let keyStr = '';
      if (e.ctrlKey) keyStr += 'Ctrl+';
      if (e.altKey) keyStr += 'Alt+';
      if (e.shiftKey) keyStr += 'Shift+';
      
      // Use event.key directly or handle special keys
      if (e.key === ' ') {
        keyStr += 'Space';
      } else {
        keyStr += e.key;
      }

      // Check if we have an exact match first (e.g. 'Ctrl+S', 'F2', 'Escape')
      let handler = shortcuts[keyStr];

      // If no exact match with modifiers, try just the key (if no modifiers were pressed)
      if (!handler && !e.ctrlKey && !e.altKey && !e.shiftKey) {
        handler = shortcuts[e.key];
      }

      if (handler) {
        e.preventDefault();
        handler(e);
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [shortcuts]);
}
