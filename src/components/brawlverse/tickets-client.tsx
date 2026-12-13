'use client';

import { deviceId } from '@/lib/brawlverse/device';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

function detectNativeCapacitorApp(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (
    window as unknown as {
      Capacitor?: { isNativePlatform?: () => boolean };
    }
  ).Capacitor;
  if (cap?.isNativePlatform?.()) return true;
  return /FeintNativeApp/i.test(navigator.userAgent || '');
}

export default function TicketsClient() {
  const t = useTranslations('Brawlverse.tickets');
  const locale = useLocale();
  const isZh = locale === 'zh';
  const [isNativeApp, setIsNativeApp] = useState(false);
  const [currentTier, setCurrentTier] = useState('free');
  const [canManageBilling, setCanManageBilling] = useState(false);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState('');
  const [perks, setPerks] = useState<
    Record<string, { vote_weight: number; early_access: boolean }>
  >({});

  useEffect(() => {
    setIsNativeApp(detectNativeCapacitorApp());
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/subscription?op=tiers', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (cancelled || !j?.tiers) return;
        const map: Record<
          string,
          { vote_weight: number; early_access: boolean }
        > = {};
        for (const x of j.tiers) map[x.name] = x.perks;
        setPerks(map);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const tiers = t.raw('tiers') as {
    id: string;
    name: string;
    price: number;
    tagline: string;
    perks: string[];
  }[];
  const tierLabels = t.raw('tierLabels') as Record<string, string>;

  useEffect(() => {
    let cancelled = false;
    const fetchStatus = async () => {
      try {
        const r = await fetch(
          `/api/subscription?op=status&device_id=${encodeURIComponent(deviceId())}`
        );
        const j = (await r.json()) as {
          entitlements?: { tier?: string };
          can_manage_billing?: boolean;
        };
        return {
          tier: j.entitlements?.tier || 'free',
          canManage: Boolean(j.can_manage_billing),
        };
      } catch {
        return { tier: 'free', canManage: false };
      }
    };
    (async () => {
      const paid = new URLSearchParams(window.location.search).get('paid');
      const delays = paid ? [0, 1500, 3000, 6000] : [0];
      let status = { tier: 'free', canManage: false };
      for (const d of delays) {
        if (d) await new Promise((res) => setTimeout(res, d));
        if (cancelled) return;
        status = await fetchStatus();
        if (status.tier !== 'free' || !paid) break;
      }
      if (!cancelled) {
        setCurrentTier(status.tier);
        setCanManageBilling(status.canManage);
      }
      if (paid) setMsg(t('paidDone'));
    })();
    return () => {
      cancelled = true;
    };
  }, [t]);

  async function buy(id: string) {
    setBusy(id);
    setMsg('');
    try {
      const r = await fetch('/api/subscription?op=checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tier: id,
          provider: 'dodo',
          device_id: deviceId(),
          success_url: `${window.location.origin}/${locale}/tickets?paid=1`,
        }),
      });
      const j = (await r.json().catch(() => ({}))) as {
        url?: string;
        error?: string;
      };
      if (r.status === 501) {
        setMsg(t('notConfigured'));
        return;
      }
      if (!r.ok || !j.url) {
        setMsg(j.error || t('checkoutFailed'));
        return;
      }
      window.location.href = j.url;
    } catch {
      setMsg(t('networkErr'));
    } finally {
      setBusy('');
    }
  }

  async function openPortal() {
    setBusy('portal');
    setMsg('');
    try {
      const r = await fetch('/api/subscription?op=portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          device_id: deviceId(),
          return_url: `${window.location.origin}/tickets`,
        }),
      });
      const j = (await r.json().catch(() => ({}))) as {
        url?: string;
        error?: string;
      };
      if (!r.ok || !j.url) {
        setMsg(j.error || t('checkoutFailed'));
        return;
      }
      window.location.href = j.url;
    } catch {
      setMsg(t('networkErr'));
    } finally {
      setBusy('');
    }
  }

  return (
    <section className="brawl-section">
      <div
        className="brawl-row"
        style={{ justifyContent: 'center', marginBottom: 24, gap: 14 }}
      >
        <p className="brawl-sub" style={{ margin: 0 }}>
          {t('currentTier')}: <b>{tierLabels[currentTier] || currentTier}</b>
        </p>
        {!isNativeApp && (
          <span className="brawl-tag" style={{ marginLeft: 0 }}>
            Secured by Dodo Payments
          </span>
        )}
        {!isNativeApp && canManageBilling && (
          <button
            type="button"
            className="brawl-btn brawl-btn--ghost"
            disabled={busy === 'portal'}
            onClick={() => void openPortal()}
          >
            {busy === 'portal' ? t('opening') : t('manageBilling')}
          </button>
        )}
      </div>

      {isNativeApp && (
        <div
          className="brawl-panel"
          style={{
            maxWidth: 860,
            margin: '0 auto 24px',
            borderColor: '#10b981',
            textAlign: 'center',
            padding: 16,
          }}
        >
          <div style={{ fontSize: 14, fontWeight: 800, color: '#34d399' }}>
            📱{' '}
            {isZh
              ? '移动 App 免费畅练模式 · 账号权益自动云端同步'
              : 'Mobile App Mode · Free Training & Cloud Membership Sync'}
          </div>
          <p style={{ fontSize: 13, color: '#cbd5e1', margin: '6px 0 0' }}>
            {isZh
              ? '所有基础 AI 摄像头课程、8 大流派与 1v1 实时拳台均可免费体验；已开通会员登录账号后自动同步权益。应用内原生订阅（Google Play Billing）即将开放。'
              : 'All core AI camera drills, 8 boxing styles, and 1v1 Ring bouts are free to play. Existing members sync automatically upon sign-in. Native in-app subscriptions coming soon.'}
          </p>
        </div>
      )}
      <div className="brawl-cards">
        {tiers.map((tier) => {
          const active = currentTier === tier.id;
          const yearly = tier.id === 'annual';
          const price = yearly
            ? `$${tier.price.toFixed(2)}/yr`
            : `$${tier.price.toFixed(2)}/mo`;
          return (
            <div
              className={`brawl-card${active ? ' brawl-card--gold' : ''}`}
              key={tier.id}
            >
              <div
                style={{
                  fontSize: 30,
                  fontWeight: 800,
                  color: active ? '#10b981' : '#f59e0b',
                  marginBottom: 8,
                }}
              >
                {active ? t('yourPass') : price}
              </div>
              <h3>{tier.name}</h3>
              <p className="brawl-style">{tier.tagline}</p>
              <p className="brawl-bio">
                {tier.perks.map((p) => (
                  <span key={p}>
                    ✓ {p}
                    <br />
                  </span>
                ))}
              </p>
              <p style={{ fontSize: 12, color: '#94a3b8', marginTop: 8 }}>
                {t('voteWeight')}:{' '}
                {tier.id === 'ringside'
                  ? '30/mo'
                  : tier.id === 'booker'
                    ? '100/mo'
                    : '300/mo'}{' '}
                · {t('earlyAccess')} ✓
              </p>
              <div className="brawl-gap" />
              {!isNativeApp ? (
                <button
                  type="button"
                  className="brawl-btn"
                  style={{ width: '100%' }}
                  disabled={busy === tier.id || active}
                  onClick={() => void buy(tier.id)}
                >
                  {active
                    ? t('active')
                    : busy === tier.id
                      ? t('opening')
                      : t('getPass')}
                </button>
              ) : (
                <button
                  type="button"
                  className="brawl-btn brawl-btn--ghost"
                  style={{ width: '100%' }}
                  disabled
                >
                  {active
                    ? t('active')
                    : isZh
                      ? 'Google Play 内购即将开放'
                      : 'In-App Purchase Coming Soon'}
                </button>
              )}
            </div>
          );
        })}
      </div>
      <p className="brawl-note" style={{ textAlign: 'center', marginTop: 20 }}>
        {msg || t('legalNote')}
      </p>
    </section>
  );
}
