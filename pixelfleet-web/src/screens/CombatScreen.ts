import * as THREE from 'three';
import { AdvisorEngine } from '@advisor/AdvisorEngine';
import { ShipAssembler } from '@assembly/ShipAssembler';
import { SoundEngine } from '@audio/SoundEngine';
import { AirRaidSystem } from '@combat/AirRaidSystem';
import { CombatController } from '@combat/CombatController';
import type { CombatEventMap } from '@combat/CombatEvents';
import { buildPreparationReportDialogue, getModeActionId, getRangeActionId } from '@combat/CombatReportBuilder';
import { ShipActor } from '@combat/ShipActor';
import { EventBus } from '@core/EventBus';
import { degToRad } from '@core/MathUtils';
import type { GameScreen } from '@core/ScreenRouter';
import type { GameSessionStore } from '@data/GameSessionStore';
import type { FleetShipEntry } from '@data/types';
import { HexGridMesh } from '@hex/HexGridMesh';
import { hexToWorld } from '@hex/HexMath';
import { PointerGestureController } from '@input/PointerGestureController';
import { TacticalCamera } from '@input/TacticalCamera';
import { DiagonalSplitRenderer } from '@render/DiagonalSplitRenderer';
import { createBaseScene } from '@render/SceneFactory';
import { AssistantDialogue } from '@ui/AssistantDialogue';
import { CombatHud } from '@ui/CombatHud';
import { PreparationPanel } from '@ui/PreparationPanel';
import { WeaponActionBar } from '@ui/WeaponActionBar';
import { WorldOverlayProjector } from '@ui/WorldOverlayProjector';
import { BowWakeFx } from '@vfx/BowWakeFx';
import { PixelFxPool } from '@vfx/PixelFxPool';
import type { ScreenContext } from './MainMenuScreen';

const ENEMY_AREA_OFFSET_X = 1200;

export class CombatScreen implements GameScreen {
  private readonly ctx: ScreenContext;
  private readonly session: GameSessionStore;
  private readonly bundle = createBaseScene();
  private readonly playerOrtho = this.bundle.createOrthoCamera(8.5);
  private readonly enemyOrtho = this.bundle.createOrthoCamera(8.5);
  private readonly bus = new EventBus<CombatEventMap>();
  private readonly playerCam = new TacticalCamera(this.playerOrtho);
  private readonly enemyCam = new TacticalCamera(this.enemyOrtho);
  private readonly playerGrid = new HexGridMesh(7, 5, 0.05);
  private readonly enemyGrid = new HexGridMesh(7, 5, 0.05);
  private readonly bowWakes: Array<{ wake: BowWakeFx; ship: ShipActor }> = [];
  private readonly sound = new SoundEngine();
  private advisor: AdvisorEngine;

  private splitRenderer: DiagonalSplitRenderer | null = null;
  private gestures: PointerGestureController | null = null;
  private playerSeaMat: THREE.ShaderMaterial | null = null;
  private enemySeaMat: THREE.ShaderMaterial | null = null;
  private combat: CombatController | null = null;
  private hud: CombatHud | null = null;
  private prepPanel: PreparationPanel | null = null;
  private actionBar: WeaponActionBar | null = null;
  private overlays: WorldOverlayProjector | null = null;
  private fxPool: PixelFxPool | null = null;
  private dialogue: AssistantDialogue | null = null;
  private radioCallout: AssistantDialogue | null = null;
  private radioTimer: number | null = null;
  private lastPointerNormX = 0.5;
  private viewportW = window.innerWidth;
  private viewportH = window.innerHeight;
  private rewardGranted = false;
  private frozenTime = 0;

  private readonly onPointerDown = (e: PointerEvent): void => {
    this.sound.unlock();
    const rect = this.ctx.canvas.getBoundingClientRect();
    if (rect.width > 0) this.lastPointerNormX = (e.clientX - rect.left) / rect.width;
  };

  constructor(ctx: ScreenContext, session: GameSessionStore) {
    this.ctx = ctx;
    this.session = session;
    this.advisor = new AdvisorEngine(ctx.catalog.getAdvisorCatalog());
    this.enemyGrid.group.position.x = ENEMY_AREA_OFFSET_X;
    this.playerGrid.group.visible = false;
    this.enemyGrid.group.visible = false;
    this.bundle.scene.add(this.playerGrid.group, this.enemyGrid.group);
  }

  async mount(uiRoot: HTMLElement, width: number, height: number): Promise<void> {
    this.splitRenderer = new DiagonalSplitRenderer(width, height);
    this.resize(width, height);

    const [seaTex, planeModel, planeTex] = await Promise.all([
      this.ctx.assets.loadTexture('/assets/textures/T_Sea_PixelArt.png', true, true),
      this.ctx.assets.loadModel('/assets/models/planes/plane_LAC_Invader.glb'),
      this.ctx.assets.loadTexture('/assets/textures/Airplane_texture_LAC_Rider.png', false, false),
    ]);

    const playerSea = this.bundle.createSeaMesh(seaTex, 1.0, 500);
    const enemySea = this.bundle.createSeaMesh(seaTex, -1.0, 500);
    enemySea.mesh.position.x = ENEMY_AREA_OFFSET_X;
    this.playerSeaMat = playerSea.material;
    this.enemySeaMat = enemySea.material;
    this.bundle.scene.add(playerSea.mesh, enemySea.mesh);

    this.fxPool = new PixelFxPool(this.bundle.scene, 80);
    const airRaids = new AirRaidSystem(this.bundle.scene, planeModel, planeTex, this.bundle.sunDirection, 8);
    const assembler = new ShipAssembler(this.ctx.assets, this.ctx.catalog, this.bundle.sunDirection);

    const mission = this.ctx.catalog.getMission(this.session.selectedMissionId);
    const enemyFleet = this.ctx.catalog.getFleet(mission?.enemyFleetId ?? 'fleet_enemy_kaigun');

    const [playerActors, enemyActors] = await Promise.all([
      this.spawnActors(this.ctx.profile.profile.playerFleetShips, 'Player', this.playerGrid, assembler),
      this.spawnActors(enemyFleet?.ships ?? [], 'Enemy', this.enemyGrid, assembler),
    ]);

    this.combat = new CombatController(
      this.bundle.scene, this.bus, playerActors, enemyActors,
      this.fxPool, airRaids, mission?.roundEnd, mission?.rounds,
      this.ctx.catalog.getAllCards(),
    );

    const pCenter = this.playerGrid.getCenterWorld();
    const eCenter = this.enemyGrid.getCenterWorld();
    this.playerCam.elevationDeg = 24;
    this.playerCam.azimuthDeg = -145;
    this.playerCam.screenCenterOffsetX = 0.2;
    this.playerCam.focusOn(pCenter.x, pCenter.z, 8.5);
    this.playerCam.snapToTarget();

    this.enemyCam.elevationDeg = 24;
    this.enemyCam.azimuthDeg = 145;
    this.enemyCam.screenCenterOffsetX = -0.25;
    this.enemyCam.focusOn(eCenter.x, eCenter.z, 12.75);
    this.enemyCam.snapToTarget();

    this.ctx.canvas.addEventListener('pointerdown', this.onPointerDown);
    this.gestures = new PointerGestureController(this.ctx.canvas, {
      onPan: (dx, dy) => {
        const phase = this.combat?.stateMachine.phase;
        if (phase === 'Start' || phase === 'Preparation') return;
        this.activeCam().panByScreenDelta(dx, dy);
      },
      onOrbit: (dx, dy) => {
        const phase = this.combat?.stateMachine.phase;
        if (phase === 'Start' || phase === 'Preparation') return;
        this.activeCam().orbitBy(dx, dy);
      },
      onZoom: (delta) => this.activeCam().zoomBy(delta),
      onTap: (x, y) => {
        if (!this.combat || !this.splitRenderer) return;
        this.combat.handleTap(
          x,
          y,
          this.ctx.canvas.getBoundingClientRect(),
          this.playerOrtho,
          this.enemyOrtho,
          this.splitRenderer.splitValue,
        );
      },
    });

    this.sound.attachCombatBus(this.bus);
    this.hud = new CombatHud(uiRoot, this.bus, {
      onStartAction: () => { this.sound.unlock(); this.combat?.startAction(); },
      onNextRound: () => { this.sound.unlock(); this.combat?.nextRound(); },
      onReset: () => { this.rewardGranted = false; this.combat?.resetMission(); },
      onSelectRange: (r) => this.combat?.setRange(r),
      onToggleEnemyAI: () => this.combat?.toggleEnemyTactic() ?? 'Balanced',
      onToggleMute: () => this.sound.toggleMute(),
      onBackToMenu: () => this.ctx.navigate('main-menu'),
    });

    this.prepPanel = new PreparationPanel(uiRoot, this.bus, () => {
      const r = this.combat?.stateMachine.rules;
      return {
        round: r?.roundNumber ?? 1, range: r?.tacticalRange ?? 2, pendingDelta: r?.pendingRangeDelta ?? 0,
        mode: r?.mode ?? 'score', scoreTarget: r?.roundScoreTarget ?? 150, durationSec: r?.roundDurationSec ?? 45,
        objectiveType: r?.currentRoundDef?.action.objectiveType, targetId: r?.objectiveShipId ?? null,
        allowRangeChange: r?.allowRangeChange ?? true,
        activeCards: this.combat?.cards.activeCards ?? [], offeredCards: this.combat?.cards.offeredCards ?? [],
      };
    }, (delta) => this.combat?.setRangeOrder(delta), (offerIdx, slotIdx) => this.combat?.equipCard(offerIdx, slotIdx));

    this.actionBar = new WeaponActionBar(uiRoot, this.bus, {
      onSelectMode: (mode) => this.combat?.setSelectedWeaponMode(mode),
      onToggleGroupArtillery: () => this.combat?.toggleGroupArtillery() ?? false,
      isGroupArtilleryEnabled: () => this.combat?.isGroupArtilleryEnabled ?? false,
      getModeFeedback: (mode) => {
        const id = getModeActionId(mode);
        return id ? this.advisor.getActionFeedback(id) : '';
      },
      getOfficerCallout: (payload) => {
        const text =
          payload.hasTarget && payload.targetSectionName
            ? (this.advisor.getActionFeedback('ship_attacking_action') || 'Atacando a {target}.').replace(
                '{target}',
                payload.targetSectionName,
              )
            : this.advisor.getActionFeedback('ship_selected_action') || '¡Estoy atento!';
        return { speaker: 'Oficial', portrait: 'officer', text };
      },
    });

    this.overlays = new WorldOverlayProjector(uiRoot, playerActors, enemyActors, (unit) => {
      this.combat?.selectWeaponUnit(unit, this.ctx.canvas.getBoundingClientRect(), this.playerOrtho);
    });

    this.bus.on('damageDealt', ({ damage, targetFaction, penetrated, worldPos }) => {
      if (worldPos) this.overlays?.spawnDamage(worldPos, damage, targetFaction, penetrated);
    });

    this.bus.on('weaponSelected', (payload) => {
      if (!payload && this.radioTimer === null) {
        this.clearRadioCallout();
      }
    });

    this.bus.on('targetAssigned', ({ targetName, attackerShipName }) => {
      const tpl = this.advisor.getActionFeedback('target_assigned') || 'Entendido, disparando a {target}.';
      const ship = this.combat?.playerShips.find((s) => s.assembled.config.shipName === attackerShipName) ?? this.combat?.playerShips[0];
      const anchor = ship ? this.projectShipScreenPos(ship) : null;
      this.showRadioCallout(tpl.replace('{target}', targetName), uiRoot, 2400, 'Oficial', 'officer', anchor);
    });

    this.bus.on('sectionDestroyed', ({ shipName, sectionName, faction, attackerShipName }) => {
      const key = faction === 'Enemy' ? 'section_destroyed_enemy' : 'section_destroyed_player';
      const fallback = faction === 'Enemy' ? '¡Buen tiro! Destruimos {target}.' : '¡Alarma! Perdimos {target}.';
      const tpl = this.advisor.getActionFeedback(key) || fallback;
      const text = tpl.replace('{target}', `${shipName} (${sectionName})`);
      const speakerName = faction === 'Enemy' ? attackerShipName : shipName;
      const ship = this.combat?.playerShips.find((s) => s.assembled.config.shipName === speakerName) ?? this.combat?.playerShips[0];
      const anchor = ship ? this.projectShipScreenPos(ship) : null;
      this.showRadioCallout(text, uiRoot, 3000, faction === 'Enemy' ? 'Oficial' : 'Marino', faction === 'Enemy' ? 'officer' : 'sailor', anchor);
    });

    this.bus.on('rangeOrderChanged', ({ delta }) => {
      this.dialogue?.setFeedback(this.advisor.getActionFeedback(getRangeActionId(delta)));
    });

    this.bus.on('cardsChanged', ({ equipped, replaced }) => {
      if (!equipped) return;
      const msg = replaced
        ? `${equipped.advisorText} (Reemplaza a ${replaced.name}).`
        : equipped.advisorText || this.advisor.getActionFeedback('card_equipped');
      this.dialogue?.setFeedback(msg);
    });

    this.bus.on('phaseChanged', ({ phase }) => {
      const isAction = phase === 'Action';
      this.splitRenderer?.setTargetSplit(isAction ? 0.5 : 0);
      this.playerCam.screenCenterOffsetX = isAction ? 0.25 : 0.2;
      this.playerCam.orthoSize = isAction ? 12.75 : 8.5;
      this.enemyCam.orthoSize = 12.75;
      if (phase === 'Preparation' && this.combat) {
        this.combat.prepareCardOffers();
        const prepDlg = this.combat.stateMachine.rules.currentRoundDef?.preparation?.dialogue ?? buildPreparationReportDialogue({
          playerShips: this.combat.playerShips,
          range: this.combat.stateMachine.rules.tacticalRange,
          shotsFired: this.combat.roundShotsFired,
          shotsHit: this.combat.roundShotsHit,
          activeCardsCount: this.combat.cards.activeCards.length,
          cardMods: this.combat.cards.getAggregatedMods(),
        }, this.advisor);
        this.dialogue?.dispose();
        this.dialogue = new AssistantDialogue(uiRoot, { ...prepDlg, className: 'in-combat-right' });
        this.dialogue.setFeedback(this.advisor.getActionFeedback(getRangeActionId(this.combat.stateMachine.rules.pendingRangeDelta)));
      }
    });

    this.bus.on('missionEnded', ({ outcome }) => {
      if (outcome === 'Victory' && mission && !this.rewardGranted) {
        this.rewardGranted = true;
        this.ctx.profile.grantMissionReward(mission.id, mission.creditsReward, mission.xpReward);
      }
    });

    this.combat.stateMachine.enterStart();
    if (mission && mission.introDialogues.length > 0) {
      this.dialogue = new AssistantDialogue(uiRoot, {
        speaker: mission.introSpeaker,
        portrait: mission.introPortrait,
        lines: mission.introDialogues,
        className: 'in-combat-right',
      });
    }
  }

  setFps(fps: number): void {
    this.hud?.setFps(fps);
  }

  update(dt: number, elapsed: number): void {
    const phase = this.combat?.stateMachine.phase ?? 'Start';
    const frozen = phase === 'Start' || phase === 'Preparation';
    if (!frozen) this.frozenTime += dt;
    if (this.playerSeaMat) this.playerSeaMat.uniforms.uTime.value = this.frozenTime;
    if (this.enemySeaMat) this.enemySeaMat.uniforms.uTime.value = this.frozenTime;
    if (this.combat) {
      this.combat.update(dt, this.frozenTime);
      const st = phase === 'Action' ? this.combat.getEnemyFleetStatus() : null;
      if (st) this.hud?.setEnemyFleetStatus(st.current, st.max, st.sections, st.maxSections);
    }
    for (let i = 0; i < this.bowWakes.length; i++) {
      this.bowWakes[i].wake.update(this.frozenTime, this.bowWakes[i].ship.isSunk);
    }
    this.fxPool?.update(dt, this.playerOrtho, frozen);
    void elapsed;
    this.playerCam.update(dt);
    this.enemyCam.update(dt);
    this.splitRenderer?.update(dt);
    this.overlays?.update(
      dt,
      this.playerOrtho,
      this.enemyOrtho,
      this.viewportW,
      this.viewportH,
      this.splitRenderer?.splitValue ?? 0,
      this.combat?.stateMachine.phase ?? 'Start',
      this.combat?.stateMachine.rules.tacticalRange ?? 2,
      this.combat?.activeSelectedWeapons ?? [],
    );
  }

  render(renderer: THREE.WebGLRenderer): void {
    this.splitRenderer?.render(renderer, this.bundle.scene, this.playerOrtho, this.enemyOrtho);
  }

  resize(width: number, height: number): void {
    this.viewportW = width;
    this.viewportH = height;
    const aspect = width / Math.max(1, height);
    this.playerCam.setAspect(aspect);
    this.enemyCam.setAspect(aspect);
    this.splitRenderer?.setSize(width, height);
  }

  dispose(): void {
    this.ctx.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.gestures?.dispose();
    this.dialogue?.dispose();
    this.clearRadioCallout();
    this.actionBar?.dispose();
    this.prepPanel?.dispose();
    this.hud?.dispose();
    this.overlays?.dispose();
    this.bus.clear();
    this.sound.dispose();
    this.fxPool?.dispose();
    this.playerGrid.dispose();
    this.enemyGrid.dispose();
    this.splitRenderer?.dispose();
    this.playerSeaMat?.dispose();
    this.enemySeaMat?.dispose();
    for (const w of this.bowWakes) w.wake.dispose();
    this.bowWakes.length = 0;
  }

  private projectShipScreenPos(ship: ShipActor): { x: number; y: number } {
    const v = new THREE.Vector3();
    ship.getWorldCenter(v).project(this.playerOrtho);
    const x = Math.round(Math.max(150, Math.min(this.viewportW - 150, (v.x * 0.5 + 0.5) * this.viewportW)));
    const y = Math.round(Math.max(90, Math.min(this.viewportH - 90, (-v.y * 0.5 + 0.5) * this.viewportH - 36)));
    return { x, y };
  }

  private showRadioCallout(
    text: string,
    uiRoot: HTMLElement,
    autoHideMs: number,
    speaker = 'Oficial',
    portrait: 'sailor' | 'officer' | 'pilot' = 'officer',
    anchor: { x: number; y: number } | null = null,
  ): void {
    this.clearRadioCallout();
    this.radioCallout = new AssistantDialogue(uiRoot, {
      speaker,
      portrait,
      lines: [text],
      entries: [{ speaker, portrait, text }],
      className: anchor ? 'in-combat-right radio-callout ship-bubble' : 'in-combat-right radio-callout',
      onComplete: () => this.clearRadioCallout(),
    });
    if (anchor) this.radioCallout.setScreenPosition(anchor.x, anchor.y);
    if (autoHideMs > 0) {
      this.radioTimer = window.setTimeout(() => this.clearRadioCallout(), autoHideMs);
    }
  }

  private clearRadioCallout(): void {
    if (this.radioTimer !== null) {
      window.clearTimeout(this.radioTimer);
      this.radioTimer = null;
    }
    this.radioCallout?.dispose();
    this.radioCallout = null;
  }

  private activeCam(): TacticalCamera {
    const split = this.splitRenderer?.splitValue ?? 0;
    return split > 0.05 && this.lastPointerNormX < split ? this.enemyCam : this.playerCam;
  }

  private async spawnActors(
    entries: FleetShipEntry[],
    faction: 'Player' | 'Enemy',
    grid: HexGridMesh,
    assembler: ShipAssembler,
  ): Promise<ShipActor[]> {
    const actors: ShipActor[] = [];
    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i];
      const assembled = await assembler.buildShip(entry.shipId);
      const hull = this.ctx.catalog.getHull(assembled.config.hullId);
      const wp = hexToWorld(entry.deployPosition, 0.02);
      assembled.root.position.set(grid.group.position.x + wp.x, wp.y, grid.group.position.z + wp.z);
      assembled.root.rotation.y = degToRad(entry.facingYawDeg ?? (faction === 'Player' ? 90 : -90));
      this.bundle.scene.add(assembled.root);

      const actor = new ShipActor(
        `${faction}_${i}`,
        faction,
        assembled,
        hull?.baseHealth ?? 800,
        hull?.baseArmor ?? 12,
        0.02,
        hull?.sections,
      );
      const wake = new BowWakeFx();
      assembled.root.add(wake.mesh);
      this.bowWakes.push({ wake, ship: actor });
      actors.push(actor);
    }
    return actors;
  }
}
