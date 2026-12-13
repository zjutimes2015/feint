'use client';

import { LoginWrapper } from '@/components/auth/login-wrapper';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useLocaleRouter } from '@/i18n/navigation';
import { authClient } from '@/lib/auth-client';
import { deviceId } from '@/lib/brawlverse/device';
import { Routes } from '@/routes';
import { CheckIcon, CrownIcon, SparklesIcon, ZapIcon } from 'lucide-react';
import { useLocale } from 'next-intl';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

export type UserRole = 'guest' | 'member' | 'vip';

export interface DailyQuotaUsage {
  date: string;
  coachRuns: number;
  danceRuns: number;
}

const QUOTA_STORAGE_KEY = 'feint_daily_quota_v1';

const QUOTA_LIMITS = {
  guest: { coach: 1, dance: 2 },
  member: { coach: 3, dance: 5 },
  vip: { coach: Number.POSITIVE_INFINITY, dance: Number.POSITIVE_INFINITY },
} as const;

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function detectNativeApp(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (
    window as unknown as {
      Capacitor?: { isNativePlatform?: () => boolean };
    }
  ).Capacitor;
  if (cap?.isNativePlatform?.()) return true;
  return /FeintNativeApp/i.test(navigator.userAgent || '');
}

interface MembershipContextValue {
  tier: string;
  role: UserRole;
  isVip: boolean;
  isSignedIn: boolean;
  isNativeApp: boolean;
  canManageBilling: boolean;
  loading: boolean;
  coachUsed: number;
  coachLimit: number;
  danceUsed: number;
  danceLimit: number;
  consumeCoachQuota: () => boolean;
  consumeDanceQuota: () => boolean;
  openUpgradeModal: (reason?: string) => void;
  refreshMembership: () => Promise<void>;
}

const MembershipContext = createContext<MembershipContextValue | null>(null);

export function useMembership(): MembershipContextValue {
  const ctx = useContext(MembershipContext);
  if (!ctx) {
    return {
      tier: 'free',
      role: 'guest',
      isVip: false,
      isSignedIn: false,
      isNativeApp: false,
      canManageBilling: false,
      loading: false,
      coachUsed: 0,
      coachLimit: 1,
      danceUsed: 0,
      danceLimit: 2,
      consumeCoachQuota: () => true,
      consumeDanceQuota: () => true,
      openUpgradeModal: () => {},
      refreshMembership: async () => {},
    };
  }
  return ctx;
}

export function MembershipProvider({ children }: { children: ReactNode }) {
  const locale = useLocale();
  const isZh = locale === 'zh';
  const router = useLocaleRouter();
  const { data: session } = authClient.useSession();
  const isSignedIn = Boolean(session?.user?.id);

  const [tier, setTier] = useState<string>('free');
  const [canManageBilling, setCanManageBilling] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isNativeApp, setIsNativeApp] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalReason, setModalReason] = useState<string>('');
  const [checkoutBusy, setCheckoutBusy] = useState<string>('');
  const [checkoutError, setCheckoutError] = useState<string>('');
  const [usage, setUsage] = useState<DailyQuotaUsage>({
    date: todayKey(),
    coachRuns: 0,
    danceRuns: 0,
  });

  useEffect(() => {
    setIsNativeApp(detectNativeApp());
    try {
      const raw = window.localStorage.getItem(QUOTA_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as DailyQuotaUsage;
        if (parsed.date === todayKey()) {
          setUsage(parsed);
        }
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const refreshMembership = useCallback(async () => {
    try {
      const did = deviceId();
      const res = await fetch(
        `/api/subscription?op=status&device_id=${encodeURIComponent(did)}`,
        { cache: 'no-store' }
      );
      if (!res.ok) return;
      const data = (await res.json()) as {
        entitlements?: { tier?: string };
        can_manage_billing?: boolean;
      };
      setTier(data.entitlements?.tier || 'free');
      setCanManageBilling(Boolean(data.can_manage_billing));
    } catch {
      // ignore transient network errors
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshMembership();
  }, [refreshMembership, session?.user?.id]);

  const isVip = tier !== 'free';
  const role: UserRole = isVip ? 'vip' : isSignedIn ? 'member' : 'guest';
  const coachLimit = QUOTA_LIMITS[role].coach;
  const danceLimit = QUOTA_LIMITS[role].dance;

  const persistUsage = useCallback((next: DailyQuotaUsage) => {
    setUsage(next);
    try {
      window.localStorage.setItem(QUOTA_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }, []);

  const openUpgradeModal = useCallback((reason?: string) => {
    setModalReason(reason || '');
    setCheckoutError('');
    setModalOpen(true);
  }, []);

  const consumeCoachQuota = useCallback(() => {
    if (role === 'vip') return true;
    const today = todayKey();
    const cur =
      usage.date === today
        ? usage
        : { date: today, coachRuns: 0, danceRuns: 0 };
    if (cur.coachRuns >= QUOTA_LIMITS[role].coach) {
      openUpgradeModal(
        role === 'guest'
          ? isZh
            ? '未登录访客每日免费体验 1 次 AI 拳击深度复盘已用完。一键免费登录立享每日 3 次！'
            : 'Guest limit reached (1 free AI Coach review/day). Sign in free for 3 daily reviews!'
          : isZh
            ? '今日 3 次免费 AI 拳击深度复盘已用完，升级 PRO VIP 立享无限次复盘与全部 8 大流派！'
            : 'Daily free limit reached (3/3). Upgrade to PRO VIP for unlimited AI Coach reviews!'
      );
      return false;
    }
    persistUsage({ ...cur, coachRuns: cur.coachRuns + 1 });
    return true;
  }, [isZh, openUpgradeModal, persistUsage, role, usage]);

  const consumeDanceQuota = useCallback(() => {
    if (role === 'vip') return true;
    const today = todayKey();
    const cur =
      usage.date === today
        ? usage
        : { date: today, coachRuns: 0, danceRuns: 0 };
    if (cur.danceRuns >= QUOTA_LIMITS[role].dance) {
      openUpgradeModal(
        role === 'guest'
          ? isZh
            ? '未登录访客每日免费 2 次 FEINT DANCE 已用完。免费登录立享每日 5 次！'
            : 'Guest limit reached (2 free Dance clips/day). Sign in free for 5/day!'
          : isZh
            ? '今日 5 次免费 FEINT DANCE 高光导出已用完，升级 PRO VIP 畅享无限次录制与全部皮肤！'
            : 'Daily free limit reached (5/5). Upgrade to PRO VIP for unlimited 9:16 Dance clips!'
      );
      return false;
    }
    persistUsage({ ...cur, danceRuns: cur.danceRuns + 1 });
    return true;
  }, [isZh, openUpgradeModal, persistUsage, role, usage]);

  async function startDodoCheckout(
    selectedTier: 'ringside' | 'booker' | 'annual'
  ) {
    setCheckoutBusy(selectedTier);
    setCheckoutError('');
    try {
      const r = await fetch('/api/subscription?op=checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tier: selectedTier,
          provider: 'dodo',
          device_id: deviceId(),
          success_url: `${window.location.origin}/${locale}/tickets?paid=1`,
        }),
      });
      const j = (await r.json().catch(() => ({}))) as {
        url?: string;
        error?: string;
      };
      if (!r.ok || !j.url) {
        setCheckoutError(
          j.error ||
            (isZh
              ? '创建 Dodo 收银台失败，请稍后重试'
              : 'Unable to start checkout')
        );
        return;
      }
      window.location.href = j.url;
    } catch {
      setCheckoutError(isZh ? '网络异常，请检查网络后重试' : 'Network error');
    } finally {
      setCheckoutBusy('');
    }
  }

  const value = useMemo<MembershipContextValue>(
    () => ({
      tier,
      role,
      isVip,
      isSignedIn,
      isNativeApp,
      canManageBilling,
      loading,
      coachUsed: usage.date === todayKey() ? usage.coachRuns : 0,
      coachLimit,
      danceUsed: usage.date === todayKey() ? usage.danceRuns : 0,
      danceLimit,
      consumeCoachQuota,
      consumeDanceQuota,
      openUpgradeModal,
      refreshMembership,
    }),
    [
      canManageBilling,
      coachLimit,
      consumeCoachQuota,
      consumeDanceQuota,
      danceLimit,
      isNativeApp,
      isSignedIn,
      isVip,
      loading,
      openUpgradeModal,
      refreshMembership,
      role,
      tier,
      usage,
    ]
  );

  const isGuestPrompt = role === 'guest';

  return (
    <MembershipContext.Provider value={value}>
      {children}

      {/* Global 3-Tier Entitlement & Dodo Checkout Upgrade Dialog */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-2xl border-amber-500/30 bg-slate-950 text-slate-50">
          <DialogHeader>
            <div className="mb-1 flex items-center gap-2">
              <span
                className={
                  isGuestPrompt
                    ? 'inline-flex items-center gap-1 rounded-full bg-sky-500/20 px-2.5 py-0.5 text-xs font-bold text-sky-300'
                    : 'inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-0.5 text-xs font-bold text-amber-300'
                }
              >
                {isGuestPrompt ? (
                  <>
                    <SparklesIcon className="size-3.5" />
                    {isZh ? '免费登录立享翻倍额度' : 'Sign In Free · 3x Quota'}
                  </>
                ) : (
                  <>
                    <CrownIcon className="size-3.5" />
                    {isZh ? 'FEINT PRO VIP 尊享权益' : 'FEINT PRO VIP'}
                  </>
                )}
              </span>
            </div>
            <DialogTitle className="text-xl font-black text-white">
              {isGuestPrompt
                ? isZh
                  ? '一键免费登录，解锁每日 3 次 AI 复盘 + 全球排位'
                  : 'Sign In Free to Unlock 3x Daily Training & Global Rankings'
                : isZh
                  ? '升级 FEINT PRO VIP · 无限 AI 私教与全流派解锁'
                  : 'Upgrade to FEINT PRO VIP · Unlimited AI Coaching'}
            </DialogTitle>
            <DialogDescription className="text-sm text-slate-300">
              {modalReason ||
                (isZh
                  ? '清晰透明的三级会员权益对比：访客体验 → 免费账号翻倍 → PRO VIP 无限特权。'
                  : 'Compare Guest, Free Member, and PRO VIP tiers — instant activation via Dodo Payments.')}
            </DialogDescription>
          </DialogHeader>

          {/* 3-Tier Comparison Table */}
          <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-xs">
            <div className="rounded-lg border border-slate-800 bg-slate-950/80 p-3">
              <div className="font-bold text-slate-400">
                {isZh ? '1. 未登录访客' : '1. Guest'}
              </div>
              <div className="mt-1 text-base font-black text-white">$0</div>
              <ul className="mt-2 space-y-1.5 text-slate-300">
                <li>• {isZh ? 'AI 复盘：1 次/天' : '1 AI review/day'}</li>
                <li>• {isZh ? 'DANCE：2 次/天' : '2 Dance clips/day'}</li>
                <li>• {isZh ? '4 位基础拳手' : '4 Base Fighters'}</li>
                <li className="text-slate-500">
                  ✕ {isZh ? '无全球排位存档' : 'No cloud rank'}
                </li>
              </ul>
            </div>

            <div className="rounded-lg border border-sky-500/40 bg-sky-950/30 p-3">
              <div className="font-bold text-sky-300">
                {isZh ? '2. 免费登录会员' : '2. Free Member'}
              </div>
              <div className="mt-1 text-base font-black text-white">
                {isZh ? '免费注册' : 'Free'}
              </div>
              <ul className="mt-2 space-y-1.5 text-slate-200">
                <li className="flex items-center gap-1">
                  <CheckIcon className="size-3 text-sky-400 shrink-0" />
                  {isZh ? 'AI 复盘：3 次/天' : '3 AI reviews/day'}
                </li>
                <li className="flex items-center gap-1">
                  <CheckIcon className="size-3 text-sky-400 shrink-0" />
                  {isZh ? 'DANCE：5 次/天' : '5 Dance clips/day'}
                </li>
                <li className="flex items-center gap-1">
                  <CheckIcon className="size-3 text-sky-400 shrink-0" />
                  {isZh ? '全球 Top 50 上榜' : 'Global Top 50'}
                </li>
                <li className="flex items-center gap-1">
                  <CheckIcon className="size-3 text-sky-400 shrink-0" />
                  {isZh ? '云端进度同步' : 'Cloud progress'}
                </li>
              </ul>
            </div>

            <div className="rounded-lg border border-amber-400/60 bg-gradient-to-b from-amber-500/15 to-slate-950 p-3">
              <div className="flex items-center gap-1 font-black text-amber-300">
                <CrownIcon className="size-3.5" />
                {isZh ? '3. PRO VIP 会员' : '3. PRO VIP'}
              </div>
              <div className="mt-1 text-base font-black text-amber-300">
                $4.99
                <span className="text-xs font-normal text-slate-300">/mo</span>
              </div>
              <ul className="mt-2 space-y-1.5 text-amber-50">
                <li className="flex items-center gap-1">
                  <ZapIcon className="size-3 text-amber-400 shrink-0" />
                  {isZh ? 'AI 复盘：∞ 无限次' : '∞ AI Coach'}
                </li>
                <li className="flex items-center gap-1">
                  <ZapIcon className="size-3 text-amber-400 shrink-0" />
                  {isZh ? 'DANCE：∞ 高光导出' : '∞ 9:16 Dance'}
                </li>
                <li className="flex items-center gap-1">
                  <CheckIcon className="size-3 text-amber-400 shrink-0" />
                  {isZh ? '全部 8 大传奇流派' : 'All 8 Legends'}
                </li>
                <li className="flex items-center gap-1">
                  <CheckIcon className="size-3 text-amber-400 shrink-0" />
                  {isZh ? '专属皇冠身份徽章' : 'PRO VIP Badge'}
                </li>
              </ul>
            </div>
          </div>

          {checkoutError && (
            <p className="rounded-md bg-red-500/15 px-3 py-2 text-xs text-red-300">
              {checkoutError}
            </p>
          )}

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            {isGuestPrompt && (
              <LoginWrapper mode="modal" asChild>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg bg-sky-500 px-4 py-2 text-sm font-black text-slate-950 hover:bg-sky-400 cursor-pointer"
                >
                  {isZh
                    ? '🚀 一键免费登录（立享 3 次/天）'
                    : 'Sign In Free Now'}
                </button>
              </LoginWrapper>
            )}

            {!isNativeApp && !isVip && (
              <>
                <button
                  type="button"
                  disabled={Boolean(checkoutBusy)}
                  onClick={() => void startDodoCheckout('ringside')}
                  className="rounded-lg bg-gradient-to-r from-amber-400 to-orange-500 px-4 py-2 text-sm font-black text-slate-950 hover:brightness-110 disabled:opacity-60 cursor-pointer"
                >
                  {checkoutBusy === 'ringside'
                    ? isZh
                      ? '跳转 Dodo 收银台…'
                      : 'Opening Checkout…'
                    : isZh
                      ? '👑 开通 Ringside VIP ($4.99/月)'
                      : 'Upgrade Ringside ($4.99/mo)'}
                </button>
                <button
                  type="button"
                  disabled={Boolean(checkoutBusy)}
                  onClick={() => void startDodoCheckout('booker')}
                  className="rounded-lg border border-amber-400/50 bg-slate-900 px-3 py-2 text-xs font-bold text-amber-200 hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
                >
                  {checkoutBusy === 'booker'
                    ? '...'
                    : isZh
                      ? 'Booker ($14.99/月)'
                      : 'Booker ($14.99/mo)'}
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => {
                setModalOpen(false);
                router.push(Routes.Tickets);
              }}
              className="rounded-lg border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-900 cursor-pointer"
            >
              {isZh ? '查看全部 4 档套餐 →' : 'View All Plans →'}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </MembershipContext.Provider>
  );
}
