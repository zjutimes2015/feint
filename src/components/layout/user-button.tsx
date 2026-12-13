'use client';

import { useMembership } from '@/components/brawlverse/membership-provider';
import { UserAvatar } from '@/components/layout/user-avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useAvatarLinks } from '@/config/avatar-config';
import { useLocaleRouter } from '@/i18n/navigation';
import { authClient } from '@/lib/auth-client';
import { Routes } from '@/routes';
import type { User } from 'better-auth';
import { CrownIcon, LogOutIcon } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';

interface UserButtonProps {
  user: User;
}

export function UserButton({ user }: UserButtonProps) {
  const t = useTranslations();
  const locale = useLocale();
  const isZh = locale === 'zh';
  const { isVip, tier, isNativeApp, openUpgradeModal } = useMembership();
  const avatarLinks = useAvatarLinks();
  const localeRouter = useLocaleRouter();
  const [open, setOpen] = useState(false);
  const handleSignOut = async () => {
    await authClient.signOut({
      fetchOptions: {
        onSuccess: () => {
          // TanStack Query automatically handles cache invalidation on sign out
          localeRouter.replace('/');
        },
        onError: (error) => {
          console.error('sign out error:', error);
          toast.error(t('Common.logoutFailed'));
        },
      },
    });
  };

  // Desktop View, use DropdownMenu
  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger className="relative cursor-pointer">
        <UserAvatar
          name={user.name}
          image={user.image}
          className={
            isVip
              ? 'size-8 border-2 border-amber-400 ring-2 ring-amber-400/40'
              : 'size-8 border'
          }
        />
        {isVip && (
          <span
            aria-hidden="true"
            className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-amber-400 text-[10px] text-slate-950 shadow"
          >
            <CrownIcon className="size-2.5" />
          </span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        {/* show user name, email and VIP identity card */}
        <div className="flex items-center gap-2 p-2">
          <div className="flex flex-col space-y-1 leading-none">
            <p className="font-medium">{user.name}</p>
            <p className="truncate text-sm text-muted-foreground">
              {user.email}
            </p>
          </div>
        </div>
        {!isNativeApp && (
          <div className="px-2 pb-2">
            {isVip ? (
              <div className="flex items-center justify-between rounded-lg border border-amber-400/50 bg-gradient-to-r from-slate-900 to-amber-950/80 px-2.5 py-1.5 text-xs font-bold text-amber-300">
                <span className="inline-flex items-center gap-1">
                  <CrownIcon className="size-3.5 text-amber-400" />
                  {isZh ? '尊贵 PRO VIP 会员' : 'PRO VIP Member'}
                </span>
                <span className="uppercase">{tier}</span>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  openUpgradeModal();
                }}
                className="flex w-full items-center justify-between rounded-lg bg-gradient-to-r from-amber-400 to-orange-500 px-2.5 py-1.5 text-xs font-black text-slate-950 hover:brightness-110 cursor-pointer"
              >
                <span className="inline-flex items-center gap-1">
                  <CrownIcon className="size-3.5" />
                  {isZh ? '免费会员 · 升级 PRO VIP' : 'Upgrade to PRO VIP'}
                </span>
                <span>→</span>
              </button>
            )}
          </div>
        )}
        <DropdownMenuSeparator />

        {avatarLinks.map((item) => (
          <DropdownMenuItem
            key={item.title}
            onClick={() => {
              if (item.href) {
                localeRouter.push(item.href);
              }
            }}
          >
            {item.icon ? item.icon : null}
            {item.title}
          </DropdownMenuItem>
        ))}

        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={async (event) => {
            event.preventDefault();
            setOpen(false);
            handleSignOut();
          }}
        >
          <LogOutIcon className="size-4" />
          {t('Common.logout')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
