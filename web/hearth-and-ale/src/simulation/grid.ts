import { RULES } from './config.ts';
export interface Cell { x: number; z: number }
export interface Table { id: number; center: Cell }
export const ENTRANCE: Cell = { x: 0, z: 5 };
export const KITCHEN: Cell = { x: 10, z: 1 };
export const FIXED: Cell[] = [{x:10,z:0},{x:11,z:0},{x:11,z:1},{x:11,z:2}];
const offsets = [{x:0,z:0},{x:1,z:0},{x:-1,z:0},{x:0,z:1},{x:0,z:-1}];
export const key = (c: Cell) => `${c.x},${c.z}`;
export const inside = (c: Cell) => Number.isInteger(c.x) && Number.isInteger(c.z) && c.x >= 0 && c.x < RULES.width && c.z >= 0 && c.z < RULES.height;
export const same = (a: Cell,b: Cell) => a.x === b.x && a.z === b.z;
export const distance = (a: Cell,b: Cell) => Math.abs(a.x-b.x)+Math.abs(a.z-b.z);
export const neighbors = (c: Cell) => offsets.slice(1).map(o=>({x:c.x+o.x,z:c.z+o.z}));
export const footprint = (c: Cell) => offsets.map(o=>({x:c.x+o.x,z:c.z+o.z}));
export const seats = (c: Cell) => footprint(c).slice(1);
export function blocked(tables: Table[]): Set<string> {
  return new Set([...FIXED,...tables.flatMap(t=>footprint(t.center))].map(key));
}
// Uniform cost grid: BFS is simpler than A* for a 120-cell map and returns shortest paths.
export function path(from: Cell,to: Cell,obstacles: Set<string>): Cell[] | null {
  if (!inside(from)||!inside(to)||obstacles.has(key(from))||obstacles.has(key(to))) return null;
  const q: Cell[] = [from]; const parent = new Map<string,Cell|null>([[key(from),null]]);
  for(let i=0;i<q.length;i++) {
    const c=q[i];
    if(same(c,to)){ const out: Cell[]=[]; let p: Cell|null=c; while(p){out.push(p);p=parent.get(key(p))??null;} return out.reverse(); }
    for(const n of neighbors(c)) if(inside(n)&&!obstacles.has(key(n))&&!parent.has(key(n))){parent.set(key(n),c);q.push(n);}
  } return null;
}
export function seatAccess(seat: Cell,tables: Table[],from: Cell): Cell[] | null {
  const b=blocked(tables); const routes=neighbors(seat).map(c=>path(from,c,b)).filter((p):p is Cell[]=>p!==null);
  return routes.sort((a,b)=>a.length-b.length)[0]??null;
}
export function placementError(center: Cell,tables: Table[],movingId?: number): string | null {
  const others=tables.filter(t=>t.id!==movingId);const b=blocked(others);
  for(const c of footprint(center)) if(!inside(c)||b.has(key(c))||same(c,ENTRANCE)||same(c,KITCHEN)) return 'Fora do salão, sobreposição ou passagem reservada.';
  const next=[...others,{id:movingId??-1,center}];const occupied=blocked(next);
  if(!path(ENTRANCE,KITCHEN,occupied))return 'A cozinha ficaria inacessível.';
  for(const t of next) for(const seat of seats(t.center)) {
    if(!seatAccess(seat,next,ENTRANCE)||!seatAccess(seat,next,KITCHEN))return 'Uma cadeira ficaria sem acesso.';
  }
  return null;
}
export function comfortAt(center: Cell,tables: Table[]): number {
  const b=blocked(tables); let narrow=0;
  for(const seat of seats(center)){
    const access=neighbors(seat).filter(c=>inside(c)&&!b.has(key(c)));
    narrow+=Math.max(0,2-access.length);
  }
  const others=tables.filter(t=>!same(t.center,center));
  const crowd=others.reduce((sum,t)=>sum+Math.max(0,5-distance(t.center,center))*7,0);
  return Math.max(20,100-narrow*9-crowd);
}
