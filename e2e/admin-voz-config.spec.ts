/**
 * "Voz: transcrição e fala" in /admin/ia (Titan CS-1054): Whisper/OmniVoice addresses, language,
 * voice mode, described voice, default speed, timeout and memory cache editable without deploy
 * (same rows, history and "voltar ao valor do ambiente" as the AI settings), a confirmation
 * before changing a service address, and the quick test (transcribe a file, speak a phrase,
 * GET /admin/voice/health). Prints a90–a92. Data: fixtures/adminIaData.ts (seedVoiceConfig).
 */
import type { Page } from '@playwright/test'
import { loginAs } from './fixtures/auth'
import { TRANSCRIBED_REFERENCE, adminUser, useAdminPanel } from './fixtures/adminData'
import { seedVoiceConfig } from './fixtures/adminIaData'
import { fakeSpeaker } from './fixtures/entrevistaData'
import type { MockApi } from './fixtures/mockApi'
import { shot } from './fixtures/shots'
import { expect, test } from './fixtures/test'

test.describe.configure({ timeout: 120_000 })
test.use({ actionTimeout: 15_000 })

const voz = (page: Page) => page.getByRole('region', { name: 'Voz: transcrição e fala' })
const teste = (page: Page) => voz(page).getByRole('group', { name: 'Teste rápido da voz' })

function setup(api: MockApi) {
  const admin = useAdminPanel(api)
  admin.ai.config.push(...seedVoiceConfig())
  return admin
}

/** A valid 0,2 s silent WAV, built in the test (no audio file in the repo). */
function silentWav(): Buffer {
  const samples = 1600
  const b = Buffer.alloc(44 + samples * 2)
  b.write('RIFF', 0)
  b.writeUInt32LE(36 + samples * 2, 4)
  b.write('WAVEfmt ', 8)
  b.writeUInt32LE(16, 16)
  b.writeUInt16LE(1, 20)
  b.writeUInt16LE(1, 22)
  b.writeUInt32LE(8000, 24)
  b.writeUInt32LE(16000, 28)
  b.writeUInt16LE(2, 32)
  b.writeUInt16LE(16, 34)
  b.write('data', 36)
  b.writeUInt32LE(samples * 2, 40)
  return b
}

test.describe('Painel admin: voz sem deploy', () => {
  test('configurações da voz com confirmação ao trocar endereço e histórico', async ({ page, api }, info) => {
    setup(api)
    await loginAs(page, adminUser)
    await page.goto('/admin/ia')
    await expect(voz(page)).toBeVisible()
    const idioma = voz(page).getByRole('listitem', { name: 'Idioma da transcrição' })
    await expect(idioma).toContainText('Português (pt)')
    await expect(idioma).toContainText('Padrão do sistema')
    const stt = voz(page).getByRole('listitem', { name: 'Endereço da transcrição (Whisper)' })
    await expect(stt).toContainText('http://192.168.0.60:8073')
    // As configurações da IA não ganharam as chaves de voz
    await expect(page.getByRole('region', { name: 'Configurações da IA' }).getByText('VOICE_STT_URL')).toHaveCount(0)
    await shot(page, info, 'a90-admin-voz-config', 'Painel admin: voz (endereços, idioma, modo, velocidade, tempo e cache) e teste rápido', {
      element: voz(page),
      change: 'Tela nova: endereços da transcrição e da fala, idioma, modo da voz, velocidade padrão, tempo máximo e cache da voz podem ser trocados no painel, sem deploy, com o teste rápido logo abaixo.'
    })

    // Endereço inválido: conferido antes de enviar
    await stt.getByRole('button', { name: 'Alterar Endereço da transcrição (Whisper)' }).click()
    const input = stt.getByLabel(/Novo valor/)
    await input.fill('ftp://whisper')
    await stt.getByRole('button', { name: 'Salvar' }).click()
    await expect(stt.getByRole('alert')).toHaveText('Use um endereço completo começando com http:// ou https://.')

    // Endereço válido: pede confirmação; cancelar não salva
    await input.fill('http://whisper.novo:8073')
    await stt.getByRole('button', { name: 'Salvar' }).click()
    const dialog = page.getByRole('alertdialog')
    await expect(dialog).toContainText('Endereço da transcrição (Whisper): passa de http://192.168.0.60:8073 para http://whisper.novo:8073')
    await shot(page, info, 'a91-admin-voz-confirmar-endereco', 'Painel admin: confirmação antes de trocar o endereço da transcrição', {
      element: dialog,
      change: 'Tela nova: trocar o endereço de um serviço de voz pede confirmação, mostrando o endereço antigo e o novo e avisando que a voz da entrevista para se estiver errado.'
    })
    await dialog.getByRole('button', { name: 'Cancelar' }).click()
    expect(api.calls).not.toContain('PUT /admin/ai/config/VOICE_STT_URL')
    await stt.getByRole('button', { name: 'Salvar' }).click()
    await page.getByRole('alertdialog').getByRole('button', { name: 'Trocar endereço' }).click()
    await expect(voz(page).getByRole('status').first()).toHaveText('Endereço da transcrição (Whisper) agora é http://whisper.novo:8073.')
    expect(api.lastBody('PUT /admin/ai/config/:chave')).toEqual({ valor: 'http://whisper.novo:8073' })
    await expect(stt).toContainText('Alterado no painel')
    const history = page.getByRole('list', { name: 'Alterações' }).getByRole('listitem')
    await expect(history.first()).toContainText(`${adminUser.email} alterou Endereço da transcrição (Whisper)`)
    await expect(history.first()).toContainText('de http://192.168.0.60:8073 para http://whisper.novo:8073')

    // Idioma: lista fechada, sem confirmação
    await idioma.getByRole('button', { name: 'Alterar Idioma da transcrição' }).click()
    await idioma.getByLabel(/Novo valor/).selectOption('es')
    await idioma.getByRole('button', { name: 'Salvar' }).click()
    await expect(idioma).toContainText('Espanhol (es)')
    expect(api.lastBody('PUT /admin/ai/config/:chave')).toEqual({ valor: 'es' })

    // Voltar ao valor do ambiente
    await stt.getByRole('button', { name: 'Voltar ao valor do ambiente: Endereço da transcrição (Whisper)' }).click()
    await page.getByRole('alertdialog').getByRole('button', { name: 'Voltar ao valor do ambiente' }).click()
    await expect(stt).toContainText('Do ambiente')
    expect(api.calls).toContain('DELETE /admin/ai/config/VOICE_STT_URL')
  })

  test('teste rápido: os dois serviços de uma vez', async ({ page, api }, info) => {
    setup(api)
    api.on('GET /admin/voice/health', () => ({
      body: {
        ok: false,
        stt: { ok: true, url: 'http://192.168.0.60:8073', latencia_ms: 55, detalhe: 'Bom dia! Este é um teste rápido da voz.' },
        tts: { ok: false, url: 'http://192.168.0.60:8072', latencia_ms: 5003, erro: 'voice upstream unavailable: tts: context deadline exceeded' },
        idioma: 'pt',
        modo: 'auto',
        tempo_maximo_segundos: 5
      }
    }))
    await loginAs(page, adminUser)
    await page.goto('/admin/ia')
    await teste(page).getByRole('button', { name: 'Testar os dois serviços' }).click()
    const saude = teste(page).getByTestId('voz-teste-saude')
    await expect(saude).toContainText('Um dos serviços está com problema.')
    await expect(saude).toContainText('Fala: com problema · 5 s')
    await expect(saude).toContainText('context deadline exceeded')
    await expect(saude).toContainText('Transcrição: funcionando · 55 ms')
    await expect(saude).toContainText('Bom dia! Este é um teste rápido da voz.')
    expect(api.calls).toContain('GET /admin/voice/health')
    await shot(page, info, 'a92-admin-voz-teste-rapido', 'Painel admin: teste rápido da voz com a fala fora do ar', {
      element: teste(page),
      change: 'Tela nova: o teste rápido gera uma frase na fala e a transcreve, mostrando para cada serviço se funciona, o tempo de resposta e o erro em caso de falha.'
    })
  })

  test('teste rápido: transcrever um arquivo e ouvir uma frase', async ({ page, api }) => {
    const admin = setup(api)
    await fakeSpeaker(page)
    await loginAs(page, adminUser)
    await page.goto('/admin/ia')
    const t = teste(page)

    // Sem arquivo: pede um
    await t.getByRole('button', { name: 'Testar transcrição' }).click()
    await expect(t.getByTestId('voz-teste-stt')).toContainText('Escolha um arquivo de áudio curto')
    await t.getByLabel('Arquivo de áudio curto').setInputFiles({ name: 'teste.wav', mimeType: 'audio/wav', buffer: silentWav() })
    await expect(t.getByTestId('voz-teste-arquivo')).toHaveText('teste.wav')
    await t.getByRole('button', { name: 'Testar transcrição' }).click()
    await expect(t.getByTestId('voz-teste-stt')).toContainText(`Texto: “${TRANSCRIBED_REFERENCE}”`)
    await expect(t.getByTestId('voz-teste-stt')).toContainText('Respondeu em')
    expect(api.calls).toContain('POST /admin/voice/transcribe')

    await t.getByLabel('Frase para ouvir').fill('Olá, tudo bem?')
    await t.getByRole('button', { name: 'Testar fala' }).click()
    await expect(t.getByTestId('voz-teste-tts')).toContainText('Respondeu em')
    expect(admin.voice.previews.at(-1)).toEqual({ text: 'Olá, tudo bem?' })
    await expect(t.getByLabel('Fala do teste')).toBeVisible()
    expect(await page.evaluate(() => (window as unknown as { __plays: number }).__plays)).toBeGreaterThan(0)

    // Frase vazia
    await t.getByLabel('Frase para ouvir').fill('  ')
    await t.getByRole('button', { name: 'Testar fala' }).click()
    await expect(t.getByTestId('voz-teste-tts')).toHaveText('Escreva uma frase para ouvir.')
  })
})
