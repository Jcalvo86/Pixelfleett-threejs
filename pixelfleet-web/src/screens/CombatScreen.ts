import type * as THREE from 'three';
import { ShipAssembler } from '@assembly/ShipAssembler';
import { AirRaidSystem } from '@combat/AirRaidSystem';
import { CombatController } from '@combat/CombatController';
import type { CombatEventMap } from '@combat/CombatEvents';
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

  private splitRenderer: DiagonalSplitRenderer | null = null;
  private gestures: PointerGestureController | null = null;
  private playerSeaMat: THREE.ShaderMaterial | null = null;
  private enemySeaMat: THREE.ShaderMaterial | null = null;
  private combat: CombatController | null = null;
  private hud: CombatHud | null = null;
  private actionBar: WeaponActionBar | null = null;
  private overlays: WorldOverlayProjector | null = null;
  private fxPool: PixelFxPool | null = null;
  private dialogue: AssistantDialogue | null = null;
  private lastPointerNormX = 0.5;
  private viewportW = window.innerWidth;
  private viewportH = window.innerHeight;
  private rewardGranted = false;

  private readonly onPointerDown = (e: PointerEvent): void => {
    const rect = this.ctx.canvas.getBoundingClientRect();
    if (rect.width > 0) this.lastPointerNormX = (e.clientX - rect.left) / rect.width;
  };

  constructor(ctx: ScreenContext, session: GameSessionStore) {
    this.ctx = ctx;
    this.session = session;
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

    this.combat = new CombatController(this.bundle.scene, this.bus, playerActors, enemyActors, this.fxPool, airRaids);

    const pCenter = this.playerGrid.getCenterWorld();
    const eCenter = this.enemyGrid.getCenterWorld();
    this.playerCam.elevationDeg = 24;
    this.playerCam.azimuthDeg = 110;
    this.playerCam.focusOn(pCenter.x, pCenter.z, 8.5);
    this.playerCam.snapToTarget();

    this.enemyCam.elevationDeg = 24;
    this.enemyCam.azimuthDeg = -70;
    this.enemyCam.focusOn(eCenter.x, eCenter.z, 8.5);
    this.enemyCam.snapToTarget();

    this.ctx.canvas.addEventListener('pointerdown', this.onPointerDown);
    this.gestures = new PointerGestureController(this.ctx.canvas, {
      onPan: (dx, dy) => this.activeCam().panByScreenDelta(dx, dy),
      onOrbit: (dx, dy) => this.activeCam().orbitBy(dx, dy),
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

    this.hud = new CombatHud(uiRoot, this.bus, {
      onStartAction: () => this.combat?.startAction(),
      onNextRound: () => this.combat?.nextRound(),
      onReset: () => {
        this.rewardGranted = false;
        this.combat?.resetMission();
      },
      onSelectRange: (r) => this.combat?.setRange(r),
      onToggleEnemyAI: () => this.combat?.toggleEnemyTactic() ?? 'Balanced',
      onBackToMenu: () => this.ctx.navigate('main-menu'),
    });

    this.actionBar = new WeaponActionBar(uiRoot, this.bus, {
      onSelectMode: (mode) => this.combat?.setSelectedWeaponMode(mode),
      onToggleGroupArtillery: () => this.combat?.toggleGroupArtillery() ?? false,
      isGroupArtilleryEnabled: () => this.combat?.isGroupArtilleryEnabled ?? false,
    });

    this.overlays = new WorldOverlayProjector(uiRoot, playerActors, enemyActors, (unit) => {
      this.combat?.selectWeaponUnit(unit, this.ctx.canvas.getBoundingClientRect(), this.playerOrtho);
    });

    this.bus.on('phaseChanged', ({ phase }) => {
      this.splitRenderer?.setTargetSplit(phase === 'Action' ? 1 / 3 : 0);
    });

    this.bus.on('missionEnded', ({ outcome }) => {
      if (outcome === 'Victory' && mission && !this.rewardGranted) {
        this.rewardGranted = true;
        this.ctx.profile.grantMissionReward(mission.id, mission.creditsReward, mission.xpReward);
      }
    });

    this.combat.stateMachine.enterPreparation();
    if (mission && mission.introDialogues.length > 0) {
      this.dialogue = new AssistantDialogue(uiRoot, {
        speaker: mission.introSpeaker,
        portrait: mission.introPortrait,
        lines: mission.introDialogues,
      });
    }
  }

  setFps(fps: number): void {
    this.hud?.setFps(fps);
  }

  update(dt: number, elapsed: number): void {
    if (this.playerSeaMat) this.playerSeaMat.uniforms.uTime.value = elapsed;
    if (this.enemySeaMat) this.enemySeaMat.uniforms.uTime.value = elapsed;
    if (this.combat) {
      this.combat.update(dt, elapsed);
      const st = this.combat.stateMachine.phase === 'Action' ? this.combat.getEnemyFleetStatus() : null;
      if (st) this.hud?.setEnemyFleetStatus(st.current, st.max, st.sections, st.maxSections);
    }
    for (let i = 0; i < this.bowWakes.length; i++) {
      this.bowWakes[i].wake.update(elapsed, this.bowWakes[i].ship.isSunk);
    }
    this.fxPool?.update(dt, this.playerOrtho);
    this.playerCam.update(dt);
    this.enemyCam.update(dt);
    this.splitRenderer?.update(dt);
    this.overlays?.update(
      this.playerOrtho,
      this.enemyOrtho,
      this.viewportW,
      this.viewportH,
      this.splitRenderer?.splitValue ?? 0,
      this.combat?.stateMachine.phase ?? 'Preparation',
      this.combat?.activeSelectedWeapon ?? null,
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
    this.actionBar?.dispose();
    this.hud?.dispose();
    this.overlays?.dispose();
    this.bus.clear();
    this.fxPool?.dispose();
    this.playerGrid.dispose();
    this.enemyGrid.dispose();
    this.splitRenderer?.dispose();
    this.playerSeaMat?.dispose();
    this.enemySeaMat?.dispose();
    for (const w of this.bowWakes) w.wake.dispose();
    this.bowWakes.length = 0;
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

      const actor = new ShipActor(`${faction}_${i}`, faction, assembled, hull?.baseHealth ?? 800, hull?.baseArmor ?? 12, 0.02);
      const wake = new BowWakeFx();
      assembled.root.add(wake.mesh);
      this.bowWakes.push({ wake, ship: actor });
      actors.push(actor);
    }
    return actors;
  }
}
