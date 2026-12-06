import CoachClient from '@/components/coach/coach-client';
import { JsonLd } from '@/components/seo/json-ld';
import { COACH_LESSONS } from '@/lib/coach/curriculum';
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
  const ct = await getTranslations({ locale, namespace: 'Coach' });

  return constructMetadata({
    title: `${ct('metaTitle')} | ${t('title')}`,
    description: ct('metaDescription'),
    locale,
    pathname: '/coach',
  });
}

export default async function CoachPage({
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
              '@type': 'Course',
              name: isZh
                ? 'FEINT 7 天零基础拳击与摄像头 AI 动作纠错课程'
                : 'FEINT 7-Day Boxing Fundamentals & AI Webcam Coach',
              description: isZh
                ? '基于浏览器端 MediaPipe 姿态识别的 7 天系统拳击训练营，涵盖高位护头、刺拳直拳、转髋发力、摇闪下潜及 8 大世界级男女拳击流派教学。'
                : 'Browser-based 7-day boxing academy using on-device MediaPipe Pose tracking for guard height, punch form, hip pivot, head movement, and 8 world-class boxing styles.',
              provider: {
                '@type': 'Organization',
                name: 'FEINT Boxing Academy',
                sameAs: base,
              },
              inLanguage: isZh ? 'zh-CN' : 'en-US',
              hasCourseInstance: COACH_LESSONS.map((l) => ({
                '@type': 'CourseInstance',
                courseMode: 'online',
                name: isZh
                  ? `Day ${l.day}: ${l.zh.title}`
                  : `Day ${l.day}: ${l.en.title}`,
                description: isZh ? l.zh.subtitle : l.en.subtitle,
              })),
            },
            {
              '@type': 'FAQPage',
              mainEntity: [
                {
                  '@type': 'Question',
                  name: isZh
                    ? 'FEINT AI 拳击教练会上传我的摄像头视频吗？'
                    : 'Does FEINT AI Boxing Coach upload my webcam video?',
                  acceptedAnswer: {
                    '@type': 'Answer',
                    text: isZh
                      ? '不会。所有姿态骨架识别均在您的本地浏览器内通过 MediaPipe Pose 实时完成，不上传任何视频画面，完全保护隐私。'
                      : 'No. All MediaPipe Pose biomechanics tracking runs 100% locally in your browser; zero video frames are ever uploaded to a server.',
                  },
                },
                {
                  '@type': 'Question',
                  name: isZh
                    ? '没有摄像头或穿戴设备也能练拳吗？'
                    : 'Can I train without a webcam or VR headset?',
                  acceptedAnswer: {
                    '@type': 'Answer',
                    text: isZh
                      ? '可以。FEINT 提供纯语音靶师（Voice Pad-Man）模式与内置姿态模拟器，任何手机或电脑浏览器打开即练。'
                      : 'Yes. FEINT includes a hands-free Voice Pad-Man shadowboxing mode and built-in pose simulator that work in any modern browser without special hardware.',
                  },
                },
              ],
            },
          ],
        }}
      />
      <CoachClient />
    </>
  );
}
