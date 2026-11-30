import { AdminPageTemplate } from '../../components/templates/AdminPageTemplate'
import AdminRoteirosPage from './AdminRoteirosPage'
import AdminRoteiroEditorPage from './AdminRoteiroEditorPage'
import AdminIaVozPage from './AdminIaVozPage'
import AdminMetricasPage from './AdminMetricasPage'
import AdminEntrevistasPage from './AdminEntrevistasPage'
import AdminEntrevistaDetalhePage from './AdminEntrevistaDetalhePage'
import AdminQualidadeIaPage from './AdminQualidadeIaPage'

/** Sub-routes of /admin (CS-1053). App.tsx only sends /admin and /admin/* here. */
export default function AdminApp() {
  const path = window.location.pathname.replace(/\/+$/, '') || '/admin'

  if (path === '/admin') {
    window.location.replace('/admin/roteiros')
    return null
  }
  if (path === '/admin/roteiros') return <AdminRoteirosPage />
  const editor = /^\/admin\/roteiros\/(\d+)$/.exec(path)
  if (editor) return <AdminRoteiroEditorPage id={Number(editor[1])} />
  if (path === '/admin/ia') return <AdminIaVozPage />
  if (path === '/admin/entrevistas') return <AdminEntrevistasPage />
  const entrevista = /^\/admin\/entrevistas\/(\d+)$/.exec(path)
  if (entrevista) return <AdminEntrevistaDetalhePage id={Number(entrevista[1])} />
  if (path === '/admin/metricas') return <AdminMetricasPage />
  if (path === '/admin/qualidade') return <AdminQualidadeIaPage />
  return <EmBreve current="" title="Página não encontrada" text="Este endereço não existe no painel. Use o menu para continuar." />
}

function EmBreve({ current, title, text }: { current: string; title: string; text: string }) {
  return (
    <AdminPageTemplate current={current}>
      <h1 className="text-3xl font-bold text-slate-900">{title}</h1>
      <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white p-6">
        <p className="text-sm font-bold uppercase tracking-wide text-slate-500">Em breve</p>
        <p className="mt-2 text-lg text-slate-700">{text}</p>
      </div>
    </AdminPageTemplate>
  )
}
