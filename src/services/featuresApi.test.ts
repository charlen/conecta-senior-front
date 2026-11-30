import { afterEach, describe, expect, it, vi } from 'vitest'
import { featuresApi, toFeatures } from './featuresApi'

afterEach(() => {
  vi.unstubAllGlobals()
  featuresApi.reset()
})

describe('toFeatures (CS-1019)', () => {
  it('só false explícito desliga', () => {
    expect(toFeatures({ assistente_ia: false, entrevista: true })).toEqual({ assistente_ia: false, entrevista: true })
    expect(toFeatures({ entrevista: false })).toEqual({ assistente_ia: true, entrevista: false })
    expect(toFeatures(null)).toEqual({ assistente_ia: true, entrevista: true })
    expect(toFeatures({ assistente_ia: 'false' })).toEqual({ assistente_ia: true, entrevista: true })
  })
})

describe('featuresApi.get', () => {
  it('lê GET /features uma vez só', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ assistente_ia: false, entrevista: true }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    expect(await featuresApi.get()).toEqual({ assistente_ia: false, entrevista: true })
    expect(await featuresApi.get()).toEqual({ assistente_ia: false, entrevista: true })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(String((fetchMock.mock.calls[0] as unknown[])[0])).toMatch(/\/features$/)
  })

  it('API antiga (404), erro ou rede fora: tudo ligado', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('not found', { status: 404 })))
    expect(await featuresApi.get()).toEqual({ assistente_ia: true, entrevista: true })
    featuresApi.reset()
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch') }))
    expect(await featuresApi.get()).toEqual({ assistente_ia: true, entrevista: true })
  })
})
