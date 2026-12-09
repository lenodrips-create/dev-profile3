"use client"

import * as React from "react"
import Lenis from "lenis"
import { usePathname } from "next/navigation"

// Scrolling with momentum: a wheel or trackpad flick keeps the page gliding after
// the gesture ends and eases to a stop, instead of halting the moment it is let
// go. Touch screens keep their own native momentum; reduced motion keeps normal
// scrolling.
export function SmoothScroll() {
  const pathname = usePathname()
  const lenisRef = React.useRef<Lenis | null>(null)

  React.useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const lenis = new Lenis({ lerp: 0.06, wheelMultiplier: 1, smoothWheel: true })
    lenisRef.current = lenis
    let frame = 0
    const raf = (time: number) => {
      lenis.raf(time)
      frame = requestAnimationFrame(raf)
    }
    frame = requestAnimationFrame(raf)

    // the full-screen menu locks the page (overflow hidden on body): pause the glide with it
    const lock = new MutationObserver(() => {
      if (document.body.style.overflow === "hidden") lenis.stop()
      else lenis.start()
    })
    lock.observe(document.body, { attributes: true, attributeFilter: ["style"] })

    return () => {
      cancelAnimationFrame(frame)
      lock.disconnect()
      lenis.destroy()
      lenisRef.current = null
    }
  }, [])

  // a new page starts at the top
  React.useEffect(() => {
    lenisRef.current?.scrollTo(0, { immediate: true })
  }, [pathname])

  return null
}

export default SmoothScroll
