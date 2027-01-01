'use client';

import { Routes } from '@/routes';
import type { NestedMenuItem } from '@/types';
import {
  BookOpenIcon,
  CameraIcon,
  GamepadIcon,
  LibraryIcon,
  ScrollTextIcon,
  UsersIcon,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

/**
 * Clean boxing-academy navigation bar:
 * AI Coach | Camera Trainer | 1v1 Arena | Pricing | More
 */
export function useNavbarLinks(): NestedMenuItem[] {
  const t = useTranslations('Brawlverse.nav');

  const zh = useLocale() === 'zh';
  return [
    {title: zh?'学拳':'Learn', href:'/learn', external:false},
    {
      title: t('coach.title'),
      href: Routes.Coach,
      external: false,
    },
    {title: zh?'工具':'Tools',href:'/boxing-tools',external:false},
    {
      title: t('ring.title'),
      href: Routes.Ring,
      external: false,
    },
    {title: zh?'联赛':'League',href:'/league',external:false},
    {
      title: t('pricing.title'),
      href: Routes.Tickets,
      external: false,
    },
    {
      title: t('more.title'),
      items: [
        {title: zh?'训练记录':'My training',href:'/training-log',external:false},
        {title:'FEINT DANCE',href:Routes.Dance,external:false},
        {
          title: t('fighters.title'),
          description: t('fighters.description'),
          icon: <UsersIcon className="size-4 shrink-0" />,
          href: Routes.Fighters,
          external: false,
        },
        {
          title: t('coach.curriculumTitle'),
          description: t('coach.curriculumDesc'),
          icon: <BookOpenIcon className="size-4 shrink-0" />,
          href: `${Routes.Coach}#curriculum`,
          external: false,
        },
        {
          title: t('camera.title'),
          description: t('camera.description'),
          icon: <CameraIcon className="size-4 shrink-0" />,
          href: `${Routes.Coach}?mode=camera`,
          external: false,
        },
        {
          title: t('play.items.arena.title'),
          description: t('play.items.arena.description'),
          icon: <GamepadIcon className="size-4 shrink-0" />,
          href: Routes.Arena,
          external: false,
        },
        {
          title: t('more.items.about.title'),
          description: t('more.items.about.description'),
          icon: <LibraryIcon className="size-4 shrink-0" />,
          href: Routes.About,
          external: false,
        },
        {
          title: t('more.items.contact.title'),
          description: t('more.items.contact.description'),
          icon: <ScrollTextIcon className="size-4 shrink-0" />,
          href: Routes.Contact,
          external: false,
        },
        {
          title: t('more.items.privacyPolicy.title'),
          description: t('more.items.privacyPolicy.description'),
          icon: <ScrollTextIcon className="size-4 shrink-0" />,
          href: Routes.PrivacyPolicy,
          external: false,
        },
        {
          title: t('more.items.termsOfService.title'),
          description: t('more.items.termsOfService.description'),
          icon: <ScrollTextIcon className="size-4 shrink-0" />,
          href: Routes.TermsOfService,
          external: false,
        },
      ],
    },
  ];
}
