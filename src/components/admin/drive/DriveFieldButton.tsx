'use client'

import { useField } from '@payloadcms/ui'

import type { DrivePickerConfig } from '@/lib/media/drive-import'

import { DriveImportButton } from './DriveImportButton'

type Id = string | number
const toId = (v: unknown): Id | null =>
  typeof v === 'string' || typeof v === 'number'
    ? v
    : v && typeof v === 'object' && 'id' in v
      ? ((v as { id: Id }).id ?? null)
      : null

export function DriveFieldButton({
  config,
  path,
  hasMany,
}: {
  config: DrivePickerConfig
  path?: string
  hasMany: boolean
}) {
  const { value, setValue, disabled } = useField<unknown>({ potentiallyStalePath: path })

  const onUploaded = (ids: Id[]) => {
    if (!hasMany) return setValue(ids[0])
    const current = (Array.isArray(value) ? value : []).map(toId).filter((x) => x != null)
    setValue([...current, ...ids.filter((id) => !current.includes(id))])
  }

  return (
    <DriveImportButton
      config={config}
      multiple={hasMany}
      onUploaded={onUploaded}
      disabled={disabled}
    />
  )
}
