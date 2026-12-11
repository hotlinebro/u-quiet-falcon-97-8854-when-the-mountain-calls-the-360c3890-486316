// Screenshot setups (?shot=...): real game states, arranged so each required
// thing is readable in one frame. No fake UI: the same render() draws them.
import { buildWorld, changePass } from './world.js';
import { newRun } from './actors.js';

export function shotRun(name, seed) {
  const world = buildWorld(seed);
  const run = newRun(world);
  if (name === 'start') {
    run.log = ['Region 1/9: Trailhead Pines. The clue is true; the gear is out there.'];
  } else if (name === 'encounter') {
    // mid-pass, wolf beside you, torch found, ration in hand: a real choice
    run.region = 4; run.x = 18; run.y = 10; run.hp = 9; run.rations = 2; run.turns = 87;
    run.gear = new Set(['crampons', 'torch']);
    const reg = world.regions[4];
    reg.visited = true;
    reg.foes = [
      { kind: 'wolf', glyph: 'g', x: 19, y: 10, hp: 3, state: 'prowl' },
      { kind: 'wolf', glyph: 'g', x: 23, y: 7, hp: 3, state: 'prowl' },
    ];
    run.log = ['A pass wolf cuts you off on the Saddle. Fight, feed it, brace, burn the torch, or give ground?'];
  } else if (name === 'return') {
    run.questDone = true;
    changePass(world);
    run.region = 4; run.x = 26; run.y = 9; run.hp = 7; run.rations = 1; run.turns = 164;
    run.gear = new Set(['crampons', 'torch', 'rope', 'ward']);
    world.regions[4].visited = true;
    run.log = [
      'THE PASS HAS CHANGED: an avalanche seals the Saddle east door (right, now rock).',
      'Meltwater floods the Wind Galleries; a goat track cracked open in the Icefall.',
      'Quest settled — find another way back to region 1.',
    ];
  } else if (name === 'end') {
    run.questDone = true;
    run.region = 0; run.x = 6; run.y = 9; run.hp = 5; run.rations = 0; run.turns = 231;
    run.gear = new Set(['crampons', 'torch', 'rope']);
    run.over = { win: true, text: 'YOU RETURN — the mountain lets you go.' };
  }
  return run;
}
