import { Board, PDef } from './sim';

export interface LevelDef {
  id: number; world: number; name: string; goal: string; intro: string;
  w: number; h: number; walls: [number, number][];
  fixed: PDef[]; start?: PDef[]; tray: Record<string, number>; solution: PDef[];
  hints: [string, string]; par: { t: number; e: number }; blueprint?: [number, number];
}

export const WORLDS = [
  { id: 1, name: 'The First Spark', sub: 'Energy wakes in the dark.', color: '#46d9ff' },
  { id: 2, name: 'The Gearworks', sub: 'Teeth, ratios and turning minds.', color: '#e0a64a' },
  { id: 3, name: 'Pressure & Light', sub: 'Steam, mirrors and patient valves.', color: '#ff9a4a' },
  { id: 4, name: 'The Unknown', sub: 'Nothing here was ever explained.', color: '#b27cff' },
  { id: 5, name: 'The Final Machine', sub: 'Everything you learned, at once.', color: '#ff5a5a' },
];

const wl = (x0: number, y0: number, x1: number, y1: number): [number, number][] => {
  const r: [number, number][] = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) r.push([x, y]);
  return r;
};
const G = (k: string, x: number, y: number, r = 0, o: Partial<PDef> = {}): PDef => ({ k, x, y, r, ...o });
const R = (x: number, y: number, min: number, need = -1, o: any = {}, uid?: string): PDef => ({ k: 'recv', x, y, uid, a: { goal: !uid || o.goal, min, need, ...o } });
const T = (x: number, y: number, dir: number, min: number, max?: number, uid?: string, goal = true): PDef => ({ k: 'gtarget', x, y, uid, a: { dir, min, max, goal } });
const P = (x: number, y: number, r = 0): PDef => ({ k: 'pipe', x, y, r });
const E = (x: number, y: number, r = 0): PDef => ({ k: 'elbow', x, y, r });

export const LEVELS: LevelDef[] = [
  // ================================================================ WORLD 1
  {
    id: 1, world: 1, name: 'Ignition', goal: 'Deliver energy to the receiver.',
    intro: 'A dormant generator and a cold receiver. Drag pipes between them, then press START.',
    w: 7, h: 5, walls: [],
    fixed: [G('gen_a', 1, 2), R(5, 2, 40)], tray: { pipe: 3 },
    solution: [P(2, 2), P(3, 2), P(4, 2)],
    hints: ['Energy leaves the generator through its nozzle. Pipes carry it onward.', 'Fill the three empty cells in the middle with straight pipes.'],
    par: { t: 60, e: 3 },
  },
  {
    id: 2, world: 1, name: 'Turning Point', goal: 'Light the receiver. Mind the direction.',
    intro: 'This generator is facing the wrong way. Select it and rotate. Pipes have corners too.',
    w: 7, h: 5, walls: [],
    fixed: [G('gen_a', 1, 1, 3, { locked: true, rot: true }), R(3, 3, 40)], tray: { pipe: 2, elbow: 1 },
    solution: [G('gen_a', 1, 1, 0, { uid: 'g' } as any), P(2, 1), E(3, 1, 2), P(3, 2, 1)],
    hints: ['Select the generator and press the rotate button (or right-click, or E).', 'Straight, elbow, then straight again: a pipe corner must connect two real openings.'],
    par: { t: 75, e: 4 },
  },
  {
    id: 3, world: 1, name: 'Around the Wall', goal: 'Route energy around the barrier.',
    intro: 'Solid masonry blocks the direct route. Energy only moves through connected openings.',
    w: 8, h: 5, walls: wl(3, 1, 4, 3),
    fixed: [G('gen_a', 1, 2), R(6, 2, 40)], tray: { pipe: 6, elbow: 4 },
    solution: [E(2, 2, 3), P(2, 1, 1), E(2, 0, 1), P(3, 0), P(4, 0), P(5, 0), E(6, 0, 2), P(6, 1, 1)],
    hints: ['Go over the top (or under the bottom) of the wall.', 'Every corner needs an elbow pointed the right way: openings must face their neighbours.'],
    par: { t: 120, e: 5 }, blueprint: [7, 4],
  },
  {
    id: 4, world: 1, name: 'Divide the Spark', goal: 'Power both receivers (45 each).',
    intro: 'One generator, two hungry receivers. Something in the tray might divide the flow.',
    w: 6, h: 5, walls: [],
    fixed: [G('gen_a', 0, 2), R(3, 0, 45), R(3, 4, 45)], tray: { split: 1, pipe: 4, elbow: 2 },
    solution: [G('split', 1, 2, 0), P(1, 1, 1), E(1, 0, 1), P(2, 0), P(1, 3, 1), E(1, 4, 0), P(2, 4)],
    hints: ['The splitter has one input and two outputs. Watch the numbers it shows.', 'Place the splitter right next to the generator, then lead each output to a receiver.'],
    par: { t: 120, e: 5 },
  },
  {
    id: 5, world: 1, name: 'The Strange Crystal', goal: 'Light the receiver. It wants Ember, but you only have Aether.',
    intro: 'The receiver glows orange. The only generator is blue. A strange crystal sits in the tray. Try it.',
    w: 8, h: 4, walls: [],
    fixed: [G('gen_a', 0, 1), R(6, 1, 60, 1)], tray: { pipe: 5, elbow: 1, trans: 1 },
    solution: [P(1, 1), G('trans', 2, 1), P(3, 1), P(4, 1), P(5, 1)],
    hints: ['Receivers can demand a specific kind of energy. What does the crystal do to energy passing through?', 'Put the crystal anywhere on the line between generator and receiver.'],
    par: { t: 120, e: 5 }, blueprint: [7, 3],
  },
  // ================================================================ WORLD 2
  {
    id: 6, world: 2, name: 'First Teeth', goal: 'Spin the gear receiver counter-clockwise.',
    intro: 'Motors turn when fed energy. Gears that touch turn each other, always in opposite directions.',
    w: 7, h: 5, walls: [],
    fixed: [G('gen_a', 0, 2), T(4, 2, -1, 1)], tray: { motor: 1, gearM: 3 },
    solution: [G('motor', 1, 2), G('gearM', 2, 2), G('gearM', 3, 2)],
    hints: ['The motor needs energy on its flat back. Put it right in front of the generator.', 'Gears must physically touch (be neighbours) to pass motion along.'],
    par: { t: 90, e: 3 },
  },
  {
    id: 7, world: 2, name: 'Wrong Way Round', goal: 'Spin BOTH gear receivers clockwise.',
    intro: 'Same machine, trickier targets. Rotation flips at every mesh, so the driver matters.',
    w: 8, h: 5, walls: [],
    fixed: [G('gen_a', 0, 2), T(4, 2, 1, 1), T(3, 3, 1, 1)], tray: { motor: 1, motorR: 1, gearM: 3 },
    solution: [G('motorR', 1, 2), G('gearM', 2, 2), G('gearM', 3, 2)],
    hints: ['Count the meshes between the motor and each receiver. Odd counts reverse the spin.', 'If the receivers turn the wrong way, try the other motor.'],
    par: { t: 120, e: 4 },
  },
  {
    id: 8, world: 2, name: 'Gear Ratios', goal: 'Spin the receiver clockwise at speed 3.5 – 4.6.',
    intro: 'Plain gears cannot speed anything up from end to end. Compound gears have a big wheel and a small wheel on one shaft.',
    w: 9, h: 5, walls: [],
    fixed: [G('gen_a', 0, 2), G('motor', 1, 2), T(5, 2, 1, 3.5, 4.6)], tray: { gearM: 3, gearC: 1, gearL: 1 },
    solution: [G('gearM', 2, 2), G('gearC', 3, 2, 2), G('gearM', 4, 2)],
    hints: ['Drive the compound gear through its SMALL wheel and take the output from its BIG wheel.', 'Rotate the compound gear until its small side faces the motor.'],
    par: { t: 150, e: 6 }, blueprint: [8, 4],
  },
  {
    id: 9, world: 2, name: 'Two Drives', goal: 'Spin the lower receivers: left clockwise, right counter-clockwise.',
    intro: 'Two motors, tightly meshed, both running. Something is already straining. Tap a generator to switch it.',
    w: 7, h: 5, walls: [],
    fixed: [G('gen_a', 0, 1, 0, { uid: 'gA' }), G('motor', 1, 1), G('motor', 2, 1, 2), G('gen_a', 3, 1, 2, { uid: 'gB' }), T(1, 3, 1, 1), T(2, 3, -1, 1)],
    tray: { gearM: 2 },
    solution: [G('gearM', 1, 2), { k: 'gen_a', x: 3, y: 1, uid: 'gB', on: false }],
    hints: ['Two drives that disagree make the gears jam. Only one motor may run.', 'Select a generator, then tap it again (or press Toggle) to power it down. Which motor gives the right direction?'],
    par: { t: 150, e: 5 },
  },
  {
    id: 10, world: 2, name: 'The Lever', goal: 'Engage the whole drive-train and spin the receiver at 3.5 – 4.6.',
    intro: 'A dead switch guards the motor, and a clutch gear lets you couple or release the train.',
    w: 9, h: 5, walls: [...wl(3, 1, 5, 1), ...wl(3, 3, 5, 3)],
    fixed: [G('gen_a', 0, 2), G('switch', 1, 2, 0, { uid: 'sw' }), G('motor', 2, 2), T(6, 2, 1, 3.5, 4.6)], tray: { gearM: 1, gearC: 1, clutch: 1 },
    solution: [G('gearM', 3, 2), G('gearC', 4, 2, 2), G('clutch', 5, 2, 0, { on: true }), { k: 'switch', x: 1, y: 2, uid: 'sw', on: true }],
    hints: ['Levers can be tapped. A switch passes energy only when closed. A clutch only meshes when engaged.', 'Close the switch, engage the clutch, and set the compound gear small-side-first.'],
    par: { t: 180, e: 6 }, blueprint: [8, 0],
  },
  // ================================================================ WORLD 3
  {
    id: 11, world: 3, name: 'Building Pressure', goal: 'Fill the pressure chamber to 80.',
    intro: 'Chambers store pressure from whatever feeds them. Something is bleeding it away, though.',
    w: 6, h: 4, walls: [[5, 1]],
    fixed: [G('gen_a', 0, 1), { k: 'chamber', x: 4, y: 1, uid: 'c', on: true, a: { target: 80, goal: true } }], tray: { pipe: 3 },
    solution: [P(1, 1), P(2, 1), P(3, 1), { k: 'chamber', x: 4, y: 1, uid: 'c', on: false }],
    hints: ['A needle that never rises means pressure is escaping. Look for a valve.', 'Select the chamber and tap it again (or press Toggle) to close its valve.'],
    par: { t: 90, e: 4 },
  },
  {
    id: 12, world: 3, name: 'The Sealed Door', goal: 'Open the door with pressure and light the receiver.',
    intro: 'A heavy door guards the receiver. It is wired to the chamber: a pressure of 40 will release it.',
    w: 8, h: 5, walls: [[4, 1]],
    fixed: [G('gen_a', 0, 2), { k: 'chamber', x: 3, y: 1, uid: 'c1', a: { target: 40 } }, { k: 'door', x: 5, y: 3, uid: 'd1', a: { link: 'c1' } }, R(6, 3, 45)],
    tray: { pipe: 4, elbow: 2, split: 1 },
    solution: [P(1, 2), G('split', 2, 2), E(2, 1, 1), E(2, 3, 0), P(3, 3), P(4, 3)],
    hints: ['One stream has to do two jobs: pressurise the chamber AND wait at the door.', 'A splitter just after the generator gives each path half the energy. A chamber settles at the level it is fed.'],
    par: { t: 150, e: 5 },
  },
  {
    id: 13, world: 3, name: 'Mirror, Mirror', goal: 'Bend the beam into the receiver.',
    intro: 'Lumen travels as a beam through empty space, straight, until something stops it. Mirrors turn it.',
    w: 8, h: 6, walls: wl(4, 0, 4, 3),
    fixed: [G('gen_l', 0, 1), R(7, 4, 50)], tray: { mirror: 3 },
    solution: [G('mirror', 3, 1, 1), G('mirror', 3, 4, 1)],
    hints: ['Beams need no pipes. Mirrors reflect light at 90 degrees. Rotate them to choose which way.', 'Turn the beam south at the wall, then turn it east along the bottom.'],
    par: { t: 120, e: 5 }, blueprint: [7, 0],
  },
  {
    id: 14, world: 3, name: 'Light Pressure', goal: 'Fill the chamber to 70 using only light.',
    intro: 'Chambers do not mind how they are fed. Walls make the beam dance around the room.',
    w: 8, h: 6, walls: wl(1, 1, 2, 2),
    fixed: [G('gen_l', 0, 0, 1), { k: 'chamber', x: 5, y: 1, uid: 'c', a: { target: 70, goal: true } }], tray: { mirror: 4 },
    solution: [G('mirror', 0, 3, 1), G('mirror', 3, 3, 0), G('mirror', 3, 1, 0)],
    hints: ['The chamber must be entered from its flat back (the left, as drawn).', 'Down the left edge, across below the walls, up the middle, then right into the chamber.'],
    par: { t: 180, e: 6 },
  },
  {
    id: 15, world: 3, name: 'Steam Relay', goal: 'Charge the chamber with light to unlock the Ember line.',
    intro: 'Two systems, one ambition. The light opens the door; the furnace does the work.',
    w: 8, h: 6, walls: [[2, 0], [5, 1]],
    fixed: [G('gen_l', 0, 0), { k: 'chamber', x: 4, y: 1, uid: 'cA', a: { target: 60 } }, G('gen_e', 0, 4), { k: 'door', x: 3, y: 4, uid: 'd', a: { link: 'cA' } }, R(6, 4, 70, 1)],
    tray: { mirror: 3, pipe: 4 },
    solution: [G('mirror', 1, 0, 1), G('mirror', 1, 1, 1), P(1, 4), P(2, 4), P(4, 4), P(5, 4)],
    hints: ['The receiver is behind a door that only the chamber can open. First solve the light puzzle.', 'Pipes before and after the door; two mirrors steer the beam down and into the chamber.'],
    par: { t: 210, e: 6 }, blueprint: [7, 5],
  },
  // ================================================================ WORLD 4
  {
    id: 16, world: 4, name: 'Twin Stones', goal: 'Get energy to the receiver across the wall.',
    intro: 'An unbroken wall splits the room. In the tray: two matching stones. Nobody labelled them.',
    w: 9, h: 5, walls: wl(4, 0, 4, 4),
    fixed: [G('gen_a', 0, 2), R(7, 2, 60)], tray: { warpA: 1, warpB: 1, pipe: 4 },
    solution: [P(1, 2), P(2, 2), G('warpA', 3, 2), G('warpB', 5, 2), P(6, 2)],
    hints: ['Feed one stone and watch what happens to the other. Stones seem to remember each other.', 'Put the first stone on your side, the second on the far side, and use pipes at both ends.'],
    par: { t: 150, e: 6 },
  },
  {
    id: 17, world: 4, name: 'Heartbeat', goal: 'Give the receiver a steady 50 or more.',
    intro: 'A crystal is bolted into the line. It is not broken. It is breathing.',
    w: 9, h: 5, walls: [],
    fixed: [G('gen_a', 0, 2), G('pulse', 1, 2, 0, { locked: true }), R(7, 2, 50, 0)], tray: { chamber: 1, pipe: 5 },
    solution: [G('chamber', 2, 2), P(3, 2), P(4, 2), P(5, 2), P(6, 2)],
    hints: ['Receivers need steady supply. The crystal gives flickering energy. What stores and smooths?', 'A chamber settles toward the average of what it is fed. Place one right after the crystal.'],
    par: { t: 150, e: 5 },
  },
  {
    id: 18, world: 4, name: 'The Null Coil', goal: 'Light BOTH receivers: Aether (50) and pure Ember (60).',
    intro: 'The lower receiver is easy. The upper one wants Ember, and the only furnace in the building is cold history.',
    w: 9, h: 5, walls: [],
    fixed: [G('gen_a', 0, 3), R(3, 3, 50, 0), R(7, 1, 60, 1, { pure: true })], tray: { inv: 1, pipe: 5 },
    solution: [P(1, 3), P(2, 3), G('inv', 3, 1), P(4, 1), P(5, 1), P(6, 1)],
    hints: ['The coil is not a generator... or is it? Try it somewhere with nothing feeding it, then somewhere with energy.', 'Place the coil where no energy can reach its back, and lead its output to the Ember receiver.'],
    par: { t: 150, e: 5 }, blueprint: [0, 0],
  },
  {
    id: 19, world: 4, name: 'Colour Sorting', goal: 'Sort the Triad energy into three pure receivers.',
    intro: 'One generator makes everything at once. Each receiver wants only a single kind, and nothing else.',
    w: 7, h: 5, walls: [],
    fixed: [G('gen_t', 2, 2), R(3, 0, 40, 0, { pure: true }), R(6, 3, 20, 1, { pure: true }), R(0, 3, 20, 2, { pure: true })],
    tray: { split: 2, filt_a: 1, filt_e: 1, filt_l: 1, pipe: 2 },
    solution: [G('split', 3, 2, 0), G('filt_a', 3, 1, 3), G('split', 3, 3, 1), G('filt_e', 4, 3, 0), P(5, 3), G('filt_l', 2, 3, 2)],
    hints: ['Split first, then filter each branch. Filters pass one kind of energy and eat the rest.', 'Pipes cannot carry Lumen. Leave the gap before the Lumen receiver empty so light can travel it.'],
    par: { t: 240, e: 8 },
  },
  {
    id: 20, world: 4, name: 'Prism Gate', goal: 'Open the gate with Ember, then deliver pure Lumen.',
    intro: 'Two circuits, one lock. The upper receiver opens the door below. The lower receiver wants light.',
    w: 9, h: 6, walls: wl(0, 2, 8, 2),
    fixed: [G('gen_a', 0, 1), R(4, 1, 60, 1, {}, 'r1'), G('gen_a', 0, 4), { k: 'door', x: 7, y: 4, uid: 'd', a: { link: 'r1' } }, R(8, 4, 60, 2, { pure: true })],
    tray: { trans: 3, pipe: 5 },
    solution: [P(1, 1), G('trans', 2, 1), P(3, 1), P(1, 4), P(2, 4), G('trans', 3, 4), P(4, 4), G('trans', 5, 4)],
    hints: ['Each crystal shifts energy one step: Aether, Ember, Lumen, then back to Aether. The gate wants Ember.', 'Two crystals in series turn Aether into Lumen. Pipes cannot carry Lumen, so the crystal must be followed by empty space.'],
    par: { t: 240, e: 7 }, blueprint: [8, 0],
  },
  // ================================================================ WORLD 5
  {
    id: 21, world: 5, name: 'The Dynamo', goal: 'Turn motion back into energy: deliver 90 or more.',
    intro: 'The dynamo is a gear wrapped in copper. Spin it faster and it gives more.',
    w: 9, h: 5, walls: [],
    fixed: [G('gen_a', 0, 2), G('motor', 1, 2), G('dynamo', 5, 2), R(8, 2, 90)], tray: { gearM: 3, gearC: 1, pipe: 3 },
    solution: [G('gearM', 2, 2), G('gearC', 3, 2, 2), G('gearM', 4, 2), P(6, 2), P(7, 2)],
    hints: ['The dynamo output grows with its rotation speed. Plain gear trains cannot speed it up.', 'Compound gear again: small wheel toward the motor. Then pipes to the receiver.'],
    par: { t: 180, e: 6 },
  },
  {
    id: 22, world: 5, name: 'Cascade', goal: 'Cascade pressure through two chambers into the receiver (85+).',
    intro: 'Each chamber hands on what it holds. Both valves are open; both are patient; neither is quick.',
    w: 8, h: 5, walls: [],
    fixed: [G('gen_a', 0, 1), { k: 'chamber', x: 3, y: 1, uid: 'cA', on: true }, { k: 'chamber', x: 6, y: 3, uid: 'cB', on: true }, R(7, 3, 85)],
    tray: { pipe: 4, elbow: 2 },
    solution: [P(1, 1), P(2, 1), E(4, 1, 2), P(4, 2, 1), E(4, 3, 0), P(5, 3), { k: 'chamber', x: 3, y: 1, uid: 'cA', on: false }, { k: 'chamber', x: 6, y: 3, uid: 'cB', on: false }],
    hints: ['Both valves must be shut. A chamber only releases energy once its pressure is high enough.', 'Chamber A out of its right side, down and across into chamber B. Give it time to charge.'],
    par: { t: 210, e: 5 },
  },
  {
    id: 23, world: 5, name: 'Light Engine', goal: 'Drive the receiver at 3.5 – 4.6, powered by light alone.',
    intro: 'Motors do not care what fuel they are given. A beam will do.',
    w: 9, h: 6, walls: wl(3, 0, 3, 2),
    fixed: [G('gen_l', 0, 1), G('motor', 6, 3), T(8, 3, 1, 3.5, 4.6)], tray: { mirror: 3, gearC: 1 },
    solution: [G('mirror', 2, 1, 1), G('mirror', 2, 3, 1), G('gearC', 7, 3, 2)],
    hints: ['Get the beam into the flat back of the motor, then use the compound gear to speed up.', 'Two mirrors send the beam down and along. The compound gear sits between motor and receiver, small wheel first.'],
    par: { t: 210, e: 6 }, blueprint: [8, 5],
  },
  {
    id: 24, world: 5, name: 'The Grand Sequence', goal: 'Run the three-stage sequence: gears, then pressure, then light.',
    intro: 'Stage one: gears open the first door. Stage two: pressure opens the second. Stage three: light arrives.',
    w: 10, h: 6, walls: [[3, 5], [6, 3]],
    fixed: [
      G('gen_a', 0, 0), G('motor', 1, 0), T(4, 0, -1, 1, undefined, 'g1', false),
      G('gen_e', 0, 3), { k: 'door', x: 4, y: 3, uid: 'd1', a: { link: 'g1' } }, { k: 'chamber', x: 5, y: 3, uid: 'c', a: { target: 60 } },
      G('gen_l', 0, 5), { k: 'door', x: 6, y: 4, uid: 'd2', a: { link: 'c' } }, R(9, 4, 60, 2),
    ],
    tray: { gearM: 2, pipe: 3, mirror: 3 },
    solution: [G('gearM', 2, 0), G('gearM', 3, 0), P(1, 3), P(2, 3), P(3, 3), G('mirror', 2, 5, 0), G('mirror', 2, 4, 0)],
    hints: ['Work in order: the upper gears unlock the first door, which lets Ember reach the chamber.', 'Light must go up and over the wall, along row 5, and through the second door.'],
    par: { t: 300, e: 7 },
  },
  {
    id: 25, world: 5, name: 'The Final Machine', goal: 'Bring the entire machine to life: all four systems at once.',
    intro: 'Gears, pressure, Ember and light. Every lesson, every strange stone. Finish what they started.',
    w: 10, h: 7, walls: [[4, 2], [3, 6]],
    fixed: [
      G('gen_a', 0, 0), G('motor', 1, 0), T(5, 0, 1, 3.5, 4.6),
      G('gen_e', 0, 2), { k: 'chamber', x: 3, y: 2, uid: 'cB', on: true, a: { target: 60, goal: true } },
      G('gen_a', 0, 4), R(4, 4, 60, 1, { pure: true }),
      G('gen_l', 0, 6), { k: 'door', x: 6, y: 5, uid: 'dF', a: { link: 'cB' } }, R(9, 5, 60, 2),
    ],
    tray: { gearM: 2, gearC: 1, pipe: 4, trans: 1, mirror: 3 },
    solution: [
      G('gearM', 2, 0), G('gearC', 3, 0, 2), G('gearM', 4, 0),
      P(1, 2), P(2, 2), { k: 'chamber', x: 3, y: 2, uid: 'cB', on: false },
      P(1, 4), G('trans', 2, 4), P(3, 4),
      G('mirror', 2, 6, 0), G('mirror', 2, 5, 0),
    ],
    hints: ['Four independent systems. Solve them one at a time; they do not interfere.', 'Gears: compound small-first. Pressure: shut the valve. Ember: one crystal. Light: up the wall, through the door the chamber opens.'],
    par: { t: 420, e: 8 }, blueprint: [9, 0],
  },
];

export function buildBoard(level: LevelDef, known: Set<string>) {
  const b = new Board(level.w, level.h, level.walls, known);
  for (const f of level.fixed) b.create(f.k, f.x, f.y, f.r ?? 0, { ...f, locked: f.locked ?? true });
  for (const s of level.start || []) b.create(s.k, s.x, s.y, s.r ?? 0, { ...s, locked: false });
  return { board: b, tray: { ...level.tray } as Record<string, number> };
}

export function applySolution(b: Board, level: LevelDef) {
  for (const s of level.solution) {
    const ex = s.uid ? b.byUid(s.uid) : undefined;
    if (ex) { if (s.on !== undefined) ex.on = s.on; if (s.r !== undefined) ex.r = s.r; continue; }
    // piece at the same spot with the same key (rotatable fixed pieces)
    const at = b.at(s.x, s.y);
    if (at && at.k === s.k && at.locked) { at.r = s.r ?? 0; at.vr = at.r; continue; }
    b.create(s.k, s.x, s.y, s.r ?? 0, { on: s.on, uid: s.uid, a: s.a });
  }
}

export const BLUEPRINT_LEVELS = LEVELS.filter((l) => l.blueprint).map((l) => l.id);
