import { ICONS, type IconName, type SvgIconProps } from './icons'

type IconProps = SvgIconProps & { name: IconName }

/** Icon by name from the shared set in `icons.tsx` (decorative, `aria-hidden`). */
export function Icon({ name, ...props }: IconProps) {
  const Component = ICONS[name]
  return <Component {...props} />
}
