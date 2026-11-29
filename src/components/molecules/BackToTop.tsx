import { useEffect, useState, type RefObject } from 'react'
import { IconArrowUp } from '../atoms/icons'

type BackToTopProps = {
  /** Receives focus after the jump, so keyboard and screen reader users start over from the top */
  focusRef: RefObject<HTMLElement | null>
  /** Scroll (px) after which the button appears; defaults to one screen */
  threshold?: number
}

/** Floating "Voltar ao topo" button, only rendered (and tabbable) after the person scrolls down. */
export function BackToTop({ focusRef, threshold }: BackToTopProps) {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const update = () => setVisible(window.scrollY > (threshold ?? window.innerHeight))
    update()
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [threshold])

  if (!visible) return null

  const goTop = () => {
    const reduce = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })
    focusRef.current?.focus({ preventScroll: true })
  }

  return (
    <button
      type="button"
      onClick={goTop}
      className="fixed bottom-4 right-4 md:bottom-8 md:right-8 z-40 inline-flex min-h-[56px] items-center gap-3 rounded-full bg-primary px-6 text-xl font-semibold text-white shadow-lg hover:bg-blue-700 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-slate-900 cursor-pointer"
    >
      <IconArrowUp size={26} />
      Voltar ao topo
    </button>
  )
}
