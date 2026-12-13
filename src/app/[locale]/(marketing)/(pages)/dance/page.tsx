import DanceClient from '@/components/dance/dance-client';
import { JsonLd } from '@/components/seo/json-ld';
import { constructMetadata } from '@/lib/metadata';
import { getBaseUrl } from '@/lib/urls';
import type { Metadata } from 'next';
import type { Locale } from 'next-intl';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}): Promise<Metadata | undefined> {
  const { locale } = await params;
  const isZh = locale === 'zh';

  return constructMetadata({
    title: isZh
      ? 'FEINT DANCE — AI 摄像头漫画分身跟跳与 15 秒高光大片'
      : 'FEINT DANCE — AI Webcam Comic Avatar Dance & 15s Highlight Reel',
    description: isZh
      ? '浏览器开摄像头跟跳 30 秒高燃编舞，本地骨架实时驱动漫画分身（不露脸），6 轴实时打分并免费导出可分享高光短视频。'
      : 'Dance on your webcam with a 100% face-free comic avatar, 6-axis real-time pose scoring, and free instant highlight reel export.',
    locale,
    pathname: '/dance',
  });
}

export default async function DancePage({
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
          '@type': 'WebApplication',
          name: isZh
            ? 'FEINT DANCE AI 漫画跟跳'
            : 'FEINT DANCE AI Comic Avatar Dance',
          applicationCategory: 'EntertainmentApplication',
          operatingSystem: 'Web Browser',
          url: `${base}/${locale}/dance`,
          description: isZh
            ? '基于浏览器端 MediaPipe 姿态识别的 AI 跟跳应用，支持六轴评分与漫画分身 15 秒高光视频导出。'
            : 'Browser-based MediaPipe Pose dance app with 6-axis scoring and instant face-free comic avatar highlight video export.',
        }}
      />
      <DanceClient />
    </>
  );
}
