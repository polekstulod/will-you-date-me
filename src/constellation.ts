// The constellation-of-hearts "plan ribbon": five nodes joined by gold lines.
// It draws itself in on the opening screen, lights one node per answered
// question, and completes into a single glowing heart at confirmation.

import type { Constellation } from './types.ts'

// Node positions in the viewBox, arranged as a gentle constellation that the
// eye reads as the points of a heart. Order = date, time, food, activity, keystone.
const NODES = [
  { x: 36, y: 46 },
  { x: 78, y: 24 },
  { x: 110, y: 50 }, // keystone (centre / heart point), lit last
  { x: 142, y: 24 },
  { x: 184, y: 46 },
]
// Lit order maps answers → outer nodes first, centre keystone reserved for the end.
const LIT_ORDER = [0, 1, 3, 4]
const KEYSTONE = 2

const HEART_PATH =
  'M110 64 C 96 50, 84 42, 84 30 C 84 22, 92 18, 100 22 C 105 24, 108 28, 110 32 ' +
  'C 112 28, 115 24, 120 22 C 128 18, 136 22, 136 30 C 136 42, 124 50, 110 64 Z'

export function createConstellation(reduced: boolean): Constellation {
  const host = document.querySelector<HTMLElement>('.ribbon')!

  const line = (a: number, b: number) =>
    `<line class="cl-line" x1="${NODES[a].x}" y1="${NODES[a].y}" x2="${NODES[b].x}" y2="${NODES[b].y}" />`

  host.innerHTML = `
    <svg viewBox="0 0 220 80" class="cl-svg" aria-hidden="true">
      <path class="cl-heart" d="${HEART_PATH}" />
      <g class="cl-lines">
        ${line(0, 1)}${line(1, 2)}${line(2, 3)}${line(3, 4)}
      </g>
      <g class="cl-nodes">
        ${NODES.map(
          (n, i) =>
            `<circle class="cl-node" data-i="${i}" cx="${n.x}" cy="${n.y}" r="${i === KEYSTONE ? 3.4 : 2.8}" />`
        ).join('')}
      </g>
    </svg>`

  const lines = Array.from(host.querySelectorAll<SVGLineElement>('.cl-line'))
  const nodeEls = Array.from(host.querySelectorAll<SVGCircleElement>('.cl-node'))

  // Prime line draw-in via stroke-dash.
  for (const ln of lines) {
    const len = ln.getTotalLength()
    ln.style.strokeDasharray = String(len)
    ln.style.strokeDashoffset = reduced ? '0' : String(len)
  }

  function lightNodeEl(i: number) {
    nodeEls[i]?.classList.add('lit')
  }

  return {
    drawIn() {
      host.classList.add('visible')
      if (reduced) return
      lines.forEach((ln, i) => {
        ln.style.transition = `stroke-dashoffset 1.5s ease ${0.3 + i * 0.25}s`
        requestAnimationFrame(() => (ln.style.strokeDashoffset = '0'))
      })
    },
    light(index: number) {
      const node = LIT_ORDER[index]
      if (node != null) lightNodeEl(node)
    },
    complete() {
      host.classList.add('complete')
      lightNodeEl(KEYSTONE)
      LIT_ORDER.forEach((n) => lightNodeEl(n))
    },
  }
}
