import { useEffect, useRef, useState } from 'react'

/**
 * "Water the flower" — the opening scene.
 *
 * A dark garden, a small mound of soil with a glowing seed and a rose-gold watering can
 * (a crescent moon on its side: Tsuki means "moon"). One tap and the can tips, a stream of
 * water falls on the seed, a little sprout glows, then the light fades away and the
 * typographic flower begins to grow from exactly that spot.
 *
 * Everything is drawn in one 2D canvas, in the same palette as the flower:
 * rose #ffb3c8, blush #ffe1ec, champagne #ffe2b8 on deep plum black.
 */

const TAU = Math.PI * 2
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const lerp = (a, b, t) => a + (b - a) * t
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const easeOut = (t) => 1 - Math.pow(1 - t, 3)
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

// ---- timing (seconds after the tap) ----------------------------------------------------
const TILT_IN = 1.0 // the can tips
const POUR_AT = 0.8 // water starts
const POUR_FOR = 3.6 // water keeps falling (this is also the "progress")
const POUR_END = POUR_AT + POUR_FOR
const TILT_OUT = 0.9 // the can straightens again
const MAX_TILT = 0.96 // radians (~55°)

// ---- watering can, drawn in its own local units (body centre = 0,0, spout points left) ----
const ROSE = { x: -142.7, y: -57.7 } // centre of the sprinkler face
const DIR = { x: -0.605, y: -0.796 } // direction the water leaves in (before tilting)
const PERP = { x: 0.796, y: -0.605 }

const P_SPOUT = new Path2D('M -46,10 Q -95,-8 -127,-50 L -139,-40 Q -104,2 -46,38 Z')
const P_BODY = new Path2D(
  'M -52,-38 L 52,-38 Q 58,-38 57,-31 L 51,36 Q 50,46 40,46 L -40,46 Q -49,46 -51,36 L -57,-31 Q -58,-38 -52,-38 Z'
)
const P_ROSE = new Path2D('M -126.6,-49.8 Q -124,-62 -127.6,-69.2 L -157.8,-46.2 Q -148,-44 -139.4,-40.2 Z')
const P_LIP = new Path2D('M -127.6,-69.2 L -157.8,-46.2')
const P_TOP = new Path2D('M -36,-36 C -40,-96 44,-100 40,-36')
const P_SIDE = new Path2D('M 52,-26 C 116,-46 124,46 50,30')
const P_STAR = new Path2D(
  'M 26,-14 Q 26,-6 34,-6 Q 26,-6 26,2 Q 26,-6 18,-6 Q 26,-6 26,-14 Z'
)

function makeEmblem() {
  const s = 96
  const cv = document.createElement('canvas')
  cv.width = cv.height = s
  const x = cv.getContext('2d')
  const g = x.createLinearGradient(0, 0, s, s)
  g.addColorStop(0, '#fff3d6')
  g.addColorStop(1, '#ffd49a')
  x.fillStyle = g
  x.beginPath()
  x.arc(s * 0.5, s * 0.5, s * 0.36, 0, TAU)
  x.fill()
  x.globalCompositeOperation = 'destination-out'
  x.beginPath()
  x.arc(s * 0.65, s * 0.42, s * 0.3, 0, TAU)
  x.fill()
  return cv
}

function makeGradients(ctx) {
  const lin = (x0, y0, x1, y1, stops) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1)
    stops.forEach(([o, c]) => g.addColorStop(o, c))
    return g
  }
  return {
    body: lin(-58, 0, 58, 0, [
      [0, '#3b1226'], [0.18, '#8e3556'], [0.38, '#ffb3c8'], [0.5, '#ff9db9'], [0.72, '#b64a70'], [1, '#2c0c1b'],
    ]),
    shade: lin(0, -38, 0, 46, [
      [0, 'rgba(255,255,255,0.12)'], [0.5, 'rgba(0,0,0,0)'], [1, 'rgba(10,2,6,0.55)'],
    ]),
    spout: lin(-120, -60, -60, 30, [[0, '#ffb3c8'], [0.5, '#c4577c'], [1, '#5a1c36']]),
    gold: lin(-60, -60, 60, 60, [[0, '#fff0d2'], [0.5, '#ffd9a0'], [1, '#d99aa8']]),
    handle: lin(50, -40, 120, 40, [[0, '#ffe2b8'], [0.5, '#f3b7c6'], [1, '#b8587c']]),
  }
}

export default function WateringIntro({ reveal, onTap, onWatered }) {
  const canvasRef = useRef(null)
  const barRef = useRef(null)
  const [phase, setPhase] = useState('idle') // idle | pouring | done
  const [gone, setGone] = useState(false)

  const live = useRef({ t0: null, reveal, onWatered, done: false })
  live.current.reveal = reveal
  live.current.onWatered = onWatered

  const start = () => {
    const L = live.current
    if (L.t0 != null) return
    L.t0 = performance.now()
    setPhase('pouring')
    onTap && onTap()
  }

  // unmount after the fade-out
  useEffect(() => {
    if (!reveal) return
    const id = setTimeout(() => setGone(true), 3400)
    return () => clearTimeout(id)
  }, [reveal])

  // keyboard: Enter / Space waters the flower
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        start()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    const L = live.current
    const emblem = makeEmblem()
    const G = makeGradients(ctx)

    let w = 0, h = 0, dpr = 1, c = 1, sx = 0, sy = 0
    let motes = []
    let speckles = []
    let drops = [] // water
    let splashes = [] // little droplets that jump off the soil
    let ripples = []
    let burst = []
    let flashAt = null
    let last = performance.now()
    let raf = 0
    let acc = 0 // water emission accumulator
    let wet = 0 // how wet the soil looks (0..1)

    const layout = () => {
      if (!canvas.clientWidth || !canvas.clientHeight) return
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = canvas.clientWidth
      h = canvas.clientHeight
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      // can scale: as big as fits, but the tipped can must stay inside the screen on phones
      c = Math.min(1.1, h * 0.0012, (w / 2 - 12) / 270)
      sx = w / 2
      sy = h * 0.64 // lines up with where the 3D stem starts
      motes = Array.from({ length: Math.round(Math.min(90, (w * h) / 14000)) }, () => ({
        x: Math.random() * w, y: Math.random() * h, r: 0.6 + Math.random() * 1.8,
        v: 5 + Math.random() * 12, ph: Math.random() * TAU, k: Math.random(),
      }))
      speckles = Array.from({ length: 46 }, () => {
        const a = Math.random() * TAU, d = Math.sqrt(Math.random())
        return { a, d, s: 0.5 + Math.random() * 1.1, o: 0.06 + Math.random() * 0.14 }
      })
    }
    layout()
    const ro = new ResizeObserver(layout)
    ro.observe(canvas)

    const groundY = (x) => {
      const rx = 78 * c
      const u = clamp(Math.abs(x - sx) / rx, 0, 1)
      return sy + 8 * c - 20 * c * (1 - u * u)
    }

    // ---- scene pieces ---------------------------------------------------------------------
    function drawBackdrop(p, now) {
      ctx.fillStyle = '#070306'
      ctx.fillRect(0, 0, w, h)
      const R = Math.max(w, h) * 0.6
      let g = ctx.createRadialGradient(sx, sy - 70 * c, 0, sx, sy - 70 * c, R)
      g.addColorStop(0, `rgba(150,36,88,${0.26 + 0.2 * p})`)
      g.addColorStop(0.45, `rgba(70,16,46,${0.14 + 0.08 * p})`)
      g.addColorStop(1, 'rgba(7,3,6,0)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, w, h)
      // glossy floor, like the mirror under the flower: a soft elliptical sheen and a thin horizon
      ctx.save()
      ctx.beginPath()
      ctx.rect(0, sy + 4 * c, w, h - sy)
      ctx.clip()
      ctx.translate(sx, sy + 4 * c)
      ctx.scale(1, 0.55)
      g = ctx.createRadialGradient(0, 0, 0, 0, 0, w * 0.7)
      g.addColorStop(0, 'rgba(255,150,190,0.11)')
      g.addColorStop(1, 'rgba(255,150,190,0)')
      ctx.fillStyle = g
      ctx.fillRect(-w, 0, w * 2, h * 2)
      ctx.restore()
      g = ctx.createLinearGradient(sx - w * 0.45, 0, sx + w * 0.45, 0)
      g.addColorStop(0, 'rgba(255,190,215,0)')
      g.addColorStop(0.5, 'rgba(255,190,215,0.32)')
      g.addColorStop(1, 'rgba(255,190,215,0)')
      ctx.fillStyle = g
      ctx.fillRect(sx - w * 0.45, sy + 4 * c, w * 0.9, 1)
      // drifting light motes
      ctx.globalCompositeOperation = 'lighter'
      for (const m of motes) {
        m.y -= m.v * 0.016
        if (m.y < -4) { m.y = h + 4; m.x = Math.random() * w }
        const a = (0.15 + 0.5 * Math.pow(0.5 + 0.5 * Math.sin(now * 0.001 * (0.6 + m.k) + m.ph), 2)) * 0.8
        ctx.fillStyle = m.k > 0.5 ? `rgba(255,190,210,${a})` : `rgba(255,222,170,${a})`
        ctx.beginPath()
        ctx.arc(m.x + Math.sin(now * 0.0003 + m.ph) * 8, m.y, m.r, 0, TAU)
        ctx.fill()
      }
      ctx.globalCompositeOperation = 'source-over'
    }

    function drawMound(p) {
      const rx = 78 * c
      const ry = 15 * c
      // soft light under the mound
      let g = ctx.createRadialGradient(sx, sy + 10 * c, 0, sx, sy + 10 * c, rx * 1.7)
      g.addColorStop(0, `rgba(255,140,185,${0.10 + 0.12 * wet})`)
      g.addColorStop(1, 'rgba(255,140,185,0)')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(sx, sy + 10 * c, rx * 1.7, 0, TAU)
      ctx.fill()

      ctx.beginPath()
      ctx.moveTo(sx - rx, sy + 8 * c)
      ctx.bezierCurveTo(sx - rx * 0.7, sy + 2 * c, sx - rx * 0.35, sy - 12 * c, sx, sy - 12 * c)
      ctx.bezierCurveTo(sx + rx * 0.35, sy - 12 * c, sx + rx * 0.7, sy + 2 * c, sx + rx, sy + 8 * c)
      ctx.quadraticCurveTo(sx, sy + 8 * c + ry * 1.2, sx - rx, sy + 8 * c)
      ctx.closePath()
      g = ctx.createLinearGradient(0, sy - 12 * c, 0, sy + 8 * c + ry)
      g.addColorStop(0, `rgb(${lerp(98, 52, wet) | 0},${lerp(62, 28, wet) | 0},${lerp(80, 44, wet) | 0})`)
      g.addColorStop(1, `rgb(${lerp(34, 18, wet) | 0},${lerp(15, 8, wet) | 0},${lerp(26, 14, wet) | 0})`)
      ctx.fillStyle = g
      ctx.fill()
      ctx.lineWidth = 1.2
      ctx.strokeStyle = `rgba(255,200,222,${0.18 + 0.25 * wet})`
      ctx.stroke()

      // soil grain
      ctx.save()
      ctx.clip()
      for (const s of speckles) {
        const x = sx + Math.cos(s.a) * s.d * rx * 0.95
        const y = sy + 2 * c + Math.sin(s.a) * s.d * ry * 0.9
        ctx.fillStyle = `rgba(255,214,190,${s.o * (1 - 0.4 * wet)})`
        ctx.fillRect(x, y, s.s * c * 1.6, s.s * c * 1.6)
      }
      // wet sheen on top
      g = ctx.createLinearGradient(0, sy - 12 * c, 0, sy + 2 * c)
      g.addColorStop(0, `rgba(255,205,225,${0.22 * wet})`)
      g.addColorStop(1, 'rgba(255,205,225,0)')
      ctx.fillStyle = g
      ctx.fillRect(sx - rx, sy - 14 * c, rx * 2, 18 * c)
      ctx.restore()
    }

    function drawRipples(dt) {
      ctx.lineWidth = 1.1
      for (let i = ripples.length - 1; i >= 0; i--) {
        const r = ripples[i]
        r.r += 46 * c * dt
        r.a -= 0.95 * dt
        if (r.a <= 0) { ripples.splice(i, 1); continue }
        ctx.strokeStyle = `rgba(255,214,230,${r.a * 0.55})`
        ctx.beginPath()
        ctx.ellipse(r.x, r.y, r.r, r.r * 0.26, 0, 0, TAU)
        ctx.stroke()
      }
    }

    function drawSeed(p, now) {
      const pulse = 0.5 + 0.5 * Math.sin(now * 0.0026)
      const cx = sx, cy = sy - 15 * c
      const shrink = 1 - 0.85 * smooth(0.4, 0.75, p)
      ctx.globalCompositeOperation = 'lighter'
      const R = (46 + 70 * p + 8 * pulse) * c
      const g = ctx.createRadialGradient(cx, cy - 6 * c, 0, cx, cy - 6 * c, R)
      g.addColorStop(0, `rgba(255,170,205,${0.42 + 0.3 * p + 0.1 * pulse})`)
      g.addColorStop(1, 'rgba(255,170,205,0)')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(cx, cy - 6 * c, R, 0, TAU)
      ctx.fill()
      ctx.globalCompositeOperation = 'source-over'

      if (shrink > 0.02) {
        ctx.save()
        ctx.translate(cx, cy)
        ctx.scale(c * shrink, c * shrink)
        ctx.rotate(-0.25)
        const sg = ctx.createLinearGradient(-6, -10, 6, 10)
        sg.addColorStop(0, '#fff3dc')
        sg.addColorStop(0.55, '#ffc1d3')
        sg.addColorStop(1, '#e27aa0')
        ctx.fillStyle = sg
        ctx.beginPath()
        ctx.moveTo(0, -11)
        ctx.bezierCurveTo(8, -4, 7, 8, 0, 10)
        ctx.bezierCurveTo(-7, 8, -8, -4, 0, -11)
        ctx.fill()
        ctx.restore()
      }

      // the sprout that wakes up while it drinks
      const sp = smooth(0.28, 1, p)
      if (sp > 0) {
        const H = 46 * c * sp
        const topX = sx + 5 * c * sp
        const topY = sy - 14 * c - H
        ctx.save()
        ctx.lineCap = 'round'
        ctx.globalCompositeOperation = 'lighter'
        ctx.strokeStyle = `rgba(255,205,222,${0.35 + 0.4 * sp})`
        ctx.lineWidth = 5 * c
        ctx.beginPath()
        ctx.moveTo(sx, sy - 12 * c)
        ctx.quadraticCurveTo(sx - 5 * c * sp, sy - 14 * c - H * 0.55, topX, topY)
        ctx.stroke()
        ctx.globalCompositeOperation = 'source-over'
        ctx.strokeStyle = '#ffe1ec'
        ctx.lineWidth = 1.8 * c
        ctx.beginPath()
        ctx.moveTo(sx, sy - 12 * c)
        ctx.quadraticCurveTo(sx - 5 * c * sp, sy - 14 * c - H * 0.55, topX, topY)
        ctx.stroke()
        // two tiny leaves
        const lp = smooth(0.62, 1, p)
        if (lp > 0) {
          for (const s of [-1, 1]) {
            ctx.save()
            ctx.translate(sx + (s > 0 ? 3 : -3) * c, sy - 14 * c - H * 0.62)
            ctx.rotate(s * (0.9 - 0.25 * lp))
            const lg = ctx.createLinearGradient(0, 0, 0, -14 * c)
            lg.addColorStop(0, '#ffc1d3')
            lg.addColorStop(1, '#fff0d4')
            ctx.fillStyle = lg
            ctx.beginPath()
            ctx.ellipse(0, -7 * c * lp, 3.6 * c * lp, 8 * c * lp, 0, 0, TAU)
            ctx.fill()
            ctx.restore()
          }
        }
        // tip glow
        ctx.globalCompositeOperation = 'lighter'
        const tg = ctx.createRadialGradient(topX, topY, 0, topX, topY, 16 * c)
        tg.addColorStop(0, 'rgba(255,235,210,0.9)')
        tg.addColorStop(1, 'rgba(255,200,215,0)')
        ctx.fillStyle = tg
        ctx.beginPath()
        ctx.arc(topX, topY, 16 * c, 0, TAU)
        ctx.fill()
        ctx.restore()
      }
    }

    // world position of a point in the can's local space
    const toWorld = (pv, ang, lx, ly) => {
      const cs = Math.cos(ang), sn = Math.sin(ang)
      return { x: pv.x + (lx * cs - ly * sn) * c, y: pv.y + (lx * sn + ly * cs) * c }
    }

    function drawCan(pv, ang, alpha, now) {
      if (alpha <= 0.01) return
      // soft halo around the can
      ctx.save()
      ctx.globalAlpha = alpha
      ctx.globalCompositeOperation = 'lighter'
      const hg = ctx.createRadialGradient(pv.x, pv.y, 0, pv.x, pv.y, 170 * c)
      hg.addColorStop(0, 'rgba(255,140,185,0.2)')
      hg.addColorStop(1, 'rgba(255,140,185,0)')
      ctx.fillStyle = hg
      ctx.beginPath()
      ctx.arc(pv.x, pv.y, 170 * c, 0, TAU)
      ctx.fill()
      ctx.globalCompositeOperation = 'source-over'

      ctx.translate(pv.x, pv.y)
      ctx.rotate(ang)
      ctx.scale(c, c)
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'

      // handles (behind the body)
      ctx.strokeStyle = G.handle
      ctx.lineWidth = 7
      ctx.stroke(P_TOP)
      ctx.lineWidth = 11
      ctx.stroke(P_SIDE)
      ctx.strokeStyle = 'rgba(255,244,222,0.55)'
      ctx.lineWidth = 1.6
      ctx.stroke(P_TOP)
      ctx.lineWidth = 2.4
      ctx.stroke(P_SIDE)

      // spout
      ctx.fillStyle = G.spout
      ctx.fill(P_SPOUT)
      ctx.strokeStyle = 'rgba(255,226,184,0.5)'
      ctx.lineWidth = 1.1
      ctx.stroke(P_SPOUT)

      // body
      ctx.fillStyle = G.body
      ctx.fill(P_BODY)
      ctx.fillStyle = G.shade
      ctx.fill(P_BODY)
      ctx.strokeStyle = 'rgba(255,226,184,0.6)'
      ctx.lineWidth = 1.3
      ctx.stroke(P_BODY)

      // gold bands
      ctx.strokeStyle = 'rgba(255,226,184,0.85)'
      ctx.lineWidth = 1.7
      ctx.beginPath()
      ctx.moveTo(-56.6, -27)
      ctx.quadraticCurveTo(0, -19, 56.6, -27)
      ctx.moveTo(-51.3, 32)
      ctx.quadraticCurveTo(0, 40, 51.3, 32)
      ctx.stroke()

      // opening
      ctx.fillStyle = '#1b0710'
      ctx.beginPath()
      ctx.ellipse(0, -38, 52, 9, 0, 0, TAU)
      ctx.fill()
      ctx.fillStyle = 'rgba(255,170,200,0.22)'
      ctx.beginPath()
      ctx.ellipse(0, -37, 44, 5.5, 0, 0, TAU)
      ctx.fill()
      ctx.strokeStyle = G.gold
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.ellipse(0, -38, 52, 9, 0, 0, TAU)
      ctx.stroke()

      // crescent moon (Tsuki) + a little star
      ctx.globalAlpha = alpha * 0.96
      ctx.drawImage(emblem, -21, -9, 42, 42)
      ctx.fillStyle = '#fff0d2'
      ctx.fill(P_STAR)
      ctx.globalAlpha = alpha

      // sprinkler rose
      ctx.fillStyle = G.gold
      ctx.fill(P_ROSE)
      ctx.strokeStyle = 'rgba(120,40,70,0.5)'
      ctx.lineWidth = 0.9
      ctx.stroke(P_ROSE)
      ctx.strokeStyle = '#fff4dc'
      ctx.lineWidth = 3
      ctx.stroke(P_LIP)
      ctx.fillStyle = 'rgba(70,20,40,0.75)'
      for (let i = -3; i <= 3; i++) {
        const q = ROSE.x + PERP.x * i * 5.2 - DIR.x * 4
        const r = ROSE.y + PERP.y * i * 5.2 - DIR.y * 4
        ctx.beginPath()
        ctx.arc(q, r, 1.1, 0, TAU)
        ctx.fill()
      }
      ctx.restore()
    }

    function emitWater(pv, ang, dt) {
      const rate = 190 // drops per second
      acc += rate * dt
      const cs = Math.cos(ang), sn = Math.sin(ang)
      const dx = DIR.x * cs - DIR.y * sn
      const dy = DIR.x * sn + DIR.y * cs
      while (acc >= 1) {
        acc -= 1
        const s = (Math.random() * 2 - 1) * 0.92
        const o = toWorld(pv, ang, ROSE.x + PERP.x * 19 * s, ROSE.y + PERP.y * 19 * s)
        const v = (150 + Math.random() * 24) * c
        drops.push({
          x: o.x, y: o.y, px: o.x, py: o.y,
          vx: dx * v + (Math.random() - 0.5) * 12 * c,
          vy: dy * v + (Math.random() - 0.5) * 12 * c - 4 * c,
          w: 0.8 + Math.random() * 1.3,
        })
      }
    }

    function stepWater(dt) {
      const g = 1500 * c
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i]
        d.px = d.x
        d.py = d.y
        d.vy += g * dt
        d.x += d.vx * dt
        d.y += d.vy * dt
        const gy = groundY(d.x)
        if (d.y >= gy && Math.abs(d.x - sx) < 78 * c * 1.15) {
          // splash on the soil
          if (Math.random() < 0.28) {
            for (let k = 0; k < 2; k++) {
              splashes.push({
                x: d.x, y: gy, vx: (Math.random() - 0.5) * 70 * c, vy: -(40 + Math.random() * 90) * c, life: 0.5 + Math.random() * 0.3,
              })
            }
          }
          if (Math.random() < 0.1) ripples.push({ x: d.x, y: gy + 1 * c, r: 2 * c, a: 1 })
          drops.splice(i, 1)
        } else if (d.y > sy + 40 * c || d.x < -50) {
          drops.splice(i, 1)
        }
      }
      for (let i = splashes.length - 1; i >= 0; i--) {
        const s = splashes[i]
        s.vy += g * 0.7 * dt
        s.x += s.vx * dt
        s.y += s.vy * dt
        s.life -= dt
        if (s.life <= 0 || (s.vy > 0 && s.y > groundY(s.x) + 2 * c)) splashes.splice(i, 1)
      }
    }

    function drawWater() {
      ctx.globalCompositeOperation = 'lighter'
      ctx.lineCap = 'round'
      for (const d of drops) {
        ctx.strokeStyle = 'rgba(210,232,255,0.55)'
        ctx.lineWidth = d.w * c * 1.9
        ctx.beginPath()
        ctx.moveTo(d.px - d.vx * 0.012, d.py - d.vy * 0.012)
        ctx.lineTo(d.x, d.y)
        ctx.stroke()
        ctx.strokeStyle = 'rgba(255,236,245,0.7)'
        ctx.lineWidth = d.w * c * 0.6
        ctx.beginPath()
        ctx.moveTo(d.px, d.py)
        ctx.lineTo(d.x, d.y)
        ctx.stroke()
      }
      for (const s of splashes) {
        ctx.fillStyle = `rgba(255,228,240,${clamp(s.life * 1.6) * 0.8})`
        ctx.beginPath()
        ctx.arc(s.x, s.y, 1.5 * c, 0, TAU)
        ctx.fill()
      }
      ctx.globalCompositeOperation = 'source-over'
    }

    function drawFlash(now, dt) {
      if (flashAt == null) return
      const k = (now - flashAt) / 1700
      if (k >= 1 && !burst.length) return
      ctx.globalCompositeOperation = 'lighter'
      if (k < 1) {
        const R = lerp(30, 420, easeOut(k)) * c
        const g = ctx.createRadialGradient(sx, sy - 40 * c, 0, sx, sy - 40 * c, R)
        g.addColorStop(0, `rgba(255,225,236,${(1 - k) * 0.55})`)
        g.addColorStop(0.4, `rgba(255,150,195,${(1 - k) * 0.22})`)
        g.addColorStop(1, 'rgba(255,150,195,0)')
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.arc(sx, sy - 40 * c, R, 0, TAU)
        ctx.fill()
      }
      for (let i = burst.length - 1; i >= 0; i--) {
        const b = burst[i]
        b.vx *= 1 - 1.1 * dt
        b.vy = b.vy * (1 - 1.1 * dt) - 14 * c * dt
        b.x += b.vx * dt
        b.y += b.vy * dt
        b.life -= dt
        if (b.life <= 0) { burst.splice(i, 1); continue }
        const a = clamp(b.life / b.max)
        ctx.fillStyle = b.warm ? `rgba(255,226,184,${a * 0.9})` : `rgba(255,179,200,${a * 0.9})`
        ctx.beginPath()
        ctx.arc(b.x, b.y, b.r * c * (0.5 + 0.5 * a), 0, TAU)
        ctx.fill()
      }
      ctx.globalCompositeOperation = 'source-over'
    }

    // ---- main loop ------------------------------------------------------------------------
    const frame = (now) => {
      if (!canvas.isConnected) return // the scene has faded out and been removed
      raf = requestAnimationFrame(frame)
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now

      const el = L.t0 == null ? 0 : (now - L.t0) / 1000
      const started = L.t0 != null

      // pour progress 0..1
      const p = started ? clamp((el - POUR_AT) / POUR_FOR) : 0
      const pouring = started && el >= POUR_AT && el < POUR_END

      // tilt: in, hold, out
      let tilt = 0
      if (started) {
        tilt = el < POUR_END ? easeInOut(clamp(el / TILT_IN)) : 1 - easeInOut(clamp((el - POUR_END) / TILT_OUT))
      }
      const ang = -MAX_TILT * tilt

      // can pose: hovers above the seed, then slides a little to its pouring spot
      const idleBob = started ? 0 : Math.sin(now * 0.0017) * 5 * c
      const idleTurn = started ? 0 : Math.sin(now * 0.0011) * 0.025
      const aimX = sx + 66 * c // where the rose must be so that the stream lands on the seed
      const aimY = sy - 150 * c
      const rotated = (a) => ({
        x: (ROSE.x * Math.cos(a) - ROSE.y * Math.sin(a)) * c,
        y: (ROSE.x * Math.sin(a) + ROSE.y * Math.cos(a)) * c,
      })
      const rp = rotated(-MAX_TILT)
      const pourPivot = { x: aimX - rp.x, y: aimY - rp.y }
      const idlePivot = { x: sx + 178 * c, y: sy - 188 * c }
      const slide = easeInOut(clamp(el / TILT_IN))
      const pv = {
        x: lerp(idlePivot.x, pourPivot.x, started ? slide : 0),
        y: lerp(idlePivot.y, pourPivot.y, started ? slide : 0) + idleBob,
      }
      const away = started ? smooth(POUR_END + 0.8, POUR_END + 2.0, el) : 0
      pv.x += away * 60 * c
      pv.y -= away * 40 * c
      const canAlpha = 1 - away

      // water
      if (pouring) emitWater(pv, ang + idleTurn, dt)
      else acc = 0
      stepWater(dt)
      wet = clamp(wet + (pouring ? dt / POUR_FOR : 0) * 1.0, 0, 1)
      if (started && el > POUR_END) wet = Math.max(wet, 1)

      // the flash when she is done
      if (started && el >= POUR_END && flashAt == null) {
        flashAt = now
        for (let i = 0; i < 80; i++) {
          const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6
          const v = (40 + Math.random() * 220) * c
          burst.push({
            x: sx + (Math.random() - 0.5) * 8 * c, y: sy - 30 * c,
            vx: Math.cos(a) * v, vy: Math.sin(a) * v,
            life: 1.6 + Math.random() * 1.8, max: 3.4, r: 0.8 + Math.random() * 2.2, warm: Math.random() > 0.5,
          })
        }
        // seed -> sprout glow stays; tell the app the flower may start
        if (!L.done) {
          L.done = true
          setPhase('done')
          L.onWatered && L.onWatered()
        }
      }

      // progress bar under the title
      if (barRef.current) barRef.current.style.transform = `scaleX(${p})`

      // ---- draw ----
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      drawBackdrop(p, now)
      drawMound(p)
      drawRipples(dt)
      drawSeed(p, now)
      drawWater()
      drawCan(pv, ang + idleTurn, canAlpha, now)
      drawFlash(now, dt)
    }
    raf = requestAnimationFrame(frame)

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [])

  if (gone) return null
  return (
    <div
      className={`intro ${phase} ${reveal ? 'reveal' : ''}`}
      onPointerDown={start}
      role="button"
      tabIndex={0}
      aria-label="Water the flower"
    >
      <canvas ref={canvasRef} />
      <div className="intro-text">
        <div className="intro-for">for my Tsuki</div>
        <h1 className="intro-title">Water the flower</h1>
        <div className="intro-sub">
          <div className="intro-hint">tap the watering can</div>
          <div className="intro-bar"><i ref={barRef} /></div>
        </div>
      </div>
    </div>
  )
}
