/* The letter's journey, heard: paper folding, a needle and its thread, keys, an
   error tearing, shoes on a road, a letter going into an iron box. There are no
   recordings: everything's made here from noise and a few plain tones, each time
   a little differently, and goes through one short, open echo. The film (post.ts)
   says what happens and when, so it can't drift from the picture.

   He carries bells, as the mail runners did, and they ring at every step.

   It's heard because the visitor pressed "Seal and send"; the switch on the
   stage turns it off, and that's remembered. */

export type Cue =
  | "lift" | "fold" | "glide" | "stitch" | "hop" | "tap" | "drop" | "key" | "enter" | "rip" | "clear"
  | "step" | "catch" | "skid" | "slot" | "tie" | "done" | "stamp"; // prettier-ignore

const KEY = "contact-sound";
/** how loud it all is: something on the page, not a film in a cinema */
const LEVEL = 0.9;

export class PostSound {
  readonly ctx: BaseAudioContext;
  private live: AudioContext | null;
  private out: GainNode;
  private dry: GainNode;
  private wet: ConvolverNode;
  private noise: AudioBuffer;
  private tear: AudioBuffer;
  private air: GainNode;
  private sleep = 0;
  private going = false;
  private bird = 0;
  on: boolean;

  /** made inside a click, or it isn't allowed to play. `offline`: to be rendered, for a test */
  constructor(offline?: BaseAudioContext) {
    this.live = offline ? null : new AudioContext();
    const ctx = (this.ctx = offline ?? this.live!);
    this.on = offline ? true : PostSound.wanted();
    this.out = ctx.createGain();
    this.out.gain.value = this.on ? LEVEL : 0;
    // so that a few things at once don't add up to a bang
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -14;
    limit.knee.value = 10;
    limit.ratio.value = 6;
    limit.attack.value = 0.002;
    limit.release.value = 0.16;
    this.out.connect(limit).connect(ctx.destination);
    this.dry = ctx.createGain();
    this.dry.connect(this.out);

    const rate = ctx.sampleRate;
    const fill = (seconds: number, channels: number, at: (k: number, i: number) => number) => {
      const n = Math.round(rate * seconds);
      const b = ctx.createBuffer(channels, n, rate);
      for (let c = 0; c < channels; c++) {
        const d = b.getChannelData(c);
        for (let i = 0; i < n; i++) d[i] = at(i / n, i);
      }
      return b;
    };
    const hiss = () => Math.random() * 2 - 1;
    this.noise = fill(1.5, 1, hiss);
    // paper gives way fibre by fibre: a crackle, not a hiss
    let snap = 0;
    this.tear = fill(0.5, 1, () => {
      if (Math.random() < 0.012) snap = 0.4 + Math.random() * 0.6;
      snap *= 0.985;
      return hiss() * (0.16 + snap);
    });
    this.wet = ctx.createConvolver();
    this.wet.buffer = fill(0.9, 2, (k, i) => hiss() * (1 - k) ** 4 * Math.min(1, i / 200));
    const back = ctx.createGain();
    back.gain.value = 0.16;
    this.wet.connect(back).connect(this.out);

    // the open air, while he's out in it
    this.air = ctx.createGain();
    this.air.gain.value = 0;
    const breeze = ctx.createBufferSource();
    breeze.buffer = this.noise;
    breeze.loop = true;
    breeze.playbackRate.value = 0.5;
    const low = ctx.createBiquadFilter();
    low.type = "bandpass";
    low.frequency.value = 420;
    low.Q.value = 0.5;
    breeze.connect(low).connect(this.air).connect(this.out);
    breeze.start();
    if (this.live) document.addEventListener("visibilitychange", this.seen);
  }

  static wanted() {
    try {
      return localStorage.getItem(KEY) !== "off";
    } catch {
      return true;
    }
  }
  /** the visitor's switch */
  set(on: boolean) {
    this.on = on;
    try {
      localStorage.setItem(KEY, on ? "on" : "off");
    } catch {}
    if (on) void this.live?.resume();
    this.out.gain.setTargetAtTime(on ? LEVEL : 0, this.ctx.currentTime, 0.03);
  }
  /** a letter's setting out: call it from the click */
  wake() {
    this.going = true;
    window.clearTimeout(this.sleep);
    if (this.on) void this.live?.resume();
  }
  /** it's got there: what's ringing rings on, and then the audio stops */
  rest() {
    this.going = false;
    this.outside(0);
    window.clearTimeout(this.sleep);
    this.sleep = window.setTimeout(() => void this.live?.suspend(), 5000);
  }
  private seen = () => {
    if (document.hidden) void this.live?.suspend();
    else if (this.on && this.going) void this.live?.resume();
  };
  dispose() {
    window.clearTimeout(this.sleep);
    document.removeEventListener("visibilitychange", this.seen);
    void this.live?.close();
  }

  /** out on the road, or not */
  outside(how: number, at = this.ctx.currentTime) {
    this.air.gain.setTargetAtTime(how * 0.055, at, 0.5);
  }

  // ── what sounds are made of ────────────────────────────────────────────────
  private to(pan: number, echo: number) {
    const p = this.ctx.createStereoPanner();
    p.pan.value = Math.max(-0.8, Math.min(0.8, pan));
    p.connect(this.dry);
    if (echo) {
      const g = this.ctx.createGain();
      g.gain.value = echo;
      p.connect(g).connect(this.wet);
    }
    return p;
  }
  private shape(at: number, gain: number, rise: number, fall: number) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(gain, at + rise);
    g.gain.exponentialRampToValueAtTime(0.0001, at + rise + fall);
    return g;
  }
  /** noise through a filter that moves from one pitch to another */
  private hush(at: number, to: AudioNode, gain: number, rise: number, fall: number, from: number, till: number, q = 1, type: BiquadFilterType = "bandpass", what = this.noise) {
    const s = this.ctx.createBufferSource();
    s.buffer = what;
    s.loop = what === this.noise;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(from, at);
    f.frequency.exponentialRampToValueAtTime(till, at + rise + fall);
    s.connect(f).connect(this.shape(at, gain, rise, fall)).connect(to);
    s.start(at, Math.random() * (what.duration - (s.loop ? 0 : Math.min(what.duration, rise + fall))));
    s.stop(at + rise + fall + 0.02);
  }
  private tone(at: number, to: AudioNode, gain: number, fall: number, from: number, till = from, rise = 0.003, type: OscillatorType = "sine") {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(from, at);
    if (till !== from) o.frequency.exponentialRampToValueAtTime(till, at + rise + fall * 0.6);
    o.connect(this.shape(at, gain, rise, fall)).connect(to);
    o.start(at);
    o.stop(at + rise + fall + 0.02);
  }
  /** a wooden bar, struck softly */
  private bar(at: number, to: AudioNode, gain: number, hz: number) {
    this.tone(at, to, gain, 0.9, hz);
    this.tone(at, to, gain * 0.28, 0.25, hz * 3.93);
    this.tone(at, to, gain * 0.08, 0.08, hz * 9.2);
  }

  /** something's happened. how: 0–1, how much of it; pan: -1 left, 1 right */
  cue(what: Cue, how = 1, pan = 0, at = this.ctx.currentTime) {
    if (this.live && !this.on) return;
    const r = (a: number, b: number) => a + Math.random() * (b - a);
    const n = this.to(pan, { step: 0.25, key: 0.1, enter: 0.1, clear: 0.9, done: 1, slot: 0.9, stamp: 0.6, drop: 0.5 }[what as string] ?? 0.35);
    switch (what) {
      case "lift":
        for (let i = 0; i < 5; i++) this.hush(at + i * 0.045 + r(0, 0.02), n, r(0.2, 0.36), 0.008, r(0.05, 0.1), r(2600, 4200), r(1800, 3000), 0.8);
        break;
      case "fold":
        this.hush(at, n, 0.24 * how, 0.07, 0.08, 1700, 4200, 0.8);
        this.hush(at + 0.09, n, 0.6 * how, 0.002, 0.05, 3600, 2200, 0.7);
        this.tone(at + 0.09, n, 0.12 * how, 0.05, 240, 150);
        break;
      case "glide":
        this.hush(at, n, 0.24 * how, 0.35, 0.55, 420, 1250, 0.7);
        break;
      case "stitch":
        // the point goes in, then the thread comes through after it
        this.tone(at, n, 0.2, 0.035, 900, 420);
        this.hush(at + 0.02, n, 0.36, 0.09, 0.12, 1500, r(4600, 5600), 3.2);
        break;
      case "hop":
        this.hush(at, n, 0.3 * how, 0.12, 0.34, 600, 2100, 0.9);
        for (let i = 0; i < 4; i++) this.hush(at + 0.1 + i * 0.085, n, 0.14 * how, 0.012, 0.04, 2400, 1800, 1.2);
        break;
      case "tap":
        this.hush(at, n, 0.2 * how, 0.002, 0.05, 2000, 1100, 0.9);
        this.tone(at, n, 0.12 * how, 0.06, 260, 170);
        break;
      case "drop":
        // a plank on a plank
        this.tone(at, n, 0.3 * how, 0.11, r(150, 190), 82);
        this.tone(at, n, 0.13 * how, 0.05, r(420, 520), 300, 0.002, "triangle");
        this.hush(at, n, 0.22 * how, 0.002, 0.05, 900, 380, 0.7);
        break;
      case "key":
      case "enter": {
        const big = what === "enter" ? 1.5 : 1;
        this.hush(at, n, 0.27 * big * how, 0.001, 0.016, r(3000, 4400), 2400, 1.4);
        this.tone(at + 0.004, n, 0.13 * big * how, 0.03 * big, r(210, 270) / big, 150 / big);
        this.hush(at + 0.05 * big, n, 0.08 * how, 0.001, 0.012, r(4200, 5200), 3600, 1.6);
        break;
      }
      case "rip":
        this.hush(at, n, 0.8, 0.012, 0.3, 1500, 4200, 0.6, "bandpass", this.tear);
        this.hush(at, n, 0.3, 0.002, 0.07, 900, 500, 0.7);
        break;
      case "clear":
        this.bar(at, n, 0.13, 659.3);
        this.bar(at + 0.11, n, 0.14, 987.8);
        break;
      case "step": {
        // a leather sole on an earth road, and the bells he carries
        this.tone(at, n, 0.3 * how, 0.075, r(118, 138), 58);
        this.hush(at, n, 0.2 * how, 0.002, 0.06, r(1200, 1700), 700, 0.7);
        this.hush(at + 0.045, n, 0.07 * how, 0.01, 0.06, 2600, 3400, 0.8);
        for (let i = 0; i < 6; i++) {
          const w = at + 0.01 + i * 0.017 + r(0, 0.012);
          const hz = [3520, 4186, 4699, 5274, 6272, 7040][Math.floor(r(0, 6))] * r(0.99, 1.01);
          this.tone(w, n, r(0.026, 0.052) * how, r(0.1, 0.22), hz, hz, 0.001);
        }
        break;
      }
      case "catch":
        this.hush(at, n, 0.36, 0.003, 0.09, 1300, 500, 0.6);
        this.tone(at, n, 0.3, 0.09, 170, 90);
        this.tone(at + 0.12, n, 0.07, 0.03, 1900, 1500); // and the buckle
        break;
      case "skid":
        this.hush(at, n, 0.24, 0.05, 0.42, 1500, 620, 0.6, "bandpass", this.noise);
        this.hush(at + 0.02, n, 0.2, 0.03, 0.36, 2600, 1300, 0.7, "bandpass", this.tear);
        break;
      case "slot":
        // the flap, the letter on the others in the bottom, and the iron ringing
        this.hush(at, n, 0.34, 0.001, 0.03, 2800, 1500, 1);
        for (const [hz, g, d] of [[523, 0.1, 0.5], [811, 0.075, 0.38], [1370, 0.05, 0.26], [2210, 0.03, 0.16]]) this.tone(at, n, g, d, hz * r(0.995, 1.005));
        this.tone(at + 0.13, n, 0.46, 0.16, 128, 66);
        this.hush(at + 0.13, n, 0.16, 0.003, 0.08, 700, 300, 0.7);
        break;
      case "tie":
        this.hush(at, n, 0.3, 0.3, 0.24, 1300, 4300, 3);
        break;
      case "done":
        // the last pull, and three bars going up
        this.hush(at, n, 0.16, 0.02, 0.07, 2600, 5200, 2.4);
        [523.3, 659.3, 784, 1046.5].forEach((hz, i) => this.bar(at + 0.06 + i * 0.095, n, 0.15 - i * 0.012, hz));
        break;
      case "stamp":
        this.tone(at, n, 0.75, 0.16, 150, 52);
        this.hush(at, n, 0.4, 0.001, 0.05, 1300, 420, 0.6);
        this.hush(at + 0.14, n, 0.09, 0.01, 0.06, 2400, 3300, 0.9);
        break;
    }
    // now and then, on the road, one of the birds on the wire
    if (what === "step" && ++this.bird % 4 === 1) {
      const far = this.to(r(-0.7, 0.7), 0.8);
      const hz = r(2700, 3300);
      for (let i = 0, k = Math.floor(r(2, 4.9)); i < k; i++) this.tone(at + 0.17 + i * 0.105, far, 0.016, 0.06, hz * 1.22, hz * r(0.9, 1), 0.012);
    }
  }
}
