import { PageTemplate } from "../components/templates/PageTemplate";
import { ProfileReviewFlow } from "../components/organisms/ProfileReviewFlow";
import { Button } from "../components/atoms/Button";
import { AiResumeCta } from "../components/molecules/AiResumeCta";
import { CartaoOpcao } from "../components/molecules/CartaoOpcao";
import { ResumePdfButton } from "../components/molecules/ResumePdfButton";
import { IconDocument, IconKeyboard, IconMic } from "../components/atoms/icons";
import { LearnCta } from "../components/molecules/LearnCta";
import { ApagarRespostasEntrevista } from "../components/organisms/ApagarRespostasEntrevista";
import { useFeatures } from "../hooks/useFeatures";

export default function PerfilPage() {
  const { entrevista } = useFeatures(); // CS-1019: sem "Responder falando" com a entrevista desligada
  return (
    <PageTemplate>
      <div className="space-y-8">
        <ProfileReviewFlow
          mode="profile"
          header={
            <header className="space-y-3">
              <h1 className="text-4xl md:text-5xl font-extrabold text-slate-900">
                Meu perfil
              </h1>
              <p className="text-xl md:text-2xl text-slate-700 leading-relaxed">
                É com estas informações que encontramos as vagas mais
                compatíveis com você. Toque em Alterar para mudar uma parte.
              </p>
              <AiResumeCta className="mt-6" />
            </header>
          }
          footer={
            <div className="space-y-8">
            <LearnCta />
            <section aria-labelledby="atualizar-perfil" className="space-y-4 border-t-2 border-slate-100 pt-8">
              <h2 id="atualizar-perfil" className="text-2xl md:text-3xl font-bold text-slate-900">Atualizar meu perfil</h2>
              <p className="text-lg md:text-xl text-slate-700">Escolha a forma mais confortável para atualizar suas informações.</p>
              <div className="flex flex-col gap-4">
                <CartaoOpcao titulo="Enviar currículo em PDF" descricao="Nós lemos o arquivo e você confere antes de salvar" icone={<IconDocument size={30} />} seta onClick={() => (window.location.href = "/comecar/curriculo")} />
                <CartaoOpcao titulo="Responder digitando" descricao="Perguntas passo a passo" icone={<IconKeyboard size={30} />} seta onClick={() => (window.location.href = "/comecar/passo/1")} />
                {entrevista && <CartaoOpcao titulo="Responder falando" descricao="Ouça as perguntas e responda falando, como numa conversa" icone={<IconMic size={30} />} seta onClick={() => (window.location.href = "/comecar/entrevista")} />}
              </div>
            </section>
            <section aria-labelledby="baixar-curriculo" className="space-y-4 border-t-2 border-slate-100 pt-8">
              <h2 id="baixar-curriculo" className="text-2xl md:text-3xl font-bold text-slate-900">Baixar meu currículo</h2>
              <p className="text-lg md:text-xl text-slate-700">Um PDF com letra grande, que programas de seleção e leitores de tela conseguem ler.</p>
              <ResumePdfButton />
            </section>
            <ApagarRespostasEntrevista />
            <div className="flex flex-col gap-4 border-t-2 border-slate-100 pt-8 md:flex-row md:justify-between">
              <Button
                variant="secondary"
                onClick={() => (window.location.href = "/vagas")}
              >
                Voltar para as vagas
              </Button>
            </div>
            </div>
          }
        />
      </div>
    </PageTemplate>
  );
}
