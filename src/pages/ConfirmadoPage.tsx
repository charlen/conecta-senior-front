import { Heading } from '../components/atoms/Heading'
import { Text } from '../components/atoms/Text'
import { Button } from '../components/atoms/Button'
import { homePathFor, roleFromToken } from '../utils/roles'

export default function ConfirmadoPage() {
  const handleContinue = () => {
    window.location.href = homePathFor(roleFromToken(localStorage.getItem('token')))
  }
  return (
    <main className="min-h-screen bg-surface p-6 flex items-center justify-center">
      <div className="max-w-md text-center bg-white rounded-xl p-8">
        <Heading level={1} className="text-3xl font-bold text-slate-900">Perfil confirmado!</Heading>
        <Text className="mt-4 text-xl leading-relaxed text-slate-700">Seu perfil foi criado com sucesso. Agora você pode explorar vagas compatíveis.</Text>
        <Button className="mt-6" variant="primary" onClick={handleContinue}>Continuar</Button>
      </div>
    </main>
  )
}
