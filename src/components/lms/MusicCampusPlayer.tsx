"use client";

import React, { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Alert } from "@/components/ui/Alert";
import {
  MUSIC_PLAYER_SPEEDS,
  clampMusicPlaybackSpeed,
  validateABLoopPoints,
} from "@/lib/lms/campus-engine";
import {
  applyPitchPreservationToElement,
  createCleanPlayerResetState,
  describeMediaPlaybackError,
  evaluateABLoopTick,
  shouldResyncBackingTrack,
} from "@/lib/lms/music-player-sync";

interface MusicCampusPlayerProps {
  title: string;
  mediaUrl: string;
  mediaKind: "audio" | "video";
  backingTrackUrl?: string | null;
  backingTrackLabel?: string;
}

type PitchPreservingMedia = HTMLMediaElement & {
  preservesPitch?: boolean;
  mozPreservesPitch?: boolean;
  webkitPreservesPitch?: boolean;
};

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s < 10 ? "0" : ""}${s}`;
}

/**
 * Specialized Music Education Player (Phase 13.1 Hardened):
 * - Audio & Video playback with codec/autoplay error handling
 * - Playback speed 0.5x to 2.0x with verified native pitch-preservation & capability warning
 * - A-B section repeat loop synchronized across lead and backing track
 * - Independent main & backing-track volume controls
 * - Synchronized play, pause, seek, speed, and periodic drift correction (120ms tolerance)
 * - Clean reset and resource teardown on media switch or unmount
 */
export function MusicCampusPlayer({
  title,
  mediaUrl,
  mediaKind,
  backingTrackUrl = null,
  backingTrackLabel = "Backing Track",
}: MusicCampusPlayerProps) {
  const mainRef = useRef<HTMLVideoElement | HTMLAudioElement | null>(null);
  const backingRef = useRef<HTMLAudioElement | null>(null);

  const [speed, setSpeed] = useState<number>(1.0);
  const [preservePitch, setPreservePitch] = useState<boolean>(true);
  const [pitchSupported, setPitchSupported] = useState<boolean>(true);
  const [volume, setVolume] = useState<number>(1.0);
  const [backingEnabled, setBackingEnabled] = useState<boolean>(false);
  const [backingVolume, setBackingVolume] = useState<number>(0.75);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [pointA, setPointA] = useState<number | null>(null);
  const [pointB, setPointB] = useState<number | null>(null);
  const [loopActive, setLoopActive] = useState<boolean>(false);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [backingError, setBackingError] = useState<string | null>(null);
  const [autoplayBlocked, setAutoplayBlocked] = useState<boolean>(false);

  // Clean reset when mediaUrl or backingTrackUrl changes, and full teardown on unmount
  useEffect(() => {
    const clean = createCleanPlayerResetState();
    setCurrentTime(clean.currentTime);
    setDuration(clean.duration);
    setPointA(clean.pointA);
    setPointB(clean.pointB);
    setLoopActive(clean.loopActive);
    setPlaybackError(clean.playbackError);
    setBackingError(clean.backingError);
    setAutoplayBlocked(clean.autoplayBlocked);

    const mainEl = mainRef.current;
    const backingEl = backingRef.current;
    return () => {
      if (mainEl) {
        mainEl.pause();
      }
      if (backingEl) {
        backingEl.pause();
      }
    };
  }, [mediaUrl, backingTrackUrl]);

  // Apply speed, pitch preservation, and independent volumes safely
  useEffect(() => {
    const safeSpeed = clampMusicPlaybackSpeed(speed);
    const mainEl = mainRef.current as PitchPreservingMedia | null;
    const backingEl = backingRef.current as PitchPreservingMedia | null;

    if (mainEl) {
      mainEl.playbackRate = safeSpeed;
      mainEl.volume = Math.min(Math.max(volume, 0), 1);
      const cap = applyPitchPreservationToElement(mainEl, preservePitch);
      setPitchSupported(cap.supported);
    }

    if (backingEl) {
      backingEl.playbackRate = safeSpeed;
      backingEl.volume = Math.min(Math.max(backingVolume, 0), 1);
      applyPitchPreservationToElement(backingEl, preservePitch);
    }
  }, [speed, preservePitch, volume, backingVolume, mediaUrl, backingTrackUrl]);

  function syncBackingToLead(force = false) {
    const mainEl = mainRef.current;
    const backingEl = backingRef.current;
    if (!mainEl || !backingEl || !backingEnabled || backingError) return;

    if (force) {
      backingEl.currentTime = mainEl.currentTime;
      return;
    }

    const driftCheck = shouldResyncBackingTrack({
      leadTimeSeconds: mainEl.currentTime,
      backingTimeSeconds: backingEl.currentTime,
      backingDurationSeconds: Number.isFinite(backingEl.duration)
        ? backingEl.duration
        : 0,
    });
    if (driftCheck.shouldResync) {
      backingEl.currentTime = driftCheck.targetTime;
    }
  }

  function handleTimeUpdate() {
    const mainEl = mainRef.current;
    if (!mainEl) return;
    setCurrentTime(mainEl.currentTime);

    const loopEval = evaluateABLoopTick({
      currentTime: mainEl.currentTime,
      pointA,
      pointB,
      loopActive,
    });
    if (loopEval.shouldLoop && loopEval.targetTime !== null) {
      mainEl.currentTime = loopEval.targetTime;
      if (backingEnabled && backingRef.current && !backingError) {
        backingRef.current.currentTime = loopEval.targetTime;
      }
      return;
    }

    // Periodic drift correction keeps backing track aligned across speed changes
    if (!mainEl.paused) {
      syncBackingToLead(false);
    }
  }

  function handlePlay() {
    setAutoplayBlocked(false);
    if (backingEnabled && backingRef.current && mainRef.current && !backingError) {
      syncBackingToLead(true);
      backingRef.current.play().catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "NotAllowedError") {
          setAutoplayBlocked(true);
        } else {
          setBackingError("Backing track could not start; lead playback continues unaffected.");
        }
      });
    }
  }

  function handlePause() {
    if (backingRef.current) {
      backingRef.current.pause();
    }
  }

  function handleSeeked() {
    syncBackingToLead(true);
  }

  function setLoopA() {
    const t = mainRef.current?.currentTime ?? 0;
    setPointA(t);
    if (pointB !== null && t >= pointB) {
      setPointB(null);
      setLoopActive(false);
    }
  }

  function setLoopB() {
    const t = mainRef.current?.currentTime ?? 0;
    const check = validateABLoopPoints(pointA, t, duration);
    if (check.valid) {
      setPointB(t);
      setLoopActive(true);
    }
  }

  function clearLoop() {
    setPointA(null);
    setPointB(null);
    setLoopActive(false);
  }

  return (
    <div
      className="space-y-4 rounded-sm border border-[#E7E5E0] bg-white p-4"
      role="region"
      aria-label={`Music practice player for ${title}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs uppercase tracking-wider text-[#777777]">
            Renacer Music Practice Player
          </p>
          <h3 className="text-sm font-semibold text-[#171717]">{title}</h3>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="gold">{speed}x</Badge>
          {preservePitch && pitchSupported && (
            <Badge variant="success">Pitch Preserved</Badge>
          )}
          {preservePitch && !pitchSupported && (
            <Badge variant="warning">Browser Pitch Stretch Unsupported</Badge>
          )}
          {loopActive && (
            <Badge variant="info">
              A–B Loop ({formatTime(pointA ?? 0)}–{formatTime(pointB ?? 0)})
            </Badge>
          )}
        </div>
      </div>

      {playbackError && (
        <Alert variant="error" title="Playback Error">
          {playbackError}
        </Alert>
      )}
      {autoplayBlocked && (
        <Alert variant="warning" title="Browser Autoplay Restriction">
          Your browser blocked automatic backing-track start. Tap Play again to synchronize both tracks.
        </Alert>
      )}
      {backingError && (
        <Alert variant="warning" title="Backing Track Unavailable">
          {backingError}
        </Alert>
      )}

      {mediaKind === "video" ? (
        <video
          ref={mainRef as React.RefObject<HTMLVideoElement>}
          src={mediaUrl}
          controls
          playsInline
          className="w-full rounded-sm bg-[#101010] max-h-[420px]"
          onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
          onTimeUpdate={handleTimeUpdate}
          onPlay={handlePlay}
          onPause={handlePause}
          onSeeked={handleSeeked}
          onError={(e) =>
            setPlaybackError(
              describeMediaPlaybackError(e.currentTarget.error?.code)
            )
          }
        />
      ) : (
        <audio
          ref={mainRef as React.RefObject<HTMLAudioElement>}
          src={mediaUrl}
          controls
          className="w-full"
          onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
          onTimeUpdate={handleTimeUpdate}
          onPlay={handlePlay}
          onPause={handlePause}
          onSeeked={handleSeeked}
          onError={(e) =>
            setPlaybackError(
              describeMediaPlaybackError(e.currentTarget.error?.code)
            )
          }
        />
      )}

      {backingTrackUrl && (
        <audio
          ref={backingRef}
          src={backingTrackUrl}
          preload="metadata"
          className="hidden"
          onError={() =>
            setBackingError(
              "Backing track failed to load. Primary lesson playback remains fully operational."
            )
          }
        />
      )}

      {/* Speed, Pitch Preservation, A-B Repeat & Independent Volume */}
      <div className="grid gap-4 border-t border-[#E7E5E0] pt-3 md:grid-cols-3">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[#171717]">
            Playback Speed (0.5x – 2.0x)
          </p>
          <div className="flex flex-wrap gap-1" role="group" aria-label="Playback speed">
            {MUSIC_PLAYER_SPEEDS.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={speed === s}
                onClick={() => setSpeed(s)}
                className={`rounded-sm border px-2 py-1 text-xs ${
                  speed === s
                    ? "border-[#C5A46D] bg-[#C5A46D] font-semibold text-[#101010]"
                    : "border-[#E7E5E0] bg-[#F7F5F0] text-[#171717] hover:border-[#171717]"
                }`}
              >
                {s}x
              </button>
            ))}
          </div>
          <label className="mt-1 flex items-center gap-2 text-xs text-[#555555]">
            <input
              type="checkbox"
              checked={preservePitch}
              onChange={(e) => setPreservePitch(e.target.checked)}
            />
            Preserve musical pitch when changing tempo
          </label>
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[#171717]">
            A–B Section Repeat ({formatTime(currentTime)} / {formatTime(duration)})
          </p>
          <div className="flex flex-wrap gap-1.5">
            <Button type="button" size="sm" variant="secondary" onClick={setLoopA}>
              Set A {pointA !== null ? `(${formatTime(pointA)})` : ""}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={pointA === null}
              onClick={setLoopB}
            >
              Set B {pointB !== null ? `(${formatTime(pointB)})` : ""}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={pointA === null && pointB === null}
              onClick={clearLoop}
            >
              Clear
            </Button>
          </div>
        </div>

        <div className="space-y-2">
          <div>
            <label className="flex items-center justify-between text-xs text-[#171717]">
              <span>Main Volume</span>
              <span>{Math.round(volume * 100)}%</span>
            </label>
            <input
              type="range"
              aria-label="Main volume"
              min={0}
              max={1}
              step={0.05}
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              className="w-full"
            />
          </div>

          {backingTrackUrl && (
            <div className="space-y-1 rounded-sm border border-[#E7E5E0] bg-[#FAF9F6] p-2">
              <label className="flex items-center gap-2 text-xs font-medium text-[#171717]">
                <input
                  type="checkbox"
                  checked={backingEnabled}
                  disabled={Boolean(backingError)}
                  onChange={(e) => {
                    const next = e.target.checked;
                    setBackingEnabled(next);
                    if (next && mainRef.current && !mainRef.current.paused && backingRef.current) {
                      backingRef.current.currentTime = mainRef.current.currentTime;
                      backingRef.current.play().catch(() => setAutoplayBlocked(true));
                    } else if (!next && backingRef.current) {
                      backingRef.current.pause();
                    }
                  }}
                />
                Enable {backingTrackLabel}
              </label>
              {backingEnabled && !backingError && (
                <input
                  type="range"
                  aria-label="Backing track volume"
                  min={0}
                  max={1}
                  step={0.05}
                  value={backingVolume}
                  onChange={(e) => setBackingVolume(Number(e.target.value))}
                  className="w-full"
                />
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
