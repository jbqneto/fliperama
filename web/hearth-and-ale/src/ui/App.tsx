import { useEffect, useRef, useState } from 'react';
import { TavernScene } from '../rendering/TavernScene.tsx';
import type { Placement } from '../rendering/TavernScene.tsx';
import { RULES as R, TIERS } from '../simulation/config.ts';
import type { Role, Tier } from '../simulation/config.ts';
import {
  newGame,
  hire,
  fire,
  place,
  sell,
  openDay,
  step,
  payroll,
  profit,
  satisfaction,
  unlocked,
} from '../simulation/engine.ts';
import { footprint, FIXED, ENTRANCE, KITCHEN, comfortAt, key, placementError } from '../simulation/grid.ts';
import type { Cell } from '../simulation/grid.ts';
import { load, save } from '../simulation/persistence.ts';
const staffArt = new URL('../../assets/hud/clean/icon_staff.png', import.meta.url).href;
const tableArt = new URL('../../assets/hud/clean/icon_tables.png', import.meta.url).href;
const mugArt = new URL('../../assets/hud/clean/kit_meio_3.png', import.meta.url).href;
const signArt = new URL('../../assets/hud/clean/kit_meio_2.png', import.meta.url).href;

export function App() {
  const [s, setS] = useState(() => load() ?? newGame());
  const [speed, setSpeed] = useState(1);
  const [tab, setTab] = useState<'team' | 'tables' | 'finance'>('team');
  const [placement, setPlacement] = useState<Placement>(null);
  const [saveError, setSaveError] = useState('');
  const [sel, setSel] = useState(0); // seleção visual local da mesa
  const leftRef = useRef<HTMLElement>(null);
  const planning = s.phase === 'planning';
  useEffect(() => {
    if (planning || speed === 0) return;
    const interval = 350 / speed;
    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      const elapsed = Math.floor((now - last) / interval);
      if (!elapsed) return;
      last += elapsed * interval;
      setS((old) => {
        let next = old;
        for (let i = 0; i < Math.min(elapsed, 12) && next.phase === 'open'; i++) next = step(next);
        return next;
      });
    }, interval);
    return () => clearInterval(id);
  }, [planning, speed]);
  useEffect(() => {
    try {
      save(s);
      if (saveError) setSaveError('');
    } catch {
      if (!saveError) setSaveError('Não foi possível salvar neste navegador.');
    }
  }, [s, saveError]);
  function onCell(c: Cell) {
    if (!placement) return;
    const id = placement.kind === 'move' ? placement.id : undefined;
    const valid =
      !placementError(c, s.tables, id) && (id !== undefined || s.cash - R.tablePrice >= payroll(s));
    setS((old) => place(old, c, id));
    if (valid && planning) setPlacement(null);
  }
  const last = s.history.at(-1);
  const shown = planning && last ? last.profit : profit(s);
  const occupied = new Map(
    s.tables.flatMap((t) =>
      footprint(t.center).map((c, i) => [key(c), i === 0 ? 'table' : 'chair'] as const),
    ),
  );
  const fixed = new Set(FIXED.map(key));
  const waiting = s.customers.filter((c) => c.stage !== 'walking' && c.stage !== 'eating');
  const delay = Math.max(0, ...waiting.map((c) => s.tick - c.arrived));
  const minutes = 12 * 60 + (planning ? 0 : s.tick * 5);
  const time = [Math.floor(minutes / 60) % 24, minutes % 60].map((n) => String(n).padStart(2, '0')).join(':');

  const nT = s.tables.length;
  const ti = nT ? Math.min(sel, nT - 1) : -1;
  const tbl = s.tables[ti];
  const seated = tbl ? s.customers.filter((c) => c.tableId === tbl.id).length : 0;
  const comfort = tbl ? Math.max(0, Math.min(100, comfortAt(tbl.center, s.tables))) : 0;
  const sat = s.stats.ratings ? satisfaction(s) : 0;
  const pct = (n: number) => ({ width: Math.max(0, Math.min(100, n)) + '%' });
  const go = (t: 'team' | 'tables' | 'finance') => {
    leftRef.current?.scrollTo(0, 0);
    setTab(t);
    setPlacement(null);
  };
  return (
    <main className="game">
      <section className="world">
        <TavernScene speed={speed} state={s} placement={placement} onCell={onCell} />
      </section>
      <header className="top">
        <div className="brand">
          <span className="ribbon" aria-hidden="true" />
          <span className="crest" aria-hidden="true">
            <img src={mugArt} alt="" />
          </span>
          <h1>
            Hearth <span>&</span> Ale
          </h1>
        </div>
        <div className="metrics">
          <div>
            <img src={`${import.meta.env.BASE_URL}assets/ui/gold.svg`} alt="" />
            <small>Caixa</small>
            <strong>{s.cash}</strong>
          </div>
          <div>
            <img src={`${import.meta.env.BASE_URL}assets/ui/profit.svg`} alt="" />
            <small>{planning ? 'Último lucro' : 'Lucro previsto'}</small>
            <strong className={shown >= 0 ? 'positive' : 'negative'}>
              {shown >= 0 ? '+' : ''}
              {shown}
            </strong>
          </div>
          <div>
            <img src={`${import.meta.env.BASE_URL}assets/ui/reputation.svg`} alt="" />
            <small>Reputação</small>
            <strong>
              {s.reputation}%<span className="bar" aria-hidden="true"><i style={pct(s.reputation)} /></span>
            </strong>
          </div>
          <div>
            <img src={`${import.meta.env.BASE_URL}assets/ui/satisfaction.svg`} alt="" />
            <small>Satisfação</small>
            <strong>
              {s.stats.ratings ? sat + '%' : '—'}
              <span className="bar green" aria-hidden="true"><i style={pct(sat)} /></span>
            </strong>
          </div>
          <div>
            <img src={`${import.meta.env.BASE_URL}assets/ui/chair.svg`} alt="" />
            <small>Ocupação</small>
            <strong>
              {s.customers.length}/{s.tables.length * 4}
            </strong>
          </div>
          <div>
            <img src={`${import.meta.env.BASE_URL}assets/ui/calendar.svg`} alt="" />
            <small>Dia {s.day}</small>
            <strong>{time}</strong>
          </div>
        </div>
        <div className="controls">
          {!planning &&
            [0, 1, 2, 4, 8].map((n) => (
              <button
                key={n}
                aria-pressed={speed === n}
                className={speed === n ? 'active' : ''}
                onClick={() => setSpeed(n)}
              >
                {n === 0 ? 'Pausa' : n + '×'}
              </button>
            ))}
        </div>
      </header>

      <aside className="panel left" ref={leftRef} aria-label="Gestão da taverna">
        <div className="panel-title">
          <img alt="" src={tab === 'team' ? staffArt : tab === 'tables' ? tableArt : `${import.meta.env.BASE_URL}assets/ui/profit.svg`} />
          <h2>{tab === 'team' ? 'Equipe' : tab === 'tables' ? 'Salão' : 'Finanças'}</h2>
          {tab === 'team' && <b>{s.employees.length} / {R.maxCooks + R.maxWaiters}</b>}
        </div>
        {tab === 'team' && (
          <>
            <div className="section">
              {(['cook', 'waiter'] as Role[]).map((role) => {
                const count = s.employees.filter((e) => e.role === role).length;
                return (
                  <div className="employee-summary" key={role}>
                    <img alt="" src={role === 'cook' ? `${import.meta.env.BASE_URL}assets/ui/cook.svg` : `${import.meta.env.BASE_URL}assets/ui/attendant.svg`} />
                    <strong>{role === 'cook' ? 'Cozinheiros' : 'Atendentes'}</strong>
                    <b>{count} / {role === 'cook' ? R.maxCooks : R.maxWaiters}</b>
                  </div>
                );
              })}
              <details className="roster-details">
                <summary>Gerir funcionários</summary>
                {s.employees.map((e) => (
                  <div className="employee" key={e.id}>
                    <img alt="" src={e.role === 'cook' ? `${import.meta.env.BASE_URL}assets/ui/cook.svg` : `${import.meta.env.BASE_URL}assets/ui/attendant.svg`} />
                    <div>
                      <strong>{e.role === 'cook' ? 'Cozinheiro' : 'Atendente'}</strong>
                      <small>
                        {TIERS[e.role][e.tier].name} · {TIERS[e.role][e.tier].wage} ◈/dia
                      </small>
                    </div>
                    <button disabled={!planning} onClick={() => setS((old) => fire(old, e.id))}>
                      Demitir
                    </button>
                  </div>
                ))}
              </details>
            </div>
            <div className="section">
              <h3 className="hire-title">Contratar</h3>
              {(['cook', 'waiter'] as Role[]).map((role) => (
                <div key={role} className="role">
                  {TIERS[role].map((t, i) => {
                    const option = (
                      <button
                        key={t.name}
                        className="hire"
                        disabled={
                          !planning ||
                          s.cash < payroll(s) + t.wage ||
                          s.employees.filter((e) => e.role === role).length >=
                            (role === 'cook' ? R.maxCooks : R.maxWaiters)
                        }
                        onClick={() => setS((old) => hire(old, role, i as Tier))}
                      >
                        {i === 0 && <img alt="" src={role === 'cook' ? `${import.meta.env.BASE_URL}assets/ui/cook.svg` : `${import.meta.env.BASE_URL}assets/ui/attendant.svg`} />}
                        <span>
                          {i === 0 ? (role === 'cook' ? 'Cozinheiro' : 'Atendente') : t.name}
                          <small>{role === 'cook' ? `Qualidade ${t.quality}%` : `Velocidade ${t.speed}×`}</small>
                        </span>
                        <b>{t.wage} ◈/dia</b>
                        <i className="plus" aria-hidden="true">+</i>
                      </button>
                    );
                    return i === 0 ? (
                      option
                    ) : i === 1 ? (
                      <details className="tier-details" key="tiers">
                        <summary>Outros níveis de {role === 'cook' ? 'cozinha' : 'atendimento'}</summary>
                        {option}
                        {TIERS[role].slice(2).map((higher, offset) => {
                          const tier = (offset + 2) as Tier;
                          const disabled =
                            !planning ||
                            s.cash < payroll(s) + higher.wage ||
                            s.employees.filter((e) => e.role === role).length >=
                              (role === 'cook' ? R.maxCooks : R.maxWaiters);
                          return (
                            <button
                              key={higher.name}
                              className="hire"
                              disabled={disabled}
                              onClick={() => setS((old) => hire(old, role, tier))}
                            >
                              <span>
                                {higher.name}
                                <small>{role === 'cook' ? `Qualidade ${higher.quality}%` : `Velocidade ${higher.speed}×`}</small>
                              </span>
                              <b>{higher.wage} ◈/dia</b>
                              <i className="plus" aria-hidden="true">+</i>
                            </button>
                          );
                        })}
                      </details>
                    ) : null;
                  })}
                </div>
              ))}
            </div>
          </>
        )}
        {tab === 'tables' && (
          <div className="section">
            <h3>
              {s.tables.length} mesas · {s.tables.length * 4} lugares
            </h3>
            <button
              className="primary wide"
              disabled={!planning || s.cash - R.tablePrice < payroll(s)}
              onClick={() => setPlacement({ kind: 'buy' })}
            >
              + Comprar mesa · {R.tablePrice} ◈
            </button>
            {placement && (
              <button className="wide" onClick={() => setPlacement(null)}>
                Cancelar posicionamento
              </button>
            )}
            <p className="muted">Uma mesa ocupa 5 células; clique na maquete ou no grid para posicionar.</p>
            <div className="gridmap" style={{ gridTemplateColumns: `repeat(${R.width},1fr)` }}>
              {Array.from({ length: R.width * R.height }, (_, i) => {
                const c = { x: i % R.width, z: Math.floor(i / R.width) },
                  k = key(c),
                  type =
                    occupied.get(k) ??
                    (fixed.has(k)
                      ? 'fixed'
                      : k === key(ENTRANCE)
                        ? 'entry'
                        : k === key(KITCHEN)
                          ? 'entry'
                          : 'free');
                const invalid = placement
                  ? !!placementError(c, s.tables, placement.kind === 'move' ? placement.id : undefined)
                  : false;
                return (
                  <button
                    key={k}
                    className={`${type} ${placement && !invalid ? 'valid' : ''}`}
                    aria-label={`Célula ${c.x},${c.z}: ${type}`}
                    title={`${c.x}, ${c.z}`}
                    disabled={!placement || !planning || invalid}
                    onClick={() => onCell(c)}
                  >
                    {type === 'table' ? '▣' : type === 'chair' ? '·' : type === 'entry' ? '↗' : ''}
                  </button>
                );
              })}
            </div>
            <small className="muted">Marrom: mesa/cadeira · verde: posição válida · cinza: cozinha</small>
          </div>
        )}
        {tab === 'finance' && (
          <div className="section">
            <h3>{planning ? (last ? `Dia ${last.day} — fechado` : 'Antes da abertura') : 'Dia em curso'}</h3>
            {[
              ['Receita', s.stats.revenue],
              ['Ingredientes', -s.stats.ingredients],
              ['Salários', -(planning ? s.stats.wages : payroll(s))],
              ['Resultado operacional', shown],
              ['Atendidos', s.stats.served],
              ['Perdidos', s.stats.lost],
              ['Satisfação', `${satisfaction(s)}%`],
            ].map(([k, v]) => (
              <div className="line" key={k}>
                <span>{k}</span>
                <b>{v}</b>
              </div>
            ))}
            <h3>Histórico</h3>
            {s.history
              .slice(-7)
              .reverse()
              .map((r) => (
                <div key={r.day} className="line">
                  <span>
                    Dia {r.day} · {r.served} atendidos
                  </span>
                  <b className={r.profit >= 0 ? 'positive' : 'negative'}>
                    {r.profit >= 0 ? '+' : ''}
                    {r.profit}
                  </b>
                </div>
              ))}
            <p className="muted">Compras e vendas de mesas afetam caixa, não o lucro operacional.</p>
          </div>
        )}
      </aside>

      <aside className="panel right" aria-label="Mesa selecionada">
        <div className="table-head">
          <button aria-label="Mesa anterior" disabled={nT < 2} onClick={() => setSel((ti - 1 + nT) % nT)}>
            ‹
          </button>
          <h2>{tbl ? `Mesa ${tbl.id}` : 'Sem mesas'}</h2>
          <button aria-label="Próxima mesa" disabled={nT < 2} onClick={() => setSel((ti + 1) % nT)}>
            ›
          </button>
        </div>
        {tbl ? (
          <div className="table-body">
            <img className="table-art" src={tableArt} alt="" />
            <div className="stat">
              <span>Ocupação</span>
              <b>{seated}/4</b>
              <span className="bar" aria-hidden="true"><i style={pct((seated / 4) * 100)} /></span>
            </div>
            <div className="stat">
              <span>Conforto</span>
              <b>{comfort}%</b>
              <span className="bar green" aria-hidden="true"><i style={pct(comfort)} /></span>
            </div>
            <button disabled={!planning} onClick={() => setPlacement({ kind: 'move', id: tbl.id })}>
              Mover
            </button>
            <button
              disabled={!planning}
              onClick={() => {
                setPlacement(null);
                setS((old) => sell(old, tbl.id));
              }}
            >
              Vender · {R.tableResale} ◈
            </button>
          </div>
        ) : (
          <p className="muted table-body">Compre uma mesa na aba Mesas.</p>
        )}
      </aside>

      <div className="goal">
        <h2>Metas da taverna</h2>
        <strong>{unlocked(s) ? 'Meta atingida · cardápio futuro' : 'Desbloquear cardápio'}</strong>
        <span>Lucro acumulado <b>{s.cumulativeProfit} / {R.unlockProfit} ◈</b></span>
        <span>Reputação <b>{s.reputation} / {R.unlockReputation}%</b></span>
        <div className="progress">
          <i
            style={pct(
              Math.min((s.cumulativeProfit / R.unlockProfit) * 100, (s.reputation / R.unlockReputation) * 100),
            )}
          />
        </div>
      </div>

      <div className="hud-br">
        <div className="notice" role="status">
          {saveError ||
            (planning && s.day === 1 && s.employees.length === 2 && s.notice.startsWith('Contrate')
              ? 'Dica · Contrate um segundo atendente, ajuste as mesas e abra a taverna.'
              : s.notice)}
        </div>
        <div className="day">
          <small>{planning ? 'PREPARAÇÃO' : !speed ? 'PAUSA' : s.tick >= R.openTicks ? 'ENCERRANDO' : 'ABERTO'}</small>
          {!planning && (
            <>
              <div className="progress">
                <i style={{ width: Math.min(100, (s.tick / R.openTicks) * 100) + '%' }} />
              </div>
              <span>
                {waiting.length} em espera · {s.stats.lost} perdidos
              </span>
              <br />
              <span>
                {waiting.filter((c) => c.stage === 'cooking').length} em preparo ·{' '}
                {waiting.filter((c) => c.stage === 'ready').length} prontos
              </span>
              <br />
              <span className={delay > R.maxWait * 0.75 ? 'negative' : ''}>
                Maior espera {delay}/{R.maxWait} ciclos
              </span>
            </>
          )}
        </div>
        <div className="hint">
          {placement
            ? 'Clique no piso para posicionar · vermelho indica bloqueio'
            : 'Arraste para girar · scroll para zoom'}
        </div>
      </div>


      <footer className="bottom">
        <nav className="toolbar" aria-label="Ações">
          <button className={tab === 'tables' ? 'active' : ''} aria-pressed={tab === 'tables'} onClick={() => go('tables')}>
            <img src={tableArt} alt="" />
            Mesas
          </button>
          <button className={tab === 'team' ? 'active' : ''} aria-pressed={tab === 'team'} onClick={() => go('team')}>
            <img src={staffArt} alt="" />
            Equipe
          </button>
          {planning && (
            <button
              className="primary open"
              onClick={() => {
                setPlacement(null);
                setSpeed(1);
                setS((old) => openDay(old));
              }}
            >
              <img src={signArt} alt="" />
              Abrir taverna
            </button>
          )}
          <button className={tab === 'finance' ? 'active' : ''} aria-pressed={tab === 'finance'} onClick={() => go('finance')}>
            <img src={`${import.meta.env.BASE_URL}assets/ui/profit.svg`} alt="" />
            Finanças
          </button>
        </nav>
        <button
          className="newgame"
          onClick={() => {
            if (window.confirm('Apagar a partida atual?')) {
              setPlacement(null);
              setSpeed(1);
              setSel(0);
              setS(newGame());
            }
          }}
        >
          Novo jogo
        </button>
      </footer>
    </main>
  );
}
