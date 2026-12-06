'use client';

import { Routes } from '@/routes';
import type { NestedMenuItem } from '@/types';
import { useTranslations } from 'next-intl';

/**
 * Clean boxing-academy footer links
 */
export function useFooterLinks(): NestedMenuItem[] {
  const t = useTranslations('Brawlverse.nav');

  return [
    {
      title: t('coach.title'),
      items: [
        {
          title: t('coach.curriculumTitle'),
          href: Routes.Coach,
          external: false,
        },
        {
          title: t('camera.title'),
          href: `${Routes.Coach}?mode=camera`,
          external: false,
        },
        {
          title: t('pricing.title'),
          href: Routes.Tickets,
          external: false,
        },
      ],
    },
    {
      title: t('play.title'),
      items: [
        {
          title: t('ring.title'),
          href: Routes.Ring,
          external: false,
        },
        {
          title: t('play.items.arena.title'),
          href: Routes.Arena,
          external: false,
        },
        {
          title: t('fighters.title'),
          href: Routes.Fighters,
          external: false,
        },
      ],
    },
    {
      title: t('more.title'),
      items: [
        {
          title: t('more.items.about.title'),
          href: Routes.About,
          external: false,
        },
        {
          title: t('more.items.contact.title'),
          href: Routes.Contact,
          external: false,
        },
        {
          title: t('more.items.privacyPolicy.title'),
          href: Routes.PrivacyPolicy,
          external: false,
        },
        {
          title: t('more.items.termsOfService.title'),
          href: Routes.TermsOfService,
          external: false,
        },
        {
          title: t('more.items.cookiePolicy.title'),
          href: Routes.CookiePolicy,
          external: false,
        },
      ],
    },
  ];
}
