'use client'

import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'

import { isStorePath } from '@/lib/routes'

/** Encabezado y barra de la tienda en las páginas de compra; los institucionales en el resto. */
export function SectionSwitch({ store, site }: { store: ReactNode; site: ReactNode }) {
  return isStorePath(usePathname()) ? store : site
}
