// Decorative flourishes: word-by-word "mist" headline reveal, the gold stardust
// pointer trail, and celebratory shimmer bursts. All emoji here are decorative
// and live inside aria-hidden layers/elements.

const SHIMMER_GLYPHS = ['✨', '💛', '⭐', '🌟', '💫', '✨']

function fxLayer(): HTMLElement {
  return document.querySelector<HTMLElement>('.fx-layer')!
}

// Reveal each `.headline` word as if condensing out of the night sky.
export function mistReveal(scope: ParentNode, reduced: boolean) {
  scope.querySelectorAll<HTMLElement>('.headline').forEach((h) => {
    const text = h.textContent ?? ''
    h.textContent = ''
    const words = text.split(' ')
    words.forEach((word, i) => {
      const span = document.createElement('span')
      span.className = 'word'
      span.textContent = word
      h.appendChild(span)
      if (i < words.length - 1) h.appendChild(document.createTextNode(' '))
      if (reduced) return
      span.animate(
        [
          { opacity: 0, filter: 'blur(6px)', transform: 'translateY(14px)' },
          { opacity: 1, filter: 'blur(0)', transform: 'translateY(0)' },
        ],
        { duration: 720, delay: 160 + i * 110, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'both' }
      )
    })
  })
}

let lastDust = 0
export function initStardust(reduced: boolean) {
  if (reduced) return
  const layer = fxLayer()
  const spawn = (x: number, y: number) => {
    const now = performance.now()
    if (now - lastDust < 45) return
    lastDust = now
    const s = document.createElement('span')
    s.className = 'dust'
    s.style.left = x + 'px'
    s.style.top = y + 'px'
    layer.appendChild(s)
    s.animate(
      [
        { opacity: 0.85, transform: 'translate(-50%,-50%) scale(.3)' },
        { opacity: 0, transform: 'translate(-50%,-50%) scale(1.5)' },
      ],
      { duration: 700, easing: 'ease-out', fill: 'forwards' }
    ).finished.then(() => s.remove(), () => {})
  }
  window.addEventListener('pointermove', (e) => spawn(e.clientX, e.clientY), { passive: true })
}

// A restrained gold star + heart shimmer (deliberately ~12, not a garish burst).
export function shimmer(x: number, y: number, reduced: boolean) {
  if (reduced) return // honour prefers-reduced-motion: no particle motion
  const layer = fxLayer()
  const n = 12
  for (let i = 0; i < n; i++) {
    const p = document.createElement('span')
    p.className = 'shard'
    p.textContent = SHIMMER_GLYPHS[i % SHIMMER_GLYPHS.length]
    p.style.left = x + 'px'
    p.style.top = y + 'px'
    layer.appendChild(p)
    const ang = (Math.PI * 2 * i) / n + Math.random() * 0.5
    const dist = 55 + Math.random() * 95
    const dx = Math.cos(ang) * dist
    const dy = Math.sin(ang) * dist - 26
    const rot = Math.round(Math.random() * 180 - 90)
    p.animate(
      [
        { opacity: 0, transform: 'translate(-50%,-50%) scale(.4) rotate(0deg)' },
        { opacity: 1, offset: 0.25 },
        {
          opacity: 0,
          transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(1) rotate(${rot}deg)`,
        },
      ],
      { duration: 1150, easing: 'cubic-bezier(.15,.7,.3,1)', fill: 'forwards' }
    ).finished.then(() => p.remove(), () => {})
  }
}

// Convenience: shimmer centred on an element.
export function shimmerAt(el: Element, reduced: boolean) {
  const r = el.getBoundingClientRect()
  shimmer(r.left + r.width / 2, r.top + r.height / 2, reduced)
}
