/**
 * Pure Specialized Music Player synchronization, pitch-preservation capability,
 * A-B loop precision, and error classification helpers.
 * Designed to be 100% unit-testable outside a browser DOM while driving MusicCampusPlayer.tsx.
 */

export const BACKING_DRIFT_TOLERANCE_SECONDS = 0.12; // 120ms realignment threshold

export interface PitchPreservationCapability {
  supported: boolean;
  property: "preservesPitch" | "webkitPreservesPitch" | "mozPreservesPitch" | null;
}

/**
 * Detects whether a media element supports native pitch-preserving time-stretch.
 */
export function detectPitchPreservationSupport(
  mediaEl: Record<string, unknown> | null | undefined
): PitchPreservationCapability {
  if (!mediaEl) return { supported: false, property: null };
  if ("preservesPitch" in mediaEl) {
    return { supported: true, property: "preservesPitch" };
  }
  if ("webkitPreservesPitch" in mediaEl) {
    return { supported: true, property: "webkitPreservesPitch" };
  }
  if ("mozPreservesPitch" in mediaEl) {
    return { supported: true, property: "mozPreservesPitch" };
  }
  return { supported: false, property: null };
}

/**
 * Applies pitch-preservation flags safely across Chromium, WebKit/Safari, and Gecko/Firefox.
 */
export function applyPitchPreservationToElement(
  mediaEl: {
    preservesPitch?: boolean;
    webkitPreservesPitch?: boolean;
    mozPreservesPitch?: boolean;
  } | null,
  preservePitch: boolean
): PitchPreservationCapability {
  const cap = detectPitchPreservationSupport(
    mediaEl as Record<string, unknown> | null
  );
  if (!mediaEl || !cap.supported) return cap;
  mediaEl.preservesPitch = preservePitch;
  mediaEl.webkitPreservesPitch = preservePitch;
  mediaEl.mozPreservesPitch = preservePitch;
  return cap;
}

/**
 * Evaluates whether playback has reached or passed the A-B loop endpoint.
 */
export function evaluateABLoopTick(params: {
  currentTime: number;
  pointA: number | null;
  pointB: number | null;
  loopActive: boolean;
}): { shouldLoop: boolean; targetTime: number | null } {
  if (
    !params.loopActive ||
    params.pointA === null ||
    params.pointB === null ||
    params.pointB <= params.pointA
  ) {
    return { shouldLoop: false, targetTime: null };
  }
  if (params.currentTime >= params.pointB) {
    return { shouldLoop: true, targetTime: params.pointA };
  }
  return { shouldLoop: false, targetTime: null };
}

/**
 * Computes timing drift between primary lead media and backing track.
 */
export function computeBackingTrackDrift(
  leadTimeSeconds: number,
  backingTimeSeconds: number
): number {
  return Math.abs(leadTimeSeconds - backingTimeSeconds);
}

/**
 * Determines whether the backing track should be re-anchored to leadTimeSeconds
 * to prevent cumulative drift after speed changes or seeking.
 */
export function shouldResyncBackingTrack(params: {
  leadTimeSeconds: number;
  backingTimeSeconds: number;
  backingDurationSeconds: number;
  toleranceSeconds?: number;
}): { shouldResync: boolean; targetTime: number; driftSeconds: number } {
  const tolerance = params.toleranceSeconds ?? BACKING_DRIFT_TOLERANCE_SECONDS;
  const clampedLead =
    params.backingDurationSeconds > 0
      ? Math.min(Math.max(params.leadTimeSeconds, 0), params.backingDurationSeconds)
      : Math.max(params.leadTimeSeconds, 0);
  const driftSeconds = computeBackingTrackDrift(
    clampedLead,
    params.backingTimeSeconds
  );
  return {
    shouldResync: driftSeconds > tolerance,
    targetTime: clampedLead,
    driftSeconds,
  };
}

/**
 * Returns clean reset state whenever the active media URL changes.
 */
export function createCleanPlayerResetState() {
  return {
    currentTime: 0,
    duration: 0,
    pointA: null as number | null,
    pointB: null as number | null,
    loopActive: false,
    playbackError: null as string | null,
    backingError: null as string | null,
    autoplayBlocked: false,
  };
}

/**
 * Classifies HTMLMediaElement error codes into user-friendly actionable messages.
 */
export function describeMediaPlaybackError(code: number | undefined): string {
  switch (code) {
    case 1:
      return "Playback was aborted before completion.";
    case 2:
      return "A network error interrupted media loading. Try refreshing your signed link.";
    case 3:
      return "The audio or video stream could not be decoded by this browser.";
    case 4:
      return "This media format or codec is not supported by your current browser.";
    default:
      return "Unable to load media. Please verify your connection or try a supported format (MP3, WAV, M4A, MP4, WebM).";
  }
}
