/* The lookout's sound (Lookout.tsx), off until it's asked for: the crowd
   below is singing, and from up on the rock you hear it the way you would.
   The song is the film's own recording of the Internationale
   (public/worldview/audio/anthem.m4a, streamed only once the sound is
   turned on), heard from far off: its top and bottom taken away by the
   distance, an open-air echo round it, and a little to the right, where the
   crowd is. The wind carries it: it comes nearer and clearer as a gust
   comes, as the scarf whips, and drifts back as it drops. GUST is how much
   the scarf and the coat move, frame to frame, through the drawing's loop
   (measured from public/worldview/lookout.mp4), read at the moment the
   drawing is at. Under the song, only a soft breath of the wind itself.

   Going through a mark, the song comes close as the red spreads: the
   distance falls away and you're in the crowd.

   It sounds only while the drawing is on screen and the tab is in front;
   otherwise it fades out, and the song and the audio stop. */

const SONG = "/worldview/audio/anthem.m4a";
/** seconds in the drawing's loop */
const LOOP = 7.375;
/** the scarf and coat's motion through the loop, twelve a second, 0 (still) to 9 (whipping) */
const GUST = "99987310010000222457643467888654345432111355555321133444678876765332223799997676653000479";
/** the song, heard from the rock: mild, under anything else on the page */
const LEVEL = 0.36;
/** seconds of fade where the recording comes round again (it ends at full voice) */
const SEAM = 2.5;

const gustAt = (t: number) => {
  const x = (((t % LOOP) + LOOP) % LOOP) * 12;
  const i = Math.floor(x);
  const a = Number(GUST[i % GUST.length]) / 9;
  const b = Number(GUST[(i + 1) % GUST.length]) / 9;
  return a + (b - a) * (x - i);
};
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** an open field's echo: a soft tail of noise, dying away over `seconds`, darker as it goes */
function openAir(ctx: AudioContext, seconds: number) {
  const n = Math.round(ctx.sampleRate * seconds);
  const onset = ctx.sampleRate * 0.012;
  const ir = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    let lp = 0;
    for (let i = 0; i < n; i++) {
      const k = i / n;
      // the further into the tail, the more the air has taken its top off
      const smooth = 0.25 + 0.7 * k;
      lp = lp * smooth + (Math.random() * 2 - 1) * (1 - smooth);
      d[i] = lp * Math.pow(1 - k, 2.6) * Math.min(1, i / onset);
    }
  }
  return ir;
}

/** a few seconds of soft, deep noise for the wind's breath, the two ears different */
function breath(ctx: AudioContext) {
  const n = ctx.sampleRate * 6;
  const buf = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    let last = 0;
    for (let i = 0; i < n; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      d[i] = last * 3.5;
    }
    // no click where the loop comes round
    for (let i = 0; i < 4000; i++) {
      const k = i / 4000;
      d[i] *= k;
      d[n - 1 - i] *= k;
    }
  }
  return buf;
}

export class LookoutSound {
  private ctx: AudioContext;
  private song: HTMLAudioElement;
  private master: GainNode;
  /** the song's level: the wind bringing it nearer, the seam, going through */
  private near: GainNode;
  /** the distance, on the song: how much of its top reaches the rock */
  private far: BiquadFilterNode;
  private wet: GainNode;
  private wind: { g: GainNode; f: BiquadFilterNode };
  private timer = 0;
  private stopAt = 0;
  private on = false;
  private audible = false;
  private going = false;

  /** `clock`: where the drawing is in its loop (seconds), or null while it isn't moving */
  constructor(private clock: () => number | null) {
    const ctx = (this.ctx = new AudioContext());
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -12;
    limit.ratio.value = 4;
    this.master.connect(limit).connect(ctx.destination);

    // the song, from far off
    this.song = new Audio(SONG);
    this.song.preload = "auto";
    this.song.loop = true;
    this.song.crossOrigin = "anonymous";
    const low = ctx.createBiquadFilter();
    low.type = "highpass";
    low.frequency.value = 160;
    this.far = ctx.createBiquadFilter();
    this.far.type = "lowpass";
    this.far.frequency.value = 1800;
    this.far.Q.value = 0.5;
    this.near = ctx.createGain();
    this.near.gain.value = 0;
    const where = ctx.createStereoPanner();
    where.pan.value = 0.25;
    ctx.createMediaElementSource(this.song).connect(low).connect(this.far).connect(this.near).connect(where);
    const dry = ctx.createGain();
    dry.gain.value = 0.75;
    where.connect(dry).connect(this.master);
    const echo = ctx.createConvolver();
    echo.buffer = openAir(ctx, 2.8);
    this.wet = ctx.createGain();
    this.wet.gain.value = 0.55;
    where.connect(echo).connect(this.wet).connect(this.master);

    // the wind's breath: soft and low, no whistle
    const s = ctx.createBufferSource();
    s.buffer = breath(ctx);
    s.loop = true;
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 180;
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 600;
    const g = ctx.createGain();
    g.gain.value = 0;
    s.connect(hp).connect(f).connect(g).connect(this.master);
    s.start();
    this.wind = { g, f };
  }

  /** every few hundredths of a second: the song and the wind to the drawing, and the song's seam */
  private tick = () => {
    if (this.going) return;
    const now = this.ctx.currentTime;
    const g = gustAt((this.clock() ?? now) + 0.15);
    const el = this.song;
    const d = el.duration;
    const seam = Number.isFinite(d) && d > SEAM * 3 ? clamp01((d - el.currentTime) / SEAM) * clamp01(el.currentTime / SEAM) : 1;
    // a gust brings it a little nearer and clearer; never far from where it was
    this.near.gain.setTargetAtTime(LEVEL * (0.8 + 0.35 * g) * seam, now, 0.35);
    this.far.frequency.setTargetAtTime(1500 + 1100 * g, now, 0.35);
    this.wind.g.gain.setTargetAtTime(0.02 + 0.05 * g, now, 0.3);
    this.wind.f.frequency.setTargetAtTime(450 + 450 * g, now, 0.3);
  };

  private level() {
    const ctx = this.ctx;
    const up = this.on && this.audible;
    const now = ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(up ? 1 : 0, now, up ? 0.6 : 0.25);
    window.clearTimeout(this.stopAt);
    if (up) {
      void ctx.resume();
      void this.song.play().catch(() => {});
      if (!this.timer) {
        this.tick();
        this.timer = window.setInterval(this.tick, 80);
      }
    } else {
      // once it has faded, the song waits where it was, and the audio stops
      this.stopAt = window.setTimeout(() => {
        window.clearInterval(this.timer);
        this.timer = 0;
        this.song.pause();
        void ctx.suspend();
      }, 1200);
    }
  }

  /** on or off: the visitor's switch (it must first be turned on from a click) */
  set(on: boolean) {
    this.on = on;
    this.level();
  }
  /** whether it could be heard now: the drawing on screen, the tab in front */
  hear(audible: boolean) {
    if (audible === this.audible) return;
    this.audible = audible;
    this.level();
  }

  /** going through: as the red spreads (`ms` long), the distance falls away and the song is close */
  through(ms: number) {
    if (!this.on || !this.audible) return;
    this.going = true;
    const now = this.ctx.currentTime;
    const k = ms / 1000 / 3;
    this.near.gain.setTargetAtTime(LEVEL * 2.2, now, k);
    this.far.frequency.setTargetAtTime(12000, now, k);
    this.wet.gain.setTargetAtTime(0.15, now, k);
    this.wind.g.gain.setTargetAtTime(0, now, k);
  }

  /** back again from the film (the page restored as it was left): far off again */
  back() {
    if (!this.going) return;
    this.going = false;
    this.wet.gain.setTargetAtTime(0.55, this.ctx.currentTime, 0.3);
    this.tick();
  }

  dispose() {
    window.clearInterval(this.timer);
    window.clearTimeout(this.stopAt);
    this.song.pause();
    this.song.removeAttribute("src");
    this.song.load();
    void this.ctx.close();
  }
}
