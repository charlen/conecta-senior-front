/**
 * Data and handlers of the "candidato" group (e2e/candidato.spec.ts).
 *
 * Kept apart from data.ts/mockApi.ts so the recruiter group can change those in parallel.
 * Everything is generated in code (no binary fixtures): the PDF and the photo are tiny,
 * fixed byte buffers, so prints stay deterministic.
 *
 * HOW TO EXTEND
 * - New candidate-only data goes here; register handlers in the spec with the `use*`
 *   helpers below (they call `api.on`, so they only affect the current test).
 * - Handlers mirror conecta-senior-backend (account_handler.go, profile_handler.go,
 *   resume_handler.go, internal/domain/candidate/profile.go).
 */
import { deflateSync } from 'node:zlib'
import type { CandidateProfile, FieldError } from '../../src/types/candidate'
import type { ResumeResponse } from '../../src/types/resume'
import { PASSWORD, VALID_CODE, profileResponse } from './data'
import type { MockApi } from './mockApi'

// ---------- files ----------

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
function crc32(buf: Buffer): number {
  let c = 0xffffffff
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}

/**
 * Landscape 240x160 PNG: blue background with a "face" (skin circle) slightly left of the
 * center. The PhotoEditor crops it to a centered square, so the print shows the crop.
 */
export function photoPng(width = 240, height = 160): Buffer {
  const raw = Buffer.alloc((width * 3 + 1) * height)
  const cx = width / 2 - 10
  const cy = height / 2
  for (let y = 0; y < height; y++) {
    const row = y * (width * 3 + 1)
    raw[row] = 0 // filter: none
    for (let x = 0; x < width; x++) {
      const d = Math.hypot(x - cx, y - cy)
      const [r, g, b] = d < 46 ? [233, 188, 150] : d < 52 ? [120, 72, 40] : x < 40 || x >= width - 40 ? [30, 64, 175] : [96, 165, 250]
      raw.set([r, g, b], row + 1 + x * 3)
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr.set([8, 2, 0, 0, 0], 8) // 8-bit RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ])
}

/** The same photo as the presigned media URL would serve it (data: URL, no network). */
export const photoDataUrl = () => `data:image/png;base64,${photoPng(160, 160).toString('base64')}`

/** Smallest valid-looking PDF: the mock never parses it, the front only checks the type. */
export const resumePdf = () =>
  Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n')

// ---------- profiles ----------

/** What POST /profiles/:id/resumes returns for João (new candidate) after reading his PDF. */
export const resumeDraft: CandidateProfile = {
  full_name: 'João Batista Pereira',
  phone: '(19) 99876-5432',
  city: 'Campinas',
  state: 'SP',
  headline: 'Eletricista predial',
  email: 'joao.pereira@example.com',
  birth_year: 1958,
  summary: 'Eletricista com 35 anos de experiência em manutenção predial e industrial. Gosto de ensinar os mais novos.',
  linkedin: '',
  skills: ['Instalações elétricas', 'Manutenção preventiva', 'Leitura de projetos'],
  experiences: [
    {
      role: 'Eletricista de manutenção',
      company: 'Condomínio Parque das Flores',
      start: '2008',
      end: '2023',
      current: false,
      description: 'Manutenção elétrica de 12 torres e acompanhamento de prestadores.'
    }
  ],
  education: [{ course: 'Técnico em Eletrotécnica', institution: 'SENAI Campinas', end_year: '1979' }],
  preferences: { modality: 'presencial', job_type: '', availability: 'Manhãs', locations: ['Campinas - SP'] }
}

export const resumeResponse: ResumeResponse = {
  id: 'r0000000-0000-4000-8000-000000000001',
  parsed: { name: resumeDraft.full_name, email: resumeDraft.email, location: 'Campinas, SP', title: resumeDraft.headline },
  resume: {
    profile_summary:
      'Profissional experiente em elétrica predial, com longa atuação em condomínios e formação técnica pelo SENAI.'
  },
  profile_draft: resumeDraft
}

const UFS = new Set(['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'])

/** Same rule as candidate.Profile.Invalid() in the backend: values that block PUT /profiles/me. */
export function invalidFields(p: CandidateProfile): FieldError[] {
  const out: FieldError[] = []
  const add = (field: string, message: string) => out.push({ field, message })
  if (p.phone) {
    const digits = p.phone.replace(/\D/g, '')
    if (digits.length < 10 || digits.length > 13) add('phone', 'Confira o telefone: use DDD + número, por exemplo (11) 98765-4321.')
  }
  if (p.state && !UFS.has(p.state)) add('state', 'Escolha um estado (UF) da lista.')
  p.experiences.forEach((e, i) => {
    if (!e.role) add(`experiences.${i}.role`, 'Informe o cargo ou função desta experiência.')
  })
  if (p.birth_year && (p.birth_year < 1920 || p.birth_year > 2010)) add('birth_year', 'Confira o ano de nascimento.')
  if (!['', 'presencial', 'remoto', 'hibrido'].includes(p.preferences.modality)) add('preferences.modality', 'Escolha presencial, remoto ou híbrido.')
  if (!['', 'clt', 'pj', 'temporario', 'voluntario'].includes(p.preferences.job_type)) add('preferences.job_type', 'Escolha um tipo de vaga válido.')
  return out
}

// ---------- handlers (register per test) ----------

/** PUT /profiles/me answers 422 `fields` for invalid values, like profile_handler.go Replace. */
export function useProfileValidation(api: MockApi) {
  api.on('PUT /profiles/me', ({ body }) => {
    const fields = invalidFields(body as CandidateProfile)
    return fields.length ? { status: 422, body: { error: 'validation failed', fields } } : undefined
  })
}

/** POST /profiles/:id/resumes returns the parsed PDF + canonical draft (resume_handler.go). */
export function useResumeUpload(api: MockApi) {
  api.on('POST /profiles/:id/resumes', () => ({ body: resumeResponse }))
}

/**
 * Photo upload as account_handler.go + S3: presign -> PUT to the signed URL -> confirm,
 * plus DELETE. `initial` is the photo the profile already has ('' = none).
 * GET /profiles/me reflects the current photo.
 */
export function usePhotoStorage(api: MockApi, initial = '') {
  const photo = { url: initial, uploaded: null as null | { contentType: string; bytes: number } }
  api.on('GET /profiles/me', ({ user }, { state }) => {
    if (!user) return undefined
    return { body: { ...profileResponse(user, state.profiles[user.id], `profile-${user.id}`), photo_url: photo.url, photo_version: photo.url ? 1 : 0 } }
  })
  api.on('POST /profiles/me/photo/upload-url', () => ({
    body: { upload_url: 'http://api.test/media-upload/profiles/e2e/photo.jpg?X-Amz-Signature=e2e', key: 'profiles/e2e/photo.jpg', content_type: 'image/jpeg', expires_in: 600 }
  }))
  api.on('PUT /media-upload/profiles/e2e/photo.jpg', ({ request }) => {
    photo.uploaded = { contentType: request.headers()['content-type'] ?? '', bytes: request.postDataBuffer()?.length ?? 0 }
    return { status: 200, body: {} }
  })
  api.on('PUT /profiles/me/photo', ({ body }) => {
    if ((body as { key?: string })?.key !== 'profiles/e2e/photo.jpg') return { status: 422, body: { error: 'Não encontramos a foto enviada. Tente enviar de novo.' } }
    photo.url = photoDataUrl()
    return { body: { photo_url: photo.url, photo_version: 1 } }
  })
  api.on('DELETE /profiles/me/photo', () => {
    photo.url = ''
    return { body: { photo_url: '', photo_version: 0 } }
  })
  return photo
}

/** PUT /users/me/password with the backend checks (current password or e-mail code). */
export function usePasswordChange(api: MockApi) {
  api.on('PUT /users/me/password', ({ body }) => {
    const input = (body ?? {}) as { current_password?: string; code?: string; new_password?: string }
    if (!input.new_password || input.new_password.length < 8) return { status: 422, body: { error: 'A nova senha precisa ter pelo menos 8 caracteres.', field: 'new_password' } }
    if (input.current_password) {
      if (input.current_password !== PASSWORD) return { status: 401, body: { error: 'A senha atual não confere.', field: 'current_password' } }
    } else if (input.code) {
      if (input.code !== VALID_CODE) return { status: 401, body: { error: 'O código não confere. Confira o último e-mail que enviamos.', field: 'code' } }
    } else {
      return { status: 400, body: { error: 'Informe a senha atual ou o código enviado por e-mail.' } }
    }
    return { body: { ok: true } }
  })
}
