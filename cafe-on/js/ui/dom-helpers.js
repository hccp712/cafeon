/**
 * Safe DOM helpers (XSS-safe textContent binding), Modal, Toast, and Web Audio chime.
 */

let audioCtx = null;

/**
 * Unlock Web Audio API on user gesture (PRD B4).
 */
export function unlockAudio() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!audioCtx) audioCtx = new AudioCtx();
    if (audioCtx.state === 'suspended') audioCtx.resume();
  } catch {
    // Ignore audio errors
  }
}

/**
 * Play a gentle two-tone cafe chime when a new order arrives.
 * Returns true if played, false if blocked/unavailable (caller shows visual alert).
 */
export function playNotificationChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    if (!audioCtx) audioCtx = new AudioCtx();
    if (audioCtx.state === 'suspended') return false;

    const now = audioCtx.currentTime;
    const notes = [587.33, 880]; // D5 -> A5
    notes.forEach((freq, idx) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);
      gain.gain.setValueAtTime(0.001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.18, now + idx * 0.14 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.35);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.36);
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Create an element safely with textContent, attributes, and children.
 * Never uses innerHTML for untrusted data.
 */
export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'className') {
      node.className = v;
    } else if (k === 'text') {
      node.textContent = String(v);
    } else if (k.startsWith('on') && typeof v === 'function') {
      node.addEventListener(k.slice(2).toLowerCase(), v);
    } else if (k === 'dataset' && typeof v === 'object') {
      for (const [dk, dv] of Object.entries(v)) {
        node.dataset[dk] = String(dv);
      }
    } else if (v === true) {
      node.setAttribute(k, '');
    } else {
      node.setAttribute(k, String(v));
    }
  }
  const list = Array.isArray(children) ? children : [children];
  for (const child of list) {
    if (child === null || child === undefined || child === false) continue;
    if (typeof child === 'string' || typeof child === 'number') {
      node.appendChild(document.createTextNode(String(child)));
    } else {
      node.appendChild(child);
    }
  }
  return node;
}

export function clearNode(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
}

/**
 * Show an accessible toast message.
 */
export function showToast(message, type = 'info', durationMs = 3400) {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = el('div', { id: 'toast-container', className: 'toast-container', 'aria-live': 'polite' });
    document.body.appendChild(container);
  }
  const toast = el('div', { className: `toast toast-${type}`, text: message });
  container.appendChild(toast);
  setTimeout(() => {
    toast.remove();
  }, durationMs);
}

/**
 * Open a modal dialog with a custom content builder.
 */
export function openModal({ title, renderBody, onClose }) {
  const existing = document.getElementById('app-modal-backdrop');
  if (existing) existing.remove();

  const close = () => {
    backdrop.remove();
    if (typeof onClose === 'function') onClose();
  };

  const closeBtn = el('button', {
    type: 'button',
    className: 'btn btn-secondary btn-sm',
    'aria-label': '닫기',
    text: '닫기',
    onClick: close
  });

  const bodyWrap = el('div');
  renderBody(bodyWrap, close);

  const dialog = el('div', { className: 'modal-dialog', role: 'dialog', 'aria-modal': 'true' }, [
    el('div', { className: 'modal-header' }, [
      el('h2', { style: 'font-size: var(--text-xl); font-weight: 800;', text: title }),
      closeBtn
    ]),
    bodyWrap
  ]);

  const backdrop = el(
    'div',
    {
      id: 'app-modal-backdrop',
      className: 'modal-backdrop',
      onClick: (e) => {
        if (e.target === backdrop) close();
      }
    },
    [dialog]
  );

  document.body.appendChild(backdrop);
  closeBtn.focus();
  return close;
}
