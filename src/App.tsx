import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PalaceSoundscape } from './audio/soundscape';
import { AtmosphereDrawer } from './components/AtmosphereDrawer';
import { DialogueModal } from './components/DialogueModal';
import { EventModal } from './components/EventModal';
import { FocusTimerWidget } from './components/FocusTimerWidget';
import { HudTop } from './components/HudTop';
import { IntroVeil } from './components/IntroVeil';
import { LanternWishModal } from './components/LanternWishModal';
import { MaidBubble } from './components/MaidBubble';
import { SettingsModal } from './components/SettingsModal';
import { TilePanel } from './components/TilePanel';
import { type PalaceEvent, pickNextEvent } from './data/events';
import { MODULES, SEASON_LABELS } from './data/modules';
import { pickRandom, SNOW_WHISPERS, TIME_WHISPERS } from './data/whispers';
import { PalaceEngine } from './scene/PalaceEngine';
import {
  addCandles,
  addWishLantern,
  applyBuildModule,
  buildSelectedPlot,
  createInitialState,
  deleteWishLantern,
  expandPalaceGrid,
  getCandleRatePerMin,
  loadBlueprintSlot,
  loadSavedState,
  parseSaveJson,
  persistState,
  recordDialogueComplete,
  recordFocusSession,
  recordJournalEvent,
  renameMaidRecord,
  resolveTimeOfDayFromClock,
  rotateTileRecord,
  saveBlueprintSlot,
  setAllTileLights,
  toggleCompanionRecord,
  toggleTileLightsRecord,
} from './state/palaceState';
import type {
  AudioSettings,
  BlueprintSlot,
  CameraMode,
  CompanionId,
  LanternColor,
  ModuleId,
  PalaceSaveState,
  PalaceSettings,
  SelectedPlot,
  WishLanternRecord,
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
  const [focusOpen, setFocusOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [dialogueOpen, setDialogueOpen] = useState(false);
  const [eventOpen, setEventOpen] = useState(false);
  const [wishOpen, setWishOpen] = useState(false);
  const [pendingEvent, setPendingEvent] = useState<PalaceEvent | null>(null);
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
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3400);
  }, []);

  const showWhisper = useCallback((text: string, durationMs = 5200) => {
    if (!stateRef.current.settings.showWhispers) return;
    setWhisperText(text);
    setWhisperVisible(true);
    if (whisperTimerRef.current !== null) window.clearTimeout(whisperTimerRef.current);
    whisperTimerRef.current = window.setTimeout(() => setWhisperVisible(false), durationMs);
  }, []);

  const handleCapturePhoto = useCallback(() => {
    const url = engineRef.current?.captureSnapshot();
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = `rumeng-${stateRef.current.settings.season}-${stateRef.current.lastVisitDate}.png`;
    a.click();
    showToast('已保存純淨無介面 PNG 桌布');
  }, [showToast]);

  const handleLaunchFirework = useCallback(() => {
    soundRef.current?.unlockAndStart();
    for (let i = 0; i < 3; i++) {
      window.setTimeout(() => {
        engineRef.current?.launchFirework(() => soundRef.current?.playFireworkBurst());
      }, i * 380);
    }
    showToast('流光煙火綻入宮城夜空');
    showWhisper('抬頭看，今晚的煙火好溫柔。', 5200);
  }, [showToast, showWhisper]);

  const handleSetCameraMode = useCallback(
    (next: CameraMode) => {
      setCameraMode(next);
      engineRef.current?.setCameraMode(next);
      if (next === 'follow') showToast(`已切換為隨行視角（跟隨${stateRef.current.maidName}）`);
      else if (next === 'cruise') showToast('已開啟電影巡遊鏡頭（按 C 或拖曳可調整）');
      else showToast('已返回自由全景沙盤');
    },
    [showToast]
  );

  // 初始化音景與 3D 引擎
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const sound = new PalaceSoundscape(
      stateRef.current.settings.audio,
      stateRef.current.settings.snow
    );
    sound.updateSeason(stateRef.current.settings.season);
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
      onMaidDoubleClick: () => {
        sound.playMaidChime();
        setDialogueOpen(true);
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
      onCatPet: (catName, message) => {
        sound.playCatMeow();
        showToast(`${catName}：${message}（+1 燭火）`);
        setState((prev) => ({ ...addCandles(prev, 1), warmth: prev.warmth + 1 }));
      },
      onCompanionClick: (name, line) => {
        sound.playMaidChime();
        showToast(`${name}：「${line}」`);
      },
      onSnowmanClick: () => {
        sound.playSnowmanShake();
        showToast('小雪人晃了晃身子，抖落一肩細雪。');
      },
      onOperaClick: () => {
        sound.playOperaMelody();
        showToast('暢音閣奏起一段清雅五聲絲竹（+2 燭火）');
        showWhisper('戲台起樂了，聽著真舒心。', 5200);
        setState((prev) => addCandles(prev, 2));
      },
      onToggleTileLight: (key, lightsOn) => {
        sound.playLightToggle(lightsOn);
        setState((prev) => toggleTileLightsRecord(prev, key, lightsOn));
      },
      onBellRing: () => {
        sound.playTempleBell();
        showWhisper('鐘聲落進夜色裡，四下都靜了。', 6000);
        setState((prev) => addCandles(prev, 2));
      },
      onIncenseTouch: () => {
        sound.playIncenseTouch();
        showWhisper('添了一縷安神暖香。', 4200);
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
  }, [showToast, showWhisper]);

  useEffect(() => {
    engineRef.current?.applyState(stateRef.current);
  }, [
    state.tiles,
    state.expandedGrid,
    state.activeCompanions,
    state.settings.season,
    state.settings.timeOfDay,
    state.settings.snow,
    state.settings.quality,
    state.settings.bloom,
    state.settings.showPerimeter,
    state.settings.catsEnabled,
  ]);

  useEffect(() => {
    soundRef.current?.updateSettings(state.settings.audio);
    soundRef.current?.updateSnowIntensity(state.settings.snow);
    soundRef.current?.updateSeason(state.settings.season);
  }, [state.settings.audio, state.settings.snow, state.settings.season]);

  // 自動存檔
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

  // 被動燭火累積
  useEffect(() => {
    const id = window.setInterval(() => {
      setState((prev) => {
        const rate = getCandleRatePerMin(prev);
        return addCandles(prev, rate / 60);
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  // 柔和微事件提醒
  useEffect(() => {
    if (!entered) return;
    const firstTimer = window.setTimeout(() => {
      setPendingEvent((prev) => prev ?? pickNextEvent(stateRef.current));
    }, 35_000);
    const interval = window.setInterval(() => {
      setPendingEvent((prev) => {
        if (prev) return prev;
        soundRef.current?.playEventChime();
        return pickNextEvent(stateRef.current);
      });
    }, 180_000);
    return () => {
      window.clearTimeout(firstTimer);
      window.clearInterval(interval);
    };
  }, [entered]);

  // 同步本機真實時間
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

  useEffect(() => {
    setSelectedPlot((prev) => (prev ? buildSelectedPlot(stateRef.current, prev.gx, prev.gz) : null));
  }, [state.tiles, state.expandedGrid]);

  // 快捷鍵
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
        handleSetCameraMode(cameraMode === 'follow' ? 'overview' : 'follow');
      } else if (k === 'c') {
        handleSetCameraMode(cameraMode === 'cruise' ? 'overview' : 'cruise');
      } else if (k === 'k') {
        handleLaunchFirework();
      } else if (k === 'b') {
        setBuildEditMode((b) => {
          const next = !b;
          engineRef.current?.setBuildEditMode(next);
          return next;
        });
      } else if (k === 'p') {
        handleCapturePhoto();
      } else if (k === 'escape') {
        setSettingsOpen(false);
        setDialogueOpen(false);
        setEventOpen(false);
        setWishOpen(false);
        setAtmosphereOpen(false);
        setSelectedPlot(null);
        engineRef.current?.setSelectedPlotKey(null);
        setZenMode(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cameraMode, handleCapturePhoto, handleLaunchFirework, handleSetCameraMode]);

  const handleEnter = () => {
    if (entered) return;
    setEntered(true);
    soundRef.current?.unlockAndStart();
    window.setTimeout(() => setVeilMounted(false), 950);
    window.setTimeout(() => {
      showWhisper('歡迎回到入夢，今日也慢慢來罷。', 5600);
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
    if (patch.season && patch.season !== state.settings.season) {
      const label = SEASON_LABELS[patch.season].name;
      showToast(`四時流轉 · 已切至「${label}」`);
      const sLine: Record<PalaceSettings['season'], string> = {
        winter: '又回到落雪的冬天了，好安靜。',
        spring: '積雪融化，海棠花開得正好呢。',
        summer: '聽，夏雨落在琉璃瓦上的聲音。',
        autumn: '秋風起，銀杏葉一片一片飄下來了。',
      };
      showWhisper(sLine[patch.season], 5200);
    }
    if (patch.timeOfDay && patch.timeOfDay !== state.settings.timeOfDay) {
      showWhisper(pickRandom(TIME_WHISPERS[patch.timeOfDay]), 4800);
    }
    if (patch.snow && patch.snow !== state.settings.snow && state.settings.season === 'winter') {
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

  const handleSetAllLights = (on: boolean) => {
    soundRef.current?.playBuildChime();
    setState((prev) => {
      const next = setAllTileLights(prev, on);
      persistState(next);
      return next;
    });
    showToast(on ? '全城宮燈已齊齊點亮' : '全城已熄燈入靜');
  };

  const handleFocusComplete = useCallback(
    (minutes: number, candleReward: number) => {
      soundRef.current?.playTempleBell();
      engineRef.current?.launchSkyLantern('amber');
      engineRef.current?.launchSkyLantern('jade');
      setState((prev) => {
        const next = recordFocusSession(prev, minutes, candleReward);
        persistState(next);
        return next;
      });
      showToast(`靜心 ${minutes} 分鐘圓滿！已鳴鐘放燈（+${candleReward} 燭火）`);
      showWhisper('辛苦啦，歇口氣喝杯溫茶罷。', 6500);
    },
    [showToast, showWhisper]
  );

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

  const handleExpandGrid = () => {
    const res = expandPalaceGrid(state);
    if (!res.expanded) {
      if (res.reason) showToast(res.reason);
      return;
    }
    setState(res.state);
    persistState(res.state);
    soundRef.current?.playTempleBell();
    setSettingsOpen(false);
    showToast('御旨擴疆成功 · 皇城已拓至 7×7（49 境），外牆與護城河已外推');
    showWhisper('城牆外推了一圈，又有好多院地可以慢慢佈置了。', 6200);
  };

  const handleSaveBlueprint = (slotId: BlueprintSlot['id'], label: string) => {
    setState((prev) => {
      const next = saveBlueprintSlot(prev, slotId, label);
      persistState(next);
      return next;
    });
    soundRef.current?.playMaidChime();
  };

  const handleLoadBlueprint = (slotId: BlueprintSlot['id']) => {
    setState((prev) => {
      const next = loadBlueprintSlot(prev, slotId);
      persistState(next);
      return next;
    });
    soundRef.current?.playBuildChime();
    setSelectedPlot(null);
    engineRef.current?.setSelectedPlotKey(null);
  };

  const handleLaunchWish = (text: string, color: LanternColor) => {
    const res = addWishLantern(state, text, color);
    if (!res.wish) return;
    setState(res.state);
    persistState(res.state);
    soundRef.current?.playSkyLanternLaunch();
    engineRef.current?.launchSkyLantern(color);
    showToast('孔明燈已升入夜空');
    showWhisper('願這盞燈把你的心意帶到很高的地方。', 5800);
  };

  const handleReplayWish = (wish: WishLanternRecord) => {
    soundRef.current?.playSkyLanternLaunch();
    engineRef.current?.launchSkyLantern(wish.color);
    showToast(`重溫心願：「${wish.text}」`);
  };

  const handleToggleCompanion = (id: CompanionId) => {
    setState((prev) => {
      const next = toggleCompanionRecord(prev, id);
      persistState(next);
      return next;
    });
    soundRef.current?.playMaidChime();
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
            focusOpen={focusOpen}
            hasPendingEvent={Boolean(pendingEvent)}
            onToggleAudio={() => handleUpdateAudio({ enabled: !state.settings.audio.enabled })}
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
            onSetCameraMode={handleSetCameraMode}
            onResetCamera={() => {
              setCameraMode('overview');
              engineRef.current?.resetCamera();
            }}
            onOpenDialogue={() => {
              setAtmosphereOpen(false);
              setDialogueOpen(true);
            }}
            onOpenEvents={() => {
              setAtmosphereOpen(false);
              setEventOpen(true);
            }}
            onOpenWish={() => {
              setAtmosphereOpen(false);
              setWishOpen(true);
            }}
            onLaunchFirework={handleLaunchFirework}
            onToggleFocus={() => setFocusOpen((f) => !f)}
            onCapturePhoto={handleCapturePhoto}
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

          {focusOpen && !zenMode && (
            <FocusTimerWidget
              totalFocusMinutes={state.focusMinutes}
              onComplete={handleFocusComplete}
              onClose={() => setFocusOpen(false)}
            />
          )}

          {atmosphereOpen && !zenMode && (
            <AtmosphereDrawer
              settings={state.settings}
              fps={fps}
              onUpdateSettings={handleUpdateSettings}
              onUpdateAudio={handleUpdateAudio}
              onSetAllLights={handleSetAllLights}
            />
          )}

          {selectedPlot && !zenMode && (
            <TilePanel
              state={state}
              plot={selectedPlot}
              onBuild={handleBuild}
              onRotate={(gx, gz) => {
                setState((prev) => {
                  const next = rotateTileRecord(prev, gx, gz);
                  persistState(next);
                  return next;
                });
                soundRef.current?.playLightToggle(true);
              }}
              onToggleLights={(key) => {
                const cur = state.tiles[key]?.lightsOn ?? true;
                soundRef.current?.playLightToggle(!cur);
                setState((prev) => toggleTileLightsRecord(prev, key, !cur));
              }}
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
                : `點地喚${state.maidName}慢行 · C 電影巡遊 · K 煙火 · P 桌布截圖 · H 純淨觀景`}
            </div>
          )}

          {zenMode && (
            <button type="button" className="zen-exit-btn" onClick={() => setZenMode(false)}>
              顯示介面（H）
            </button>
          )}

          {dialogueOpen && (
            <DialogueModal
              state={state}
              onClose={() => setDialogueOpen(false)}
              onCompleteDialogue={(id, cGain, wGain) => {
                soundRef.current?.playMaidChime();
                setState((prev) => {
                  const next = recordDialogueComplete(prev, id, cGain, wGain);
                  persistState(next);
                  return next;
                });
              }}
              onRenameMaid={(name) => {
                setState((prev) => {
                  const next = renameMaidRecord(prev, name);
                  persistState(next);
                  return next;
                });
                showToast(`已改名為「${name}」`);
              }}
              onToggleCats={(enabled) => handleUpdateSettings({ catsEnabled: enabled })}
              onToggleCompanion={handleToggleCompanion}
            />
          )}

          {eventOpen && (
            <EventModal
              state={state}
              initialEvent={pendingEvent}
              onClose={() => setEventOpen(false)}
              onResolveEvent={(eventId, choiceIdx, cGain, wGain) => {
                soundRef.current?.playEventChime();
                setPendingEvent(null);
                setState((prev) => {
                  const next = recordJournalEvent(prev, eventId, choiceIdx, cGain, wGain);
                  persistState(next);
                  return next;
                });
              }}
            />
          )}

          {wishOpen && (
            <LanternWishModal
              wishes={state.wishes}
              onClose={() => setWishOpen(false)}
              onLaunchWish={handleLaunchWish}
              onReplayWish={handleReplayWish}
              onDeleteWish={(id) => {
                setState((prev) => {
                  const next = deleteWishLantern(prev, id);
                  persistState(next);
                  return next;
                });
              }}
            />
          )}

          {settingsOpen && (
            <SettingsModal
              state={state}
              onClose={() => setSettingsOpen(false)}
              onToggleSandbox={(enabled) => {
                handleUpdateSettings({ sandboxMode: enabled });
                showToast(enabled ? '已開啟隨喜沙盒：免消耗燭火自由營造' : '已恢復慢養成模式');
              }}
              onExpandGrid={handleExpandGrid}
              onSaveBlueprint={handleSaveBlueprint}
              onLoadBlueprint={handleLoadBlueprint}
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
