import RingClient from '@/components/ring/ring-client';
import { constructMetadata } from '@/lib/metadata';
import type { Metadata } from 'next';
import type { Locale } from 'next-intl';
import { getTranslations } from 'next-intl/server';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale; roomCode: string }>;
}): Promise<Metadata | undefined> {
  const { locale, roomCode } = await params;
  const t = await getTranslations({ locale, namespace: 'Metadata' });
  const rt = await getTranslations({ locale, namespace: 'Ring' });

  return constructMetadata({
    title: `${rt('metaTitle')} (${roomCode.toUpperCase()}) | ${t('title')}`,
    description: rt('metaDescription'),
    locale,
    pathname: `/ring/${roomCode}`,
  });
}

export default async function RingRoomPage({
  params,
}: {
  params: Promise<{ roomCode: string }>;
}) {
  const { roomCode } = await params;
  return <RingClient initialRoomCode={roomCode} />;
}
