/**
 * LG Magic Remote & webOS DOM key normalizer.
 * Handles webOS TV 25 keyCodes (Back 461, media keys, color buttons, menu/info)
 * plus standard keyboard equivalents for simulator/desktop testing.
 */

export type RemoteAction =
  | 'UP'
  | 'DOWN'
  | 'LEFT'
  | 'RIGHT'
  | 'OK'
  | 'BACK'
  | 'PLAY'
  | 'PAUSE'
  | 'PLAY_PAUSE'
  | 'STOP'
  | 'REWIND'
  | 'FAST_FORWARD'
  | 'CH_UP'
  | 'CH_DOWN'
  | 'RED'
  | 'GREEN'
  | 'YELLOW'
  | 'BLUE'
  | 'MENU'
  | 'INFO';

export const WEBOS_KEYCODES = {
  LEFT: 37,
  UP: 38,
  RIGHT: 39,
  DOWN: 40,
  OK: 13,
  BACK: 461,
  ESCAPE: 27,
  PLAY: 415,
  PAUSE: 19,
  PLAY_PAUSE: 10252,
  STOP: 413,
  REWIND: 412,
  FAST_FORWARD: 417,
  CH_UP: 427,
  CH_DOWN: 428,
  RED: 403,
  GREEN: 404,
  YELLOW: 405,
  BLUE: 406,
  INFO: 457,
  MENU: 18,
} as const;

export function mapKeyToRemoteAction(e: KeyboardEvent): RemoteAction | null {
  const code = e.keyCode || e.which;
  const key = e.key;

  // Allow native text input editing when focused inside an input/textarea (except Back/Escape/Up/Down)
  const target = e.target as HTMLElement | null;
  const isTextInput =
    target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') && !target.hasAttribute('data-readonly');

  if (code === WEBOS_KEYCODES.BACK || key === 'GoBack' || key === 'BrowserBack') {
    return 'BACK';
  }
  if (code === WEBOS_KEYCODES.ESCAPE || key === 'Escape') {
    return 'BACK';
  }
  if (key === 'Backspace' && !isTextInput) {
    return 'BACK';
  }

  if (isTextInput) {
    if (key === 'ArrowUp' || code === WEBOS_KEYCODES.UP) return 'UP';
    if (key === 'ArrowDown' || code === WEBOS_KEYCODES.DOWN) return 'DOWN';
    return null;
  }

  switch (code) {
    case WEBOS_KEYCODES.UP: return 'UP';
    case WEBOS_KEYCODES.DOWN: return 'DOWN';
    case WEBOS_KEYCODES.LEFT: return 'LEFT';
    case WEBOS_KEYCODES.RIGHT: return 'RIGHT';
    case WEBOS_KEYCODES.OK: return 'OK';
    case WEBOS_KEYCODES.PLAY: return 'PLAY';
    case WEBOS_KEYCODES.PAUSE: return 'PAUSE';
    case WEBOS_KEYCODES.PLAY_PAUSE: return 'PLAY_PAUSE';
    case WEBOS_KEYCODES.STOP: return 'STOP';
    case WEBOS_KEYCODES.REWIND: return 'REWIND';
    case WEBOS_KEYCODES.FAST_FORWARD: return 'FAST_FORWARD';
    case WEBOS_KEYCODES.CH_UP: return 'CH_UP';
    case WEBOS_KEYCODES.CH_DOWN: return 'CH_DOWN';
    case WEBOS_KEYCODES.RED: return 'RED';
    case WEBOS_KEYCODES.GREEN: return 'GREEN';
    case WEBOS_KEYCODES.YELLOW: return 'YELLOW';
    case WEBOS_KEYCODES.BLUE: return 'BLUE';
    case WEBOS_KEYCODES.INFO: return 'INFO';
  }

  switch (key) {
    case 'ArrowUp': return 'UP';
    case 'ArrowDown': return 'DOWN';
    case 'ArrowLeft': return 'LEFT';
    case 'ArrowRight': return 'RIGHT';
    case 'Enter': return 'OK';
    case ' ': return 'OK';
    case 'MediaPlay': return 'PLAY';
    case 'MediaPause': return 'PAUSE';
    case 'MediaPlayPause': return 'PLAY_PAUSE';
    case 'MediaStop': return 'STOP';
    case 'MediaRewind': return 'REWIND';
    case 'MediaFastForward': return 'FAST_FORWARD';
    case 'ContextMenu': return 'MENU';
    case 'm':
    case 'M': return 'MENU';
    case 'i':
    case 'I': return 'INFO';
    default: return null;
  }
}

/**
 * Spatial navigation helper: moves focus cleanly to the nearest visible focusable element
 * in the requested direction inside a container (or whole document).
 */
export function findNextFocusable(
  current: HTMLElement | null,
  direction: 'UP' | 'DOWN' | 'LEFT' | 'RIGHT',
  scope: ParentNode = document
): HTMLElement | null {
  const candidates = Array.from(
    scope.querySelectorAll<HTMLElement>('[data-focusable="true"]:not([disabled])')
  ).filter((el) => {
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  });

  if (candidates.length === 0) return null;
  if (!current || !candidates.includes(current)) {
    return candidates[0];
  }

  const curRect = current.getBoundingClientRect();
  const cx = curRect.left + curRect.width / 2;
  const cy = curRect.top + curRect.height / 2;

  let best: HTMLElement | null = null;
  let bestScore = Infinity;

  for (const el of candidates) {
    if (el === current) continue;
    const r = el.getBoundingClientRect();
    const tx = r.left + r.width / 2;
    const ty = r.top + r.height / 2;
    const dx = tx - cx;
    const dy = ty - cy;

    let valid = false;
    let primary = 0;
    let cross = 0;

    if (direction === 'RIGHT') {
      valid = dx > 4 && r.left >= curRect.left + 8;
      primary = Math.max(0, r.left - curRect.right) + Math.abs(dx) * 0.25;
      cross = Math.abs(dy);
    } else if (direction === 'LEFT') {
      valid = dx < -4 && r.right <= curRect.right - 8;
      primary = Math.max(0, curRect.left - r.right) + Math.abs(dx) * 0.25;
      cross = Math.abs(dy);
    } else if (direction === 'DOWN') {
      valid = dy > 6 && r.top >= curRect.top + 8;
      primary = Math.max(0, r.top - curRect.bottom) + Math.abs(dy) * 0.25;
      cross = Math.abs(dx);
    } else if (direction === 'UP') {
      valid = dy < -6 && r.bottom <= curRect.bottom - 8;
      primary = Math.max(0, curRect.top - r.bottom) + Math.abs(dy) * 0.25;
      cross = Math.abs(dx);
    }

    if (!valid) continue;

    // Slight bonus for overlapping orthogonal band (keeps rows/columns predictable)
    const overlapBonus =
      direction === 'LEFT' || direction === 'RIGHT'
        ? r.top < curRect.bottom && r.bottom > curRect.top
          ? 0.45
          : 2.2
        : r.left < curRect.right && r.right > curRect.left
          ? 0.65
          : 1.8;

    const score = primary + cross * overlapBonus;
    if (score < bestScore) {
      bestScore = score;
      best = el;
    }
  }

  return best;
}

/** Pointer shake suppression (matching nuvio-native-legacy Magic Remote UX) */
export class PointerGuard {
  private lastArrowTs = 0;
  private lastClickTs = 0;

  markArrowKey(): void {
    this.lastArrowTs = Date.now();
  }

  shouldIgnoreHover(): boolean {
    return Date.now() - this.lastArrowTs < 350;
  }

  shouldIgnoreDuplicateClick(): boolean {
    const now = Date.now();
    if (now - this.lastClickTs < 150) return true;
    this.lastClickTs = now;
    return false;
  }
}

export const pointerGuard = new PointerGuard();
