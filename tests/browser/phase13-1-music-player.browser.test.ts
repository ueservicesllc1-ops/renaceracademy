import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import * as esbuild from "esbuild";

/**
 * Generates a deterministic 16-bit mono PCM WAV buffer in memory.
 * Used as a reproducible audio fixture for real browser playback & backing-track sync tests.
 */
function createDeterministicWavBuffer(
  frequencyHz: number,
  durationSeconds: number,
  sampleRate = 22050
): Buffer {
  const numSamples = Math.floor(sampleRate * durationSeconds);
  const dataSize = numSamples * 2;
  const buf = Buffer.alloc(44 + dataSize);

  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16); // PCM chunk size
  buf.writeUInt16LE(1, 20); // PCM format
  buf.writeUInt16LE(1, 22); // mono
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28); // byte rate
  buf.writeUInt16LE(2, 32); // block align
  buf.writeUInt16LE(16, 34); // bits per sample
  buf.write("data", 36);
  buf.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const sample = Math.round(Math.sin(2 * Math.PI * frequencyHz * t) * 12000);
    buf.writeInt16LE(sample, 44 + i * 2);
  }
  return buf;
}

class SimpleCdpClient {
  private ws: WebSocket;
  private nextId = 1;
  private pending = new Map<
    number,
    { resolve: (v: unknown) => void; reject: (e: Error) => void }
  >();

  constructor(ws: WebSocket) {
    this.ws = ws;
    this.ws.addEventListener("message", (evt) => {
      const msg = JSON.parse(String(evt.data)) as {
        id?: number;
        result?: unknown;
        error?: { message?: string };
      };
      if (msg.id && this.pending.has(msg.id)) {
        const entry = this.pending.get(msg.id)!;
        this.pending.delete(msg.id);
        if (msg.error) {
          entry.reject(new Error(msg.error.message ?? "CDP error"));
        } else {
          entry.resolve(msg.result);
        }
      }
    });
  }

  static async connect(wsUrl: string): Promise<SimpleCdpClient> {
    const ws = new WebSocket(wsUrl);
    await new Promise<void>((resolve, reject) => {
      ws.addEventListener("open", () => resolve(), { once: true });
      ws.addEventListener("error", () => reject(new Error("CDP WebSocket error")), {
        once: true,
      });
    });
    return new SimpleCdpClient(ws);
  }

  send(method: string, params: Record<string, unknown> = {}): Promise<unknown> {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate<T>(expression: string): Promise<T> {
    const res = (await this.send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    })) as {
      result?: { value?: T };
      exceptionDetails?: { text?: string; exception?: { description?: string } };
    };
    if (res.exceptionDetails) {
      throw new Error(
        res.exceptionDetails.exception?.description ??
          res.exceptionDetails.text ??
          "Browser evaluation failed"
      );
    }
    return res.result?.value as T;
  }

  close() {
    this.ws.close();
  }
}

async function bundleMusicPlayerHarness(): Promise<string> {
  const entrySource = `
    import React, { useState } from "react";
    import { createRoot } from "react-dom/client";
    import { MusicCampusPlayer } from "./src/components/lms/MusicCampusPlayer";

    function Harness() {
      const [mode, setMode] = useState("audio_sync");
      const propsByMode = {
        audio_sync: {
          title: "Lead Etude A4",
          mediaUrl: "/fixtures/lead.wav",
          mediaKind: "audio",
          backingTrackUrl: "/fixtures/backing.wav",
          backingTrackLabel: "Backing Track A3",
        },
        audio_switched: {
          title: "Switched Etude E5",
          mediaUrl: "/fixtures/lead2.wav",
          mediaKind: "audio",
          backingTrackUrl: "/fixtures/backing.wav",
          backingTrackLabel: "Backing Track A3",
        },
        backing_failed: {
          title: "Lead With Missing Backing",
          mediaUrl: "/fixtures/lead.wav",
          mediaKind: "audio",
          backingTrackUrl: "/fixtures/missing-404.wav",
          backingTrackLabel: "Missing Backing",
        },
        corrupt_video: {
          title: "Corrupt Video Codec Test",
          mediaUrl: "/fixtures/corrupt.mp4",
          mediaKind: "video",
          backingTrackUrl: null,
        },
      };
      const active = propsByMode[mode];
      return React.createElement(
        "div",
        null,
        React.createElement(
          "div",
          { id: "harness-controls" },
          React.createElement("button", { id: "mode-audio-sync", onClick: () => setMode("audio_sync") }, "audio_sync"),
          React.createElement("button", { id: "mode-audio-switched", onClick: () => setMode("audio_switched") }, "audio_switched"),
          React.createElement("button", { id: "mode-backing-failed", onClick: () => setMode("backing_failed") }, "backing_failed"),
          React.createElement("button", { id: "mode-corrupt-video", onClick: () => setMode("corrupt_video") }, "corrupt_video")
        ),
        React.createElement(MusicCampusPlayer, active)
      );
    }

    createRoot(document.getElementById("root")).render(React.createElement(Harness));
  `;

  const result = await esbuild.build({
    stdin: {
      contents: entrySource,
      resolveDir: process.cwd(),
      loader: "tsx",
    },
    bundle: true,
    write: false,
    format: "iife",
    platform: "browser",
    jsx: "automatic",
    tsconfig: path.join(process.cwd(), "tsconfig.json"),
    define: { "process.env.NODE_ENV": '"production"' },
  });

  return result.outputFiles[0].text;
}

const BROWSER_CANDIDATES: Array<{ name: string; exe: string }> = [
  {
    name: "Google Chrome (Chromium)",
    exe: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  },
  {
    name: "Microsoft Edge (Chromium)",
    exe: "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  },
].filter((b) => fs.existsSync(b.exe));

async function runRealBrowserSuite(browserName: string, exePath: string) {
  const bundleJs = await bundleMusicPlayerHarness();
  const leadWav = createDeterministicWavBuffer(440, 4.0);
  const lead2Wav = createDeterministicWavBuffer(659.25, 3.0);
  const backingWav = createDeterministicWavBuffer(220, 4.0);
  const corruptMp4 = Buffer.from("NOT_A_VALID_MP4_CODEC_STREAM");

  const server = http.createServer((req, res) => {
    const url = req.url ?? "/";
    if (url === "/") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(
        `<!doctype html><html><body><div id="root"></div><script src="/bundle.js"></script></body></html>`
      );
      return;
    }
    if (url === "/bundle.js") {
      res.writeHead(200, { "Content-Type": "application/javascript; charset=utf-8" });
      res.end(bundleJs);
      return;
    }
    if (url === "/fixtures/lead.wav") {
      res.writeHead(200, {
        "Content-Type": "audio/wav",
        "Content-Length": String(leadWav.length),
        "Accept-Ranges": "bytes",
      });
      res.end(leadWav);
      return;
    }
    if (url === "/fixtures/lead2.wav") {
      res.writeHead(200, {
        "Content-Type": "audio/wav",
        "Content-Length": String(lead2Wav.length),
        "Accept-Ranges": "bytes",
      });
      res.end(lead2Wav);
      return;
    }
    if (url === "/fixtures/backing.wav") {
      res.writeHead(200, {
        "Content-Type": "audio/wav",
        "Content-Length": String(backingWav.length),
        "Accept-Ranges": "bytes",
      });
      res.end(backingWav);
      return;
    }
    if (url === "/fixtures/corrupt.mp4") {
      res.writeHead(200, {
        "Content-Type": "video/mp4",
        "Content-Length": String(corruptMp4.length),
      });
      res.end(corruptMp4);
      return;
    }
    res.writeHead(404);
    res.end("Not Found");
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  const port = typeof address === "object" && address ? address.port : 0;
  const baseUrl = `http://127.0.0.1:${port}`;

  const debugPort = 9300 + Math.floor(Math.random() * 400);
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "rma-cdp-"));

  const child = spawn(
    exePath,
    [
      "--headless=new",
      "--disable-gpu",
      "--no-sandbox",
      "--autoplay-policy=no-user-gesture-required",
      `--remote-debugging-port=${debugPort}`,
      `--user-data-dir=${userDataDir}`,
      "about:blank",
    ],
    { stdio: "ignore" }
  );

  let cdp: SimpleCdpClient | null = null;

  try {
    // Wait for CDP endpoint to be ready
    let wsUrl = "";
    for (let i = 0; i < 40; i++) {
      try {
        const listRes = await fetch(`http://127.0.0.1:${debugPort}/json`);
        if (listRes.ok) {
          const targets = (await listRes.json()) as Array<{
            type: string;
            webSocketDebuggerUrl?: string;
          }>;
          const pageTarget = targets.find(
            (t) => t.type === "page" && t.webSocketDebuggerUrl
          );
          if (pageTarget?.webSocketDebuggerUrl) {
            wsUrl = pageTarget.webSocketDebuggerUrl;
            break;
          }
        }
      } catch {
        // retry
      }
      await new Promise((r) => setTimeout(r, 150));
    }
    assert.ok(wsUrl, `Failed to connect to ${browserName} CDP debugger`);

    cdp = await SimpleCdpClient.connect(wsUrl);
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");
    await cdp.send("Page.navigate", { url: `${baseUrl}/` });

    // Wait for MusicCampusPlayer audio metadata to load in real browser
    const loaded = await cdp.evaluate<{
      duration: number;
      preservesPitch: boolean;
      hasPitchBadge: boolean;
    }>(`(async () => {
      for (let i = 0; i < 50; i++) {
        const a = document.querySelector("audio[controls]");
        if (a && Number.isFinite(a.duration) && a.duration > 3.5) {
          return {
            duration: a.duration,
            preservesPitch: Boolean(a.preservesPitch),
            hasPitchBadge: document.body.innerText.includes("Pitch Preserved"),
          };
        }
        await new Promise(r => setTimeout(r, 100));
      }
      throw new Error("Audio metadata did not load in time");
    })()`);

    assert.ok(loaded.duration >= 3.9, `Expected ~4s WAV duration, got ${loaded.duration}`);
    assert.equal(loaded.preservesPitch, true, "preservesPitch should be true by default");
    assert.equal(loaded.hasPitchBadge, true, "Pitch Preserved badge should render");

    // 1. Playback speed 0.5x -> 1.5x -> 2.0x + pitch preservation toggle
    const speedCheck = await cdp.evaluate<{
      rate05: number;
      rate20: number;
      pitchOff: boolean;
      pitchOn: boolean;
    }>(`(async () => {
      const a = document.querySelector("audio[controls]");
      const btn05 = Array.from(document.querySelectorAll("button")).find(b => b.textContent === "0.5x");
      const btn20 = Array.from(document.querySelectorAll("button")).find(b => b.textContent === "2x");
      btn05.click();
      await new Promise(r => setTimeout(r, 50));
      const rate05 = a.playbackRate;
      btn20.click();
      await new Promise(r => setTimeout(r, 50));
      const rate20 = a.playbackRate;

      const pitchCb = Array.from(document.querySelectorAll("input[type=checkbox]"))[0];
      pitchCb.click();
      await new Promise(r => setTimeout(r, 50));
      const pitchOff = Boolean(a.preservesPitch);
      pitchCb.click();
      await new Promise(r => setTimeout(r, 50));
      const pitchOn = Boolean(a.preservesPitch);

      // Restore 1x for sync tests
      const btn10 = Array.from(document.querySelectorAll("button")).find(b => b.textContent === "1x");
      btn10.click();
      await new Promise(r => setTimeout(r, 50));
      return { rate05, rate20, pitchOff, pitchOn };
    })()`);

    assert.equal(speedCheck.rate05, 0.5);
    assert.equal(speedCheck.rate20, 2.0);
    assert.equal(speedCheck.pitchOff, false);
    assert.equal(speedCheck.pitchOn, true);

    // 2. Backing-track sync: simultaneous start, seek, speed, drift correction, pause, independent volume
    const syncCheck = await cdp.evaluate<{
      bothPlaying: boolean;
      seekDrift: number;
      backingRateAt15: number;
      postDriftCorrectionDelta: number;
      bothPaused: boolean;
      mainVol: number;
      backingVol: number;
    }>(`(async () => {
      const lead = document.querySelector("audio[controls]");
      const backing = document.querySelector("audio.hidden");
      const checkboxes = Array.from(document.querySelectorAll("input[type=checkbox]"));
      const backingCb = checkboxes[1];
      backingCb.click();
      await new Promise(r => setTimeout(r, 80));

      // Independent volume sliders
      const sliders = Array.from(document.querySelectorAll("input[type=range]"));
      const setNativeValue = (el, val) => {
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
        setter.call(el, String(val));
        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
      };
      setNativeValue(sliders[0], 0.4);
      setNativeValue(sliders[1], 0.65);
      await new Promise(r => setTimeout(r, 60));

      await lead.play();
      await new Promise(r => setTimeout(r, 250));
      const bothPlaying = !lead.paused && !backing.paused;

      // Seek lead to 1.5s and verify backing follows
      lead.currentTime = 1.5;
      await new Promise(r => setTimeout(r, 150));
      const seekDrift = Math.abs(lead.currentTime - backing.currentTime);

      // Speed change to 1.5x updates both tracks
      const btn15 = Array.from(document.querySelectorAll("button")).find(b => b.textContent === "1.5x");
      btn15.click();
      await new Promise(r => setTimeout(r, 60));
      const backingRateAt15 = backing.playbackRate;

      // Inject 0.6s artificial drift on backing track and wait for onTimeUpdate drift realignment
      backing.currentTime = Math.max(lead.currentTime - 0.6, 0);
      await new Promise(r => setTimeout(r, 400));
      const postDriftCorrectionDelta = Math.abs(lead.currentTime - backing.currentTime);

      lead.pause();
      await new Promise(r => setTimeout(r, 80));
      const bothPaused = lead.paused && backing.paused;

      return {
        bothPlaying,
        seekDrift,
        backingRateAt15,
        postDriftCorrectionDelta,
        bothPaused,
        mainVol: lead.volume,
        backingVol: backing.volume,
      };
    })()`);

    assert.equal(syncCheck.bothPlaying, true, "Lead and backing should start together");
    assert.ok(syncCheck.seekDrift < 0.25, `Expected seek drift < 0.25s, got ${syncCheck.seekDrift}`);
    assert.equal(syncCheck.backingRateAt15, 1.5);
    assert.ok(
      syncCheck.postDriftCorrectionDelta < 0.25,
      `Expected drift correction < 0.25s, got ${syncCheck.postDriftCorrectionDelta}`
    );
    assert.equal(syncCheck.bothPaused, true, "Pause should stop both lead and backing");
    assert.ok(Math.abs(syncCheck.mainVol - 0.4) < 0.02);
    assert.ok(Math.abs(syncCheck.backingVol - 0.65) < 0.02);

    // 3. A-B loop behavior in real playback
    const abCheck = await cdp.evaluate<{
      hasLoopBadge: boolean;
      loopedBackNearA: boolean;
      clearedBadge: boolean;
    }>(`(async () => {
      const lead = document.querySelector("audio[controls]");
      const btn10 = Array.from(document.querySelectorAll("button")).find(b => b.textContent === "1x");
      btn10.click();
      lead.currentTime = 0.3;
      await new Promise(r => setTimeout(r, 60));
      const setA = Array.from(document.querySelectorAll("button")).find(b => b.textContent.startsWith("Set A"));
      setA.click();
      await new Promise(r => setTimeout(r, 60));

      lead.currentTime = 0.85;
      await new Promise(r => setTimeout(r, 60));
      const setB = Array.from(document.querySelectorAll("button")).find(b => b.textContent.startsWith("Set B"));
      setB.click();
      await new Promise(r => setTimeout(r, 60));
      const hasLoopBadge = document.body.innerText.includes("A–B Loop");

      lead.currentTime = 0.75;
      await lead.play();
      await new Promise(r => setTimeout(r, 450));
      const loopedBackNearA = lead.currentTime < 0.85;
      lead.pause();

      const clearBtn = Array.from(document.querySelectorAll("button")).find(b => b.textContent === "Clear");
      clearBtn.click();
      await new Promise(r => setTimeout(r, 50));
      const clearedBadge = !document.body.innerText.includes("A–B Loop");

      return { hasLoopBadge, loopedBackNearA, clearedBadge };
    })()`);

    assert.equal(abCheck.hasLoopBadge, true);
    assert.equal(abCheck.loopedBackNearA, true);
    assert.equal(abCheck.clearedBadge, true);

    // 4. Media switching resets state cleanly
    const switchCheck = await cdp.evaluate<{ newTitle: boolean; newDuration: number }>(`(async () => {
      document.getElementById("mode-audio-switched").click();
      for (let i = 0; i < 40; i++) {
        const a = document.querySelector("audio[controls]");
        if (a && a.src.includes("lead2.wav") && Number.isFinite(a.duration) && a.duration > 2.5 && a.duration < 3.5) {
          return { newTitle: document.body.innerText.includes("Switched Etude E5"), newDuration: a.duration };
        }
        await new Promise(r => setTimeout(r, 100));
      }
      throw new Error("Switched media did not load");
    })()`);
    assert.equal(switchCheck.newTitle, true);
    assert.ok(switchCheck.newDuration >= 2.9 && switchCheck.newDuration <= 3.1);

    // 5. Missing backing track fails gracefully without breaking primary lead playback
    const backingFailCheck = await cdp.evaluate<{
      backingWarningShown: boolean;
      leadStillPlays: boolean;
    }>(`(async () => {
      document.getElementById("mode-backing-failed").click();
      await new Promise(r => setTimeout(r, 400));
      const lead = document.querySelector("audio[controls]");
      await lead.play();
      await new Promise(r => setTimeout(r, 150));
      const leadStillPlays = !lead.paused && lead.currentTime > 0;
      lead.pause();
      return {
        backingWarningShown: document.body.innerText.includes("Backing Track Unavailable"),
        leadStillPlays,
      };
    })()`);
    assert.equal(backingFailCheck.backingWarningShown, true);
    assert.equal(backingFailCheck.leadStillPlays, true);

    // 6. Corrupt / unsupported video codec shows Playback Error alert and has playsInline
    const videoErrorCheck = await cdp.evaluate<{
      hasVideoEl: boolean;
      hasPlaysInline: boolean;
      showsPlaybackError: boolean;
    }>(`(async () => {
      document.getElementById("mode-corrupt-video").click();
      await new Promise(r => setTimeout(r, 400));
      const v = document.querySelector("video");
      return {
        hasVideoEl: Boolean(v),
        hasPlaysInline: Boolean(v && v.playsInline),
        showsPlaybackError: document.body.innerText.includes("Playback Error"),
      };
    })()`);
    assert.equal(videoErrorCheck.hasVideoEl, true);
    assert.equal(videoErrorCheck.hasPlaysInline, true);
    assert.equal(videoErrorCheck.showsPlaybackError, true);
  } finally {
    if (cdp) cdp.close();
    child.kill();
    server.close();
    await new Promise((r) => setTimeout(r, 200));
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {
      // Windows Chrome process may briefly hold lock on temp profile directory
    }
  }
}

for (const browser of BROWSER_CANDIDATES) {
  test(`Phase 13.1 Real Browser Validation — ${browser.name}`, async () => {
    await runRealBrowserSuite(browser.name, browser.exe);
  });
}
