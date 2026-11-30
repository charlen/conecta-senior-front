/**
 * Plano de reversão (Titan CS-1019): com a IA do currículo ou a entrevista por voz desligadas
 * pela configuração (GET /features), as entradas somem, as telas mostram um aviso curto, nada
 * chama as rotas desligadas e o resto (vagas, perfil, candidaturas) continua igual, sem erro no
 * console. Painel: seção "Funcionalidades: ligar e desligar". Prints r01–r05.
 */
import type { Page } from '@playwright/test'
import { loginAs } from './fixtures/auth'
import { adminUser, useAdminPanel } from './fixtures/adminData'
import type { MockApi } from './fixtures/mockApi'
import { shot } from './fixtures/shots'
import { expect, test } from './fixtures/test'

test.describe.configure({ timeout: 120_000 })
test.use({ actionTimeout: 15_000 })

function features(api: MockApi, f: { assistente_ia: boolean; entrevista: boolean }) {
  api.on('GET /features', () => ({ body: f }))
}

/** Erros de console e de página (nenhum é aceito com a funcionalidade desligada). */
function watchConsole(page: Page): string[] {
  const errors: string[] = []
  page.on('console', m => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('pageerror', e => errors.push(e.message))
  return errors
}

const aiCalls = (api: MockApi) => api.calls.filter(c => /\/profiles\/me\/ai\/|\/preparo|\/aprender|\/ai\/equivalencias/.test(c))
const interviewCalls = (api: MockApi) => api.calls.filter(c => /\/interview\/(consent|sessions)|\/voice\//.test(c))

test.describe('IA do currículo desligada', () => {
  test('vagas, perfil e candidaturas sem as entradas da IA; tela da IA com aviso', async ({ page, api }, info) => {
    const errors = watchConsole(page)
    features(api, { assistente_ia: false, entrevista: true })
    await loginAs(page, 'candidate')

    await page.goto('/vagas')
    await expect(page.getByRole('heading', { name: 'Auxiliar administrativo' }).first()).toBeVisible()
    await expect(page.getByRole('region', { name: 'Melhore seu currículo com ajuda da IA' })).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Adaptar currículo e carta para esta vaga' })).toHaveCount(0)
    await expect(page.getByRole('link', { name: /Destacar minha experiência para esta vaga/ })).toHaveCount(0)
    await shot(page, info, 'r01-ia-desligada-vagas', 'IA desligada: vagas sem o cartão da IA e sem os links por vaga', {
      change: 'Tela nova (CS-1019): com a ajuda da IA desligada pelo painel, o cartão "Melhore seu currículo" e os links de adaptar currículo e destacar experiência somem; as vagas e a compatibilidade continuam.'
    })

    await page.goto('/meu-perfil')
    await expect(page.getByRole('heading', { name: 'Meu perfil', level: 1 })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Melhorar meu currículo' })).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Aprenda algo novo, de graça' })).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Atualizar meu perfil' })).toBeVisible()
    await expect(page.getByRole('button', { name: /Responder falando/ })).toBeVisible()

    await page.goto('/minhas-candidaturas')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Ver/editar currículo e carta enviados' })).toHaveCount(0)

    for (const path of ['/melhorar-curriculo', '/aprender', '/vagas/x/preparar']) {
      await page.goto(path)
      await expect(page.getByRole('heading', { name: 'A ajuda da IA está desligada no momento', level: 1 })).toBeVisible()
    }
    await expect(page.getByRole('link', { name: 'Ver as vagas' })).toHaveAttribute('href', '/vagas')
    await shot(page, info, 'r02-ia-desligada-aviso', 'IA desligada: aviso no lugar da tela da IA', {
      change: 'Tela nova (CS-1019): quem abre a tela da IA com ela desligada vê um aviso curto com caminhos para as vagas e o perfil.'
    })

    expect(aiCalls(api)).toEqual([])
    expect(errors).toEqual([])
  })

  test('a IA desligada enquanto a tela estava aberta: mensagem clara, sem quebrar', async ({ page, api }) => {
    const errors = watchConsole(page)
    await loginAs(page, 'candidate')
    api.on('GET /profiles/me/ai/consentimento', () => ({ status: 503, body: { error: 'ai_disabled', message: 'desligada' } }))
    await page.goto('/melhorar-curriculo')
    await expect(page.getByText('A ajuda da IA foi desligada no momento. Seu currículo não foi alterado.')).toBeVisible()
    // 503 de propósito: o navegador registra o recurso com erro; nada além disso
    expect(errors.filter(e => !/status of 503/.test(e))).toEqual([])
  })
})

test.describe('Entrevista por voz desligada', () => {
  test('perfil e escolha do método sem "Responder falando"; entrevista com aviso', async ({ page, api }, info) => {
    const errors = watchConsole(page)
    features(api, { assistente_ia: true, entrevista: false })
    await loginAs(page, 'candidate')

    await page.goto('/meu-perfil')
    await expect(page.getByRole('heading', { name: 'Atualizar meu perfil' })).toBeVisible()
    await expect(page.getByRole('button', { name: /Responder falando/ })).toHaveCount(0)
    await expect(page.getByRole('button', { name: /Enviar currículo em PDF/ })).toBeVisible()
    await expect(page.getByRole('button', { name: /Responder digitando/ })).toBeVisible()
    await expect(page.getByRole('region', { name: 'Melhore seu currículo com ajuda da IA' })).toBeVisible()
    await shot(page, info, 'r03-entrevista-desligada-perfil', 'Entrevista desligada: "Atualizar meu perfil" sem a opção de responder falando', {
      element: page.getByRole('region', { name: 'Atualizar meu perfil' }),
      change: 'Tela nova (CS-1019): com a entrevista por voz desligada pelo painel, some a opção "Responder falando"; PDF e digitando continuam.'
    })

    await page.goto('/comecar/metodo')
    await expect(page.getByRole('button', { name: /Preencher digitando/ })).toBeVisible()
    await expect(page.getByRole('button', { name: /Responder falando/ })).toHaveCount(0)

    for (const path of ['/comecar/entrevista', '/comecar/voz']) {
      await page.goto(path)
      await expect(page.getByRole('heading', { name: 'A entrevista por voz está desligada no momento', level: 1 })).toBeVisible()
    }
    await expect(page.getByRole('link', { name: 'Preencher digitando' })).toHaveAttribute('href', '/comecar/passo/1')
    await shot(page, info, 'r04-entrevista-desligada-aviso', 'Entrevista desligada: aviso no lugar da entrevista', {
      change: 'Tela nova (CS-1019): quem abre a entrevista com ela desligada vê um aviso com o caminho para preencher digitando.'
    })

    expect(interviewCalls(api)).toEqual([])
    expect(errors).toEqual([])
  })
})

test.describe('Painel: ligar e desligar', () => {
  test('seção "Funcionalidades" no topo de /admin/ia e desligar a IA', async ({ page, api }, info) => {
    const admin = useAdminPanel(api)
    const item = (chave: string, rotulo: string, ajuda: string) => ({
      chave, grupo: 'funcionalidades' as const, rotulo, ajuda, tipo: 'opcao', opcoes: ['ligado', 'desligado'],
      valor: 'ligado', origem: 'padrao' as const, valor_ambiente: 'ligado', valor_padrao: 'ligado', editavel: true, segredo: false, configurado: true
    })
    admin.ai.config.unshift(
      item('AI_ASSISTANT_ENABLED', 'Ajuda da IA no currículo', 'desligado = some o "Melhorar meu currículo", o currículo e a carta por vaga e os cursos para as lacunas.'),
      item('INTERVIEW_ENABLED', 'Entrevista por voz', 'desligado = some o "Responder falando" e a entrevista.')
    )
    await loginAs(page, adminUser)
    await page.goto('/admin/ia')
    const sec = page.getByRole('region', { name: 'Funcionalidades: ligar e desligar' })
    await expect(sec).toBeVisible()
    await expect(page.getByRole('region', { name: 'Configurações da IA' }).getByText('AI_ASSISTANT_ENABLED')).toHaveCount(0)

    const ia = sec.getByRole('listitem', { name: 'Ajuda da IA no currículo' })
    await ia.getByRole('button', { name: 'Alterar Ajuda da IA no currículo' }).click()
    await ia.getByLabel(/Novo valor/).selectOption('desligado')
    await ia.getByRole('button', { name: 'Salvar' }).click()
    await expect(ia).toContainText('desligado')
    expect(api.lastBody('PUT /admin/ai/config/:chave')).toEqual({ valor: 'desligado' })
    await shot(page, info, 'r05-admin-funcionalidades', 'Painel admin: ligar e desligar a IA do currículo e a entrevista', {
      element: sec,
      change: 'Tela nova (CS-1019): primeira seção de "IA e voz" com os interruptores da ajuda da IA no currículo e da entrevista por voz (plano de reversão).'
    })
  })
})
