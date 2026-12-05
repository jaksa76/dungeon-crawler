// The help screen: how to play, in short sections. The text is the engine's; a game adds its own sections with
// `help: [{ title, text }]` in its campaign (shown after these, and a section with the same title replaces the engine's).
//
//   helpSections({ magic, extra, bindings })                     the sections, as data (magic: the game has spells)
//   createHelpScreen({ kit, magic, extra, bindings, back })      the screen: a scrolling page in the 320x180 panel, with a button back to settings
// The keys it names are the player's own (core/keybindings.js).

import { THEME } from './canvas.js';
import { createKeyBindings, NO_KEY } from '../core/keybindings.js';

export function helpSections({ magic = false, extra = [], bindings = createKeyBindings() } = {}) {
  const k = id => bindings.name(id); // in a sentence
  const first = id => bindings.names(id)[0] ?? NO_KEY; // in the list
  const [turnLeft, turnRight] = [bindings.keys('left'), bindings.keys('right')];
  const otherTurn = turnLeft[0] && turnLeft[1] && turnRight[0] && turnRight[1] ? ` (or ${bindings.keyName(turnLeft[1])} and ${bindings.keyName(turnRight[1])})` : '';
  const slots = bindings.actions.filter(a => a.group === 'Quick bar').map(a => first(a.id));
  const slotKeys = slots.every((name, i) => name === String(i + 1)) ? `1 - ${slots.length}` : slots.join(' ');
  const sections = [
    { title: 'Moving', text: [`On a keyboard: ${k('forward')} and ${k('back')} step forward and back, ${k('strafeLeft')} and ${k('strafeRight')} step sideways, ${k('left')} and ${k('right')}${otherTurn} turn. Settings -> Keys changes any key.`,
      'On a phone (held sideways): drag on the round stick on the left to step and strafe, and on the slider on the right to turn; hold to keep going. You can also drag across the picture: down steps forward, up steps back, left turns right and right turns left. Stepping forward into a doorway or passage takes you through it.'] },
    { title: 'Using things', text: [`Face a chest, a door or a person and press ${k('interact')} to use what is in front of you. You can also click or tap the thing itself.`,
      'Containers open as a list: take one item, or Take all. Things you drop lie on the floor of your tile: use them again to pick them up.'] },
    { title: 'Fighting', text: [`Click or tap a creature to hit it, and hold to keep swinging. With the keyboard, face it and press ${bindings.names('attack').join(' or ') || k('attack')}. How fast you swing depends on your weapon.`,
      'Creatures resist some kinds of damage and are weak to others: a mace breaks bones, a spear goes through the dead. Read the message log to learn what works.',
      'The quick bar (under the picture, or the right rail on a phone) holds what you use most: potions, a weapon, a spell. Press its key, or click or tap the slot. If you fall, you wake where the game last put you.'] },
    { title: 'The quick bar', text: ['Drag an item from the satchel, or a spell from the spell list, onto a slot, or use the Quick bar button on it. Drag a slot onto another to swap them, or away from the bar to empty it. Press and hold a slot, or right-click it, to read about it.',
      'A slot stands for the item, not for one potion: it goes grey when you have none left and works again when you find more. The first potions you pick up and the first spell you learn find a slot by themselves.'] },
    ...(magic ? [{ title: 'Magic', text: [`Scrolls and books teach spells: use one from your satchel. Press ${k('spells')} (or the star button) to see your spells, and ${k('cast')} to cast the ready one; a spell on the quick bar casts when you press its slot.`,
      'A spell costs mana and needs a moment before it can be cast again. Bolts fly down the passage you face, up to a few tiles. Fire, frost, shock, poison and holy magic each work better on some creatures than others; the colour of an item\'s glowing outline tells you its kind of magic, and the strength of the glow its power.'] }] : []),
    { title: 'Your hero', text: [`Press ${k('character')}, or click your portrait, for the character screen: your level, your attributes and what they give you. Each level earns skill points; put them into strength, vitality, intellect or agility there and press Apply.`,
      `Press ${k('inventory')} for the satchel. Drag items to move them, or onto the figure to wear them. A weapon's and armour's numbers are shown when you select it, with what wearing it would change.`] },
    { title: 'Loot and experience', text: ['Creatures you defeat give experience, and many leave something on the floor where they fell: step there and use it. Better things wait in chests and deeper in.'] },
    { title: 'Maps and notes', text: [`The map in the corner shows where you have been. Press ${k('journal')} for the journal and ${k('log')} for the message log, which keeps what has been said.`] },
    { title: 'Saving', text: ['The game saves by itself when you change level, when you leave the page and every few seconds. Open Settings for Save and Load to keep several games and go back to any of them.'] },
    { title: 'All the keys', keys: [
      [['forward', 'back', 'strafeLeft', 'strafeRight'].map(first).join(' '), 'step'],
      [`${first('left')} ${first('right')}`, 'turn'], [bindings.all('interact'), 'use'], [bindings.all('attack'), 'attack'], [slotKeys, 'quick bar'],
      [bindings.all('inventory'), 'satchel'], [bindings.all('character'), 'character'], [bindings.all('journal'), 'journal'], [bindings.all('log'), 'message log'],
      ...(magic ? [[bindings.all('cast'), 'cast the ready spell'], [bindings.all('spells'), 'spells']] : []),
      [first('help'), 'this help'], [bindings.all('fullscreen'), 'full screen'], [bindings.all('outlines'), 'slot outlines'], ['Esc', 'close a menu']] },
    ...extra,
  ];
  const seen = new Map();
  for (const s of sections) seen.set(s.title, s);
  return [...seen.values()];
}

export function createHelpScreen({ kit, magic = false, extra = [], bindings, back = null }) {
  return {
    kind: 'help', title: 'Help',
    draw() {
      const sections = helpSections({ magic, extra, bindings }); // each frame: the keys may have been changed
      kit.scroll('help', 5, 20, 310, back ? 134 : 155, width => {
        let y = 2;
        for (const section of sections) {
          kit.text(section.title, 4, y, THEME.select); y += 11;
          for (const line of [].concat(section.text ?? [])) y += kit.paragraph(line, 4, y, width - 8, THEME.text) + 3;
          for (const [key, what] of section.keys ?? []) {
            if (kit.width(key) > 60) y += kit.paragraph(key, 6, y, width - 8, THEME.select, { lineHeight: 9 }); // long names: what they do goes below
            else kit.text(key, 6, y, THEME.select);
            kit.text(what, 70, y, THEME.text); y += 9;
          }
          y += 6;
        }
        return y;
      });
      if (back) kit.button(5, 158, 100, 17, 'Back to settings', { tap: back });
    },
  };
}
