/**
 * Grupo "Aprender algo novo" e base de equivalências (Titan #976/#977): entrada pelo perfil e
 * pelo "Seu perfil hoje", cursos gratuitos por lacuna (com link oficial e duração), nome antigo
 * já presente no currículo, lacuna sem curso, estado vazio, carregando, erro e a sugestão de
 * termo atual vinda da base de equivalências. Capturas g01–g06. Dados: fixtures/aprenderData.ts.
 */
import type { Page } from '@playwright/test'
import { loginAs } from './fixtures/auth'
import { APRENDER_SEM_LACUNAS, useAprender } from './fixtures/aprenderData'
import { useAiResume } from './fixtures/iaCurriculoData'
import { CANDIDATE_ID, completeProfile } from './fixtures/data'
import { shot } from './fixtures/shots'
import { expect, test } from './fixtures/test'

const h1 = (page: Page, name: string) => page.getByRole('heading', { level: 1, name })
const lacuna = (page: Page, nome: string) => page.getByRole('region', { name: nome, exact: true })

test.describe.configure({ timeout: 120_000 })
test.use({ actionTimeout: 15_000 })

test.describe('Aprender algo novo (/aprender)', () => {
  test('entrada pelo perfil; cursos por lacuna com link oficial; nome antigo; lacuna sem curso', async ({ page, api }, info) => {
    await loginAs(page, 'candidate')
    useAprender(api)

    await page.goto('/meu-perfil')
    const cta = page.getByRole('region', { name: 'Aprenda algo novo, de graça' })
    await expect(cta).toBeVisible()
    await shot(page, info, 'g01-perfil-entrada-aprender', 'Meu perfil: cartão "Aprenda algo novo, de graça"', { element: cta, change: 'Nova entrada no perfil para os cursos curtos e gratuitos de /aprender.' })
    await cta.getByRole('button', { name: 'Ver cursos gratuitos' }).click()
    await expect(page).toHaveURL(/\/aprender$/)
    await expect(h1(page, 'Aprender algo novo')).toBeVisible()
    await expect(page.getByText('Sua experiência já conta muito.', { exact: false })).toBeVisible()

    // Cursos da lacuna, com instituição, duração e link para a página oficial em outra aba
    const excel = lacuna(page, 'Excel')
    await expect(excel.getByText('Pedida em: Auxiliar administrativo, Contador(a) consultor(a).')).toBeVisible()
    await expect(excel.getByRole('heading', { level: 4 })).toHaveText(['Excel na Prática', 'Introdução ao Excel'])
    await expect(excel.getByText('Gratuito · 16 horas · Iniciante · Com certificado')).toBeVisible()
    const link = excel.getByRole('link', { name: 'Ver o curso Excel na Prática, Escola Virtual da Fundação Bradesco (abre em outra aba)' })
    await expect(link).toHaveAttribute('href', 'https://www.ev.org.br/cursos/excel-na-pratica')
    await expect(link).toHaveAttribute('target', '_blank')
    await expect(link).toHaveAttribute('rel', /noopener/)
    await expect(lacuna(page, 'Atendimento ao cliente').getByText('Gratuito · 1 hora · Iniciante · Com certificado')).toBeVisible()

    // A vaga pede "Digitação" e o currículo diz "Datilografia" (base de equivalências)
    const dig = lacuna(page, 'Digitação')
    await expect(dig.getByText('Você já mostra isso no currículo como “Datilografia”.', { exact: false })).toBeVisible()
    await expect(dig.getByRole('link', { name: 'Atualizar com a ajuda da IA' })).toHaveAttribute('href', '/melhorar-curriculo')
    await expect(lacuna(page, 'Sistema contábil (ERP)').getByText('Ainda não temos um curso gratuito sobre isso na nossa lista.', { exact: false })).toBeVisible()

    await expect(page.getByRole('heading', { level: 2, name: 'Para começar' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Sebrae (abre em outra aba)', exact: true })).toHaveAttribute('href', 'https://loja.sebrae.com.br/cursos/cursos-online')
    await expect(page.getByText('Conferimos os cursos em 29/11/2026', { exact: false })).toBeVisible()
    // Nenhuma chamada à IA: a página não depende do consentimento
    expect(api.calls.filter(c => c.includes('/ai/'))).toEqual([])
    await shot(page, info, 'g02-aprender-cursos', 'Aprender algo novo: cursos curtos e gratuitos para cada habilidade que as vagas pedem', { change: 'Página nova /aprender: para cada lacuna, cursos gratuitos com instituição, duração e link oficial; nome antigo já no currículo; lacuna sem curso; para começar e onde achar mais cursos.' })

    // Foco visível no link do curso (teclado)
    await link.focus()
    await expect(link).toBeFocused()
  })

  test('sem lacunas, carregando e erro com "Tentar de novo"', async ({ page, api }, info) => {
    await loginAs(page, 'candidate')
    useAprender(api, APRENDER_SEM_LACUNAS)

    const release = api.hold('GET /profiles/me/aprender')
    await page.goto('/aprender')
    await expect(page.getByText('Procurando cursos para você…')).toBeVisible()
    await shot(page, info, 'g03-aprender-carregando', 'Aprender algo novo: procurando cursos', { fullPage: false, change: 'Estado de carregamento da página nova /aprender.' })
    release()

    await expect(page.getByText('Ainda não encontramos habilidades que faltam no seu perfil', { exact: false })).toBeVisible()
    await expect(page.getByRole('list', { name: 'Cursos para começar' }).getByRole('listitem')).toHaveCount(2)
    await shot(page, info, 'g04-aprender-sem-lacunas', 'Aprender algo novo: sem lacunas, cursos para começar', { change: 'Estado vazio de /aprender: explica por que não há lacunas e mostra cursos para começar.' })

    let falhar = true
    api.on('GET /profiles/me/aprender', () => (falhar ? { status: 500, body: { error: 'internal error' } } : undefined))
    await page.reload()
    await expect(page.getByRole('alert')).toContainText('Não conseguimos buscar os cursos agora. Tente novamente em instantes.')
    await shot(page, info, 'g05-aprender-erro', 'Aprender algo novo: erro ao buscar os cursos, com "Tentar de novo"', { fullPage: false, change: 'Estado de erro de /aprender, com botão para tentar de novo.' })
    falhar = false
    await page.getByRole('button', { name: 'Tentar de novo' }).click()
    await expect(page.getByRole('heading', { level: 2, name: 'Para começar' })).toBeVisible()
  })

  test('"Seu perfil hoje" leva aos cursos; sugestão de termo atual da base de equivalências', async ({ page, api }, info) => {
    await loginAs(page, 'candidate')
    useAiResume(api, { consent: true })
    useAprender(api)
    // Cargo antigo no perfil: a base de equivalências sugere o nome atual mantendo o original
    const perfil = structuredClone(completeProfile)
    perfil.experiences[1].role = 'Escriturária'
    api.state.profiles[CANDIDATE_ID] = perfil
    api.on('POST /profiles/me/ai/sugestoes', () => ({
      status: 201,
      body: {
        sessao_id: 'sessao-eq', modelo: 'regras-equivalencias', criado_em: '2026-11-29T12:00:00Z',
        sugestoes: [{
          id: 'sug-eq-cargo', tipo: 'termos', campo: 'experiences[1].role', original: 'Escriturária',
          sugerido: 'Escriturária / Assistente administrativa',
          explicacao: 'Hoje essa função costuma aparecer nas vagas como "assistente administrativa". A sugestão mantém o nome original e acrescenta o atual, para recrutadores e o sistema de vagas encontrarem você. Não muda nada do que você fez; se preferir, edite ou recuse.',
          bloqueada: false
        }, {
          id: 'sug-eq-skills', tipo: 'termos', campo: 'skills', original: 'Lotus 1-2-3, Datilografia, Atendimento ao cliente',
          sugerido: 'Planilhas eletrônicas, Digitação, Atendimento ao cliente',
          explicacao: 'Hoje o mercado costuma chamar "Lotus 1-2-3" de "planilhas eletrônicas". Hoje o mercado costuma chamar "Datilografia" de "digitação". A troca só atualiza o nome: não acrescenta nada ao que você fez. Se preferir o termo original, recuse ou edite. Se hoje você também usa Excel ou Google Planilhas, cite o nome do programa nas habilidades.',
          bloqueada: false
        }]
      }
    }))

    await page.goto('/melhorar-curriculo')
    await expect(page.getByRole('heading', { level: 2, name: 'Seu perfil hoje' })).toBeVisible()
    const toCursos = page.getByRole('link', { name: 'Ver cursos gratuitos para essas habilidades' })
    await expect(toCursos).toHaveAttribute('href', '/aprender')

    await page.getByRole('button', { name: 'Gerar sugestões' }).click()
    const sugs = page.getByRole('region', { name: 'Sugestões para o seu currículo' })
    await expect(sugs.getByText('Sugestão 1 de 2', { exact: true })).toBeVisible()
    await expect(sugs.getByText('A sugestão mantém o nome original e acrescenta o atual', { exact: false })).toBeVisible()
    await shot(page, info, 'g06-ia-termo-atual-equivalencia', 'IA no currículo: termo atual vindo da base de equivalências (cargo mantém o nome original)', { element: sugs, change: 'Sugestão do tipo "termos" gerada pela base revisada de equivalências: mantém o cargo original e acrescenta o nome atual, explicando que nada do que a pessoa fez muda.' })

    await toCursos.click()
    await expect(page).toHaveURL(/\/aprender$/)
    await expect(h1(page, 'Aprender algo novo')).toBeVisible()
  })
})
