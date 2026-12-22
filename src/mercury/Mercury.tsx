import { useEffect, useRef, useState } from 'react'
import frag from '../shaders/mercury.frag.glsl?raw'
import { decodeHdr } from './hdr'
import { morphIndex } from './shapes'
import { mercury } from './store'

const VERT = `#version 300 es
in vec2 aPos; void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }`

function compile(gl: WebGL2RenderingContext, type: number, src: string) {
  const s = gl.createShader(type)!
  gl.shaderSource(s, src)
  gl.compileShader(s)
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader error')
  return s
}

const reduceMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Full-viewport transparent canvas above the content (pointer-events: none).
 * Draws the droplet inside the current anchor's box; glides between anchors.
 */
export default function Mercury() {
  const ref = useRef<HTMLCanvasElement>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const canvas = ref.current!
    const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: false, alpha: true, powerPreference: 'high-performance' })
    if (!gl) {
      setFailed(true)
      return
    }
    let prog: WebGLProgram
    try {
      prog = gl.createProgram()!
      gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VERT))
      gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, frag))
      gl.linkProgram(prog)
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) ?? 'link error')
    } catch (e) {
      console.warn('mercury disabled:', e)
      setFailed(true)
      return
    }
    gl.useProgram(prog)
    const buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const loc = gl.getAttribLocation(prog, 'aPos')
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
    const U = (n: string) => gl.getUniformLocation(prog, n)
    const u = {
      res: U('uRes'), center: U('uCenter'), radius: U('uRadius'), time: U('uTime'), pointer: U('uPointer'),
      a: U('uShapeA'), b: U('uShapeB'), mix: U('uMix'), pulse: U('uPulse'), irid: U('uIrid'),
      progress: U('uProgress'), envRot: U('uEnvRot'), env: U('uEnv'),
    }

    // Environment: neutral grey until the HDRI arrives.
    const tex = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([90, 90, 96, 255]))
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.uniform1i(u.env, 0)
    let cancelled = false
    fetch('/hdri/studio.hdr')
      .then((r) => r.arrayBuffer())
      .then((ab) => {
        if (cancelled) return
        const img = decodeHdr(ab)
        gl.bindTexture(gl.TEXTURE_2D, tex)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, img.width, img.height, 0, gl.RGBA, gl.HALF_FLOAT, img.data)
        dirty = true
      })
      .catch(() => {})

    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.enable(gl.SCISSOR_TEST)

    // Weak or software GPUs get a static render (redrawn only when something changes).
    const dbg = gl.getExtension('WEBGL_debug_renderer_info')
    const renderer = String(dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER))
    let lowPower = /swiftshader|llvmpipe|software|basic render/i.test(renderer)
    let dpr = Math.min(window.devicePixelRatio || 1, lowPower ? 1 : 1.5)
    const resize = () => {
      canvas.width = Math.round(innerWidth * dpr)
      canvas.height = Math.round(innerHeight * dpr)
      dirty = true
    }
    let dirty = true
    resize()
    addEventListener('resize', resize)

    // Smoothed state
    const cur = { x: innerWidth / 2, y: innerHeight / 2, r: 0, px: 0, py: 0, irid: 0, progress: 0, rot: 0 }
    let shapeA = morphIndex(mercury.get().shape)
    let shapeB = shapeA
    let mixT = 1
    let morphStart = 0
    let pointer = { x: -9999, y: -9999 }
    const onPointer = (e: PointerEvent) => {
      pointer = { x: e.clientX, y: e.clientY }
      dirty = true
    }
    addEventListener('pointermove', onPointer, { passive: true })
    const unsub = mercury.subscribe(() => {
      const target = morphIndex(mercury.get().shape)
      if (target !== shapeB) {
        shapeA = mixT > 0.5 ? shapeB : shapeA // morph on from whichever form dominates now
        shapeB = target
        mixT = 0
        morphStart = performance.now()
      }
      dirty = true
    })

    const reduced = reduceMotion()
    let raf = 0
    let last = performance.now()
    let slowFrames = 0
    let frames = 0
    const start = performance.now()

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(0.05, (now - last) / 1000)
      if (frames++ > 10 && now - last > 40) slowFrames++
      last = now
      if (slowFrames > 20 && !lowPower) {
        if (dpr > 0.75) dpr = 0.75
        else lowPower = true
        slowFrames = 0
        resize()
      }
      const s = mercury.get()
      const el = s.anchor
      let tx = cur.x, ty = cur.y, tr = 0
      const b = el && el.isConnected ? el.getBoundingClientRect() : null
      if (b && b.width > 0 && b.height > 0) {
        tx = b.left + b.width / 2
        ty = b.top + b.height / 2
        tr = (Math.min(b.width, b.height) / 2) * s.scale
      }
      const k = reduced ? 1 : 1 - Math.exp(-dt * 7)
      const moving = Math.abs(tx - cur.x) + Math.abs(ty - cur.y) + Math.abs(tr - cur.r) > 0.3
      if (cur.r < 1 && tr > 0) {
        cur.x = tx
        cur.y = ty
      }
      cur.x += (tx - cur.x) * k
      cur.y += (ty - cur.y) * k
      cur.r += (tr - cur.r) * (tr === 0 && !reduced ? 1 - Math.exp(-dt * 16) : k)
      let px = 0, py = 0
      if (cur.r > 1 && pointer.x > -9000) {
        px = (pointer.x - cur.x) / (cur.r * 2.2)
        py = -(pointer.y - cur.y) / (cur.r * 2.2)
        const l = Math.hypot(px, py)
        if (l > 1) { px /= l; py /= l }
      }
      cur.px += (px - cur.px) * (reduced ? 1 : 1 - Math.exp(-dt * 4))
      cur.py += (py - cur.py) * (reduced ? 1 : 1 - Math.exp(-dt * 4))
      cur.irid += (s.irid - cur.irid) * (reduced ? 1 : 1 - Math.exp(-dt * 3))
      cur.progress += (s.progress - cur.progress) * (reduced ? 1 : 1 - Math.exp(-dt * 6))
      cur.rot += dt * 0.05 + (cur.px * dt) * 0.4
      if (mixT < 1) {
        mixT = reduced ? 1 : Math.min(1, (now - morphStart) / 1100)
        if (mixT >= 1) shapeA = shapeB
      }
      const pulseAge = mercury.pulseAge()
      const pulse = pulseAge < 900 ? Math.sin((pulseAge / 900) * Math.PI) : 0

      const still = reduced || lowPower
      if (lowPower && mixT < 1) mixT = 1
      if (lowPower) {
        cur.x = tx
        cur.y = ty
        cur.r = tr
      }
      const animating = !still || moving || mixT < 1 || dirty
      if (!animating) return
      dirty = false
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.scissor(0, 0, canvas.width, canvas.height)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      if (cur.r < 1) return
      // Only shade a box around the droplet.
      const half = Math.ceil(cur.r * dpr * 2.3)
      const cx = Math.round(cur.x * dpr)
      const cy = Math.round(canvas.height - cur.y * dpr)
      gl.scissor(cx - half, cy - half, half * 2, half * 2)
      gl.uniform2f(u.res, canvas.width, canvas.height)
      gl.uniform2f(u.center, cur.x * dpr, canvas.height - cur.y * dpr)
      gl.uniform1f(u.radius, cur.r * dpr)
      gl.uniform1f(u.time, still ? 2.0 : (now - start) / 1000)
      gl.uniform2f(u.pointer, cur.px, cur.py)
      gl.uniform1f(u.a, shapeA)
      gl.uniform1f(u.b, shapeB)
      gl.uniform1f(u.mix, shapeA === shapeB ? 0 : mixT)
      gl.uniform1f(u.pulse, pulse)
      gl.uniform1f(u.irid, cur.irid)
      gl.uniform1f(u.progress, cur.progress)
      gl.uniform1f(u.envRot, cur.rot + cur.px * 0.6)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    raf = requestAnimationFrame(frame)
    const onVis = () => {
      cancelAnimationFrame(raf)
      if (!document.hidden) {
        last = performance.now()
        raf = requestAnimationFrame(frame)
      }
    }
    document.addEventListener('visibilitychange', onVis)
    return () => {
      cancelled = true
      cancelAnimationFrame(raf)
      removeEventListener('resize', resize)
      removeEventListener('pointermove', onPointer)
      document.removeEventListener('visibilitychange', onVis)
      unsub()
      gl.deleteProgram(prog)
      gl.deleteTexture(tex)
      gl.deleteBuffer(buf)
    }
  }, [])

  if (failed) return <StaticMercury />
  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 z-30 h-full w-full" />
}

/** No WebGL2: a still chrome bead drawn with gradients, following the anchor. */
function StaticMercury() {
  const [box, setBox] = useState<DOMRect | null>(null)
  useEffect(() => {
    let raf = 0
    const tick = () => {
      const el = mercury.get().anchor
      setBox(el?.isConnected ? el.getBoundingClientRect() : null)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])
  // A hidden anchor has a zero-size box: draw nothing (its shadow alone left a speck on screen).
  if (!box || box.width < 2 || box.height < 2) return null
  const r = (Math.min(box.width, box.height) / 2) * mercury.get().scale * 0.82
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed z-30 rounded-full"
      style={{
        left: box.left + box.width / 2 - r,
        top: box.top + box.height / 2 - r,
        width: r * 2,
        height: r * 2,
        background:
          'radial-gradient(circle at 34% 28%, #fff 0 6%, #dfe2e8 14%, #8a8e98 38%, #2a2c32 62%, #9ea2ac 84%, #e6e8ee 100%)',
        boxShadow: 'inset -8px -14px 30px rgba(0,0,0,.55), 0 24px 50px -20px rgba(0,0,0,.9)',
      }}
    />
  )
}
