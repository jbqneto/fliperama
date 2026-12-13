import { RULES as R, TIERS } from './config.ts';
import type { Role, Tier } from './config.ts';
import {
  ENTRANCE,
  KITCHEN,
  blocked,
  key,
  same,
  comfortAt,
  placementError,
  seats,
  seatAccess,
  path,
} from './grid.ts';
import type { Cell, Table } from './grid.ts';
export interface Employee {
  id: number;
  role: Role;
  tier: Tier;
  job: number | null;
  remaining: number;
  returning: number;
  route: Cell[];
  position: Cell;
}
export type Stage = 'walking' | 'ordered' | 'cooking' | 'ready' | 'serving' | 'eating';
export interface Customer {
  id: number;
  tableId: number;
  seat: number;
  stage: Stage;
  arrived: number;
  position: Cell;
  route: Cell[];
  remaining: number;
  quality: number;
  service: number;
}
export interface Stats {
  revenue: number;
  ingredients: number;
  wages: number;
  served: number;
  lost: number;
  satisfactionSum: number;
  ratings: number;
}
export interface Report extends Stats {
  day: number;
  profit: number;
  satisfaction: number;
}
export interface State {
  day: number;
  tick: number;
  phase: 'planning' | 'open';
  cash: number;
  reputation: number;
  cumulativeProfit: number;
  tables: Table[];
  employees: Employee[];
  customers: Customer[];
  departures?: Pick<Customer, 'id' | 'position' | 'route'>[];
  stats: Stats;
  history: Report[];
  nextId: number;
  seed: number;
  nextArrival: number;
  notice: string;
}
const emptyStats = (): Stats => ({
  revenue: 0,
  ingredients: 0,
  wages: 0,
  served: 0,
  lost: 0,
  satisfactionSum: 0,
  ratings: 0,
});
const clamp = (v: number, min = 0, max = 100) => Math.min(max, Math.max(min, v));
const home = (role: Role): Cell => (role === 'cook' ? { x: 11, z: 0 } : KITCHEN);
function makeEmployee(id: number, role: Role, tier: Tier): Employee {
  return { id, role, tier, job: null, remaining: 0, returning: 0, route: [], position: { ...home(role) } };
}
export function newGame(seed = 2026): State {
  return {
    day: 1,
    tick: 0,
    phase: 'planning',
    cash: R.initialCash,
    reputation: 50,
    cumulativeProfit: 0,
    tables: [
      { id: 1, center: { x: 3, z: 3 } },
      { id: 2, center: { x: 7, z: 6 } },
    ],
    employees: [makeEmployee(3, 'cook', 0), makeEmployee(4, 'waiter', 0)],
    customers: [],
    stats: emptyStats(),
    history: [],
    nextId: 5,
    seed: seed >>> 0,
    nextArrival: 0,
    notice: 'Contrate a equipe e organize as mesas antes de abrir.',
  };
}
export function payroll(s: State): number {
  return s.employees.reduce((n, e) => n + TIERS[e.role][e.tier].wage, 0);
}
export function profit(s: State): number {
  return s.stats.revenue - s.stats.ingredients - (s.phase === 'open' ? payroll(s) : s.stats.wages);
}
export function satisfaction(s: State): number {
  return s.stats.ratings ? Math.round(s.stats.satisfactionSum / s.stats.ratings) : 0;
}
export const unlocked = (s: State) =>
  s.cumulativeProfit >= R.unlockProfit && s.reputation >= R.unlockReputation;
const ok = (s: State, notice: string): State => ({ ...s, notice });
export function hire(s: State, role: Role, tier: Tier): State {
  if (s.phase !== 'planning') return ok(s, 'Contrate antes de abrir.');
  const cap = role === 'cook' ? R.maxCooks : R.maxWaiters;
  if (s.employees.filter((e) => e.role === role).length >= cap)
    return ok(s, 'Limite de funcionários atingido.');
  if (s.cash < payroll(s) + TIERS[role][tier].wage)
    return ok(s, 'Caixa insuficiente para reservar os salários.');
  return {
    ...s,
    employees: [...s.employees, makeEmployee(s.nextId, role, tier)],
    nextId: s.nextId + 1,
    notice: 'Funcionário contratado.',
  };
}
export function fire(s: State, id: number): State {
  if (s.phase !== 'planning') return ok(s, 'Demita antes de abrir.');
  return { ...s, employees: s.employees.filter((e) => e.id !== id), notice: 'Equipe atualizada.' };
}
export function place(s: State, center: Cell, movingId?: number): State {
  if (s.phase !== 'planning') return ok(s, 'Organize as mesas antes de abrir.');
  if (movingId !== undefined && !s.tables.some((t) => t.id === movingId))
    return ok(s, 'Mesa não encontrada.');
  if (movingId === undefined && s.cash - R.tablePrice < payroll(s))
    return ok(s, 'Caixa insuficiente após reservar salários.');
  const err = placementError(center, s.tables, movingId);
  if (err) return ok(s, err);
  if (movingId !== undefined)
    return {
      ...s,
      tables: s.tables.map((t) => (t.id === movingId ? { ...t, center: { ...center } } : t)),
      notice: 'Mesa movida.',
    };
  return {
    ...s,
    cash: s.cash - R.tablePrice,
    nextId: s.nextId + 1,
    tables: [...s.tables, { id: s.nextId, center: { ...center } }],
    notice: 'Mesa comprada.',
  };
}
export function sell(s: State, id: number): State {
  if (s.phase !== 'planning') return ok(s, 'Venda mesas antes de abrir.');
  if (!s.tables.some((t) => t.id === id)) return s;
  return {
    ...s,
    tables: s.tables.filter((t) => t.id !== id),
    cash: s.cash + R.tableResale,
    notice: 'Mesa vendida.',
  };
}
export function openDay(s: State): State {
  if (s.phase !== 'planning') return s;
  if (
    !s.tables.length ||
    !s.employees.some((e) => e.role === 'cook') ||
    !s.employees.some((e) => e.role === 'waiter')
  )
    return ok(s, 'É necessário pelo menos um cozinheiro, um atendente e uma mesa.');
  if (s.cash < payroll(s) + R.mealCost) return ok(s, 'Caixa insuficiente para abrir.');
  return {
    ...s,
    phase: 'open',
    tick: 0,
    nextArrival: 0,
    stats: emptyStats(),
    customers: [],
    employees: s.employees.map((e) => makeEmployee(e.id, e.role, e.tier)),
    notice: 'Taverna aberta.',
  };
}
function random(s: State): number {
  s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0;
  return s.seed / 4294967296;
}
function rate(s: State, value: number) {
  s.stats.satisfactionSum += clamp(value);
  s.stats.ratings++;
}
function leave(s: State, c: Customer) {
  s.customers = s.customers.filter((x) => x.id !== c.id);
  const route = seatAccess(c.position, s.tables, ENTRANCE);
  if (route) (s.departures ??= []).push({ id: c.id, position: c.position, route: route.reverse() });
}
function lost(s: State, c?: Customer) {
  s.stats.lost++;
  rate(s, 20);
  if (c) {
    leave(s, c);
    for (const e of s.employees)
      if (e.job === c.id) {
        e.job = null;
        e.remaining = 0;
        if (e.role === 'waiter') returnToKitchen(s, e);
      }
  }
}
function arrive(s: State) {
  const available = s.tables
    .flatMap((t) => seats(t.center).map((cell, index) => ({ t, cell, index })))
    .filter(
      (a) =>
        !s.customers.some((c) => c.tableId === a.t.id && c.seat === a.index) &&
        !s.departures?.some((d) => same(d.position, a.cell)),
    );
  const choices = available
    .map((a) => ({ ...a, route: seatAccess(a.cell, s.tables, ENTRANCE) }))
    .filter((a): a is typeof a & { route: Cell[] } => a.route !== null);
  if (!choices.length || s.customers.length >= R.maxCustomers) {
    lost(s);
    return;
  }
  const a = choices[Math.floor(random(s) * choices.length)];
  s.customers.push({
    id: s.nextId++,
    tableId: a.t.id,
    seat: a.index,
    stage: 'walking',
    arrived: s.tick,
    position: { ...ENTRANCE },
    route: a.route.slice(1),
    remaining: 0,
    quality: 0,
    service: 0,
  });
}
function finish(s: State): State {
  s.stats.wages = payroll(s);
  s.cash -= s.stats.wages;
  const p = s.stats.revenue - s.stats.ingredients - s.stats.wages;
  const rating = satisfaction(s);
  s.cumulativeProfit += p;
  s.reputation = clamp(Math.round(s.reputation * 0.65 + rating * 0.35));
  s.history.push({ ...s.stats, day: s.day, profit: p, satisfaction: rating });
  s.day++;
  s.phase = 'planning';
  s.departures = [];
  s.customers = [];
  s.employees = s.employees.map((e) => makeEmployee(e.id, e.role, e.tier));
  s.notice = `Dia encerrado. Resultado operacional: ${p} moedas.`;
  return s;
}
function returnToKitchen(s: State, e: Employee) {
  e.route = (path(e.position, KITCHEN, blocked(s.tables)) ?? [KITCHEN]).slice(1);
  e.returning = Math.max(1, Math.ceil(e.route.length / TIERS.waiter[e.tier].speed));
}

type Walker = Pick<Customer, 'position' | 'route' | 'id'>;
function moveThroughHall(s: State) {
  const walkers: Walker[] = [
    ...(s.departures ?? []),
    ...s.customers.filter((c) => c.stage === 'walking'),
    ...s.employees.filter((e) => e.role === 'waiter'),
  ];
  const budget = new Map(walkers.map((w) => [w.id, 1]));
  for (const e of s.employees) {
    const time = e.returning || e.remaining;
    if (time) budget.set(e.id, Math.ceil(e.route.length / time));
  }
  const delayed = new Set<number>();
  // Each substep reserves an entire chain, including reciprocal lane changes.
  for (let turn = 0; turn < Math.max(0, ...budget.values()); turn++) {
    const occupied = new Map<string, Walker>();
    for (const w of walkers) {
      if (!same(w.position, ENTRANCE) && !same(w.position, KITCHEN)) occupied.set(key(w.position), w);
    }
    const moved = new Set<number>();
    for (const w of walkers) {
      if (moved.has(w.id) || !w.route.length || budget.get(w.id)! <= turn || delayed.has(w.id)) continue;
      const chain: Walker[] = [];
      let next: Walker | undefined = w;
      while (next && !chain.includes(next)) {
        if (moved.has(next.id) || !next.route.length || budget.get(next.id)! <= turn || delayed.has(next.id))
          break;
        chain.push(next);
        next = occupied.get(key(next.route[0]));
      }
      if (next && next !== w) {
        delayed.add(w.id);
        continue;
      }
      for (const actor of chain) occupied.delete(key(actor.position));
      for (const actor of chain) {
        actor.position = actor.route.shift()!;
        moved.add(actor.id);
        if (!same(actor.position, ENTRANCE) && !same(actor.position, KITCHEN))
          occupied.set(key(actor.position), actor);
      }
    }
  }
  return delayed;
}

// Pure input/output transition. No wall clock, DOM, renderer or global RNG dependencies.
export function step(input: State): State {
  if (input.phase !== 'open') return input;
  const s: State = structuredClone(input);
  s.tick++;
  s.departures = (s.departures ?? []).filter((d) => d.route.length);
  if (s.tick <= R.openTicks && s.tick >= s.nextArrival) {
    arrive(s);
    s.nextArrival =
      s.tick + Math.max(3, Math.round(R.baseArrivalTicks + (50 - s.reputation) / 15 + random(s) * 2));
  }
  const delayed = moveThroughHall(s);
  for (const c of [...s.customers]) {
    if (c.stage === 'walking') {
      if (!c.route.length) {
        const t = s.tables.find((t) => t.id === c.tableId)!;
        const seat = seats(t.center)[c.seat];

        c.position = { ...seat };
        c.stage = 'ordered';
      }
    } else if (c.stage === 'eating') {
      if (--c.remaining <= 0) {
        const t = s.tables.find((t) => t.id === c.tableId)!;
        s.cash += R.mealPrice;
        s.stats.revenue += R.mealPrice;
        s.stats.served++;
        rate(s, c.quality * 0.4 + c.service * 0.35 + comfortAt(t.center, s.tables) * 0.25);
        leave(s, c);
      }
    } else if (s.tick - c.arrived > R.maxWait) lost(s, c);
  }
  for (const e of s.employees) {
    if (delayed.has(e.id)) continue;
    if (e.returning > 0) {
      e.returning--;
      if (!e.returning) e.position = { ...home(e.role) };
      continue;
    }
    if (e.job !== null) {
      const c = s.customers.find((c) => c.id === e.job);
      if (!c) {
        e.job = null;
        e.remaining = 0;
        continue;
      }
      if (--e.remaining <= 0) {
        if (e.role === 'cook') {
          c.stage = 'ready';
          c.quality = TIERS.cook[e.tier].quality;
        } else {
          c.stage = 'eating';
          c.remaining = R.eatTicks;
          c.service = clamp(100 - Math.max(0, s.tick - c.arrived - 8) * 2.5);
          returnToKitchen(s, e);
        }
        e.job = null;
      }
      continue;
    }
    if (e.role === 'cook') {
      const c = s.customers.find((c) => c.stage === 'ordered');
      if (c && s.cash - R.mealCost >= payroll(s)) {
        s.cash -= R.mealCost;
        s.stats.ingredients += R.mealCost;
        c.stage = 'cooking';
        e.job = c.id;
        e.remaining = 5;
      }
    } else {
      const c = s.customers.find((c) => c.stage === 'ready');
      if (c) {
        const t = s.tables.find((t) => t.id === c.tableId)!;
        const route = seatAccess(seats(t.center)[c.seat], s.tables, e.position);
        if (route) {
          c.stage = 'serving';
          e.job = c.id;
          e.route = route.slice(1);
          const congestion = (100 - comfortAt(t.center, s.tables)) / 35;
          e.remaining = Math.max(1, Math.ceil(e.route.length / TIERS.waiter[e.tier].speed + congestion + 1));
        }
      }
    }
  }
  if (s.tick >= R.maxDayTicks) {
    for (const c of [...s.customers]) lost(s, c);
    return finish(s);
  }
  if (s.tick >= R.openTicks && !s.customers.length && !s.departures.length) return finish(s);
  return s;
}
