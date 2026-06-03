import React from 'react'

export function Separator({ className = '', orientation = 'horizontal', ...props }) {
  return (
    <div
      role="separator"
      aria-orientation={orientation}
      className={`shrink-0 bg-black/10 ${orientation === 'vertical' ? 'h-full w-px' : 'h-px w-full'} ${className}`}
      {...props}
    />
  )
}
