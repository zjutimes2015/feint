import RingClient from '@/components/ring/ring-client';
import { constructMetadata } from '@/lib/metadata';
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

export default async function RingPage() {
  return <RingClient />;
}
