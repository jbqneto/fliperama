import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame,openDay,step,hire,fire,place,sell,payroll,unlocked } from '../src/simulation/engine.ts';
import type { State } from '../src/simulation/engine.ts';
import { RULES as R } from '../src/simulation/config.ts';
import { ENTRANCE,KITCHEN,blocked,footprint,path,placementError,comfortAt } from '../src/simulation/grid.ts';
function day(s:State):State{let v=openDay(s);assert.equal(v.phase,'open');for(let i=0;i<R.maxDayTicks+1&&v.phase==='open';i++)v=step(v);assert.equal(v.phase,'planning');return v;}
test('table uses exactly five distinct cells and initial layout is reachable',()=>{const s=newGame();assert.equal(new Set(footprint(s.tables[0].center).map(c=>`${c.x},${c.z}`)).size,5);assert.ok(path(ENTRANCE,KITCHEN,blocked(s.tables)));for(const t of s.tables)assert.equal(placementError(t.center,s.tables,t.id),null);});
test('rejects overlap, edges and reserved cells without charging',()=>{const s=newGame();for(const c of [{x:3,z:3},{x:0,z:0},{x:1,z:5},{x:10,z:1}]){const next=place(s,c);assert.equal(next.cash,s.cash);assert.deepEqual(next.tables,s.tables);}});
test('buy, move and sell keep correct cash and unique IDs',()=>{let s=newGame();s=place(s,{x:3,z:7});assert.equal(s.tables.length,3);assert.equal(s.cash,R.initialCash-R.tablePrice);const id=s.tables.at(-1)!.id;s=place(s,{x:5,z:8},id);assert.deepEqual(s.tables.at(-1)!.center,{x:5,z:8});assert.equal(s.cash,R.initialCash-R.tablePrice);s=sell(s,id);assert.equal(s.cash,R.initialCash-R.tablePrice+R.tableResale);assert.equal(s.tables.length,2);});
test('comfort responds to proximity even if layout is valid',()=>{const a={id:1,center:{x:3,z:3}},b={id:2,center:{x:6,z:3}};assert.equal(placementError(b.center,[a]),null);assert.ok(comfortAt(a.center,[a,b])<comfortAt(a.center,[a]));});
test('payroll reserve and staffing limits are enforced',()=>{let s=newGame();assert.equal(payroll(s),25);s=hire(s,'waiter',1);assert.equal(payroll(s),50);s=hire({...s,cash:50},'cook',2);assert.equal(s.employees.length,3);const empty=fire(fire(newGame(),3),4);assert.equal(openDay(empty).phase,'planning');});
test('open day forbids edits and hiring',()=>{const s=openDay(newGame());assert.deepEqual(place(s,{x:3,z:7}).tables,s.tables);assert.deepEqual(hire(s,'waiter',1).employees,s.employees);assert.deepEqual(fire(s,3).employees,s.employees);assert.deepEqual(sell(s,1).tables,s.tables);});
test('determinism, input immutability and accounting conservation',()=>{const a=newGame(42);const before=JSON.stringify(a);const x=day(a),y=day(a);assert.deepEqual(x,y);assert.equal(JSON.stringify(a),before);const d=x.history[0];assert.equal(d.revenue,d.served*R.mealPrice);assert.equal(d.profit,d.revenue-d.ingredients-d.wages);assert.equal(x.cash,a.cash+d.profit);assert.equal(d.ratings,d.served+d.lost);assert.equal(x.customers.length,0);assert.equal(x.day,2);});
test('a second apprentice waiter increases throughput and profit on seed 2026',()=>{const a=day(newGame()),b=day(hire(newGame(),'waiter',0));assert.ok(b.history[0].served>a.history[0].served);assert.ok(b.history[0].profit>a.history[0].profit);});
test('higher priced waiter is not always more profitable',()=>{const base=hire(newGame(),'waiter',0);const a=day(base),b=day(hire(base,'waiter',2));assert.ok(a.history[0].profit>b.history[0].profit);});
test('no double seat reservations and salary is paid exactly once',()=>{let s=openDay(hire(newGame(),'waiter',0));while(s.phase==='open'){const ids=s.customers.map(c=>`${c.tableId}:${c.seat}`);assert.equal(new Set(ids).size,ids.length);s=step(s);}assert.equal(s.history[0].wages,35);assert.deepEqual(step(s),s);});
test('unlocks are a milestone only and require both conditions',()=>{const s=newGame();assert.equal(unlocked({...s,cumulativeProfit:250,reputation:64}),false);assert.equal(unlocked({...s,cumulativeProfit:249,reputation:65}),false);assert.equal(unlocked({...s,cumulativeProfit:250,reputation:65}),true);});
test('departing diners release seats and reach the entrance without another payment',()=>{
  let s=openDay(hire(newGame(),'waiter',0));
  const seen=new Set<number>();
  while(s.phase==='open'){
    const next=step(s);
    for(const d of s.departures??[]){
      assert.ok(!s.customers.some(c=>c.id===d.id));
      seen.add(d.id);
      if(!next.departures?.some(c=>c.id===d.id))assert.deepEqual(d.position,ENTRANCE);
    }
    s=next;
  }
  assert.equal(seen.size,s.stats.served);
  assert.equal(s.stats.revenue,seen.size*R.mealPrice);
});
test('simultaneous hard and empty close pays once',()=>{
  const s={...openDay(newGame()),tick:R.maxDayTicks-1};
  const end=step(s);
  assert.equal(end.cash,s.cash-payroll(s));
  assert.equal(end.history.length,1);
  assert.equal(step(end),end);
});
test('aisles have exclusive occupancy including departures and fast waiter returns',()=>{
  for(const initial of [hire(newGame(),'waiter',0),hire(hire(newGame(42),'waiter',2),'waiter',1)]){
    let s=openDay(initial);
    while(s.phase==='open'){
      s=step(s);
      const positions=new Set<string>();
      for(const {position:{x,z}} of [...s.customers,...(s.departures??[]),...s.employees.filter(e=>e.role==='waiter')]){
        if((x===ENTRANCE.x&&z===ENTRANCE.z)||(x===KITCHEN.x&&z===KITCHEN.z))continue;
        const k=x+','+z;
        assert.ok(!positions.has(k),'overlap at '+k+' tick '+s.tick);
        positions.add(k);
      }
    }
    assert.ok(s.tick<R.maxDayTicks);
    assert.equal(s.cash,initial.cash+s.history[0].profit);
  }
});
test('counterflow advances together and a third walker waits for a free cell',()=>{
  const s=openDay(newGame());
  s.nextArrival=100;
  const row=(x:number)=>({x,z:5});
  s.departures=[
    {id:6,position:row(2),route:[row(3),row(4)]},
    {id:7,position:row(3),route:[row(2),row(1)]},
    {id:8,position:row(1),route:[row(2),row(3)]}
  ];
  const next=step(s);
  assert.deepEqual(next.departures?.map(d=>d.position.x),[3,2,1]);
  assert.deepEqual(next.departures?.[2].route,s.departures[2].route);
});
