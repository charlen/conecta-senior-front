import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { IconChevronRight } from '../atoms/icons'

type CartaoOpcaoProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  selecionado?: boolean
  titulo: string
  descricao?: string
  /** Decorative icon (from `atoms/icons`), shown blue in a soft blue square */
  icone?: ReactNode
  /** Right chevron: the card navigates to another screen */
  seta?: boolean
}

/** Whole card is one button; its accessible name is the title followed by the description. */
export function CartaoOpcao({ selecionado, titulo, descricao, icone, seta, className = '', ...props }: CartaoOpcaoProps) {
  return (
    <button
      type="button"
      className={`group w-full text-left p-4 md:p-6 rounded-2xl border-2 min-h-[120px] flex items-center gap-4 md:gap-5 cursor-pointer transition-all
        focus:outline-none focus-visible:ring-4 focus-visible:ring-primary/30 focus-visible:border-primary
        hover:border-primary hover:bg-blue-50/60 hover:shadow-md active:scale-[0.99] active:bg-blue-50 ${
        selecionado ? 'border-primary bg-blue-50' : 'border-slate-200 bg-white shadow-sm'
      } ${className}`}
      {...props}
    >
      {icone && (
        <span className="flex items-center justify-center w-12 h-12 md:w-16 md:h-16 rounded-2xl bg-blue-100 text-primary shrink-0">
          {icone}
        </span>
      )}
      <span className="flex-1 min-w-0">
        <span className="block text-xl md:text-2xl font-bold text-text-primary">{titulo}</span>
        {descricao && <span className="block mt-1 text-lg text-text-secondary leading-snug">{descricao}</span>}
      </span>
      {seta && (
        <IconChevronRight size={24} className="-mr-1 text-slate-400 transition-colors group-hover:text-primary group-focus-visible:text-primary" />
      )}
    </button>
  )
}
