import type { State } from './engine.ts';
const KEY='hearth-ale-save-v1';
export function save(state:State){localStorage.setItem(KEY,JSON.stringify({version:1,state}));}
export function load():State|null{
  try{const raw=localStorage.getItem(KEY);if(!raw)return null;const p=JSON.parse(raw);const s=p.state;
    if(p.version!==1||!s||!Number.isFinite(s.cash)||!Number.isInteger(s.day)||!Array.isArray(s.tables)||!Array.isArray(s.employees)||!Array.isArray(s.customers)||!Array.isArray(s.history)||!s.stats||!['planning','open'].includes(s.phase))return null;
    return s as State;
  }catch{return null;}
}
