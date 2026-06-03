import React from 'react'

export function Textarea({ className = '', ...props }) {
  return (
    <textarea
      className={`flex min-h-[110px] w-full rounded-md border border-black/15 bg-white px-3 py-2 text-sm ring-offset-white placeholder:text-black/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black/20 disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
      {...props}
    />
  )
}
