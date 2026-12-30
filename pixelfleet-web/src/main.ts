import './styles/main.css';
import './styles/combat.css';
import './styles/screens.css';
import './styles/godot-theme.css';
import { AssetManager } from '@assets/AssetManager';
import { GameApp } from '@core/GameApp';
import { ScreenRouter } from '@core/ScreenRouter';
import { CatalogRepository } from '@data/CatalogRepository';
import { GameSessionStore } from '@data/GameSessionStore';
import { ProfileStorage } from '@data/ProfileStorage';
import { CombatScreen } from '@screens/CombatScreen';
import { FleetSelectScreen } from '@screens/FleetSelectScreen';
import { MainMenuScreen, type ScreenContext } from '@screens/MainMenuScreen';
import { MissionSelectScreen } from '@screens/MissionSelectScreen';
import { ShipyardScreen } from '@screens/ShipyardScreen';
import { AssetEditorScreen } from '@screens/AssetEditorScreen';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const uiRoot = document.getElementById('ui-root') as HTMLDivElement;

const assets = new AssetManager();
const catalog = new CatalogRepository();
const profile = new ProfileStorage();
const session = new GameSessionStore();
const router = new ScreenRouter(uiRoot);

let activeCombat: CombatScreen | null = null;

const ctx: ScreenContext = {
  canvas,
  assets,
  catalog,
  profile,
  navigate: (id) => {
    void router.goTo(id);
  },
};

router.register('main-menu', () => {
  activeCombat = null;
  return new MainMenuScreen(ctx);
});
router.register('missions', () => {
  activeCombat = null;
  return new MissionSelectScreen(ctx, session);
});
router.register('fleet', () => {
  activeCombat = null;
  return new FleetSelectScreen(ctx);
});
router.register('shipyard', () => {
  activeCombat = null;
  return new ShipyardScreen(ctx);
});
router.register('combat', () => {
  activeCombat = new CombatScreen(ctx, session);
  return activeCombat;
});
if (import.meta.env.DEV) {
  router.register('asset-editor', () => {
    activeCombat = null;
    return new AssetEditorScreen(ctx);
  });
}

const app = new GameApp(canvas, {
  update: (dt, elapsed) => router.update(dt, elapsed),
  render: (renderer) => router.render(renderer),
  onResize: (width, height) => router.resize(width, height),
  onFps: (fps) => activeCombat?.setFps(fps),
});

async function bootstrap(): Promise<void> {
  await catalog.loadAll();
  for (const ship of Object.values(profile.profile.customShips)) {
    catalog.setShipOverride(ship);
  }
  await router.goTo('main-menu');
  app.start();
}

void bootstrap();
