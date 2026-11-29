import type { ReactNode, SVGProps } from 'react'

/**
 * Small monochrome icon set (24x24 grid, 2px round stroke, `currentColor`).
 * Decorative by default (`aria-hidden`): the accessible name always comes from the
 * text next to the icon. Color via the parent's `text-*` class (e.g. `text-primary`).
 */
export type SvgIconProps = Omit<SVGProps<SVGSVGElement>, 'children'> & { size?: number }

function SvgIcon({ size = 24, className = '', children, ...props }: SvgIconProps & { children: ReactNode }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={`shrink-0 ${className}`}
      {...props}
    >
      {children}
    </svg>
  )
}

export const IconDocument = (p: SvgIconProps) => (
  <SvgIcon {...p}>
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
    <path d="M14 3v5h5" />
    <path d="M9 13h6M9 17h6" />
  </SvgIcon>
)

export const IconKeyboard = (p: SvgIconProps) => (
  <SvgIcon {...p}>
    <rect x="2" y="6" width="20" height="12" rx="2" />
    <path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10" />
  </SvgIcon>
)

export const IconMic = (p: SvgIconProps) => (
  <SvgIcon {...p}>
    <rect x="9" y="2" width="6" height="12" rx="3" />
    <path d="M5 10v1a7 7 0 0 0 14 0v-1" />
    <path d="M12 18v4M8 22h8" />
  </SvgIcon>
)

export const IconVolume = (p: SvgIconProps) => (
  <SvgIcon {...p}>
    <path d="M11 5 6 9H3v6h3l5 4z" />
    <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />
  </SvgIcon>
)

export const IconChevronRight = (p: SvgIconProps) => (
  <SvgIcon {...p}>
    <path d="m9 6 6 6-6 6" />
  </SvgIcon>
)

export const IconChevronLeft = (p: SvgIconProps) => (
  <SvgIcon {...p}>
    <path d="m15 6-6 6 6 6" />
  </SvgIcon>
)

export const IconChevronDown = (p: SvgIconProps) => (
  <SvgIcon {...p}>
    <path d="m6 9 6 6 6-6" />
  </SvgIcon>
)

export const IconArrowUp = (p: SvgIconProps) => (
  <SvgIcon {...p}>
    <path d="M12 19V5M5 12l7-7 7 7" />
  </SvgIcon>
)

export const IconAlertCircle = (p: SvgIconProps) => (
  <SvgIcon {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7.5v5M12 16.5h.01" />
  </SvgIcon>
)

export const IconClock = (p: SvgIconProps) => (
  <SvgIcon {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </SvgIcon>
)

export const IconBriefcase = (p: SvgIconProps) => (
  <SvgIcon {...p}>
    <rect x="3" y="7" width="18" height="13" rx="2" />
    <path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18" />
  </SvgIcon>
)

export const IconCheckCircle = (p: SvgIconProps) => (
  <SvgIcon {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="m8 12 3 3 5-6" />
  </SvgIcon>
)

export const IconLock = (p: SvgIconProps) => (
  <SvgIcon {...p}>
    <rect x="4" y="11" width="16" height="10" rx="2" />
    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
  </SvgIcon>
)

export const IconStar = (p: SvgIconProps) => (
  <SvgIcon {...p}>
    <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z" />
  </SvgIcon>
)

export const ICONS = {
  document: IconDocument,
  keyboard: IconKeyboard,
  mic: IconMic,
  volume: IconVolume,
  'chevron-right': IconChevronRight,
  'chevron-down': IconChevronDown,
  'chevron-left': IconChevronLeft,
  'arrow-up': IconArrowUp,
  'alert-circle': IconAlertCircle,
  clock: IconClock,
  briefcase: IconBriefcase,
  'check-circle': IconCheckCircle,
  lock: IconLock,
  star: IconStar
} as const

export type IconName = keyof typeof ICONS
