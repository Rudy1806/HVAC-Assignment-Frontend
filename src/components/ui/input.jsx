import React from 'react'

export function Input({ className = '', ...props }) {
  return (
    <input
      className={`flex h-11 w-full rounded-md border border-black/15 bg-white px-3 py-2 text-sm ring-offset-white placeholder:text-black/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black/20 disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
      {...props}
    />
  )
}
