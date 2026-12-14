import { TitleCell as TitleCell_4eaa5ab3baa8885583aa5f24c3db421f } from '@/components/admin/ThumbnailCell'
import { RscEntryLexicalCell as RscEntryLexicalCell_44fe37237e0ebf4470c9990d8cb7b07e } from '@payloadcms/richtext-lexical/rsc'
import { RscEntryLexicalField as RscEntryLexicalField_44fe37237e0ebf4470c9990d8cb7b07e } from '@payloadcms/richtext-lexical/rsc'
import { LexicalDiffComponent as LexicalDiffComponent_44fe37237e0ebf4470c9990d8cb7b07e } from '@payloadcms/richtext-lexical/rsc'
import { InlineToolbarFeatureClient as InlineToolbarFeatureClient_e70f5e05f09f93e00b997edb1ef0c864 } from '@payloadcms/richtext-lexical/client'
import { FixedToolbarFeatureClient as FixedToolbarFeatureClient_e70f5e05f09f93e00b997edb1ef0c864 } from '@payloadcms/richtext-lexical/client'
import { HeadingFeatureClient as HeadingFeatureClient_e70f5e05f09f93e00b997edb1ef0c864 } from '@payloadcms/richtext-lexical/client'
import { ThumbnailCell as ThumbnailCell_4eaa5ab3baa8885583aa5f24c3db421f } from '@/components/admin/ThumbnailCell'
import { DriveField as DriveField_60dbeabcea4f7656d9655cffd63fb82d } from '@/components/admin/drive/DriveField'
import { PriceCell as PriceCell_5f4598cde5ccff61871e267c42cb1c7e } from '@/components/admin/PriceCell'
import { PublishStateCell as PublishStateCell_4fd1c71fd4f524b65750069436adba15 } from '@/components/admin/PublishStateCell'
import { SlugField as SlugField_2b8867833a34864a02ddf429b0728a40 } from '@payloadcms/next/client'
import { BlockLabel as BlockLabel_65d5559e4024d0730eedfbb5dfb037d8 } from '@/components/admin/BlockLabel'
import { AdvisorBlockNote as AdvisorBlockNote_4c82f216ea95e9c6ab61841ceeedd6a5 } from '@/components/admin/AdvisorBlockNote'
import { QuoteWizardNote as QuoteWizardNote_ac08ab6ddbbc811820d8499db3c34f2e } from '@/components/admin/QuoteWizardNote'
import { DriveImport as DriveImport_7c5ab2fbf0d66112b7d7f5e70913021a } from '@/components/admin/drive/DriveImport'
import { ExportLeadsButton as ExportLeadsButton_dfc015e147ecca7392a50b58d946480c } from '@/components/admin/ExportLeadsButton'
import { OrderActions as OrderActions_011ea21570beafe78c52b6a0edc8e8cd } from '@/components/admin/orders/OrderActions'
import { MoneyCell as MoneyCell_5f4598cde5ccff61871e267c42cb1c7e } from '@/components/admin/PriceCell'
import { MercadoPagoStatus as MercadoPagoStatus_7f25560dcd2d5341f356ab55830375c1 } from '@/components/admin/payments/MercadoPagoStatus'
import { AdminAvatar as AdminAvatar_01044ecea0e6871a793487000c795212 } from '@/components/admin/AdminAvatar'
import { PircasNav as PircasNav_7f624ab41ec8c18638fc597972dde484 } from '@/components/admin/nav/Nav'
import { AdminIcon as AdminIcon_d500ae2ad98a0a33d640ae0ac1a3417c } from '@/components/admin/AdminIcon'
import { AdminLogo as AdminLogo_b80a86fce1072afc84cd6a430a965697 } from '@/components/admin/AdminLogo'
import { LoginNote as LoginNote_809fa90930533a76f3fc2b89a2c50a6c } from '@/components/admin/login/LoginNote'
import { LoginIntro as LoginIntro_70b1255dc0cc12e2595200b81a6fccd5 } from '@/components/admin/login/LoginIntro'
import { PricesView as PricesView_ca18c956302d038bf3a1d454803a1858 } from '@/components/admin/prices/PricesView'
import { ImportView as ImportView_a02798f98caea5155a7cfd1490df16ea } from '@/components/admin/import/ImportView'
import { DashboardView as DashboardView_e6f4e6956941228b36e05f0b5defc779 } from '@/components/admin/dashboard/DashboardView'
import { CollectionCards as CollectionCards_f9c02e79a4aed9a3924487c0cd4cafb1 } from '@payloadcms/next/rsc'
import { VercelBlobClientUploadHandler as VercelBlobClientUploadHandler_16c82c5e25f430251a3e3ba57219ff4e } from '@payloadcms/storage-vercel-blob/client'

/** @type import('payload').ImportMap */
export const importMap = {
  "@/components/admin/ThumbnailCell#TitleCell": TitleCell_4eaa5ab3baa8885583aa5f24c3db421f,
  "@payloadcms/richtext-lexical/rsc#RscEntryLexicalCell": RscEntryLexicalCell_44fe37237e0ebf4470c9990d8cb7b07e,
  "@payloadcms/richtext-lexical/rsc#RscEntryLexicalField": RscEntryLexicalField_44fe37237e0ebf4470c9990d8cb7b07e,
  "@payloadcms/richtext-lexical/rsc#LexicalDiffComponent": LexicalDiffComponent_44fe37237e0ebf4470c9990d8cb7b07e,
  "@payloadcms/richtext-lexical/client#InlineToolbarFeatureClient": InlineToolbarFeatureClient_e70f5e05f09f93e00b997edb1ef0c864,
  "@payloadcms/richtext-lexical/client#FixedToolbarFeatureClient": FixedToolbarFeatureClient_e70f5e05f09f93e00b997edb1ef0c864,
  "@payloadcms/richtext-lexical/client#HeadingFeatureClient": HeadingFeatureClient_e70f5e05f09f93e00b997edb1ef0c864,
  "@/components/admin/ThumbnailCell#ThumbnailCell": ThumbnailCell_4eaa5ab3baa8885583aa5f24c3db421f,
  "@/components/admin/drive/DriveField#DriveField": DriveField_60dbeabcea4f7656d9655cffd63fb82d,
  "@/components/admin/PriceCell#PriceCell": PriceCell_5f4598cde5ccff61871e267c42cb1c7e,
  "@/components/admin/PublishStateCell#PublishStateCell": PublishStateCell_4fd1c71fd4f524b65750069436adba15,
  "@payloadcms/next/client#SlugField": SlugField_2b8867833a34864a02ddf429b0728a40,
  "@/components/admin/BlockLabel#BlockLabel": BlockLabel_65d5559e4024d0730eedfbb5dfb037d8,
  "@/components/admin/AdvisorBlockNote#AdvisorBlockNote": AdvisorBlockNote_4c82f216ea95e9c6ab61841ceeedd6a5,
  "@/components/admin/QuoteWizardNote#QuoteWizardNote": QuoteWizardNote_ac08ab6ddbbc811820d8499db3c34f2e,
  "@/components/admin/drive/DriveImport#DriveImport": DriveImport_7c5ab2fbf0d66112b7d7f5e70913021a,
  "@/components/admin/ExportLeadsButton#ExportLeadsButton": ExportLeadsButton_dfc015e147ecca7392a50b58d946480c,
  "@/components/admin/orders/OrderActions#OrderActions": OrderActions_011ea21570beafe78c52b6a0edc8e8cd,
  "@/components/admin/PriceCell#MoneyCell": MoneyCell_5f4598cde5ccff61871e267c42cb1c7e,
  "@/components/admin/payments/MercadoPagoStatus#MercadoPagoStatus": MercadoPagoStatus_7f25560dcd2d5341f356ab55830375c1,
  "@/components/admin/AdminAvatar#AdminAvatar": AdminAvatar_01044ecea0e6871a793487000c795212,
  "@/components/admin/nav/Nav#PircasNav": PircasNav_7f624ab41ec8c18638fc597972dde484,
  "@/components/admin/AdminIcon#AdminIcon": AdminIcon_d500ae2ad98a0a33d640ae0ac1a3417c,
  "@/components/admin/AdminLogo#AdminLogo": AdminLogo_b80a86fce1072afc84cd6a430a965697,
  "@/components/admin/login/LoginNote#LoginNote": LoginNote_809fa90930533a76f3fc2b89a2c50a6c,
  "@/components/admin/login/LoginIntro#LoginIntro": LoginIntro_70b1255dc0cc12e2595200b81a6fccd5,
  "@/components/admin/prices/PricesView#PricesView": PricesView_ca18c956302d038bf3a1d454803a1858,
  "@/components/admin/import/ImportView#ImportView": ImportView_a02798f98caea5155a7cfd1490df16ea,
  "@/components/admin/dashboard/DashboardView#DashboardView": DashboardView_e6f4e6956941228b36e05f0b5defc779,
  "@payloadcms/next/rsc#CollectionCards": CollectionCards_f9c02e79a4aed9a3924487c0cd4cafb1,
  "@payloadcms/storage-vercel-blob/client#VercelBlobClientUploadHandler": VercelBlobClientUploadHandler_16c82c5e25f430251a3e3ba57219ff4e
}
