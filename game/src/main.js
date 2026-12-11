// Entry: seed from the URL (?seed=), keyboard turns, screenshot setups.
import { buildWorld } from './world.js';
import { newRun, act } from './actors.js';
import { render } from './render.js';
import { shotRun } from './shots.js';
import { seedFromText } from './rng.js';

const els = {
  map: document.getElementById('map'),
  side: document.getElementById('side'),
  log: document.getElementById('log'),
};
const params = new URLSearchParams(location.search);
const seed = params.has('seed') ? seedFromText(params.get('seed')) : (Date.now() % 100000);
let run = params.has('shot') ? shotRun(params.get('shot'), seed) : newRun(buildWorld(seed));
render(run, els);

const MOVES = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  q: [-1, -1], e: [1, -1], z: [-1, 1], c: [1, 1],
};
addEventListener('keydown', (ev) => {
  const k = ev.key;
  if (k === 'r' || k === 'R') {
    run = newRun(buildWorld((Math.random() * 100000) | 0));
  } else if (MOVES[k]) {
    act(run, { type: 'move', dx: MOVES[k][0], dy: MOVES[k][1] });
    ev.preventDefault();
  } else if (k === 't' || k === 'T') act(run, { type: 'throw' });
  else if (k === 'b' || k === 'B') act(run, { type: 'brace' });
  else if (k === 'u' || k === 'U') act(run, { type: 'use' });
  else if (k === '.') act(run, { type: 'wait' });
  else return;
  render(run, els);
});
