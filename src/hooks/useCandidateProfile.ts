import { useCallback, useEffect, useState } from 'react'
import type { CandidateProfile, FieldError } from '../types/candidate'
import { profileApi, ProfileValidationError } from '../services/profileApi'

type Status = 'loading' | 'ready' | 'saving' | 'saved' | 'error'

/**
 * Loads the saved canonical profile, optionally seeds it with a draft
 * (PDF parse, wizard, voice) and saves it back with field-level errors.
 */
export function useCandidateProfile(seed?: (saved: CandidateProfile) => CandidateProfile) {
  const [profile, setProfile] = useState<CandidateProfile | null>(null)
  const [errors, setErrors] = useState<FieldError[]>([])
  const [status, setStatus] = useState<Status>('loading')
  const [message, setMessage] = useState<string | null>(null)
  const [profileId, setProfileId] = useState<string | null>(null)
  const [photoUrl, setPhotoUrl] = useState<string | null>(null)
  /** From the last save: were the suggested jobs recalculated? (undefined = older API) */
  const [matchingUpdated, setMatchingUpdated] = useState<boolean | undefined>(undefined)
  /** Bumped by reload() after a failed first load ("Tentar de novo"). */
  const [loadKey, setLoadKey] = useState(0)

  useEffect(() => {
    let active = true
    profileApi
      .getMine()
      .then(res => {
        if (!active) return
        setProfileId(res.id)
        setPhotoUrl(res.photo_url || null)
        setProfile(seed ? seed(res.profile) : res.profile)
        setStatus('ready')
      })
      .catch((err: Error) => {
        if (!active) return
        setMessage(err.message)
        setStatus('error')
      })
    return () => {
      active = false
    }
    // seed is intentionally read only on load (not a dependency)
  }, [loadKey])

  const reload = useCallback(() => {
    setMessage(null)
    setStatus('loading')
    setLoadKey(k => k + 1)
  }, [])

  const save = useCallback(async (next?: CandidateProfile): Promise<boolean> => {
    const target = next ?? profile
    if (!target) return false
    setStatus('saving')
    setMessage(null)
    try {
      const res = await profileApi.saveMine(target)
      setProfile(res.profile)
      setMatchingUpdated(res.matching_updated)
      setErrors([])
      setStatus('saved')
      return true
    } catch (err) {
      if (err instanceof ProfileValidationError) {
        setErrors(err.fields)
        setMessage(
          err.fields.length === 1
            ? 'Uma informação precisa ser corrigida. Ela está marcada em vermelho.'
            : `${err.fields.length} informações precisam ser corrigidas. Elas estão marcadas em vermelho.`
        )
        setTimeout(() => {
          const first = err.fields[0]?.field.replace(/^experiences\.\d+\.role$/, 'exp-role').replace('preferences.', '')
          document.getElementById(first ?? '')?.focus()
        }, 0)
      } else {
        setMessage((err as Error).message)
      }
      setStatus('ready')
      return false
    }
  }, [profile])

  const clearFeedback = useCallback(() => {
    setErrors([])
    setMessage(null)
    setStatus(s => (s === 'saved' ? 'ready' : s))
  }, [])

  return { profile, setProfile, errors, status, message, save, clearFeedback, profileId, photoUrl, setPhotoUrl, matchingUpdated, reload }
}
