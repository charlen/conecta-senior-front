import type { ProfileSectionStatus } from '../../utils/profileSections'
import type { SectionKey } from '../../utils/profileValidation'
import { IconChevronRight } from '../atoms/icons'
import { SectionStatusChip } from './SummaryCard'

type ProfileIndexProps = {
  sections: ProfileSectionStatus[]
  /** Called before the browser jumps to the anchor (opens a collapsed card) */
  onGo: (key: SectionKey) => void
}

/** "Neste perfil": one link per summary card with its Completo / Falta preencher chip. */
export function ProfileIndex({ sections, onGo }: ProfileIndexProps) {
  return (
    <nav aria-labelledby="indice-perfil" className="rounded-3xl border-2 border-slate-200 bg-slate-50 p-6 md:p-8">
      <h2 id="indice-perfil" className="text-2xl md:text-3xl font-bold text-slate-900">Neste perfil</h2>
      <ul className="mt-4 grid gap-x-8 md:grid-cols-2">
        {sections.map(s => (
          <li key={s.key} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-slate-200 py-2 last:border-0 md:[&:nth-last-child(2)]:border-0">
            <a
              href={`#${s.anchor}`}
              onClick={() => onGo(s.key)}
              className="inline-flex min-h-[56px] items-center gap-2 rounded-lg text-xl font-semibold text-primary underline underline-offset-4 hover:text-blue-800 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <IconChevronRight size={22} />
              {s.label}
            </a>
            <SectionStatusChip complete={s.complete} optional={s.optional} />
          </li>
        ))}
      </ul>
    </nav>
  )
}
