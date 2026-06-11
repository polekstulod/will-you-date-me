// The persistent night sky: a canvas star field with twinkle + parallax,
// shooting stars (tapped or auto), and a warm-up to rose-gold on "Yes".

import type { Sky } from './types.ts'

type Star = {
  nx: number
  ny: number
  r: number
  alpha: number
  phase: number
  speed: number
  depth: number
  gold: boolean
}

type Shoot = {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  max: number
}

const STAR_CAP = 90

export function createSky(reduced: boolean, onShootingStar: () => void): Sky {
  const canvas = document.querySelector<HTMLCanvasElement>('#starfield')!
  const parallaxLayer = document.querySelector<HTMLElement>('.sky-parallax')
  const ctx = canvas.getContext('2d')!

  let w = 0
  let h = 0
  let dpr = 1
  let stars: Star[] = []
  const shoots: Shoot[] = []
  let warm = 0 // 0 → 1 finale tint
  let warming = false
  let px = 0
  let py = 0 // eased parallax offset (css px)
  let tpx = 0
  let tpy = 0 // target parallax
  let last = 0

  function makeStars() {
    const target = Math.min(STAR_CAP, Math.round((w * h) / 16000))
    const count = warming ? Math.min(STAR_CAP + 40, target + 40) : target
    stars = []
    for (let i = 0; i < count; i++) {
      stars.push({
        nx: Math.random(),
        ny: Math.random(),
        r: 0.5 + Math.random() * 1.3,
        alpha: 0.35 + Math.random() * 0.55,
        phase: Math.random() * Math.PI * 2,
        speed: 0.6 + Math.random() * 1.4,
        depth: 0.25 + Math.random() * 0.85,
        gold: Math.random() < 0.22,
      })
    }
  }

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1)
    w = window.innerWidth
    h = window.innerHeight
    canvas.width = Math.floor(w * dpr)
    canvas.height = Math.floor(h * dpr)
    canvas.style.width = w + 'px'
    canvas.style.height = h + 'px'
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    makeStars()
  }

  function drawStar(s: Star, a: number, rad: number) {
    const x = s.nx * w + px * s.depth
    const y = s.ny * h + py * s.depth
    // Warm tint lerps white → gold as the finale blooms.
    const wf = warm
    const r = s.gold ? 255 : Math.round(255 - 12 * wf)
    const g = s.gold ? Math.round(225 - 10 * (1 - wf)) : Math.round(248 - 30 * wf)
    const b = s.gold ? Math.round(150 + 20 * wf) : Math.round(245 - 90 * wf)
    ctx.beginPath()
    ctx.fillStyle = `rgba(${r},${g},${b},${a})`
    ctx.arc(x, y, rad, 0, Math.PI * 2)
    ctx.fill()
    if (rad > 1.1) {
      ctx.beginPath()
      ctx.fillStyle = `rgba(${r},${g},${b},${a * 0.18})`
      ctx.arc(x, y, rad * 2.6, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  function drawShoot(s: Shoot) {
    const tailX = s.x - s.vx * 0.06
    const tailY = s.y - s.vy * 0.06
    const fade = 1 - s.life / s.max
    const grad = ctx.createLinearGradient(s.x, s.y, tailX, tailY)
    grad.addColorStop(0, `rgba(255,233,176,${0.9 * fade})`)
    grad.addColorStop(1, 'rgba(255,233,176,0)')
    ctx.strokeStyle = grad
    ctx.lineWidth = 2
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(s.x, s.y)
    ctx.lineTo(tailX, tailY)
    ctx.stroke()
    ctx.beginPath()
    ctx.fillStyle = `rgba(255,245,210,${fade})`
    ctx.arc(s.x, s.y, 1.8, 0, Math.PI * 2)
    ctx.fill()
  }

  function frame(t: number) {
    const dt = last ? Math.min(0.05, (t - last) / 1000) : 0.016
    last = t
    px += (tpx - px) * 0.05
    py += (tpy - py) * 0.05
    if (warming && warm < 1) warm = Math.min(1, warm + dt / 2.5)

    ctx.clearRect(0, 0, w, h)
    const time = t / 1000
    for (const s of stars) {
      const tw = 0.55 + 0.45 * Math.sin(time * s.speed + s.phase)
      drawStar(s, s.alpha * tw, s.r * (0.85 + 0.15 * tw))
    }
    for (let i = shoots.length - 1; i >= 0; i--) {
      const s = shoots[i]
      s.x += s.vx * dt
      s.y += s.vy * dt
      s.life += dt
      drawShoot(s)
      if (s.life >= s.max || s.x > w + 80 || s.y > h + 80) shoots.splice(i, 1)
    }
    requestAnimationFrame(frame)
  }

  function drawStaticOnce() {
    ctx.clearRect(0, 0, w, h)
    for (const s of stars) drawStar(s, s.alpha, s.r)
  }

  resize()
  window.addEventListener('resize', () => {
    resize()
    if (reduced) drawStaticOnce()
  })

  if (reduced) {
    drawStaticOnce()
  } else {
    requestAnimationFrame(frame)
    // Pointer parallax (desktop).
    window.addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerType === 'touch') return
        tpx = (e.clientX / w - 0.5) * 14
        tpy = (e.clientY / h - 0.5) * 10
        if (parallaxLayer) parallaxLayer.style.transform = `translate(${tpx * 0.6}px, ${tpy * 0.6}px)`
      },
      { passive: true }
    )
    // Device tilt parallax (no-permission progressive enhancement).
    window.addEventListener(
      'deviceorientation',
      (e) => {
        if (e.gamma == null || e.beta == null) return
        tpx = Math.max(-18, Math.min(18, e.gamma)) * 0.8
        tpy = Math.max(-18, Math.min(18, e.beta - 45)) * 0.4
        if (parallaxLayer) parallaxLayer.style.transform = `translate(${tpx * 0.5}px, ${tpy * 0.5}px)`
      },
      { passive: true }
    )
    // Ambient shooting star every ~12s.
    setInterval(() => {
      launch()
      onShootingStar()
    }, 12000)
  }

  function launch() {
    if (reduced) return
    const fromLeft = Math.random() < 0.5
    const startX = fromLeft ? Math.random() * w * 0.4 : w * (0.5 + Math.random() * 0.4)
    const startY = Math.random() * h * 0.35
    const speed = 520 + Math.random() * 360
    const angle = (28 + Math.random() * 24) * (Math.PI / 180)
    shoots.push({
      x: startX,
      y: startY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0,
      max: 1.1,
    })
  }

  return {
    launchShootingStar() {
      launch()
    },
    warmToFinale() {
      if (warming) return
      warming = true
      if (reduced) {
        warm = 1
        makeStars()
        drawStaticOnce()
      } else {
        makeStars() // adds the extra density
      }
    },
  }
}
