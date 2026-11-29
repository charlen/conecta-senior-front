/**
 * "Aprender algo novo" (Titan #977): cursos curtos e gratuitos para as habilidades que as
 * vagas pedem e ainda não estão no perfil.
 *
 *   GET /profiles/me/aprender -> { lacunas[{habilidade, vagas, aparece_como?, cursos}], para_comecar, fontes, catalogo_versao, verificado_em }
 *
 * Não usa IA e não precisa do consentimento da IA. Os mapeadores `to*` preenchem padrões
 * para a tela nunca depender de campo opcional.
 */
import type { Aprender, Curso, FonteCursos, LacunaCursos } from '../types/aprender'
import { aiErrorFrom } from './aiResumeApi'

const API_URL = import.meta.env.VITE_API_URL || 'https://senior-api.zoryuz.com'

const str = (v: unknown): string => (typeof v === 'string' ? v : v == null ? '' : String(v))
const isHttps = (u: string) => /^https:\/\//.test(u)

export function toCurso(raw: unknown): Curso | null {
  const r = (raw ?? {}) as Record<string, unknown>
  const url = str(r.url)
  if (!r.id || !r.titulo || !isHttps(url)) return null
  const horas = typeof r.duracao_horas === 'number' && Number.isFinite(r.duracao_horas) ? Math.max(0, Math.round(r.duracao_horas)) : 0
  return {
    id: str(r.id),
    fonte: str(r.fonte),
    fonte_nome: str(r.fonte_nome),
    titulo: str(r.titulo),
    url,
    duracao_horas: horas,
    nivel: str(r.nivel),
    certificado: r.certificado === true,
    descricao: str(r.descricao)
  }
}

const cursos = (v: unknown): Curso[] => (Array.isArray(v) ? v.map(toCurso).filter((c): c is Curso => c !== null) : [])

export function toAprender(raw: unknown): Aprender {
  const r = (raw ?? {}) as Record<string, unknown>
  const lacunas: LacunaCursos[] = (Array.isArray(r.lacunas) ? r.lacunas : [])
    .map((l: Record<string, unknown>) => ({
      habilidade: str(l?.habilidade),
      vagas: (Array.isArray(l?.vagas) ? l.vagas : [])
        .filter((v: { id?: unknown }) => v && v.id)
        .map((v: { id?: unknown; titulo?: unknown }) => ({ id: str(v.id), titulo: str(v.titulo) })),
      ...(l?.aparece_como ? { aparece_como: str(l.aparece_como) } : {}),
      cursos: cursos(l?.cursos)
    }))
    .filter(l => l.habilidade)
  const fontes: FonteCursos[] = (Array.isArray(r.fontes) ? r.fontes : [])
    .map((f: Record<string, unknown>) => ({ id: str(f?.id), nome: str(f?.nome), url: str(f?.url), descricao: str(f?.descricao) }))
    .filter(f => f.nome && isHttps(f.url))
  return {
    lacunas,
    para_comecar: cursos(r.para_comecar),
    fontes,
    catalogo_versao: str(r.catalogo_versao),
    verificado_em: str(r.verificado_em)
  }
}

export const aprenderApi = {
  async get(): Promise<Aprender> {
    const token = localStorage.getItem('token')
    if (!token) throw new Error('Sua sessão expirou. Entre novamente para continuar.')
    const res = await fetch(`${API_URL}/profiles/me/aprender`, { headers: { Authorization: `Bearer ${token}` } })
    if (!res.ok) throw await aiErrorFrom(res, 'Não conseguimos buscar os cursos agora. Tente novamente em instantes.')
    return toAprender(await res.json())
  }
}

/** "16 horas", "1 hora". */
export function duracaoTexto(horas: number): string {
  if (horas <= 0) return 'Carga horária no site do curso'
  return horas === 1 ? '1 hora' : `${horas} horas`
}

/** "29/11/2026" a partir de "2026-11-29" (vazio se a data vier em outro formato). */
export function dataBR(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso)
  return m ? `${m[3]}/${m[2]}/${m[1]}` : ''
}
