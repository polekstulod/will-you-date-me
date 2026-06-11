// Fully generative, file-free background music (WebAudio).
//
// Signal flow:
//   pad oscillators ┐
//   music-box notes ┼─► bus ─► (dry) ────────────────► lowpass ─► master ─► out
//   wish chimes     ┘         └► delay ⇄ feedback ───►┘
// A slow LFO breathes the lowpass cutoff and the master gain together.
//
// Autoplay-safe: the AudioContext is created and resumed only inside a real
// user gesture, then the master gain fades in.

import type { AudioEngine } from './types.ts'

type Ctor = typeof AudioContext

// Pentatonic (C major) across two octaves — always consonant, never sour.
const SCALE = [
  130.81, 146.83, 164.81, 196.0, 220.0, // C3 D3 E3 G3 A3
  261.63, 293.66, 329.63, 392.0, 440.0, // C4 D4 E4 G4 A4
  523.25, 587.33, // C5 D5
]
const BELL_NOTES = [523.25, 587.33, 659.25, 784.0, 880.0] // C5 D5 E5 G5 A5

export function createAudioEngine(reduced: boolean): AudioEngine {
  let ctx: AudioContext | null = null
  let master: GainNode | null = null
  let lowpass: BiquadFilterNode | null = null
  let bus: GainNode | null = null
  let nextNoteTime = 0
  let beat = 0

  let started = false
  let on = false
  let userMuted = false
  const listeners: ((v: boolean) => void)[] = []

  const PEAK = 0.12
  const SPB = 60 / 62 / 2 // eighth-note at 62 BPM

  function emit() {
    for (const cb of listeners) cb(on)
  }

  function build() {
    const Ctx: Ctor = window.AudioContext || (window as any).webkitAudioContext
    const c = new Ctx()
    ctx = c

    master = c.createGain()
    master.gain.value = 0.0001
    master.connect(c.destination)

    lowpass = c.createBiquadFilter()
    lowpass.type = 'lowpass'
    lowpass.frequency.value = 2000
    lowpass.Q.value = 0.6
    lowpass.connect(master)

    // Feedback delay → soft reverb shimmer.
    const delay = c.createDelay(1.0)
    delay.delayTime.value = 0.33
    const feedback = c.createGain()
    feedback.gain.value = 0.32
    delay.connect(feedback)
    feedback.connect(delay)
    delay.connect(lowpass)

    bus = c.createGain()
    bus.gain.value = 0.9
    bus.connect(lowpass) // dry
    bus.connect(delay) // wet send

    // Breathing LFO modulates cutoff and master gain together.
    const lfo = c.createOscillator()
    lfo.type = 'sine'
    lfo.frequency.value = 0.09
    const lfoToCutoff = c.createGain()
    lfoToCutoff.gain.value = reduced ? 120 : 380
    lfo.connect(lfoToCutoff)
    lfoToCutoff.connect(lowpass.frequency)
    const lfoToMaster = c.createGain()
    lfoToMaster.gain.value = reduced ? 0.006 : 0.016
    lfo.connect(lfoToMaster)
    lfoToMaster.connect(master.gain)
    lfo.start()

    // Warm ambient pad: detuned sines at the root + fifth.
    const padGain = c.createGain()
    padGain.gain.value = 0.06
    padGain.connect(bus)
    for (const freq of [130.81, 196.0, 261.63]) {
      const o1 = c.createOscillator()
      o1.type = 'sine'
      o1.frequency.value = freq
      o1.detune.value = -5
      const o2 = c.createOscillator()
      o2.type = 'sine'
      o2.frequency.value = freq
      o2.detune.value = 6
      o1.connect(padGain)
      o2.connect(padGain)
      o1.start()
      o2.start()
    }

    nextNoteTime = c.currentTime + 0.2
    beat = 0
    setInterval(tick, 25)
  }

  // Pluck one music-box note with a struck-tine envelope.
  function playNote(freq: number, time: number, gain: number) {
    if (!ctx || !bus) return
    const osc = ctx.createOscillator()
    osc.type = 'triangle'
    osc.frequency.value = freq
    const env = ctx.createGain()
    env.gain.setValueAtTime(0.0001, time)
    env.gain.exponentialRampToValueAtTime(gain, time + 0.015)
    env.gain.exponentialRampToValueAtTime(0.0001, time + 1.4)
    osc.connect(env)
    env.connect(bus)
    osc.start(time)
    osc.stop(time + 1.5)
  }

  // Lookahead scheduler: emit a gentle, slightly random pentatonic line.
  function tick() {
    if (!ctx) return
    // While muted/suspended, currentTime is frozen — resync instead of queueing a burst.
    if (!on || ctx.state !== 'running') {
      nextNoteTime = ctx.currentTime + 0.2
      return
    }
    while (nextNoteTime < ctx.currentTime + 0.12) {
      const onBeat = beat % 2 === 0
      // Rests keep it sparse and unhurried.
      const rest = onBeat ? Math.random() < 0.18 : Math.random() < 0.62
      if (!rest) {
        // Favour the mid register; occasional high sparkle.
        let idx = 2 + Math.floor(Math.random() * 7)
        if (Math.random() < 0.16) idx = 9 + Math.floor(Math.random() * 3)
        playNote(SCALE[idx], nextNoteTime, onBeat ? 0.2 : 0.13)
        // Soft harmony a third below, now and then.
        if (onBeat && Math.random() < 0.25 && idx >= 2) {
          playNote(SCALE[idx - 2], nextNoteTime, 0.09)
        }
      }
      nextNoteTime += SPB
      beat++
    }
  }

  // FM bell for tapped / timed shooting stars.
  function bell(freq: number, time: number, peak: number) {
    if (!ctx || !bus) return
    const carrier = ctx.createOscillator()
    carrier.type = 'sine'
    carrier.frequency.value = freq
    const mod = ctx.createOscillator()
    mod.type = 'sine'
    mod.frequency.value = freq * 2.0
    const modGain = ctx.createGain()
    modGain.gain.value = freq * 1.3
    mod.connect(modGain)
    modGain.connect(carrier.frequency)
    const env = ctx.createGain()
    env.gain.setValueAtTime(0.0001, time)
    env.gain.exponentialRampToValueAtTime(peak, time + 0.01)
    env.gain.exponentialRampToValueAtTime(0.0001, time + 1.6)
    carrier.connect(env)
    env.connect(bus)
    mod.start(time)
    carrier.start(time)
    mod.stop(time + 1.7)
    carrier.stop(time + 1.7)
  }

  function fadeTo(target: number, seconds: number) {
    if (!ctx || !master) return
    const now = ctx.currentTime
    master.gain.cancelScheduledValues(now)
    master.gain.setValueAtTime(Math.max(master.gain.value, 0.0001), now)
    master.gain.linearRampToValueAtTime(target, now + seconds)
  }

  function start() {
    if (started) {
      if (!on) {
        ctx?.resume()
        fadeTo(PEAK, 1.0)
        on = true
        emit()
      }
      return
    }
    build()
    ctx?.resume()
    fadeTo(PEAK, 1.5)
    started = true
    on = true
    emit()
  }

  function mute() {
    if (!started || !on) return
    fadeTo(0.0001, 0.6)
    on = false
    emit()
    const c = ctx
    setTimeout(() => {
      if (!on && c && c.state === 'running') c.suspend()
    }, 700)
  }

  return {
    enableFromGesture() {
      if (!started && !userMuted) start()
    },
    toggle() {
      if (!started) {
        userMuted = false
        start()
      } else if (on) {
        userMuted = true
        mute()
      } else {
        userMuted = false
        start()
      }
    },
    isOn() {
      return on
    },
    wishChime() {
      if (!ctx || !on) return
      bell(BELL_NOTES[Math.floor(Math.random() * BELL_NOTES.length)], ctx.currentTime, 0.22)
    },
    finaleSwell() {
      // Only when actually audible — mirrors wishChime, and avoids scheduling
      // against a frozen clock on a suspended context.
      if (!ctx || !lowpass || !on || ctx.state !== 'running') return
      const now = ctx.currentTime
      lowpass.frequency.cancelScheduledValues(now)
      lowpass.frequency.setValueAtTime(lowpass.frequency.value, now)
      lowpass.frequency.linearRampToValueAtTime(2800, now + 1.4)
      lowpass.frequency.linearRampToValueAtTime(2200, now + 6)
      const arp = [523.25, 659.25, 784.0, 1046.5] // C E G C — major resolve
      arp.forEach((f, i) => bell(f, now + i * 0.16, 0.18))
    },
    onChange(cb) {
      listeners.push(cb)
    },
  }
}
