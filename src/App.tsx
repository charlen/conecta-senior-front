import { FlowProvider } from './contexts/FlowContext'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { WelcomePage } from './pages/WelcomePage'
import { EmailPage } from './pages/EmailPage'
import { RegistrationPage } from './pages/RegistrationPage'
import { InterviewPage } from './pages/InterviewPage'
import { ResumePage } from './pages/ResumePage'
import { PreferencesPage } from './pages/PreferencesPage'
import { MatchingPage } from './pages/MatchingPage'
import { JobsPage } from './pages/JobsPage'
import { HomePage } from './pages/HomePage'
import { DashboardPage } from './pages/DashboardPage'
import { ConfirmPage } from './pages/ConfirmPage'
import DevComponentes from './pages/DevComponentes'
import CadastroPage from './pages/CadastroPage'
import EmpresasPage from './pages/EmpresasPage'
import ConfirmaEmailPage from './pages/ConfirmaEmailPage'
import EntrarPage from './pages/EntrarPage'
import VerificarPage from './pages/VerificarPage'
import MetodoPage from './pages/MetodoPage'
import WizardPage from './pages/WizardPage'
import CurriculoPage from './pages/CurriculoPage'
import VozPage from './pages/VozPage'
import EntrevistaPage from './pages/EntrevistaPage'
import RevisaoPage from './pages/RevisaoPage'
import ConfirmadoPage from './pages/ConfirmadoPage'
import PerfilPage from './pages/PerfilPage'
import MinhasVagasPage from './pages/MinhasVagasPage'
import IncluirVagaPage from './pages/IncluirVagaPage'
import EditarVagaPage from './pages/EditarVagaPage'
import CandidatosVagaPage from './pages/CandidatosVagaPage'
import PrivacidadePage from './pages/PrivacidadePage'
import TermosPage from './pages/TermosPage'
import AjudaPage from './pages/AjudaPage'
import MinhasCandidaturasPage from './pages/MinhasCandidaturasPage'
import GuiaLinguagemPage from './pages/GuiaLinguagemPage'
import MinhaEmpresaPage from './pages/MinhaEmpresaPage'
import EmpresaPainelPage from './pages/EmpresaPainelPage'
import MelhorarCurriculoPage from './pages/MelhorarCurriculoPage'
import PreparoCandidaturaPage from './pages/PreparoCandidaturaPage'
import AprenderPage from './pages/AprenderPage'
import BuscarCandidatosPage from './pages/BuscarCandidatosPage'
import PerfilCandidatoEmpresaPage from './pages/PerfilCandidatoEmpresaPage'
import InteressesPage from './pages/InteressesPage'
import { FeatureGate } from './components/molecules/FeatureOff'
import AdminApp from './pages/admin/AdminApp'
import { useFlow } from './hooks/useFlow'
import { afterLoginPath, isProtectedPath, redirectFor } from './utils/roles'
import { loginPathFor, returnPathFromUrl } from './utils/session'

function FlowRouter() {
  const { step } = useFlow()
  const steps = [
    WelcomePage,
    EmailPage,
    RegistrationPage,
    InterviewPage,
    ResumePage,
    PreferencesPage,
    MatchingPage,
    JobsPage,
    DashboardPage
  ]
  const Current = steps[step] ?? DashboardPage
  return <Current />
}

function AppRoutes() {
  const path = window.location.pathname
  const { isAuthenticated, role } = useAuth()

  // Legal pages and help are public for everyone, logged in or not
  if (path === '/privacidade') {
    return <PrivacidadePage />
  }
  if (path === '/termos') {
    return <TermosPage />
  }
  if (path === '/ajuda') {
    return <AjudaPage />
  }
  if (path === '/guia-linguagem') {
    return <GuiaLinguagemPage />
  }

  // Logged-in users stay in their role's area (company ≠ candidate)
  // On /entrar the login screen also navigates; both must agree on ?voltar=.
  const redirect = !isAuthenticated
    ? null
    : path === '/entrar'
      ? afterLoginPath(role, returnPathFromUrl())
      : redirectFor(path, role)
  if (redirect) {
    window.location.replace(redirect)
    return null
  }

  // Protected screens without a session go to login and come back afterwards
  if (!isAuthenticated && isProtectedPath(path)) {
    window.location.replace(loginPathFor(path + window.location.search))
    return null
  }

  if (path === '/admin' || path.startsWith('/admin/')) {
    return <AdminApp />
  }
  if (path.startsWith('/dev/componentes')) {
    return <DevComponentes />
  }
  if (path.startsWith('/verificar')) {
    return <VerificarPage />
  }
  if (path === '/cadastro') {
    return <CadastroPage />
  }
  // Recruiters' entry (CS-1081): public page and sign-up already as company
  if (path === '/empresas') {
    return <EmpresasPage />
  }
  if (path === '/empresas/cadastro') {
    return <CadastroPage tipoInicial="empresa" />
  }
  if (path === '/confira-seu-email') {
    return <ConfirmaEmailPage />
  }
  if (path === '/entrar') {
    return <EntrarPage />
  }
  if (path === '/comecar/metodo') {
    return <MetodoPage />
  }
  if (path === '/comecar/voz') {
    return <FeatureGate feature="entrevista"><VozPage /></FeatureGate>
  }
  if (path === '/comecar/entrevista') {
    return <FeatureGate feature="entrevista"><EntrevistaPage /></FeatureGate>
  }
  if (path === '/comecar/curriculo') {
    return <CurriculoPage />
  }
  if (path === '/comecar/revisao') {
    return <RevisaoPage />
  }
  if (path === '/comecar/confirmado') {
    return <ConfirmadoPage />
  }
  if (path === '/vagas') {
    return <HomePage />
  }
  if (path === '/meu-perfil') {
    return <PerfilPage />
  }
  if (path === '/minhas-candidaturas') {
    return <MinhasCandidaturasPage />
  }
  if (path === '/melhorar-curriculo') {
    return <FeatureGate feature="assistente_ia"><MelhorarCurriculoPage /></FeatureGate>
  }
  if (path === '/aprender') {
    return <FeatureGate feature="assistente_ia"><AprenderPage /></FeatureGate>
  }
  if (path === '/empresa/painel') {
    return <EmpresaPainelPage />
  }
  if (path === '/minhas-vagas' || path === '/empresa/vagas') {
    return <MinhasVagasPage />
  }
  if (path === '/minha-empresa') {
    return <MinhaEmpresaPage />
  }
  if (path === '/vagas/nova') {
    return <IncluirVagaPage />
  }
  if (path.startsWith('/vagas/editar/')) {
    return <EditarVagaPage />
  }
  if (/^\/vagas\/[^/]+\/preparar\/?$/.test(path)) {
    return <FeatureGate feature="assistente_ia"><PreparoCandidaturaPage /></FeatureGate>
  }
  if (/^\/(empresa\/)?vagas\/[^/]+\/candidatos\/?$/.test(path)) {
    return <CandidatosVagaPage />
  }
  if (path === '/empresa/buscar') {
    return <BuscarCandidatosPage />
  }
  if (/^\/empresa\/candidatos\/[^/]+\/?$/.test(path)) {
    return <PerfilCandidatoEmpresaPage />
  }
  if (path === '/interesses') {
    return <InteressesPage />
  }
  if (path.startsWith('/comecar/passo/')) {
    return <WizardPage />
  }
  if (path.startsWith('/confirm')) {
    return <ConfirmPage />
  }
  return (
    <FlowProvider>
      <FlowRouter />
    </FlowProvider>
  )
}

export function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  )
}
