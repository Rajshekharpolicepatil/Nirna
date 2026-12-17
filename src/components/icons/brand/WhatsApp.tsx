import { IconProps } from '@/types'
import * as React from 'react'

export const WhatsApp: React.FC<IconProps> = ({ height = 24, width = 24, ...props }) => {
  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 171 173"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      {...props}
    >
      <path
        d="M85.384 0C38.227 0 0 38.229 0 85.384C0 101.317 4.376 116.219 11.972 128.981L1.201 172.392L43.994 160.068C56.258 166.877 70.365 170.769 85.384 170.769C132.542 170.769 170.77 132.54 170.77 85.384C170.769 38.228 132.542 0 85.384 0Z"
        fill="url(#paint0_radial_1_102)"
      />
      <path
        d="M86.351 14.821C47.2 14.821 15.467 46.558 15.467 85.707C15.467 100.686 20.124 114.571 28.053 126.016L21.824 151.127L46.19 144.11C57.608 151.975 71.437 156.591 86.351 156.591C125.502 156.591 157.237 124.856 157.237 85.707C157.236 46.558 125.501 14.821 86.351 14.821Z"
        fill="url(#paint1_radial_1_102)"
      />
      <path
        d="M63.797 78.618C64.784 77.482 65.778 76.351 66.763 75.212C68.428 73.284 70.915 71.412 71.042 68.636C71.163 65.972 70.215 63.324 69.273 60.897C68.667 59.338 68.046 57.786 67.45 56.224C66.368 53.389 64.973 49.408 63.406 47.745C61.289 45.498 57.648 45.016 54.775 46.398C54.773 46.4 38.02 54.455 43.175 70.563C43.175 70.563 53.163 115.995 103.427 125.338C103.427 125.338 121.469 127.916 126.303 116.962C127.346 114.593 128.05 111.273 127.876 108.698C127.708 106.198 125.944 104.545 123.892 103.369C121.24 101.848 118.887 100.424 115.872 98.939C113.254 97.65 110.241 95.746 107.226 96.576C105.018 97.184 103.433 99.206 101.934 100.802C99.982 102.878 97.988 104.916 96.015 106.973C96.017 106.972 70.562 97.628 63.797 78.618Z"
        fill="url(#paint2_radial_1_102)"
      />
      <defs>
        <radialGradient
          id="paint0_radial_1_102"
          cx={0}
          cy={0}
          r={1}
          gradientUnits="userSpaceOnUse"
          gradientTransform="translate(51.5526 177.213) scale(184.511 184.511)"
        >
          <stop offset={0.2194} stopColor="#E7E7E7" />
          <stop offset={0.8827} stopColor="#FCFCFC" />
        </radialGradient>
        <radialGradient
          id="paint1_radial_1_102"
          cx={0}
          cy={0}
          r={1}
          gradientUnits="userSpaceOnUse"
          gradientTransform="translate(42.45 176.039) scale(173.913)"
        >
          <stop offset={0.1786} stopColor="#36B649" />
          <stop offset={0.7602} stopColor="#57C965" />
        </radialGradient>
        <radialGradient
          id="paint2_radial_1_102"
          cx={0}
          cy={0}
          r={1}
          gradientUnits="userSpaceOnUse"
          gradientTransform="translate(53.502 138.561) scale(82.5394 82.5394)"
        >
          <stop offset={0.2194} stopColor="#E7E7E7" />
          <stop offset={0.8827} stopColor="white" />
        </radialGradient>
      </defs>
    </svg>
  )
}
