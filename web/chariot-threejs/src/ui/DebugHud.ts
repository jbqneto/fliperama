import type { ChariotState } from '../game/vehicle/ChariotState';
import { getSpeed } from '../game/vehicle/ChariotState';
import type { AiDebugState } from '../game/ai/AiRacerController';
import type { RaceState } from '../game/race/RaceState';
import type { RacerProgress } from '../game/race/RacerProgress';
import type { RenderingDebugMetrics } from '../rendering/ThreeRenderer';

export class DebugHud {
  private readonly root = document.createElement('section');
  private readonly raceRoot = document.createElement('section');
  private readonly speed = document.createElement('dd');
  private readonly drift = document.createElement('dd');
  private readonly boost = document.createElement('dd');
  private readonly track = document.createElement('dd');
  private readonly stage = document.createElement('p');
  private readonly speedBar = this.createMeter('Speed');
  private readonly controlBar = this.createMeter('Control');
  private readonly healthBar = this.createMeter('Health');
  private readonly ai = document.createElement('p');
  private readonly race = document.createElement('p');
  private readonly results = document.createElement('section');
  private readonly rendering = document.createElement('p');

  constructor(container: HTMLElement) {
    this.root.className = 'debug-hud';
    this.raceRoot.className = 'debug-hud__race-panel';

    const title = document.createElement('h1');
    title.className = 'debug-hud__title';
    title.textContent = 'Project Chariot — MVP 1 AI Race';

    const subtitle = document.createElement('p');
    subtitle.className = 'debug-hud__subtitle';
    subtitle.textContent = 'Arcade racing prototype — double-tap ↑, tap ↓ to tune speed.';
    this.stage.className = 'debug-hud__stage';

    const meters = document.createElement('div');
    meters.className = 'debug-hud__meters';
    meters.append(this.speedBar.root, this.controlBar.root, this.healthBar.root);

    const grid = document.createElement('dl');
    grid.className = 'debug-hud__grid';

    this.appendMetric(grid, 'Speed', this.speed);
    this.appendMetric(grid, 'Drift charge', this.drift);
    this.appendMetric(grid, 'Boost', this.boost);
    this.appendMetric(grid, 'Track', this.track);

    const controls = document.createElement('p');
    controls.className = 'debug-hud__controls';
    controls.textContent = 'WASD / Arrows — drive · Space — drift · R — reset';

    this.ai.className = 'debug-hud__ai';
    this.rendering.className = 'debug-hud__rendering';
    this.race.className = 'debug-hud__race';
    this.results.className = 'debug-hud__results';
    this.results.hidden = true;
    this.root.append(title, subtitle, meters, grid, controls, this.ai, this.rendering);
    this.raceRoot.append(this.stage, this.race);
    container.appendChild(this.root);
    container.appendChild(this.raceRoot);
    container.appendChild(this.results);
  }

  update(
    state: ChariotState,
    isDriveable: boolean,
    stageId: string,
    aiDebug?: AiDebugState,
    race?: RaceState,
    progress?: RacerProgress,
  ): void {
    this.speed.textContent = `${getSpeed(state).toFixed(1)} m/s`;
    this.drift.textContent = `${Math.round(state.driftCharge * 100)}%`;
    this.boost.textContent = `${state.boostSecondsRemaining.toFixed(2)} s`;
    this.track.textContent = state.isDestroyed
      ? 'Destroyed — press R'
      : isDriveable
        ? 'OK'
        : 'Boundary';
    this.stage.textContent = `Stage: ${stageId}`;
    this.updateMeter(this.speedBar, state.speedLevel / 5);
    this.updateMeter(this.controlBar, state.controlLevel / 5);
    this.updateMeter(this.healthBar, state.health / 5);
    this.ai.textContent = aiDebug
      ? `AI ${aiDebug.id} · ${aiDebug.difficulty} · ${aiDebug.maneuverState}\nPhase ${aiDebug.trackPhase} · Line ${aiDebug.racingLineVariant}\nTarget ${aiDebug.targetSpeed.toFixed(1)} m/s · Look ${aiDebug.lookaheadMeters.toFixed(1)} m · Drift ${aiDebug.driftPhase}`
      : '';
    this.race.textContent = race
      ? `LAP ${Math.min(progress?.lap ?? 0, race.laps)}/${race.laps} · CP ${progress?.nextCheckpointIndex ?? 0}/3 · ${race.phase === 'finished' ? `WINNER: ${race.winnerId ?? '—'}` : `LEADER: ${race.ranking[0] ?? '—'}`}`
      : '';
    this.results.hidden = race?.phase !== 'finished';
    if (race?.phase === 'finished') {
      this.results.replaceChildren(
        ...[
          Object.assign(document.createElement('strong'), { textContent: 'RACE COMPLETE' }),
          Object.assign(document.createElement('p'), {
            textContent: `Winner: ${race.winnerId ?? '—'}`,
          }),
          Object.assign(document.createElement('p'), {
            textContent: race.ranking.map((id, index) => `${index + 1}. ${id}`).join(' · '),
          }),
          Object.assign(document.createElement('small'), { textContent: 'Press R to race again' }),
        ],
      );
    }
  }

  dispose(): void {
    this.root.remove();
    this.raceRoot.remove();
  }

  updateRenderingMetrics(metrics: RenderingDebugMetrics): void {
    this.rendering.textContent = `GPU · ${metrics.drawCalls} calls · ${metrics.triangles.toLocaleString()} tris · crowd ${metrics.visibleCrowdInstances} · DPR ${metrics.pixelRatio.toFixed(2)}`;
  }

  private appendMetric(container: HTMLElement, label: string, value: HTMLElement): void {
    const term = document.createElement('dt');
    term.textContent = label;
    container.append(term, value);
  }

  private createMeter(label: string): {
    root: HTMLElement;
    fill: HTMLElement;
  } {
    const root = document.createElement('div');
    root.className = 'debug-hud__meter';

    const title = document.createElement('span');
    title.textContent = label;

    const track = document.createElement('div');
    track.className = 'debug-hud__meter-track';
    track.setAttribute('role', 'progressbar');
    track.setAttribute('aria-label', label);
    track.setAttribute('aria-valuemin', '0');
    track.setAttribute('aria-valuemax', '5');

    const fill = document.createElement('div');
    fill.className = 'debug-hud__meter-fill';
    track.appendChild(fill);
    root.append(title, track);

    return { root, fill };
  }

  private updateMeter(meter: { root: HTMLElement; fill: HTMLElement }, value: number): void {
    const percentage = `${Math.round(Math.min(1, Math.max(0, value)) * 100)}%`;
    meter.fill.style.width = percentage;
  }
}
