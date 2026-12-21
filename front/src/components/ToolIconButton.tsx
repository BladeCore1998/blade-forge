import type { ComponentProps } from 'react'

export default function ToolIconButton({
  label,
  className = '',
  ...props
}: ComponentProps<'button'> & { label: string }) {
  return (
    <button type="button" className={'tool-icon-button ' + className} title={label} aria-label={label} {...props} />
  )
}
