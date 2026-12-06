import { describe, expect, it } from 'vitest';
import {
  applyBuildModule,
  applyOfflineProgress,
  canBuildModule,
  createInitialState,
  DAILY_VISIT_BONUS,
  getCandleRatePerMin,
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

  it('deducts candles when clearing mist and expands adjacency frontier', () => {
    const base = createInitialState(1_700_000_000_000);
    const res = applyBuildModule(base, 1, 0, 'plum_garden', 1);
    expect(res.built).toBe(true);
    expect(res.isRemodel).toBe(false);
    expect(res.cost).toBe(12);
    expect(res.state.candles).toBe(STARTING_CANDLES - 12);
    expect(res.state.tiles['1,0']?.rotation).toBe(1);
    // (1,1) 與 (2,0) 現在應成為可拓荒邊界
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
    expect(remodelCheck.cost).toBe(6); // 12 * 0.5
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
    const day2 = new Date('2026-12-06T22:00:00+08:00').getTime(); // 36h later -> capped at 8h
    const base = createInitialState(day1);
    const rate = getCandleRatePerMin(base);
    const res = applyOfflineProgress(base, day2);
    expect(res.dailyBonus).toBe(DAILY_VISIT_BONUS);
    expect(res.offlineCandles).toBe(Math.floor(480 * rate * 0.4));
    expect(res.state.daysVisited).toBe(2);
  });

  it('recovers gracefully from malformed or partial save JSON', () => {
    expect(parseSaveJson('not-json')).toBeNull();
    const restored = parseSaveJson(
      JSON.stringify({
        palaceName: '入夢',
        candles: 50,
        tiles: {
          '1,0': { gx: 1, gz: 0, moduleId: 'plum_garden', rotation: 2, lightsOn: false },
          '9,9': { gx: 9, gz: 9, moduleId: 'plum_garden', rotation: 0 },
        },
      })
    );
    expect(restored).not.toBeNull();
    expect(restored?.tiles['0,0']?.moduleId).toBe('main_courtyard');
    expect(restored?.tiles['1,0']?.lightsOn).toBe(false);
    expect(restored?.tiles['9,9']).toBeUndefined();
  });
});
