// The page's address without what starts the game somewhere specific, so opening it lands on the main menu. `new` (a fresh
// start), `slot` (which save), `level` (a level to try) and `scenario` (a state to start from) skip or change the menu;
// `seed`, `layout`, `icons`, `debug` and anything else do not, so they stay, and so does the hash. Pure: the settings
// screen's Main menu and the error screen's both use it. An address without a start parameter is returned exactly as it
// came (re-serialising could rewrite `?debug` as `?debug=`).
export const GAME_START_PARAMS = ['new', 'slot', 'level', 'scenario'];

export const hasStartParam = href => GAME_START_PARAMS.some(key => new URL(href).searchParams.has(key));

export function mainMenuUrl(href) {
  if (!hasStartParam(href)) return href;
  const url = new URL(href);
  for (const key of GAME_START_PARAMS) url.searchParams.delete(key);
  return url.href;
}
