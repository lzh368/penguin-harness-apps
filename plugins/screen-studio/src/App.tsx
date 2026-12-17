import React from "react";
import {
  Video,
  Square,
  Upload,
  Download,
  Sparkles,
  Crosshair,
  Activity,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import {
  AreaCropBounds,
  DesktopSource,
  HudRecordPayload,
  MousePoint,
  StudioConfig,
  TrackerTargetOptions,
  VideoClipSegment,
  ZoomSegment,
} from "./types";
import { createDemoProjectData } from "./utils/demoGenerator";
import {
  generateAutoZoomSegments,
  getCursorAtTime,
  SPRING_CONFIGS,
  stepSpring,
} from "./utils/springPhysics";
import {
  buildTimelinePlan,
  CaptureBoundsGeometry,
  mapOutputTimeToSourceTime,
  mapSourceTimeToOutputTime,
  normalizeAndFilterMouseEvents,
  stepProjectClock,
} from "./utils/projectClock";
import {
  CameraSpringState,
  createInitialSpringState,
  FrameLayoutMetrics,
  getCanvasResolution,
  renderStudioFrame,
} from "./utils/canvasRenderer";
import { Timeline } from "./components/Timeline";
import { InspectorPanel } from "./components/InspectorPanel";
import { SourcePickerModal } from "./components/SourcePickerModal";
import { FloatingHudWindow } from "./components/FloatingHudWindow";
import { AreaSelectorOverlay } from "./components/AreaSelectorOverlay";
import { RecordingDimMask } from "./components/RecordingDimMask";

const DEFAULT_CONFIG: StudioConfig = {
  wallpaperId: "sequoia-twilight",
  customColor: "#1e1b4b",
  padding: 68,
  borderRadius: 20,
  shadowIntensity: 78,
  insetBorder: true,
  macosHeader: true,
  aspectRatio: "16:9",
  springPreset: "smooth",
  playbackSpeed: 1,
  cursorScale: 1.4,
  showClickRipple: true,
  smoothCursorMove: true,
  motionBlur: true,
  audioMuted: false,
  preservePitch: true,
  webcamEnabled: false,
  webcamCorner: "bottom-right",
  webcamShape: "circle",
  webcamSize: 210,
  webcamShrinkOnZoom: true,
};

export default function App() {
  const isDesktopEnvironment = Boolean(window.studioAPI?.isDesktopApp);
  const [routeHash, setRouteHash] = React.useState<string>(
    () => window.location.hash || "#studio",
  );

  React.useEffect(() => {
    const onHash = () => setRouteHash(window.location.hash || "#studio");
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  // Only render standalone desktop Floating HUD / Area / Mask windows when actually inside the Electron desktop runtime
  if (isDesktopEnvironment) {
    if (routeHash.startsWith("#hud")) {
      return <FloatingHudWindow />;
    }
    if (routeHash.startsWith("#area")) {
      return <AreaSelectorOverlay />;
    }
    if (routeHash.startsWith("#mask")) {
      return <RecordingDimMask />;
    }
  }

  return <MainStudioWorkspace />;
}

function MainStudioWorkspace() {
  const initialDemo = React.useMemo(() => createDemoProjectData(), []);

  // Project state
  const [config, setConfig] = React.useState<StudioConfig>(DEFAULT_CONFIG);
  const [isDemoMode, setIsDemoMode] = React.useState<boolean>(true);
  const [videoUrl, setVideoUrl] = React.useState<string | null>(null);
  const [areaCrop, setAreaCrop] = React.useState<AreaCropBounds | null>(null);
  const areaCropRef = React.useRef<AreaCropBounds | null>(null);
  areaCropRef.current = areaCrop;
  const [duration, setDuration] = React.useState<number>(initialDemo.duration);
  const [currentTime, setCurrentTime] = React.useState<number>(0);
  const [trimStart, setTrimStart] = React.useState<number>(0);
  const [trimEnd, setTrimEnd] = React.useState<number>(initialDemo.duration);
  const [isPlaying, setIsPlaying] = React.useState<boolean>(true);

  // Split Video Clip Segments state (supports frame-accurate splitting & per-segment speed)
  const [clipSegments, setClipSegments] = React.useState<VideoClipSegment[]>(
    () => [
      {
        id: "clip-initial",
        startTime: 0,
        endTime: initialDemo.duration,
        speed: 1,
      },
    ],
  );
  const [selectedClipId, setSelectedClipId] = React.useState<string | null>(
    null,
  );

  // Zoom & Mouse Tracking state
  const [mouseEvents, setMouseEvents] = React.useState<MousePoint[]>(
    initialDemo.mouseEvents,
  );
  const [zoomSegments, setZoomSegments] = React.useState<ZoomSegment[]>(
    initialDemo.zoomSegments,
  );
  const [selectedSegmentId, setSelectedSegmentId] = React.useState<
    string | null
  >(initialDemo.zoomSegments[0]?.id || null);

  // Recording & Source Picker state
  const [pickerOpen, setPickerOpen] = React.useState<boolean>(false);
  const [sources, setSources] = React.useState<DesktopSource[]>([]);
  const [loadingSources, setLoadingSources] = React.useState<boolean>(false);
  const [sourceError, setSourceError] = React.useState<string | null>(null);
  const [micEnabled, setMicEnabled] = React.useState<boolean>(false);
  const [isRecording, setIsRecording] = React.useState<boolean>(false);
  const [recordingSec, setRecordingSec] = React.useState<number>(0);
  const [liveClickCount, setLiveClickCount] = React.useState<number>(0);

  // Export & Runtime Capabilities state
  const [isExporting, setIsExporting] = React.useState<boolean>(false);
  const [exportProgress, setExportProgress] = React.useState<number>(0);
  const [workbenchCaps, setWorkbenchCaps] = React.useState<{
    hasNativeTracker: boolean;
    desktopAppInstalled: boolean;
  }>({
    hasNativeTracker: Boolean(window.studioAPI?.isDesktopApp),
    desktopAppInstalled: Boolean(window.studioAPI?.isDesktopApp),
  });
  const [statusBanner, setStatusBanner] = React.useState<string | null>(
    "已加载交互演示工程 — 可直接播放体验弹簧缩放，或点击左上角「新录制」捕获真实屏幕与全局鼠标点击",
  );

  // Refs for Canvas, Audio Graph & Media Elements
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const webcamRef = React.useRef<HTMLVideoElement | null>(null);
  const webcamStreamRef = React.useRef<MediaStream | null>(null);
  const mediaRecorderRef = React.useRef<MediaRecorder | null>(null);
  const recordedChunksRef = React.useRef<Blob[]>([]);
  const fallbackEventsRef = React.useRef<MousePoint[]>([]);
  const recordStartPerfRef = React.useRef<number>(0);
  const recordStartEpochMsRef = React.useRef<number>(0);
  const trackerStartEpochMsRef = React.useRef<number | undefined>(undefined);
  const nativeTrackerActiveRef = React.useRef<boolean>(false);
  const captureBoundsRef = React.useRef<CaptureBoundsGeometry | null>(null);
  const exportAbortControllerRef = React.useRef<AbortController | null>(null);
  const exportRecorderRef = React.useRef<MediaRecorder | null>(null);
  const exportAudioGainRef = React.useRef<GainNode | null>(null);
  const audioCtxRef = React.useRef<AudioContext | null>(null);
  const mediaElementSourceRef =
    React.useRef<MediaElementAudioSourceNode | null>(null);

  const springRef = React.useRef<CameraSpringState>(createInitialSpringState());
  const lastLayoutRef = React.useRef<FrameLayoutMetrics | null>(null);
  const currentTimeRef = React.useRef<number>(0);
  currentTimeRef.current = currentTime;
  const isPlayingRef = React.useRef<boolean>(isPlaying);
  isPlayingRef.current = isPlaying;
  const outputClockRef = React.useRef<number>(0);
  const exportStartPerfRef = React.useRef<number | null>(null);
  const exportPausedDurationRef = React.useRef<number>(0);
  const seekPendingRef = React.useRef<boolean>(false);
  const loopGenerationRef = React.useRef<number>(0);

  const updateConfig = React.useCallback((patch: Partial<StudioConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  // Toggle Webcam stream
  const handleToggleWebcamDevice = React.useCallback(async () => {
    if (webcamStreamRef.current) {
      webcamStreamRef.current.getTracks().forEach((t) => t.stop());
      webcamStreamRef.current = null;
      if (webcamRef.current) webcamRef.current.srcObject = null;
      updateConfig({ webcamEnabled: false });
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480 },
        audio: false,
      });
      webcamStreamRef.current = stream;
      if (webcamRef.current) {
        webcamRef.current.srcObject = stream;
        await webcamRef.current.play();
      }
      updateConfig({ webcamEnabled: true });
    } catch (err: any) {
      setStatusBanner(`摄像头开启失败: ${err?.message || "请检查权限"}`);
    }
  }, [updateConfig]);

  // Subscribe to live native mouse events during recording + probe workbench capabilities + cleanup on unmount
  React.useEffect(() => {
    if (!window.studioAPI?.isDesktopApp) {
      fetch("../api/info")
        .then((r) => (r.ok ? r.json() : null))
        .then((info) => {
          if (info && typeof info === "object") {
            setWorkbenchCaps({
              hasNativeTracker: Boolean(info.hasNativeTracker),
              desktopAppInstalled: Boolean(info.desktopAppInstalled),
            });
          }
        })
        .catch(() => {});
    }

    const unsubMouse = window.studioAPI?.onMouseEvent
      ? window.studioAPI.onMouseEvent((evt) => {
          if (evt.type === "down") {
            setLiveClickCount((c) => c + 1);
          }
        })
      : undefined;

    const cleanupTrackerOnUnload = () => {
      if (nativeTrackerActiveRef.current) {
        if (window.studioAPI?.stopMouseTracker) {
          void window.studioAPI.stopMouseTracker().catch(() => {});
        } else {
          fetch("../api/tracker/stop", {
            method: "POST",
            keepalive: true,
          }).catch(() => {});
        }
      }
    };

    window.addEventListener("beforeunload", cleanupTrackerOnUnload);
    return () => {
      unsubMouse?.();
      window.removeEventListener("beforeunload", cleanupTrackerOnUnload);
      cleanupTrackerOnUnload();
      exportAbortControllerRef.current?.abort();
    };
  }, []);

  // Recording timer
  React.useEffect(() => {
    if (!isRecording) {
      setRecordingSec(0);
      return;
    }
    const timer = window.setInterval(() => {
      setRecordingSec((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [isRecording]);

  // Split video clip at current playhead position
  const handleSplitClipAtPlayhead = React.useCallback(() => {
    const t = Number(currentTimeRef.current.toFixed(2));
    const targetClip = clipSegments.find(
      (c) => t > c.startTime + 0.25 && t < c.endTime - 0.25,
    );
    if (!targetClip) {
      setStatusBanner(
        "请先将红色播放指针移动到片段中间位置（距离边缘大于 0.25 秒）再执行切分",
      );
      return;
    }

    const firstHalf: VideoClipSegment = {
      ...targetClip,
      endTime: t,
    };
    const secondHalf: VideoClipSegment = {
      id: `clip-${Date.now()}-${Math.round(t * 100)}`,
      startTime: t,
      endTime: targetClip.endTime,
      speed: targetClip.speed,
      deleted: targetClip.deleted,
    };

    setClipSegments((prev) =>
      prev
        .flatMap((c) =>
          c.id === targetClip.id ? [firstHalf, secondHalf] : [c],
        )
        .sort((a, b) => a.startTime - b.startTime),
    );
    setSelectedSegmentId(null);
    setSelectedClipId(secondHalf.id);
    setStatusBanner(
      `已在 ${t.toFixed(2)}s 处切分视频！现在可在下方工具栏为切出的片段单独设置 0.5x~4x 倍速或跳过该段`,
    );
  }, [clipSegments]);

  const handleUpdateClip = React.useCallback(
    (id: string, patch: Partial<VideoClipSegment>) => {
      setClipSegments((prev) =>
        prev.map((c) => (c.id === id ? { ...c, ...patch } : c)),
      );
    },
    [],
  );

  const handleDeleteOrRestoreClip = React.useCallback((id: string) => {
    setClipSegments((prev) =>
      prev.map((c) => (c.id === id ? { ...c, deleted: !c.deleted } : c)),
    );
  }, []);

  const handleResetClips = React.useCallback(() => {
    setClipSegments([
      {
        id: `clip-reset-${Date.now()}`,
        startTime: 0,
        endTime: duration,
        speed: 1,
      },
    ]);
    setSelectedClipId(null);
    setStatusBanner("已合并还原所有切分片段");
  }, [duration]);

  // Keyboard shortcuts (Space to play/pause, S to Split clip at playhead, Delete to remove zoom block)
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (["INPUT", "TEXTAREA"].includes((e.target as HTMLElement)?.tagName))
        return;
      if (e.code === "Space") {
        e.preventDefault();
        setIsPlaying((prev) => {
          const next = !prev;
          isPlayingRef.current = next;
          if (!isDemoMode && videoRef.current) {
            if (next) videoRef.current.play().catch(() => {});
            else videoRef.current.pause();
          }
          return next;
        });
      } else if (e.code === "KeyS" && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        handleSplitClipAtPlayhead();
      } else if (
        (e.code === "Backspace" || e.code === "Delete") &&
        selectedSegmentId
      ) {
        setZoomSegments((segs) =>
          segs.filter((s) => s.id !== selectedSegmentId),
        );
        setSelectedSegmentId(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedSegmentId, handleSplitClipAtPlayhead, isDemoMode]);

  // Main 60fps Animation & Spring Physics Render Loop (Single-chain scheduler + generation guard!)
  React.useEffect(() => {
    let rafId = 0;
    let tickTimerId = 0;
    let disposed = false;
    let lastPerf = performance.now();
    let lastRafWallMs = lastPerf;
    let exportPausedDurationMs =
      typeof exportPausedDurationRef !== "undefined" && exportPausedDurationRef
        ? exportPausedDurationRef.current
        : 0;
    let exportClockFrozen = false;
    let seekPendingTargetSec: number | null = null;
    let seekStartedWallMs = 0;
    let seekPresentedReady = false;
    let seekCleanFn: (() => void) | null = null;

    const syncExportPausedDuration = (val: number) => {
      exportPausedDurationMs = Math.max(0, val);
      if (
        typeof exportPausedDurationRef !== "undefined" &&
        exportPausedDurationRef
      ) {
        exportPausedDurationRef.current = exportPausedDurationMs;
      }
    };
    const setSeekPendingFlag = (pending: boolean) => {
      if (typeof seekPendingRef !== "undefined" && seekPendingRef) {
        seekPendingRef.current = pending;
      }
    };
    const pauseExportRecorder = () => {
      if (!isExporting) return;
      const rec =
        typeof exportRecorderRef !== "undefined" && exportRecorderRef
          ? exportRecorderRef.current
          : null;
      if (rec && rec.state === "recording" && typeof rec.pause === "function") {
        try {
          rec.pause();
        } catch {
          // ignore
        }
      }
      const gain =
        typeof exportAudioGainRef !== "undefined" && exportAudioGainRef
          ? exportAudioGainRef.current
          : null;
      if (gain && gain.gain) {
        try {
          gain.gain.value = 0;
        } catch {
          // ignore
        }
      }
    };
    const resumeExportRecorder = () => {
      if (!isExporting) return;
      const rec =
        typeof exportRecorderRef !== "undefined" && exportRecorderRef
          ? exportRecorderRef.current
          : null;
      if (rec && rec.state === "paused" && typeof rec.resume === "function") {
        try {
          rec.resume();
        } catch {
          // ignore
        }
      }
      const gain =
        typeof exportAudioGainRef !== "undefined" && exportAudioGainRef
          ? exportAudioGainRef.current
          : null;
      if (gain && gain.gain) {
        try {
          gain.gain.value = 1;
        } catch {
          // ignore
        }
      }
    };

    const gen = loopGenerationRef ? ++loopGenerationRef.current : 1;
    const isStale = () =>
      disposed ||
      (loopGenerationRef ? loopGenerationRef.current !== gen : false);

    const timelinePlan = buildTimelinePlan(
      clipSegments,
      trimStart,
      trimEnd,
      config.playbackSpeed,
    );

    const beginDeterministicSeek = (
      vEl: HTMLVideoElement,
      targetSec: number,
      targetRate: number,
      nowWallMs: number,
    ) => {
      if (seekCleanFn) {
        seekCleanFn();
        seekCleanFn = null;
      }

      // Immediately pause the video element BEFORE changing currentTime so it cannot decode or play
      // any frame from a deleted segment!
      try {
        if (!vEl.paused) {
          vEl.pause();
        }
      } catch {
        // ignore
      }

      if (isExporting) {
        exportClockFrozen = true;
        pauseExportRecorder();
        if (
          exportStartPerfRef?.current !== null &&
          exportStartPerfRef?.current !== undefined
        ) {
          syncExportPausedDuration(
            nowWallMs -
              exportStartPerfRef.current -
              (outputClockRef ? outputClockRef.current : 0) * 1000,
          );
        }
      }

      seekPendingTargetSec = targetSec;
      seekStartedWallMs = nowWallMs;
      seekPresentedReady = false;
      setSeekPendingFlag(true);

      let rvfcHandle = 0;
      const onSeeked = () => {
        if (isStale() || seekPendingTargetSec !== targetSec) return;
        const rVFC = (vEl as any).requestVideoFrameCallback;
        if (typeof rVFC === "function") {
          try {
            rvfcHandle = rVFC.call(vEl, () => {
              if (seekPendingTargetSec === targetSec) {
                seekPresentedReady = true;
              }
            });
            // Also fallback after 28ms in case rVFC does not fire while paused in a hidden window
            window.setTimeout(() => {
              if (
                seekPendingTargetSec === targetSec &&
                !vEl.seeking &&
                vEl.readyState >= 2
              ) {
                seekPresentedReady = true;
              }
            }, 28);
            return;
          } catch {
            // fallback
          }
        }
        seekPresentedReady = true;
      };

      const onError = () => {
        if (seekPendingTargetSec === targetSec && !isExporting) {
          seekPresentedReady = true;
        }
      };

      vEl.addEventListener("seeked", onSeeked, { once: true });
      vEl.addEventListener("error", onError, { once: true });

      seekCleanFn = () => {
        vEl.removeEventListener("seeked", onSeeked);
        vEl.removeEventListener("error", onError);
        const cVFC = (vEl as any).cancelVideoFrameCallback;
        if (rvfcHandle && typeof cVFC === "function") {
          try {
            cVFC.call(vEl, rvfcHandle);
          } catch {
            // ignore
          }
        }
      };

      try {
        if (Math.abs(vEl.playbackRate - targetRate) > 0.01) {
          vEl.playbackRate = targetRate;
        }
        vEl.currentTime = targetSec;
      } catch {
        if (!isExporting) {
          seekPresentedReady = true;
        }
      }
    };

    // Pure update & render step: never schedules requestAnimationFrame itself!
    const updateAndRenderFrame = (now: number) => {
      if (isStale()) return;

      const elapsedSec = (now - lastPerf) / 1000;
      const rawDt = Math.min(
        0.05,
        Math.max(0.004, elapsedSec > 0 ? elapsedSec : 0.016),
      );
      lastPerf = now;

      let nextTime = currentTimeRef.current;
      const activePlaying =
        typeof isPlayingRef !== "undefined" ? isPlayingRef.current : isPlaying;

      // Advance unified project clock during both preview playback AND video export!
      if ((activePlaying || isExporting) && !isRecording) {
        if (
          isExporting &&
          !isDemoMode &&
          (exportStartPerfRef?.current === null ||
            exportStartPerfRef?.current === undefined)
        ) {
          return;
        }

        const vEl = !isDemoMode && videoRef.current ? videoRef.current : null;

        // 1. If a cut-boundary seek is currently in flight, wait until the target frame is BOTH seeked
        //    AND decoded/presented (`seekPresentedReady`) before writing ANY frame to the export canvas
        //    or advancing the output clock!
        if (vEl && seekPendingTargetSec !== null) {
          const seekElapsedMs = now - seekStartedWallMs;
          const frameReady =
            seekPresentedReady &&
            !vEl.seeking &&
            vEl.readyState >= 2 &&
            Math.abs(vEl.currentTime - seekPendingTargetSec) < 0.25;
          const targetReady = isExporting
            ? frameReady
            : frameReady || seekElapsedMs >= 800;

          if (!targetReady) {
            if (isExporting) {
              exportClockFrozen = true;
              pauseExportRecorder();
              if (
                exportStartPerfRef?.current !== null &&
                exportStartPerfRef?.current !== undefined
              ) {
                syncExportPausedDuration(
                  now -
                    exportStartPerfRef.current -
                    (outputClockRef ? outputClockRef.current : 0) * 1000,
                );
              }
            }
            // Freeze canvas & MediaRecorder output on the last valid pre-cut frame until seek finishes!
            return;
          }

          if (seekCleanFn) {
            seekCleanFn();
            seekCleanFn = null;
          }
          if (
            isExporting &&
            exportStartPerfRef?.current !== null &&
            exportStartPerfRef?.current !== undefined
          ) {
            syncExportPausedDuration(
              now -
                exportStartPerfRef.current -
                (outputClockRef ? outputClockRef.current : 0) * 1000,
            );
          }
          seekPendingTargetSec = null;
          seekPresentedReady = false;
          setSeekPendingFlag(false);
          if (vEl.paused) {
            vEl.play().catch(() => {});
          }
        }

        if (isExporting && vEl && (vEl.seeking || vEl.readyState < 2)) {
          exportClockFrozen = true;
          pauseExportRecorder();
          if (
            exportStartPerfRef?.current !== null &&
            exportStartPerfRef?.current !== undefined
          ) {
            syncExportPausedDuration(
              now -
                exportStartPerfRef.current -
                (outputClockRef ? outputClockRef.current : 0) * 1000,
            );
          }
          return;
        }

        if (exportClockFrozen) {
          exportClockFrozen = false;
          if (
            isExporting &&
            exportStartPerfRef?.current !== null &&
            exportStartPerfRef?.current !== undefined
          ) {
            syncExportPausedDuration(
              now -
                exportStartPerfRef.current -
                (outputClockRef ? outputClockRef.current : 0) * 1000,
            );
          }
        }

        // 2. Proactively check if `vEl.currentTime` has entered a deleted gap (or crossed the current slice's sourceEnd)
        //    between ticks — if so, pause immediately and jump before `drawImage` can ever sample a deleted frame!
        const prevSliceInfo = mapOutputTimeToSourceTime(
          timelinePlan,
          outputClockRef ? outputClockRef.current : 0,
        );
        if (
          vEl &&
          prevSliceInfo.slice &&
          vEl.currentTime >= prevSliceInfo.slice.sourceEnd - 0.005
        ) {
          const nextIdx = prevSliceInfo.sliceIndex + 1;
          if (nextIdx < timelinePlan.slices.length) {
            const nextSlice = timelinePlan.slices[nextIdx];
            if (outputClockRef) {
              outputClockRef.current = nextSlice.outputStart;
            }
            if (
              isExporting &&
              exportStartPerfRef?.current !== null &&
              exportStartPerfRef?.current !== undefined
            ) {
              syncExportPausedDuration(
                now - exportStartPerfRef.current - nextSlice.outputStart * 1000,
              );
            }
            nextTime = nextSlice.sourceStart;
            currentTimeRef.current = nextTime;
            setCurrentTime(nextTime);
            const jumpDist = Math.abs(
              nextSlice.sourceStart - prevSliceInfo.slice.sourceEnd,
            );
            if (jumpDist > 0.04) {
              beginDeterministicSeek(
                vEl,
                nextSlice.sourceStart,
                nextSlice.effectiveSpeed,
                now,
              );
              return;
            } else {
              if (
                Math.abs(vEl.playbackRate - nextSlice.effectiveSpeed) > 0.01
              ) {
                vEl.playbackRate = nextSlice.effectiveSpeed;
              }
            }
          }
        }

        let nextOutTime: number;
        let looped = false;
        let ended = false;

        if (
          isExporting &&
          exportStartPerfRef?.current !== null &&
          exportStartPerfRef?.current !== undefined
        ) {
          // During export, bind output clock to monotonic wall-clock elapsed time minus any seek-wait pause
          const prevOut = outputClockRef ? outputClockRef.current : 0;
          nextOutTime = Math.max(
            prevOut,
            (now - exportStartPerfRef.current - exportPausedDurationMs) / 1000,
          );
          if (nextOutTime >= timelinePlan.totalOutputDuration) {
            nextOutTime = timelinePlan.totalOutputDuration;
            ended = true;
          }
        } else {
          const baseSourceTime =
            vEl && Number.isFinite(vEl.currentTime) && clipSegments.length <= 1
              ? vEl.currentTime
              : nextTime;
          const stepped = stepProjectClock(
            timelinePlan,
            baseSourceTime,
            rawDt,
            !isExporting,
          );
          nextOutTime = stepped.outputTime;
          looped = stepped.discontinuity;
          ended = stepped.ended;
        }

        const prevMapped = mapOutputTimeToSourceTime(
          timelinePlan,
          outputClockRef ? outputClockRef.current : 0,
        );
        const nextMapped = mapOutputTimeToSourceTime(timelinePlan, nextOutTime);

        const sliceChanged =
          looped || prevMapped.sliceIndex !== nextMapped.sliceIndex;
        const isDiscontinuousJump =
          looped ||
          (sliceChanged &&
            prevMapped.slice &&
            nextMapped.slice &&
            Math.abs(
              nextMapped.slice.sourceStart - prevMapped.slice.sourceEnd,
            ) > 0.04);

        if (isDiscontinuousJump && nextMapped.slice) {
          nextOutTime = nextMapped.slice.outputStart;
          nextTime = nextMapped.slice.sourceStart;
          if (
            isExporting &&
            exportStartPerfRef?.current !== null &&
            exportStartPerfRef?.current !== undefined
          ) {
            syncExportPausedDuration(
              now - exportStartPerfRef.current - nextOutTime * 1000,
            );
          }
        } else {
          nextTime = nextMapped.sourceTime;
        }

        if (outputClockRef) {
          outputClockRef.current = nextOutTime;
        }

        if (vEl && !isStale()) {
          const preservePitch = config.preservePitch ?? true;
          if ("preservesPitch" in vEl) {
            (vEl as any).preservesPitch = preservePitch;
          }
          if (Math.abs(vEl.playbackRate - nextMapped.effectiveSpeed) > 0.01) {
            vEl.playbackRate = nextMapped.effectiveSpeed;
          }

          const nearSliceEnd =
            Boolean(nextMapped.slice) &&
            (vEl.currentTime >= nextMapped.slice!.sourceEnd - 0.08 ||
              nextTime >= nextMapped.slice!.sourceEnd - 0.08);
          const driftThreshold = isExporting ? 0.45 : 0.15;
          const needsSeek =
            !(isExporting && ended) &&
            (isDiscontinuousJump ||
              (!vEl.seeking &&
                !vEl.ended &&
                !nearSliceEnd &&
                Math.abs(vEl.currentTime - nextTime) > driftThreshold));

          if (needsSeek) {
            currentTimeRef.current = nextTime;
            setCurrentTime(nextTime);
            beginDeterministicSeek(
              vEl,
              nextTime,
              nextMapped.effectiveSpeed,
              now,
            );
            // Do NOT render `vEl` onto the canvas before the seek completes!
            return;
          } else if (isExporting && ended) {
            if (!vEl.paused) {
              vEl.pause();
            }
          } else if (
            vEl.paused &&
            !ended &&
            !vEl.ended &&
            !nearSliceEnd &&
            !vEl.seeking
          ) {
            vEl.play().catch(() => {});
          }
        }

        if (isExporting && !ended) {
          resumeExportRecorder();
        }

        currentTimeRef.current = nextTime;
        setCurrentTime(nextTime);
      }

      // Determine active zoom segment at `nextTime`
      const activeSeg =
        zoomSegments.find(
          (s) => nextTime >= s.startTime && nextTime <= s.endTime,
        ) || null;

      const cursorNow = getCursorAtTime(mouseEvents, nextTime);
      const targetScale = activeSeg ? activeSeg.scale : 1.0;
      const targetFocusX = activeSeg
        ? activeSeg.mode === "follow-cursor"
          ? cursorNow.x
          : activeSeg.targetX
        : 0.5;
      const targetFocusY = activeSeg
        ? activeSeg.mode === "follow-cursor"
          ? cursorNow.y
          : activeSeg.targetY
        : 0.5;

      const { stiffness, damping } = SPRING_CONFIGS[config.springPreset];
      const sp = springRef.current;

      const sScale = stepSpring(
        sp.scale,
        sp.scaleVel,
        targetScale,
        stiffness,
        damping,
        rawDt,
      );
      const sFx = stepSpring(
        sp.focusX,
        sp.focusXVel,
        targetFocusX,
        stiffness,
        damping,
        rawDt,
      );
      const sFy = stepSpring(
        sp.focusY,
        sp.focusYVel,
        targetFocusY,
        stiffness,
        damping,
        rawDt,
      );

      // Cursor spring smoothing (snappier so cursor feels responsive yet butter-smooth)
      const sCx = stepSpring(
        sp.cursorX,
        sp.cursorXVel,
        cursorNow.x,
        380,
        34,
        rawDt,
      );
      const sCy = stepSpring(
        sp.cursorY,
        sp.cursorYVel,
        cursorNow.y,
        380,
        34,
        rawDt,
      );

      // Webcam PiP shrinks slightly when camera zooms in
      const targetWebcamScale =
        activeSeg && config.webcamShrinkOnZoom ? 0.76 : 1.0;
      const sWeb = stepSpring(
        sp.webcamScale,
        sp.webcamScaleVel,
        targetWebcamScale,
        stiffness,
        damping,
        rawDt,
      );

      springRef.current = {
        scale: sScale.value,
        scaleVel: sScale.velocity,
        focusX: sFx.value,
        focusXVel: sFx.velocity,
        focusY: sFy.value,
        focusYVel: sFy.velocity,
        cursorX: sCx.value,
        cursorXVel: sCx.velocity,
        cursorY: sCy.value,
        cursorYVel: sCy.velocity,
        webcamScale: sWeb.value,
        webcamScaleVel: sWeb.velocity,
      };

      const canvas = canvasRef.current;
      if (canvas && !isStale()) {
        const ctx = canvas.getContext("2d");
        if (ctx) {
          const vEl = videoRef.current;
          const res = getCanvasResolution(
            config.aspectRatio,
            vEl?.videoWidth || 1920,
            vEl?.videoHeight || 1080,
          );
          if (canvas.width !== res.width || canvas.height !== res.height) {
            canvas.width = res.width;
            canvas.height = res.height;
          }

          lastLayoutRef.current = renderStudioFrame({
            ctx,
            canvasW: canvas.width,
            canvasH: canvas.height,
            videoEl: vEl,
            webcamEl: webcamRef.current,
            isDemoMode,
            timeSec: nextTime,
            config,
            springState: springRef.current,
            mouseEvents,
            activeSegment: activeSeg,
            areaCrop,
          });
        }
      }
    };

    // Single RAF scheduler chain: only schedules the next RAF after the current RAF callback runs
    const tick = (rafNow: number) => {
      rafId = 0;
      if (isStale()) return;
      const now = Math.max(rafNow, performance.now());
      lastRafWallMs = now;
      updateAndRenderFrame(now);
      if (!isStale()) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);

    // Mutually-exclusive background fallback: ONLY steps if RAF is throttled/paused (e.g. hidden window during export)
    // and NEVER calls requestAnimationFrame(tick)!
    tickTimerId = window.setInterval(() => {
      if (isStale()) return;
      const now = performance.now();
      const docHidden = typeof document !== "undefined" && document.hidden;
      if (docHidden || now - lastRafWallMs >= (isExporting ? 18 : 48)) {
        lastRafWallMs = now;
        updateAndRenderFrame(now);
      }
    }, 20);

    return () => {
      disposed = true;
      setSeekPendingFlag(false);
      if (seekCleanFn) {
        seekCleanFn();
        seekCleanFn = null;
      }
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (tickTimerId) {
        clearInterval(tickTimerId);
        tickTimerId = 0;
      }
    };
  }, [
    isPlaying,
    isRecording,
    isExporting,
    isDemoMode,
    trimStart,
    trimEnd,
    config,
    clipSegments,
    zoomSegments,
    mouseEvents,
    areaCrop,
  ]);

  // Seek handler
  const handleSeek = React.useCallback(
    (timeSec: number) => {
      const clamped = Number(
        Math.max(0, Math.min(duration, timeSec)).toFixed(2),
      );
      if (!isExporting) {
        isPlayingRef.current = false;
        setIsPlaying(false);
        if (videoRef.current) {
          videoRef.current.pause();
        }
      }
      const plan = buildTimelinePlan(
        clipSegments,
        trimStart,
        trimEnd,
        config.playbackSpeed,
      );
      const mapped = mapSourceTimeToOutputTime(plan, clamped);
      outputClockRef.current = mapped.outputTime;
      currentTimeRef.current = clamped;
      setCurrentTime(clamped);
      if (!isDemoMode && videoRef.current) {
        videoRef.current.currentTime = clamped;
      }
    },
    [
      clipSegments,
      config.playbackSpeed,
      duration,
      isDemoMode,
      isExporting,
      trimEnd,
      trimStart,
    ],
  );

  // Toggle Play/Pause
  const handleTogglePlay = React.useCallback(() => {
    setIsPlaying((prev) => {
      const next = !prev;
      isPlayingRef.current = next;
      if (!isDemoMode && videoRef.current) {
        if (next) videoRef.current.play().catch(() => {});
        else videoRef.current.pause();
      }
      return next;
    });
  }, [isDemoMode]);

  // Open Floating Desktop Recorder HUD (or fallback to in-window modal / workbench recorder)
  const handleOpenRecorderModal = React.useCallback(async () => {
    if (window.studioAPI?.openHud) {
      await window.studioAPI.openHud(true);
      return;
    }

    setPickerOpen(true);
    setLoadingSources(true);
    setSourceError(null);

    if (window.studioAPI?.getSources) {
      const res = await window.studioAPI.getSources();
      setLoadingSources(false);
      if (Array.isArray(res)) {
        setSources(res);
      } else {
        setSources([]);
        setSourceError(res.error);
      }
    } else {
      setLoadingSources(false);
      setSources([]);
    }
  }, []);

  const handleLaunchDesktopAppFromWorkbench = React.useCallback(async () => {
    try {
      const r = await fetch("../api/launch-desktop", { method: "POST" });
      const data = await r.json().catch(() => ({}));
      if (r.ok && data.ok) {
        setStatusBanner(
          "已在 macOS 桌面唤起独立版 Screen Studio 应用与悬浮录制条！",
        );
      } else {
        setStatusBanner(
          data.error ||
            "当前环境未安装独立桌面版，请直接使用左侧「在工作台内直接录制」按钮",
        );
      }
    } catch {
      setStatusBanner("无法连接工作台后端，请直接使用工作台内建录屏功能");
    }
  }, []);

  // Start Recording with a specific Electron desktopCapturer source or system fallback
  const startStreamRecording = React.useCallback(
    async (
      stream: MediaStream,
      cropBounds?: AreaCropBounds | null,
      targetOpts?: TrackerTargetOptions,
    ) => {
      setPickerOpen(false);
      setIsPlaying(false);
      setLiveClickCount(0);
      setAreaCrop(cropBounds || null);
      areaCropRef.current = cropBounds || null;
      recordedChunksRef.current = [];
      fallbackEventsRef.current = [];

      // Start Native macOS Global Mouse & Click Tracker AND await ready handshake BEFORE starting MediaRecorder!
      let nativeOk = false;
      let nativeError = "";
      trackerStartEpochMsRef.current = undefined;
      captureBoundsRef.current = targetOpts?.bounds
        ? {
            mode: targetOpts.mode || "display",
            x: targetOpts.bounds.x,
            y: targetOpts.bounds.y,
            width: targetOpts.bounds.width,
            height: targetOpts.bounds.height,
            scaleFactor: targetOpts.bounds.scaleFactor,
          }
        : null;

      try {
        if (window.studioAPI?.startMouseTracker) {
          const res = await window.studioAPI.startMouseTracker(targetOpts);
          if (res && res.ok) {
            nativeOk = true;
            trackerStartEpochMsRef.current = res.trackerStartEpochMs;
            if (res.target && res.target.width > 10 && res.target.height > 10) {
              captureBoundsRef.current = {
                mode: (res.target.mode as any) || targetOpts?.mode || "display",
                x: res.target.x,
                y: res.target.y,
                width: res.target.width,
                height: res.target.height,
                scaleFactor: res.target.scaleFactor,
              };
            }
          } else {
            nativeError = res?.error || "原生鼠标追踪器未能启动";
          }
        } else {
          const resp = await fetch("../api/tracker/start", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(targetOpts || {}),
          });
          const data = await resp.json().catch(() => ({}));
          if (resp.ok && data.ok) {
            nativeOk = true;
            trackerStartEpochMsRef.current = data.trackerStartEpochMs;
            if (
              data.target &&
              data.target.width > 10 &&
              data.target.height > 10
            ) {
              captureBoundsRef.current = {
                mode: data.target.mode || targetOpts?.mode || "display",
                x: data.target.x,
                y: data.target.y,
                width: data.target.width,
                height: data.target.height,
                scaleFactor: data.target.scaleFactor,
              };
            }
          } else {
            nativeError = data?.error || `HTTP ${resp.status}`;
          }
        }
      } catch (err: any) {
        nativeError = err?.message || "追踪器请求异常";
      }

      nativeTrackerActiveRef.current = nativeOk;

      // Also attach window listener as supplemental fallback with epochMs timestamp
      const onWindowPointer = (e: MouseEvent) => {
        const nowEpoch = Date.now();
        fallbackEventsRef.current.push({
          t: Math.max(0, performance.now() - recordStartPerfRef.current),
          epochMs: nowEpoch,
          x: Math.max(
            0,
            Math.min(1, e.clientX / Math.max(1, window.innerWidth)),
          ),
          y: Math.max(
            0,
            Math.min(1, e.clientY / Math.max(1, window.innerHeight)),
          ),
          inBounds: true,
          type:
            e.type === "mousedown"
              ? "down"
              : e.type === "mouseup"
                ? "up"
                : "move",
          button: e.button,
        });
      };
      window.addEventListener("mousemove", onWindowPointer);
      window.addEventListener("mousedown", onWindowPointer);

      const mimeType = MediaRecorder.isTypeSupported(
        "video/webm;codecs=vp9,opus",
      )
        ? "video/webm;codecs=vp9,opus"
        : MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
          ? "video/webm;codecs=vp9"
          : "video/webm";

      let recorder: MediaRecorder;
      try {
        recorder = new MediaRecorder(stream, {
          mimeType,
          videoBitsPerSecond: 12_000_000,
        });
      } catch (err: any) {
        // Clean up tracker and media tracks if MediaRecorder creation fails!
        window.removeEventListener("mousemove", onWindowPointer);
        window.removeEventListener("mousedown", onWindowPointer);
        stream.getTracks().forEach((t) => t.stop());
        if (nativeOk) {
          nativeTrackerActiveRef.current = false;
          if (window.studioAPI?.stopMouseTracker) {
            await window.studioAPI.stopMouseTracker().catch(() => {});
          } else {
            await fetch("../api/tracker/stop", { method: "POST" }).catch(
              () => {},
            );
          }
        }
        setStatusBanner(
          `启动录制器失败: ${err?.message || "不支持的媒体流格式"}`,
        );
        return;
      }

      // If the user clicks macOS / browser native "Stop Sharing" bar, stop the recorder gracefully
      const videoTrack = stream.getVideoTracks()[0];
      const onTrackEnded = () => {
        if (recorder.state !== "inactive") {
          try {
            recorder.stop();
          } catch {
            // ignore
          }
        }
      };
      videoTrack?.addEventListener("ended", onTrackEnded);

      recorder.ondataavailable = (evt) => {
        if (evt.data && evt.data.size > 0) {
          recordedChunksRef.current.push(evt.data);
        }
      };

      recorder.onstop = async () => {
        videoTrack?.removeEventListener("ended", onTrackEnded);
        window.removeEventListener("mousemove", onWindowPointer);
        window.removeEventListener("mousedown", onWindowPointer);
        stream.getTracks().forEach((t) => t.stop());

        if (window.studioAPI?.clearMask) {
          await window.studioAPI.clearMask();
        }

        const totalSec = Math.max(
          1.0,
          (performance.now() - recordStartPerfRef.current) / 1000,
        );
        let rawTrackerEvents: MousePoint[] = [];
        let stoppedTrackerEpochMs = trackerStartEpochMsRef.current;

        if (nativeTrackerActiveRef.current) {
          nativeTrackerActiveRef.current = false;
          if (window.studioAPI?.stopMouseTracker) {
            const trackerRes = await window.studioAPI
              .stopMouseTracker()
              .catch(() => null);
            if (trackerRes?.ok && Array.isArray(trackerRes.events)) {
              rawTrackerEvents = trackerRes.events;
              if (trackerRes.trackerStartEpochMs) {
                stoppedTrackerEpochMs = trackerRes.trackerStartEpochMs;
              }
            }
          } else {
            try {
              const resp = await fetch("../api/tracker/stop", {
                method: "POST",
              });
              if (resp.ok) {
                const trackerRes = await resp.json();
                if (trackerRes?.ok && Array.isArray(trackerRes.events)) {
                  rawTrackerEvents = trackerRes.events;
                  if (trackerRes.trackerStartEpochMs) {
                    stoppedTrackerEpochMs = trackerRes.trackerStartEpochMs;
                  }
                }
              }
            } catch {
              // ignore
            }
          }
        }

        const usedNativeEvents = nativeOk && rawTrackerEvents.length > 0;
        const alignedEvents = usedNativeEvents
          ? normalizeAndFilterMouseEvents({
              events: rawTrackerEvents,
              recordStartEpochMs: recordStartEpochMsRef.current,
              trackerStartEpochMs: stoppedTrackerEpochMs,
              captureBounds: captureBoundsRef.current,
              areaCrop: areaCropRef.current,
            })
          : normalizeAndFilterMouseEvents({
              events: fallbackEventsRef.current,
              recordStartEpochMs: recordStartEpochMsRef.current,
              trackerStartEpochMs: recordStartEpochMsRef.current,
              captureBounds: null,
              areaCrop: areaCropRef.current,
            });

        const blob = new Blob(recordedChunksRef.current, { type: mimeType });
        const url = URL.createObjectURL(blob);

        if (videoUrl) URL.revokeObjectURL(videoUrl);
        setVideoUrl(url);
        setIsDemoMode(false);
        setIsRecording(false);
        const dSec = Number(totalSec.toFixed(2));
        setDuration(dSec);
        setTrimStart(0);
        setTrimEnd(dSec);
        setCurrentTime(0);
        setClipSegments([
          {
            id: `clip-${Date.now()}`,
            startTime: 0,
            endTime: dSec,
            speed: 1,
          },
        ]);
        setSelectedClipId(null);
        setMouseEvents(alignedEvents);

        const autoSegs = generateAutoZoomSegments(alignedEvents, totalSec);
        setZoomSegments(autoSegs);
        setSelectedSegmentId(autoSegs[0]?.id || null);

        const clickTotal = alignedEvents.filter(
          (e) => e.type === "down",
        ).length;
        const cropLabel = areaCropRef.current
          ? ` · 区域裁剪 ${areaCropRef.current.pxW}×${areaCropRef.current.pxH}`
          : "";

        if (usedNativeEvents) {
          setStatusBanner(
            `录制完成 (${totalSec.toFixed(1)}s${cropLabel}) — 原生追踪到录区内 ${clickTotal} 次鼠标点击，已生成 ${autoSegs.length} 个自动缩放镜头`,
          );
        } else if (nativeOk) {
          setStatusBanner(
            `录制完成 (${totalSec.toFixed(1)}s${cropLabel}) — 录制期间录区内无点击事件，可点击预览画面手动添加缩放焦点`,
          );
        } else {
          setStatusBanner(
            `录制完成 (${totalSec.toFixed(1)}s${cropLabel}) — 原生全局追踪未启用 (${nativeError || "已降级为窗口内事件"})，可点击画面手动对焦`,
          );
        }

        if (videoRef.current) {
          videoRef.current.onloadedmetadata = null;
          videoRef.current.src = url;
          videoRef.current.currentTime = 0;
          videoRef.current.play().catch(() => {});
          isPlayingRef.current = true;
          setIsPlaying(true);
        }
      };

      mediaRecorderRef.current = recorder;
      recordStartPerfRef.current = performance.now();
      recordStartEpochMsRef.current = Date.now();
      recorder.start(200);
      setIsRecording(true);
      setStatusBanner(
        nativeOk
          ? "正在录制屏幕与原生全局鼠标轨迹... 在目标录区点击鼠标将自动生成缩放关键帧"
          : `正在录制屏幕 (原生追踪未就绪: ${nativeError || "已降级为窗口内光标跟踪"})`,
      );
    },
    [videoUrl],
  );

  const handleSelectSourceAndRecord = React.useCallback(
    async (source: DesktopSource) => {
      try {
        const videoStream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            mandatory: {
              chromeMediaSource: "desktop",
              chromeMediaSourceId: source.id,
              maxWidth: 3840,
              maxHeight: 2160,
              maxFrameRate: 60,
            },
          } as any,
        });

        if (micEnabled) {
          try {
            const audioStream = await navigator.mediaDevices.getUserMedia({
              audio: true,
              video: false,
            });
            audioStream
              .getAudioTracks()
              .forEach((t) => videoStream.addTrack(t));
          } catch {
            // continue without mic if denied
          }
        }

        const targetOpts: TrackerTargetOptions = {
          mode: source.isScreen ? "display" : "window",
          displayId: source.displayId,
          windowId: source.windowId,
          windowName: !source.isScreen ? source.name : undefined,
          bounds:
            source.screenWidth > 0 && source.screenHeight > 0
              ? {
                  x: source.boundsX ?? 0,
                  y: source.boundsY ?? 0,
                  width: source.screenWidth,
                  height: source.screenHeight,
                  scaleFactor: source.scaleFactor ?? 2,
                }
              : null,
        };

        await startStreamRecording(videoStream, null, targetOpts);
      } catch (err: any) {
        setSourceError(
          err?.message || "无法启动指定源录制，请尝试调用系统屏幕选择器",
        );
      }
    },
    [micEnabled, startStreamRecording],
  );

  const handleBrowserFallbackRecord = React.useCallback(async () => {
    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 60 },
        audio: micEnabled,
      });
      await startStreamRecording(displayStream, null, { mode: "display" });
    } catch (err: any) {
      setSourceError(err?.message || "已取消屏幕录制选择");
    }
  }, [micEnabled, startStreamRecording]);

  const handleStopRecording = React.useCallback(() => {
    window.studioAPI?.clearMask?.();
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      mediaRecorderRef.current.stop();
    } else if (nativeTrackerActiveRef.current) {
      nativeTrackerActiveRef.current = false;
      if (window.studioAPI?.stopMouseTracker) {
        void window.studioAPI.stopMouseTracker().catch(() => {});
      } else {
        fetch("../api/tracker/stop", { method: "POST" }).catch(() => {});
      }
    }
  }, []);

  // Listen for Start / Stop Recording commands sent from the standalone Floating HUD Window
  React.useEffect(() => {
    if (!window.studioAPI?.onCommandStartRecord) return;
    const unsubStart = window.studioAPI.onCommandStartRecord(
      async (payload: HudRecordPayload) => {
        try {
          setMicEnabled(payload.micEnabled);
          if (payload.cameraEnabled && !webcamStreamRef.current) {
            await handleToggleWebcamDevice();
          } else if (!payload.cameraEnabled && webcamStreamRef.current) {
            await handleToggleWebcamDevice();
          }

          // Resolve sourceId and geometry if not provided
          let targetSourceId = payload.sourceId;
          let matchedSource: DesktopSource | undefined;
          if (window.studioAPI?.getSources) {
            const list = await window.studioAPI.getSources();
            if (Array.isArray(list) && list.length > 0) {
              matchedSource =
                list.find((s) => s.id === targetSourceId) ||
                list.find((s) => s.isScreen) ||
                list[0];
              if (!targetSourceId && matchedSource) {
                targetSourceId = matchedSource.id;
              }
            }
          }

          const targetOpts: TrackerTargetOptions = {
            mode: payload.mode,
            displayId: payload.displayId ?? matchedSource?.displayId,
            windowId: payload.windowId ?? matchedSource?.windowId,
            windowName:
              payload.windowName ??
              (matchedSource && !matchedSource.isScreen
                ? matchedSource.name
                : undefined),
            bounds:
              payload.bounds ||
              (matchedSource &&
              matchedSource.screenWidth > 0 &&
              matchedSource.screenHeight > 0
                ? {
                    x: matchedSource.boundsX ?? 0,
                    y: matchedSource.boundsY ?? 0,
                    width: matchedSource.screenWidth,
                    height: matchedSource.screenHeight,
                    scaleFactor: matchedSource.scaleFactor ?? 2,
                  }
                : null),
          };

          if (targetSourceId) {
            const videoStream = await navigator.mediaDevices.getUserMedia({
              audio: false,
              video: {
                mandatory: {
                  chromeMediaSource: "desktop",
                  chromeMediaSourceId: targetSourceId,
                  maxWidth: 3840,
                  maxHeight: 2160,
                  maxFrameRate: 60,
                },
              } as any,
            });

            if (payload.micEnabled) {
              try {
                const audioStream = await navigator.mediaDevices.getUserMedia({
                  audio: true,
                  video: false,
                });
                audioStream
                  .getAudioTracks()
                  .forEach((t) => videoStream.addTrack(t));
              } catch {
                // ignore mic permission error
              }
            }

            await startStreamRecording(
              videoStream,
              payload.areaCrop || null,
              targetOpts,
            );
          } else {
            const displayStream = await navigator.mediaDevices.getDisplayMedia({
              video: { frameRate: 60 },
              audio: payload.micEnabled,
            });
            await startStreamRecording(
              displayStream,
              payload.areaCrop || null,
              targetOpts,
            );
          }
        } catch (err: any) {
          setStatusBanner(
            `从悬浮工具栏启动录制失败: ${err?.message || "请检查录制权限"}`,
          );
        }
      },
    );

    const unsubStop = window.studioAPI?.onCommandStopRecord
      ? window.studioAPI.onCommandStopRecord(() => {
          handleStopRecording();
        })
      : () => {};

    return () => {
      unsubStart();
      unsubStop();
    };
  }, [handleStopRecording, handleToggleWebcamDevice, startStreamRecording]);

  // Import existing video file
  const handleImportVideoFile = React.useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const url = URL.createObjectURL(file);
      if (videoUrl) URL.revokeObjectURL(videoUrl);

      isPlayingRef.current = false;
      setIsPlaying(false);
      setVideoUrl(url);
      setIsDemoMode(false);
      setMouseEvents([]);
      setZoomSegments([]);
      setSelectedSegmentId(null);
      currentTimeRef.current = 0;
      outputClockRef.current = 0;
      setCurrentTime(0);

      if (videoRef.current) {
        videoRef.current.pause();
        videoRef.current.onloadedmetadata = null;
        videoRef.current.src = url;
        videoRef.current.onloadedmetadata = () => {
          if (videoRef.current) {
            videoRef.current.onloadedmetadata = null;
            videoRef.current.pause();
            videoRef.current.currentTime = 0;
          }
          const d = Number(
            Math.max(1, videoRef.current?.duration || 10).toFixed(2),
          );
          setDuration(d);
          setTrimStart(0);
          setTrimEnd(d);
          currentTimeRef.current = 0;
          outputClockRef.current = 0;
          setCurrentTime(0);
          setClipSegments([
            {
              id: `clip-${Date.now()}`,
              startTime: 0,
              endTime: d,
              speed: 1,
            },
          ]);
          setSelectedClipId(null);
          const defaultSeg: ZoomSegment = {
            id: `zoom-${Date.now()}`,
            startTime: Number((d * 0.2).toFixed(2)),
            endTime: Number(Math.min(d, d * 0.55).toFixed(2)),
            scale: 1.9,
            targetX: 0.5,
            targetY: 0.5,
            mode: "manual",
          };
          setZoomSegments([defaultSeg]);
          setSelectedSegmentId(defaultSeg.id);
          isPlayingRef.current = false;
          setIsPlaying(false);
          setStatusBanner(
            `已导入视频「${file.name}」— 点击画面任意位置可设置缩放焦点，或在下方时间轴添加缩放块`,
          );
        };
      }
    },
    [videoUrl],
  );

  // Clicking on the preview canvas sets or creates a manual focus point at current time
  const handleCanvasClick = React.useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current;
      const layout = lastLayoutRef.current;
      if (!canvas || !layout) return;

      const rect = canvas.getBoundingClientRect();
      const clickCanvasX =
        ((e.clientX - rect.left) / Math.max(1, rect.width)) * canvas.width;
      const clickCanvasY =
        ((e.clientY - rect.top) / Math.max(1, rect.height)) * canvas.height;

      const normX = Math.max(
        0.05,
        Math.min(
          0.95,
          (clickCanvasX - layout.frameX) / Math.max(1, layout.frameW),
        ),
      );
      const normY = Math.max(
        0.05,
        Math.min(
          0.95,
          (clickCanvasY - layout.frameY) / Math.max(1, layout.frameH),
        ),
      );

      // Check if playhead is currently inside a segment or if a segment is selected
      const activeOrSelected =
        zoomSegments.find(
          (s) => currentTime >= s.startTime && currentTime <= s.endTime,
        ) || zoomSegments.find((s) => s.id === selectedSegmentId);

      if (activeOrSelected) {
        setZoomSegments((segs) =>
          segs.map((s) =>
            s.id === activeOrSelected.id
              ? {
                  ...s,
                  mode: "manual",
                  targetX: Number(normX.toFixed(3)),
                  targetY: Number(normY.toFixed(3)),
                }
              : s,
          ),
        );
        setSelectedSegmentId(activeOrSelected.id);
        setStatusBanner(
          `已将缩放焦点更新至 (${Math.round(normX * 100)}%, ${Math.round(normY * 100)}%)`,
        );
      } else {
        // Create a new zoom segment around currentTime focused on clicked spot
        const start = Math.max(0, Number((currentTime - 0.2).toFixed(2)));
        const end = Math.min(duration, Number((start + 2.2).toFixed(2)));
        const newSeg: ZoomSegment = {
          id: `zoom-${Date.now()}`,
          startTime: start,
          endTime: Math.max(start + 0.6, end),
          scale: 2.0,
          targetX: Number(normX.toFixed(3)),
          targetY: Number(normY.toFixed(3)),
          mode: "manual",
        };
        setZoomSegments((prev) =>
          [...prev, newSeg].sort((a, b) => a.startTime - b.startTime),
        );
        setSelectedSegmentId(newSeg.id);
        setStatusBanner(
          `已在 ${start.toFixed(1)}s 处新建缩放块，焦点位于 (${Math.round(normX * 100)}%, ${Math.round(normY * 100)}%)`,
        );
      }
    },
    [currentTime, duration, selectedSegmentId, zoomSegments],
  );

  // Timeline segment CRUD
  const handleAddSegmentAtPlayhead = React.useCallback(() => {
    const start = Math.max(0, Number(currentTime.toFixed(2)));
    const end = Math.min(duration, Number((start + 2.0).toFixed(2)));
    const cursor = getCursorAtTime(mouseEvents, currentTime);
    const newSeg: ZoomSegment = {
      id: `zoom-${Date.now()}`,
      startTime: start,
      endTime: Math.max(start + 0.6, end),
      scale: 2.0,
      targetX: Number(cursor.x.toFixed(3)),
      targetY: Number(cursor.y.toFixed(3)),
      mode: mouseEvents.length > 0 ? "follow-cursor" : "manual",
    };
    setZoomSegments((prev) =>
      [...prev, newSeg].sort((a, b) => a.startTime - b.startTime),
    );
    setSelectedSegmentId(newSeg.id);
  }, [currentTime, duration, mouseEvents]);

  const handleUpdateSegment = React.useCallback(
    (id: string, patch: Partial<ZoomSegment>) => {
      setZoomSegments((prev) =>
        prev.map((s) => (s.id === id ? { ...s, ...patch } : s)),
      );
    },
    [],
  );

  const handleDeleteSegment = React.useCallback(
    (id: string) => {
      setZoomSegments((prev) => prev.filter((s) => s.id !== id));
      if (selectedSegmentId === id) setSelectedSegmentId(null);
    },
    [selectedSegmentId],
  );

  const handleRegenerateAutoZoom = React.useCallback(() => {
    if (mouseEvents.length === 0) {
      setStatusBanner(
        "当前视频无系统鼠标轨迹数据，可点击预览画面直接手动添加缩放焦点",
      );
      return;
    }
    const segs = generateAutoZoomSegments(mouseEvents, duration);
    setZoomSegments(segs);
    setSelectedSegmentId(segs[0]?.id || null);
    setStatusBanner(`已根据鼠标点击事件重新生成 ${segs.length} 个自动缩放区间`);
  }, [mouseEvents, duration]);

  // Load built-in Demo Project
  const handleResetDemoProject = React.useCallback(() => {
    const demo = createDemoProjectData();
    if (videoRef.current) {
      videoRef.current.onloadedmetadata = null;
      videoRef.current.pause();
    }
    setIsDemoMode(true);
    setDuration(demo.duration);
    setTrimStart(0);
    setTrimEnd(demo.duration);
    currentTimeRef.current = 0;
    outputClockRef.current = 0;
    setCurrentTime(0);
    setClipSegments([
      {
        id: "clip-demo",
        startTime: 0,
        endTime: demo.duration,
        speed: 1,
      },
    ]);
    setSelectedClipId(null);
    setMouseEvents(demo.mouseEvents);
    setZoomSegments(demo.zoomSegments);
    setSelectedSegmentId(demo.zoomSegments[0]?.id || null);
    isPlayingRef.current = true;
    setIsPlaying(true);
    setStatusBanner("已恢复内置交互演示工程");
  }, []);

  const handleCancelExport = React.useCallback(() => {
    exportAbortControllerRef.current?.abort();
  }, []);

  // High-definition Composited Video + Audio Export (with full TimelinePlan, deleted segment skipping, per-segment speed & real seek waiting)
  const handleExportVideo = React.useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas || isExporting) return;

    const plan = buildTimelinePlan(
      clipSegments,
      trimStart,
      trimEnd,
      config.playbackSpeed,
    );
    if (plan.slices.length === 0 || plan.totalOutputDuration <= 0.05) {
      setStatusBanner(
        "导出失败：所有片段均已被标记跳过或有效时长为 0，请至少保留一段有效画面",
      );
      return;
    }

    const abortController = new AbortController();
    exportAbortControllerRef.current = abortController;

    setIsExporting(true);
    setExportProgress(0);
    setIsPlaying(false);

    const canvasStream = canvas.captureStream(60);
    const combinedTracks: MediaStreamTrack[] = [
      ...canvasStream.getVideoTracks(),
    ];

    // Set up Web Audio API routing so exported video includes synchronized audio!
    let exportDest: MediaStreamAudioDestinationNode | null = null;
    let demoClickOscTimer: number | null = null;

    if (!config.audioMuted) {
      try {
        const AudioCtx =
          window.AudioContext || (window as any).webkitAudioContext;
        if (AudioCtx) {
          if (!audioCtxRef.current || audioCtxRef.current.state === "closed") {
            audioCtxRef.current = new AudioCtx();
          }
          const actx = audioCtxRef.current;
          if (actx.state === "suspended") {
            await actx.resume().catch(() => {});
          }
          exportDest = actx.createMediaStreamDestination();
          const exportGain = actx.createGain();
          exportGain.gain.value = 1;
          exportGain.connect(exportDest);
          if (typeof exportAudioGainRef !== "undefined" && exportAudioGainRef) {
            exportAudioGainRef.current = exportGain;
          }

          if (!isDemoMode && videoRef.current) {
            if (!mediaElementSourceRef.current) {
              mediaElementSourceRef.current = actx.createMediaElementSource(
                videoRef.current,
              );
              mediaElementSourceRef.current.connect(actx.destination);
            }
            mediaElementSourceRef.current.connect(exportGain);
          } else if (isDemoMode) {
            // Subtle click sound synthesis in Demo Mode so even built-in demo export has a real audible audio track
            const osc = actx.createOscillator();
            const gain = actx.createGain();
            osc.type = "sine";
            osc.frequency.value = 440;
            gain.gain.value = 0.0001; // near-silent carrier to keep Opus/AAC encoder active
            osc.connect(gain);
            gain.connect(exportGain);
            osc.start();
            abortController.signal.addEventListener("abort", () => {
              try {
                osc.stop();
                osc.disconnect();
              } catch {
                // ignore
              }
            });
          }

          const audioTrack = exportDest.stream.getAudioTracks()[0];
          if (audioTrack) {
            combinedTracks.push(audioTrack);
          }
        }
      } catch {
        // Fallback: try videoEl.captureStream() audio tracks if Web Audio routing fails
        if (
          !isDemoMode &&
          videoRef.current &&
          (videoRef.current as any).captureStream
        ) {
          try {
            const vStream: MediaStream = (
              videoRef.current as any
            ).captureStream();
            vStream.getAudioTracks().forEach((t) => combinedTracks.push(t));
          } catch {
            // ignore
          }
        }
      }
    }

    const combinedStream = new MediaStream(combinedTracks);
    const preferMp4 =
      MediaRecorder.isTypeSupported("video/mp4;codecs=avc1,mp4a.40.2") ||
      MediaRecorder.isTypeSupported("video/mp4;codecs=avc1");
    const mimeType = preferMp4
      ? MediaRecorder.isTypeSupported("video/mp4;codecs=avc1,mp4a.40.2")
        ? "video/mp4;codecs=avc1,mp4a.40.2"
        : "video/mp4;codecs=avc1"
      : MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus")
        ? "video/webm;codecs=vp9,opus"
        : MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
          ? "video/webm;codecs=vp9"
          : "video/webm";
    const ext = preferMp4 ? "mp4" : "webm";

    const stallTimeoutMs =
      typeof (window as any).__screenStudioExportStallTimeoutMs === "number" &&
      (window as any).__screenStudioExportStallTimeoutMs > 0
        ? (window as any).__screenStudioExportStallTimeoutMs
        : 1500;

    // Helper to wait for accurate video seek & decoded frame readiness (with timeout & error handling)
    const seekVideoAndWait = async (
      vEl: HTMLVideoElement,
      targetSec: number,
    ) => {
      if (
        Math.abs(vEl.currentTime - targetSec) < 0.015 &&
        vEl.readyState >= 2
      ) {
        return;
      }
      await new Promise<void>((resolve, reject) => {
        let settled = false;
        const timer = window.setTimeout(() => {
          if (settled) return;
          settled = true;
          cleanup();
          if (vEl.seeking || vEl.readyState < 2) {
            reject(
              new Error(
                "导出超时失败：视频帧跳转或编码响应超时，未保存残缺文件",
              ),
            );
          } else {
            resolve();
          }
        }, stallTimeoutMs);

        const onSeeked = () => {
          if (settled) return;
          settled = true;
          cleanup();
          resolve();
        };
        const onError = () => {
          if (settled) return;
          settled = true;
          cleanup();
          reject(new Error("视频解码或定位失败"));
        };
        const cleanup = () => {
          clearTimeout(timer);
          vEl.removeEventListener("seeked", onSeeked);
          vEl.removeEventListener("error", onError);
        };

        vEl.addEventListener("seeked", onSeeked, { once: true });
        vEl.addEventListener("error", onError, { once: true });
        try {
          vEl.currentTime = targetSec;
        } catch (err) {
          cleanup();
          reject(err);
        }
      });
    };

    let checkInterval: number | null = null;
    const cleanupExportResources = () => {
      exportStartPerfRef.current = null;
      exportPausedDurationRef.current = 0;
      seekPendingRef.current = false;
      if (typeof exportRecorderRef !== "undefined" && exportRecorderRef) {
        exportRecorderRef.current = null;
      }
      if (checkInterval !== null) {
        clearInterval(checkInterval);
        checkInterval = null;
      }
      if (demoClickOscTimer !== null) {
        clearInterval(demoClickOscTimer);
        demoClickOscTimer = null;
      }
      if (
        typeof exportAudioGainRef !== "undefined" &&
        exportAudioGainRef?.current
      ) {
        try {
          if (mediaElementSourceRef.current) {
            mediaElementSourceRef.current.disconnect(
              exportAudioGainRef.current,
            );
          }
          exportAudioGainRef.current.disconnect();
        } catch {
          // ignore
        }
        exportAudioGainRef.current = null;
      } else if (exportDest && mediaElementSourceRef.current) {
        try {
          mediaElementSourceRef.current.disconnect(exportDest);
        } catch {
          // ignore
        }
      }
      canvasStream.getTracks().forEach((t) => t.stop());
      exportDest?.stream.getTracks().forEach((t) => t.stop());
      if (!isDemoMode && videoRef.current) {
        videoRef.current.pause();
      }
      setIsPlaying(false);
      setIsExporting(false);
    };

    try {
      // Position to first retained slice's sourceStart and await decoded frame
      const firstSlice = plan.slices[0];
      outputClockRef.current = 0;
      exportPausedDurationRef.current = 0;
      seekPendingRef.current = false;
      currentTimeRef.current = firstSlice.sourceStart;
      setCurrentTime(firstSlice.sourceStart);
      springRef.current = createInitialSpringState();

      if (!isDemoMode && videoRef.current) {
        videoRef.current.pause();
        const preservePitch = config.preservePitch ?? true;
        if ("preservesPitch" in videoRef.current) {
          (videoRef.current as any).preservesPitch = preservePitch;
        }
        videoRef.current.playbackRate = firstSlice.effectiveSpeed;
        await seekVideoAndWait(videoRef.current, firstSlice.sourceStart);
      }

      // Synchronous pre-render of the exact initial frame onto `canvas` BEFORE `recorder.start()`
      // so frame #0 of the exported video is guaranteed to reflect the latest config & firstSlice!
      const ctx = canvas.getContext("2d");
      if (ctx) {
        const vEl = videoRef.current;
        const res = getCanvasResolution(
          config.aspectRatio,
          vEl?.videoWidth || 1920,
          vEl?.videoHeight || 1080,
        );
        if (canvas.width !== res.width || canvas.height !== res.height) {
          canvas.width = res.width;
          canvas.height = res.height;
        }
        const initialSeg =
          zoomSegments.find(
            (s) =>
              firstSlice.sourceStart >= s.startTime &&
              firstSlice.sourceStart <= s.endTime,
          ) || null;
        renderStudioFrame({
          ctx,
          canvasW: canvas.width,
          canvasH: canvas.height,
          videoEl: vEl,
          webcamEl: webcamRef.current,
          isDemoMode,
          timeSec: firstSlice.sourceStart,
          config,
          springState: springRef.current,
          mouseEvents,
          activeSegment: initialSeg,
          areaCrop,
        });
      }

      if (abortController.signal.aborted) {
        cleanupExportResources();
        setExportProgress(0);
        setStatusBanner("已取消视频导出");
        return;
      }

      const chunks: Blob[] = [];
      const recorder = new MediaRecorder(combinedStream, {
        mimeType,
        videoBitsPerSecond: 16_000_000,
        audioBitsPerSecond: 192_000,
      });

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };

      let completedNormally = false;
      let exportTimedOut = false;

      const exportPromise = new Promise<Blob | null>((resolve, reject) => {
        recorder.onerror = () =>
          reject(new Error("MediaRecorder 编码导出异常"));
        recorder.onstop = () => {
          if (abortController.signal.aborted || exportTimedOut) {
            resolve(null);
          } else {
            resolve(new Blob(chunks, { type: mimeType }));
          }
        };
      });

      abortController.signal.addEventListener("abort", () => {
        if (recorder.state !== "inactive") {
          try {
            recorder.stop();
          } catch {
            // ignore
          }
        }
      });

      if (!isDemoMode && videoRef.current) {
        await videoRef.current.play().catch(() => {});
      }

      const startWall = performance.now();
      exportStartPerfRef.current = startWall;
      exportPausedDurationRef.current = 0;
      outputClockRef.current = 0;
      if (typeof exportRecorderRef !== "undefined" && exportRecorderRef) {
        exportRecorderRef.current = recorder;
      }
      recorder.start(100);
      setIsPlaying(true);

      const expectedOutputMs = plan.totalOutputDuration * 1000;
      const maxTotalWallMs =
        expectedOutputMs +
        Math.max(3000, plan.slices.length * stallTimeoutMs + 1500);
      let lastProgressOutMs = outputClockRef.current * 1000;
      let lastProgressWallMs = startWall;

      checkInterval = window.setInterval(() => {
        if (abortController.signal.aborted) {
          if (checkInterval !== null) clearInterval(checkInterval);
          return;
        }
        const nowWall = performance.now();
        const effectiveOutMs = outputClockRef.current * 1000;
        const wallElapsedMs = nowWall - startWall;

        if (effectiveOutMs > lastProgressOutMs + 0.5) {
          lastProgressOutMs = effectiveOutMs;
          lastProgressWallMs = nowWall;
        }

        const pct = Math.min(
          99,
          Math.round((effectiveOutMs / Math.max(100, expectedOutputMs)) * 100),
        );
        setExportProgress(pct);

        if (
          effectiveOutMs >= expectedOutputMs - 15 &&
          !seekPendingRef.current
        ) {
          completedNormally = true;
          if (checkInterval !== null) {
            clearInterval(checkInterval);
            checkInterval = null;
          }
          if (ctx) {
            const lastSlice = plan.slices[plan.slices.length - 1];
            const endSourceTime = lastSlice
              ? lastSlice.sourceEnd
              : currentTimeRef.current;
            const endSeg =
              zoomSegments.find(
                (s) =>
                  endSourceTime >= s.startTime && endSourceTime <= s.endTime,
              ) || null;
            renderStudioFrame({
              ctx,
              canvasW: canvas.width,
              canvasH: canvas.height,
              videoEl: videoRef.current,
              webcamEl: webcamRef.current,
              isDemoMode,
              timeSec: endSourceTime,
              config,
              springState: springRef.current,
              mouseEvents,
              activeSegment: endSeg,
              areaCrop,
            });
          }
          if (!isDemoMode && videoRef.current && !videoRef.current.paused) {
            try {
              videoRef.current.pause();
            } catch {
              // ignore
            }
          }
          if (recorder.state !== "inactive") {
            recorder.stop();
          }
          return;
        }

        const stallElapsedMs = nowWall - lastProgressWallMs;
        if (
          stallElapsedMs >= stallTimeoutMs ||
          wallElapsedMs >= maxTotalWallMs
        ) {
          exportTimedOut = true;
          if (checkInterval !== null) {
            clearInterval(checkInterval);
            checkInterval = null;
          }
          if (recorder.state !== "inactive") {
            recorder.stop();
          }
        }
      }, 40);

      const finalBlob = await exportPromise;
      cleanupExportResources();

      if (abortController.signal.aborted) {
        setExportProgress(0);
        setStatusBanner("已取消视频导出");
        return;
      }

      if (exportTimedOut || !completedNormally || !finalBlob) {
        setExportProgress(0);
        setStatusBanner(
          "导出超时失败：视频帧跳转或编码响应超时，未保存残缺文件",
        );
        return;
      }

      setExportProgress(100);

      if (window.studioAPI?.saveVideo) {
        const ab = await finalBlob.arrayBuffer();
        const res = await window.studioAPI.saveVideo(ab, ext);
        if (!res.canceled && res.filePath) {
          setStatusBanner(
            `视频已成功导出 (${plan.totalOutputDuration.toFixed(1)}s) 至: ${res.filePath}`,
          );
        } else {
          setStatusBanner("已取消导出保存");
        }
      } else {
        try {
          const ab = await finalBlob.arrayBuffer();
          const resp = await fetch(`../api/export?ext=${ext}`, {
            method: "POST",
            headers: { "Content-Type": "application/octet-stream" },
            body: ab,
          });
          if (resp.ok) {
            const data = await resp.json();
            if (data.downloadUrl) {
              const a = document.createElement("a");
              a.href = data.downloadUrl;
              a.download = data.fileName || `ScreenStudio-Export.${ext}`;
              document.body.appendChild(a);
              a.click();
              a.remove();
              setStatusBanner(
                `视频已导出保存 (${data.fileName} · 时长 ${plan.totalOutputDuration.toFixed(1)}s)`,
              );
              return;
            }
          }
        } catch {
          // fallback to object URL
        }
        const objUrl = URL.createObjectURL(finalBlob);
        const a = document.createElement("a");
        a.href = objUrl;
        a.download = `ScreenStudio-Export.${ext}`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(objUrl), 10_000);
        setStatusBanner(
          `视频已合成并开始下载 (时长 ${plan.totalOutputDuration.toFixed(1)}s)`,
        );
      }
    } catch (err: any) {
      cleanupExportResources();
      setExportProgress(0);
      const msg = err?.message || "发生未知错误";
      setStatusBanner(
        msg.startsWith("导出超时失败") ? msg : `导出中断: ${msg}`,
      );
    }
  }, [
    areaCrop,
    clipSegments,
    config,
    isDemoMode,
    isExporting,
    mouseEvents,
    trimEnd,
    trimStart,
    zoomSegments,
  ]);

  // Expose programmatic test bridge for automated E2E verification of synthetic fixtures
  React.useEffect(() => {
    (window as any).__screenStudioTest = {
      loadSyntheticProject: async (params: {
        videoUrl?: string;
        isDemoMode?: boolean;
        duration: number;
        clipSegments: VideoClipSegment[];
        zoomSegments: ZoomSegment[];
        mouseEvents: MousePoint[];
        config?: Partial<StudioConfig>;
      }) => {
        isPlayingRef.current = false;
        setIsPlaying(false);
        if (params.config) {
          setConfig((prev) => ({ ...prev, ...params.config }));
        }
        setDuration(params.duration);
        setTrimStart(0);
        setTrimEnd(params.duration);
        setCurrentTime(0);
        currentTimeRef.current = 0;
        outputClockRef.current = 0;
        setClipSegments(params.clipSegments);
        setZoomSegments(params.zoomSegments);
        setMouseEvents(params.mouseEvents);
        if (params.videoUrl && videoRef.current) {
          videoRef.current.onloadedmetadata = null;
          videoRef.current.pause();
          setVideoUrl(params.videoUrl);
          setIsDemoMode(false);
          videoRef.current.src = params.videoUrl;
          await new Promise<void>((resolve, reject) => {
            if (!videoRef.current) return resolve();
            videoRef.current.onloadeddata = () => {
              if (videoRef.current) {
                videoRef.current.onloadeddata = null;
                videoRef.current.onerror = null;
              }
              resolve();
            };
            videoRef.current.onerror = () => {
              if (videoRef.current) {
                videoRef.current.onloadeddata = null;
                videoRef.current.onerror = null;
              }
              reject(new Error("Failed to load synthetic video"));
            };
          });
        } else {
          setIsDemoMode(Boolean(params.isDemoMode ?? true));
        }
      },
      triggerExport: () => handleExportVideo(),
      cancelExport: () => handleCancelExport(),
      getState: () => ({
        isExporting,
        exportProgress,
        isPlaying: isPlayingRef.current,
        currentTime: currentTimeRef.current,
        outputTime: outputClockRef.current,
        clipSegments,
        scale: springRef.current.scale,
        focusX: springRef.current.focusX,
        focusY: springRef.current.focusY,
        statusBanner,
      }),
    };
  }, [
    clipSegments,
    exportProgress,
    handleCancelExport,
    handleExportVideo,
    isExporting,
    isPlaying,
    statusBanner,
  ]);

  return (
    <div className="h-screen w-screen flex flex-col bg-[#0c0d10] text-zinc-100 overflow-hidden select-none">
      {/* Hidden backing video elements */}
      <video ref={videoRef} className="hidden" playsInline muted={false} />
      <video ref={webcamRef} className="hidden" playsInline muted />

      {/* Top macOS Titlebar & Action Header */}
      <header
        className={`h-13 bg-[#12141a] border-b border-[#222632] flex items-center justify-between ${
          window.studioAPI?.isDesktopApp ? "pl-20" : "pl-4"
        } pr-4 py-2.5 app-drag-region shrink-0`}
      >
        <div className="flex items-center gap-3 app-no-drag">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <div>
              <div className="text-xs font-bold tracking-tight text-white flex items-center gap-1.5">
                Screen Studio
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 font-medium">
                  {window.studioAPI?.isDesktopApp
                    ? "macOS Desktop + Floating HUD"
                    : workbenchCaps.hasNativeTracker
                      ? "Workbench + Native Tracker"
                      : "Web Workbench Mode"}
                </span>
              </div>
            </div>
          </div>

          <div className="h-4 w-px bg-[#262b38] mx-1" />

          {/* Record / Stop Button */}
          {!isRecording ? (
            <div className="flex items-center gap-2">
              <button
                onClick={
                  window.studioAPI?.isDesktopApp
                    ? handleOpenRecorderModal
                    : handleBrowserFallbackRecord
                }
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold shadow-sm transition"
              >
                <Video className="w-3.5 h-3.5" />
                {window.studioAPI?.isDesktopApp
                  ? "桌面悬浮录制条 (Display / Window / Area / Device)"
                  : workbenchCaps.hasNativeTracker
                    ? "在工作台内直接录制 (连动 macOS 原生鼠标追踪)"
                    : "在工作台内录制屏幕 (浏览器标准录制)"}
              </button>
              {!window.studioAPI?.isDesktopApp &&
                workbenchCaps.desktopAppInstalled && (
                  <button
                    onClick={handleLaunchDesktopAppFromWorkbench}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#1d2230] hover:bg-[#262d3f] border border-indigo-500/40 text-indigo-300 text-xs font-medium transition"
                    title="唤起本机已安装的独立桌面版 Screen Studio 应用（支持桌面悬浮录制条与区域框选）"
                  >
                    打开独立桌面版 (含悬浮条)
                  </button>
                )}
            </div>
          ) : (
            <button
              onClick={handleStopRecording}
              className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold animate-pulse shadow-lg transition"
            >
              <Square className="w-3.5 h-3.5 fill-white" />
              停止录制 ({recordingSec}s · 已捕获 {liveClickCount} 次点击)
            </button>
          )}

          {/* Import Local Video */}
          <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1b1f2a] hover:bg-[#242937] border border-[#2c3242] text-xs font-medium text-zinc-200 cursor-pointer transition">
            <Upload className="w-3.5 h-3.5 text-indigo-400" />
            导入视频
            <input
              type="file"
              accept="video/*"
              onChange={handleImportVideoFile}
              className="hidden"
            />
          </label>

          {!isDemoMode && (
            <button
              onClick={handleResetDemoProject}
              className="px-2.5 py-1.5 rounded-lg bg-[#181b24] hover:bg-[#212632] text-xs text-zinc-400 hover:text-zinc-200 transition"
            >
              切回演示工程
            </button>
          )}
        </div>

        {/* Center Status Pill */}
        {statusBanner && (
          <div className="hidden xl:flex items-center gap-1.5 bg-[#171a22] border border-[#252a37] px-3 py-1 rounded-full text-[11px] text-zinc-300 max-w-md truncate">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="truncate">{statusBanner}</span>
          </div>
        )}

        {/* Right Export Action */}
        <div className="flex items-center gap-2.5 app-no-drag">
          {isExporting ? (
            <div className="flex items-center gap-2">
              <button
                disabled
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600/70 text-white text-xs font-semibold shadow"
              >
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                正在渲染导出 ({exportProgress}%)
              </button>
              <button
                onClick={handleCancelExport}
                className="px-2.5 py-1.5 rounded-lg bg-rose-600/25 hover:bg-rose-600/40 border border-rose-500/40 text-rose-200 text-xs font-medium transition"
              >
                取消导出
              </button>
            </div>
          ) : (
            <button
              onClick={handleExportVideo}
              disabled={isRecording}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold shadow transition"
            >
              <Download className="w-3.5 h-3.5" />
              导出高清视频
            </button>
          )}
        </div>
      </header>

      {/* Center Workspace: Preview Canvas + Right Inspector */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Main Interactive Stage */}
        <main className="flex-1 flex flex-col items-center justify-center p-6 bg-[#0b0d12] relative overflow-hidden">
          <div className="relative w-full h-full flex items-center justify-center">
            <canvas
              ref={canvasRef}
              onClick={handleCanvasClick}
              title="点击画面任意位置可直接设置或新建固定缩放焦点"
              className="max-w-full max-h-full object-contain rounded-xl shadow-[0_25px_70px_rgba(0,0,0,0.75)] border border-white/10 cursor-crosshair"
            />
          </div>

          {/* Floating helper badge at bottom-left of stage */}
          <div className="absolute bottom-3 left-4 flex items-center gap-3 bg-[#14171f]/90 backdrop-blur border border-[#262b3a] px-3 py-1.5 rounded-lg text-[11px] text-zinc-400 pointer-events-none">
            <span className="flex items-center gap-1 text-indigo-300 font-medium">
              <Crosshair className="w-3.5 h-3.5" />
              画布点选对焦：点击预览画面任意位置即可将镜头聚焦到该处
            </span>
            <span>·</span>
            <span className="flex items-center gap-1">
              <Activity className="w-3.5 h-3.5 text-emerald-400" />
              弹簧状态：
              {Math.abs(springRef.current.scale - 1) > 0.05
                ? "特写推镜中"
                : "全局画面"}
            </span>
          </div>
        </main>

        {/* Right Inspector Sidebar */}
        <InspectorPanel
          config={config}
          hasWebcamStream={config.webcamEnabled}
          onChange={updateConfig}
          onToggleWebcamDevice={handleToggleWebcamDevice}
        />
      </div>

      {/* Bottom Dual-Track Timeline */}
      <Timeline
        duration={duration}
        currentTime={currentTime}
        trimStart={trimStart}
        trimEnd={trimEnd}
        isPlaying={isPlaying}
        clipSegments={clipSegments}
        selectedClipId={selectedClipId}
        zoomSegments={zoomSegments}
        selectedSegmentId={selectedSegmentId}
        mouseEvents={mouseEvents}
        onSeek={handleSeek}
        onTogglePlay={handleTogglePlay}
        onTrimChange={(s, e) => {
          setTrimStart(s);
          setTrimEnd(e);
          if (currentTime < s || currentTime > e) handleSeek(s);
        }}
        onSelectClip={setSelectedClipId}
        onSplitClipAtPlayhead={handleSplitClipAtPlayhead}
        onUpdateClip={handleUpdateClip}
        onDeleteOrRestoreClip={handleDeleteOrRestoreClip}
        onResetClips={handleResetClips}
        onSelectSegment={setSelectedSegmentId}
        onAddSegment={handleAddSegmentAtPlayhead}
        onUpdateSegment={handleUpdateSegment}
        onDeleteSegment={handleDeleteSegment}
        onRegenerateAutoZoom={handleRegenerateAutoZoom}
      />

      {/* Screen & Window Source Picker Modal */}
      <SourcePickerModal
        isOpen={pickerOpen}
        sources={sources}
        loading={loadingSources}
        error={sourceError}
        micEnabled={micEnabled}
        webcamEnabled={config.webcamEnabled}
        onRefresh={handleOpenRecorderModal}
        onToggleMic={() => setMicEnabled((m) => !m)}
        onToggleWebcam={handleToggleWebcamDevice}
        onSelectSourceAndRecord={handleSelectSourceAndRecord}
        onBrowserFallbackRecord={handleBrowserFallbackRecord}
        onClose={() => setPickerOpen(false)}
      />
    </div>
  );
}
