type AlertaProps = {
  tipo?: 'sucesso' | 'erro' | 'info'
  titulo?: string
  children: React.ReactNode
  className?: string
  /**
   * Announce to screen readers when it appears (WCAG 4.1.3): role="alert" for errors,
   * role="status" otherwise. Leave off when a wrapper already has role/aria-live.
   */
  live?: boolean
}

export function Alerta({ tipo = 'info', titulo, children, className, live = false }: AlertaProps) {
  const bg =
    tipo === 'sucesso' ? 'bg-success/10 border-success' :
    tipo === 'erro' ? 'bg-error/10 border-error' :
    'bg-primary/10 border-primary'
  return (
    <div role={live ? (tipo === 'erro' ? 'alert' : 'status') : undefined} className={`border-l-4 p-4 rounded-lg ${bg} ${className ?? ''}`}>
      {titulo && <div className="font-semibold text-lg mb-1">{titulo}</div>}
      <div className="text-lg text-text-primary">{children}</div>
    </div>
  )
}
