"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"

import { cn } from "@/lib/utils"

// The site's navigation: a plain white "Menu" button at the bottom centre that
// swoops a full-screen white sheet up from the bottom of the viewport.

const LINKS: { label: string; href?: string }[] = [
  { label: "Home", href: "/" },
  { label: "Works", href: "/works" },
  { label: "About", href: "/about" },
  { label: "Contact" },
]

const SWOOP = "cubic-bezier(0.76, 0, 0.24, 1)"

export function SiteMenu() {
  const [open, setOpen] = React.useState(false)
  const pathname = usePathname()
  const menuButton = React.useRef<HTMLButtonElement>(null)
  const closeButton = React.useRef<HTMLButtonElement>(null)
  const wasOpen = React.useRef(false)
  // focus goes back to the Menu button only for keyboard users; a mouse click
  // should not leave a focus ring on it
  const byKeyboard = React.useRef(false)

  // a new page closes the menu
  React.useEffect(() => {
    setOpen(false)
  }, [pathname])

  // Escape closes; the page under the sheet does not scroll; focus moves in and back out
  React.useEffect(() => {
    if (open) {
      wasOpen.current = true
      const onKey = (event: KeyboardEvent) => {
        if (event.key === "Escape") {
          byKeyboard.current = true
          setOpen(false)
        }
      }
      const overflow = document.body.style.overflow
      document.body.style.overflow = "hidden"
      window.addEventListener("keydown", onKey)
      const focus = window.setTimeout(() => closeButton.current?.focus({ preventScroll: true }), 50)
      return () => {
        document.body.style.overflow = overflow
        window.removeEventListener("keydown", onKey)
        window.clearTimeout(focus)
      }
    }
    if (wasOpen.current) {
      wasOpen.current = false
      if (byKeyboard.current) menuButton.current?.focus({ preventScroll: true })
      else (document.activeElement as HTMLElement | null)?.blur()
      byKeyboard.current = false
    }
  }, [open])

  return (
    <>
      <button
        ref={menuButton}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls="site-menu"
        onClick={() => setOpen(true)}
        className={cn(
          "fixed bottom-6 left-1/2 z-40 -translate-x-1/2 cursor-pointer rounded-lg bg-white px-7 py-3 text-[15px] leading-none font-medium tracking-[-0.01em] text-black",
          "shadow-[0_1px_0_rgb(0_0_0/0.04),0_8px_24px_-10px_rgb(0_0_0/0.25)] ring-1 ring-black/10",
          "transition-[transform,opacity] duration-300 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-400",
          open && "pointer-events-none opacity-0",
        )}
      >
        Menu
      </button>

      <div
        id="site-menu"
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        inert={!open}
        className="fixed inset-0 z-50 bg-white text-black"
        style={{
          transform: open ? "translate3d(0, 0, 0)" : "translate3d(0, 100%, 0)",
          transition: `transform 900ms ${SWOOP}`,
          visibility: open ? "visible" : "hidden",
          transitionProperty: "transform, visibility",
          transitionDelay: open ? "0ms, 0ms" : "0ms, 900ms",
        }}
      >
        <div className="flex items-start justify-between px-6 pt-6 text-[15px] leading-none font-medium tracking-[-0.01em] md:px-10 md:pt-8 md:text-base">
          <span>© Lennon Helman, Kepler Designs</span>
          <button
            ref={closeButton}
            type="button"
            onClick={(event) => {
              byKeyboard.current = event.detail === 0
              setOpen(false)
            }}
            className="cursor-pointer leading-none outline-none hover:opacity-60 focus-visible:underline focus-visible:underline-offset-4"
          >
            Close
          </button>
        </div>

        <nav aria-label="Main" className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <ul className="pointer-events-auto flex flex-col items-center text-center">
            {LINKS.map(({ label, href }, i) => {
              const className =
                "block cursor-pointer text-[clamp(3.25rem,9vw,8rem)] leading-[1.02] font-medium tracking-[-0.045em] outline-none transition-opacity hover:opacity-50 focus-visible:underline focus-visible:decoration-2 focus-visible:underline-offset-8"
              return (
                <li
                  key={label}
                  className="overflow-hidden"
                  style={{
                    transform: open ? "translate3d(0, 0, 0)" : "translate3d(0, 40%, 0)",
                    opacity: open ? 1 : 0,
                    transition: `transform 900ms ${SWOOP} ${open ? 180 + i * 60 : 0}ms, opacity 600ms ease ${open ? 180 + i * 60 : 0}ms`,
                  }}
                >
                  {href ? (
                    <Link
                      href={href}
                      className={className}
                      aria-current={pathname === href ? "page" : undefined}
                      onClick={() => setOpen(false)}
                    >
                      {label}
                    </Link>
                  ) : (
                    <button type="button" className={className} onClick={() => setOpen(false)}>
                      {label}
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        </nav>
      </div>
    </>
  )
}

export default SiteMenu
