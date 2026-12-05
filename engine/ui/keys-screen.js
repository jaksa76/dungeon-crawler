// The Keys screen, drawn in the 320x180 panel (desktop: Settings -> Keys): every action with its two keys, under headings
// in a scrolling list. A press on a key waits for the next one; Escape leaves it as it was, Delete or Backspace takes the
// key off. A key already in use is swapped. Reset to defaults takes two presses.
//
//   createKeysScreen({ kit, bindings, back })   // { kind, title, draw(), opened(), waiting, key(ev) }

import { THEME, fitText } from './canvas.js';
import { bindable, NO_KEY } from '../core/keybindings.js';

const ROW = 15, KEY_W = 76;
const HINT = 'Click a key to change it.';

export function createKeysScreen({ kit, bindings, back }) {
  let waiting = null, note = '', resetUntil = 0; // waiting: { id, index } while the next key press is wanted
  const label = id => bindings.actions.find(a => a.id === id).label;

  return {
    kind: 'keys', title: 'Keys',
    opened() { waiting = null; note = ''; resetUntil = 0; },
    get waiting() { return !!waiting; },
    // A key pressed while waiting.
    key(ev) {
      if (!waiting || ev.repeat) return;
      const { id, index } = waiting;
      if (ev.code === 'Escape') { waiting = null; note = ''; return; }
      if (ev.code === 'Delete' || ev.code === 'Backspace') { bindings.clear(id, index); waiting = null; note = ''; return; }
      if (!bindable(ev.code)) { note = 'That key cannot be used. Try another.'; return; }
      bindings.learn(ev);
      const { from, got } = bindings.assign(id, index, ev.code);
      waiting = null; note = '';
      if (from && from !== id) {
        const left = bindings.keys(from).some(Boolean);
        note = got ? `Swapped: ${label(from)} now has ${bindings.keyName(got)}.` : left ? `${label(from)} no longer uses ${bindings.keyName(ev.code)}.` : `${label(from)} has no key now.`;
      }
    },
    draw() {
      kit.scroll('keys', 5, 20, 310, 125, width => {
        let y = 1, group = null;
        for (const action of bindings.actions) {
          if (action.group !== group) { group = action.group; kit.text(group, 4, y + 2, THEME.select); y += 12; }
          kit.text(action.label, 8, y + 3, THEME.text);
          bindings.keys(action.id).forEach((code, index) => {
            const asking = waiting?.id === action.id && waiting.index === index;
            const x = width - 2 * (KEY_W + 2) + index * (KEY_W + 2);
            kit.button(x, y, KEY_W, ROW - 1, fitText(asking ? 'Press a key' : bindings.keyName(code) ?? NO_KEY, KEY_W - 2), {
              key: `bind:${action.id}:${index}`, title: `${action.label}: ${index ? 'other key' : 'key'}`, selected: asking,
              tap: () => { waiting = asking ? null : { id: action.id, index }; note = ''; resetUntil = 0; },
            });
          });
          y += ROW;
        }
        return y + 1;
      });
      kit.text(fitText(note || (waiting ? 'Esc: keep as it is. Del: no key.' : HINT), 306), 8, 148, note ? THEME.select : THEME.dim);
      kit.button(5, 158, 100, 17, 'Back to settings', { tap: () => { waiting = null; back(); } });
      const asked = resetUntil > kit.state.now;
      kit.button(195, 158, 120, 17, asked ? 'Reset all keys?' : 'Reset to defaults', { key: 'keys:reset', primary: asked, disabled: bindings.isDefault, tap: () => {
        waiting = null;
        if (!asked) { resetUntil = kit.state.now + 3000; note = ''; return; }
        resetUntil = 0; bindings.reset(); note = 'The keys are back to the defaults.';
      } });
    },
  };
}
