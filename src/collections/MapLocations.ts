import type { CollectionConfig } from 'payload'
import { assignedToField, hiddenUnlessModule, moduleAccess, publishGuard } from '@/access/permissions'

import { coordinateFields } from '@/fields'
import { religiousCategories } from './Places'
import { auditRecord } from '@/hooks/auditTrail'
import { revalidateHooks } from '@/hooks/revalidateSite'
import { withContentWorkflow } from '@/lib/content/workflow'

/**
 * Map markers (requirements §11.6). Coordinates are required, and must be marked verified
 * before a location can be published — so the public map never shows guessed positions.
 */
const map_locationsGuard = publishGuard('map-locations')
const map_locationsAudit = auditRecord('map-locations', 'map-locations', 'name')

export const MapLocations: CollectionConfig = withContentWorkflow({
  slug: 'map-locations',
  admin: {
    group: 'Village',
    hidden: hiddenUnlessModule('map-locations'),
    useAsTitle: 'name',
    defaultColumns: ['name', 'category', 'coordinatesVerified', '_status'],
  },
  versions: { drafts: true, maxPerDoc: 20 },
  hooks: {
    afterChange: [...revalidateHooks.afterChange, map_locationsAudit.afterChange],
    afterDelete: [...revalidateHooks.afterDelete, map_locationsAudit.afterDelete],
    beforeOperation: [map_locationsGuard.beforeOperation],
    beforeChange: [map_locationsGuard.beforeChange],
  },
  // Super Admin, and Panchayat Staff per their map-locations permissions (access/permissions.ts).
  access: moduleAccess('map-locations'),
  fields: [
    { name: 'name', type: 'text', required: true, localized: true },
    {
      name: 'category',
      type: 'select',
      required: true,
      options: [
        { label: 'School', value: 'school' },
        { label: 'College', value: 'college' },
        { label: 'Hospital / clinic', value: 'hospital' },
        ...religiousCategories,
        { label: 'Bank', value: 'bank' },
        { label: 'Bus stop', value: 'bus-stop' },
        { label: 'Public facility', value: 'public-facility' },
        { label: 'Landmark', value: 'landmark' },
      ],
      admin: { position: 'sidebar' },
    },
    {
      name: 'place',
      type: 'relationship',
      relationTo: 'places',
      admin: { position: 'sidebar', description: 'Link to a Place page (optional).' },
    },
    {
      name: 'facility',
      type: 'relationship',
      relationTo: 'facilities',
      admin: { position: 'sidebar', description: 'Link to a Facility page (optional).' },
    },
    { name: 'description', type: 'textarea', localized: true, maxLength: 300 },
    coordinateFields({ required: true, requireVerifiedToPublish: true }),
    assignedToField,
  ],
})
