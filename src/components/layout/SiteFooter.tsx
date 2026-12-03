import Image from 'next/image'
import Link from 'next/link'

import { TrackedAnchor } from '@/components/analytics/TrackedAnchor'
import { CmsLink } from '@/components/cms/CmsLink'
import { buttonVariants } from '@/components/ui/button-variants'
import { BrandLogo, DoorShape } from '@/components/ui/Brand'
import { WhatsAppIcon } from '@/components/ui/WhatsAppIcon'
import { cn } from '@/lib/cn'
import { getFooter, getSiteSettings } from '@/lib/data/globals'
import type { CmsLink as CmsLinkData } from '@/lib/links'
import { siteLocations } from '@/lib/locations'
import { mediaVariant } from '@/lib/media'
import { getWhatsAppConfig, phoneHref, whatsappUrl } from '@/lib/whatsapp'

import { MobileTabBar } from './MobileTabBar'
import { SectionSwitch } from './SectionSwitch'

/** Franja final terracota ("¿Tenés una obra o una reforma?"). Se oculta con [data-hide-footer-cta]. */
async function FooterCta() {
  const [footer, settings] = await Promise.all([getFooter(), getSiteSettings()])
  const cta = footer.cta
  if (!cta?.enabled || !cta.title) return null
  const wa = cta.showWhatsapp ? whatsappUrl(getWhatsAppConfig(settings)) : null

  return (
    <section
      className="footer-cta on-dark relative overflow-hidden bg-brand px-gutter py-[clamp(4.5rem,10vw,9.375rem)] text-white"
      aria-label={cta.title}
    >
      <DoorShape className="-top-[20%] -left-[6%] w-[clamp(300px,42vw,640px)] text-white/8" />
      <div className="relative mx-auto flex max-w-site flex-col items-start gap-[30px]">
        <h2 className="max-w-[13ch] text-[clamp(2.25rem,1.2rem+4.8vw,5.75rem)] leading-[0.98] tracking-[-0.03em]">
          {cta.title}
        </h2>
        {cta.text && <p className="max-w-[40ch] text-lead font-normal text-white/85">{cta.text}</p>}
        <div className="flex w-full flex-wrap gap-3">
          {(cta.links ?? []).map((row) => (
            <CmsLink
              key={row.id}
              link={row.link as CmsLinkData}
              variant="light"
              size="lg"
              arrow
              className="flex-[1_1_15rem] justify-between sm:flex-none sm:justify-start"
            />
          ))}
          {wa && (
            <TrackedAnchor
              href={wa}
              target="_blank"
              rel="noopener noreferrer"
              event="whatsapp_click"
              params={{ location: 'footer_cta' }}
              className={cn(
                buttonVariants({ variant: 'outline-light', size: 'lg' }),
                'flex-[1_1_15rem] justify-between border-white/60 sm:flex-none sm:justify-start',
              )}
            >
              WhatsApp <span aria-hidden="true">→</span>
            </TrackedAnchor>
          )}
        </div>
      </div>
    </section>
  )
}

export async function SiteFooter() {
  const [footer, settings] = await Promise.all([getFooter(), getSiteSettings()])
  const wa = whatsappUrl(getWhatsAppConfig(settings))
  const copyright = (footer.copyright || `© {year} ${settings.brandName}`).replace(
    '{year}',
    String(new Date().getFullYear()),
  )
  // Logo para fondo oscuro (Datos del negocio → Marca); sin cargar, el logotipo vectorial.
  const logoFile = mediaVariant(settings.logoLight, ['mobile', 'tablet', 'desktop', 'original'])
  const logoLight = logoFile
    ? { url: logoFile.url, width: logoFile.width ?? 200, height: logoFile.height ?? 60 }
    : null
  const socials = [
    { label: 'Instagram', href: settings.instagram },
    { label: 'Facebook', href: settings.facebook },
    { label: 'YouTube', href: settings.youtube },
    { label: 'TikTok', href: settings.tiktok },
  ].filter((s): s is { label: string; href: string } => /^https?:\/\//i.test(s.href?.trim() ?? ''))

  return (
    <>
      <FooterCta />
      <footer className="on-dark relative overflow-hidden bg-ink px-gutter pt-[clamp(3.5rem,7vw,6rem)] pb-14 text-white">
        <DoorShape className="right-gutter -bottom-[32%] w-[clamp(180px,26vw,380px)] text-white/5" />
        <div className="relative mx-auto grid max-w-site grid-cols-[repeat(auto-fit,minmax(min(100%,13rem),1fr))] gap-10">
          <div className="flex flex-col gap-[18px]">
            <Link href="/" aria-label={`${settings.brandName} — Inicio`} className="self-start">
              {logoLight ? (
                <Image
                  src={logoLight.url}
                  alt={settings.brandName}
                  width={logoLight.width}
                  height={logoLight.height}
                  className="h-10 w-auto"
                />
              ) : (
                <BrandLogo />
              )}
            </Link>
            {footer.about && (
              <p className="max-w-[30ch] text-[0.84rem] leading-relaxed font-normal text-white/75">
                {footer.about}
              </p>
            )}
            {socials.length > 0 && (
              <ul className="flex flex-wrap gap-x-4 gap-y-2 text-[0.72rem] tracking-[0.14em] uppercase">
                {socials.map((s) => (
                  <li key={s.label}>
                    <a
                      href={s.href.trim()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-white hover:text-brand-soft"
                    >
                      {s.label}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {(footer.navigation ?? []).map((col) => (
            <nav key={col.id} aria-label={col.title || 'Enlaces'}>
              <ul className="flex flex-col gap-3 text-label tracking-[0.18em] uppercase">
                {(col.links ?? []).map((l) => (
                  <li key={l.id}>
                    <CmsLink
                      link={l.link as CmsLinkData}
                      plain
                      className="text-white hover:text-brand-soft"
                    />
                  </li>
                ))}
              </ul>
            </nav>
          ))}

          <address className="flex flex-col gap-2.5 text-[0.84rem] leading-relaxed font-normal text-white/75 not-italic">
            {siteLocations(settings).map((loc) => (
              <TrackedAnchor
                key={loc.key}
                href={loc.directionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                event="map_click"
                params={{ location: 'footer' }}
                className="group hover:text-white"
                title="Cómo llegar (Google Maps)"
              >
                {loc.street}
                <br />
                {loc.cityLine}
                <span className="block text-[0.72rem] tracking-[0.14em] text-white uppercase group-hover:text-brand-soft">
                  Cómo llegar →
                </span>
              </TrackedAnchor>
            ))}
            {settings.phone && (
              <TrackedAnchor
                href={phoneHref(settings.phone, settings.whatsapp?.number) ?? undefined}
                event="phone_click"
                params={{ location: 'footer' }}
                className="text-white hover:text-brand-soft"
              >
                {settings.phone}
              </TrackedAnchor>
            )}
            {(settings.workingHours ?? []).map((h) => (
              <span key={h.id}>
                {h.days} · {h.hours}
              </span>
            ))}
            {settings.email && (
              <a
                href={`mailto:${settings.email}`}
                className="break-all text-white hover:text-brand-soft"
              >
                {settings.email}
              </a>
            )}
          </address>
        </div>

        <div className="relative mx-auto mt-[52px] flex max-w-site flex-wrap justify-between gap-3 border-t border-white/12 pt-[22px] text-[0.72rem] font-normal tracking-[0.06em] text-white/75">
          <span>{copyright}</span>
          {!!footer.legalLinks?.length && (
            <ul className="flex flex-wrap gap-x-5">
              {footer.legalLinks.map((l) => (
                <li key={l.id}>
                  <CmsLink link={l.link as CmsLinkData} plain className="hover:text-white" />
                </li>
              ))}
            </ul>
          )}
          {footer.bottomNote && <span>{footer.bottomNote}</span>}
        </div>
      </footer>

      {/* Celular: barra de la tienda, o WhatsApp + Presupuesto en el resto del sitio */}
      <SectionSwitch
        store={<MobileTabBar whatsappHref={wa} />}
        site={<MobileCtaBar whatsappHref={wa} show={settings.whatsapp?.showMobileBar !== false} />}
      />
      {/* Botón flotante desktop (en mobile está la barra fija) */}
      {wa && settings.whatsapp?.showFloating !== false && (
        <TrackedAnchor
          href={wa}
          target="_blank"
          rel="noopener noreferrer"
          event="whatsapp_click"
          params={{ location: 'floating' }}
          aria-label="Escribinos por WhatsApp"
          title="Escribinos por WhatsApp"
          className="floating-wa fixed right-6 bottom-6 z-40 hidden size-15 items-center justify-center rounded-full bg-whatsapp text-white shadow-float transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-whatsapp md:flex"
        >
          <WhatsAppIcon className="size-8" />
        </TrackedAnchor>
      )}
    </>
  )
}

function MobileCtaBar({ whatsappHref, show }: { whatsappHref: string | null; show: boolean }) {
  if (!show) return null
  return (
    <div
      data-mobile-cta-bar
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-2 border-t border-white/12 bg-ink pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {whatsappHref ? (
        <TrackedAnchor
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          event="whatsapp_click"
          params={{ location: 'mobile_bar' }}
          className="flex h-[62px] items-center justify-center gap-2.5 text-eyebrow tracking-[0.18em] text-white uppercase"
        >
          <WhatsAppIcon className="size-5 text-whatsapp" />
          WhatsApp
        </TrackedAnchor>
      ) : (
        <Link
          href="/contacto"
          className="flex h-[62px] items-center justify-center text-eyebrow tracking-[0.18em] text-white uppercase"
        >
          Contacto
        </Link>
      )}
      <Link
        href="/cotizador"
        className="flex h-[62px] items-center justify-center bg-brand text-eyebrow tracking-[0.18em] text-white uppercase"
      >
        Presupuesto
      </Link>
    </div>
  )
}
