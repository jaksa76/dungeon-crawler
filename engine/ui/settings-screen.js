// Settings, and the save and load screens it leads to, drawn in the 320x180 panel.
//
//   createSettingsScreens({ kit, saves, sound, debug, say, toast, go, fullscreen, reload, close, mainMenu, controls, canRebind })
//     -> { settings, saves(mode) }  screens ({ kind, title, draw() })
//
// sound: ui/sound.js, for Sound: on/off and the music and effects volumes, or null to hide them.
// saves: { max, current(), list() -> [{ slot, savedAt, label }], save(slot) -> bool, load(slot) -> Promise<bool> }, or null to hide
// Save and Load. `go`: { settings(), help(), saves(mode), keys() } opens another screen. `close()` closes the menu. `mainMenu()`
// leaves the game for the main menu (it saves first when the game is saving), or returns { ok: false, message } to stay;
// null hides the button. It takes two presses. `canRebind()`: show Keys (go.keys()), on a desktop. `controls`: { big(), setBig(on), swipe(), setSwipe(on), shown() } for Big controls and Swipe to
// move (phone only; Big controls is hidden while swiping), or null.

import { THEME, fitText } from './canvas.js';
import { VOLUME_STEP } from './sound.js';

const stamp = time => { const d = new Date(time); return `${d.toLocaleDateString([], { day: 'numeric', month: 'short' })} ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`; };

export function createSettingsScreens({ kit, saves = null, sound = null, debug = null, say = () => {}, toast = () => {}, go, fullscreen, reload, close, mainMenu = null, controls = null, canRebind = () => false }) {
  let reloading = false, confirm = null; // confirm: { id, until } while "Overwrite?" waits for a second press

  const leaving = () => confirm?.id === 'main-menu' && confirm.until > kit.state.now;
  // A volume, in one button's room: quieter, its level, louder. A change to the effects is heard at once (music already is).
  const volume = (bus, name) => (x, y) => {
    const level = sound.volume(bus);
    const step = (dx, label, by, title) => kit.button(x + dx, y, 18, 18, label, { key: `volume:${bus}:${label}`, title, disabled: level + by < 0 || level + by > 100,
      tap: () => { sound.setVolume(bus, sound.volume(bus) + by); if (bus === 'effects') sound.effect('pickup'); } });
    kit.frame(x + 18, y, 110, 18);
    kit.text(`${name} ${level}%`, x + 73, y + 6, THEME.text, { align: 'center' });
    step(0, '-', -VOLUME_STEP, `${name} quieter`);
    step(128, '+', VOLUME_STEP, `${name} louder`);
  };
  const settings = {
    kind: 'settings', title: 'Settings',
    draw() {
      const items = [
        saves && ['Save', () => go.saves('save')], saves && ['Load', () => go.saves('load')],
        ['Help', () => go.help()],
        sound && [`Sound: ${sound.muted ? 'off' : 'on'}`, () => sound.setMuted(!sound.muted)],
        sound && Object.assign(volume('music', 'Music'), { newRow: true }), sound && volume('effects', 'Effects'), // side by side
        ['Full screen', () => fullscreen()],
        canRebind() && ['Keys', () => go.keys()],
        controls?.shown() && [`Swipe to move: ${controls.swipe() ? 'on' : 'off'}`, () => controls.setSwipe(!controls.swipe())],
        controls?.shown() && !controls.swipe() && [`Big controls: ${controls.big() ? 'on' : 'off'}`, () => controls.setBig(!controls.big())],
        [reloading ? 'Refreshing game files...' : 'Reload without cache', async () => { if (reloading) return; reloading = true; await reload(); }],
        debug && [`Slot outlines: ${debug.get() ? 'on' : 'off'}`, () => debug.set(!debug.get())],
        mainMenu && [leaving() ? (saves ? 'Save and leave?' : 'Leave unsaved?') : 'Main menu', () => {
          if (!leaving()) { confirm = { id: 'main-menu', until: kit.state.now + 3000 }; return; }
          confirm = null;
          const left = mainMenu();
          if (left && !left.ok) toast(left.message); // the log is hidden while the menu is open
        }, leaving()],
      ].filter(Boolean);
      let i = 0; // the next free cell, two to a row
      for (const item of items) {
        if (item.newRow) i += i % 2;
        const x = 10 + (i % 2) * 154, y = 26 + (i >> 1) * 22;
        i++;
        if (typeof item === 'function') { item(x, y); continue; } // draws itself (a volume)
        const [label, tap, primary = false] = item;
        kit.button(x, y, 146, 18, label, { tap, primary });
      }
    },
  };

  // The save screen and the load screen: one row per slot. Saving over a slot takes two presses; loading returns to that
  // save and closes the screen.
  const screenFor = mode => ({
    kind: mode, title: mode === 'save' ? 'Save game' : 'Load game',
    draw() {
      const saving = mode === 'save', existing = new Map(saves.list().map(s => [s.slot, s]));
      let row = 0;
      for (let n = 1; n <= saves.max; n++) {
        const id = `slot-${n}`, entry = existing.get(id);
        if (!saving && !entry) continue; // nothing to load from an empty slot
        const y = 24 + row++ * 27, asking = confirm?.id === id && confirm.until > kit.state.now;
        kit.frame(10, y, 300, 24, { edge: id === saves.current() ? THEME.select : THEME.wellEdge });
        kit.text(fitText(entry ? `${n}. ${entry.label}` : `${n}. Empty`, 190), 15, y + 4, entry ? THEME.text : THEME.dim);
        if (entry) kit.text(stamp(entry.savedAt), 15, y + 13, THEME.dim);
        kit.button(244, y + 3, 62, 18, saving ? (asking ? 'Overwrite?' : 'Save') : 'Load', { primary: asking, tap: async () => {
          if (saving) {
            if (entry && !asking) { confirm = { id, until: kit.state.now + 3000 }; return; }
            confirm = null;
            const ok = saves.save(id), text = ok ? 'Game saved.' : 'Your progress could not be saved.';
            say(text); toast(text);
          } else { close(); if (await saves.load(id)) say('Game loaded.'); }
        } });
      }
      if (row === 0) kit.text('There are no saved games yet. Use Save to make one.', 15, 28, THEME.dim);
      kit.button(5, 158, 100, 17, 'Back to settings', { tap: () => go.settings() });
    },
  });
  return { settings, saves: screenFor };
}
