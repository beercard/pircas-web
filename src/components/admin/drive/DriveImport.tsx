import { drivePickerConfig } from '@/lib/media/drive-import'

import { DriveImportButton } from './DriveImportButton'

/**
 * "Elegir desde Google Drive" arriba de la lista de Fotos y archivos. Solo aparece cuando el
 * proyecto tiene configurado el acceso de Google (GOOGLE_DRIVE_CLIENT_ID, _API_KEY y _APP_ID).
 */
export function DriveImport() {
  const config = drivePickerConfig()
  if (!config) return null
  return <DriveImportButton config={config} />
}
