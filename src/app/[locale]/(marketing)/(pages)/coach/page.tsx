import CoachClient from '@/components/coach/coach-client';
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
  const ct = await getTranslations({ locale, namespace: 'Coach' });

  return constructMetadata({
    title: `${ct('metaTitle')} | ${t('title')}`,
    description: ct('metaDescription'),
    locale,
    pathname: '/coach',
  });
}

export default async function CoachPage() {
  return <CoachClient />;
}
