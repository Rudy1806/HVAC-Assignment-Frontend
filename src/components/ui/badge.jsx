import React from 'react'

const badgeVariants = {
  default: 'border-transparent bg-black text-white',
  outline: 'border-black/15 text-black',
}

export function Badge({ className = '', variant = 'default', ...props }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-wide ${badgeVariants[variant] || badgeVariants.default} ${className}`}
      {...props}
    />
  )
}
