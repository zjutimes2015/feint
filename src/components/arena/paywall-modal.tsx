'use client';

import { LocaleLink } from '@/i18n/navigation';

export interface PaywallInfo {
  code: string;
  message: string;
  required_tier: string;
  upgrade_url: string;
  limit?: number;
  used?: number;
}

const HEADLINES: Record<string, string> = {
  FIGHTER_LOCKED: '🔒 解锁全部 8 名传奇拳手',
  DAILY_LIMIT_REACHED: '⚡ 今日残局免费次数已用完',
  MATCH_LIMIT_REACHED: '🥊 今日免费排位场次已达上限',
  TIER_REQUIRED: '🎙️ 升级解锁 AI 毒舌解说 & 战术复盘',
};

export function PaywallModal({
  info,
  onClose,
}: {
  info: PaywallInfo | null;
  onClose: () => void;
}) {
  if (!info) return null;

  const title = HEADLINES[info.code] ?? '🏆 升级 Ringside 会员解锁完整体验';

  return (
    <div
      role="dialog"
      aria-modal="true"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 80,
        background: 'rgba(0, 0, 0, 0.82)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 460,
          background: '#111114',
          border: '3px solid #facc15',
          borderRadius: 16,
          padding: '24px 24px 20px',
          color: '#fafafa',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.65)',
          textAlign: 'left',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: 'inline-block',
            background: '#facc15',
            color: '#111',
            fontSize: 11,
            fontWeight: 900,
            padding: '3px 10px',
            borderRadius: 999,
            letterSpacing: 1,
            textTransform: 'uppercase',
          }}
        >
          {info.required_tier.toUpperCase()} PASS • $4.99/MO
        </div>

        <h3
          style={{
            marginTop: 12,
            marginBottom: 8,
            fontSize: 20,
            fontWeight: 900,
            color: '#fff',
          }}
        >
          {title}
        </h3>

        <p
          style={{
            fontSize: 13,
            color: '#d4d4d8',
            lineHeight: 1.5,
            margin: '0 0 14px',
          }}
        >
          {info.message}
        </p>

        <ul
          style={{
            margin: '0 0 18px',
            paddingLeft: 18,
            fontSize: 13,
            color: '#e4e4e7',
            lineHeight: 1.8,
          }}
        >
          <li>
            解锁全部 8 名拳手（含 VOLT / LA REINA / GOLIATH-7 / PROFESSOR）
          </li>
          <li>Daily Gauntlet 每日残局无限重打冲榜</li>
          <li>无限普通 / Ghost PvP 真人幽灵排位对战</li>
          <li>每局专属 AI 美漫播音员解说 + 关键回合战术复盘</li>
        </ul>

        <div
          style={{
            display: 'flex',
            gap: 10,
            justifyContent: 'flex-end',
            flexWrap: 'wrap',
          }}
        >
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: '10px 16px',
              borderRadius: 10,
              border: '1px solid #3f3f46',
              background: 'transparent',
              color: '#a1a1aa',
              fontSize: 13,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            先逛逛
          </button>
          <LocaleLink
            href={info.upgrade_url || '/tickets'}
            style={{
              padding: '10px 20px',
              borderRadius: 10,
              background: '#facc15',
              color: '#111',
              fontSize: 14,
              fontWeight: 900,
              textDecoration: 'none',
            }}
          >
            立即升级 Ringside →
          </LocaleLink>
        </div>
      </div>
    </div>
  );
}
