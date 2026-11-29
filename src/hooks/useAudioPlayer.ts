import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * One audio at a time for the admin voice screen (CS-1069): `play(key, load)` fetches the
 * Blob once per key (cached as an object URL), stops whatever was playing and plays it.
 * `playing` is the key on air (null when silent), `loading` the key being fetched.
 */
export function useAudioPlayer() {
  const [playing, setPlaying] = useState<string | null>(null)
  const [loading, setLoading] = useState<string | null>(null)
  const audio = useRef<HTMLAudioElement | null>(null)
  const urls = useRef(new Map<string, string>())

  const stop = useCallback(() => {
    audio.current?.pause()
    audio.current = null
    setPlaying(null)
  }, [])

  /** Resolves after play() started; rejects when loading fails (the caller shows the message). */
  const play = useCallback(
    async (key: string, load: () => Promise<Blob>) => {
      stop()
      let url = urls.current.get(key)
      if (!url) {
        setLoading(key)
        try {
          url = URL.createObjectURL(await load())
        } finally {
          setLoading(null)
        }
        urls.current.set(key, url)
      }
      const a = new Audio(url)
      audio.current = a
      a.onended = () => {
        if (audio.current === a) setPlaying(null)
      }
      setPlaying(key)
      try {
        await a.play()
      } catch (e) {
        if (audio.current === a) setPlaying(null)
        throw e
      }
    },
    [stop]
  )

  /** Drops cached audio whose key starts with `prefix` (a profile that changed or was deleted). */
  const forget = useCallback((prefix: string) => {
    for (const [k, url] of urls.current) {
      if (!k.startsWith(prefix)) continue
      URL.revokeObjectURL(url)
      urls.current.delete(k)
    }
  }, [])

  useEffect(() => {
    const cache = urls.current
    return () => {
      audio.current?.pause()
      cache.forEach(url => URL.revokeObjectURL(url))
    }
  }, [])

  return { playing, loading, play, stop, forget }
}
