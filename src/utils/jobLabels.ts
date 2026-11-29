import type { JobModality, JobStatus, JobType } from '../types/companyJob'
import type { DropdownOption } from '../components/molecules/Dropdown'

const MODALITY_LABELS: Record<JobModality, string> = {
  presencial: 'Presencial',
  remoto: 'Remoto',
  hibrido: 'Híbrido'
}

const JOB_TYPE_LABELS: Record<Exclude<JobType, ''>, string> = {
  clt: 'CLT',
  pj: 'PJ',
  temporario: 'Temporário',
  voluntario: 'Voluntário'
}

const STATUS_LABELS: Record<JobStatus, string> = {
  open: 'Aberta',
  paused: 'Pausada',
  closed: 'Encerrada'
}

/** Lowercase without accents, so "Híbrido", "HIBRIDO" and "hibrido" all match. */
function normalize(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
}

/** Maps enum values and legacy free text ("Remoto", "Híbrido") to the enum, or null. */
export function toModality(value: string | null | undefined): JobModality | null {
  if (!value) return null
  const n = normalize(value)
  return n in MODALITY_LABELS ? (n as JobModality) : null
}

/** Maps enum values and legacy text ("CLT", "Temporário") to the enum; '' when unknown. */
export function toJobType(value: string | null | undefined): JobType {
  if (!value) return ''
  const n = normalize(value)
  return n in JOB_TYPE_LABELS ? (n as JobType) : ''
}

/** Friendly label for a modality; unknown legacy text is shown as it came. */
export function modalityLabel(value: string | null | undefined): string {
  if (!value) return ''
  const m = toModality(value)
  return m ? MODALITY_LABELS[m] : value.trim()
}

export function jobTypeLabel(value: string | null | undefined): string {
  if (!value) return ''
  const t = toJobType(value)
  return t ? JOB_TYPE_LABELS[t as Exclude<JobType, ''>] : value.trim()
}

/** Legacy values ("freeze", "close") still sent by older rows/APIs. */
const LEGACY_STATUS: Record<string, JobStatus> = { freeze: 'paused', close: 'closed' }

/** Maps API values (legacy included) to the enum; empty means open; unknown stays null. */
export function toJobStatus(value: string | null | undefined): JobStatus | null {
  const v = (value ?? '').trim().toLowerCase()
  if (!v) return 'open'
  if (isJobStatus(v)) return v
  return LEGACY_STATUS[v] ?? null
}

export function statusLabel(value: string | null | undefined): string {
  if (!value) return ''
  const s = toJobStatus(value)
  return s ? STATUS_LABELS[s] : value
}

export function isJobStatus(value: string): value is JobStatus {
  return Object.prototype.hasOwnProperty.call(STATUS_LABELS, value)
}

export const MODALITY_OPTIONS: DropdownOption[] = [
  { value: 'presencial', label: 'Presencial', hint: 'No local de trabalho' },
  { value: 'remoto', label: 'Remoto', hint: 'De casa, sem deslocamento' },
  { value: 'hibrido', label: 'Híbrido', hint: 'Parte presencial, parte remoto' }
]

export const JOB_TYPE_OPTIONS: DropdownOption[] = [
  { value: '', label: 'Não informar' },
  { value: 'clt', label: 'CLT', hint: 'Carteira assinada' },
  { value: 'pj', label: 'PJ', hint: 'Prestação de serviço com CNPJ' },
  { value: 'temporario', label: 'Temporário', hint: 'Contrato por tempo determinado' },
  { value: 'voluntario', label: 'Voluntário', hint: 'Sem remuneração' }
]

export const STATUS_OPTIONS: DropdownOption[] = [
  { value: 'open', label: 'Aberta', hint: 'Visível para candidatos e recebendo candidaturas' },
  { value: 'paused', label: 'Pausada', hint: 'Sai das buscas dos candidatos; as candidaturas recebidas ficam guardadas' },
  { value: 'closed', label: 'Encerrada', hint: 'Não recebe mais candidaturas; pode ser reaberta depois' }
]

const shortDate = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'America/Sao_Paulo' })

/** "27 de nov. de 2026" → compact "27 nov. 2026"; '' for invalid dates. */
export function formatJobDate(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return shortDate.format(d).replace(/ de /g, ' ')
}

/** "Nenhuma candidatura" / "1 candidatura" / "3 candidaturas" */
export function applicantsLabel(n: number): string {
  if (!n) return 'Nenhuma candidatura'
  return n === 1 ? '1 candidatura' : `${n} candidaturas`
}

/** Drops empty tags and repeats such as location "Remoto" + modality "Remoto" (ignores case and accents). */
export function uniqueTags(values: (string | null | undefined)[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const v of values) {
    const t = v?.trim()
    if (!t) continue
    const key = normalize(t)
    if (seen.has(key)) continue
    seen.add(key)
    out.push(t)
  }
  return out
}
