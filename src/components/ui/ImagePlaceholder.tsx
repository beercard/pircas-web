import { cn } from '@/lib/cn'

import { DoorMark } from './Brand'

/**
 * Lugar de una foto que falta (no se cargó, se borró o no se pudo leer): fondo neutro con el
 * isotipo tenue, para que la tarjeta no parezca rota. Llena el contenedor (position relative).
 */
export function ImagePlaceholder({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn('absolute inset-0 flex items-center justify-center bg-stone', className)}
    >
      <DoorMark mono className="h-[clamp(1.75rem,18%,3.5rem)] w-auto text-ink/15" />
    </span>
  )
}
