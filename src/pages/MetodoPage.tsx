import { CartaoOpcao } from '../components/molecules/CartaoOpcao'
import { Button } from '../components/atoms/Button'
import { IconDocument, IconKeyboard, IconMic } from '../components/atoms/icons'
import { OnboardingTemplate } from '../components/templates/OnboardingTemplate'
import { useRascunhoPerfil } from '../hooks/useRascunhoPerfil'

export default function MetodoPage() {
  const { rascunho, setMetodo, setProgresso } = useRascunhoPerfil()
  const metodo = rascunho.metodo

  const escolher = (m: 'pdf' | 'manual' | 'voz') => {
    setMetodo(m)
    setProgresso('metodo_escolhido')
    if (m === 'pdf') window.location.href = '/comecar/curriculo'
    if (m === 'manual') window.location.href = '/comecar/passo/1'
    if (m === 'voz') window.location.href = '/comecar/entrevista'
  }

  return (
    <OnboardingTemplate
      title="Como você prefere preencher?"
      intro="Escolha a forma mais confortável para você."
      footer={
        <Button variant="secondary" className="w-full md:w-auto" onClick={() => (window.location.href = '/meu-perfil')}>Voltar</Button>
      }
    >
      <div className="flex flex-col gap-4 md:gap-5">
        <CartaoOpcao
          titulo="Enviar currículo em PDF"
          descricao="Faça upload do seu currículo e nós extraímos as informações"
          icone={<IconDocument size={30} />}
          seta
          selecionado={metodo === 'pdf'}
          onClick={() => escolher('pdf')}
        />
        <CartaoOpcao
          titulo="Preencher digitando"
          descricao="Responda as perguntas passo a passo"
          icone={<IconKeyboard size={30} />}
          seta
          selecionado={metodo === 'manual'}
          onClick={() => escolher('manual')}
        />
        <CartaoOpcao
          titulo="Responder falando"
          descricao="Ouça as perguntas e responda falando, como numa conversa"
          icone={<IconMic size={30} />}
          seta
          selecionado={metodo === 'voz'}
          onClick={() => escolher('voz')}
        />
      </div>
    </OnboardingTemplate>
  )
}
