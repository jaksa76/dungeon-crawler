// Where the message log sits over the bottom of the scene, and the line above it where the hero's own floating numbers
// (damage taken, a heal, a blow that missed) start, so the two never overlap. Shared by core/game.js and its test.
export const LOG_LINES = 4, LOG_PAD = 2;
export const FLOAT_RISE = 14; // a floating number rises this many pixels over its life

export const logPitch = fontH => fontH + 1;

// The y (view pixels) of the top of log line `i` of `count` shown (the newest is the last, at the bottom), `fontH` tall.
export const logLineY = (viewH, fontH, i, count) => viewH - LOG_PAD - 1 - (count - i) * logPitch(fontH);

// The top of the topmost line of a full log.
export const logTop = (viewH, fontH) => logLineY(viewH, fontH, 0, LOG_LINES);

// The y where a number over the hero starts: its bottom two pixels above the full log (room for both outlines). It rises from there.
export const heroFloatY = (viewH, fontH) => logTop(viewH, fontH) - 2 - fontH;
