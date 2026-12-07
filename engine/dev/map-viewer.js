// The map viewer: every level of a campaign as a top-down map, drawn from the level the engine resolves (so generated levels
// work like hand-written ones), with the ids of what stands on a tile shown on hover and a click on a floor tile starting the
// game there (the ?scenario= parameter, engine/sim/scenario.js). A dev tool on a plain page, not part of the game: nothing
// in the game loads it and it never saves. A campaign's page calls it through engine/index.js; see docs/engine/map-viewer.md.
import { mergeContent } from '../content/catalog.js';
import { engineContent } from '../content/index.js';
import { campaignMaps, hoverInfo, startScenario, sideVector, dirVector, LAYERS } from './level-map.js';

const COLORS = { entities: '#e0b050', doors: '#c07040', traps: '#e04040', triggers: '#40c0d0', exits: '#60e060', monsters: '#e060c0', start: '#ffffff' };
const NAMES = { entities: 'props and NPCs', doors: 'doors', traps: 'traps', triggers: 'triggers', exits: 'exits', monsters: 'monsters', start: 'start' };
const TOOLTIP_LINES = 28;

// One colour per kind of wall of the level, spread around the colour wheel in order of first appearance.
const wallKey = tile => tile.building ?? tile.char;
const wallColors = map => {
  const kinds = [...new Set(map.tiles.flat().filter(t => t.kind === 'wall').map(wallKey))];
  return new Map(kinds.map((kind, i) => [kind, `hsl(${(i * 137) % 360} 35% ${i % 2 ? 46 : 34}%)`]));
};

const css = `
  body { margin: 0; background: #14111a; color: #cfc6dd; font: 13px/1.4 monospace; }
  header { display: flex; flex-wrap: wrap; gap: 6px 16px; align-items: center; padding: 8px 12px; background: #1d1826; position: sticky; top: 0; z-index: 2; }
  header label { white-space: nowrap; } header select, header button { font: inherit; background: #2a2433; color: inherit; border: 1px solid #4a4058; padding: 2px 6px; }
  .swatch { display: inline-block; width: 10px; height: 10px; margin-right: 3px; vertical-align: baseline; }
  #info, #walls, #msg { padding: 4px 12px; color: #8f85a3; }
  #scroll { overflow: auto; padding: 12px; } canvas { display: block; background: #0b090e; }
  #msg { color: #e8b0a0; } #msg:empty { display: none; }
  #tip { position: fixed; display: none; pointer-events: none; z-index: 3; background: #000d; border: 1px solid #6f6684; padding: 4px 8px; white-space: pre; max-width: 460px; max-height: calc(100vh - 16px); overflow: hidden; }
  #tip b { color: #fff; }
`;

// Open the viewer in `root` (default: the page body). `campaign`: what a game page passes to startGame. `play`: the URL of the
// game page that ?scenario= is added to (default: the page's own folder). Returns { maps, show(id), ... } for tests and the console.
export async function mapViewer({ campaign, root = document.body, play = './' }) {
  const books = mergeContent(engineContent, ...[campaign.content ?? []].flat());
  const maps = campaignMaps(campaign, books);
  const milestones = typeof campaign.devTools === 'function' ? (await campaign.devTools()).milestones ?? [] : [];
  document.title = `${campaign.title ?? 'Campaign'}: level maps`;
  const style = document.createElement('style'); style.textContent = css; document.head.append(style);
  root.innerHTML = `<header>
    <label>Level <select id="level"></select></label>
    <label>Start from <select id="from"><option value="">a new game</option></select></label>
    <label>Zoom <button id="zoom-out" title="smaller">-</button> <button id="zoom-in" title="larger">+</button> <button id="zoom-fit">fit</button></label>
    <span id="layers"></span>
  </header><div id="info"></div><div id="walls"></div><div id="msg" role="status"></div><div id="scroll"><canvas id="map"></canvas></div><div id="tip"></div>`;
  const $ = id => root.querySelector(`#${id}`), canvas = $('map'), g = canvas.getContext('2d'), tip = $('tip');
  for (const id of Object.keys(maps)) $('level').append(new Option(maps[id].error ? `${id} (does not load: ${maps[id].error.slice(0, 80)})` : `${maps[id].name} (${id})`, id));
  for (const m of milestones) $('from').append(new Option(m.name ? `${m.id}: ${m.name}` : m.id, m.id));
  const layers = new Set(LAYERS);
  $('layers').innerHTML = LAYERS.map(layer => `<label><input type="checkbox" data-layer="${layer}" checked><span class="swatch" style="background:${COLORS[layer]}"></span>${NAMES[layer]}</label>`).join(' ');
  let map = null, cell = 24, colors = new Map(), fitted = true;
  const say = text => { $('msg').textContent = text; };

  function draw() {
    const ratio = window.devicePixelRatio || 1, w = map.width * cell, h = map.height * cell;
    canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio);
    canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    for (const row of map.tiles) for (const tile of row) {
      g.fillStyle = tile.kind === 'wall' ? colors.get(wallKey(tile)) : '#2b2536';
      g.fillRect(tile.x * cell, tile.z * cell, cell, cell);
      if (cell >= 12) { g.strokeStyle = '#0006'; g.strokeRect(tile.x * cell + .5, tile.z * cell + .5, cell - 1, cell - 1); }
    }
    const t = Math.max(3, Math.round(cell / 6));
    for (const layer of LAYERS) if (layers.has(layer)) for (const thing of map.things.filter(th => th.layer === layer)) {
      const x = thing.x * cell, z = thing.z * cell, cx = x + cell / 2, cz = z + cell / 2, r = cell * .3;
      g.fillStyle = g.strokeStyle = COLORS[layer]; g.lineWidth = 2;
      if (layer === 'entities' || (layer === 'triggers' && thing.side)) {
        const [dx, dz] = sideVector(thing.side), bar = layer === 'entities' ? [cell * .5, t] : [cell * .4, t - 1];
        const w = dx ? bar[1] : bar[0], h = dx ? bar[0] : bar[1];
        g.fillRect(cx + dx * (cell / 2 - bar[1] / 2) - w / 2, cz + dz * (cell / 2 - bar[1] / 2) - h / 2, w, h);
      } else if (layer === 'doors') g.strokeRect(x + cell * .2, z + cell * .2, cell * .6, cell * .6);
      else if (layer === 'traps') { g.beginPath(); g.moveTo(cx, cz - r); g.lineTo(cx + r, cz + r); g.lineTo(cx - r, cz + r); g.closePath(); g.fill(); }
      else if (layer === 'triggers') { g.beginPath(); g.moveTo(cx, cz - r); g.lineTo(cx + r, cz); g.lineTo(cx, cz + r); g.lineTo(cx - r, cz); g.closePath(); g.stroke(); }
      else if (layer === 'monsters') {
        const [dx, dz] = dirVector(thing.dir);
        g.beginPath(); g.arc(cx, cz, r, 0, 7); g.fill();
        g.beginPath(); g.moveTo(cx, cz); g.lineTo(cx + dx * cell * .45, cz + dz * cell * .45); g.strokeStyle = '#000'; g.stroke();
      } else if (layer === 'exits') {
        const dir = thing.dir, [dx, dz] = dirVector(dir), tip = cell * .45;
        if (!(dx || dz)) { g.beginPath(); g.arc(cx, cz, r * .5, 0, 7); g.fill(); continue; } // an exit with no direction: a dot
        g.lineWidth = 3; g.beginPath(); g.moveTo(cx - dx * r, cz - dz * r); g.lineTo(cx + dx * tip, cz + dz * tip); g.stroke(); // an arrow out of the tile
        g.beginPath(); g.moveTo(cx + dx * tip, cz + dz * tip); g.lineTo(cx + dx * r * .9 - dz * r * .8, cz + dz * r * .9 + dx * r * .8);
        g.lineTo(cx + dx * r * .9 + dz * r * .8, cz + dz * r * .9 - dx * r * .8); g.closePath(); g.fill();
      } else if (layer === 'start') {
        const [dx, dz] = dirVector(thing.dir);
        g.beginPath(); g.arc(cx, cz, r * .6, 0, 7); g.stroke();
        g.beginPath(); g.moveTo(cx, cz); g.lineTo(cx + dx * cell * .45, cz + dz * cell * .45); g.stroke();
      }
    }
  }

  function show(id) {
    map = maps[id]; $('level').value = id; say('');
    const unplaced = map.unplaced.length ? `; ${map.unplaced.length} trigger(s) on no tile` : '';
    $('info').textContent = map.error ? `${id}: this level does not load.` : `${map.name}: ${map.width} x ${map.height} tiles; ` + LAYERS.map(l => `${map.counts[l]} ${NAMES[l]}`).join(', ') + unplaced;
    if (map.error) say(`Level "${id}" failed to resolve: ${map.error}`);
    colors = wallColors(map);
    $('walls').replaceChildren('walls: ');
    for (const [kind, color] of colors) {
      const swatch = document.createElement('span'); swatch.className = 'swatch'; swatch.style.background = color;
      $('walls').append(swatch, `${kind} `);
    }
    fitted = true; cell = fit(); draw();
    const url = new URL(location.href); url.searchParams.set('level', id); history.replaceState(null, '', url);
  }
  // The largest cell (up to 56 px) that shows the whole level in the window, never under 8 px (larger levels scroll).
  const fit = () => Math.max(8, Math.min(56, Math.floor((window.innerWidth - 40) / Math.max(1, map.width)), Math.floor((window.innerHeight - 190) / Math.max(1, map.height))));
  const zoom = size => { fitted = false; cell = Math.max(4, Math.min(64, size)); draw(); };
  const tileAt = event => {
    const box = canvas.getBoundingClientRect();
    return { x: Math.floor((event.clientX - box.left) / cell), z: Math.floor((event.clientY - box.top) / cell) };
  };

  canvas.addEventListener('mousemove', event => {
    const { x, z } = tileAt(event), info = map.error ? null : hoverInfo(map, x, z, [...layers]);
    if (!info) { tip.style.display = 'none'; return; }
    tip.replaceChildren(); const title = document.createElement('b'); title.textContent = info.title;
    const lines = info.lines.length > TOOLTIP_LINES ? [...info.lines.slice(0, TOOLTIP_LINES), `... ${info.lines.length - TOOLTIP_LINES} more lines`] : info.lines;
    tip.append(title, document.createTextNode(lines.length ? `\n${lines.join('\n')}` : ''));
    tip.style.display = 'block';
    tip.style.left = `${Math.min(event.clientX + 16, window.innerWidth - tip.offsetWidth - 8)}px`;
    tip.style.top = `${Math.min(event.clientY + 16, window.innerHeight - tip.offsetHeight - 8)}px`;
  });
  canvas.addEventListener('mouseleave', () => { tip.style.display = 'none'; });
  let starting = false;
  canvas.addEventListener('click', async event => {
    if (starting || map.error) return;
    const { x, z } = tileAt(event), tile = map.tiles[z]?.[x], scenario = startScenario(map, x, z, $('from').value || undefined);
    if (!tile) return;
    if (!scenario) { say(`The game cannot start at (${x}, ${z}): it is ${tile.kind === 'door' ? 'a doorway' : 'a wall'}.`); return; }
    // Ask the engine's own scenario loader (the one the game page runs), so a tile it refuses (a creature stands there, say) says so here.
    starting = true; say('Checking the start...');
    try {
      await (await import('../sim/scenario.js')).scenarioSave(campaign, JSON.stringify(scenario));
    } catch (error) { say(error.message); starting = false; return; }
    const url = new URL(play, location.href); url.searchParams.set('scenario', JSON.stringify(scenario));
    location.href = url.href;
  });
  canvas.style.cursor = 'crosshair';
  $('level').addEventListener('change', () => show($('level').value));
  $('zoom-in').addEventListener('click', () => zoom(Math.round(cell * 1.25) + 1));
  $('zoom-out').addEventListener('click', () => zoom(Math.round(cell / 1.25) - 1));
  $('zoom-fit').addEventListener('click', () => { zoom(fit()); fitted = true; });
  window.addEventListener('resize', () => { if (fitted) { cell = fit(); draw(); } });
  $('layers').addEventListener('change', event => { layers[event.target.checked ? 'add' : 'delete'](event.target.dataset.layer); draw(); });

  const asked = new URLSearchParams(location.search).get('level');
  show(Object.hasOwn(maps, asked) ? asked : campaign.start && maps[campaign.start] ? campaign.start : Object.keys(maps)[0]);
  const viewer = { maps, show, get map() { return map; }, get cell() { return cell; }, canvas };
  window.__mapViewer = viewer;
  return viewer;
}
