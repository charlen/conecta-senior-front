import { useState } from 'react'
import { Button } from '../atoms/Button'
import { jobPrepApi } from '../../services/jobPrepApi'

type Props = {
  /** Job of the adapted résumé; omit for the base résumé */
  jobId?: string
  label?: string
  className?: string
}

/** Downloads the accessible PDF of the résumé (#974), with loading and error states. */
export function ResumePdfButton({ jobId, label = 'Baixar meu currículo em PDF', className = '' }: Props) {
  const [state, setState] = useState<'idle' | 'loading' | 'done' | 'error'>('idle')
  const [message, setMessage] = useState('')
  const download = async () => {
    setState('loading')
    try {
      const name = await jobPrepApi.downloadPdf(jobId)
      setState('done')
      setMessage(`Pronto! O arquivo ${name} foi baixado.`)
    } catch (err) {
      setState('error')
      setMessage((err as Error).message || 'Não foi possível gerar o PDF agora. Tente de novo.')
    }
  }
  return (
    <div className={className}>
      <Button variant="secondary" className="w-full md:w-auto" onClick={download} disabled={state === 'loading'} aria-busy={state === 'loading'}>
        <span aria-hidden="true" className="mr-2">⬇</span>
        {state === 'loading' ? 'Gerando o PDF…' : label}
      </Button>
      <p role={state === 'error' ? 'alert' : 'status'} className={`mt-2 text-lg ${state === 'error' ? 'font-semibold text-red-800' : 'text-slate-700'}`}>
        {state === 'done' || state === 'error' ? message : ''}
      </p>
    </div>
  )
}
