/** Plain pt-BR labels for the "Melhorar meu currículo com IA" screens. */
import type { Suggestion, SuggestionType } from '../types/aiResume'

export const SUGGESTION_GROUPS: { tipo: SuggestionType; titulo: string; descricao: string }[] = [
  { tipo: 'resumo', titulo: 'Seu resumo', descricao: 'O texto que as empresas leem primeiro.' },
  { tipo: 'realizacoes', titulo: 'Suas experiências como conquistas', descricao: 'Mostrar o que você conseguiu, não só o que fazia.' },
  { tipo: 'termos', titulo: 'Palavras mais atuais', descricao: 'Os nomes que as vagas de hoje usam para o que você já sabe fazer.' },
  { tipo: 'etarismo', titulo: 'Cuidados com a idade', descricao: 'Trechos que podem fazer a empresa pensar na sua idade antes da sua experiência.' },
  { tipo: 'habilidades', titulo: 'Habilidades', descricao: 'O que você sabe fazer e ainda não está escrito.' }
]

/** Suggestions grouped in the order of SUGGESTION_GROUPS; empty groups are left out. */
export function groupSuggestions(list: Suggestion[]) {
  return SUGGESTION_GROUPS.map(g => ({ ...g, sugestoes: list.filter(s => s.tipo === g.tipo) })).filter(g => g.sugestoes.length > 0)
}

export function scoreLabel(score: number): string {
  if (score >= 90) return 'Excelente'
  if (score >= 70) return 'Muito bom'
  if (score >= 40) return 'Bom, pode melhorar'
  return 'Precisa de atenção'
}

const SECTION_LABELS: Record<string, string> = {
  contato: 'Contato',
  dados_pessoais: 'Seus dados',
  resumo: 'Resumo',
  sobre: 'Sobre você',
  experiencias: 'Experiências',
  experiencia: 'Experiências',
  formacao: 'Estudos',
  estudos: 'Estudos',
  habilidades: 'Habilidades',
  preferencias: 'Preferências',
  titulo: 'Profissão'
}

export function sectionLabel(secao: string): string {
  const key = secao.trim().toLowerCase()
  if (SECTION_LABELS[key]) return SECTION_LABELS[key]
  const text = key.replace(/[_-]+/g, ' ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

const VERSION_REASONS: Record<string, string> = {
  ia_sugestao: 'Sugestão da IA aceita',
  ia_aceita: 'Sugestão da IA aceita',
  ia_aceitar: 'Sugestão da IA aceita',
  ia_editada: 'Sugestão da IA com o seu texto',
  ia_editar: 'Sugestão da IA com o seu texto',
  edicao: 'Você alterou o perfil',
  edicao_manual: 'Você alterou o perfil',
  manual: 'Você alterou o perfil',
  curriculo_pdf: 'Preenchido pelo currículo em PDF',
  restauracao: 'Você voltou para uma versão anterior',
  restaurar: 'Você voltou para uma versão anterior'
}

export function versionReason(motivo: string): string {
  return VERSION_REASONS[motivo.trim().toLowerCase()] ?? (motivo.trim() || 'Alteração no currículo')
}

/** "1 de dezembro de 2026, às 09:00" (America/Sao_Paulo) */
export function formatDateTime(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const date = d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Sao_Paulo' })
  const time = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' })
  return `${date}, às ${time}`
}

const FIELD_LABELS: Record<string, string> = {
  experiences_order: 'Ordem das experiências',
  summary: 'Resumo',
  resumo: 'Resumo',
  headline: 'Profissão',
  titulo: 'Profissão',
  skills: 'Habilidades',
  habilidades: 'Habilidades'
}

/**
 * Where the suggestion goes, in plain words. `campo` is the profile path the backend
 * returns ("summary", "skills", "experiences[1].description"...).
 */
export function fieldLabel(campo: string, experiences: { role: string }[] = []): string {
  const key = campo.trim()
  if (FIELD_LABELS[key.toLowerCase()]) return FIELD_LABELS[key.toLowerCase()]
  const exp = /^(?:experiences|experiencias)\[(\d+)\]/i.exec(key)
  if (exp) {
    const i = Number(exp[1])
    const role = experiences[i]?.role
    return role ? `Experiência: ${role}` : `Experiência ${i + 1}`
  }
  if (/^(education|formacao)/i.test(key)) return 'Estudos'
  return key ? key.replace(/[_.[\]-]+/g, ' ').trim() : 'Currículo'
}
