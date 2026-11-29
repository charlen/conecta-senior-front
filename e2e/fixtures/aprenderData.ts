/**
 * Dados e handlers do grupo "Aprender algo novo" (Titan #976/#977, e2e/aprender.spec.ts).
 *
 * Segue o contrato do backend (conecta-senior-backend, internal/service/aprender.go):
 *   GET /profiles/me/aprender -> { lacunas[{habilidade, vagas[{id,titulo}], aparece_como?, cursos[Curso]}], para_comecar[Curso], fontes[...], catalogo_versao, verificado_em }
 * Os cursos abaixo são do catálogo real do backend (internal/domain/aprender/cursos.json),
 * com URL e carga horária conferidas nas páginas oficiais.
 *
 * HOW TO EXTEND
 * - `useAprender(api, data?)` registra o handler para o teste atual; passe outro `data` para
 *   outro cenário (ex.: `APRENDER_SEM_LACUNAS`). Sobrescreva com `api.on(...)` depois (o último vence).
 */
import type { Aprender, Curso } from '../../src/types/aprender'
import { JOB_IDS } from './data'
import type { MockApi, MockReply, MockRequest } from './mockApi'

const curso = (c: Omit<Curso, 'certificado'> & { certificado?: boolean }): Curso => ({ certificado: true, ...c })

export const CURSO_EXCEL = curso({ id: 'fb-excel-na-pratica', fonte: 'fbradesco', fonte_nome: 'Escola Virtual da Fundação Bradesco', titulo: 'Excel na Prática', url: 'https://www.ev.org.br/cursos/excel-na-pratica', duracao_horas: 16, nivel: 'iniciante', descricao: 'Monte planilhas do dia a dia, com fórmulas e gráficos, passo a passo.' })
const CURSO_EXCEL_EVG = curso({ id: 'evg-459', fonte: 'evg', fonte_nome: 'Escola Virtual.Gov (Enap)', titulo: 'Introdução ao Excel', url: 'https://www.escolavirtual.gov.br/curso/459', duracao_horas: 25, nivel: 'iniciante', descricao: 'Curso aberto da Enap para começar no Excel.' })
const CURSO_LGPD = curso({ id: 'evg-603', fonte: 'evg', fonte_nome: 'Escola Virtual.Gov (Enap)', titulo: 'Fundamentos da Lei Geral de Proteção de Dados (LGPD)', url: 'https://www.escolavirtual.gov.br/curso/603', duracao_horas: 15, nivel: 'iniciante', descricao: 'O que a LGPD pede no dia a dia de quem lida com dados de clientes.' })
const CURSO_ATENDIMENTO = curso({ id: 'sebrae-atendimento', fonte: 'sebrae', fonte_nome: 'Sebrae', titulo: 'Atendimento ao cliente', url: 'https://loja.sebrae.com.br/atendimento-ao-cliente-1-372000017766', duracao_horas: 8, nivel: '', descricao: 'Como encantar e fidelizar clientes no atendimento.' })
const CURSO_TEAMS = curso({ id: 'fb-teams', fonte: 'fbradesco', fonte_nome: 'Escola Virtual da Fundação Bradesco', titulo: 'Microsoft Office 365 - Conhecendo o Teams', url: 'https://www.ev.org.br/cursos/microsoft-office-365-conhecendo-o-teams', duracao_horas: 1, nivel: 'iniciante', descricao: 'Participe de reuniões online e converse com a equipe pelo Teams.' })
const PARA_COMECAR: Curso[] = [
  curso({ id: 'fb-ia-emprego', fonte: 'fbradesco', fonte_nome: 'Escola Virtual da Fundação Bradesco', titulo: 'IA para seu novo emprego: Do currículo à entrevista', url: 'https://www.ev.org.br/cursos/iaempregos', duracao_horas: 2, nivel: 'iniciante', descricao: 'Use a inteligência artificial a seu favor no currículo e na entrevista.' }),
  curso({ id: 'fb-novo-emprego', fonte: 'fbradesco', fonte_nome: 'Escola Virtual da Fundação Bradesco', titulo: 'Como Conseguir um Novo Emprego', url: 'https://www.ev.org.br/cursos/Como-Conseguir-um-Novo-Emprego', duracao_horas: 4, nivel: 'iniciante', descricao: 'Dicas práticas para currículo, entrevista e busca de vagas.' })
]
const FONTES: Aprender['fontes'] = [
  { id: 'evg', nome: 'Escola Virtual.Gov (Enap)', url: 'https://www.escolavirtual.gov.br/cursos', descricao: 'Escola do governo federal. Cursos abertos, gratuitos e com certificado; qualquer pessoa pode se inscrever.' },
  { id: 'fbradesco', nome: 'Escola Virtual da Fundação Bradesco', url: 'https://www.ev.org.br/cursos', descricao: 'Cursos gratuitos de informática, comunicação e carreira, com certificado.' },
  { id: 'sebrae', nome: 'Sebrae', url: 'https://loja.sebrae.com.br/cursos/cursos-online', descricao: 'Cursos online de atendimento, vendas, finanças e empreendedorismo. Muitos são gratuitos (confira o preço R$ 0,00).' }
]

export const APRENDER: Aprender = {
  lacunas: [
    { habilidade: 'Excel', vagas: [{ id: JOB_IDS.auxiliar, titulo: 'Auxiliar administrativo' }, { id: JOB_IDS.contador, titulo: 'Contador(a) consultor(a)' }], cursos: [CURSO_EXCEL, CURSO_EXCEL_EVG] },
    { habilidade: 'Digitação', vagas: [{ id: JOB_IDS.recepcionista, titulo: 'Recepcionista' }], aparece_como: 'Datilografia', cursos: [] },
    { habilidade: 'LGPD', vagas: [{ id: JOB_IDS.consultora, titulo: 'Consultora de atendimento' }], cursos: [CURSO_LGPD] },
    { habilidade: 'Atendimento ao cliente', vagas: [{ id: JOB_IDS.atendente, titulo: 'Atendente de loja' }], cursos: [CURSO_ATENDIMENTO, CURSO_TEAMS] },
    { habilidade: 'Sistema contábil (ERP)', vagas: [{ id: JOB_IDS.contador, titulo: 'Contador(a) consultor(a)' }], cursos: [] }
  ],
  para_comecar: PARA_COMECAR,
  fontes: FONTES,
  catalogo_versao: 'cursos-v1',
  verificado_em: '2026-11-29'
}

export const APRENDER_SEM_LACUNAS: Aprender = { ...APRENDER, lacunas: [] }

const err = (status: number, error: string): MockReply => ({ status, body: { error } })
const candidateOnly = (req: MockRequest): MockReply | undefined =>
  !req.user ? err(401, 'missing token') : req.role !== 'candidate' ? err(403, 'Disponível apenas para candidatos.') : undefined

export function useAprender(api: MockApi, data: Aprender = APRENDER) {
  api.on('GET /profiles/me/aprender', req => candidateOnly(req) ?? { body: data })
}
