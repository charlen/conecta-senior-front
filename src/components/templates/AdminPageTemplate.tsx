import { useState, type ReactNode } from 'react'
import { ConfirmModal } from '../molecules/ConfirmModal'
import { UserMenu } from '../molecules/UserMenu'
import { useAuth } from '../../contexts/AuthContext'
import { accountMenuItems } from '../../utils/accountMenu'
import { homePathFor } from '../../utils/roles'

/** `short`: label of the one-row mobile menu (the accessible name stays `label`). */
type NavItem = { href: string; label: string; short?: string; soon?: boolean }

export const ADMIN_NAV: NavItem[] = [
  { href: '/admin/roteiros', label: 'Roteiros' },
  { href: '/admin/ia', label: 'IA e voz' },
  { href: '/admin/entrevistas', label: 'Entrevistas' },
  { href: '/admin/metricas', label: 'Métricas' },
  { href: '/admin/qualidade', label: 'Qualidade da IA', short: 'Qualidade' }
]

type AdminPageTemplateProps = {
  children: ReactNode
  /** Menu item to highlight (its href) */
  current: string
  /** Intercepts in-app navigation (e.g. unsaved-changes guard) */
  onNavigate?: (href: string) => void
}

/** Shell of the admin panel (CS-1053): top bar, side menu on desktop, menu grid on mobile. */
export function AdminPageTemplate({ children, current, onNavigate }: AdminPageTemplateProps) {
  const { logout, userName, userEmail, role } = useAuth()
  const [logoutOpen, setLogoutOpen] = useState(false)
  const go = (href: string) => (onNavigate ? onNavigate(href) : (window.location.href = href))

  const link = (item: NavItem, compact: boolean) => {
    const active = current === item.href
    return (
      <a
        key={item.href}
        href={item.href}
        aria-current={active ? 'page' : undefined}
        aria-label={compact && item.short ? item.label : undefined}
        onClick={e => {
          e.preventDefault()
          go(item.href)
        }}
        className={`flex min-h-[48px] items-center justify-between gap-2 rounded-lg font-semibold focus:outline-none focus:ring-4 focus:ring-primary/30 ${
          compact ? 'px-2 py-2 text-base justify-center text-center whitespace-nowrap' : 'px-3 py-2.5 text-base'
        } ${active ? 'bg-primary/10 text-primary-dark' : 'text-slate-700 hover:bg-slate-100'}`}
      >
        <span>{compact && item.short ? item.short : item.label}</span>{' '}
        {item.soon && !compact && <span className="rounded-full bg-slate-200 px-2 py-0.5 text-base font-bold text-slate-600">em breve</span>}
      </a>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:shadow">
        Pular para o conteúdo
      </a>
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="max-w-7xl mx-auto flex items-center gap-4 px-4 md:px-6 h-16">
          <a
            href="/admin/roteiros"
            onClick={e => {
              e.preventDefault()
              go('/admin/roteiros')
            }}
            className="flex min-h-[48px] items-center gap-2 rounded-lg focus:outline-none focus:ring-4 focus:ring-primary/30"
          >
            <span className="hidden sm:inline text-lg font-extrabold tracking-tight text-slate-900">Conecta Sênior</span>
            <span className="rounded-md bg-amber-500 px-1.5 py-0.5 text-base font-bold uppercase tracking-wide text-slate-950">Admin</span>
          </a>
          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            {/* CS-1132: always a visible way back to the app's home (the admin's chosen area) */}
            <a
              href={homePathFor(role)}
              onClick={e => {
                e.preventDefault()
                go(homePathFor(role))
              }}
              aria-label="Voltar ao início"
              className="inline-flex min-h-[48px] items-center whitespace-nowrap rounded-lg px-2 sm:px-3 text-base font-semibold text-primary-dark underline underline-offset-4 hover:bg-primary/10 focus:outline-none focus:ring-4 focus:ring-primary/30"
            >
              <span className="sm:hidden">Início</span>
              <span className="hidden sm:inline">Voltar ao início</span>
            </a>
            <UserMenu name={userName} email={userEmail} items={accountMenuItems({ role, go, inAdmin: true, onLogout: () => setLogoutOpen(true) })} />
          </div>
        </div>
        <nav aria-label="Menu do painel" className="md:hidden grid grid-cols-3 gap-1 border-t border-slate-100 px-2 py-1.5">
          {ADMIN_NAV.map(item => link(item, true))}
        </nav>
      </header>
      <div className="max-w-7xl mx-auto px-4 md:px-6 py-6 md:py-8 md:grid md:grid-cols-[13rem_1fr] md:gap-8">
        <aside className="hidden md:block">
          <nav aria-label="Menu do painel" className="sticky top-24 flex flex-col gap-1">
            <p className="px-3 pb-2 text-base font-bold uppercase tracking-wide text-slate-500">Painel</p>
            {ADMIN_NAV.map(item => link(item, false))}
          </nav>
        </aside>
        <main id="conteudo" className="min-w-0">
          {children}
        </main>
      </div>
      <ConfirmModal
        open={logoutOpen}
        title="Sair da conta?"
        message="Você precisará entrar novamente para usar o painel."
        confirmLabel="Sair"
        onConfirm={() => {
          setLogoutOpen(false)
          logout()
        }}
        onCancel={() => setLogoutOpen(false)}
      />
    </div>
  )
}
