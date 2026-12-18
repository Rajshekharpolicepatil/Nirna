import { IconProps } from '@/types'
import * as React from 'react'

export const Facebook: React.FC<IconProps> = ({ height = 24, width = 24, ...props }) => {
  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      {...props}
    >
      <circle cx={12} cy={12} r={12} fill="#1877F2" />
      <path
        d="M15.12 15.47 15.65 12h-3.33V9.75c0-.95.47-1.88 1.96-1.88h1.51V4.92s-1.37-.23-2.68-.23c-2.74 0-4.53 1.66-4.53 4.66V12H5.53v3.47h3.05V24h3.74v-8.53h2.8Z"
        fill="#fff"
      />
    </svg>
  )
}
