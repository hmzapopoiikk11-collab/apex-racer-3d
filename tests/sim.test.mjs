import { TRACKS, CARS } from '../src/data.js';
import { buildCurve, Race, mulberry } from '../src/sim.js';
let fail = 0;
for (const t of TRACKS) {
  const cv = buildCurve(t);
  for (const diff of ['easy', 'normal', 'hard']) for (const car of [CARS[0], CARS[5]]) {
    const race = new Race({ track: t, curve: cv, mode: 'single', difficulty: diff, laps: 3, playerCar: car, playerAuto: true, rng: mulberry(7) });
    let steps = 0, laps = 0, maxD = 0;
    while (race.phase !== 'done' && steps < 60 * 400) {
      race.update(1 / 60, { steer: 0, thr: 0, brk: 0 }); steps++;
      for (const e of race.events) if (e.type === 'lap' && e.car.isPlayer) laps++;
      for (const c of race.cars) maxD = Math.max(maxD, Math.abs(c.d));
    }
    const ok = race.phase === 'done' && laps === 3 && maxD <= t.hw + 2;
    if (!ok) fail++;
    console.log(t.id, diff, car.id, ok ? 'OK' : 'FAIL', 'maxD', maxD.toFixed(1));
  }
}
console.log(fail ? 'FAILED ' + fail : 'ALL PASSED');
process.exit(fail ? 1 : 0);
