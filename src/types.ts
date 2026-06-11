// Shared interfaces for the engines the screens talk to, kept separate so
// modules can `import type` them without creating value-import cycles.

import type { Choices, ScreenId } from './state.ts'

export interface AudioEngine {
  // Starts the music if it hasn't started yet and the user hasn't muted it.
  enableFromGesture(): void
  // Start / mute / unmute, depending on current state. UI updates via onChange.
  toggle(): void
  isOn(): boolean
  wishChime(): void
  finaleSwell(): void
  onChange(cb: (on: boolean) => void): void
}

export interface Sky {
  launchShootingStar(): void
  warmToFinale(): void
}

export interface Constellation {
  drawIn(): void
  light(index: number): void
  complete(): void
}

export interface AppCtx {
  audio: AudioEngine
  sky: Sky
  constellation: Constellation
  choices: Choices
  reduced: boolean
  go: (id: ScreenId) => void
  finale: () => void
}
