type LogoProps = {
  /** Height classes; the width follows the 512x134 proportion of the SVG (e.g. "h-12" = 183px wide) */
  className?: string
}

/**
 * Conecta Sênior wordmark (public/logo_conecta.svg). The alt text keeps the brand name for screen
 * readers and inside links ("Conecta Sênior Empresas"); width/height avoid layout shift while loading.
 */
export function Logo({ className = 'h-12' }: LogoProps) {
  return (
    <img
      src="/logo_conecta.svg"
      alt="Conecta Sênior"
      width={512}
      height={134}
      className={`w-auto max-w-none shrink-0 ${className}`}
    />
  )
}
