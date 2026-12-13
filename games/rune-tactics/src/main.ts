import './style.css';
import { MAPS, SKILLS } from './config/gameConfig';
import { CampaignSystem } from './game/campaign/CampaignSystem';
import { SaveSystem } from './game/campaign/SaveSystem';
import { GameEngine, type GameSetup } from './game/GameEngine';
import { InputManager, type InteractionMode } from './input/InputManager';
import { BoardRenderer } from './rendering/BoardRenderer';
import { type SceneAtmosphereConfig, SceneManager } from './rendering/SceneManager';
import { UnitRenderer } from './rendering/UnitRenderer';
import type {
  GameEvent,
  GameStateSnapshot,
  GridCoord,
  IGameEngine,
  Phase,
  TurnState,
} from './shared/types';
import { HudManager } from './ui/HudManager';
import { ColyseusMatchClient, getMcpServerUrl } from './network/ColyseusMatchClient';
import { ONLINE_MULTIPLAYER_ENABLED } from './config/features';
import { PvPClientEngine } from './network/PvPClientEngine';
import { PvPLobbyOverlay } from './ui/PvPLobbyOverlay';
import { VsAiWizardOverlay } from './ui/VsAiWizardOverlay';
import { AgentArenaWizardOverlay } from './ui/AgentArenaWizardOverlay';
import { syncPvPDraftOverlay } from './ui/pvpDraftSync';
import type { PlayerSeat, PvPHeroClass, PvPMatchMode } from './shared/pvpTypes';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
const hudEl = document.getElementById('hud');

if (!canvas || !hudEl) {
  throw new Error('Required DOM elements #game-canvas or #hud were not found.');
}

const saveSystem = new SaveSystem(window.localStorage);
const campaignSystem = new CampaignSystem(saveSystem);

let engine: IGameEngine = new GameEngine();

const engineProxy: IGameEngine = {
  getState: () => engine.getState(),
  selectUnit: (unitId) => engine.selectUnit(unitId),
  getReachableCells: (unitId) => engine.getReachableCells(unitId),
  getPath: (from, to) => engine.getPath(from, to),
  getAttackableTargets: (unitId) => engine.getAttackableTargets(unitId),
  hasLineOfSight: (from, to) => engine.hasLineOfSight(from, to),
  getAttackRangeCells: (unitId) => engine.getAttackRangeCells(unitId),
  getSkillRangeCells: (unitId) => engine.getSkillRangeCells(unitId),
  getSkillTargetCells: (unitId) => engine.getSkillTargetCells(unitId),
  getSkillAreaCells: (targetCell, unitId) => engine.getSkillAreaCells(targetCell, unitId),
  moveSelectedUnit: (to) => engine.moveSelectedUnit(to),
  attackTarget: (targetId) => engine.attackTarget(targetId),
  useSkill: (targetCell) => engine.useSkill(targetCell),
  undoMove: () => engine.undoMove(),
  getSmartAttackPlan: (targetId) => engine.getSmartAttackPlan(targetId),
  smartAttack: (targetId) => engine.smartAttack(targetId),
  getSmartSkillPlan: (targetCell) => engine.getSmartSkillPlan(targetCell),
  smartUseSkill: (targetCell) => engine.smartUseSkill(targetCell),
  defend: () => engine.defend(),
  endPlayerTurn: () => engine.endPlayerTurn(),
  executeNextEnemyAction: () => engine.executeNextEnemyAction(),
  reset: () => engine.reset(),
  consumeEvents: () => engine.consumeEvents(),
};

const sceneManager = new SceneManager(canvas);
const boardRenderer = new BoardRenderer(sceneManager.scene);

const TURN_TIMER_SECONDS = 60;

const DEFAULT_ATMOSPHERE: SceneAtmosphereConfig = {
  backgroundColor: 0x0c1424,
  fogColor: 0x0c1424,
  fogDensity: 0.012,
  ambientColor: 0x94a3b8,
  ambientIntensity: 0.48,
  hemiSkyColor: 0x8ec5e8,
  hemiGroundColor: 0x1e3536,
  hemiIntensity: 0.62,
  dirColor: 0xfff1d6,
  dirIntensity: 1.38,
  dirPosition: [11, 18, 8],
  rimColor: 0x7dd3fc,
  rimIntensity: 0.55,
  rimPosition: [-10, 10, -11],
  pointLights: [
    { position: [-6.65, 1.75, -6.65], color: 0xf59e0b, intensity: 3.2, distance: 14, decay: 1.5 },
    { position: [6.65, 1.75, -6.65], color: 0xf59e0b, intensity: 3.2, distance: 14, decay: 1.5 },
    { position: [-6.65, 1.75, 6.65], color: 0xf59e0b, intensity: 3.2, distance: 14, decay: 1.5 },
    { position: [6.65, 1.75, 6.65], color: 0xf59e0b, intensity: 3.2, distance: 14, decay: 1.5 },
  ],
};

let mode: InteractionMode = 'default';
let hoverCell: GridCoord | null = null;
let hoverPath: GridCoord[] | null = null;
let hoverSkillArea: GridCoord[] = [];
let enemyStepTimer = 0;
let wasAnimating = false;
let lastPhase: Phase = engine.getState().phase;
let turnTimerSeconds = TURN_TIMER_SECONDS;
let lastTimerActiveId: string | null = null;
let lastTimerRound = 0;
let lastTimerTurnState: TurnState | null = null;
let isMenuOpen = true;
let isMapViewerActive = false;
let selectedViewerMapId = MAPS[0]?.id ?? 'ashen-ruins';
let campaignVictoryHandled = false;

let matchClient: ColyseusMatchClient | null = null;
let pvpEngine: PvPClientEngine | null = null;
let pvpLobbyOverlay: PvPLobbyOverlay | null = null;
let vsAiWizardOverlay: VsAiWizardOverlay | null = null;
let agentArenaWizardOverlay: AgentArenaWizardOverlay | null = null;
let currentPvPSeat: PlayerSeat | 'spectator' = 'A';
let currentPvPMatchMode: PvPMatchMode = 'HUMAN_VS_HUMAN';
let pvpDraftClasses: PvPHeroClass[] = ['knight', 'archer', 'mage'];

function clearBoardHighlights(): void {
  boardRenderer.setHighlights({
    reachable: [],
    attackable: [],
    skillTargets: [],
    skillArea: [],
    dangerCells: [],
    hoverCell: null,
    path: null,
  });
}

function renderMapInViewer(mapId: string): void {
  const map = MAPS.find((m) => m.id === mapId) ?? MAPS[0];
  if (!map) return;
  selectedViewerMapId = map.id;
  boardRenderer.buildBoard(map.gridSize, map.obstacles, {
    mapId: map.id,
    theme: map.theme,
    bridgeCells: map.bridgeCells,
  });
  sceneManager.applyAtmosphere(boardRenderer.getAtmosphere() ?? DEFAULT_ATMOSPHERE);
  clearBoardHighlights();
  hudManager.showMapViewer(MAPS, selectedViewerMapId);
}

function openMapViewer(): void {
  if (import.meta.env.VITE_RUNE_TACTICS_ENVIRONMENT !== 'development') return;
  isMapViewerActive = true;
  isMenuOpen = true;
  mode = 'default';
  clearHover();
  unitRenderer.clear();
  renderMapInViewer(selectedViewerMapId);
}

function exitMapViewer(): void {
  if (!isMapViewerActive) return;
  isMapViewerActive = false;
  isMenuOpen = true;
  hudManager.hideMapViewer();
  const state = engine.getState();
  rebuildBoardForState(state);
  syncFromEngine();
  hudManager.showModeMenu(saveSystem.load());
}

function rebuildBoardForState(state: GameStateSnapshot): void {
  const map = MAPS.find((m) => m.id === state.mapId);
  boardRenderer.buildBoard(
    state.gridSize,
    state.obstacleDefs,
    map ? { mapId: map.id, theme: map.theme, bridgeCells: map.bridgeCells } : state.mapId
  );
  sceneManager.applyAtmosphere(boardRenderer.getAtmosphere() ?? DEFAULT_ATMOSPHERE);
}

function getUniqueDangerCells(state: GameStateSnapshot): GridCoord[] {
  const seen = new Set<string>();
  const cells: GridCoord[] = [];
  for (const pending of state.pendingAttacks) {
    for (const cell of pending.targetCells) {
      const key = `${cell.x},${cell.y}`;
      if (!seen.has(key)) {
        seen.add(key);
        cells.push(cell);
      }
    }
  }
  return cells;
}

function startBattleWithSetup(setup: GameSetup): void {
  engine = new GameEngine(setup);
  // Restore Math.PI / 4 camera for PvE
  sceneManager.setAzimuth(Math.PI / 4, true);
  const state = engine.getState();
  rebuildBoardForState(state);
  mode = 'default';
  clearHover();
  enemyStepTimer = 0;
  turnTimerSeconds = TURN_TIMER_SECONDS;
  lastTimerActiveId = null;
  lastTimerRound = 0;
  lastTimerTurnState = null;
  lastPhase = state.phase;
  campaignVictoryHandled = false;
  isMenuOpen = false;
  hudManager.setSpectatorMode(false);
  hudManager.hideOverlays();
  syncFromEngine();
}

function startQuickBattle(): void {
  startBattleWithSetup({ mode: 'quick-battle' });
}

function startNewCampaign(): void {
  campaignSystem.startNewCampaign();
  startBattleWithSetup(campaignSystem.createStageGameSetup());
}

function continueCampaign(): void {
  const loaded = campaignSystem.loadCampaign();
  if (!loaded) {
    hudManager.showModeMenu(null);
    return;
  }

  if (loaded.status === 'between_stages') {
    isMenuOpen = true;
    hudManager.showCampOverlay(loaded, campaignSystem.canAdvanceToNextStage());
    return;
  }

  if (loaded.status === 'completed') {
    isMenuOpen = true;
    hudManager.showCampaignCompletedOverlay();
    return;
  }

  startBattleWithSetup(campaignSystem.createStageGameSetup());
}

function handleEndTurn(): void {
  if (isMenuOpen || unitRenderer.isAnimating || engine.getState().turnState !== 'player_unit_active') {
    return;
  }
  const res = engine.endPlayerTurn();
  if (res.ok) {
    mode = 'default';
    clearHover();
    enemyStepTimer = 0.25;
    syncFromEngine();
  }
}

function handleDefend(): void {
  if (isMenuOpen || unitRenderer.isAnimating || engine.getState().turnState !== 'player_unit_active') {
    return;
  }
  const res = engine.defend();
  if (res.ok) {
    mode = 'default';
    clearHover();
    syncFromEngine();
  }
}

function getMatchClient(): ColyseusMatchClient {
  if (!matchClient) {
    matchClient = new ColyseusMatchClient();
    matchClient.onDrop(() => {
      hudManager.setPvPReconnecting(true);
    });
    matchClient.onReconnect(() => {
      hudManager.setPvPReconnecting(false);
    });
    matchClient.onError((_code, msg) => {
      hudManager.showFeedback(msg || 'Network error');
    });
    matchClient.onLeave(() => {
      hudManager.setPvPReconnecting(false);
      hudManager.setPvPPause(false);
      hudManager.setPvPOpponent(null);
      hudManager.setMcpInstructionsContext(null);
    });
    matchClient.onMatchInit((data) => {
      currentPvPSeat = data.mySeat;
      const oppSeatKey = data.mySeat === 'B' ? 'A' : 'B';
      const oppSeat = (data.state.seats as any)?.[oppSeatKey];
      hudManager.setPvPOpponent({
        displayName: oppSeat?.displayName,
        actorType: oppSeat?.actorType || 'human',
      });
      if (data.state.mode === 'HUMAN_VS_AGENT' || oppSeat?.actorType === 'mcp-agent' || currentPvPMatchMode === 'HUMAN_VS_AGENT') {
        const wizState = vsAiWizardOverlay?.getState();
        hudManager.setMcpInstructionsContext({
          mcpUrl: wizState?.mcpUrl ?? getMcpServerUrl(),
          roomId: wizState?.inviteCode ?? data.state.matchId,
          pairingCode: wizState?.pairingCode ?? null,
          pairingConsumed: true,
          agentKind: wizState?.agentKind ?? 'claude-code',
        });
      } else {
        hudManager.setMcpInstructionsContext(null);
      }
      if (!pvpEngine) {
        pvpEngine = new PvPClientEngine({
          mySeat: data.mySeat,
          client: matchClient!,
          initialState: data.state,
          initialLegalActions: data.legalActions ?? undefined,
          onErrorFeedback: (msg) => hudManager.showFeedback(msg),
        });
      } else {
        pvpEngine.handleMatchInit(data);
      }
      engine = pvpEngine;
      isMenuOpen = false;
      pvpLobbyOverlay?.hide();
      vsAiWizardOverlay?.hide();
      agentArenaWizardOverlay?.close();
      hudManager.hideOverlays();

      if (data.mySeat === 'spectator') {
        const nameA = (data.state.seats as any)?.A?.displayName || matchClient?.getSeatDisplayName('A') || 'Agente 1';
        const nameB = (data.state.seats as any)?.B?.displayName || matchClient?.getSeatDisplayName('B') || 'Agente 2';
        hudManager.setSpectatorMode(true, { agentA: nameA, agentB: nameB });
      } else {
        hudManager.setSpectatorMode(false);
      }

      // 180° camera for Seat B, 45° for Seat A / spectator
      if (data.mySeat === 'B') {
        sceneManager.setAzimuth((5 * Math.PI) / 4, true);
      } else {
        sceneManager.setAzimuth(Math.PI / 4, true);
      }

      rebuildBoardForState(engine.getState());
      syncFromEngine();
    });
    matchClient.onMatchEvents((data) => {
      pvpEngine?.handleMatchEvents(data);
      if (currentPvPSeat === 'spectator' && data.state?.seats) {
        const nameA = (data.state.seats as any)?.A?.displayName || matchClient?.getSeatDisplayName('A');
        const nameB = (data.state.seats as any)?.B?.displayName || matchClient?.getSeatDisplayName('B');
        if (nameA || nameB) {
          hudManager.setSpectatorMode(true, {
            agentA: nameA || 'Agente 1',
            agentB: nameB || 'Agente 2',
          });
        }
      }
      hudManager.setMatchLastAction(data.events, engine.getState().units);
      syncFromEngine();
    });
    matchClient.onLegalActions((data) => {
      pvpEngine?.handleLegalActions(data);
      refreshHighlights();
      const state = engine.getState();
      const hasSkillTargets = state.selectedUnitId ? engine.getSkillTargetCells().length > 0 : false;
      hudManager.update(state, mode, unitRenderer.isAnimating, hasSkillTargets);
    });
    matchClient.onCommandResult((data) => {
      pvpEngine?.handleCommandResult(data);
      if (!data.ok) {
        hudManager.showFeedback(data.message);
      }
    });
    matchClient.onRoomPhase((phase) => {
      if (
        (phase === 'CHARACTER_SELECTION' || phase === 'WAITING_FOR_READY') &&
        !pvpLobbyOverlay?.isInDraft() &&
        currentPvPSeat !== 'spectator'
      ) {
        isMenuOpen = true;
        const safeSeat: PlayerSeat = currentPvPSeat === 'B' ? 'B' : 'A';
        const oppActorType = matchClient?.getSeatActorType(safeSeat === 'A' ? 'B' : 'A') || 'human';
        const myActorType = matchClient?.getSeatActorType(safeSeat) || 'human';
        pvpLobbyOverlay?.showDraft(
          safeSeat,
          pvpDraftClasses,
          false,
          {
            displayName: 'Opponent',
            connected: true,
            ready: false,
            selectedCount: 3,
            actorType: oppActorType,
          },
          myActorType
        );
      }
    });
    const syncDraft = (phase: string | undefined, seats: Parameters<typeof syncPvPDraftOverlay>[0]['seats']) =>
      syncPvPDraftOverlay({
        overlay: pvpLobbyOverlay,
        mySeat: currentPvPSeat === 'B' ? 'B' : 'A',
        draftClasses: pvpDraftClasses,
        phase,
        seats,
        onOpponentUpdate: (info) => hudManager.setPvPOpponent(info),
        onOpenMenu: (open) => {
          isMenuOpen = open;
        },
        publishDraft: (classes) => matchClient?.selectClasses(classes),
      });
    let lastAiSyncKey = '';
    const syncVsAiSeatADraft = (phase: string, seatA?: { selectedClasses?: PvPHeroClass[]; ready?: boolean } | null) => {
      if (currentPvPMatchMode !== 'HUMAN_VS_AGENT' || pvpDraftClasses.length !== 3) return;
      if (phase !== 'CHARACTER_SELECTION' && phase !== 'WAITING_FOR_READY') {
        lastAiSyncKey = '';
        return;
      }
      const selected = seatA?.selectedClasses ?? [];
      if (selected.length !== 3 || selected.join(',') !== pvpDraftClasses.join(',')) {
        const key = `select:${phase}:${pvpDraftClasses.join(',')}`;
        if (key !== lastAiSyncKey) {
          lastAiSyncKey = key;
          matchClient?.selectClasses(pvpDraftClasses);
        }
        return;
      }
      if (!seatA?.ready) {
        const key = `ready:${phase}:${selected.join(',')}`;
        if (key !== lastAiSyncKey) {
          lastAiSyncKey = key;
          matchClient?.setReady(true);
        }
      }
    };
    matchClient.onLobbyState((lobby) => {
      if (agentArenaWizardOverlay?.isVisible()) {
        agentArenaWizardOverlay.updateLobbyState(lobby);
        return;
      }
      if (vsAiWizardOverlay?.isOpen()) {
        syncVsAiSeatADraft(lobby.phase, lobby.seats.A);
        vsAiWizardOverlay.updateFromServer({
          phase: lobby.phase,
          pairingExpiresAt: lobby.pairingExpiresAt,
          pairingConsumed: lobby.pairingConsumed,
          seatA: {
            displayName: lobby.seats.A.displayName,
            connected: lobby.seats.A.connected,
            ready: lobby.seats.A.ready,
            selectedClasses: [...(lobby.seats.A.selectedClasses ?? [])],
            actorType: lobby.seats.A.actorType,
          },
          seatB: {
            displayName: lobby.seats.B.displayName,
            connected: lobby.seats.B.connected,
            ready: lobby.seats.B.ready,
            selectedClasses: [...(lobby.seats.B.selectedClasses ?? [])],
            actorType: lobby.seats.B.actorType,
          },
        });
        return;
      }
      syncDraft(lobby.phase, lobby.seats);
    });
    matchClient.onRoomStateChange((roomState: any) => {
      if (!roomState) return;
      const phase = roomState.roomPhase;
      if (agentArenaWizardOverlay?.isVisible()) {
        const getSeat = (key: PlayerSeat) =>
          typeof roomState.seats?.get === 'function' ? roomState.seats.get(key) : roomState.seats?.[key];
        const sA = getSeat('A');
        const sB = getSeat('B');
        agentArenaWizardOverlay.updateLobbyState({
          phase,
          startingTeam: roomState.startingTeam ?? 'teamA',
          pairingExpiresAt: roomState.pairingExpiresAt ?? null,
          pairingConsumed: roomState.pairingConsumed,
          pairingConsumedA: roomState.pairingConsumedA,
          pairingConsumedB: roomState.pairingConsumedB,
          seats: {
            A: {
              seat: 'A',
              displayName: sA?.displayName ?? 'Agente 1',
              connected: !!sA?.connected,
              ready: !!sA?.ready,
              selectedClasses: sA ? (Array.from(sA.selectedClasses ?? []) as PvPHeroClass[]) : [],
              rematchRequested: false,
              actorType: sA?.actorType,
            },
            B: {
              seat: 'B',
              displayName: sB?.displayName ?? 'Agente 2',
              connected: !!sB?.connected,
              ready: !!sB?.ready,
              selectedClasses: sB ? (Array.from(sB.selectedClasses ?? []) as PvPHeroClass[]) : [],
              rematchRequested: false,
              actorType: sB?.actorType,
            },
          },
        });
        return;
      }
      if (vsAiWizardOverlay?.isOpen()) {
        const getSeat = (key: PlayerSeat) =>
          typeof roomState.seats?.get === 'function' ? roomState.seats.get(key) : roomState.seats?.[key];
        const sA = getSeat('A');
        const sB = getSeat('B');
        const seatAClasses = sA ? (Array.from(sA.selectedClasses ?? []) as PvPHeroClass[]) : [];
        syncVsAiSeatADraft(phase, sA ? { selectedClasses: seatAClasses, ready: !!sA.ready } : null);
        vsAiWizardOverlay.updateFromServer({
          phase,
          pairingExpiresAt: roomState.pairingExpiresAt ?? null,
          pairingConsumed: roomState.pairingConsumed,
          seatA: sA
            ? {
                displayName: sA.displayName,
                connected: !!sA.connected,
                ready: !!sA.ready,
                selectedClasses: Array.from(sA.selectedClasses ?? []) as PvPHeroClass[],
                actorId: sA.actorId ?? null,
                actorType: sA.actorType,
              }
            : undefined,
          seatB: sB
            ? {
                displayName: sB.displayName,
                connected: !!sB.connected,
                ready: !!sB.ready,
                selectedClasses: Array.from(sB.selectedClasses ?? []) as PvPHeroClass[],
                actorId: sB.actorId ?? null,
                actorType: sB.actorType,
              }
            : undefined,
        });
        return;
      }
      const handledDraft = syncDraft(phase, roomState.seats);
      if (!handledDraft && phase === 'WAITING_FOR_PLAYER') {
        if (roomState.inviteCode) {
          pvpLobbyOverlay?.showWaitingForPlayer(roomState.inviteCode);
        }
      }
    });
  }
  return matchClient;
}

function getPvPLobbyOverlay(): PvPLobbyOverlay {
  if (!pvpLobbyOverlay) {
    pvpLobbyOverlay = new PvPLobbyOverlay(hudEl!, {
      onCreateRoom: async (displayName) => {
        const client = getMatchClient();
        const session = await client.acquireSession(displayName);
        const roomMeta = await client.createRoom(session.sessionToken, 'HUMAN_VS_HUMAN');
        currentPvPSeat = 'A';
        currentPvPMatchMode = 'HUMAN_VS_HUMAN';
        await client.joinRoom(roomMeta.roomId, session.sessionToken, roomMeta.inviteCode);
        pvpLobbyOverlay?.showWaitingForPlayer(roomMeta.inviteCode);
      },
      onJoinRoom: async (inviteCode, displayName) => {
        const client = getMatchClient();
        const session = await client.acquireSession(displayName);
        const roomMeta = await client.lookupRoom(inviteCode, session.sessionToken);
        currentPvPSeat = 'B';
        currentPvPMatchMode = roomMeta.mode ?? 'HUMAN_VS_HUMAN';
        await client.joinRoom(roomMeta.roomId, session.sessionToken, inviteCode);
      },
      onReconnect: async () => {
        const client = getMatchClient();
        await client.reconnect();
      },
      onDiscardReconnect: () => {
        const client = getMatchClient();
        client.clearStoredReconnectionToken();
      },
      onSelectClasses: (classes) => {
        pvpDraftClasses = [...classes];
        const client = getMatchClient();
        client.selectClasses(classes);
      },
      onToggleReady: (ready) => {
        const client = getMatchClient();
        client.setReady(ready);
      },
      onLeaveRoom: () => {
        const client = getMatchClient();
        client.leave();
        isMenuOpen = true;
        hudManager.showModeMenu(saveSystem.load());
      },
      onBackToMenu: () => {
        isMenuOpen = true;
        hudManager.showModeMenu(saveSystem.load());
      },
    });
  }
  return pvpLobbyOverlay;
}

function openPvPLobby(initialInviteCode?: string): void {
  if (!ONLINE_MULTIPLAYER_ENABLED) return;
  const client = getMatchClient();
  const hasReconnect = !!client.getStoredReconnectionToken();
  hudManager.hideOverlays();
  vsAiWizardOverlay?.hide();
  agentArenaWizardOverlay?.close();
  isMenuOpen = true;
  getPvPLobbyOverlay().showLobby(hasReconnect, initialInviteCode);
}

function getVsAiWizardOverlay(): VsAiWizardOverlay {
  if (!vsAiWizardOverlay) {
    vsAiWizardOverlay = new VsAiWizardOverlay(hudEl!, {
      onCreateAgentMatch: async (displayName, classes) => {
        const client = getMatchClient();
        const session = await client.acquireSession(displayName, 'human');
        const roomMeta = await client.createRoom(session.sessionToken, 'HUMAN_VS_AGENT');
        currentPvPSeat = 'A';
        currentPvPMatchMode = 'HUMAN_VS_AGENT';
        pvpDraftClasses = [...classes];
        await client.joinRoom(roomMeta.roomId, session.sessionToken, roomMeta.inviteCode);
        client.selectClasses(classes);
        client.setReady(true);
        return {
          roomId: roomMeta.roomId,
          inviteCode: roomMeta.inviteCode,
          pairingCode: roomMeta.pairingCode ?? '',
          pairingExpiresAt: roomMeta.pairingExpiresAt ?? null,
        };
      },
      onRegeneratePairingCode: async (inviteCode) => {
        const client = getMatchClient();
        const session = await client.acquireSession(undefined, 'human');
        const res = await client.regeneratePairingCode(inviteCode, session.sessionToken);
        return {
          pairingCode: res.pairingCode,
          pairingExpiresAt: res.pairingExpiresAt,
        };
      },
      onCheckServerHealth: async () => {
        const client = getMatchClient();
        return client.checkServerHealth();
      },
      onCancelAndLeave: () => {
        const client = getMatchClient();
        client.leave();
        vsAiWizardOverlay?.hide();
        isMenuOpen = true;
        hudManager.showModeMenu(saveSystem.load());
      },
      onBackToMenu: () => {
        isMenuOpen = true;
        hudManager.showModeMenu(saveSystem.load());
      },
    });
  }
  return vsAiWizardOverlay;
}

function openVsAiWizard(): void {
  if (!ONLINE_MULTIPLAYER_ENABLED) return;
  hudManager.hideOverlays();
  pvpLobbyOverlay?.hide();
  agentArenaWizardOverlay?.close();
  isMenuOpen = true;
  getVsAiWizardOverlay().open();
}

function getAgentArenaWizardOverlay(): AgentArenaWizardOverlay {
  if (!agentArenaWizardOverlay) {
    agentArenaWizardOverlay = new AgentArenaWizardOverlay(hudEl!, {
      onCreateArena: async () => {
        const client = getMatchClient();
        const session = await client.acquireSession('Observador', 'human');
        const roomMeta = await client.createRoom(session.sessionToken, 'AGENT_VS_AGENT');
        currentPvPMatchMode = 'AGENT_VS_AGENT';
        await client.joinRoom(roomMeta.roomId, session.sessionToken, roomMeta.inviteCode, true);
        return {
          roomId: roomMeta.roomId,
          inviteCode: roomMeta.inviteCode,
          pairingCodeA: roomMeta.pairingCodeA ?? '',
          pairingCodeB: roomMeta.pairingCodeB ?? '',
          pairingExpiresAt: roomMeta.pairingExpiresAt ?? null,
        };
      },
      onSpectate: async (inviteCode: string) => {
        agentArenaWizardOverlay?.close();
        await spectateMatch(inviteCode);
      },
      onRegeneratePairing: async (targetSeat) => {
        const client = getMatchClient();
        const session = await client.acquireSession(undefined, 'human');
        const inviteCode = agentArenaWizardOverlay?.getState().inviteCode ?? '';
        const res = await client.regeneratePairingCode(inviteCode, session.sessionToken, targetSeat);
        return {
          pairingCode: res.pairingCode,
        };
      },
      onCancel: () => {
        const client = getMatchClient();
        client.leave();
        agentArenaWizardOverlay?.close();
        isMenuOpen = true;
        hudManager.showModeMenu(saveSystem.load());
      },
    });
  }
  return agentArenaWizardOverlay;
}

function openAgentArenaWizard(initialTab: 'create' | 'watch' = 'create'): void {
  if (!ONLINE_MULTIPLAYER_ENABLED) return;
  hudManager.hideOverlays();
  pvpLobbyOverlay?.hide();
  vsAiWizardOverlay?.hide();
  isMenuOpen = true;
  getAgentArenaWizardOverlay().open(initialTab);
}

async function spectateMatch(inviteCode: string): Promise<void> {
  const client = getMatchClient();
  const normalized = inviteCode.trim().toUpperCase();
  hudManager.hideOverlays();
  hudManager.hideModeMenu();
  pvpLobbyOverlay?.hide();
  vsAiWizardOverlay?.hide();
  agentArenaWizardOverlay?.close();
  isMenuOpen = false;
  hudManager.showFeedback(`Conectando como observador (${normalized})...`);
  try {
    const session = await client.acquireSession('Espectador', 'human');
    const roomMeta = await client.lookupRoom(normalized, session.sessionToken);
    currentPvPMatchMode = roomMeta.mode ?? 'AGENT_VS_AGENT';
    currentPvPSeat = 'spectator';
    await client.joinRoom(roomMeta.roomId, session.sessionToken, normalized, true);
    hudManager.setSpectatorMode(true, {
      agentA: client.getSeatDisplayName('A') || 'Agente 1',
      agentB: client.getSeatDisplayName('B') || 'Agente 2',
    });
  } catch (err) {
    hudManager.showFeedback(err instanceof Error ? err.message : 'Não foi possível assistir à partida.');
    isMenuOpen = true;
    hudManager.showModeMenu(saveSystem.load());
  }
}

async function joinDuelAsFriendGuest(inviteCode: string, pairingCodeB?: string | null): Promise<void> {
  const client = getMatchClient();
  const normalized = inviteCode.trim().toUpperCase();
  hudManager.hideOverlays();
  hudManager.hideModeMenu();
  pvpLobbyOverlay?.hide();
  vsAiWizardOverlay?.hide();
  isMenuOpen = true;
  hudManager.showFeedback(`Conectando ao duelo (${normalized})...`);
  try {
    const session = await client.acquireSession('Observador', 'human');
    const roomMeta = await client.lookupRoom(normalized, session.sessionToken);
    currentPvPMatchMode = 'AGENT_VS_AGENT';
    currentPvPSeat = 'spectator';
    await client.joinRoom(roomMeta.roomId, session.sessionToken, normalized, true);
    hudManager.setSpectatorMode(true, {
      agentA: client.getSeatDisplayName('A') || 'Agente 1',
      agentB: client.getSeatDisplayName('B') || 'Agente 2',
    });
    getAgentArenaWizardOverlay().openFriendChallenge(normalized, pairingCodeB ?? null);
  } catch (err) {
    hudManager.showFeedback(err instanceof Error ? err.message : 'Não foi possível acessar a arena de duelo.');
    isMenuOpen = true;
    hudManager.showModeMenu(saveSystem.load());
  }
}

const hudManager = new HudManager(hudEl, {
  onSelectUnit: (_unitId) => {
    // V2.1: manual unit switching is locked by fixed turn order.
  },
  onSetMode: (nextMode) => {
    if (isMenuOpen || unitRenderer.isAnimating || engine.getState().phase !== 'player') return;
    mode = mode === nextMode && nextMode !== 'default' ? 'default' : nextMode;
    clearHover();
    refreshHighlights();
    const state = engine.getState();
    const hasSkillTargets = state.selectedUnitId
      ? engine.getSkillTargetCells().length > 0
      : false;
    hudManager.update(state, mode, unitRenderer.isAnimating, hasSkillTargets);
  },
  onDefend: handleDefend,
  onUndoMove: () => {
    if (isMenuOpen || unitRenderer.isAnimating || engine.getState().turnState !== 'player_unit_active') {
      return;
    }
    const res = engine.undoMove();
    if (res.ok) {
      mode = 'default';
      clearHover();
      syncFromEngine();
    }
  },
  onEndTurn: handleEndTurn,
  onReset: () => {
    const current = engine.getState();
    if (current.mode === 'pvp') {
      return;
    }
    if (current.mode === 'campaign') {
      campaignSystem.restartCurrentStage();
      startBattleWithSetup(campaignSystem.createStageGameSetup());
      return;
    }
    engine.reset();
    sceneManager.setAzimuth(Math.PI / 4, true);
    const newState = engine.getState();
    rebuildBoardForState(newState);
    mode = 'default';
    clearHover();
    enemyStepTimer = 0;
    turnTimerSeconds = TURN_TIMER_SECONDS;
    lastTimerActiveId = null;
    lastTimerRound = 0;
    lastTimerTurnState = null;
    campaignVictoryHandled = false;
    hudManager.hideOverlays();
    syncFromEngine();
  },
  onNewCampaign: startNewCampaign,
  onContinueCampaign: continueCampaign,
  onQuickBattle: startQuickBattle,
  onVsAi: () => openVsAiWizard(),
  onAgentVsAgent: () => openAgentArenaWizard('create'),
  onWatchMatch: () => openAgentArenaWizard('watch'),
  onPvPBattle: () => openPvPLobby(),
  onForfeit: () => {
    matchClient?.forfeit();
  },
  onRequestRematch: () => {
    matchClient?.requestRematch();
    hudManager.showFeedback('Rematch requested — waiting for opponent...');
  },
  onOpenMenu: () => {
    if (engine.getState().mode === 'pvp') {
      matchClient?.leave();
      hudManager.setSpectatorMode(false);
    }
    agentArenaWizardOverlay?.close();
    isMenuOpen = true;
    hudManager.showModeMenu(saveSystem.load());
  },
  onAllocateAttribute: (heroId, attr) => {
    const res = campaignSystem.allocateHeroAttribute(heroId, attr);
    if (res.ok) {
      hudManager.showCampOverlay(res.state, campaignSystem.canAdvanceToNextStage());
    } else {
      hudManager.showFeedback(res.reason);
    }
  },
  onAdvanceStage: () => {
    const res = campaignSystem.advanceToNextStage();
    if (!res.ok) {
      hudManager.showFeedback(res.reason);
      return;
    }
    startBattleWithSetup(campaignSystem.createStageGameSetup());
  },
  onRestartStageCheckpoint: () => {
    campaignSystem.restartCurrentStage();
    startBattleWithSetup(campaignSystem.createStageGameSetup());
  },
  onOpenMapViewer: openMapViewer,
  onSelectViewerMap: renderMapInViewer,
  onExitMapViewer: exitMapViewer,
});

window.addEventListener(
  'wheel',
  (e) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
    }
  },
  { passive: false }
);

window.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && (e.key === '+' || e.key === '-' || e.key === '=' || e.key === '0')) {
    e.preventDefault();
    return;
  }
  if (e.repeat) return;
  const tag = (e.target as HTMLElement | null)?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  if (e.key === 'e' || e.key === 'E') {
    handleEndTurn();
  } else if (e.key === 'g' || e.key === 'G') {
    handleDefend();
  }
});

const unitRenderer = new UnitRenderer(
  sceneManager.scene,
  boardRenderer,
  hudManager.healthBarsLayer
);

function clearHover(): void {
  hoverCell = null;
  hoverPath = null;
  hoverSkillArea = [];
}

function refreshHighlights(): void {
  const state = engine.getState();
  const dangerCells = getUniqueDangerCells(state);

  if (state.phase !== 'player' || unitRenderer.isAnimating || !state.selectedUnitId) {
    boardRenderer.setHighlights({
      reachable: [],
      attackable: [],
      skillTargets: [],
      skillArea: [],
      dangerCells,
      hoverCell: null,
      path: null,
    });
    return;
  }

  if (mode === 'skill') {
    const selected = state.units.find((u) => u.id === state.selectedUnitId);
    const skillMode = selected?.skillId ? SKILLS[selected.skillId].targetTeam : 'enemy';
    boardRenderer.setHighlights({
      reachable: [],
      attackable: [],
      skillRangeCells: engine.getSkillRangeCells(),
      skillTargets: engine.getSkillTargetCells(),
      skillArea: hoverSkillArea,
      skillMode,
      dangerCells,
      hoverCell,
      path: null,
    });
    return;
  }

  if (mode === 'attack') {
    boardRenderer.setHighlights({
      reachable: [],
      attackRangeCells: engine.getAttackRangeCells(),
      attackable: engine.getAttackableTargets().map((u) => u.pos),
      skillTargets: [],
      skillArea: [],
      dangerCells,
      hoverCell,
      path: null,
    });
    return;
  }

  boardRenderer.setHighlights({
    reachable: engine.getReachableCells(),
    attackable: engine.getAttackableTargets().map((u) => u.pos),
    skillTargets: [],
    skillArea: [],
    dangerCells,
    hoverCell,
    path: hoverPath,
  });
}

function emitCombatFeedback(events: GameEvent[]): void {
  const units = engine.getState().units;
  for (const ev of events) {
    if (ev.type === 'skillUsed') {
      const caster = units.find((u) => u.id === ev.casterId);
      if (caster) {
        hudManager.showFeedback(`${caster.name} used ${caster.skillName ?? ev.skillId}!`);
      }
    } else if (ev.type === 'unitHealed') {
      const caster = units.find((u) => u.id === ev.casterId);
      const target = units.find((u) => u.id === ev.targetId);
      if (caster && target) {
        hudManager.showFeedback(`${caster.name} healed ${target.name} (+${ev.amount} HP)!`);
      }
    } else if (ev.type === 'unitGuarded') {
      const unit = units.find((u) => u.id === ev.unitId);
      if (unit) {
        hudManager.showFeedback(`${unit.name} assumed a defensive stance (-50% damage)!`);
      }
    } else if (ev.type === 'attackPrepared') {
      const caster = units.find((u) => u.id === ev.pendingAttack.casterId);
      hudManager.showFeedback(
        `${caster?.name ?? 'Enemy'} is preparing ${ev.pendingAttack.skillName}!`
      );
    } else if (ev.type === 'pendingAttackResolved') {
      const caster = units.find((u) => u.id === ev.casterId);
      hudManager.showFeedback(
        `${caster?.name ?? 'Enemy'} unleashed ${ev.skillName}!`
      );
    } else if (ev.type === 'attackCancelled') {
      const caster = units.find((u) => u.id === ev.casterId);
      hudManager.showFeedback(
        `${caster?.name ?? 'Enemy'}'s telegraphed attack was cancelled!`
      );
    } else if (ev.type === 'bossPhaseChanged') {
      const boss = units.find((u) => u.id === ev.unitId);
      hudManager.showFeedback(
        `🔥 ${boss?.name ?? 'Ashen Guardian'} entered Phase 2: Ashen Fury!`
      );
    } else if (ev.type === 'unitAttacked' && !ev.skillId) {
      const attacker = units.find((u) => u.id === ev.attackerId);
      const target = units.find((u) => u.id === ev.targetId);
      if (attacker && target) {
        const guardNote = ev.wasGuarded ? ' (🛡 -50%)' : '';
        hudManager.showFeedback(`${attacker.name} dealt ${ev.damage} damage to ${target.name}${guardNote}!`);
      }
    }
  }
}

function handleCampaignVictoryIfNeeded(state: GameStateSnapshot): void {
  if (
    state.mode !== 'campaign' ||
    state.phase !== 'victory' ||
    unitRenderer.isAnimating ||
    campaignVictoryHandled
  ) {
    return;
  }

  campaignVictoryHandled = true;
  isMenuOpen = true;
  const updated = campaignSystem.completeStage(state);
  if (updated.status === 'completed') {
    hudManager.showCampaignCompletedOverlay();
  } else {
    hudManager.showCampOverlay(updated, campaignSystem.canAdvanceToNextStage());
  }
}

function updateTurnTimerState(state: GameStateSnapshot): void {
  if (state.mode === 'pvp') {
    if (state.pvp?.turnDeadlineMs) {
      const remaining = Math.max(0, (state.pvp.turnDeadlineMs - Date.now()) / 1000);
      const maxSeconds = currentPvPMatchMode === 'HUMAN_VS_AGENT' ? 180 : 60;
      hudManager.updateTurnTimer(remaining, maxSeconds);
    } else {
      hudManager.updateTurnTimer(null);
    }
    return;
  }

  if (state.turnState === 'player_unit_active') {
    const unitChanged = state.activeUnitId !== lastTimerActiveId;
    const roundChanged = state.round !== lastTimerRound;
    const resumedPlayer = lastTimerTurnState !== 'player_unit_active';
    if (unitChanged || roundChanged || resumedPlayer) {
      turnTimerSeconds = TURN_TIMER_SECONDS;
      lastTimerActiveId = state.activeUnitId;
      lastTimerRound = state.round;
    }
    hudManager.updateTurnTimer(Math.ceil(turnTimerSeconds));
  } else {
    hudManager.updateTurnTimer(null);
  }
  lastTimerTurnState = state.turnState;
}

function syncFromEngine(): void {
  const events = engine.consumeEvents();
  if (events.length > 0) {
    unitRenderer.enqueueEvents(events);
    emitCombatFeedback(events);
  }

  const state = engine.getState();
  if (lastPhase !== 'enemy' && state.phase === 'enemy') {
    enemyStepTimer = 0.25;
    mode = 'default';
  }
  lastPhase = state.phase;

  const isBattleOver = state.phase === 'victory' || state.phase === 'defeat';
  unitRenderer.syncUnits(
    state.units,
    state.selectedUnitId,
    state.turnOrder,
    state.activeUnitId,
    state.mode === 'pvp',
    !isBattleOver
  );
  refreshHighlights();

  const hasSkillTargets = state.selectedUnitId
    ? engine.getSkillTargetCells().length > 0
    : false;
  hudManager.update(state, mode, unitRenderer.isAnimating, hasSkillTargets);
  updateTurnTimerState(state);
  handleCampaignVictoryIfNeeded(state);
}

new InputManager(
  canvas,
  sceneManager.camera,
  engineProxy,
  boardRenderer,
  unitRenderer,
  {
    getMode: () => mode,
    setMode: (nextMode) => {
      mode = nextMode;
    },
    onHoverChange: (cell, path, skillArea) => {
      if (isMapViewerActive) return;
      hoverCell = cell;
      hoverPath = path;
      hoverSkillArea = skillArea;
      refreshHighlights();
    },
    onActionExecuted: () => {
      if (isMapViewerActive) return;
      clearHover();
      syncFromEngine();
    },
    onFeedback: (message) => {
      hudManager.showFeedback(message);
    },
  },
  sceneManager.cameraController
);

// Initial setup: check URL params before deciding to show mode menu
const initialState = engine.getState();
rebuildBoardForState(initialState);
syncFromEngine();

const urlParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
const watchCode = urlParams?.get('watch') || urlParams?.get('spectate');
const duelCode = urlParams?.get('duel') || urlParams?.get('challenge');
const duelPairingCode = urlParams?.get('code') || urlParams?.get('pairing');
const pvpCodeFromUrl = urlParams?.get('pvp');

if (ONLINE_MULTIPLAYER_ENABLED && duelCode && duelCode.trim().length > 0) {
  isMenuOpen = false;
  hudManager.hideModeMenu();
  hudManager.hideOverlays();
  void joinDuelAsFriendGuest(duelCode.trim().toUpperCase(), duelPairingCode?.trim() || null);
} else if (ONLINE_MULTIPLAYER_ENABLED && watchCode && watchCode.trim().length > 0) {
  isMenuOpen = false;
  hudManager.hideModeMenu();
  hudManager.hideOverlays();
  void spectateMatch(watchCode.trim().toUpperCase());
} else if (ONLINE_MULTIPLAYER_ENABLED && pvpCodeFromUrl && pvpCodeFromUrl.trim().length > 0) {
  openPvPLobby(pvpCodeFromUrl.trim().toUpperCase());
} else {
  hudManager.showModeMenu(saveSystem.load());
}

sceneManager.start((dt) => {
  boardRenderer.update(dt, sceneManager.cameraController.currentAzimuth);
  unitRenderer.update(dt, sceneManager.camera);

  const animatingNow = unitRenderer.isAnimating;
  if (wasAnimating && !animatingNow) {
    const state = engine.getState();
    const hasSkillTargets = state.selectedUnitId
      ? engine.getSkillTargetCells().length > 0
      : false;
    refreshHighlights();
    hudManager.update(state, mode, false, hasSkillTargets);
    handleCampaignVictoryIfNeeded(state);
  }
  wasAnimating = animatingNow;

  if (isMenuOpen) return;

  const state = engine.getState();
  if (state.mode === 'pvp') {
    // In PvP, the server owns the 60s turn timer and advances on timeout.
    // Client-side auto endPlayerTurn() and local AI stepping are disabled.
    if (state.pvp?.turnDeadlineMs) {
      const remaining = Math.max(0, (state.pvp.turnDeadlineMs - Date.now()) / 1000);
      hudManager.updateTurnTimer(remaining);
    }
    return;
  }

  if (state.turnState === 'player_unit_active') {
    turnTimerSeconds = Math.max(0, turnTimerSeconds - dt);
    hudManager.updateTurnTimer(Math.ceil(turnTimerSeconds));
    if (turnTimerSeconds <= 0 && !animatingNow) {
      const res = engine.endPlayerTurn();
      if (res.ok) {
        mode = 'default';
        clearHover();
        syncFromEngine();
      }
      return;
    }
  } else if (state.turnState === 'enemy_activation' && !animatingNow) {
    enemyStepTimer -= dt;
    if (enemyStepTimer <= 0) {
      const executed = engine.executeNextEnemyAction();
      syncFromEngine();
      enemyStepTimer = executed ? 0.24 : 0.05;
    }
  }
});
