/**
 * Script editor extras (Titan CS-1036, CS-1038, CS-1065): test a question before publishing
 * (answer typed or recorded → AI evaluation, follow-up, extracted items and the prompt, nothing
 * saved), listen to the greeting/closing with the persona's voice, and compare two versions.
 * Prints a40–a43 (see fixtures/shots.ts). Data/handlers: fixtures/adminData.ts.
 */
import type { Page } from '@playwright/test'
import { loginAs } from './fixtures/auth'
import { adminUser, useAdminPanel } from './fixtures/adminData'
import { fakeMicrophone, fakeSpeaker } from './fixtures/entrevistaData'
import type { MockApi } from './fixtures/mockApi'
import { shot } from './fixtures/shots'
import { expect, test } from './fixtures/test'

test.describe.configure({ timeout: 120_000 })
test.use({ actionTimeout: 15_000 })

const testArea = (page: Page) => page.getByRole('region', { name: 'Testar uma pergunta' })
const result = (page: Page) => page.getByRole('region', { name: 'Resultado do teste' })
const blurActive = (page: Page) => page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())

const FOLLOWUP = 'Que bom! Pode me contar um exemplo de uma tarefa que era só sua?'
const EVAL_SYSTEM = 'Você ajuda uma entrevistadora gentil a conversar com profissionais com mais de 60 anos para montar o currículo deles.\n7. Escreva o aprofundamento no TOM indicado em "tom"…'

/** POST /admin/interview/scripts/:id/test-turn like the Go handler (CS-1036). */
function useTestTurn(api: MockApi) {
  const bodies: Record<string, unknown>[] = []
  api.on('POST /admin/interview/scripts/:id/test-turn', req => {
    const b = (req.body ?? {}) as { question_id: string; answer: string; asked?: string; history?: unknown[]; persona?: { tone?: string; agent_name?: string } }
    bodies.push(b as Record<string, unknown>)
    if (!b.answer?.trim()) return { status: 400, body: { error: 'empty_answer', message: 'Escreva ou grave uma resposta para testar.' } }
    const first = !b.history?.length
    const user = `Avalie (JSON):\n${JSON.stringify({ entrevistadora: b.persona?.agent_name, tom: b.persona?.tone, pergunta: b.asked, conversa: [...(b.history ?? []), { resposta: b.answer }] })}`
    return {
      body: {
        question: { id: b.question_id, text: b.asked, block_title: 'Sua trajetória', profile_section: 'experiencia', max_followups: 2 },
        asked: b.asked,
        answer: b.answer,
        ai_available: true,
        provider: 'ollama',
        model: 'qwen3.5:9b',
        evaluation: first
          ? { sufficient: false, reason: 'Faltou um exemplo concreto do dia a dia.', generated_followup: FOLLOWUP }
          : { sufficient: true, reason: 'ok', generated_followup: '' },
        next: first
          ? { action: 'followup', followup_text: FOLLOWUP, followups_done: 1, max_followups: 2, note: 'Faltou algo: a entrevistadora faria este aprofundamento.' }
          : { action: 'next_question', followup_text: '', followups_done: 1, max_followups: 2, note: 'Resposta suficiente: a entrevista seguiria para a próxima pergunta.' },
        extraction: {
          available: true,
          items: first
            ? []
            : [
                { tipo: 'habilidades', campo: 'skills', original: '', sugerido: 'Fechamento contábil, Conciliação bancária', explicacao: 'Mostra o que você fazia. Você disse: “eu fechava o balanço todo mês”.', bloqueada: false },
                { tipo: 'resumo', campo: 'summary', original: '', sugerido: 'Fui auxiliar de contabilidade e cuidava do fechamento do mês e da conciliação bancária.', explicacao: 'Usa o que você contou na entrevista.', bloqueada: false }
              ]
        },
        prompts: [
          { kind: 'evaluation', version: 'entrevista-avaliacao-v2', system: EVAL_SYSTEM, user },
          { kind: 'extraction', version: 'entrevista-extracao-v1', system: 'Você ajuda profissionais com mais de 60 anos a atualizar o currículo…', user: 'Perfil atual (JSON): {}' }
        ]
      }
    }
  })
  return bodies
}

test.describe('Roteiro: testar, persona e comparar versões', () => {
  test('testar uma pergunta: resposta digitada, aprofundamento, resposta gravada, itens e prompt', async ({ page, api }, info) => {
    await fakeSpeaker(page)
    await fakeMicrophone(page)
    const admin = useAdminPanel(api)
    const bodies = useTestTurn(api)
    api.on('POST /admin/voice/transcribe', () => ({ body: { text: 'Eu fechava o balanço todo mês e fazia a conciliação bancária.' } }))
    await loginAs(page, adminUser)
    await page.goto('/admin/roteiros')
    await page.getByRole('button', { name: 'Criar rascunho a partir do publicado' }).click()
    await expect(page).toHaveURL(/\/admin\/roteiros\/3$/)

    // Unsaved change: the test uses what is on screen
    await page.getByLabel('Tom de voz').fill('acolhedor e animado')
    const area = testArea(page)
    await area.getByLabel('Pergunta para testar').selectOption('dia_a_dia')
    await expect(area.getByTestId('teste-perguntado')).toHaveText('Como era o seu dia a dia nesse trabalho?')
    await area.getByRole('button', { name: 'Ouvir a pergunta' }).click()
    await expect.poll(() => admin.voice.previews.at(-1)).toEqual({ text: 'Como era o seu dia a dia nesse trabalho?', speech_rate: 0.9 })

    // Empty answer: message, nothing sent
    await area.getByRole('button', { name: 'Testar resposta' }).click()
    await expect(area.getByRole('alert')).toHaveText('Escreva ou grave uma resposta para testar.')
    expect(bodies).toHaveLength(0)

    await area.getByLabel('Resposta do candidato (simulada)').fill('Eu cuidava das contas.')
    await area.getByRole('button', { name: 'Testar resposta' }).click()
    await expect(result(page)).toBeFocused()
    await expect(result(page).getByText('Faltou algo', { exact: true })).toBeVisible()
    await expect(result(page)).toContainText('Motivo: Faltou um exemplo concreto do dia a dia.')
    await expect(result(page)).toContainText(`“${FOLLOWUP}”`)
    await expect(result(page)).toContainText('Aprofundamento 1 de 2 permitidos nesta pergunta.')
    await expect(result(page)).toContainText('Nenhuma sugestão: a resposta não trouxe informação nova para o perfil.')
    const sent = bodies[0] as { question_id: string; answer: string; source: string; asked: string; history: unknown[]; persona: { tone: string }; blocks: unknown[] }
    expect(sent).toMatchObject({ question_id: 'dia_a_dia', answer: 'Eu cuidava das contas.', source: 'text', asked: 'Como era o seu dia a dia nesse trabalho?', history: [] })
    expect(sent.persona.tone).toBe('acolhedor e animado')
    expect(sent.blocks).toHaveLength(3)
    await blurActive(page)
    await shot(page, info, 'a40-admin-roteiro-testar-pergunta', 'Painel admin: testar uma pergunta do roteiro e ver o que a IA faria', {
      element: testArea(page),
      change: 'Tela nova: no editor, escolha uma pergunta, escreva ou grave uma resposta de teste e veja se a IA acha a resposta suficiente, o motivo e a pergunta extra que a entrevistadora faria. Nada é gravado.'
    })

    // Answer the follow-up by recording: the transcription fills the box
    await result(page).getByRole('button', { name: 'Responder a este aprofundamento' }).click()
    await expect(area.getByTestId('teste-perguntado')).toHaveText(FOLLOWUP)
    await expect(area.getByRole('list', { name: 'Conversa até aqui' })).toContainText('Eu cuidava das contas.')
    await area.getByRole('button', { name: 'Gravar resposta' }).click()
    await area.getByRole('button', { name: 'Terminei de falar' }).click()
    await expect(area.getByLabel('Resposta do candidato (simulada)')).toHaveValue('Eu fechava o balanço todo mês e fazia a conciliação bancária.')
    await expect(area.getByText('Texto vindo da gravação. Confira e corrija se precisar.')).toBeVisible()
    await area.getByRole('button', { name: 'Testar resposta' }).click()
    await expect(result(page).getByText('✓ Resposta suficiente')).toBeVisible()
    await expect(result(page)).toContainText('Resposta suficiente: a entrevista seguiria para a próxima pergunta.')
    await expect(result(page).getByRole('listitem')).toHaveCount(2)
    await expect(result(page)).toContainText('Habilidades')
    await expect(result(page)).toContainText('Fechamento contábil, Conciliação bancária')
    expect(bodies[1]).toMatchObject({ source: 'voice', asked: FOLLOWUP, history: [{ asked: 'Como era o seu dia a dia nesse trabalho?', answer: 'Eu cuidava das contas.' }] })

    // The effective prompt, folded
    await result(page).getByText('Ver o prompt enviado à IA').click()
    await expect(result(page)).toContainText('Avaliação e aprofundamento · entrevista-avaliacao-v2')
    await expect(result(page)).toContainText('"tom":"acolhedor e animado"')
    await blurActive(page)
    await shot(page, info, 'a41-admin-roteiro-testar-resultado', 'Painel admin: teste com aprofundamento respondido, itens para o perfil e o prompt enviado à IA', {
      element: testArea(page),
      change: 'Tela nova: o teste continua no aprofundamento (a resposta pode ser gravada e vira texto), mostra o que iria para o perfil e, num bloco que abre e fecha, o prompt exato enviado à IA.'
    })

    // Nothing was saved
    expect(api.calls.filter(c => c.startsWith('PUT /admin/interview/scripts'))).toEqual([])
    await expect(page.getByRole('region', { name: 'Ações do rascunho' })).toContainText('Há alterações não salvas.')
  })

  test('IA fora do ar no teste: avisa e ainda mostra o prompt', async ({ page, api }) => {
    useAdminPanel(api)
    api.on('POST /admin/interview/scripts/:id/test-turn', () => ({
      body: {
        question: { id: 'busca', text: 'Que tipo de trabalho você procura agora?' },
        asked: 'Que tipo de trabalho você procura agora?',
        answer: 'Meio período.',
        ai_available: false,
        ai_error: 'ai_unavailable',
        evaluation: null,
        next: { action: 'next_question', followup_text: '', followups_done: 0, max_followups: 2, note: 'A IA não respondeu agora. Na entrevista, a resposta seria aceita e a próxima pergunta viria.' },
        extraction: { available: false, items: [], error: 'ai_unavailable' },
        prompts: [{ kind: 'evaluation', version: 'entrevista-avaliacao-v2', system: 'sistema', user: 'usuario' }]
      }
    }))
    await loginAs(page, adminUser)
    await page.goto('/admin/roteiros/2')
    const area = testArea(page)
    await area.getByLabel('Pergunta para testar').selectOption('busca')
    await area.getByLabel('Resposta do candidato (simulada)').fill('Meio período.')
    await area.getByRole('button', { name: 'Testar resposta' }).click()
    await expect(result(page)).toContainText('A IA não respondeu agora')
    await expect(result(page)).toContainText('A IA não respondeu a esta parte agora.')
    await expect(result(page).getByText('Ver o prompt enviado à IA')).toBeVisible()
  })

  test('ouvir a abertura e o encerramento com a voz e a velocidade do roteiro', async ({ page, api }) => {
    await fakeSpeaker(page)
    const admin = useAdminPanel(api)
    await loginAs(page, adminUser)
    await page.goto('/admin/roteiros/2')
    const preview = page.getByRole('complementary', { name: 'Como a entrevista vai soar' })
    await expect(preview.getByRole('listitem').first()).toContainText('Abertura')
    await preview.getByRole('button', { name: 'Ouvir a abertura' }).click()
    await expect.poll(() => admin.voice.previews.length).toBe(1)
    expect(admin.voice.previews[0]).toEqual({ text: admin.scripts[1].persona.greeting, speech_rate: 0.9 })
    await preview.getByRole('button', { name: 'Ouvir o encerramento' }).click()
    await expect.poll(() => admin.voice.previews.length).toBe(2)
    expect(admin.voice.previews[1].text).toBe(admin.scripts[1].persona.closing)
  })

  test('comparar duas versões: o que entrou, saiu e mudou, com antes e depois', async ({ page, api }, info) => {
    const admin = useAdminPanel(api)
    // Version 1 had a shorter question, an extra question and a faster voice
    const v1 = admin.scripts[0]
    v1.blocks = structuredClone(v1.blocks) // seed shares the block object with version 2
    v1.persona.tone = 'simples'
    v1.blocks[0].questions[1] = { ...v1.blocks[0].questions[1], text: 'Como era o seu dia?', sufficiency_criteria: [] }
    v1.blocks[0].questions.push({ ...v1.blocks[0].questions[1], id: 'salario', text: 'Quanto você ganhava?', goal: 'Faixa salarial' })
    v1.blocks[0].questions = v1.blocks[0].questions.filter(q => q.id !== 'lideranca')
    await loginAs(page, adminUser)
    await page.goto('/admin/roteiros')
    await page.getByRole('button', { name: 'Comparar com outra versão: a versão 2' }).click()
    const cmp = page.getByRole('region', { name: 'O que mudou entre a versão 1 e a versão 2' })
    await expect(cmp).toBeFocused()
    await expect(cmp.getByLabel('Comparar a versão 2 com')).toHaveValue('1')
    await expect(cmp).toContainText('Resumo: 4 perguntas novas, 1 pergunta removida, 1 pergunta alterada, 3 mudanças nos dados gerais.')
    await expect(cmp).toContainText('TomAntessimplesDepoisacolhedor, simples, respeitoso')
    const traj = cmp.getByRole('listitem').filter({ hasText: 'Bloco “Sua trajetória”' })
    await expect(traj.getByText('Pergunta nova')).toBeVisible()
    await expect(traj.getByText('Pergunta removida')).toBeVisible()
    await expect(traj).toContainText('PerguntaAntesComo era o seu dia?DepoisComo era o seu dia a dia nesse trabalho?')
    await expect(cmp.getByText('Bloco novo')).toHaveCount(2)
    await blurActive(page)
    await shot(page, info, 'a42-admin-roteiro-comparar-versoes', 'Painel admin: comparar duas versões do roteiro (o que entrou, saiu e mudou)', {
      element: cmp,
      change: 'Tela nova: no histórico, "Comparar com…" mostra o que mudou entre duas versões, bloco por bloco e pergunta por pergunta, com etiquetas (nova, removida, alterada) e o texto de antes e depois.'
    })

    // A draft can be compared too (only the name changed)
    admin.scripts.push({ ...structuredClone(admin.scripts[1]), id: 9, name: 'Ajustes de dezembro', status: 'draft', version: 0, published_at: null, published_by: null })
    await page.reload()
    await page.getByRole('button', { name: 'Comparar com outra versão: a versão 2' }).click()
    const cmp2 = page.getByRole('region', { name: /O que mudou entre a versão 1 e a versão 2/ })
    await cmp2.getByLabel('Comparar a versão 2 com').selectOption('9')
    const same = page.getByRole('region', { name: 'O que mudou entre a versão 2 e o rascunho “Ajustes de dezembro”' })
    await expect(same).toContainText('Resumo: 1 mudança nos dados gerais.')
    await expect(same).toContainText('Nome do roteiroAntesRoteiro padrão 60+DepoisAjustes de dezembro')
    await same.getByRole('button', { name: 'Fechar comparação' }).click()
    await expect(same).toHaveCount(0)
  })
})
