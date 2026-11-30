import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { CartPage } from '@/components/shop/CartPage'
import { getShopConfig } from '@/lib/shop/config'

export const metadata: Metadata = { title: 'Tu carrito', robots: { index: false, follow: false } }

export default async function CartRoute() {
  const config = await getShopConfig()
  if (!config.enabled) notFound()
  return (
    <section data-no-cta-bar data-hide-footer-cta className="bg-paper pt-5 pb-section-sm lg:pt-8">
      <div className="container-site flex flex-col gap-5 lg:gap-7">
        <h1 className="text-[clamp(1.5rem,1.2rem+1.4vw,2.5rem)] leading-tight tracking-[-0.02em]">
          Tu carrito
        </h1>
        <CartPage config={config} />
      </div>
    </section>
  )
}
