import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { CheckoutForm } from '@/components/shop/CheckoutForm'
import { turnstileSiteKey } from '@/lib/forms/turnstile'
import { getShopConfig } from '@/lib/shop/config'

export const metadata: Metadata = {
  title: 'Finalizar compra',
  robots: { index: false, follow: false },
}

export default async function CheckoutRoute() {
  const config = await getShopConfig()
  if (!config.enabled) notFound()
  return (
    <section
      data-no-cta-bar
      data-checkout
      data-hide-footer-cta
      className="bg-paper pt-5 pb-section-sm lg:pt-8"
    >
      <div className="container-site flex flex-col gap-4 lg:gap-7">
        <h1 className="text-[clamp(1.5rem,1.2rem+1.4vw,2.5rem)] leading-tight tracking-[-0.02em]">
          Finalizar compra
        </h1>
        <CheckoutForm config={config} turnstileSiteKey={turnstileSiteKey()} />
      </div>
    </section>
  )
}
