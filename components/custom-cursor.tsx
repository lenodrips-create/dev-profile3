"use client"

import * as React from "react"

// A gray cursor for mouse and trackpad users: a small dot that follows the
// pointer exactly, inside a soft ring that trails it a little. Over links and
// buttons the ring grows; while the mouse is held it tightens. Touch screens
// keep their normal behaviour.

const INTERACTIVE = "a, button, [role=button], [role=option], input, select, textarea, label"

export function CustomCursor() {
  const dot = React.useRef<HTMLDivElement>(null)
  const ring = React.useRef<HTMLDivElement>(null)
  const [enabled, setEnabled] = React.useState(false)

  React.useEffect(() => {
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)")
    const read = () => setEnabled(fine.matches)
    read()
    fine.addEventListener("change", read)
    return () => fine.removeEventListener("change", read)
  }, [])

  React.useEffect(() => {
    if (!enabled) return
    const root = document.documentElement
    root.classList.add("custom-cursor")
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches

    const pointer = { x: -100, y: -100 }
    const trail = { x: -100, y: -100 }
    let visible = false
    let hovering = false
    let pressed = false
    let frame = 0

    const paint = () => {
      frame = requestAnimationFrame(paint)
      const k = reduced ? 1 : 0.2
      trail.x += (pointer.x - trail.x) * k
      trail.y += (pointer.y - trail.y) * k
      const scale = pressed ? 0.75 : hovering ? 1.8 : 1
      if (dot.current) {
        dot.current.style.transform = `translate3d(${pointer.x}px, ${pointer.y}px, 0) translate(-50%, -50%)`
        dot.current.style.opacity = visible ? "1" : "0"
      }
      if (ring.current) {
        ring.current.style.transform = `translate3d(${trail.x}px, ${trail.y}px, 0) translate(-50%, -50%) scale(${scale})`
        ring.current.style.opacity = visible ? (hovering ? "0.55" : "1") : "0"
      }
    }

    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" && event.pointerType !== "pen") return
      pointer.x = event.clientX
      pointer.y = event.clientY
      if (!visible) {
        trail.x = pointer.x
        trail.y = pointer.y
        visible = true
      }
      hovering = event.target instanceof Element && event.target.closest(INTERACTIVE) !== null
    }
    const onDown = () => (pressed = true)
    const onUp = () => (pressed = false)
    const onLeave = () => (visible = false)

    window.addEventListener("pointermove", onMove, { passive: true })
    window.addEventListener("pointerdown", onDown)
    window.addEventListener("pointerup", onUp)
    document.addEventListener("pointerleave", onLeave)
    window.addEventListener("blur", onLeave)
    frame = requestAnimationFrame(paint)

    return () => {
      cancelAnimationFrame(frame)
      root.classList.remove("custom-cursor")
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerdown", onDown)
      window.removeEventListener("pointerup", onUp)
      document.removeEventListener("pointerleave", onLeave)
      window.removeEventListener("blur", onLeave)
    }
  }, [enabled])

  if (!enabled) return null

  return (
    <>
      <div
        ref={ring}
        aria-hidden="true"
        className="pointer-events-none fixed top-0 left-0 z-[1000] size-9 rounded-full border-[1.5px] border-neutral-500/80 opacity-0 transition-[opacity,scale] duration-200"
      />
      <div
        ref={dot}
        aria-hidden="true"
        className="pointer-events-none fixed top-0 left-0 z-[1000] size-2 rounded-full bg-neutral-500 opacity-0 transition-opacity duration-200"
      />
    </>
  )
}

export default CustomCursor
