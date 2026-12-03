'use client'

import { useEffect, useRef } from 'react'

const COLORS = ['#cc0000', '#ffffff', '#fcd34d', '#f59e0b', '#94a3b8', '#111111']
export const CONFETTI_EVENT = 'season-confetti'

interface Particle {
  x: number; y: number; vx: number; vy: number
  w: number; h: number; rot: number; vr: number
  color: string; chequered: boolean; life: number
}

/**
 * Full-screen confetti burst (canvas, no dependency).
 * Fires once per browser session automatically, and again whenever
 * `window.dispatchEvent(new Event('season-confetti'))` is called.
 * Respects prefers-reduced-motion.
 */
export default function Confetti({ storageKey }: { storageKey: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    let particles: Particle[] = []
    let raf = 0

    const resize = () => {
      const dpr = window.devicePixelRatio || 1
      canvas.width = window.innerWidth * dpr
      canvas.height = window.innerHeight * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    window.addEventListener('resize', resize)

    const burst = () => {
      const W = window.innerWidth
      const H = window.innerHeight
      const spawn = (originX: number, dir: number, n: number) => {
        for (let i = 0; i < n; i++) {
          const angle = (-Math.PI / 2) + dir * (Math.random() * 0.9) + (Math.random() - 0.5) * 0.4
          const speed = 9 + Math.random() * 11
          particles.push({
            x: originX,
            y: H * 0.95,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            w: 6 + Math.random() * 6,
            h: 8 + Math.random() * 10,
            rot: Math.random() * Math.PI,
            vr: (Math.random() - 0.5) * 0.3,
            color: COLORS[Math.floor(Math.random() * COLORS.length)],
            chequered: Math.random() < 0.12,
            life: 0,
          })
        }
      }
      spawn(W * 0.05, 1, 110)
      spawn(W * 0.95, -1, 110)
      // gentle rain from the top
      for (let i = 0; i < 60; i++) {
        particles.push({
          x: Math.random() * W, y: -20 - Math.random() * H * 0.4,
          vx: (Math.random() - 0.5) * 2, vy: 2 + Math.random() * 3,
          w: 6 + Math.random() * 5, h: 8 + Math.random() * 8,
          rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.25,
          color: COLORS[Math.floor(Math.random() * COLORS.length)],
          chequered: Math.random() < 0.15, life: 0,
        })
      }
      if (!raf) raf = requestAnimationFrame(tick)
    }

    const drawChequered = (p: Particle) => {
      const s = p.w / 2
      for (let i = 0; i < 2; i++) {
        for (let j = 0; j < 2; j++) {
          ctx.fillStyle = (i + j) % 2 === 0 ? '#ffffff' : '#111111'
          ctx.fillRect(-p.w / 2 + i * s, -p.w / 2 + j * s, s, s)
        }
      }
    }

    const tick = () => {
      const H = window.innerHeight
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      particles = particles.filter(p => p.y < H + 40 && p.life < 600)
      for (const p of particles) {
        p.life++
        p.vy += 0.28
        p.vx *= 0.985
        p.vy *= 0.985
        p.x += p.vx
        p.y += p.vy
        p.rot += p.vr
        ctx.save()
        ctx.translate(p.x, p.y)
        ctx.rotate(p.rot)
        ctx.scale(1, Math.cos(p.life * 0.12)) // flutter
        if (p.chequered) drawChequered(p)
        else {
          ctx.fillStyle = p.color
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h)
        }
        ctx.restore()
      }
      if (particles.length > 0) raf = requestAnimationFrame(tick)
      else {
        raf = 0
        ctx.clearRect(0, 0, canvas.width, canvas.height)
      }
    }

    window.addEventListener(CONFETTI_EVENT, burst)

    let timer: ReturnType<typeof setTimeout> | undefined
    if (!sessionStorage.getItem(storageKey)) {
      sessionStorage.setItem(storageKey, '1')
      timer = setTimeout(burst, 700)
    }

    return () => {
      if (timer) clearTimeout(timer)
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      window.removeEventListener(CONFETTI_EVENT, burst)
    }
  }, [storageKey])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none z-[60]"
    />
  )
}

export function ConfettiButton({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(CONFETTI_EVENT))}
      className={className}
    >
      {children}
    </button>
  )
}
