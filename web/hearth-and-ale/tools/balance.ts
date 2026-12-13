import assert from 'node:assert/strict';
import { newGame, openDay, step, hire, fire, place } from '../src/simulation/engine.ts';
import { RULES } from '../src/simulation/config.ts';
import { ENTRANCE, KITCHEN, same, key } from '../src/simulation/grid.ts';

for (const seed of [2026, 1, 42, 12345, 999]) {
  const initial = newGame(seed);
  const two = hire(initial, 'waiter', 0);
  const premium = hire(hire(fire(fire(initial, 3), 4), 'cook', 2), 'waiter', 2);
  const scenarios = {
    inicial: initial,
    dupla: two,
    longe: place(two, { x: 3, z: 7 }),
    perto: place(two, { x: 8, z: 2 }),
    premium,
    experiente: hire(fire(two, 3), 'cook', 1),
  };
  assert.equal(scenarios.longe.tables.length, 3);
  assert.equal(scenarios.perto.tables.length, 3);
  for (const [name, start] of Object.entries(scenarios)) {
    let s = start;
    for (let day = 1; day <= 7; day++) {
      s = openDay(s);
      assert.equal(s.phase, 'open');
      while (s.phase === 'open') {
        s = step(s);
        assert(s.tick < RULES.maxDayTicks, name+' reached forced close');
        const occupied = new Set<string>();
        const guests = [...s.customers, ...(s.departures ?? [])];
        const waiters = s.employees.filter(e => e.role === 'waiter');
        for (const { position } of [...guests, ...waiters]) {
          if (same(position, ENTRANCE) || same(position, KITCHEN)) continue;
          const cell = key(position);
          assert(!occupied.has(cell), [seed, name, day, s.tick, cell].join(' '));
          occupied.add(cell);
        }
      }
      assert.equal(s.day, day+1);
      assert.equal(s.cash, start.cash+s.cumulativeProfit);
    }
    const served = s.history.reduce((total,d)=>total+d.served,0);
    const lost = s.history.reduce((total,d)=>total+d.lost,0);
    console.log(JSON.stringify({seed,name,served,lost,profit:s.cumulativeProfit,reputation:s.reputation}));
  }
}
