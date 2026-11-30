import { useEffect, useState } from 'react'
import { ALL_ON, featuresApi, type Features } from '../services/featuresApi'

/**
 * O que está ligado (CS-1019). Enquanto lê, tudo aparece como ligado (a tela não pisca quando a
 * IA está ligada, que é o normal); `loaded` diz quando a resposta chegou.
 */
export function useFeatures(): Features & { loaded: boolean } {
  const [state, setState] = useState<Features & { loaded: boolean }>({ ...ALL_ON, loaded: false })
  useEffect(() => {
    let alive = true
    void featuresApi.get().then(f => {
      if (alive) setState({ ...f, loaded: true })
    })
    return () => {
      alive = false
    }
  }, [])
  return state
}
