import { useEffect, useRef, useState } from 'react'
import { Avatar } from '../atoms/Avatar'
import { Button } from '../atoms/Button'
import { Alerta } from '../molecules/Alerta'
import { ConfirmModal } from '../molecules/ConfirmModal'
import { squarePhoto } from '../../utils/image'
import { profileApi } from '../../services/profileApi'

type PhotoEditorProps = {
  name: string
  currentUrl: string | null
  onSaved: (photoUrl: string) => void
  onRemoved: () => void
  onCancel: () => void
}

export function PhotoEditor({ name, currentUrl, onSaved, onRemoved, onCancel }: PhotoEditorProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState<{ blob: Blob; url: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirmRemove, setConfirmRemove] = useState(false)

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview.url) }, [preview])

  const choose = async (file?: File) => {
    if (!file) return
    setError(null)
    try {
      const blob = await squarePhoto(file)
      setPreview({ blob, url: URL.createObjectURL(blob) })
    } catch (e) {
      setError((e as Error).message)
    }
  }

  const save = async () => {
    if (!preview) return
    setBusy(true)
    setError(null)
    try {
      onSaved((await profileApi.uploadPhoto(preview.blob)).photo_url)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    setConfirmRemove(false)
    setBusy(true)
    try {
      await profileApi.deletePhoto()
      onRemoved()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const hasPhoto = Boolean(preview || currentUrl)

  // One block, no card of its own: PageTemplate is full width on phones and the single card on desktop.
  // Buttons stack full width in the order of the decision: Salvar, Escolher outra foto, Cancelar.
  return (
    <div className="space-y-8">
      {error && <Alerta live tipo="erro">{error}</Alerta>}
      <div className="flex flex-col items-center gap-6">
        <Avatar src={preview?.url ?? currentUrl} name={name} size="2xl" />
        <p className="max-w-xl text-center text-xl leading-relaxed text-slate-700 md:text-2xl">
          {preview ? 'Assim vai ficar sua foto. Gostou? Toque em Salvar.' : 'Use uma foto do rosto, com boa luz. Ela aparece para as empresas.'}
        </p>
      </div>
      <input ref={inputRef} type="file" accept="image/*" className="sr-only" id="photo-input" tabIndex={-1} aria-hidden="true"
        onChange={e => { choose(e.target.files?.[0]); e.target.value = '' }} />
      <div className="mx-auto flex w-full max-w-md flex-col gap-4">
        {preview && (
          <Button type="button" variant="primary" className="w-full" onClick={save} disabled={busy}>{busy ? 'Enviando...' : 'Salvar'}</Button>
        )}
        <Button type="button" variant={preview ? 'secondary' : 'primary'} className="w-full" onClick={() => inputRef.current?.click()} disabled={busy}>
          {hasPhoto ? 'Escolher outra foto' : 'Escolher foto'}
        </Button>
        {currentUrl && !preview && (
          <Button type="button" variant="secondary" className="w-full" onClick={() => setConfirmRemove(true)} disabled={busy}>Remover foto</Button>
        )}
        <Button type="button" variant="secondary" className="w-full" onClick={onCancel} disabled={busy}>Cancelar</Button>
      </div>
      <ConfirmModal open={confirmRemove} tone="danger" title="Remover sua foto?" message="Seu perfil vai mostrar suas iniciais no lugar da foto."
        confirmLabel="Sim, remover" cancelLabel="Não, manter" onConfirm={remove} onCancel={() => setConfirmRemove(false)} />
    </div>
  )
}
