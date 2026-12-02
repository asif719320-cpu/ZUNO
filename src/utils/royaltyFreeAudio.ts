export type MusicCategory =
  | 'All'
  | 'Trending'
  | 'Beats'
  | 'Chill'
  | 'Synth'
  | 'Desi Vibe'
  | 'Upbeat';

export type SynthPattern =
  | 'phonk'
  | 'lofi'
  | 'synth'
  | 'desi'
  | 'pop'
  | 'trap'
  | 'guitar'
  | 'ambient';

export interface RoyaltyFreeTrack {
  id: string;
  title: string;
  artist: string;
  category: Exclude<MusicCategory, 'All'>;
  durationLabel: string;
  bpm: number;
  rootMidi: number;
  scale: number[];
  pattern: SynthPattern;
  accentColor: string;
}

export const MUSIC_CATEGORIES: MusicCategory[] = [
  'All',
  'Trending',
  'Beats',
  'Chill',
  'Synth',
  'Desi Vibe',
  'Upbeat',
];

export const ROYALTY_FREE_TRACKS: RoyaltyFreeTrack[] = [
  {
    id: 'rf-neon-pulse',
    title: 'Neon Pulse',
    artist: 'Royalty-Free · No Copyright',
    category: 'Trending',
    durationLabel: '0:30',
    bpm: 118,
    rootMidi: 48,
    scale: [0, 3, 5, 7, 10, 12],
    pattern: 'synth',
    accentColor: '#00E5FF',
  },
  {
    id: 'rf-lahore-nights',
    title: 'Lahore Midnight',
    artist: 'Royalty-Free · No Copyright',
    category: 'Desi Vibe',
    durationLabel: '0:45',
    bpm: 96,
    rootMidi: 50,
    scale: [0, 2, 3, 7, 8, 12],
    pattern: 'desi',
    accentColor: '#F59E0B',
  },
  {
    id: 'rf-cyber-phonk',
    title: 'Cyber Drift',
    artist: 'Royalty-Free · No Copyright',
    category: 'Beats',
    durationLabel: '0:30',
    bpm: 132,
    rootMidi: 43,
    scale: [0, 1, 5, 7, 8, 12],
    pattern: 'phonk',
    accentColor: '#EC4899',
  },
  {
    id: 'rf-midnight-lofi',
    title: 'Midnight Lo-Fi',
    artist: 'Royalty-Free · No Copyright',
    category: 'Chill',
    durationLabel: '1:00',
    bpm: 78,
    rootMidi: 53,
    scale: [0, 3, 5, 7, 10, 12],
    pattern: 'lofi',
    accentColor: '#8B5CF6',
  },
  {
    id: 'rf-starlight-pop',
    title: 'Starlight Bounce',
    artist: 'Royalty-Free · No Copyright',
    category: 'Upbeat',
    durationLabel: '0:30',
    bpm: 122,
    rootMidi: 55,
    scale: [0, 2, 4, 7, 9, 12],
    pattern: 'pop',
    accentColor: '#38BDF8',
  },
  {
    id: 'rf-sufi-drift',
    title: 'Velvet Caravan',
    artist: 'Royalty-Free · No Copyright',
    category: 'Desi Vibe',
    durationLabel: '0:45',
    bpm: 92,
    rootMidi: 48,
    scale: [0, 1, 4, 5, 7, 10],
    pattern: 'desi',
    accentColor: '#F97316',
  },
  {
    id: 'rf-turbo-trap',
    title: 'Turbo Bass 808',
    artist: 'Royalty-Free · No Copyright',
    category: 'Beats',
    durationLabel: '0:30',
    bpm: 140,
    rootMidi: 45,
    scale: [0, 3, 7, 8, 10, 12],
    pattern: 'trap',
    accentColor: '#22D3EE',
  },
  {
    id: 'rf-sunset-guitar',
    title: 'Sunset Pluck',
    artist: 'Royalty-Free · No Copyright',
    category: 'Chill',
    durationLabel: '0:45',
    bpm: 88,
    rootMidi: 52,
    scale: [0, 2, 4, 7, 9, 12],
    pattern: 'guitar',
    accentColor: '#FBBF24',
  },
  {
    id: 'rf-cosmic-arp',
    title: 'Cosmic Arpwave',
    artist: 'Royalty-Free · No Copyright',
    category: 'Synth',
    durationLabel: '0:40',
    bpm: 114,
    rootMidi: 48,
    scale: [0, 2, 5, 7, 9, 12],
    pattern: 'synth',
    accentColor: '#A78BFA',
  },
  {
    id: 'rf-street-bounce',
    title: 'Street Groove',
    artist: 'Royalty-Free · No Copyright',
    category: 'Trending',
    durationLabel: '0:30',
    bpm: 108,
    rootMidi: 46,
    scale: [0, 3, 5, 7, 10, 12],
    pattern: 'trap',
    accentColor: '#34D399',
  },
  {
    id: 'rf-ocean-ambient',
    title: 'Ocean Breeze',
    artist: 'Royalty-Free · No Copyright',
    category: 'Chill',
    durationLabel: '1:00',
    bpm: 72,
    rootMidi: 50,
    scale: [0, 2, 4, 7, 9, 12],
    pattern: 'ambient',
    accentColor: '#60A5FA',
  },
  {
    id: 'rf-electric-rush',
    title: 'Electric Rush',
    artist: 'Royalty-Free · No Copyright',
    category: 'Upbeat',
    durationLabel: '0:30',
    bpm: 126,
    rootMidi: 50,
    scale: [0, 3, 5, 7, 10, 12],
    pattern: 'pop',
    accentColor: '#00E5FF',
  },
  {
    id: 'rf-golden-hour',
    title: 'Golden Acoustic',
    artist: 'Royalty-Free · No Copyright',
    category: 'Trending',
    durationLabel: '0:45',
    bpm: 94,
    rootMidi: 55,
    scale: [0, 2, 4, 7, 11, 12],
    pattern: 'guitar',
    accentColor: '#F59E0B',
  },
  {
    id: 'rf-club-horizon',
    title: 'Club Horizon',
    artist: 'Royalty-Free · No Copyright',
    category: 'Beats',
    durationLabel: '0:30',
    bpm: 124,
    rootMidi: 45,
    scale: [0, 3, 7, 10, 12],
    pattern: 'phonk',
    accentColor: '#C084FC',
  },
  {
    id: 'rf-rainy-cafe',
    title: 'Rainy Window',
    artist: 'Royalty-Free · No Copyright',
    category: 'Chill',
    durationLabel: '0:50',
    bpm: 76,
    rootMidi: 48,
    scale: [0, 3, 5, 7, 10, 12],
    pattern: 'lofi',
    accentColor: '#94A3B8',
  },
  {
    id: 'rf-desert-mirage',
    title: 'Royal Mirage',
    artist: 'Royalty-Free · No Copyright',
    category: 'Desi Vibe',
    durationLabel: '0:40',
    bpm: 100,
    rootMidi: 50,
    scale: [0, 1, 4, 5, 7, 8, 12],
    pattern: 'desi',
    accentColor: '#FB7185',
  },
  {
    id: 'rf-skyline-groove',
    title: 'Skyline Drive',
    artist: 'Royalty-Free · No Copyright',
    category: 'Synth',
    durationLabel: '0:35',
    bpm: 112,
    rootMidi: 52,
    scale: [0, 3, 5, 7, 10, 12],
    pattern: 'synth',
    accentColor: '#2DD4BF',
  },
  {
    id: 'rf-party-spark',
    title: 'Festival Spark',
    artist: 'Royalty-Free · No Copyright',
    category: 'Upbeat',
    durationLabel: '0:30',
    bpm: 128,
    rootMidi: 53,
    scale: [0, 2, 4, 7, 9, 12],
    pattern: 'pop',
    accentColor: '#F472B6',
  },
];

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

class RoyaltyFreeAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private timerId: number | null = null;
  private activeTrackId: string | null = null;
  private stepIndex = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtor) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtor();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.28;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType,
    volume: number,
    when: number
  ) {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, when);

    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.001, volume), when + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + durationSec);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(when);
    osc.stop(when + durationSec + 0.02);
  }

  private playKick(when: number) {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(135, when);
    osc.frequency.exponentialRampToValueAtTime(42, when + 0.14);

    gain.gain.setValueAtTime(0.75, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + 0.16);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(when);
    osc.stop(when + 0.18);
  }

  private playHiHat(when: number, level = 0.16) {
    if (!this.ctx || !this.masterGain) return;
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.045);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(6500, when);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(level, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + 0.04);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(when);
    noise.stop(when + 0.045);
  }

  start(trackId: string, volume = 0.28) {
    const track = ROYALTY_FREE_TRACKS.find((t) => t.id === trackId);
    if (!track) {
      this.stop();
      return;
    }
    if (this.activeTrackId === trackId && this.timerId !== null) {
      this.setVolume(volume);
      return;
    }

    this.stop();
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.setVolume(volume);
    this.activeTrackId = trackId;
    this.stepIndex = 0;

    const stepMs = Math.max(95, Math.round((60 / track.bpm / 2) * 1000));

    const triggerStep = () => {
      if (!this.ctx) return;
      const now = this.ctx.currentTime + 0.02;
      const step = this.stepIndex % 16;
      const scaleLen = track.scale.length;

      // Kick drum pattern
      if (track.pattern === 'ambient') {
        if (step === 0 || step === 8) this.playKick(now);
      } else if (track.pattern === 'trap' || track.pattern === 'phonk') {
        if (step === 0 || step === 3 || step === 6 || step === 10 || step === 12) {
          this.playKick(now);
        }
      } else if (track.pattern === 'desi') {
        if (step === 0 || step === 3 || step === 8 || step === 11) {
          this.playKick(now);
        }
      } else {
        if (step % 4 === 0) this.playKick(now);
      }

      // Snare / Hi-hat groove
      if (track.pattern !== 'ambient') {
        if (step % 2 === 1) this.playHiHat(now, 0.14);
        if (step === 4 || step === 12) {
          this.playHiHat(now, 0.34);
          this.playTone(195, 0.08, 'triangle', 0.18, now);
        }
      }

      // Warm bassline
      if (step === 0 || step === 4 || step === 8 || step === 12) {
        const bassDegree = track.scale[(Math.floor(step / 4) * 2) % scaleLen];
        this.playTone(
          midiToFreq(track.rootMidi - 12 + bassDegree),
          stepMs / 1000 * 1.8,
          track.pattern === 'phonk' ? 'sawtooth' : 'triangle',
          0.26,
          now
        );
      }

      // Melody / Lead / Pluck
      const melodicSteps =
        track.pattern === 'ambient'
          ? [0, 6, 10]
          : track.pattern === 'lofi'
          ? [0, 3, 6, 8, 11, 14]
          : [0, 2, 3, 5, 8, 10, 12, 14];

      if (melodicSteps.includes(step)) {
        const idx = (step + Math.floor(this.stepIndex / 16)) % scaleLen;
        const noteMidi = track.rootMidi + 12 + track.scale[idx];
        const oscType: OscillatorType =
          track.pattern === 'synth' || track.pattern === 'phonk'
            ? 'sawtooth'
            : track.pattern === 'guitar' || track.pattern === 'desi'
            ? 'triangle'
            : 'sine';
        this.playTone(
          midiToFreq(noteMidi),
          track.pattern === 'ambient' ? 0.55 : 0.24,
          oscType,
          track.pattern === 'synth' ? 0.14 : 0.22,
          now
        );
      }

      this.stepIndex += 1;
    };

    triggerStep();
    this.timerId = window.setInterval(triggerStep, stepMs);
  }

  setVolume(volume: number) {
    if (this.masterGain && this.ctx) {
      const clamped = Math.max(0, Math.min(0.6, volume));
      this.masterGain.gain.setTargetAtTime(clamped, this.ctx.currentTime, 0.04);
    }
  }

  unlock() {
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
  }

  stop() {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    this.activeTrackId = null;
  }

  getActiveTrackId(): string | null {
    return this.activeTrackId;
  }
}

export const musicEngine = new RoyaltyFreeAudioEngine();
