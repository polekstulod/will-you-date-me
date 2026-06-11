import './style.css'
import type { AppCtx } from './types.ts'
import type { ScreenId } from './state.ts'
import { choices } from './state.ts'
import { createAudioEngine } from './audio.ts'
import { createSky } from './sky.ts'
import { createConstellation } from './constellation.ts'
import { initStardust, mistReveal } from './effects.ts'
import { screenView } from './screens.ts'

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

// Inline SVG crescent moons (background + the music toggle icon).
function moonSVG(id: string): string {
  return `<svg viewBox="0 0 100 100" aria-hidden="true">
    <defs><mask id="${id}"><rect width="100" height="100" fill="#fff" /><circle cx="64" cy="40" r="33" fill="#000" /></mask></defs>
    <circle cx="50" cy="50" r="33" fill="#FFE9B0" mask="url(#${id})" />
  </svg>`
}

const app = document.querySelector<HTMLDivElement>('#app')!
app.innerHTML = `
  <div class="sky" aria-hidden="true">
    <div class="sky-warm"></div>
    <div class="sky-breathe"></div>
    <div class="sky-parallax">
      <div class="moon">${moonSVG('moon-bg')}</div>
      <div class="nebula"></div>
    </div>
    <canvas id="starfield"></canvas>
  </div>
  <div class="fx-layer" aria-hidden="true"></div>
  <button class="music-toggle" id="musicToggle" type="button" aria-pressed="false" aria-label="Turn on music">
    <span class="mt-icon">${moonSVG('moon-toggle')}</span>
    <span class="mt-ring" aria-hidden="true"></span>
  </button>
  <main class="stage"></main>
  <div class="ribbon"></div>
`

const audio = createAudioEngine(reduced)
const sky = createSky(reduced, () => audio.wishChime())
const constellation = createConstellation(reduced)
initStardust(reduced)

const stage = document.querySelector<HTMLElement>('.stage')!

function enter(root: HTMLElement) {
  root.querySelectorAll<HTMLElement>('.card').forEach((c) => requestAnimationFrame(() => c.classList.add('drawn')))
  mistReveal(root, reduced)
  if (!reduced) {
    root.animate(
      [
        { opacity: 0, transform: 'translateY(14px)' },
        { opacity: 1, transform: 'translateY(0)' },
      ],
      { duration: 520, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'both' }
    )
  }
  const focusEl =
    root.querySelector<HTMLElement>('[data-focus]') ?? root.querySelector<HTMLElement>('.headline')
  // Defer focus so it lands after layout / the enter animation begins.
  window.setTimeout(() => focusEl?.focus(), 60)
}

function go(id: ScreenId) {
  const view = screenView(id, ctx)
  const render = () => {
    stage.innerHTML = view.html
    const root = stage.firstElementChild as HTMLElement
    view.mount(root)
    enter(root)
  }
  const prev = stage.firstElementChild as HTMLElement | null
  if (!prev || reduced) {
    render()
    return
  }
  prev
    .animate(
      [
        { opacity: 1, transform: 'translateY(0)' },
        { opacity: 0, transform: 'translateY(12px)' },
      ],
      { duration: 280, easing: 'ease-in', fill: 'forwards' }
    )
    .finished.then(render, render)
}

function finale() {
  document.body.classList.add('finale')
  sky.warmToFinale()
  audio.finaleSwell()
}

const ctx: AppCtx = { audio, sky, constellation, choices, reduced, go, finale }

// Music toggle.
const toggle = document.querySelector<HTMLButtonElement>('#musicToggle')!
audio.onChange((on) => {
  toggle.setAttribute('aria-pressed', on ? 'true' : 'false')
  toggle.setAttribute('aria-label', on ? 'Mute music' : 'Turn on music')
  toggle.classList.toggle('on', on)
})
toggle.addEventListener('click', () => audio.toggle())

// First gesture starts the music; tapping empty sky launches a wish-star.
document.addEventListener('pointerdown', (e) => {
  const t = e.target as HTMLElement
  if (t.closest('.music-toggle')) return // the toggle manages its own audio
  audio.enableFromGesture()
  if (t.closest('button, a, input, label, select, .no-btn, [role=radio], .chip, .pill')) return
  sky.launchShootingStar()
  audio.wishChime()
})

go('ask')
