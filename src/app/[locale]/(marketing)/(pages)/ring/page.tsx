import RingClient from '@/components/ring/ring-client';
import { JsonLd } from '@/components/seo/json-ld';
import { constructMetadata } from '@/lib/metadata';
import { getBaseUrl } from '@/lib/urls';
import type { Metadata } from 'next';
import type { Locale } from 'next-intl';
import { getTranslations } from 'next-intl/server';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}): Promise<Metadata | undefined> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'Metadata' });
  const rt = await getTranslations({ locale, namespace: 'Ring' });

  return constructMetadata({
    title: `${rt('metaTitle')} | ${t('title')}`,
    description: rt('metaDescription'),
    locale,
    pathname: '/ring',
  });
}

export default async function RingPage({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}) {
  const { locale } = await params;
  const isZh = locale === 'zh';
  const base = getBaseUrl().replace(/\/$/, '');

  return (
    <>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'WebApplication',
              name: isZh
                ? 'FEINT 1v1 实时反应拳台（模式 A）'
                : 'FEINT Mode A 1v1 Live Reaction Boxing Ring',
              applicationCategory: 'SportsApplication',
              operatingSystem: 'Web Browser',
              url: `${base}/${locale}/ring`,
              description: isZh
                ? '基于 Cloudflare Durable Objects 的远程 1v1 实时反应拳击对战平台，支持摄像头闪避反击、职业拳击 10 分必给制 AI 裁判、Elo 金腰带晋升天梯与观众实时观战。'
                : 'Real-time 1v1 reaction-window boxing ring powered by Cloudflare Durable Objects with webcam dodge controls, 3-judge 10-Point Must AI Referee, Elo belt ladder, and live spectators.',
            },
            {
              '@type': 'FAQPage',
              mainEntity: [
                {
                  '@type': 'Question',
                  name: isZh
                    ? 'AI 拳击裁判是如何给 1v1 比赛打分的？'
                    : 'How does the FEINT AI Boxing Referee score matches?',
                  acceptedAnswer: {
                    '@type': 'Answer',
                    text: isZh
                      ? 'AI 裁判严格执行国际职业拳击 10 分必给制（10-Point Must System），由 3 位独立 AI 裁判从有效重击、防守闪避、进攻压迫与拳台控制四个维度独立打分，输出 KO/TKO/UD/SD/MD/DRAW 官方裁决。'
                      : 'The AI Referee applies the Unified Boxing Rules 10-Point Must System using 3 independent AI Judges evaluating Clean Punching, Defense, Aggressiveness, and Ring Generalship to issue KO, TKO, UD, SD, MD, or DRAW verdicts.',
                  },
                },
                {
                  '@type': 'Question',
                  name: isZh
                    ? '观众可以实时观看 1v1 拳击比赛吗？'
                    : 'Can spectators watch live 1v1 boxing matches?',
                  acceptedAnswer: {
                    '@type': 'Answer',
                    text: isZh
                      ? '可以。每个 Cloudflare Durable Object 拳台房间在 2 位拳手就位后，后续通过房间链接加入的用户会自动进入观众席直播视角，实时同步血量、闪避与裁判记分卡。'
                      : 'Yes. Once two fighters occupy Corner A and Corner B in a Cloudflare Durable Object room, additional visitors joining the room link automatically enter Live Spectator View.',
                  },
                },
              ],
            },
          ],
        }}
      />
      <RingClient />
    </>
  );
}
