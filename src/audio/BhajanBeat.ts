/**
 * BhajanBeat — an original "rock bhajan" groove generated live with the Web Audio API.
 * No audio files: dholak (keherwa taal), manjeera, tanpura drone, harmonium chords +
 * melody, and a Gen Z layer of 808 kick, claps, hats and sub bass.
 *
 * Key of D (Sa = D). The melody is an original composition in Bilawal (major) thaat.
 */
export interface AudioFrame { level: number; bass: number; beat: number; playing: boolean }

type Chord = number[]; // semitones from D

const SA = 146.83; // D3
const hz = (semi: number, base = SA) => base * Math.pow(2, semi / 12);

const CHORDS: Record<string, Chord> = {
  D: [0, 4, 7],
  G: [5, 9, 12],
  A: [7, 11, 14],
  Bm: [9, 12, 16],
};
const PROGRESSION = ['D', 'G', 'A', 'D', 'D', 'G', 'A', 'D'];
const BASS_ROOTS: Record<string, number> = { D: 0, G: 5, A: 7, Bm: 9 };

// [semitone from D4 | null rest, length in eighths] — 8 bars of 8 eighths
const MELODY: Array<[number | null, number]> = [
  [0, 2], [2, 1], [4, 1], [7, 2], [4, 2],
  [5, 1], [4, 1], [2, 2], [0, 4],
  [7, 2], [9, 1], [7, 1], [5, 2], [4, 2],
  [2, 2], [4, 1], [2, 1], [0, 4],
  [12, 2], [11, 1], [9, 1], [7, 2], [9, 2],
  [7, 1], [5, 1], [4, 2], [2, 2], [4, 2],
  [7, 3], [4, 1], [2, 2], [-1, 2],
  [0, 6], [null, 2],
];

// keherwa bols on 8 eighths: Dha Ge Na Ti Na Ka Dhi Na
const KEHERWA: Array<'dha' | 'ge' | 'na' | 'ti' | 'ka' | 'dhi'> = ['dha', 'ge', 'na', 'ti', 'na', 'ka', 'dhi', 'na'];

export class BhajanBeat {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private musicBus!: GainNode;
  private reverbSend!: GainNode;
  private analyser!: AnalyserNode;
  private noise!: AudioBuffer;
  private freq = new Uint8Array(64);

  private bpm = 100;
  private step = 0; // 16th index within the song
  private nextTime = 0;
  private timer: number | null = null;
  private kickTimes: number[] = [];
  private melodyEvents: Array<{ bar: number; eighth: number; semi: number; len: number }> = [];
  private lastMelodySemi = 0;
  private volume = 0.7;
  private _playing = false;
  private songBar = 0;

  get playing() {
    return this._playing;
  }

  constructor() {
    // Pre-compute melody start positions (in eighths) once
    let pos = 0;
    MELODY.forEach(([semi, len]) => {
      if (semi !== null) this.melodyEvents.push({ bar: Math.floor(pos / 8), eighth: pos % 8, semi, len });
      pos += len;
    });
  }

  private init() {
    if (this.ctx) return;
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    this.ctx = ctx;

    this.master = ctx.createGain();
    this.master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 12;
    comp.ratio.value = 3.5;
    comp.attack.value = 0.006;
    comp.release.value = 0.2;
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 128;
    this.analyser.smoothingTimeConstant = 0.72;

    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = 0.9;
    this.musicBus.connect(comp);
    comp.connect(this.master);
    this.master.connect(this.analyser);
    this.analyser.connect(ctx.destination);

    // Reverb (generated impulse) — gives the open-air "lawn" ambience
    const convolver = ctx.createConvolver();
    convolver.buffer = this.makeImpulse(2.4, 2.8);
    this.reverbSend = ctx.createGain();
    this.reverbSend.gain.value = 0.28;
    this.reverbSend.connect(convolver);
    convolver.connect(this.musicBus);

    // White noise buffer for percussion
    const len = ctx.sampleRate * 1.5;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  private makeImpulse(seconds: number, decay: number) {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  async start() {
    this.init();
    const ctx = this.ctx!;
    if (ctx.state === 'suspended') await ctx.resume();
    if (this._playing) return;
    this._playing = true;
    const now = ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(this.master.gain.value, now);
    this.master.gain.linearRampToValueAtTime(this.volume, now + 1.6);
    this.nextTime = now + 0.08;
    if (this.timer === null) this.timer = window.setInterval(this.scheduler, 25);
  }

  stop() {
    if (!this.ctx || !this._playing) return;
    this._playing = false;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(this.master.gain.value, now);
    this.master.gain.linearRampToValueAtTime(0, now + 0.8);
    window.setTimeout(() => {
      if (!this._playing && this.timer !== null) {
        clearInterval(this.timer);
        this.timer = null;
        ctx.suspend();
      }
    }, 900);
  }

  setVolume(v: number) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.ctx && this._playing) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(this.volume, now, 0.08);
    }
  }

  getVolume() {
    return this.volume;
  }

  /** Called every animation frame by the 3D scene for audio-reactive visuals */
  getFrame = (): AudioFrame => {
    if (!this.ctx || !this._playing) return { level: 0, bass: 0, beat: 0, playing: false };
    this.analyser.getByteFrequencyData(this.freq);
    let bass = 0;
    for (let i = 1; i < 5; i++) bass += this.freq[i];
    bass /= 4 * 255;
    let level = 0;
    for (let i = 0; i < 40; i++) level += this.freq[i];
    level /= 40 * 255;
    const now = this.ctx.currentTime;
    let last = -10;
    for (let i = this.kickTimes.length - 1; i >= 0; i--) {
      if (this.kickTimes[i] <= now) {
        last = this.kickTimes[i];
        break;
      }
    }
    if (this.kickTimes.length > 32) this.kickTimes.splice(0, this.kickTimes.length - 32);
    const beat = Math.exp(-(now - last) * 7);
    return { level: Math.min(1, level * 1.6), bass, beat, playing: true };
  };

  dispose() {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    this.ctx?.close();
    this.ctx = null;
  }

  /* ---------------------------------------------------------------- */
  /* Sequencer                                                         */
  /* ---------------------------------------------------------------- */

  private scheduler = () => {
    const ctx = this.ctx;
    if (!ctx) return;
    const sixteenth = 60 / this.bpm / 4;
    while (this.nextTime < ctx.currentTime + 0.14) {
      this.playStep(this.step, this.nextTime, sixteenth);
      // slight swing on the off 16ths for a human groove
      const swing = this.step % 2 === 0 ? 1.08 : 0.92;
      this.nextTime += sixteenth * swing;
      this.step++;
      if (this.step % 16 === 0) {
        this.songBar++;
        // after the first pass, loop the groove sections (skip intro)
        if (this.songBar >= 28) this.songBar = 4;
      }
    }
  };

  /**
   * Song form (bars):
   *  0-3   intro      — drone, harmonium, manjeera
   *  4-11  groove A   — dholak + 808 + bass + melody
   *  12-19 groove B   — + hats, lead layer an octave up ("the drop")
   *  20-23 breakdown  — drone, dholak, pad
   *  24-27 groove A'  — back in, then loop to 4
   */
  private playStep(step: number, t: number, s16: number) {
    const bar = this.songBar;
    const st = step % 16;
    const eighth = st / 2;
    const chordName = PROGRESSION[bar % 8];
    const chord = CHORDS[chordName];
    const section = bar < 4 ? 'intro' : bar < 12 ? 'A' : bar < 20 ? 'B' : bar < 24 ? 'break' : 'A';
    const barLen = s16 * 16;

    // Tanpura drone: Pa Sa' Sa' Sa on the four beats
    if (st % 4 === 0) {
      const pluck = [-5, 0, 0, -12][st / 4];
      this.tanpura(t, hz(pluck), 2.6);
    }

    // Harmonium chord pad at bar start
    if (st === 0) this.harmoniumChord(t, chord, barLen * 0.98, section === 'B' ? 0.05 : 0.065);

    // Manjeera: open "ching" on 2 & 4, closed "chak" on offbeats in grooves
    if (st === 4 || st === 12) this.manjeera(t, true);
    if (section !== 'intro' && (st === 2 || st === 6 || st === 10 || st === 14)) this.manjeera(t, false);

    if (section === 'intro') {
      if (bar === 3 && st >= 8 && st % 2 === 0) this.dholak(t, st >= 12 ? 'dha' : 'na', 0.6 + st * 0.03);
      if (st === 0 || st === 8) this.melodyNoteForIntro(t, bar, st, s16);
      return;
    }

    // Dholak keherwa on eighths (+ a roll in the last bar of a section)
    const isFillBar = bar === 11 || bar === 19 || bar === 23 || bar === 27;
    if (isFillBar && st >= 8) {
      this.dholak(t, st % 2 ? 'na' : 'dha', 0.55 + (st - 8) * 0.06);
    } else if (st % 2 === 0) {
      this.dholak(t, KEHERWA[eighth], 1);
    }

    if (section !== 'break') {
      // 808 kick: 1, "and of 2", 3
      if (st === 0 || st === 6 || st === 8 || (section === 'B' && st === 11)) this.kick(t);
      // claps on 2 & 4
      if (st === 4 || st === 12) this.clap(t);
      // sub bass following roots, syncopated
      const root = BASS_ROOTS[chordName] - 12;
      if (st === 0) this.bass(t, root, s16 * 5);
      if (st === 6) this.bass(t, root, s16 * 2);
      if (st === 10) this.bass(t, root + 7, s16 * 3);
      if (st === 14) this.bass(t, root + 12, s16 * 1.5);
      if (section === 'B') this.hat(t, st % 4 === 2 ? 0.09 : 0.045);
    } else if (st === 0) {
      this.chantPad(t, chord, barLen);
    }

    // Melody (groove sections)
    if (section === 'A' || section === 'B') {
      const mBar = (bar - 4) % 8;
      if (st % 2 === 0) {
        const ev = this.melodyEvents.find((e) => e.bar === mBar && e.eighth === eighth);
        if (ev) {
          const dur = ev.len * s16 * 2;
          this.reed(t, hz(ev.semi, SA * 2), dur, this.lastMelodySemi, ev.semi);
          if (section === 'B') this.lead(t, hz(ev.semi, SA * 4), dur);
          this.lastMelodySemi = ev.semi;
        }
      }
    }
  }

  private melodyNoteForIntro(t: number, bar: number, st: number, s16: number) {
    // gentle alaap-like notes over the drone
    const phrase: Array<[number, number | null]> = [[7, 4], [4, 9], [5, 2], [0, null]];
    const note = phrase[bar]?.[st === 0 ? 0 : 1];
    if (typeof note === 'number') this.reed(t, hz(note, SA * 2), s16 * 7, note, note, 0.6);
  }

  /* ---------------------------------------------------------------- */
  /* Instruments                                                       */
  /* ---------------------------------------------------------------- */

  private env(g: GainNode, t: number, peak: number, attack: number, decay: number) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }

  private noiseSource(t: number, dur: number) {
    const src = this.ctx!.createBufferSource();
    src.buffer = this.noise;
    src.start(t, Math.random() * 0.8, dur + 0.05);
    return src;
  }

  private tanpura(t: number, f: number, dur: number) {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2600, t);
    lp.frequency.exponentialRampToValueAtTime(700, t + dur);
    lp.Q.value = 4; // "jawari" buzz
    [0, 7].forEach((det) => {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.detune.value = det;
      o.connect(lp);
      o.start(t);
      o.stop(t + dur + 0.1);
    });
    lp.connect(g);
    this.env(g, t, 0.035, 0.02, dur);
    g.connect(this.musicBus);
    g.connect(this.reverbSend);
  }

  private harmoniumChord(t: number, chord: Chord, dur: number, vol: number) {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1500;
    const trem = ctx.createOscillator();
    const tremGain = ctx.createGain();
    trem.frequency.value = 4.2;
    tremGain.gain.value = vol * 0.18;
    trem.connect(tremGain);
    tremGain.connect(g.gain);
    chord.forEach((semi) => {
      ['sawtooth', 'square'].forEach((type, k) => {
        const o = ctx.createOscillator();
        o.type = type as OscillatorType;
        o.frequency.value = hz(semi);
        o.detune.value = k ? 6 : -6;
        o.connect(lp);
        o.start(t);
        o.stop(t + dur + 0.3);
      });
    });
    lp.connect(g);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.12);
    g.gain.setValueAtTime(vol, t + dur - 0.1);
    g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.25);
    trem.start(t);
    trem.stop(t + dur + 0.3);
    g.connect(this.musicBus);
    g.connect(this.reverbSend);
  }

  private chantPad(t: number, chord: Chord, dur: number) {
    // breathy "aaa" vowel pad (formant filtered saw)
    const ctx = this.ctx!;
    const g = ctx.createGain();
    const f1 = ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.frequency.value = 760;
    f1.Q.value = 6;
    const f2 = ctx.createBiquadFilter();
    f2.type = 'bandpass';
    f2.frequency.value = 1200;
    f2.Q.value = 8;
    chord.forEach((semi) => {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = hz(semi);
      o.connect(f1);
      o.connect(f2);
      o.start(t);
      o.stop(t + dur + 0.6);
    });
    f1.connect(g);
    f2.connect(g);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.18, t + 0.5);
    g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.5);
    g.connect(this.musicBus);
    g.connect(this.reverbSend);
  }

  /** Harmonium-like reed lead with meend (glide) & vibrato */
  private reed(t: number, f: number, dur: number, fromSemi: number, toSemi: number, vol = 1) {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2400;
    lp.Q.value = 1.2;
    const vib = ctx.createOscillator();
    const vibGain = ctx.createGain();
    vib.frequency.value = 5.4;
    vibGain.gain.setValueAtTime(0, t);
    vibGain.gain.linearRampToValueAtTime(f * 0.006, t + Math.min(0.25, dur * 0.6));
    vib.connect(vibGain);
    const startF = f * Math.pow(2, (fromSemi - toSemi) / 12);
    ['sawtooth', 'square'].forEach((type, k) => {
      const o = ctx.createOscillator();
      o.type = type as OscillatorType;
      o.frequency.setValueAtTime(fromSemi !== toSemi ? startF : f, t);
      o.frequency.exponentialRampToValueAtTime(f, t + 0.07);
      o.detune.value = k ? 4 : -4;
      vibGain.connect(o.frequency);
      o.connect(lp);
      o.start(t);
      o.stop(t + dur + 0.2);
    });
    lp.connect(g);
    const peak = 0.07 * vol;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.03);
    g.gain.setValueAtTime(peak * 0.85, Math.max(t + 0.04, t + dur - 0.06));
    g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.12);
    vib.start(t);
    vib.stop(t + dur + 0.2);
    g.connect(this.musicBus);
    g.connect(this.reverbSend);
  }

  /** Bright synth layer for the drop */
  private lead(t: number, f: number, dur: number) {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(5000, t);
    lp.frequency.exponentialRampToValueAtTime(1800, t + dur);
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = f;
    const o2 = ctx.createOscillator();
    o2.type = 'sawtooth';
    o2.frequency.value = f * 1.003;
    o.connect(lp);
    o2.connect(lp);
    lp.connect(g);
    this.env(g, t, 0.03, 0.01, dur + 0.1);
    o.start(t);
    o2.start(t);
    o.stop(t + dur + 0.2);
    o2.stop(t + dur + 0.2);
    g.connect(this.musicBus);
    g.connect(this.reverbSend);
  }

  private bass(t: number, semi: number, dur: number) {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 420;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = hz(semi);
    const o2 = ctx.createOscillator();
    o2.type = 'triangle';
    o2.frequency.value = hz(semi);
    o.connect(lp);
    o2.connect(lp);
    lp.connect(g);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.22, t + 0.012);
    g.gain.setValueAtTime(0.2, t + dur * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.start(t);
    o2.start(t);
    o.stop(t + dur + 0.05);
    o2.stop(t + dur + 0.05);
    g.connect(this.musicBus);
  }

  private kick(t: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(155, t);
    o.frequency.exponentialRampToValueAtTime(46, t + 0.13);
    this.env(g, t, 0.55, 0.004, 0.42);
    o.connect(g);
    g.connect(this.musicBus);
    o.start(t);
    o.stop(t + 0.5);
    this.kickTimes.push(t);
  }

  private clap(t: number) {
    const ctx = this.ctx!;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1500;
    bp.Q.value = 0.9;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    [0, 0.011, 0.022].forEach((o) => {
      g.gain.setValueAtTime(0.26, t + o);
      g.gain.exponentialRampToValueAtTime(0.04, t + o + 0.009);
    });
    g.gain.setValueAtTime(0.2, t + 0.032);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    const n = this.noiseSource(t, 0.25);
    n.connect(bp);
    bp.connect(g);
    g.connect(this.musicBus);
    g.connect(this.reverbSend);
  }

  private hat(t: number, vol: number) {
    const ctx = this.ctx!;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 8000;
    const g = ctx.createGain();
    this.env(g, t, vol, 0.002, 0.045);
    const n = this.noiseSource(t, 0.08);
    n.connect(hp);
    hp.connect(g);
    g.connect(this.musicBus);
  }

  private manjeera(t: number, open: boolean) {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 6200;
    bp.Q.value = 2.5;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 3200;
    [3135, 4410, 5320].forEach((f) => {
      const o = ctx.createOscillator();
      o.type = 'square';
      o.frequency.value = f;
      o.connect(bp);
      o.start(t);
      o.stop(t + (open ? 0.6 : 0.08));
    });
    bp.connect(hp);
    hp.connect(g);
    this.env(g, t, open ? 0.05 : 0.025, 0.002, open ? 0.5 : 0.05);
    g.connect(this.musicBus);
    if (open) g.connect(this.reverbSend);
  }

  private dholak(t: number, bol: string, vel: number) {
    const ctx = this.ctx!;
    const bassy = bol === 'dha' || bol === 'ge' || bol === 'dhi';
    const treble = bol !== 'ge';
    if (bassy) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(190, t);
      o.frequency.exponentialRampToValueAtTime(92, t + 0.18);
      this.env(g, t, 0.34 * vel, 0.003, 0.3);
      o.connect(g);
      g.connect(this.musicBus);
      o.start(t);
      o.stop(t + 0.4);
    }
    if (treble) {
      const soft = bol === 'ti' || bol === 'ka';
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(bol === 'ka' ? 380 : 560, t);
      o.frequency.exponentialRampToValueAtTime(bol === 'ka' ? 300 : 480, t + 0.08);
      this.env(g, t, (soft ? 0.08 : 0.16) * vel, 0.002, 0.11);
      o.connect(g);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 2600;
      bp.Q.value = 1.4;
      const ng = ctx.createGain();
      this.env(ng, t, (soft ? 0.05 : 0.1) * vel, 0.001, 0.05);
      const n = this.noiseSource(t, 0.08);
      n.connect(bp);
      bp.connect(ng);
      g.connect(this.musicBus);
      ng.connect(this.musicBus);
      o.start(t);
      o.stop(t + 0.2);
    }
  }
}
