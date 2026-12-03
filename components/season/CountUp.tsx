'use client'

import { useEffect, useRef, useState } from 'react'

/** Animated number that counts up from 0 when it scrolls into view. */
export default function CountUp({
  value,
  duration = 1600,
  delay = 0,
  prefix = '',
  className,
}: {
  value: number
  duration?: number
  delay?: number
  prefix?: string
  className?: string
}) {
  const [display, setDisplay] = useState(value)
  const ref = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    setDisplay(0)
    let raf = 0
    let timer: ReturnType<typeof setTimeout> | undefined
    const run = () => {
      const start = performance.now()
      const step = (now: number) => {
        const t = Math.min((now - start) / duration, 1)
        const eased = 1 - Math.pow(1 - t, 3)
        setDisplay(Math.round(value * eased))
        if (t < 1) raf = requestAnimationFrame(step)
      }
      raf = requestAnimationFrame(step)
    }

    const io = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) {
        io.disconnect()
        timer = setTimeout(run, delay)
      }
    }, { threshold: 0.3 })
    io.observe(el)

    return () => {
      io.disconnect()
      if (timer) clearTimeout(timer)
      cancelAnimationFrame(raf)
    }
  }, [value, duration, delay])

  return (
    <span ref={ref} className={className}>
      {prefix}{display.toLocaleString('en-US')}
    </span>
  )
}
