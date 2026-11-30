import { HTMLAttributes } from 'react'

type HeadingProps = HTMLAttributes<HTMLHeadingElement> & {
  /** Heading level; 2 by default. Use 1 for the page title (one per screen). */
  level?: 1 | 2 | 3
}

export function Heading({ children, level = 2, ...props }: HeadingProps) {
  const Tag = `h${level}` as const
  return <Tag {...props}>{children}</Tag>
}
