import { JsonLd } from '@/components/seo/json-ld';
import { websiteConfig } from '@/config/website';
import { LocaleLink } from '@/i18n/navigation';
import { routing } from '@/i18n/routing';
import { COACH_LESSONS } from '@/lib/coach/curriculum';
import { constructMetadata } from '@/lib/metadata';
import { getSchemaUrl } from '@/lib/structured-data';
import { getBaseUrl, getImageUrl } from '@/lib/urls';
import { Routes } from '@/routes';
import type { Metadata } from 'next';
import type { Locale } from 'next-intl';
import { getTranslations } from 'next-intl/server';

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}): Promise<Metadata | undefined> {
  const { locale } = await params;
  const h = await getTranslations({ locale, namespace: 'Brawlverse.home' });

  return constructMetadata({
    title: h('metaTitle'),
    description: h('metaDescription'),
    locale,
    pathname: '',
  });
}

interface HomePageProps {
  params: Promise<{ locale: Locale }>;
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default async function HomePage({ params }: HomePageProps) {
  const { locale } = await params;
  const isZh = locale === 'zh';
  const t = await getTranslations({ locale, namespace: 'Metadata' });
  const h = await getTranslations({ locale, namespace: 'Brawlverse.home' });
  const p = await getTranslations({
    locale,
    namespace: 'Brawlverse.home.pricing',
  });

  const tiers = (['free', 'ringside', 'booker', 'promoter'] as const).map(
    (key) => ({
      key,
      name: p(`tiers.${key}.name`),
      price: p(`tiers.${key}.price`),
      tagline: p(`tiers.${key}.tagline`),
      features: p.raw(`tiers.${key}.features`) as string[],
      popular: key === 'ringside',
      cta: key === 'free' ? p('ctaFree') : p('ctaPaid'),
      href: key === 'free' ? Routes.Coach : Routes.Tickets,
    })
  );

  const organizationId = `${getBaseUrl().replace(/\/$/, '')}/#organization`;

  const sensors = [
    {
      badge: '01 · GUARD',
      color: '#10b981',
      title: h('sensorGuardTitle'),
      body: h('sensorGuardBody'),
    },
    {
      badge: '02 · STRIKES',
      color: '#f59e0b',
      title: h('sensorStrikeTitle'),
      body: h('sensorStrikeBody'),
    },
    {
      badge: '03 · HIP PIVOT',
      color: '#38bdf8',
      title: h('sensorHipTitle'),
      body: h('sensorHipBody'),
    },
    {
      badge: '04 · DEFENSE',
      color: '#a78bfa',
      title: h('sensorDefenseTitle'),
      body: h('sensorDefenseBody'),
    },
  ] as const;

  const startSteps = [
    { num: '01', title: h('step1Title'), body: h('step1Body') },
    { num: '02', title: h('step2Title'), body: h('step2Body') },
    { num: '03', title: h('step3Title'), body: h('step3Body') },
  ] as const;

  return (
    <>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'Organization',
              '@id': organizationId,
              name: t('name'),
              url: getBaseUrl(),
              logo: websiteConfig.metadata.images?.logoLight
                ? getImageUrl(websiteConfig.metadata.images.logoLight)
                : undefined,
              sameAs: Object.values(websiteConfig.metadata.social ?? {}).filter(
                Boolean
              ),
            },
            {
              '@type': 'WebSite',
              url: getSchemaUrl('', locale),
              name: t('name'),
              inLanguage:
                websiteConfig.i18n.locales[locale]?.hreflang ?? locale,
              publisher: { '@id': organizationId },
            },
            {
              '@type': 'SoftwareApplication',
              name: isZh
                ? 'FEINT AI 拳击学院与 1v1 实时拳台'
                : 'FEINT Boxing Academy & 1v1 Live Ring',
              applicationCategory: 'HealthApplication',
              operatingSystem: 'Web Browser',
              url: getSchemaUrl('', locale),
              description: h('metaDescription'),
              offers: {
                '@type': 'Offer',
                price: '0',
                priceCurrency: 'USD',
              },
            },
          ],
        }}
      />
      <div className="brawl-page">
        {/* Hero: Boxing Academy & Real-Time Camera AI Coach */}
        <header className="brawl-hero" style={{ position: 'relative' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              padding: '6px 14px',
              borderRadius: 999,
              border: '1px solid rgba(16, 185, 129, 0.4)',
              background: 'rgba(16, 185, 129, 0.1)',
              color: '#34d399',
              fontSize: 12,
              fontWeight: 700,
              letterSpacing: 1,
              marginBottom: 18,
            }}
          >
            ● {h('heroPill')}
          </div>
          <h1 className="brawl-logo">{h('heroTitle')}</h1>
          <p className="brawl-tagline">
            {h('heroTaglinePre')}
            <span>{h('heroTaglineHighlight')}</span>
          </p>
          <p className="brawl-sub">
            {h('heroSub1')}
            <br />
            {h('heroSub2')}
          </p>
          <div
            className="brawl-row"
            style={{ justifyContent: 'center', marginTop: 28, gap: 14 }}
          >
            <LocaleLink
              href={`${Routes.Coach}?mode=camera`}
              className="brawl-cta"
              style={{ fontWeight: 800, borderRadius: 10 }}
            >
              {h('heroCoachCta')}
            </LocaleLink>
            <LocaleLink
              href={Routes.Coach}
              className="brawl-btn brawl-btn--ghost"
              style={{
                textDecoration: 'none',
                padding: '12px 24px',
                borderRadius: 10,
              }}
            >
              {h('heroCurriculumCta')}
            </LocaleLink>
            <LocaleLink
              href={Routes.Register}
              className="brawl-btn brawl-btn--ghost"
              style={{
                textDecoration: 'none',
                padding: '12px 24px',
                borderRadius: 10,
              }}
            >
              {h('heroSecondaryCta')}
            </LocaleLink>
          </div>
          <p className="brawl-note" style={{ marginTop: 16 }}>
            {h('heroGuestNote')}
          </p>
        </header>

        {/* Real-Time Webcam Motion Capture Capabilities */}
        <section className="brawl-section">
          <h2 className="brawl-h2">{h('sensorsTitle')}</h2>
          <p className="brawl-note" style={{ marginBottom: 26 }}>
            {h('sensorsSub')}
          </p>
          <div className="brawl-cards">
            {sensors.map((s) => (
              <div
                className="brawl-card"
                key={s.badge}
                style={{ textAlign: 'left' }}
              >
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 800,
                    letterSpacing: 1.5,
                    color: s.color,
                  }}
                >
                  {s.badge}
                </span>
                <h3 style={{ fontSize: 19, color: '#f8fafc', marginTop: 8 }}>
                  {s.title}
                </h3>
                <p
                  className="brawl-bio"
                  style={{ minHeight: 0, color: '#94a3b8' }}
                >
                  {s.body}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* 7-Day Structured Boxing Curriculum */}
        <section className="brawl-section" id="curriculum">
          <h2 className="brawl-h2">{h('curriculumTitle')}</h2>
          <p className="brawl-note" style={{ marginBottom: 26 }}>
            {h('curriculumSub')}
          </p>
          <div className="brawl-cards">
            {COACH_LESSONS.map((lesson) => {
              const copy = isZh ? lesson.zh : lesson.en;
              return (
                <div
                  className="brawl-card"
                  key={lesson.id}
                  style={{
                    textAlign: 'left',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                  }}
                >
                  <div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: 12,
                        fontWeight: 800,
                        color: '#f59e0b',
                        marginBottom: 8,
                      }}
                    >
                      <span>DAY {lesson.day}</span>
                      <span style={{ color: '#94a3b8' }}>
                        ⏱ {formatClock(lesson.durationSec)}
                      </span>
                    </div>
                    <h3
                      style={{
                        fontSize: 19,
                        color: '#f8fafc',
                        margin: '0 0 8px',
                      }}
                    >
                      {copy.title}
                    </h3>
                    <p
                      className="brawl-bio"
                      style={{ minHeight: 46, color: '#94a3b8' }}
                    >
                      {copy.subtitle}
                    </p>
                  </div>
                  <div style={{ marginTop: 14 }}>
                    <LocaleLink
                      href={`${Routes.Coach}?day=${lesson.day}`}
                      className="brawl-btn"
                      style={{
                        display: 'inline-block',
                        textDecoration: 'none',
                        fontSize: 13,
                        padding: '8px 14px',
                        width: '100%',
                        textAlign: 'center',
                      }}
                    >
                      {h('startDayCta', { day: lesson.day })}
                    </LocaleLink>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 3-Step Learning Method */}
        <section className="brawl-section" id="how-to-play">
          <h2 className="brawl-h2">{h('howTitle')}</h2>
          <div className="brawl-cards">
            {startSteps.map((s) => (
              <div
                className="brawl-card brawl-card--gold"
                key={s.num}
                style={{ textAlign: 'left' }}
              >
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 800,
                    letterSpacing: 2,
                    color: '#f59e0b',
                  }}
                >
                  STEP {s.num}
                </div>
                <h3 style={{ fontSize: 20, color: '#f8fafc', marginTop: 8 }}>
                  {s.title}
                </h3>
                <p
                  className="brawl-bio"
                  style={{ minHeight: 0, color: '#94a3b8' }}
                >
                  {s.body}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Tactical 1v1 Sparring Arena Practice */}
        <section className="brawl-section">
          <div
            className="brawl-panel"
            style={{
              maxWidth: 960,
              background: '#111827',
              borderColor: '#1f2937',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 20,
            }}
          >
            <div style={{ flex: '1 1 380px' }}>
              <span className="brawl-tag" style={{ marginLeft: 0 }}>
                {h('arenaBadge')}
              </span>
              <h3 style={{ fontSize: 24, color: '#f8fafc', marginTop: 10 }}>
                {h('quickArenaTitle')}
              </h3>
              <p style={{ color: '#94a3b8', marginTop: 6 }}>
                {h('quickArenaBody')}
              </p>
            </div>
            <LocaleLink
              href={Routes.Arena}
              className="brawl-cta"
              style={{ borderRadius: 10, fontWeight: 800 }}
            >
              {h('quickArenaCta')}
            </LocaleLink>
          </div>
        </section>

        {/* Pricing Powered by Dodo Payments */}
        <section className="brawl-section" id="pricing">
          <h2 className="brawl-h2">{p('title')}</h2>
          <p className="brawl-note" style={{ marginBottom: 26 }}>
            {p('subtitle')}
          </p>
          <div className="brawl-pricing">
            {tiers.map((tier) => (
              <div
                key={tier.key}
                className={`brawl-price${tier.popular ? ' brawl-price--popular' : ''}`}
              >
                {tier.popular && (
                  <span className="brawl-price-badge">{p('mostPopular')}</span>
                )}
                <h3>{tier.name}</h3>
                <div className="brawl-price-amount">
                  {tier.price}
                  {tier.key !== 'free' && <span>{p('perMonth')}</span>}
                </div>
                <p className="brawl-price-tagline">{tier.tagline}</p>
                <ul>
                  {tier.features.map((feat) => (
                    <li key={feat}>{feat}</li>
                  ))}
                </ul>
                <LocaleLink href={tier.href} className="brawl-cta">
                  {tier.cta}
                </LocaleLink>
              </div>
            ))}
          </div>
          <p className="brawl-note" style={{ marginTop: 18 }}>
            {p('cancelNote')}
          </p>
        </section>

        <footer className="brawl-footer">
          <p>{h('footer')}</p>
        </footer>
      </div>
    </>
  );
}
