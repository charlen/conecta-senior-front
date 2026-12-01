import { useState } from 'react'
import { ConfirmModal } from '../molecules/ConfirmModal'
import { UserMenu } from '../molecules/UserMenu'
import { useAuth } from '../../contexts/AuthContext'
import { accountMenuItems } from '../../utils/accountMenu'
import { Logo } from '../atoms/Logo'

/** Candidate menu. To add a screen, add one entry here (order = order on screen). */
export const CANDIDATE_LINKS: { href: string; label: string }[] = [
  { href: '/vagas', label: 'Vagas sugeridas' },
  { href: '/minhas-candidaturas', label: 'Minhas candidaturas' },
  { href: '/interesses', label: 'Interesses recebidos' },
  { href: '/meu-perfil', label: 'Meu perfil' },
  { href: '/ajuda', label: 'Ajuda' }
]

/** Header of the candidate area (sticky from md up; on phones it scrolls away to free the screen): account menu on the name (CS-1131: "Sair" with confirmation; admin also gets the panel and the area switch) and the screens menu. */
export function CandidateHeader({ current }: { current: string }) {
  const { logout, role, userName, userEmail } = useAuth()
  const [confirmOpen, setConfirmOpen] = useState(false)
  return (
    <header className="bg-white border-b border-slate-200 md:sticky md:top-0 z-50">
      <div className="max-w-7xl mx-auto px-6 pt-4 pb-2 flex items-center justify-between gap-4">
        <Logo className="h-10 sm:h-12" />
        <UserMenu size="lg" name={userName} email={userEmail} items={accountMenuItems({ role, onLogout: () => setConfirmOpen(true) })} />
      </div>
      <nav aria-label="Menu" className="max-w-7xl mx-auto px-4 pb-2">
        <ul className="grid grid-cols-2 gap-1 sm:flex sm:flex-wrap">
          {CANDIDATE_LINKS.map(link => {
            const active = link.href === current
            return (
              <li key={link.href}>
                <a
                  href={link.href}
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex min-h-[48px] items-center rounded-xl px-3 text-lg font-semibold underline-offset-4 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                    active ? 'bg-blue-50 text-blue-900 underline decoration-2' : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {link.label}
                </a>
              </li>
            )
          })}
        </ul>
      </nav>
      <ConfirmModal
        open={confirmOpen}
        title="Sair"
        message="Tem certeza que deseja sair?"
        onConfirm={() => logout()}
        onCancel={() => setConfirmOpen(false)}
      />
    </header>
  )
}
