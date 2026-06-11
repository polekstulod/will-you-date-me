// The "No" button that can never be clicked, tapped, or focused.
//
// It is a <span> (not a <button>), tabindex=-1 and aria-hidden, so keyboard and
// screen-reader users never reach it and are routed straight to Yes. On desktop
// it glides out from under the cursor on proximity; on touch it jumps away on
// first contact before a tap can land. Every dodge is kind: it shrinks toward a
// whisper, grows/brightens the Yes button, and cycles a reassuring line.

type NoOpts = {
  yesBtn: HTMLElement
  reassure: HTMLElement
  reduced: boolean
}

const LINES = [
  'take your time…',
  'the stars can wait 🌙',
  "no rush, I'm not going anywhere",
  "whenever you're ready 💛",
  'still here, still hoping ✨',
]

const PAD = 14
const PROX = 92

// Measure the device safe-area insets (notch / home indicator) once, in px.
function readInsets() {
  const probe = document.createElement('div')
  probe.style.cssText =
    'position:fixed;top:0;left:0;visibility:hidden;pointer-events:none;' +
    'padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);'
  document.body.appendChild(probe)
  const cs = getComputedStyle(probe)
  const r = {
    top: parseFloat(cs.paddingTop) || 0,
    right: parseFloat(cs.paddingRight) || 0,
    bottom: parseFloat(cs.paddingBottom) || 0,
    left: parseFloat(cs.paddingLeft) || 0,
  }
  probe.remove()
  return r
}

export function setupNoButton(no: HTMLElement, opts: NoOpts) {
  const { yesBtn, reassure, reduced } = opts
  let dodges = 0
  let fixed = false
  const insets = readInsets()
  const musicToggle = document.querySelector<HTMLElement>('.music-toggle')

  if (reduced) no.style.transition = 'none'

  function blocks(rect: DOMRect | null, left: number, top: number, w: number, h: number): boolean {
    if (!rect) return false
    return left < rect.right + 18 && left + w > rect.left - 18 && top < rect.bottom + 18 && top + h > rect.top - 18
  }
  function overlapsYes(left: number, top: number, w: number, h: number): boolean {
    return blocks(yesBtn.getBoundingClientRect(), left, top, w, h)
  }
  function overlapsMusic(left: number, top: number, w: number, h: number): boolean {
    return blocks(musicToggle ? musicToggle.getBoundingClientRect() : null, left, top, w, h)
  }

  function moveAway(fromX?: number, fromY?: number) {
    const rect = no.getBoundingClientRect()
    const w = rect.width
    const h = rect.height
    if (!fixed) {
      no.style.position = 'fixed'
      no.style.margin = '0'
      fixed = true
    }
    const cx = rect.left + w / 2
    const cy = rect.top + h / 2
    const vw = window.innerWidth
    const vh = window.innerHeight

    let nx: number
    let ny: number
    if (fromX != null && fromY != null) {
      let dx = cx - fromX
      let dy = cy - fromY
      const len = Math.hypot(dx, dy) || 1
      dx /= len
      dy /= len
      const step = 150
      nx = cx + dx * step
      ny = cy + dy * step
    } else {
      nx = cx + (Math.random() * 2 - 1) * 220
      ny = cy + (Math.random() * 2 - 1) * 180
    }

    const minLeft = PAD + insets.left
    const maxLeft = vw - w - PAD - insets.right
    const minTop = PAD + insets.top
    const maxTop = vh - h - PAD - insets.bottom
    let left = Math.max(minLeft, Math.min(maxLeft, nx - w / 2))
    let top = Math.max(minTop, Math.min(maxTop, ny - h / 2))

    // Never land on (or hug) the Yes button or the fixed music toggle, and stay
    // inside the safe area so it can't hide behind a notch / home indicator.
    let tries = 0
    while ((overlapsYes(left, top, w, h) || overlapsMusic(left, top, w, h)) && tries < 32) {
      left = minLeft + Math.random() * Math.max(1, maxLeft - minLeft)
      top = minTop + Math.random() * Math.max(1, maxTop - minTop)
      tries++
    }

    no.style.left = left + 'px'
    no.style.top = top + 'px'

    dodges++
    const yesScale = Math.min(1.18, 1 + dodges * 0.06)
    yesBtn.style.setProperty('--yes-scale', String(yesScale))
    yesBtn.classList.add('tempting')
    no.style.setProperty('--no-scale', String(Math.max(0.68, 1 - dodges * 0.05)))

    reassure.textContent = LINES[dodges % LINES.length]
    reassure.classList.remove('show')
    void reassure.offsetWidth // restart the fade
    reassure.classList.add('show')
  }

  // Desktop: dodge when the cursor enters the proximity ring.
  window.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType === 'touch' || !no.isConnected) return
      const r = no.getBoundingClientRect()
      const cx = r.left + r.width / 2
      const cy = r.top + r.height / 2
      if (Math.hypot(e.clientX - cx, e.clientY - cy) < PROX) moveAway(e.clientX, e.clientY)
    },
    { passive: true }
  )

  // Touch: a moving finger that nears it makes it flee.
  window.addEventListener(
    'touchmove',
    (e) => {
      const t = e.touches[0]
      if (!t || !no.isConnected) return
      const r = no.getBoundingClientRect()
      const cx = r.left + r.width / 2
      const cy = r.top + r.height / 2
      if (Math.hypot(t.clientX - cx, t.clientY - cy) < PROX) moveAway(t.clientX, t.clientY)
    },
    { passive: true }
  )

  // Any direct contact is cancelled before it can resolve, and triggers a dodge.
  no.addEventListener(
    'pointerdown',
    (e) => {
      e.preventDefault()
      e.stopPropagation()
      moveAway(e.clientX, e.clientY)
    },
    { capture: true }
  )
  no.addEventListener(
    'touchstart',
    (e) => {
      e.preventDefault()
      e.stopPropagation()
      const t = e.touches[0]
      moveAway(t ? t.clientX : undefined, t ? t.clientY : undefined)
    },
    { capture: true, passive: false }
  )
  no.addEventListener(
    'click',
    (e) => {
      e.preventDefault()
      e.stopPropagation()
      moveAway()
    },
    { capture: true }
  )
}
