'use client';

import type { MatchCommentary } from '@/lib/arena/commentary';
import { useCallback, useState } from 'react';
import type { PaywallInfo } from './paywall-modal';

interface PostMatchPanelsProps {
  matchId: string;
  deviceId: string;
  challengeCode?: string;
  onPaywall: (info: PaywallInfo) => void;
}

export function PostMatchPanels({
  matchId,
  deviceId,
  challengeCode,
  onPaywall,
}: PostMatchPanelsProps) {
  const [loadingCommentary, setLoadingCommentary] = useState(false);
  const [commentary, setCommentary] = useState<MatchCommentary | null>(null);
  const [provider, setProvider] = useState('');
  const [commentaryErr, setCommentaryErr] = useState('');
  const [loadingPoster, setLoadingPoster] = useState(false);
  const [posterUrl, setPosterUrl] = useState('');
  const [posterErr, setPosterErr] = useState('');
  const [ogCopied, setOgCopied] = useState(false);

  const ogPath = challengeCode
    ? `/api/og/challenge/${encodeURIComponent(challengeCode)}`
    : `/api/og/match/${encodeURIComponent(matchId)}`;

  const fetchCommentary = useCallback(async () => {
    setLoadingCommentary(true);
    setCommentaryErr('');
    try {
      const res = await fetch('/api/arena/commentary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ match_id: matchId, device_id: deviceId }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        code?: string;
        required_tier?: string;
        upgrade_url?: string;
        provider?: string;
        commentary?: MatchCommentary;
      };
      if (res.status === 403 && data.code) {
        onPaywall({
          code: data.code,
          message: data.error || 'Upgrade to unlock AI commentary.',
          required_tier: data.required_tier || 'ringside',
          upgrade_url: data.upgrade_url || '/tickets',
        });
        return;
      }
      if (!res.ok || !data.commentary) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }
      setCommentary(data.commentary);
      setProvider(data.provider || 'tactical-engine');
    } catch (e) {
      setCommentaryErr(e instanceof Error ? e.message : '加载失败');
    } finally {
      setLoadingCommentary(false);
    }
  }, [matchId, deviceId, onPaywall]);

  const generateKoPoster = useCallback(async () => {
    setLoadingPoster(true);
    setPosterErr('');
    try {
      const res = await fetch('/api/arena/ko-poster', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ match_id: matchId, device_id: deviceId }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        code?: string;
        required_tier?: string;
        upgrade_url?: string;
        image_url?: string;
      };
      if (res.status === 403 && data.code) {
        onPaywall({
          code: data.code,
          message: data.error || 'Upgrade to unlock AI KO comic posters.',
          required_tier: data.required_tier || 'ringside',
          upgrade_url: data.upgrade_url || '/tickets',
        });
        return;
      }
      if (!res.ok || !data.image_url) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }
      setPosterUrl(data.image_url);
    } catch (e) {
      setPosterErr(e instanceof Error ? e.message : '生成失败');
    } finally {
      setLoadingPoster(false);
    }
  }, [matchId, deviceId, onPaywall]);

  const copyOgLink = useCallback(async () => {
    const url =
      typeof window !== 'undefined'
        ? `${window.location.origin}${ogPath}`
        : `https://www.feint.tv${ogPath}`;
    try {
      await navigator.clipboard.writeText(url);
      setOgCopied(true);
      window.setTimeout(() => setOgCopied(false), 2400);
    } catch {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  }, [ogPath]);

  return (
    <div
      style={{
        marginTop: 18,
        display: 'flex',
        flexDirection: 'column',
        gap: 14,
        textAlign: 'left',
      }}
    >
      {/* 1. AI 赛后解说 & 战术复盘 */}
      <div
        style={{
          background: '#141418',
          border: '1px solid #2e2e36',
          borderRadius: 12,
          padding: 14,
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ fontSize: 13, fontWeight: 800, color: '#facc15' }}>
            🎙️ AI 赛后解说 & 战术复盘
          </div>
          {!commentary && (
            <button
              type="button"
              disabled={loadingCommentary}
              onClick={fetchCommentary}
              style={{
                padding: '7px 14px',
                borderRadius: 8,
                border: 'none',
                background: '#facc15',
                color: '#111',
                fontSize: 12,
                fontWeight: 900,
                cursor: loadingCommentary ? 'wait' : 'pointer',
              }}
            >
              {loadingCommentary ? '生成中…' : '一键生成赛后复盘'}
            </button>
          )}
        </div>

        {commentaryErr && (
          <div style={{ marginTop: 8, fontSize: 12, color: '#f87171' }}>
            {commentaryErr}
          </div>
        )}

        {commentary && (
          <div
            style={{
              marginTop: 12,
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div style={{ fontSize: 15, fontWeight: 900, color: '#fff' }}>
              {commentary.headline}
            </div>
            {commentary.announcer_lines.map((line, i) => (
              <div
                key={`${i}-${line.slice(0, 12)}`}
                style={{ fontSize: 12, color: '#d4d4d8', lineHeight: 1.5 }}
              >
                • {line}
              </div>
            ))}
            {commentary.turning_point && (
              <div
                style={{
                  marginTop: 4,
                  padding: '8px 10px',
                  borderRadius: 8,
                  background: '#1e1b10',
                  borderLeft: '3px solid #facc15',
                  fontSize: 12,
                  color: '#fde68a',
                }}
              >
                🔥 转折点（R{commentary.turning_point.round}）：
                {commentary.turning_point.summary}
              </div>
            )}
            <div
              style={{
                padding: '8px 10px',
                borderRadius: 8,
                background: '#101d16',
                borderLeft: '3px solid #22c55e',
                fontSize: 12,
                color: '#bbf7d0',
              }}
            >
              💡 战术建议：{commentary.tactical_tip}
            </div>
            <div style={{ fontSize: 11, color: '#71717a' }}>
              佯攻读穿 {commentary.stats.feints_landed} 次 · 单回合最高伤{' '}
              {commentary.stats.biggest_hit} · 体力失误{' '}
              {commentary.stats.stamina_whiffs} 次 · Engine: {provider}
            </div>
          </div>
        )}
      </div>

      {/* 2. 动态美漫战报 OG 分享卡 */}
      <div
        style={{
          background: '#141418',
          border: '1px solid #2e2e36',
          borderRadius: 12,
          padding: 14,
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ fontSize: 13, fontWeight: 800, color: '#fff' }}>
            🖼️ 美漫战报海报（自带动态 OG 预览图）
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <button
              type="button"
              onClick={copyOgLink}
              style={{
                padding: '7px 14px',
                borderRadius: 8,
                border: '1px solid #facc15',
                background: 'transparent',
                color: '#facc15',
                fontSize: 12,
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              {ogCopied ? '已复制链接 ✓' : '一键复制战报图链接'}
            </button>
            <a
              href={ogPath}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                fontSize: 12,
                color: '#a1a1aa',
                textDecoration: 'underline',
              }}
            >
              预览大图
            </a>
          </div>
        </div>
      </div>

      {/* 3. Replicate AI KO 美漫封面 */}
      <div
        style={{
          background: '#141418',
          border: '1px solid #2e2e36',
          borderRadius: 12,
          padding: 14,
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ fontSize: 13, fontWeight: 800, color: '#f87171' }}>
            🎨 Replicate AI KO 美漫封面
          </div>
          {!posterUrl && (
            <button
              type="button"
              disabled={loadingPoster}
              onClick={generateKoPoster}
              style={{
                padding: '7px 14px',
                borderRadius: 8,
                border: 'none',
                background: '#ef4444',
                color: '#fff',
                fontSize: 12,
                fontWeight: 900,
                cursor: loadingPoster ? 'wait' : 'pointer',
              }}
            >
              {loadingPoster ? '绘制中…' : '一键生成 KO 漫画封面'}
            </button>
          )}
        </div>
        {posterErr && (
          <div style={{ marginTop: 8, fontSize: 12, color: '#f87171' }}>
            {posterErr}
          </div>
        )}
        {posterUrl && (
          <div style={{ marginTop: 10 }}>
            <img
              src={posterUrl}
              alt="AI KO Comic Poster"
              style={{
                width: '100%',
                borderRadius: 10,
                border: '2px solid #ef4444',
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
