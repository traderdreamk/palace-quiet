import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PalaceSoundscape } from './audio/soundscape';
import { AtmosphereDrawer } from './components/AtmosphereDrawer';
import { HudTop } from './components/HudTop';
import { IntroVeil } from './components/IntroVeil';
import { MaidBubble } from './components/MaidBubble';
import { SettingsModal } from './components/SettingsModal';
import { TilePanel } from './components/TilePanel';
import { MODULES } from './data/modules';
import { pickRandom, SNOW_WHISPERS, TIME_WHISPERS } from './data/whispers';
import { PalaceEngine } from './scene/PalaceEngine';
import {
  addCandles,
  applyBuildModule,
  buildSelectedPlot,
  createInitialState,
  getCandleRatePerMin,
  loadSavedState,
  parseSaveJson,
  persistState,
  resolveTimeOfDayFromClock,
  rotateTileRecord,
  toggleTileLightsRecord,
} from './state/palaceState';
import type {
  AudioSettings,
  CameraMode,
  ModuleId,
  PalaceSaveState,
  PalaceSettings,
  SelectedPlot,
} from './types/palace';

export default function App() {
  const initialBoot = useMemo(() => loadSavedState(), []);
  const [state, setState] = useState<PalaceSaveState>(() => {
    const s = initialBoot.state;
    if (s.settings.syncRealTime) {
      return {
        ...s,
        settings: { ...s.settings, timeOfDay: resolveTimeOfDayFromClock() },
      };
    }
    return s;
  });

  const [entered, setEntered] = useState(false);
  const [veilMounted, setVeilMounted] = useState(true);
  const [zenMode, setZenMode] = useState(false);
  const [cameraMode, setCameraMode] = useState<CameraMode>('overview');
  const [buildEditMode, setBuildEditMode] = useState(false);
  const [atmosphereOpen, setAtmosphereOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [selectedPlot, setSelectedPlot] = useState<SelectedPlot | null>(null);
  const [fps, setFps] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [whisperText, setWhisperText] = useState<string | null>(null);
  const [whisperVisible, setWhisperVisible] = useState(false);

  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<PalaceEngine | null>(null);
  const soundRef = useRef<PalaceSoundscape | null>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const whisperTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  const offlineBonusText = useMemo(() => {
    const parts: string[] = [];
    if (initialBoot.dailyBonus > 0) parts.push(`今日初臨 +${initialBoot.dailyBonus} 燭火`);
    if (initialBoot.offlineCandles > 0) parts.push(`靜夜餘溫 +${initialBoot.offlineCandles} 燭火`);
    return parts.length > 0 ? parts.join(' · ') : null;
  }, [initialBoot.dailyBonus, initialBoot.offlineCandles]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const showWhisper = useCallback((text: string, durationMs = 5200) => {
    if (!stateRef.current.settings.showWhispers) return;
    setWhisperText(text);
    setWhisperVisible(true);
    if (whisperTimerRef.current !== null) window.clearTimeout(whisperTimerRef.current);
    whisperTimerRef.current = window.setTimeout(() => setWhisperVisible(false), durationMs);
  }, []);

  // 初始化音景與 3D 引擎（僅掛載一次）
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const sound = new PalaceSoundscape(
      stateRef.current.settings.audio,
      stateRef.current.settings.snow
    );
    soundRef.current = sound;

    const engine = new PalaceEngine(host, stateRef.current, {
      onSelectPlot: (plot) => {
        setSelectedPlot(plot);
        if (plot) setAtmosphereOpen(false);
      },
      onMaidClick: (line) => {
        sound.playMaidChime();
        showWhisper(line, 5600);
        setState((prev) => addCandles(prev, 1));
      },
      onMaidWhisper: (line) => {
        showWhisper(line, 5200);
      },
      onMaidScreenPos: (x, y, visible) => {
        const el = bubbleRef.current;
        if (!el) return;
        if (!visible) {
          el.style.visibility = 'hidden';
          return;
        }
        el.style.visibility = 'visible';
        el.style.left = `${Math.round(x)}px`;
        el.style.top = `${Math.round(y - 16)}px`;
      },
      onToggleTileLight: (key, lightsOn) => {
        sound.playLightToggle(lightsOn);
        setState((prev) => toggleTileLightsRecord(prev, key, lightsOn));
      },
      onBellRing: () => {
        sound.playTempleBell();
        showWhisper('鐘聲落進雪裡，四下都靜了。', 6000);
        setState((prev) => addCandles(prev, 2));
      },
      onIncenseTouch: () => {
        sound.playIncenseTouch();
        showWhisper('添了一縷安神檀香。', 4200);
      },
      onWalkStep: () => {
        sound.playSnowStep();
      },
      onFpsSample: (val) => setFps(val),
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      sound.dispose();
      engineRef.current = null;
      soundRef.current = null;
      if (whisperTimerRef.current !== null) window.clearTimeout(whisperTimerRef.current);
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, [showWhisper]);

  // 僅在場景相關狀態改變時同步至 3D 引擎（避免每秒燭火累加觸發不必要的同步）
  useEffect(() => {
    engineRef.current?.applyState(stateRef.current);
  }, [
    state.tiles,
    state.settings.timeOfDay,
    state.settings.snow,
    state.settings.quality,
    state.settings.bloom,
  ]);

  // 僅在音效或雪勢變動時更新 Web Audio
  useEffect(() => {
    soundRef.current?.updateSettings(state.settings.audio);
    soundRef.current?.updateSnowIntensity(state.settings.snow);
  }, [state.settings.audio, state.settings.snow]);

  // 自動存檔（每 5 秒與關閉分頁時）
  useEffect(() => {
    const id = window.setInterval(() => persistState(stateRef.current), 5000);
    const onBeforeUnload = () => persistState(stateRef.current);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('beforeunload', onBeforeUnload);
      persistState(stateRef.current);
    };
  }, []);

  // 被動燭火靜氣累積（每秒平滑累計）
  useEffect(() => {
    const id = window.setInterval(() => {
      setState((prev) => {
        const rate = getCandleRatePerMin(prev);
        return addCandles(prev, rate / 60);
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  // 同步本機真實時間時辰
  useEffect(() => {
    if (!state.settings.syncRealTime) return;
    const sync = () => {
      const tod = resolveTimeOfDayFromClock();
      setState((prev) =>
        prev.settings.timeOfDay === tod
          ? prev
          : { ...prev, settings: { ...prev.settings, timeOfDay: tod } }
      );
    };
    sync();
    const id = window.setInterval(sync, 60_000);
    return () => window.clearInterval(id);
  }, [state.settings.syncRealTime]);

  // 僅在地塊更新時刷新選取地塊快照
  useEffect(() => {
    setSelectedPlot((prev) => (prev ? buildSelectedPlot(stateRef.current, prev.gx, prev.gz) : null));
  }, [state.tiles]);

  // 鍵盤快捷鍵
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const k = e.key.toLowerCase();
      if (k === 'h') {
        setZenMode((z) => {
          const next = !z;
          if (next) {
            setAtmosphereOpen(false);
            setSelectedPlot(null);
            engineRef.current?.setSelectedPlotKey(null);
          }
          return next;
        });
      } else if (k === 'r') {
        setCameraMode('overview');
        engineRef.current?.resetCamera();
      } else if (k === 'f') {
        setCameraMode((m) => {
          const next = m === 'follow' ? 'overview' : 'follow';
          engineRef.current?.setCameraMode(next);
          return next;
        });
      } else if (k === 'b') {
        setBuildEditMode((b) => {
          const next = !b;
          engineRef.current?.setBuildEditMode(next);
          return next;
        });
      } else if (k === 'escape') {
        setSettingsOpen(false);
        setAtmosphereOpen(false);
        setSelectedPlot(null);
        engineRef.current?.setSelectedPlotKey(null);
        setZenMode(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleEnter = () => {
    if (entered) return;
    setEntered(true);
    soundRef.current?.unlockAndStart();
    window.setTimeout(() => setVeilMounted(false), 950);
    window.setTimeout(() => {
      showWhisper('雪落無聲，歡迎回到入夢。', 5600);
    }, 1150);
  };

  const handleUpdateSettings = (patch: Partial<PalaceSettings>) => {
    setState((prev) => {
      const nextSettings: PalaceSettings = { ...prev.settings, ...patch };
      if (patch.syncRealTime) {
        nextSettings.timeOfDay = resolveTimeOfDayFromClock();
      }
      return { ...prev, settings: nextSettings };
    });
    if (patch.timeOfDay && patch.timeOfDay !== state.settings.timeOfDay) {
      showWhisper(pickRandom(TIME_WHISPERS[patch.timeOfDay]), 4800);
    }
    if (patch.snow && patch.snow !== state.settings.snow) {
      showWhisper(pickRandom(SNOW_WHISPERS[patch.snow]), 4800);
    }
    if (patch.showWhispers === false) {
      setWhisperVisible(false);
    }
  };

  const handleUpdateAudio = (patch: Partial<AudioSettings>) => {
    soundRef.current?.unlockAndStart();
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        audio: { ...prev.settings.audio, ...patch },
      },
    }));
  };

  const handleBuild = (gx: number, gz: number, moduleId: ModuleId) => {
    const res = applyBuildModule(state, gx, gz, moduleId, state.tiles[`${gx},${gz}`]?.rotation ?? 0);
    if (!res.built) {
      if (res.reason) showToast(res.reason);
      return;
    }
    setState(res.state);
    persistState(res.state);
    soundRef.current?.playBuildChime();
    const def = MODULES[moduleId];
    showWhisper(def.whisperOnBuild, 5600);
    showToast(res.isRemodel ? `已改建為「${def.name}」` : `撥霧成功 · 闢建「${def.name}」`);
  };

  const handleRotate = (gx: number, gz: number) => {
    setState((prev) => {
      const next = rotateTileRecord(prev, gx, gz);
      persistState(next);
      return next;
    });
    soundRef.current?.playLightToggle(true);
  };

  const handleToggleLights = (key: string) => {
    const cur = state.tiles[key]?.lightsOn ?? true;
    soundRef.current?.playLightToggle(!cur);
    setState((prev) => toggleTileLightsRecord(prev, key, !cur));
  };

  const handleImportJson = (raw: string): boolean => {
    const parsed = parseSaveJson(raw);
    if (!parsed) return false;
    setState(parsed);
    persistState(parsed);
    setSelectedPlot(null);
    engineRef.current?.setSelectedPlotKey(null);
    engineRef.current?.resetCamera();
    return true;
  };

  const handleResetPalace = () => {
    const fresh = createInitialState();
    setState(fresh);
    persistState(fresh);
    setSelectedPlot(null);
    engineRef.current?.setSelectedPlotKey(null);
    engineRef.current?.resetCamera();
    showWhisper('大雪覆盡舊跡，一切重新開始。', 5200);
  };

  return (
    <main className="app-root">
      <div ref={canvasHostRef} className="canvas-host" />

      <MaidBubble bubbleRef={bubbleRef} text={whisperText} visible={entered && whisperVisible} />

      {veilMounted && (
        <IntroVeil
          leaving={entered}
          isFirstVisit={initialBoot.isFirstVisit}
          offlineBonusText={offlineBonusText}
          onEnter={handleEnter}
        />
      )}

      {entered && (
        <>
          <HudTop
            state={state}
            zenMode={zenMode}
            cameraMode={cameraMode}
            buildEditMode={buildEditMode}
            atmosphereOpen={atmosphereOpen}
            onToggleAudio={() =>
              handleUpdateAudio({ enabled: !state.settings.audio.enabled })
            }
            onToggleAtmosphere={() => {
              setAtmosphereOpen((o) => !o);
              setSelectedPlot(null);
              engineRef.current?.setSelectedPlotKey(null);
            }}
            onToggleBuildEdit={() => {
              setBuildEditMode((b) => {
                const next = !b;
                engineRef.current?.setBuildEditMode(next);
                showToast(next ? '已進入修繕模式：點選任一院落可旋轉或改建' : '已返回漫遊模式');
                return next;
              });
            }}
            onToggleCameraMode={() => {
              setCameraMode((m) => {
                const next = m === 'follow' ? 'overview' : 'follow';
                engineRef.current?.setCameraMode(next);
                showToast(next === 'follow' ? '已切換為隨行視角' : '已返回全景沙盤');
                return next;
              });
            }}
            onResetCamera={() => {
              setCameraMode('overview');
              engineRef.current?.resetCamera();
            }}
            onToggleZen={() => {
              setZenMode((z) => {
                const next = !z;
                if (next) {
                  setAtmosphereOpen(false);
                  setSelectedPlot(null);
                  engineRef.current?.setSelectedPlotKey(null);
                }
                return next;
              });
            }}
            onOpenSettings={() => setSettingsOpen(true)}
          />

          {toast && !zenMode && <div className="toast-banner glass-panel">{toast}</div>}

          {atmosphereOpen && !zenMode && (
            <AtmosphereDrawer
              settings={state.settings}
              fps={fps}
              onUpdateSettings={handleUpdateSettings}
              onUpdateAudio={handleUpdateAudio}
            />
          )}

          {selectedPlot && !zenMode && (
            <TilePanel
              state={state}
              plot={selectedPlot}
              onBuild={handleBuild}
              onRotate={handleRotate}
              onToggleLights={handleToggleLights}
              onClose={() => {
                setSelectedPlot(null);
                engineRef.current?.setSelectedPlotKey(null);
              }}
            />
          )}

          {!selectedPlot && !zenMode && (
            <div className="bottom-hint">
              {buildEditMode
                ? '修繕模式 · 點選已建院落可旋轉或改建 · 按 B 返回漫遊'
                : '點雪地喚她慢行 · 點金邊雲霧撥霧拓城 · 點窗燈香爐互動 · H 鍵純淨觀景'}
            </div>
          )}

          {zenMode && (
            <button
              type="button"
              className="zen-exit-btn"
              onClick={() => setZenMode(false)}
            >
              顯示介面（H）
            </button>
          )}

          {settingsOpen && (
            <SettingsModal
              state={state}
              onClose={() => setSettingsOpen(false)}
              onToggleSandbox={(enabled) => {
                handleUpdateSettings({ sandboxMode: enabled });
                showToast(enabled ? '已開啟隨喜沙盒：免消耗燭火自由營造' : '已恢復慢養成模式');
              }}
              onGiftCandles={() => {
                setState((prev) => addCandles(prev, 50));
                soundRef.current?.playMaidChime();
                showToast('已添長明燈：+50 燭火');
              }}
              onImportJson={handleImportJson}
              onResetPalace={handleResetPalace}
            />
          )}
        </>
      )}
    </main>
  );
}
