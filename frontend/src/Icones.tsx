/**
 * Ícones funcionais lineares do Debeatur (stroke 1,6, monocromáticos em `currentColor`).
 * Sempre decorativos ao lado de rótulo textual ou de botão com `aria-label`.
 */

interface PropsIcone {
  className?: string
  tamanho?: number
}

const base = (tamanho: number, className?: string) => ({
  width: tamanho,
  height: tamanho,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.6,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true as const,
  focusable: false as const,
  className,
})

export function IconeCalculo({ className, tamanho = 18 }: PropsIcone) {
  return (
    <svg {...base(tamanho, className)}>
      <rect x="4" y="3" width="16" height="18" rx="2" />
      <line x1="8" y1="7" x2="16" y2="7" />
      <line x1="8" y1="11" x2="10" y2="11" />
      <line x1="14" y1="11" x2="16" y2="11" />
      <line x1="8" y1="15" x2="10" y2="15" />
      <line x1="14" y1="15" x2="16" y2="15" />
    </svg>
  )
}

export function IconeSalvos({ className, tamanho = 18 }: PropsIcone) {
  return (
    <svg {...base(tamanho, className)}>
      <path d="M4 6a2 2 0 0 1 2-2h4l2 2h6a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6Z" />
    </svg>
  )
}

export function IconeUsuarios({ className, tamanho = 18 }: PropsIcone) {
  return (
    <svg {...base(tamanho, className)}>
      <circle cx="9" cy="8" r="3" />
      <path d="M3 19a6 6 0 0 1 12 0" />
      <circle cx="17" cy="9" r="2.5" />
      <path d="M16 19a5 5 0 0 1 5-4.5" />
    </svg>
  )
}

export function IconeSol({ className, tamanho = 18 }: PropsIcone) {
  return (
    <svg {...base(tamanho, className)}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41" />
    </svg>
  )
}

export function IconeLua({ className, tamanho = 18 }: PropsIcone) {
  return (
    <svg {...base(tamanho, className)}>
      <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z" />
    </svg>
  )
}

export function IconeSair({ className, tamanho = 18 }: PropsIcone) {
  return (
    <svg {...base(tamanho, className)}>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  )
}

export function IconeBarraLateral({ className, tamanho = 18 }: PropsIcone) {
  return (
    <svg {...base(tamanho, className)}>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <line x1="9" y1="4" x2="9" y2="20" />
    </svg>
  )
}

export function IconeChevron({ className, tamanho = 16 }: PropsIcone) {
  return (
    <svg {...base(tamanho, className)}>
      <polyline points="6 9 12 15 18 9" />
    </svg>
  )
}

export function IconeCopiar({ className, tamanho = 16 }: PropsIcone) {
  return (
    <svg {...base(tamanho, className)}>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  )
}

export function IconePlanilha({ className, tamanho = 16 }: PropsIcone) {
  return (
    <svg {...base(tamanho, className)}>
      <rect x="4" y="3" width="16" height="18" rx="2" />
      <line x1="4" y1="9" x2="20" y2="9" />
      <line x1="4" y1="15" x2="20" y2="15" />
      <line x1="10" y1="9" x2="10" y2="21" />
    </svg>
  )
}

export function IconeSalvar({ className, tamanho = 16 }: PropsIcone) {
  return (
    <svg {...base(tamanho, className)}>
      <path d="M6 3h10l4 4v14H4V3h2Z" />
      <path d="M8 3v5h8V3" />
      <rect x="8" y="13" width="8" height="8" />
    </svg>
  )
}

export function IconeDownload({ className, tamanho = 16 }: PropsIcone) {
  return (
    <svg {...base(tamanho, className)}>
      <path d="M12 3v12" />
      <polyline points="7 10 12 15 17 10" />
      <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
    </svg>
  )
}

export function IconeImprimir({ className, tamanho = 16 }: PropsIcone) {
  return (
    <svg {...base(tamanho, className)}>
      <path d="M6 9V3h12v6" />
      <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
      <rect x="6" y="14" width="12" height="7" />
    </svg>
  )
}

export function IconeMais({ className, tamanho = 18 }: PropsIcone) {
  return (
    <svg {...base(tamanho, className)}>
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  )
}
