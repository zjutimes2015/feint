import {
  GooglePlayWaitlistBar,
  LiveFeatureBento,
  RoadToChampionHero,
  RoadToChampionTimeline,
} from '@/components/home/road-to-champion-showcase';
import { JsonLd } from '@/components/seo/json-ld';
import { websiteConfig } from '@/config/website';
import { LocaleLink } from '@/i18n/navigation';
import { routing } from '@/i18n/routing';
import { COACH_LESSONS } from '@/lib/coach/curriculum';
import { BOXING_LEGENDS } from '@/lib/coach/legends';
import { BELT_RANKS, HONOR_MEDALS } from '@/lib/coach/progression';
import { constructMetadata } from '@/lib/metadata';
import { getSchemaUrl } from '@/lib/structured-data';
import { getBaseUrl, getImageUrl } from '@/lib/urls';
import { listCustomVideoAssets } from '@/lib/video-assets';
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
  // Only the drop-in clips that actually ship in `public/videos` are requested
  const availableVideos = listCustomVideoAssets();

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
        {/* Section 1: Brutalist Dark Video Hero */}
        <RoadToChampionHero isZh={isZh} availableVideos={availableVideos} />

        {/* Section 2: 4-Stage Interactive Video Timeline (Novice -> Champion) */}
        <RoadToChampionTimeline isZh={isZh} availableVideos={availableVideos} />

        {/* Section 3: Live Demo Bento Grid (AI Camera + 1v1 Ring + AI Referee) */}
        <LiveFeatureBento isZh={isZh} availableVideos={availableVideos} />

        {/* Section 4: 8 World-Class Men's & Women's Boxing Style Archetypes Wall */}
        <section className="brawl-section" style={{ maxWidth: 1120 }}>
          <div style={{ textAlign: 'center', marginBottom: 24 }}>
            <span
              style={{
                fontSize: 12,
                fontWeight: 800,
                letterSpacing: 1.5,
                color: '#f97316',
              }}
            >
              {isZh
                ? '8 GREATEST BOXING STYLES · 6 男 2 女全阵容'
                : "8 WORLD-CLASS STYLES · MEN'S & WOMEN'S ROSTER"}
            </span>
            <h2 className="brawl-h2" style={{ marginTop: 6 }}>
              {isZh
                ? '跟世界顶级拳王流派学绝技，再上台与他们过招'
                : 'Study 8 Championship Archetypes — Then Spar Them Live'}
            </h2>
          </div>

          <div className="brawl-cards">
            {BOXING_LEGENDS.map((leg) => {
              const lName = isZh ? leg.zhName : leg.name;
              const lStyle = isZh ? leg.zhStyle : leg.style;
              const lInspired = isZh ? leg.zhInspiredBy : leg.inspiredBy;
              return (
                <div
                  key={leg.id}
                  className="brawl-card"
                  style={{
                    textAlign: 'left',
                    borderColor: `${leg.accentColor}66`,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                  }}
                >
                  <div>
                    <div
                      style={{
                        position: 'relative',
                        width: '100%',
                        aspectRatio: '16 / 10',
                        borderRadius: 10,
                        overflow: 'hidden',
                        marginBottom: 12,
                        border: `1px solid ${leg.accentColor}55`,
                        background: '#090d16',
                      }}
                    >
                      <img
                        src={leg.portrait}
                        alt={lName}
                        style={{
                          width: '100%',
                          height: '100%',
                          objectFit: 'cover',
                          objectPosition: 'top center',
                        }}
                      />
                      <span
                        style={{
                          position: 'absolute',
                          top: 8,
                          left: 8,
                          padding: '3px 8px',
                          borderRadius: 6,
                          fontSize: 10,
                          fontWeight: 800,
                          background:
                            leg.division === 'women'
                              ? 'rgba(244, 63, 94, 0.92)'
                              : 'rgba(15, 23, 42, 0.88)',
                          color: '#fff',
                        }}
                      >
                        {leg.division === 'women'
                          ? isZh
                            ? '女子组'
                            : "WOMEN'S"
                          : isZh
                            ? '男子组'
                            : "MEN'S"}
                      </span>
                      <span
                        style={{
                          position: 'absolute',
                          top: 8,
                          right: 8,
                          padding: '3px 8px',
                          borderRadius: 6,
                          fontSize: 10,
                          fontWeight: 800,
                          background: 'rgba(15, 23, 42, 0.88)',
                          color: '#f59e0b',
                        }}
                      >
                        {leg.eloRating} Elo
                      </span>
                    </div>
                    <div
                      style={{
                        fontSize: 11,
                        fontWeight: 800,
                        color: leg.accentColor,
                      }}
                    >
                      {lInspired}
                    </div>
                    <h3
                      style={{
                        fontSize: 19,
                        color: '#f8fafc',
                        margin: '4px 0',
                      }}
                    >
                      {lName}
                    </h3>
                    <p
                      style={{
                        fontSize: 13,
                        color: '#f59e0b',
                        marginBottom: 8,
                      }}
                    >
                      {lStyle}
                    </p>
                  </div>
                  <div className="brawl-row" style={{ gap: 8, marginTop: 10 }}>
                    <LocaleLink
                      href={`${Routes.Coach}?legend=${leg.id}`}
                      className="brawl-btn"
                      style={{
                        flex: 1,
                        textAlign: 'center',
                        textDecoration: 'none',
                        fontSize: 12,
                        padding: '8px 10px',
                      }}
                    >
                      {isZh ? '学流派' : 'Learn Style'}
                    </LocaleLink>
                    <LocaleLink
                      href={Routes.Ring}
                      className="brawl-btn brawl-btn--ghost"
                      style={{
                        flex: 1,
                        textAlign: 'center',
                        textDecoration: 'none',
                        fontSize: 12,
                        padding: '8px 10px',
                      }}
                    >
                      🥊 {isZh ? '上台对打' : 'Spar 1v1'}
                    </LocaleLink>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Section 5: 7-Tier Belt Promotion Ladder + 6 Permanent Honor Medals */}
        <section className="brawl-section" style={{ maxWidth: 1120 }}>
          <div style={{ textAlign: 'center', marginBottom: 22 }}>
            <span
              style={{
                fontSize: 12,
                fontWeight: 800,
                letterSpacing: 1.5,
                color: '#eab308',
              }}
            >
              {isZh
                ? 'PROMOTION LADDER & HONOR MEDALS'
                : 'OFFICIAL ELO LADDER & MEDALS'}
            </span>
            <h2 className="brawl-h2" style={{ marginTop: 6 }}>
              {isZh
                ? '7 级金腰带晋升天梯 · 6 枚永久荣誉勋章'
                : 'Climb 7 Belt Tiers · Unlock 6 Permanent Medals'}
            </h2>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
              gap: 10,
              marginBottom: 22,
            }}
          >
            {BELT_RANKS.map((belt) => (
              <div
                key={belt.id}
                style={{
                  background: '#0f172a',
                  border: `1px solid ${belt.color}`,
                  borderRadius: 12,
                  padding: '14px 10px',
                  textAlign: 'center',
                }}
              >
                <div style={{ fontSize: 26 }}>{belt.badge}</div>
                <div
                  style={{
                    fontSize: 13,
                    fontWeight: 800,
                    color: '#f8fafc',
                    marginTop: 6,
                  }}
                >
                  {isZh ? belt.zh : belt.en}
                </div>
                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    color: belt.color,
                    marginTop: 4,
                  }}
                >
                  {belt.minElo}+ Elo
                </div>
              </div>
            ))}
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'center',
              flexWrap: 'wrap',
              gap: 10,
            }}
          >
            {HONOR_MEDALS.map((m) => (
              <div
                key={m.id}
                style={{
                  background: 'rgba(245, 158, 11, 0.1)',
                  border: '1px solid rgba(245, 158, 11, 0.45)',
                  borderRadius: 999,
                  padding: '8px 14px',
                  fontSize: 13,
                  color: '#fef08a',
                  fontWeight: 700,
                }}
              >
                {m.icon} {isZh ? m.zhTitle : m.enTitle}
              </div>
            ))}
          </div>
        </section>

        {/* Section 6A: 7-Day Structured Boxing Curriculum */}
        <section
          className="brawl-section"
          id="curriculum"
          style={{ maxWidth: 1120 }}
        >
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
                        color: '#f97316',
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

        {/* Section 6B: Pricing Powered by Dodo Payments */}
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

        {/* Section 7: Google Play Android Closed Beta Waitlist */}
        <GooglePlayWaitlistBar isZh={isZh} />

        <footer className="brawl-footer">
          <p>{h('footer')}</p>
        </footer>
      </div>
    </>
  );
}
