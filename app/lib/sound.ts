"use client";
/** Tiny synthesized sound kit (WebAudio): no audio files to download. Muted state persists. */
type Cue = "tap" | "move" | "clash" | "win" | "loss" | "seal" | "fall";
let ctx: AudioContext | null = null;
const KEY = "spies.muted";

export const isMuted = () => typeof window !== "undefined" && localStorage.getItem(KEY) === "1";
export const setMuted = (m: boolean) => localStorage.setItem(KEY, m ? "1" : "0");

function tone(freq: number, start: number, dur: number, type: OscillatorType = "sine", gain = 0.12, slideTo?: number) {
  if (!ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, ctx.currentTime + start);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + start + dur);
  g.gain.setValueAtTime(0.0001, ctx.currentTime + start);
  g.gain.exponentialRampToValueAtTime(gain, ctx.currentTime + start + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + dur);
  o.connect(g).connect(ctx.destination);
  o.start(ctx.currentTime + start);
  o.stop(ctx.currentTime + start + dur + 0.05);
}

function noise(start: number, dur: number, gain = 0.15) {
  if (!ctx) return;
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = ctx.createBufferSource();
  const g = ctx.createGain();
  const f = ctx.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.value = 1400;
  g.gain.value = gain;
  src.buffer = buf;
  src.connect(f).connect(g).connect(ctx.destination);
  src.start(ctx.currentTime + start);
}

export function play(cue: Cue) {
  if (typeof window === "undefined" || isMuted()) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    switch (cue) {
      case "tap": return tone(660, 0, 0.06, "triangle", 0.06);
      case "move": return tone(220, 0, 0.12, "triangle", 0.1, 330);
      case "seal": tone(392, 0, 0.12, "sine"); tone(523, 0.1, 0.12, "sine"); return tone(784, 0.2, 0.3, "sine");
      case "clash": noise(0, 0.25, 0.25); return tone(110, 0, 0.3, "sawtooth", 0.08, 55);
      case "win": tone(523, 0, 0.15, "triangle"); tone(659, 0.12, 0.15, "triangle"); return tone(1047, 0.24, 0.4, "triangle");
      case "loss": tone(392, 0, 0.2, "triangle"); return tone(196, 0.18, 0.5, "triangle", 0.1, 150);
      case "fall": return tone(300, 0, 0.35, "sine", 0.1, 120);
    }
  } catch {
    /* audio unavailable: stay silent */
  }
}
