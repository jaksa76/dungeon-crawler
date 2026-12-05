// Fades between screens, so the game never jumps from one picture to the next. Presentation only: whatever changes, changes
// at once; the fade keeps a copy of the canvas as it was and draws it over the new picture while it goes away.
//
//   const fade = createFade(canvas)
//   fade.cut(kind)   call before the new picture is drawn (the canvas still holds the old one):
//                      'cross'  the old picture dissolves into the new one        input stays live
//                      'slow'   the same, longer (story moments, the defeat)      input stays live
//                      'black'  down to black, then up on the new one (levels)    `dark`: input is held
//   fade.hold()      keep showing the old picture (`dark`) until cut('black') takes it away
//   fade.out(then)   down to black and stay there, then call `then` (leaving the page)
//   fade.draw(g)     last thing in every frame, over everything
//   fade.clear()     drop it
//
// `kind` is the fade running (or null) and `dark` whether the game should ignore input. A fade starts counting at its first
// drawn frame, so a slow frame does not swallow it. A cross fade never replaces a dark one. See docs/engine/ui.md.

export const FADE_MS = { cross: 150, slow: 350, black: 360, out: 180 };

export function createFade(canvas, { clock = () => performance.now(), makeCanvas = () => document.createElement('canvas') } = {}) {
  let shot = null; // the picture being left
  let kind = null, t0 = null;

  const progress = () => (t0 === null ? 0 : Math.min(1, Math.max(0, (clock() - t0) / FADE_MS[kind])));
  // `out` stays black once there (until the page is gone); `hold` waits to be cut.
  const dark = () => kind === 'hold' || kind === 'out' || (kind === 'black' && progress() < 1);
  const clear = () => { kind = null; t0 = null; };

  // Keep what is on the canvas now (on black: before the first frame the canvas is empty).
  function take() {
    shot ??= makeCanvas();
    shot.width = canvas.width; shot.height = canvas.height;
    const g = shot.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, shot.width, shot.height);
    g.drawImage(canvas, 0, 0);
  }
  const start = next => { kind = next; t0 = null; };

  return {
    get kind() { return kind; },
    get dark() { return dark(); },
    cut(next) {
      if (kind === 'out' || (next !== 'black' && dark())) return;
      if (kind !== 'hold') take();
      start(next);
    },
    hold() {
      if (kind === 'out' || kind === 'hold') return;
      take(); start('hold');
    },
    out(then) {
      start('out');
      setTimeout(then, FADE_MS.out); // a timer, not a frame: a hidden page must still leave
    },
    draw(g) {
      if (!kind) return;
      // The canvas changed size (another layout): the old picture no longer fits.
      if (kind !== 'out' && (shot.width !== canvas.width || shot.height !== canvas.height)) { clear(); return; }
      if (kind !== 'hold') t0 ??= clock();
      const k = kind === 'hold' ? 0 : progress();
      if (k >= 1 && kind !== 'out') { clear(); return; }
      g.save();
      const black = alpha => { g.globalAlpha = alpha; g.fillStyle = '#000'; g.fillRect(0, 0, canvas.width, canvas.height); };
      if (kind === 'out') black(k);
      else if (kind === 'black') {
        if (k < 0.5) { g.drawImage(shot, 0, 0); black(2 * k); }
        else black(2 - 2 * k);
      } else { g.globalAlpha = 1 - k; g.drawImage(shot, 0, 0); }
      g.restore();
    },
    clear,
  };
}
