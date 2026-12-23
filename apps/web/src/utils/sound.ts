export type SoundCue = 'round_start' | 'clue_submitted' | 'voting_open' | 'reveal' | 'game_over';

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextCtor) return null;
    audioCtx = new AudioContextCtor();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }
  return audioCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  gainValue: number,
  type: OscillatorType = 'sine'
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset);
  gain.gain.setValueAtTime(0.0001, ctx.currentTime + startOffset);
  gain.gain.exponentialRampToValueAtTime(gainValue, ctx.currentTime + startOffset + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + startOffset + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(ctx.currentTime + startOffset);
  osc.stop(ctx.currentTime + startOffset + duration + 0.02);
}

export function playSoundCue(cue: SoundCue): void {
  const ctx = getCtx();
  if (!ctx) return;

  switch (cue) {
    case 'round_start':
      playTone(ctx, 330, 0, 0.16, 0.06, 'triangle');
      playTone(ctx, 495, 0.12, 0.24, 0.06, 'triangle');
      break;
    case 'clue_submitted':
      playTone(ctx, 520, 0, 0.1, 0.04, 'sine');
      break;
    case 'voting_open':
      playTone(ctx, 392, 0, 0.18, 0.06, 'triangle');
      playTone(ctx, 494, 0.15, 0.18, 0.06, 'triangle');
      playTone(ctx, 587, 0.3, 0.3, 0.07, 'triangle');
      break;
    case 'reveal':
      playTone(ctx, 220, 0, 0.28, 0.07, 'sawtooth');
      playTone(ctx, 440, 0.2, 0.35, 0.06, 'triangle');
      break;
    case 'game_over':
      playTone(ctx, 523, 0, 0.2, 0.07, 'triangle');
      playTone(ctx, 659, 0.16, 0.2, 0.07, 'triangle');
      playTone(ctx, 784, 0.32, 0.45, 0.08, 'triangle');
      break;
  }
}
