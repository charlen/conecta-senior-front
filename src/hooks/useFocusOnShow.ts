import { useEffect, useRef } from 'react'

/**
 * Moves the focus to a message when it appears (e.g. "Pronto! Sua candidatura foi enviada").
 * Use after a confirmation dialog whose trigger button disappears: without it the focus falls
 * to the top of the page and keyboard/screen-reader users lose their place.
 * Put the ref on an element with tabIndex={-1}.
 */
export function useFocusOnShow<T extends HTMLElement>(value: unknown) {
  const ref = useRef<T>(null)
  useEffect(() => {
    if (value) ref.current?.focus()
  }, [value])
  return ref
}
