// Turn rules. An ordinary encounter is a choice, not a dice roll: fight it,
// throw a ration to distract it, brace against its lunge, burn the torch to
// scare it off, or give ground. Each option costs something different.
import { W, H, changePass } from './world.js';

export function newRun(world) {
  return {
    world, region: 0, x: 4, y: 9, hp: 12, maxHp: 12, stamina: 6,
    rations: 2, gear: new Set(), turns: 0, braced: false,
    questDone: false, over: null, log: [],
  };
}

const say = (run, msg) => { run.log.unshift(msg); run.log = run.log.slice(0, 5); };
const reg = (run) => run.world.regions[run.region];
const foeAt = (run, x, y) => reg(run).foes.find((f) => f.x === x && f.y === y);
const adjacentFoe = (run) => reg(run).foes.find((f) => Math.abs(f.x - run.x) + Math.abs(f.y - run.y) === 1);

export function encounterOptions(run) {
  const foe = adjacentFoe(run);
  if (!foe) return null;
  const name = foe.kind === 'beast' ? 'the Hollow Beast' : foe.kind === 'wolf' ? 'a pass wolf' : 'a goat-thief';
  return [
    `[bump] FIGHT ${name}: 2 dmg, it hits back for ${foe.kind === 'beast' ? 3 : 1}`,
    `[T] THROW RATION (${run.rations} left): it eats instead of you, 3 turns`,
    `[B] BRACE: take no damage, gain +1 stamina, it circles`,
    run.gear.has('torch') ? '[U] TORCH: scare it off for good, torch burns down' : '[U] (no torch found yet)',
    '[move away] GIVE GROUND: it follows, but you choose the terrain',
  ];
}

function foeTurns(run) {
  for (const foe of reg(run).foes) {
    if (foe.state === 'eating') { foe.eat = (foe.eat || 3) - 1; if (foe.eat <= 0) foe.state = 'prowl'; continue; }
    if (foe.state === 'fled') continue;
    const dx = Math.sign(run.x - foe.x), dy = Math.sign(run.y - foe.y);
    const dist = Math.abs(run.x - foe.x) + Math.abs(run.y - foe.y);
    if (dist === 1) {
      if (run.braced) { say(run, `You brace; the ${foe.kind} snaps at your pack and misses.`); run.stamina = Math.min(6, run.stamina + 1); }
      else {
        const dmg = foe.kind === 'beast' ? 3 : 1;
        run.hp -= dmg;
        say(run, `The ${foe.kind} hits you for ${dmg}. HP ${Math.max(0, run.hp)}/${run.maxHp}.`);
      }
    } else if (dist <= 7) {
      const nx = foe.x + dx, ny = foe.y + (Math.abs(run.y - foe.y) > Math.abs(run.x - foe.x) ? dy : 0);
      const t = reg(run).tiles[ny]?.[nx];
      if (t === '.' || t === '~') { foe.x = nx; foe.y = ny; }
    }
  }
  run.braced = false;
  if (run.hp <= 0 && !run.over) run.over = { win: false, text: 'DEATH ENDS THE RUN — the mountain keeps you.' };
}

function settleQuest(run) {
  run.questDone = true;
  say(run, 'Quest settled. Now get back to the Trailhead Pines (region 1) alive.');
  say(run, changePass(run.world));
}

export function act(run, action) {
  if (run.over) return;
  run.turns++;
  const r = reg(run);
  if (action.type === 'move') {
    const nx = run.x + action.dx, ny = run.y + action.dy;
    const foe = foeAt(run, nx, ny);
    if (foe) { // bump = fight
      foe.hp -= 2;
      say(run, `You strike the ${foe.kind} for 2. (${Math.max(0, foe.hp)} HP left)`);
      if (foe.hp <= 0) {
        r.foes = r.foes.filter((f) => f !== foe);
        say(run, foe.kind === 'beast' ? 'The Hollow Beast breaks and flees the pass!' : `The ${foe.kind} is driven off.`);
        if (foe.kind === 'beast' && run.world.quest.kind === 'beast' && !run.questDone) settleQuest(run);
      }
    } else {
      const door = r.doors.find((d) => d.x === nx && d.y === ny);
      const t = r.tiles[ny]?.[nx];
      if (door) {
        run.region = door.to;
        const nr = reg(run);
        nr.visited = true;
        const back = nr.doors.find((d) => d.to === r.index);
        run.x = back.x === 0 ? 1 : back.x === W - 1 ? W - 2 : back.x;
        run.y = back.y === 0 ? 1 : back.y === H - 1 ? H - 2 : back.y;
        say(run, `You enter region ${run.region + 1}/9: ${nr.name}.`);
        if (run.region === 0 && run.questDone) run.over = { win: true, text: 'YOU RETURN — the mountain lets you go.' };
      } else if (t === '#') say(run, 'Rock. No way through.');
      else if (t === '^') say(run, 'Pines and crags block you.');
      else if (t === '~' && !run.gear.has('crampons')) { run.hp -= 1; say(run, 'You slide on the ice sheet (-1 HP). Crampons would walk this.'); }
      else if (t === 'x' && !run.gear.has('rope')) say(run, 'A chasm. Without a rope, this is a wall.');
      else if (t) {
        run.x = nx; run.y = ny;
        const item = r.items.find((i) => i.x === nx && i.y === ny);
        if (item) pickUp(run, item);
      }
    }
  } else if (action.type === 'throw') {
    const foe = adjacentFoe(run);
    if (foe && run.rations > 0) { run.rations--; foe.state = 'eating'; foe.eat = 3; say(run, `You throw a ration. The ${foe.kind} stops to eat — 3 free turns.`); }
    else say(run, foe ? 'No rations left to throw.' : 'Nothing beside you to distract.');
  } else if (action.type === 'brace') {
    run.braced = true; say(run, 'You brace behind your pack.');
  } else if (action.type === 'use') {
    const foe = adjacentFoe(run);
    if (foe && run.gear.has('torch')) { foe.state = 'fled'; foe.x = 2; foe.y = 2; say(run, `Torchlight! The ${foe.kind} flees and will not return.`); }
    else say(run, 'Nothing to use the gear on here.');
  } else if (action.type === 'wait') {
    run.stamina = Math.min(6, run.stamina + 1); say(run, 'You wait, listening to the wind.');
  }
  foeTurns(run);
}

function pickUp(run, item) {
  const r = reg(run);
  if (item.id === 'ration') { run.rations++; say(run, 'Picked up a ration (%). Throw it with T to distract a beast.'); }
  else if (item.id === 'relic') { say(run, 'You take the Sun Relic (*). It is warm as a coal.'); settleQuest(run); }
  else if (item.id === 'curse') {
    if (!run.gear.has('ward')) { run.hp -= 2; say(run, 'The Curse Stone burns your hands (-2 HP). An ash ward would let you touch it.'); return; }
    say(run, 'The ash ward drinks the curse. The stone cracks in two.'); settleQuest(run);
  } else {
    run.gear.add(item.id);
    say(run, `Gear found: ${item.name} (${item.glyph}) — opens ${item.opens}.`);
  }
  r.items = r.items.filter((i) => i !== item);
}
