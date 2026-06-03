import React from 'react'

export function Card({ className = '', ...props }) {
  return <div className={`rounded-2xl border border-black/10 bg-white text-black shadow-[0_20px_60px_rgba(0,0,0,0.06)] ${className}`} {...props} />
}

export function CardHeader({ className = '', ...props }) {
  return <div className={`flex flex-col gap-1.5 p-6 ${className}`} {...props} />
}

export function CardTitle({ className = '', ...props }) {
  return <div className={`text-lg font-semibold tracking-tight ${className}`} {...props} />
}

export function CardDescription({ className = '', ...props }) {
  return <p className={`text-sm text-black/60 ${className}`} {...props} />
}

export function CardContent({ className = '', ...props }) {
  return <div className={`px-6 pb-6 ${className}`} {...props} />
}

export function CardFooter({ className = '', ...props }) {
  return <div className={`flex items-center p-6 pt-0 ${className}`} {...props} />
}
