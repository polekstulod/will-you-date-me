// Per-screen markup + behaviour. Each screen returns { html, mount } where
// mount wires interactions after the markup is in the DOM.

import type { AppCtx } from './types.ts'
import type { ScreenId } from './state.ts'
import {
  formatDateLong,
  formatDateShort,
  formatTime,
  nextScreen,
  todayISO,
  weekendChips,
} from './state.ts'
import { setupNoButton } from './noButton.ts'
import { shimmerAt } from './effects.ts'
import { logFinalAnswer } from './log.ts'

export type View = { html: string; mount: (root: HTMLElement) => void }

const FOOD = [
  { emoji: '🍜', label: 'Cozy ramen & neon nights' },
  { emoji: '🍕', label: 'Wood-fired pizza under string lights' },
  { emoji: '🍣', label: 'Sushi & city lights' },
  { emoji: '🍝', label: 'Pasta by candlelight' },
  { emoji: '🌮', label: 'Tacos & too much laughing' },
  { emoji: '🍰', label: 'Honestly… just dessert & stargazing' },
]

const ACTIVITY = [
  { emoji: '🌌', label: 'Rooftop stargazing' },
  { emoji: '🌊', label: 'A slow walk by the water' },
  { emoji: '📚', label: 'Tiny bookshop & late coffee' },
  { emoji: '🎶', label: 'A drive with our playlist, no destination' },
  { emoji: '🎨', label: 'Wandering an empty art museum' },
  { emoji: '🧺', label: 'A blanket, snacks, and the whole sky' },
]

const TIME_CHIPS = [
  { emoji: '🌅', label: 'Golden hour', value: '18:30' },
  { emoji: '🌆', label: 'Twilight', value: '20:00' },
  { emoji: '🌙', label: 'Late & cozy', value: '21:30' },
]

function card(inner: string, extraClass = ''): string {
  return `<div class="card ${extraClass}">
    <div class="card-content">${inner}</div>
  </div>`
}

function screen(inner: string, cls: string): string {
  return `<section class="screen ${cls}">${inner}</section>`
}

function lower(s: string): string {
  return s ? s.charAt(0).toLowerCase() + s.slice(1) : s
}

function wireNext(root: HTMLElement, ctx: AppCtx, to: ScreenId | null) {
  const btn = root.querySelector<HTMLButtonElement>('[data-next]')
  if (btn && to) btn.addEventListener('click', () => ctx.go(to))
}

function enableNext(root: HTMLElement) {
  const btn = root.querySelector<HTMLButtonElement>('[data-next]')
  if (btn) {
    btn.disabled = false
    btn.classList.add('ready')
  }
}

function disableNext(root: HTMLElement) {
  const btn = root.querySelector<HTMLButtonElement>('[data-next]')
  if (btn) {
    btn.disabled = true
    btn.classList.remove('ready')
  }
}

function pillGrid(label: string, items: { emoji: string; label: string }[]): string {
  return `<div class="pill-grid" role="radiogroup" aria-label="${label}">
    ${items
      .map(
        (o, i) => `<div class="pill" role="radio" tabindex="${i === 0 ? 0 : -1}" aria-checked="false" data-value="${o.label}">
        <span class="pill-emoji" aria-hidden="true">${o.emoji}</span>
        <span class="pill-label">${o.label}</span>
        <span class="pill-check" aria-hidden="true">✓</span>
      </div>`
      )
      .join('')}
  </div>`
}

function setupRadioGroup(grid: HTMLElement, onSelect: (value: string, el: HTMLElement) => void) {
  const items = Array.from(grid.querySelectorAll<HTMLElement>('[role=radio]'))
  function select(el: HTMLElement) {
    items.forEach((it) => {
      const sel = it === el
      it.setAttribute('aria-checked', sel ? 'true' : 'false')
      it.tabIndex = sel ? 0 : -1
      it.classList.toggle('selected', sel)
    })
    el.focus()
    onSelect(el.dataset.value || '', el)
  }
  items.forEach((it, i) => {
    it.addEventListener('click', () => select(it))
    it.addEventListener('keydown', (e) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault()
        select(it)
        return
      }
      let ni = -1
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') ni = (i + 1) % items.length
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') ni = (i - 1 + items.length) % items.length
      if (ni >= 0) {
        e.preventDefault()
        items[i].tabIndex = -1
        items[ni].tabIndex = 0
        items[ni].focus()
      }
    })
  })
}

function joyView(
  ctx: AppCtx,
  o: { headline: string; subtext: string; msg: string; flourish: string; nextLabel: string; to: ScreenId | null }
): View {
  const html = screen(
    card(`
      <h1 class="headline" tabindex="-1">${o.headline}</h1>
      <p class="subtext">${o.subtext}</p>
      <p class="joy-msg" aria-live="polite"></p>
      <p class="flourish">${o.flourish}</p>
      <button class="btn btn-gold ready" type="button" data-next data-focus>${o.nextLabel}</button>
    `),
    'screen-joy'
  )
  return {
    html,
    mount(root) {
      const msg = root.querySelector<HTMLElement>('.joy-msg')
      if (msg) msg.textContent = o.msg // set post-mount so aria-live announces it
      const flo = root.querySelector('.flourish')
      if (flo) shimmerAt(flo, ctx.reduced)
      wireNext(root, ctx, o.to)
    },
  }
}

export function screenView(id: ScreenId, ctx: AppCtx): View {
  const c = ctx.choices
  switch (id) {
    case 'ask':
      return {
        html: screen(
          card(`
            <p class="eyebrow">say yes and watch the sky change</p>
            <h1 class="headline" tabindex="-1">Of all the stars I could wish on, I keep choosing you.</h1>
            <p class="subtext ask-q">Will you go on a date with me?</p>
            <div class="btn-row">
              <button class="btn btn-yes" id="yesBtn" type="button">Yes <span aria-hidden="true">💛</span></button>
              <span class="no-btn" id="noBtn" tabindex="-1" aria-hidden="true">No</span>
            </div>
            <p class="reassure" id="reassure" aria-hidden="true"></p>
          `),
          'screen-ask'
        ),
        mount(root) {
          const yes = root.querySelector<HTMLElement>('#yesBtn')!
          const no = root.querySelector<HTMLElement>('#noBtn')!
          const reassure = root.querySelector<HTMLElement>('#reassure')!
          setupNoButton(no, { yesBtn: yes, reassure, reduced: ctx.reduced })
          ctx.constellation.drawIn()
          yes.addEventListener('click', () => {
            ctx.finale()
            shimmerAt(yes, ctx.reduced)
            ctx.go('joy-yes')
          })
        },
      }

    case 'joy-yes':
      return joyView(ctx, {
        headline: 'You said yes —',
        subtext: 'and somewhere a whole sky just lit up.',
        msg: "Yay! I can't wait to spend time with you. 💛",
        flourish: "the best yes I've ever heard.",
        nextLabel: "Let's plan our night →",
        to: nextScreen('joy-yes'),
      })

    case 'date':
      return {
        html: screen(
          card(`
            <h1 class="headline" tabindex="-1">So… when do I get to see you?</h1>
            <p class="subtext">Pick the night the stars align for us.</p>
            <div class="field">
              <label class="field-label" for="dateInput">Our date</label>
              <input class="picker date-input" id="dateInput" type="date" min="${todayISO()}" value="${c.date ?? ''}" />
            </div>
            <div class="chips" role="group" aria-label="Quick date suggestions">
              ${weekendChips()
                .map((w) => `<button class="chip" type="button" data-iso="${w.iso}">${w.label}</button>`)
                .join('')}
            </div>
            <button class="btn btn-gold" type="button" data-next disabled>Continue →</button>
          `),
          'screen-date'
        ),
        mount(root) {
          const input = root.querySelector<HTMLInputElement>('#dateInput')!
          const chips = Array.from(root.querySelectorAll<HTMLButtonElement>('.chip'))
          const set = (iso: string) => {
            if (!iso) {
              c.date = null
              input.value = ''
              chips.forEach((ch) => ch.classList.remove('active'))
              disableNext(root)
              return
            }
            c.date = iso
            input.value = iso
            chips.forEach((ch) => ch.classList.toggle('active', ch.dataset.iso === iso))
            ctx.constellation.light(0)
            enableNext(root)
          }
          input.addEventListener('change', () => set(input.value))
          chips.forEach((ch) => ch.addEventListener('click', () => set(ch.dataset.iso || '')))
          if (c.date) set(c.date)
          wireNext(root, ctx, nextScreen('date'))
        },
      }

    case 'joy-date':
      return joyView(ctx, {
        headline: "It's a date.",
        subtext: c.date ? `${formatDateShort(c.date)} — I'm already counting down the sunsets.` : "I'm already counting down the sunsets.",
        msg: 'That day just became my favorite. ✨',
        flourish: 'mark it on every calendar in the universe.',
        nextLabel: 'next →',
        to: nextScreen('joy-date'),
      })

    case 'time':
      return {
        html: screen(
          card(`
            <h1 class="headline" tabindex="-1">And what time shall I steal you away?</h1>
            <p class="subtext">Golden hour, twilight, or anytime you say.</p>
            <div class="field">
              <label class="field-label" for="timeInput">Pick a time</label>
              <input class="picker time-input" id="timeInput" type="time" value="${c.time ?? ''}" />
            </div>
            <div class="chips" role="group" aria-label="Quick time suggestions">
              ${TIME_CHIPS.map(
                (t) =>
                  `<button class="chip" type="button" data-time="${t.value}"><span aria-hidden="true">${t.emoji}</span> ${t.label} · ${formatTime(t.value)}</button>`
              ).join('')}
            </div>
            <button class="btn btn-gold" type="button" data-next disabled>Continue →</button>
          `),
          'screen-time'
        ),
        mount(root) {
          const input = root.querySelector<HTMLInputElement>('#timeInput')!
          const chips = Array.from(root.querySelectorAll<HTMLButtonElement>('.chip'))
          const set = (val: string) => {
            if (!val) {
              c.time = null
              input.value = ''
              chips.forEach((ch) => ch.classList.remove('active'))
              disableNext(root)
              return
            }
            c.time = val
            input.value = val
            chips.forEach((ch) => ch.classList.toggle('active', ch.dataset.time === val))
            ctx.constellation.light(1)
            enableNext(root)
          }
          input.addEventListener('change', () => set(input.value))
          chips.forEach((ch) => ch.addEventListener('click', () => set(ch.dataset.time || '')))
          if (c.time) set(c.time)
          wireNext(root, ctx, nextScreen('time'))
        },
      }

    case 'joy-time':
      return joyView(ctx, {
        headline: "That's our hour.",
        subtext: c.time ? `${formatTime(c.time)} — the whole evening can wait for us to begin.` : 'The whole evening can wait for us to begin.',
        msg: "Perfect — I'll be there a little early, just to see you sooner. 🌙",
        flourish: 'the best part of my day, already on the calendar.',
        nextLabel: 'next →',
        to: nextScreen('joy-time'),
      })

    case 'food':
      return {
        html: screen(
          card(`
            <h1 class="headline" tabindex="-1">Now the delicious part — what are we sharing?</h1>
            <p class="subtext">Pick our flavor for the night.</p>
            ${pillGrid('Choose what we eat', FOOD)}
            <button class="btn btn-gold" type="button" data-next disabled>Continue →</button>
          `),
          'screen-food'
        ),
        mount(root) {
          const grid = root.querySelector<HTMLElement>('.pill-grid')!
          setupRadioGroup(grid, (value, el) => {
            c.food = value
            ctx.constellation.light(2)
            shimmerAt(el, ctx.reduced)
            enableNext(root)
          })
          wireNext(root, ctx, nextScreen('food'))
        },
      }

    case 'joy-food':
      return joyView(ctx, {
        headline: 'Excellent taste — as always.',
        subtext: c.food ? `${c.food}. I can already picture us there, leaning in close.` : 'I can already picture us there, leaning in close.',
        msg: 'Mmm, perfect choice. My mouth is already watering. 🍴',
        flourish: 'I knew you would pick the perfect one.',
        nextLabel: 'next →',
        to: nextScreen('joy-food'),
      })

    case 'activity':
      return {
        html: screen(
          card(`
            <h1 class="headline" tabindex="-1">And after dinner… where do we drift off to?</h1>
            <p class="subtext">Choose where we lose track of time.</p>
            ${pillGrid('Choose what we do after', ACTIVITY)}
            <button class="btn btn-gold" type="button" data-next disabled>See our night →</button>
          `),
          'screen-activity'
        ),
        mount(root) {
          const grid = root.querySelector<HTMLElement>('.pill-grid')!
          setupRadioGroup(grid, (value, el) => {
            c.activity = value
            ctx.constellation.light(3)
            shimmerAt(el, ctx.reduced)
            enableNext(root)
          })
          wireNext(root, ctx, nextScreen('activity'))
        },
      }

    case 'joy-activity':
      return joyView(ctx, {
        headline: 'That sounds exactly like us.',
        subtext: "One more breath, and it's all set.",
        msg: 'Yes. That sounds exactly like us. 💫',
        flourish: 'a whole evening, made of our favorite things.',
        nextLabel: 'See our night →',
        to: nextScreen('joy-activity'),
      })

    case 'confirm': {
      const date = c.date ? formatDateLong(c.date) : 'our chosen night'
      const time = c.time ? formatTime(c.time) : 'our chosen hour'
      const food = c.food ? lower(c.food) : 'something delicious'
      const activity = c.activity ? lower(c.activity) : 'wherever the night takes us'
      const recap = `On <b>${date}</b> at <b>${time}</b>, I get to take you for <b>${food}</b> — and then <b>${activity}</b>. I'll be counting every minute until I see you.`
      return {
        html: screen(
          card(
            `
            <div class="letter">
              <div class="seal" aria-hidden="true"><span>♥</span></div>
              <div class="letter-body">
                <p class="eyebrow">a little invitation, sealed in the stars</p>
                <h1 class="headline" tabindex="-1">It's a date. 💫</h1>
                <p class="recap" aria-live="polite"></p>
                <p class="signature">yours, beneath our constellation</p>
                <button class="btn btn-gold ready" type="button" data-cantwait>Can't wait 💛</button>
              </div>
            </div>
          `,
            'is-letter'
          ),
          'screen-confirm'
        ),
        mount(root) {
          // She's reached the sealed letter — all four answers are set. Log them once.
          logFinalAnswer({
            date: c.date ? formatDateLong(c.date) : '(not chosen)',
            time: c.time ? formatTime(c.time) : '(not chosen)',
            food: c.food ?? '(not chosen)',
            activity: c.activity ?? '(not chosen)',
          })
          const letter = root.querySelector<HTMLElement>('.letter')!
          const recapEl = root.querySelector<HTMLElement>('.recap')!
          ctx.constellation.complete()
          requestAnimationFrame(() => letter.classList.add('opening'))
          window.setTimeout(
            () => {
              letter.classList.add('revealed')
              recapEl.innerHTML = recap // set post-reveal so aria-live announces it
              const h = root.querySelector('.headline')
              if (h) shimmerAt(h, ctx.reduced)
            },
            ctx.reduced ? 0 : 760
          )
          const cw = root.querySelector<HTMLElement>('[data-cantwait]')
          cw?.addEventListener('click', () => {
            shimmerAt(cw, ctx.reduced)
            ctx.sky.launchShootingStar()
            ctx.audio.wishChime()
          })
        },
      }
    }
  }
}
