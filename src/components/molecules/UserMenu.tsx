import { useEffect, useId, useRef, useState } from 'react'
import { IconChevronDown } from '../atoms/icons'

export type UserMenuItem = {
  label: string
  onSelect: () => void
  /** Visual separator above the item (e.g. before "Sair") */
  separated?: boolean
}

type UserMenuProps = {
  /** Account name: the button shows the first name ("Minha conta" without a name) */
  name?: string | null
  /** Shown with the full name at the top of the open menu ("Conectado como ...") */
  email?: string | null
  items: UserMenuItem[]
  /** 'lg': candidate area (60+: text-xl, 56px targets); 'md': recruiter and admin (text-base, 48px) */
  size?: 'lg' | 'md'
}

/** First name for the button: a cut e-mail ("maria.s…") says nothing on the phone. */
export function firstName(name?: string | null): string | null {
  return name?.trim().split(/\s+/)[0] || null
}

/**
 * Account menu on the user's name (CS-1131), WAI-ARIA menu button: Enter/Space/ArrowDown open
 * and focus the first item, arrows/Home/End move, Esc or a click outside closes and returns the
 * focus to the button.
 */
export function UserMenu({ name, email, items, size = 'md' }: UserMenuProps) {
  const [open, setOpen] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLUListElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([])
  const menuId = useId()
  const first = firstName(name)
  const who = [name?.trim(), email?.trim()].filter(Boolean) as string[]
  const lg = size === 'lg'

  const focusItem = (i: number) => {
    const n = items.length
    itemRefs.current[((i % n) + n) % n]?.focus()
  }
  const close = (returnFocus = true) => {
    setOpen(false)
    if (returnFocus) buttonRef.current?.focus()
  }

  useEffect(() => {
    if (!open) return
    focusItem(0)
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node
      if (!panelRef.current?.contains(t) && !buttonRef.current?.contains(t)) close(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
    // focusItem/close only read refs and state setters: re-running on [open] is enough
  }, [open])

  const onMenuKey = (e: React.KeyboardEvent) => {
    const current = itemRefs.current.findIndex(el => el === document.activeElement)
    if (e.key === 'ArrowDown') { e.preventDefault(); focusItem(current + 1) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); focusItem(current - 1) }
    else if (e.key === 'Home') { e.preventDefault(); focusItem(0) }
    else if (e.key === 'End') { e.preventDefault(); focusItem(items.length - 1) }
    else if (e.key === 'Escape') { e.preventDefault(); close() }
    else if (e.key === 'Tab') close(false)
  }

  return (
    <div className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen(o => !o)}
        onKeyDown={e => {
          if (e.key === 'ArrowDown' && !open) { e.preventDefault(); setOpen(true) }
        }}
        className={`inline-flex max-w-[12rem] items-center gap-2 rounded-xl border border-slate-300 bg-white font-semibold text-slate-800 hover:bg-slate-50 focus:outline-none focus:ring-4 focus:ring-primary/30 cursor-pointer ${
          lg ? 'min-h-[56px] px-4 text-xl' : 'min-h-[48px] px-3 text-base'
        }`}
      >
        {first ? (
          <span className="truncate">{first}</span>
        ) : (
          <>
            <span className="sm:hidden">Conta</span>
            <span className="hidden sm:inline">Minha conta</span>
          </>
        )}
        <IconChevronDown size={lg ? 24 : 20} className={`shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div ref={panelRef} className="absolute right-0 z-[60] mt-2 w-max min-w-[16rem] max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
          {who.length > 0 && (
            <p className={`border-b border-slate-200 px-3 pb-2 pt-1 text-slate-700 ${lg ? 'text-xl' : 'text-base'}`}>
              Conectado como
              {/* zero-width space after @: long e-mails break before the domain, not mid-word */}
              {who.map(w => (
                <span key={w} className="block break-words font-semibold text-slate-900">{w.replace('@', '@\u200B')}</span>
              ))}
            </p>
          )}
        <ul
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label="Minha conta"
          onKeyDown={onMenuKey}
          className={who.length > 0 ? 'pt-1.5' : undefined}
        >
          {items.map((item, i) => (
            <li key={item.label} role="none" className={item.separated ? 'mt-1.5 border-t border-slate-200 pt-1.5' : undefined}>
              <button
                ref={el => { itemRefs.current[i] = el }}
                type="button"
                role="menuitem"
                tabIndex={-1}
                onClick={() => {
                  close(false)
                  item.onSelect()
                }}
                className={`flex w-full items-center rounded-lg text-left font-semibold text-slate-800 hover:bg-slate-100 focus:bg-blue-50 focus:outline-none focus:ring-2 focus:ring-primary/40 cursor-pointer ${
                  lg ? 'min-h-[56px] px-4 text-xl' : 'min-h-[48px] px-3 text-base'
                }`}
              >
                {item.label}
              </button>
            </li>
          ))}
        </ul>
        </div>
      )}
    </div>
  )
}
