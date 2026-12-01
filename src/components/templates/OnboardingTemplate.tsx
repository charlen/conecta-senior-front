import { useState, type ReactNode } from 'react'
import { ConfirmModal } from '../molecules/ConfirmModal'
import { UserMenu } from '../molecules/UserMenu'
import { useAuth } from '../../contexts/AuthContext'
import { accountMenuItems } from '../../utils/accountMenu'
import { Logo } from '../atoms/Logo'

type OnboardingTemplateProps = {
  title: string
  intro?: ReactNode
  children: ReactNode
  /** Navigation (Voltar / Continuar) below the card */
  footer?: ReactNode
}

/**
 * Onboarding screens outside the numbered wizard (/comecar/metodo, /comecar/voz): logo bar, card with h1 + intro, footer.
 * With a session the bar also has the account menu (CS-1131): "Sair", and for the admin the panel and the area switch.
 */
export function OnboardingTemplate({ title, intro, children, footer }: OnboardingTemplateProps) {
  const { isAuthenticated, role, userName, userEmail, logout } = useAuth()
  const [confirmOpen, setConfirmOpen] = useState(false)
  return (
    <div className="min-h-screen bg-surface">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-3xl mx-auto px-4 md:px-6 py-4 flex items-center justify-between gap-4">
          <Logo className="h-10 sm:h-12" />
          {isAuthenticated && (
            <UserMenu size="lg" name={userName} email={userEmail} items={accountMenuItems({ role, onLogout: () => setConfirmOpen(true) })} />
          )}
        </div>
      </header>
      <main className="max-w-3xl mx-auto p-4 md:p-6 md:py-10">
        <div className="pt-2 md:pt-10 md:bg-white md:rounded-3xl md:border-2 md:border-slate-200 md:p-10">
          <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight text-text-primary">{title}</h1>
          {intro && <p className="mt-3 text-xl text-text-secondary leading-relaxed">{intro}</p>}
          <div className="mt-8">{children}</div>
        </div>
        {footer && <div className="mt-6">{footer}</div>}
      </main>
      <ConfirmModal
        open={confirmOpen}
        title="Sair"
        message="Tem certeza que deseja sair?"
        onConfirm={() => logout()}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  )
}
