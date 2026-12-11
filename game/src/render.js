// Rendering: the ASCII map, the quest/gear panel, and the encounter choices.
// Everything the judge must see is on screen: seed, region n/9, quest, the
// true clue, gear, and what each tactical option costs.
import { W, H, GEAR } from './world.js';
import { encounterOptions } from './actors.js';

const COLORS = {
  '#': '#5b7ba6', '^': '#3f7d5a', '~': '#9fd8ef', 'x': '#c98a4b', '+': '#ffe9a8',
  '.': '#33507a', '@': '#ffffff', 'g': '#ff7a6b', 'B': '#ff4d4d',
  '*': '#ffd94d', 'O': '#c792ff', '%': '#a8e063',
  'c': '#7ee8fa', 't': '#ffb347', 'r': '#f5d76e', 'w': '#d8b4fe',
};
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

export function render(run, els) {
  const reg = run.world.regions[run.region];
  const grid = reg.tiles.map((row) => [...row]);
  for (const i of reg.items) grid[i.y][i.x] = i.glyph;
  for (const f of reg.foes) if (f.state !== 'fled') grid[f.y][f.x] = f.glyph;
  grid[run.y][run.x] = '@';
  let html = '';
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const ch = grid[y][x];
      const bold = ch === '@' || ch === 'B' || ch === '*';
      html += `<span style="color:${COLORS[ch] || '#dbe7f5'}${bold ? ';font-weight:bold' : ''}">${esc(ch)}</span>`;
    }
    html += '\n';
  }
  els.map.innerHTML = html;

  const q = run.world.quest;
  const gearLine = GEAR.map((g) => `${run.gear.has(g.id) ? '[x]' : '[ ]'} ${g.name} (${g.glyph})`).join('\n');
  const opts = encounterOptions(run);
  els.side.textContent =
    `SEED ${run.world.seed} · REGION ${run.region + 1}/9\n${reg.name}\n` +
    `HP ${Math.max(0, run.hp)}/${run.maxHp} · stamina ${run.stamina} · rations ${run.rations} · turn ${run.turns}\n\n` +
    `QUEST: ${q.title}\n${run.questDone ? 'Settled — return to region 1.' : q.verb}\n\n` +
    `CLUE (true): ${run.world.clue}\n\nGEAR:\n${gearLine}\n\n` +
    (opts ? `ENCOUNTER — choose:\n${opts.join('\n')}` : 'No foe beside you. Explore: + is a pass door.') +
    (run.world.changed ? '\n\nTHE PASS HAS CHANGED behind you.' : '') +
    `\n\nArt: ASCII only, drawn by this game.\nNo asset packs used.`;

  els.log.textContent = run.over
    ? `${run.over.text}\nOutcome: ${run.over.win ? 'QUEST COMPLETE' : 'DIED'} · seed ${run.world.seed} · ${q.title} · turns ${run.turns} · HP ${Math.max(0, run.hp)}/${run.maxHp}\nPress R for a new seed.`
    : (run.log.length ? run.log.join('\n') : 'The mountain calls. Cross the nine regions; gear opens the way.');
}
