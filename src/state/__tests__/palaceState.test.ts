import { describe, expect, it } from 'vitest';
import {
  addWishLantern,
  applyBuildModule,
  deleteWishLantern,
  expandPalaceGrid,
  loadBlueprintSlot,
  recordFocusSession,
  saveBlueprintSlot,
  setAllTileLights,
  recordJournalEvent,
  renameMaidRecord,
  toggleCompanionRecord,
  applyOfflineProgress,
  canBuildModule,
  createInitialState,
  DAILY_VISIT_BONUS,
  getCandleRatePerMin,
  getNeighborMask,
  getUnlockedCount,
  isPlotReachable,
  parseSaveJson,
  rotateTileRecord,
  STARTING_CANDLES,
} from '../palaceState';

describe('palaceState core rules', () => {
  it('initializes with center main_courtyard and starting candles', () => {
    const s = createInitialState(1_700_000_000_000);
    expect(s.palaceName).toBe('入夢');
    expect(getUnlockedCount(s)).toBe(1);
    expect(s.tiles['0,0']?.moduleId).toBe('main_courtyard');
    expect(s.candles).toBe(STARTING_CANDLES);
    expect(s.settings.bloom).toBe(true);
  });

  it('only allows building on orthogonal adjacent plots', () => {
    const s = createInitialState(1_700_000_000_000);
    expect(isPlotReachable(s.tiles, 1, 0)).toBe(true);
    expect(isPlotReachable(s.tiles, 0, -1)).toBe(true);
    expect(isPlotReachable(s.tiles, 1, 1)).toBe(false);
    expect(isPlotReachable(s.tiles, 2, 0)).toBe(false);
    expect(isPlotReachable(s.tiles, 0, 0)).toBe(false);
    expect(isPlotReachable(s.tiles, 3, 0)).toBe(false);
  });

  it('computes accurate 4-neighbor auto-tiling masks and corridor flags', () => {
    let s = { ...createInitialState(), candles: 200 };
    s = applyBuildModule(s, 0, 1, 'corridor').state;
    s = applyBuildModule(s, 1, 1, 'corridor').state;
    s = applyBuildModule(s, -1, 1, 'lotus_pond').state;

    const mask = getNeighborMask(s.tiles, 0, 1);
    expect(mask.north).toBe(true); // main_courtyard at (0,0)
    expect(mask.south).toBe(false);
    expect(mask.east).toBe(true);
    expect(mask.west).toBe(true);
    expect(mask.northCorridor).toBe(false);
    expect(mask.eastCorridor).toBe(true);
    expect(mask.westCorridor).toBe(false);
    expect(mask.signature).toBe('1011-0010');
  });

  it('deducts candles when clearing mist and expands adjacency frontier', () => {
    const base = createInitialState(1_700_000_000_000);
    const res = applyBuildModule(base, 1, 0, 'plum_garden', 1);
    expect(res.built).toBe(true);
    expect(res.isRemodel).toBe(false);
    expect(res.cost).toBe(12);
    expect(res.state.candles).toBe(STARTING_CANDLES - 12);
    expect(res.state.tiles['1,0']?.rotation).toBe(1);
    expect(isPlotReachable(res.state.tiles, 1, 1)).toBe(true);
    expect(isPlotReachable(res.state.tiles, 2, 0)).toBe(true);
  });

  it('applies remodel discount and protects center courtyard', () => {
    const base = createInitialState(1_700_000_000_000);
    expect(canBuildModule(base, 0, 0, 'plum_garden').ok).toBe(false);
    const built = applyBuildModule(base, 0, 1, 'courtyard_path').state;
    const remodelCheck = canBuildModule(built, 0, 1, 'plum_garden');
    expect(remodelCheck.ok).toBe(true);
    expect(remodelCheck.isRemodel).toBe(true);
    expect(remodelCheck.cost).toBe(6);
  });

  it('enforces unlocked count gate for landmarks unless sandboxMode is active', () => {
    const rich = { ...createInitialState(), candles: 999 };
    expect(canBuildModule(rich, 1, 0, 'bell_tower').ok).toBe(false);
    const sandbox = {
      ...rich,
      candles: 0,
      settings: { ...rich.settings, sandboxMode: true },
    };
    const check = canBuildModule(sandbox, 1, 0, 'bell_tower');
    expect(check.ok).toBe(true);
    expect(check.cost).toBe(0);
  });

  it('rotates built tiles modulo 4 and leaves center untouched', () => {
    const s1 = applyBuildModule(createInitialState(), 1, 0, 'corridor', 0).state;
    const s2 = rotateTileRecord(rotateTileRecord(s1, 1, 0), 0, 0);
    expect(s2.tiles['1,0']?.rotation).toBe(1);
    expect(s2.tiles['0,0']?.rotation).toBe(0);
  });

  it('caps offline candle progress and awards daily bonus on new day', () => {
    const day1 = new Date('2026-12-05T10:00:00+08:00').getTime();
    const day2 = new Date('2026-12-06T22:00:00+08:00').getTime();
    const base = createInitialState(day1);
    const rate = getCandleRatePerMin(base);
    const res = applyOfflineProgress(base, day2);
    expect(res.dailyBonus).toBe(DAILY_VISIT_BONUS);
    expect(res.offlineCandles).toBe(Math.floor(480 * rate * 0.4));
    expect(res.state.daysVisited).toBe(2);
  });

  it('migrates v0.1.x saves cleanly without bloom field and ignores out-of-bounds tiles', () => {
    expect(parseSaveJson('not-json')).toBeNull();
    const restoredSoft = parseSaveJson(
      JSON.stringify({
        version: 1,
        palaceName: '入夢',
        candles: 50,
        settings: { quality: 'soft', timeOfDay: 'night', snow: 'heavy' },
        tiles: {
          '1,0': { gx: 1, gz: 0, moduleId: 'plum_garden', rotation: 2, lightsOn: false },
          '9,9': { gx: 9, gz: 9, moduleId: 'plum_garden', rotation: 0 },
        },
      })
    );
    expect(restoredSoft).not.toBeNull();
    expect(restoredSoft?.tiles['0,0']?.moduleId).toBe('main_courtyard');
    expect(restoredSoft?.tiles['1,0']?.lightsOn).toBe(false);
    expect(restoredSoft?.tiles['9,9']).toBeUndefined();
    expect(restoredSoft?.settings.bloom).toBe(false);

    const restoredHigh = parseSaveJson(
      JSON.stringify({
        version: 1,
        settings: { quality: 'high' },
        tiles: {},
      })
    );
    expect(restoredHigh?.settings.bloom).toBe(true);
  });

  it('supports 5x5 -> 7x7 grid expansion and allows building on outer ring', () => {
    const rich = { ...createInitialState(), candles: 300 };
    expect(canBuildModule(rich, 3, 0, 'plum_garden').ok).toBe(false);
    const expanded = expandPalaceGrid(rich);
    expect(expanded.expanded).toBe(true);
    expect(expanded.state.expandedGrid).toBe(true);
    expect(expanded.state.candles).toBe(220);

    let s = expanded.state;
    s = applyBuildModule(s, 1, 0, 'courtyard_path').state;
    s = applyBuildModule(s, 2, 0, 'courtyard_path').state;
    const outer = applyBuildModule(s, 3, 0, 'grand_hall');
    // Still gated by requiresUnlockedCount (9) unless sandbox
    expect(outer.built).toBe(false);
    const outerPath = applyBuildModule(s, 3, 0, 'archway_gate');
    expect(outerPath.built).toBe(true);
    expect(outerPath.state.tiles['3,0']?.moduleId).toBe('archway_gate');
  });

  it('adds and deletes wish lanterns, records journal events, toggles companions, and renames maid', () => {
    let s = createInitialState();
    expect(s.maidName).toBe('晚晴');
    expect(s.activeCompanions).toEqual([]);

    s = renameMaidRecord(s, '知雪');
    expect(s.maidName).toBe('知雪');

    const wRes = addWishLantern(s, '願今晚好眠', 'amber', 1_700_000_000_000);
    expect(wRes.wish).not.toBeNull();
    s = wRes.state;
    expect(s.wishes.length).toBe(1);
    s = deleteWishLantern(s, wRes.wish!.id);
    expect(s.wishes.length).toBe(0);

    s = recordJournalEvent(s, 'plum_sachet', 0, 6, 2);
    expect(s.journal.length).toBe(1);
    expect(s.journal[0].eventId).toBe('plum_sachet');

    s = toggleCompanionRecord(s, 'musician');
    expect(s.activeCompanions).toEqual(['musician']);
    s = toggleCompanionRecord(s, 'musician');
    expect(s.activeCompanions).toEqual([]);
  });

  it('saves/loads blueprint snapshots, toggles all lights, and records focus sessions', () => {
    let s = { ...createInitialState(), candles: 300 };
    s = applyBuildModule(s, 1, 0, 'opera_stage').state; // locked by count gate
    expect(s.tiles['1,0']).toBeUndefined();
    s = applyBuildModule(s, 1, 0, 'imperial_kitchen').state;
    s = saveBlueprintSlot(s, 'slot_a', '甲卷・測試');
    expect(s.blueprints.slot_a?.tileCount).toBe(2);

    s = applyBuildModule(s, 0, 1, 'floating_lotus').state;
    expect(getUnlockedCount(s)).toBe(3);

    s = loadBlueprintSlot(s, 'slot_a');
    expect(getUnlockedCount(s)).toBe(2);
    expect(s.tiles['1,0']?.moduleId).toBe('imperial_kitchen');

    s = setAllTileLights(s, false);
    expect(s.tiles['0,0']?.lightsOn).toBe(false);
    expect(s.tiles['1,0']?.lightsOn).toBe(false);

    s = recordFocusSession(s, 25, 30);
    expect(s.focusMinutes).toBe(25);
  });

  it('migrates v0.3 saves cleanly with default winter season and empty blueprints', () => {
    const restored = parseSaveJson(
      JSON.stringify({
        version: 3,
        palaceName: '入夢',
        maidName: '晚晴',
        candles: 40,
        tiles: { '0,0': { gx: 0, gz: 0, moduleId: 'main_courtyard', rotation: 0, lightsOn: true } },
        settings: { timeOfDay: 'dusk', snow: 'light', quality: 'ultra', bloom: false },
      })
    );
    expect(restored?.settings.season).toBe('winter');
    expect(restored?.focusMinutes).toBe(0);
    expect(restored?.blueprints).toEqual({});
  });
});
