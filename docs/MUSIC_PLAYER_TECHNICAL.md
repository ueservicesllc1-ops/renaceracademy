# Specialized Music Player — Technical Documentation (Phase 13.1)

## Component & Engine
- UI Component: `src/components/lms/MusicCampusPlayer.tsx`
- Pure Sync & Capability Engine: `src/lib/lms/music-player-sync.ts`
- Policy & Bounds Helpers: `src/lib/lms/campus-engine.ts`

## 1. Pitch-Preserving Time-Stretch Implementation
- Speed range: `0.5x` to `2.0x` (`0.5`, `0.75`, `1.0`, `1.25`, `1.5`, `1.75`, `2.0`), enforced by `clampMusicPlaybackSpeed`.
- Uses browser-native pitch-preserving time-stretch across Chromium (`preservesPitch`), WebKit/Safari (`webkitPreservesPitch`), and Gecko/Firefox (`mozPreservesPitch`) via `applyPitchPreservationToElement`.
- Explicitly detects runtime capability via `detectPitchPreservationSupport`. If a legacy browser does not expose any pitch-preservation property, the UI surfaces a visible warning badge (`Browser Pitch Stretch Unsupported`) rather than silently shifting musical pitch.
- **Video Strategy**: Applies native `HTMLVideoElement.preservesPitch` on the video's audio track (supported in modern Chrome, Edge, Firefox, and Safari). Mobile iOS uses `playsInline` to prevent forced fullscreen disruption during A–B looping.

## 2. Backing-Track Synchronization
- Synchronized events: `play`, `pause`, `seeked`, `playbackRate` changes, and A–B loop jumps.
- **Drift Mitigation**: During active playback (`onTimeUpdate`), `shouldResyncBackingTrack` compares lead vs. backing timestamps and realigns `backingRef.current.currentTime` whenever drift exceeds **120 ms** (`BACKING_DRIFT_TOLERANCE_SECONDS = 0.12`).
- **Independent Volume & Fault Isolation**: Main and backing-track volumes are independently adjustable. If the backing track fails to load or is blocked by autoplay policy, `backingError` / `autoplayBlocked` alerts are displayed while primary lead playback remains fully operational.
- **Known Limitations**: Because HTML media elements share the browser's main-thread event loop rather than sample-accurate Web Audio `AudioBufferSourceNode` scheduling, sub-120ms micro-jitter (typically 15–60ms) may occur on high-latency Bluetooth headsets or after rapid seeks. Real acoustic quality and live browser playback have not been executed in headless Node unit tests.

## 3. Supported Media Formats & Browser Compatibility
- **Audio**: MP3 (`audio/mpeg`), WAV (`audio/wav`), M4A (`audio/mp4`).
- **Video**: MP4 / H.264 (`video/mp4`), WebM (`video/webm`).
- **Error Handling**: `describeMediaPlaybackError` maps `MediaError` codes (abort, network, decode, unsupported codec) into actionable user messages.
- **Cleanup**: Switching `mediaUrl` or `backingTrackUrl` resets A–B points, errors, and timestamps via `createCleanPlayerResetState()`, and pauses media cleanly on unmount.
