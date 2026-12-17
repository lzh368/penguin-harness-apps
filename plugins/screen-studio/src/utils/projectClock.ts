import {
  AreaCropBounds,
  MousePoint,
  VideoClipSegment,
  ZoomSegment,
} from "../types";

export interface ActiveTimelineSlice {
  clipId: string;
  sourceStart: number; // in source video seconds
  sourceEnd: number; // in source video seconds
  sourceDuration: number;
  effectiveSpeed: number; // clip.speed * globalPlaybackSpeed
  outputStart: number; // in exported output timeline seconds (0-based)
  outputEnd: number; // in exported output timeline seconds
  outputDuration: number;
}

export interface TimelinePlan {
  slices: ActiveTimelineSlice[];
  totalOutputDuration: number;
  firstSourceTime: number;
  lastSourceTime: number;
}

/**
 * Builds a deterministic, gap-free output timeline plan from `clipSegments`,
 * `[trimStart, trimEnd]`, and `globalSpeed`.
 * Deleted segments and regions outside `[trimStart, trimEnd]` are excluded.
 */
export function buildTimelinePlan(
  clipSegments: VideoClipSegment[],
  trimStart: number,
  trimEnd: number,
  globalSpeed = 1,
): TimelinePlan {
  const safeGlobalSpeed = Math.max(0.25, Math.min(8, globalSpeed || 1));
  const safeTrimStart = Math.max(0, trimStart);
  const safeTrimEnd = Math.max(safeTrimStart + 0.05, trimEnd);

  const sorted =
    clipSegments && clipSegments.length > 0
      ? [...clipSegments].sort((a, b) => a.startTime - b.startTime)
      : [
          {
            id: "default-clip",
            startTime: safeTrimStart,
            endTime: safeTrimEnd,
            speed: 1,
          },
        ];

  const slices: ActiveTimelineSlice[] = [];
  let outputCursor = 0;

  for (const clip of sorted) {
    if (clip.deleted) continue;
    const srcStart = Math.max(safeTrimStart, clip.startTime);
    const srcEnd = Math.min(safeTrimEnd, clip.endTime);
    const srcDur = srcEnd - srcStart;
    if (srcDur <= 0.001) continue;

    const clipSpeed = Math.max(0.25, Math.min(8, clip.speed || 1));
    const effectiveSpeed = clipSpeed * safeGlobalSpeed;
    const outDur = srcDur / effectiveSpeed;

    slices.push({
      clipId: clip.id,
      sourceStart: Number(srcStart.toFixed(4)),
      sourceEnd: Number(srcEnd.toFixed(4)),
      sourceDuration: Number(srcDur.toFixed(4)),
      effectiveSpeed: Number(effectiveSpeed.toFixed(4)),
      outputStart: Number(outputCursor.toFixed(4)),
      outputEnd: Number((outputCursor + outDur).toFixed(4)),
      outputDuration: Number(outDur.toFixed(4)),
    });

    outputCursor += outDur;
  }

  return {
    slices,
    totalOutputDuration: Number(outputCursor.toFixed(4)),
    firstSourceTime: slices.length > 0 ? slices[0].sourceStart : safeTrimStart,
    lastSourceTime:
      slices.length > 0 ? slices[slices.length - 1].sourceEnd : safeTrimEnd,
  };
}

/**
 * Maps an output timeline timestamp `outputTimeSec` (0 <= t <= totalOutputDuration)
 * to the exact corresponding source media timestamp, active slice, and whether a cut boundary was crossed.
 */
export function mapOutputTimeToSourceTime(
  plan: TimelinePlan,
  outputTimeSec: number,
): {
  sourceTime: number;
  sliceIndex: number;
  slice: ActiveTimelineSlice | null;
  effectiveSpeed: number;
  ended: boolean;
} {
  if (plan.slices.length === 0) {
    return {
      sourceTime: plan.firstSourceTime,
      sliceIndex: -1,
      slice: null,
      effectiveSpeed: 1,
      ended: true,
    };
  }

  const clampedOut = Math.max(0, outputTimeSec);
  if (clampedOut >= plan.totalOutputDuration) {
    const lastIdx = plan.slices.length - 1;
    const last = plan.slices[lastIdx];
    return {
      sourceTime: last.sourceEnd,
      sliceIndex: lastIdx,
      slice: last,
      effectiveSpeed: last.effectiveSpeed,
      ended: true,
    };
  }

  for (let i = 0; i < plan.slices.length; i++) {
    const s = plan.slices[i];
    if (
      clampedOut >= s.outputStart &&
      (clampedOut < s.outputEnd || i === plan.slices.length - 1)
    ) {
      const offsetOut = Math.max(0, clampedOut - s.outputStart);
      const sourceTime = Math.min(
        s.sourceEnd,
        s.sourceStart + offsetOut * s.effectiveSpeed,
      );
      return {
        sourceTime,
        sliceIndex: i,
        slice: s,
        effectiveSpeed: s.effectiveSpeed,
        ended: false,
      };
    }
  }

  const first = plan.slices[0];
  return {
    sourceTime: first.sourceStart,
    sliceIndex: 0,
    slice: first,
    effectiveSpeed: first.effectiveSpeed,
    ended: false,
  };
}

/**
 * Maps a source media timestamp `sourceTimeSec` to the output timeline timestamp.
 * If `sourceTimeSec` falls inside a deleted segment, snaps to the next retained slice's outputStart.
 */
export function mapSourceTimeToOutputTime(
  plan: TimelinePlan,
  sourceTimeSec: number,
): {
  outputTime: number;
  snappedSourceTime: number;
  sliceIndex: number;
  slice: ActiveTimelineSlice | null;
  wasInDeletedGap: boolean;
} {
  if (plan.slices.length === 0) {
    return {
      outputTime: 0,
      snappedSourceTime: plan.firstSourceTime,
      sliceIndex: -1,
      slice: null,
      wasInDeletedGap: true,
    };
  }

  for (let i = 0; i < plan.slices.length; i++) {
    const s = plan.slices[i];
    if (
      sourceTimeSec >= s.sourceStart - 1e-4 &&
      sourceTimeSec <= s.sourceEnd + 1e-4
    ) {
      const offsetSrc = Math.max(
        0,
        Math.min(s.sourceDuration, sourceTimeSec - s.sourceStart),
      );
      const outTime = s.outputStart + offsetSrc / s.effectiveSpeed;
      return {
        outputTime: outTime,
        snappedSourceTime: s.sourceStart + offsetSrc,
        sliceIndex: i,
        slice: s,
        wasInDeletedGap: false,
      };
    }
    if (sourceTimeSec < s.sourceStart) {
      return {
        outputTime: s.outputStart,
        snappedSourceTime: s.sourceStart,
        sliceIndex: i,
        slice: s,
        wasInDeletedGap: true,
      };
    }
  }

  const lastIdx = plan.slices.length - 1;
  const last = plan.slices[lastIdx];
  return {
    outputTime: last.outputEnd,
    snappedSourceTime: last.sourceEnd,
    sliceIndex: lastIdx,
    slice: last,
    wasInDeletedGap: true,
  };
}

/**
 * Advances source time by `realDtSec` wall-clock seconds according to the active TimelinePlan,
 * automatically skipping deleted segments and applying each slice's effectiveSpeed.
 * Used uniformly by both preview playback and export!
 */
export function stepProjectClock(
  plan: TimelinePlan,
  currentSourceTime: number,
  realDtSec: number,
  loopOnEnd: boolean,
): {
  sourceTime: number;
  outputTime: number;
  effectiveSpeed: number;
  discontinuity: boolean; // true if we jumped across a deleted cut or looped
  ended: boolean;
} {
  if (plan.slices.length === 0 || plan.totalOutputDuration <= 0.001) {
    return {
      sourceTime: plan.firstSourceTime,
      outputTime: 0,
      effectiveSpeed: 1,
      discontinuity: false,
      ended: true,
    };
  }

  const mappedBefore = mapSourceTimeToOutputTime(plan, currentSourceTime);
  const nextOutputTime = mappedBefore.outputTime + Math.max(0, realDtSec);

  if (nextOutputTime >= plan.totalOutputDuration) {
    if (loopOnEnd) {
      const first = plan.slices[0];
      return {
        sourceTime: first.sourceStart,
        outputTime: 0,
        effectiveSpeed: first.effectiveSpeed,
        discontinuity: true,
        ended: false,
      };
    }
    const last = plan.slices[plan.slices.length - 1];
    return {
      sourceTime: last.sourceEnd,
      outputTime: plan.totalOutputDuration,
      effectiveSpeed: last.effectiveSpeed,
      discontinuity: false,
      ended: true,
    };
  }

  const mappedAfter = mapOutputTimeToSourceTime(plan, nextOutputTime);
  const discontinuity =
    mappedBefore.wasInDeletedGap ||
    mappedAfter.sliceIndex !== mappedBefore.sliceIndex;

  return {
    sourceTime: mappedAfter.sourceTime,
    outputTime: nextOutputTime,
    effectiveSpeed: mappedAfter.effectiveSpeed,
    discontinuity,
    ended: false,
  };
}

export interface CaptureBoundsGeometry {
  mode: "display" | "window" | "area" | "device";
  x: number; // global display point X (top-left of main display = 0,0)
  y: number; // global display point Y
  width: number;
  height: number;
  scaleFactor?: number;
}

/**
 * Aligns raw native mouse tracker events with the MediaRecorder start timestamp (`recordStartEpochMs`),
 * maps global screen coordinates (`rawX`, `rawY`) into the target capture geometry (main display,
 * secondary display, window bounds, or cropped area), and filters out events outside the capture region
 * instead of clamping out-of-bounds clicks onto the border!
 */
export function normalizeAndFilterMouseEvents(params: {
  events: MousePoint[];
  recordStartEpochMs?: number;
  trackerStartEpochMs?: number;
  captureBounds?: CaptureBoundsGeometry | null;
  areaCrop?: AreaCropBounds | null;
}): MousePoint[] {
  const {
    events,
    recordStartEpochMs,
    trackerStartEpochMs,
    captureBounds,
    areaCrop,
  } = params;
  if (!events || events.length === 0) return [];

  // Calculate clock offset between tracker process start and actual MediaRecorder start
  // event.epochMs - recordStartEpochMs gives exact ms relative to video t=0.
  const fallbackOffsetMs =
    recordStartEpochMs !== undefined && trackerStartEpochMs !== undefined
      ? recordStartEpochMs - trackerStartEpochMs
      : 0;

  const result: MousePoint[] = [];

  for (const ev of events) {
    const alignedT =
      ev.epochMs !== undefined && recordStartEpochMs !== undefined
        ? ev.epochMs - recordStartEpochMs
        : ev.t - fallbackOffsetMs;

    // Discard events that happened before recording actually started
    if (alignedT < -50) continue;
    const t = Math.max(0, Number(alignedT.toFixed(1)));

    if (ev.inBounds === false) {
      // Tracker already marked it out of bounds at the moment of the event
      continue;
    }

    let normX = ev.x;
    let normY = ev.y;

    // 1. If the event carries its own dynamic per-event relative coordinates (relX/relY & screenW/screenH,
    //    or targetX/targetY & screenW/screenH from live window tracking), use those FIRST so moving or
    //    resizing the recorded window mid-recording stays 100% accurate!
    if (
      typeof ev.relX === "number" &&
      typeof ev.relY === "number" &&
      typeof ev.screenW === "number" &&
      typeof ev.screenH === "number" &&
      ev.screenW > 1 &&
      ev.screenH > 1
    ) {
      normX = ev.relX / ev.screenW;
      normY = ev.relY / ev.screenH;
    } else if (
      typeof ev.rawX === "number" &&
      typeof ev.rawY === "number" &&
      typeof ev.targetX === "number" &&
      typeof ev.targetY === "number" &&
      typeof ev.screenW === "number" &&
      typeof ev.screenH === "number" &&
      ev.screenW > 1 &&
      ev.screenH > 1
    ) {
      normX = (ev.rawX - ev.targetX) / ev.screenW;
      normY = (ev.rawY - ev.targetY) / ev.screenH;
    } else if (
      // 2. Otherwise fall back to static captureBounds if raw global coordinates are provided
      captureBounds &&
      captureBounds.width > 1 &&
      captureBounds.height > 1 &&
      typeof ev.rawX === "number" &&
      typeof ev.rawY === "number"
    ) {
      normX = (ev.rawX - captureBounds.x) / captureBounds.width;
      normY = (ev.rawY - captureBounds.y) / captureBounds.height;
    }

    // Filter out events outside the target display/window instead of clamping them to [0, 1] edges!
    if (normX < 0 || normX > 1 || normY < 0 || normY > 1) {
      continue;
    }

    // If an additional Area / Device sub-crop is active within the captured display, remap and filter
    if (areaCrop && areaCrop.w > 0.02 && areaCrop.h > 0.02) {
      normX = (normX - areaCrop.x) / areaCrop.w;
      normY = (normY - areaCrop.y) / areaCrop.h;
      if (normX < 0 || normX > 1 || normY < 0 || normY > 1) {
        continue;
      }
    }

    result.push({
      ...ev,
      t,
      x: Number(normX.toFixed(4)),
      y: Number(normY.toFixed(4)),
      inBounds: true,
    });
  }

  return result.sort((a, b) => a.t - b.t);
}

/**
 * Remaps zoom segments defined in source media time onto the edited TimelinePlan
 * (useful for verifying or inspecting output timing of zoom blocks).
 */
export function getActiveZoomSegmentAtSourceTime(
  zoomSegments: ZoomSegment[],
  sourceTimeSec: number,
): ZoomSegment | null {
  return (
    zoomSegments.find(
      (s) => sourceTimeSec >= s.startTime && sourceTimeSec <= s.endTime,
    ) || null
  );
}
