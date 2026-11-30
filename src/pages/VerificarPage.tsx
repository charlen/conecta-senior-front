import { useEffect, useState } from 'react'
import { Button } from '../components/atoms/Button'
import { Heading } from '../components/atoms/Heading'
import { Spinner } from '../components/atoms/Spinner'
import { Alerta } from '../components/molecules/Alerta'
import { authApi } from '../services/authApi'
import { useAuth } from '../hooks/useAuth'

export default function VerificarPage() {
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading')
  const [message, setMessage] = useState('')
  const { setSession } = useAuth()

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const token = params.get('token')
    if (!token) {
      setStatus('error')
      setMessage('Este link de confirmação está incompleto. Abra de novo o link do e-mail ou entre com seu e-mail e senha.')
      return
    }
    authApi.confirm(token)
      .then(res => {
        setSession(res.token, res.user_id)
        setStatus('success')
        setMessage('Conta confirmada! Redirecionando...')
        setTimeout(() => {
          window.location.href = '/'
        }, 1500)
      })
      .catch(() => {
        setStatus('error')
        setMessage('Não conseguimos confirmar sua conta com este link. Ele pode ter vencido ou já ter sido usado.')
      })
  }, [setSession])

  return (
    <main className="min-h-screen flex items-center justify-center bg-surface p-6">
      <div className="w-full max-w-md bg-white rounded-xl p-8 shadow text-center">
        <Heading level={1} className="text-3xl font-bold text-slate-900">Verificando</Heading>
        {status === 'loading' && (
          <p className="mt-6 flex items-center justify-center gap-4 text-xl text-slate-700">
            <Spinner /> Confirmando sua conta…
          </p>
        )}
        {status === 'error' && (
          <div role="alert" className="mt-6 space-y-4">
            <Alerta tipo="erro">{message}</Alerta>
            <Button variant="primary" className="w-full" onClick={() => window.location.reload()}>Tentar de novo</Button>
            <Button variant="secondary" className="w-full" onClick={() => (window.location.href = '/entrar')}>Ir para Entrar</Button>
          </div>
        )}
        {status === 'success' && <Alerta live tipo="sucesso" className="mt-6">{message}</Alerta>}
      </div>
    </main>
  )
}
