import React from 'react'

const buttonVariants = {
  default: 'bg-black text-white hover:bg-black/90',
  outline: 'border border-black/15 bg-white text-black hover:bg-black hover:text-white',
  ghost: 'bg-transparent text-black hover:bg-black/5',
}

const buttonSizes = {
  default: 'h-10 px-4 py-2',
  sm: 'h-9 px-3 text-sm',
  lg: 'h-11 px-6 text-base',
}

export function Button({ className = '', variant = 'default', size = 'default', type = 'button', ...props }) {
  const { asChild, children, ...rest } = props

  if (asChild && React.isValidElement(children)) {
    return React.cloneElement(children, {
      className: `${children.props.className || ''} inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black/20 disabled:pointer-events-none disabled:opacity-50 ${buttonVariants[variant] || buttonVariants.default} ${buttonSizes[size] || buttonSizes.default} ${className}`,
      ...rest,
    })
  }

  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black/20 disabled:pointer-events-none disabled:opacity-50 ${buttonVariants[variant] || buttonVariants.default} ${buttonSizes[size] || buttonSizes.default} ${className}`}
      {...rest}
    >
      {children}
    </button>
  )
}
