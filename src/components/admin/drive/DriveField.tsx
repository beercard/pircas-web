import { drivePickerConfig } from '@/lib/media/drive-import'

import { DriveFieldButton } from './DriveFieldButton'

/**
 * "Elegir desde Google Drive" debajo de un campo de foto (producto, obra, línea). Sube la foto a
 * Fotos y archivos y la carga en el campo. Solo aparece si Google Drive está configurado.
 */
export function DriveField(props: { path?: string; field?: { hasMany?: boolean } }) {
  const config = drivePickerConfig()
  if (!config) return null
  return (
    <DriveFieldButton config={config} path={props.path} hasMany={Boolean(props.field?.hasMany)} />
  )
}
