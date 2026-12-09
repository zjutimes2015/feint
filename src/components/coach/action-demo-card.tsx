'use client';

import { resolveComboActions } from '@/lib/coach/action-bridge';
import { useEffect, useState } from 'react';

interface ActionDemoCardProps {
  comboCode: string;
  isZh: boolean;
}

export default function ActionDemoCard({
  comboCode,
  isZh,
}: ActionDemoCardProps) {
  const steps = resolveComboActions(comboCode);
  const [stepIdx, setStepIdx] = useState(0);
  const [useFallbackVideo, setUseFallbackVideo] = useState(false);

  // Reset active step & video source when combo changes
  useEffect(() => {
    setStepIdx(0);
    setUseFallbackVideo(false);
  }, [comboCode]);

  // Cycle highlight across combo steps smoothly so beginners see the sequence rhythm
  useEffect(() => {
    if (steps.length <= 1) return;
    const id = window.setInterval(() => {
      setStepIdx((prev) => (prev + 1) % steps.length);
    }, 2200);
    return () => window.clearInterval(id);
  }, [steps.length]);

  const active = steps[stepIdx % steps.length] ?? steps[0];
  const videoSrc = useFallbackVideo
    ? active.fallbackVideoPath
    : active.videoPath;

  return (
    <div
      style={{
        background: '#0b1220',
        border: `1px solid ${active.accent}66`,
        borderRadius: 12,
        padding: 14,
        marginBottom: 16,
        textAlign: 'left',
      }}
    >
      {/* Top Row: Mixamo Action Sequence Pills */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 8,
          marginBottom: 12,
        }}
      >
        <span
          style={{
            fontSize: 11,
            fontWeight: 800,
            letterSpacing: 1,
            color: active.accent,
            textTransform: 'uppercase',
          }}
        >
          🎬 {isZh ? '动作库标准拆解示范' : '3D ACTION LIBRARY BREAKDOWN'} ·{' '}
          {active.clipId}
        </span>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {steps.map((st, idx) => {
            const on = idx === stepIdx % steps.length;
            return (
              <button
                key={`${st.clipId}-${idx}`}
                type="button"
                onClick={() => {
                  setStepIdx(idx);
                  setUseFallbackVideo(false);
                }}
                style={{
                  padding: '3px 9px',
                  borderRadius: 999,
                  fontSize: 11,
                  fontWeight: 800,
                  cursor: 'pointer',
                  background: on ? st.accent : '#1e293b',
                  color: on ? '#090d16' : '#cbd5e1',
                  border: `1px solid ${on ? st.accent : '#334155'}`,
                }}
              >
                {idx + 1}. {isZh ? st.zhLabel : st.enLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split: Looping Demo Video + Golden Biomechanics Target */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(160px, 220px) 1fr',
          gap: 14,
          alignItems: 'center',
        }}
      >
        <div
          style={{
            position: 'relative',
            borderRadius: 10,
            overflow: 'hidden',
            aspectRatio: '16 / 10',
            background: '#050810',
            border: `1px solid ${active.accent}55`,
          }}
        >
          <video
            key={videoSrc}
            src={videoSrc}
            autoPlay
            loop
            muted
            playsInline
            onError={() => {
              if (!useFallbackVideo) setUseFallbackVideo(true);
            }}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
            }}
          />
          <span
            style={{
              position: 'absolute',
              bottom: 6,
              left: 6,
              padding: '2px 7px',
              borderRadius: 4,
              background: 'rgba(9, 13, 22, 0.85)',
              color: active.accent,
              fontSize: 10,
              fontWeight: 800,
            }}
          >
            {active.code}
          </span>
        </div>

        <div>
          <div
            style={{
              fontSize: 16,
              fontWeight: 900,
              color: '#f8fafc',
              marginBottom: 4,
            }}
          >
            {isZh ? active.zhLabel : active.enLabel}
          </div>
          <div
            style={{
              display: 'inline-block',
              padding: '3px 9px',
              borderRadius: 6,
              background: 'rgba(16, 185, 129, 0.14)',
              border: '1px solid #10b981',
              color: '#34d399',
              fontSize: 12,
              fontWeight: 800,
              marginBottom: 6,
            }}
          >
            📐 {isZh ? '黄金生物力学标准：' : 'Golden Angle Target: '}
            {isZh ? active.angleMetricZh : active.angleMetricEn}
          </div>
          <p style={{ fontSize: 13, color: '#cbd5e1', margin: 0 }}>
            {isZh ? active.zhCue : active.enCue}
          </p>
        </div>
      </div>
    </div>
  );
}
