'use client';

import { LocaleLink } from '@/i18n/navigation';
import { Routes } from '@/routes';
import { useState } from 'react';

interface VideoSlotProps {
  /** Optional drop-in clip; undefined when the file is not shipped in `public/videos`. */
  src?: string;
  fallbackVideoSrc?: string;
  poster: string;
  aspectRatio?: string;
  fallbackOverlay: React.ReactNode;
}

/**
 * Resolve a drop-in video path against the assets that really exist, so a slot
 * never requests a missing MP4.
 */
function pickVideoSrc(
  candidate: string,
  availableVideos: string[]
): string | undefined {
  return availableVideos.includes(candidate) ? candidate : undefined;
}

/**
 * Drop-in HTML5 Video Player:
 * - Automatically plays muted looping HD MP4 when the user drops a custom file into `public/videos/`.
 * - Falls back automatically to built-in real boxing MP4 clips in `public/brawlverse/` so the site
 *   has live moving boxing video immediately, and finally to the comic poster if offline.
 * - When neither source is available the video layer is not rendered at all and the
 *   poster stands in on its own.
 */
function SmartVideoSlot({
  src,
  fallbackVideoSrc,
  poster,
  aspectRatio = '16 / 9',
  fallbackOverlay,
}: VideoSlotProps) {
  const [activeSrc, setActiveSrc] = useState<string | undefined>(
    src ?? fallbackVideoSrc
  );
  const [videoReady, setVideoReady] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const posterOnly = !activeSrc || videoFailed;

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        aspectRatio,
        borderRadius: 14,
        overflow: 'hidden',
        background: '#090d16',
        border: '1px solid rgba(249, 115, 22, 0.35)',
        boxShadow: '0 20px 50px rgba(0,0,0,0.65)',
      }}
    >
      {/* Background comic poster fallback */}
      <img
        src={poster}
        alt="FEINT Boxing Preview"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          objectPosition: 'top center',
          opacity: videoReady ? 0 : posterOnly ? 0.5 : 0.34,
          filter: 'contrast(1.12) saturate(1.1)',
          transition: 'opacity 0.4s ease',
        }}
      />

      {/* Drop-in MP4 video layer with built-in real video fallback */}
      {!posterOnly && activeSrc && (
        <video
          key={activeSrc}
          src={activeSrc}
          autoPlay
          loop
          muted
          playsInline
          onCanPlay={() => setVideoReady(true)}
          onError={() => {
            const nextSrc =
              fallbackVideoSrc && fallbackVideoSrc !== activeSrc
                ? fallbackVideoSrc
                : undefined;
            if (nextSrc) {
              setVideoReady(false);
              setActiveSrc(nextSrc);
            } else {
              setVideoFailed(true);
            }
          }}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            opacity: videoReady ? 1 : 0,
            transition: 'opacity 0.4s ease',
          }}
        />
      )}

      {/* Dark brutalist gradient vignette */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'linear-gradient(180deg, rgba(9,13,22,0.35) 0%, rgba(9,13,22,0.78) 100%)',
          pointerEvents: 'none',
        }}
      />

      {/* Live HUD / Interactive Overlay */}
      <div
        style={{
          position: 'relative',
          zIndex: 2,
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: 18,
        }}
      >
        {fallbackOverlay}
      </div>
    </div>
  );
}

interface JourneyStage {
  id: string;
  step: string;
  elo: string;
  belt: string;
  videoSrc: string;
  poster: string;
  accent: string;
  en: {
    tab: string;
    title: string;
    desc: string;
    hudTop: string;
    hudMain: string;
    hudSub: string;
  };
  zh: {
    tab: string;
    title: string;
    desc: string;
    hudTop: string;
    hudMain: string;
    hudSub: string;
  };
}

const JOURNEY_STAGES: JourneyStage[] = [
  {
    id: 'stage-1',
    step: 'STAGE 01 · DAY 1',
    elo: '0 → 1000 Elo',
    belt: '🥊 Novice',
    videoSrc: '/videos/stage-1-novice.mp4',
    poster: '/brawlverse/assets/legends/kodiak-peekaboo.jpg',
    accent: '#ef4444',
    en: {
      tab: '01 · Day 1 Novice',
      title: 'Zero Experience → Real High-Guard & Hip Pivot',
      desc: 'Open your webcam in the browser. MediaPipe Pose locks your skeleton in 3 seconds and corrects dropped hands in real time — 100% locally with zero video upload.',
      hudTop: '📷 AI POSE LOCKED · 30 FPS · ON-DEVICE',
      hudMain: 'GUARD 94% · HIP PIVOT ✓',
      hudSub: 'Live voice cue: "Snap that left jab back to your cheekbone!"',
    },
    zh: {
      tab: '01 · Day 1 菜鸟起步',
      title: '0 基础开练 → 纠正掉手与转髋发力',
      desc: '打开电脑或手机浏览器摄像头，3 秒锁定人体骨架。出拳掉手立刻红框语音提醒，100% 本地运算绝不上传视频。',
      hudTop: '📷 AI 姿态已锁定 · 30 FPS · 本地隐私',
      hudMain: '高位护头 94% · 转髋发力 ✓',
      hudSub: '实时语音纠错：“打完刺拳立刻贴回颧骨，保护下巴！”',
    },
  },
  {
    id: 'stage-2',
    step: 'STAGE 02 · DAY 7',
    elo: '1200 Elo',
    belt: '🥈 Regional Contender',
    videoSrc: '/videos/stage-2-styles.mp4',
    poster: '/brawlverse/assets/legends/crimson-mulan.jpg',
    accent: '#f97316',
    en: {
      tab: '02 · Master 8 Styles',
      title: 'Train 8 Championship Men’s & Women’s Styles',
      desc: 'Master Peek-a-Boo bob-and-weave (DUCK-3-6), Philly Shell pull counters, Lomachenko 90° angles, and Zhang Weili’s relentless pressure combinations.',
      hudTop: '🔥 STYLE MASTERY · 8 ARCHETYPES',
      hudMain: 'COMBO: DUCK → 3 → 6 (PERFECT)',
      hudSub: 'Unlocked Medal: 💨 Untouchable (5+ Clean Dodges)',
    },
    zh: {
      tab: '02 · 掌握 8 大流派',
      title: '系统精修 8 位世界级男女拳王技术流派',
      desc: '从泰森窥视摇闪（DUCK-3-6）、梅威瑟提肩防守、洛马 90° 切角，到张伟丽红莲压迫连击与凯蒂·泰勒高频组合拳。',
      hudTop: '🔥 流派精修 · 6 男 2 女 8 大体系',
      hudMain: '连招达标：下潜 → 击腹勾拳 → 上勾拳',
      hudSub: '解锁永久勋章：💨 幽灵闪避（单场 5+ 次完美闪避）',
    },
  },
  {
    id: 'stage-3',
    step: 'STAGE 03 · LIVE RING',
    elo: '1600 Elo',
    belt: '🏅 Continental Belt',
    videoSrc: '/videos/stage-3-ring.mp4',
    poster: '/brawlverse/assets/legends/vanguard-counter.jpg',
    accent: '#38bdf8',
    en: {
      tab: '03 · 1v1 Live Ring',
      title: 'Cross-City 1v1 Reaction Sparring with Live Spectators',
      desc: 'Create a Cloudflare Durable Objects room, send the link to rivals or fans. Slip incoming crosses inside the reaction window to trigger a 1.5x Counter Crit.',
      hudTop: '⚔️ MODE A LIVE RING · 👁️ 128 WATCHING',
      hudMain: '⚠️ INCOMING CROSS → PERFECT SLIP (⚡ 1.5x CRIT!)',
      hudSub: 'Corner A: 86 HP vs Corner B: 41 HP · Sub-50ms Edge Sync',
    },
    zh: {
      tab: '03 · 1v1 实时擂台',
      title: '跨城 1v1 实时反应对打 + 观众席直播观战',
      desc: '基于 Cloudflare Durable Objects 一键建房，发链接邀约对手与观众。在红框反应窗口内完成侧闪/下潜，立刻触发 1.5 倍反击暴击！',
      hudTop: '⚔️ 模式 A 实时擂台 · 👁️ 128 人观战中',
      hudMain: '⚠️ 对手重直拳来袭 → 完美侧闪（⚡ 1.5x 反击暴击！）',
      hudSub: '红角 86 HP vs 蓝角 41 HP · 全球边缘节点毫秒同步',
    },
  },
  {
    id: 'stage-4',
    step: 'STAGE 04 · CHAMPION',
    elo: '2000+ Elo',
    belt: '👑 Undisputed',
    videoSrc: '/videos/stage-4-champion.mp4',
    poster: '/brawlverse/assets/legends/emerald-kate.jpg',
    accent: '#eab308',
    en: {
      tab: '04 · Win The Belt',
      title: 'Official 3-Judge 10-Point Must Verdict → Undisputed Crown',
      desc: 'Every bout is scored by our Official AI Boxing Referee (3 independent judges: Balanced, Power, Defense). Climb the Elo ladder and claim all 6 permanent Honor Medals.',
      hudTop: '⚖️ OFFICIAL AI REFEREE · UNANIMOUS DECISION (UD)',
      hudMain: '10-9 · 10-8 · 10-9 → 🏆 NEW UNDISPUTED CHAMPION',
      hudSub: '+28 Elo → 2,014 Elo · Permanent Fight Record Logged',
    },
    zh: {
      tab: '04 · 裁判举手夺冠',
      title: 'AI 裁判 10 分必给制宣判 → 加冕无争议世界拳王',
      desc: '每场正式对决由 3 位独立 AI 裁判按职业拳击 10 分必给制打分（KO/TKO/UD/SD），战绩永久记录在案，冲击 2000+ Elo 世界金腰带！',
      hudTop: '⚖️ 官方 AI 裁判裁决 · 一致判定（UD）',
      hudMain: '10-9 · 10-8 · 10-9 → 🏆 新科无争议世界拳王',
      hudSub: '+28 Elo → 2,014 Elo · 战绩与金腰带永久记入档案',
    },
  },
];

export function RoadToChampionHero({
  isZh,
  availableVideos,
}: {
  isZh: boolean;
  availableVideos: string[];
}) {
  return (
    <header
      style={{
        position: 'relative',
        overflow: 'hidden',
        background:
          'radial-gradient(circle at 70% 20%, rgba(249, 115, 22, 0.18), transparent 52%), #070a10',
        borderBottom: '2px solid rgba(249, 115, 22, 0.35)',
        padding: '56px 20px 64px',
      }}
    >
      <div
        style={{
          maxWidth: 1160,
          margin: '0 auto',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: 36,
          alignItems: 'center',
        }}
      >
        {/* Left: Brutalist Copy & Dual CTA */}
        <div>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              padding: '6px 14px',
              borderRadius: 999,
              border: '1px solid rgba(249, 115, 22, 0.5)',
              background: 'rgba(249, 115, 22, 0.12)',
              color: '#fb923c',
              fontSize: 12,
              fontWeight: 800,
              letterSpacing: 1.2,
              textTransform: 'uppercase',
              marginBottom: 18,
            }}
          >
            ●{' '}
            {isZh
              ? '无需沙袋 · 无需 VR · 浏览器即刻开练开打'
              : 'NO BAG · NO VR · INSTANT BROWSER BOXING'}
          </div>

          <h1
            style={{
              fontSize: 'clamp(36px, 5vw, 58px)',
              lineHeight: 1.05,
              fontWeight: 900,
              letterSpacing: '-0.02em',
              color: '#f8fafc',
              margin: '0 0 18px',
              textTransform: 'uppercase',
            }}
          >
            {isZh ? (
              <>
                打开摄像头学拳击，
                <span style={{ color: '#f97316', display: 'block' }}>
                  登台 1v1 赢取世界金腰带
                </span>
              </>
            ) : (
              <>
                LEARN LIKE A PRO.
                <span style={{ color: '#f97316', display: 'block' }}>
                  FIGHT FOR THE BELT.
                </span>
              </>
            )}
          </h1>

          <p
            style={{
              fontSize: 16,
              lineHeight: 1.65,
              color: '#cbd5e1',
              marginBottom: 26,
              maxWidth: 540,
            }}
          >
            {isZh
              ? 'FEINT 将本地 MediaPipe 摄像头实时动作纠错、8 大世界级男女拳击流派课程、Cloudflare 跨城 1v1 实时反应擂台与 10 分必给制 AI 裁判融为一体。从 0 基础菜鸟到 2000+ Elo 世界拳王，你的每一拳都算数。'
              : 'FEINT unites on-device MediaPipe webcam form correction, 8 championship Men’s & Women’s boxing styles, Cloudflare 1v1 reaction-window sparring, and an Official 10-Point Must AI Referee — all in your browser.'}
          </p>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 12,
              marginBottom: 20,
            }}
          >
            <LocaleLink
              href={`${Routes.Coach}?mode=camera&autostart=1`}
              className="brawl-cta"
              style={{
                background: '#f97316',
                color: '#090d16',
                fontWeight: 900,
                borderRadius: 10,
                padding: '14px 24px',
                textDecoration: 'none',
                boxShadow: '0 8px 28px rgba(249, 115, 22, 0.38)',
              }}
            >
              📷{' '}
              {isZh
                ? '1 键开启 AI 摄像头开练'
                : '1-Click Start AI Camera Drill'}
            </LocaleLink>
            <LocaleLink
              href={Routes.Ring}
              className="brawl-btn brawl-btn--ghost"
              style={{
                borderRadius: 10,
                padding: '14px 22px',
                textDecoration: 'none',
                borderColor: '#f59e0b',
                color: '#fef08a',
                fontWeight: 800,
              }}
            >
              🥊 {isZh ? '进入 1v1 实时擂台' : 'Enter 1v1 Live Ring'}
            </LocaleLink>
          </div>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 16,
              fontSize: 12,
              color: '#94a3b8',
              fontWeight: 600,
            }}
          >
            <span>
              ① {isZh ? '点橙色按钮 1 秒开练' : '1. Click orange button'}
            </span>
            <span>
              → ②{' '}
              {isZh ? '跟练 60 秒拿 AI 动作评分' : '2. Drill 60s for AI grade'}
            </span>
            <span>
              → ③ {isZh ? '登台 1v1 赢取金腰带' : '3. Fight 1v1 for belts'}
            </span>
          </div>
        </div>

        {/* Right: Drop-in Video Hero Showcase */}
        <div>
          <SmartVideoSlot
            src={pickVideoSrc('/videos/hero-reel.mp4', availableVideos)}
            fallbackVideoSrc="/brawlverse/training-sparring.mp4"
            poster="/brawlverse/assets/legends/kodiak-peekaboo.jpg"
            aspectRatio="16 / 10"
            fallbackOverlay={
              <>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                    flexWrap: 'wrap',
                  }}
                >
                  <span
                    style={{
                      padding: '4px 10px',
                      borderRadius: 999,
                      background: 'rgba(16, 185, 129, 0.2)',
                      border: '1px solid #10b981',
                      color: '#34d399',
                      fontSize: 11,
                      fontWeight: 800,
                    }}
                  >
                    ● LIVE AI POSE HUD
                  </span>
                  <span
                    style={{
                      padding: '4px 10px',
                      borderRadius: 999,
                      background: 'rgba(239, 68, 68, 0.2)',
                      border: '1px solid #ef4444',
                      color: '#fca5a5',
                      fontSize: 11,
                      fontWeight: 800,
                    }}
                  >
                    👁️ 128 {isZh ? '观战' : 'LIVE'}
                  </span>
                </div>

                <div style={{ textAlign: 'center', margin: '10px 0' }}>
                  <div
                    style={{
                      display: 'inline-block',
                      padding: '6px 14px',
                      borderRadius: 8,
                      background: 'rgba(249, 115, 22, 0.92)',
                      color: '#090d16',
                      fontWeight: 900,
                      fontSize: 14,
                      letterSpacing: 1,
                    }}
                  >
                    ⚡{' '}
                    {isZh
                      ? '完美侧闪 → 1.5x 反击暴击！'
                      : 'PERFECT SLIP → 1.5x COUNTER CRIT!'}
                  </div>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, 1fr)',
                    gap: 8,
                  }}
                >
                  {[
                    {
                      k: isZh ? '高位护头' : 'HIGH GUARD',
                      v: '94%',
                      c: '#34d399',
                    },
                    {
                      k: isZh ? '转髋发力' : 'HIP PIVOT',
                      v: '✓ PRO',
                      c: '#38bdf8',
                    },
                    {
                      k: isZh ? '官方裁判' : 'AI REFEREE',
                      v: '10-8 KO',
                      c: '#f59e0b',
                    },
                  ].map((item) => (
                    <div
                      key={item.k}
                      style={{
                        background: 'rgba(15, 23, 42, 0.86)',
                        border: '1px solid #334155',
                        borderRadius: 8,
                        padding: '8px 10px',
                        textAlign: 'center',
                      }}
                    >
                      <div style={{ fontSize: 10, color: '#94a3b8' }}>
                        {item.k}
                      </div>
                      <div
                        style={{
                          fontSize: 15,
                          fontWeight: 900,
                          color: item.c,
                          marginTop: 2,
                        }}
                      >
                        {item.v}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            }
          />
        </div>
      </div>
    </header>
  );
}

export function RoadToChampionTimeline({
  isZh,
  availableVideos,
}: {
  isZh: boolean;
  availableVideos: string[];
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const current = JOURNEY_STAGES[activeIndex];
  const copy = isZh ? current.zh : current.en;

  return (
    <section className="brawl-section" style={{ maxWidth: 1120 }}>
      <div style={{ textAlign: 'center', marginBottom: 24 }}>
        <span
          style={{
            fontSize: 12,
            fontWeight: 800,
            letterSpacing: 1.5,
            color: '#f97316',
            textTransform: 'uppercase',
          }}
        >
          {isZh
            ? 'CHAMPION JOURNEY · 视频化成长路线'
            : 'CHAMPION JOURNEY · VIDEO SHOWCASE'}
        </span>
        <h2 className="brawl-h2" style={{ marginTop: 6 }}>
          {isZh
            ? '从 0 基础学拳到无争议拳王的 4 步实战历程'
            : 'From Day 1 Novice to Undisputed Champion in 4 Stages'}
        </h2>
        <p className="brawl-note">
          {isZh
            ? '点击下方 4 个阶段切换实拍/演示视频视角，完整预览你的成长与夺冠之路'
            : 'Switch between the 4 stages below to preview the exact progression from first stance to title belt.'}
        </p>
      </div>

      {/* Stage Selector Tabs */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: 10,
          marginBottom: 22,
        }}
      >
        {JOURNEY_STAGES.map((st, idx) => {
          const isActive = idx === activeIndex;
          return (
            <button
              key={st.id}
              type="button"
              onClick={() => setActiveIndex(idx)}
              style={{
                textAlign: 'left',
                padding: '14px 16px',
                borderRadius: 12,
                cursor: 'pointer',
                background: isActive
                  ? 'rgba(249, 115, 22, 0.16)'
                  : 'rgba(15, 23, 42, 0.85)',
                border: `2px solid ${isActive ? st.accent : '#1e293b'}`,
                color: '#f8fafc',
                transition: 'all 0.2s ease',
              }}
            >
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 800,
                  color: st.accent,
                  letterSpacing: 1,
                }}
              >
                {st.step}
              </div>
              <div style={{ fontSize: 16, fontWeight: 900, marginTop: 4 }}>
                {isZh ? st.zh.tab : st.en.tab}
              </div>
              <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 4 }}>
                {st.belt} · {st.elo}
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Stage Video + Story Panel */}
      <div
        className="brawl-panel"
        style={{
          maxWidth: 1120,
          borderColor: current.accent,
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: 28,
          alignItems: 'center',
          padding: 24,
        }}
      >
        <SmartVideoSlot
          key={current.id}
          src={pickVideoSrc(current.videoSrc, availableVideos)}
          fallbackVideoSrc={
            activeIndex < 2
              ? '/brawlverse/training-sparring.mp4'
              : '/brawlverse/branch-a.mp4'
          }
          poster={current.poster}
          aspectRatio="16 / 10"
          fallbackOverlay={
            <>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 800,
                    padding: '4px 10px',
                    borderRadius: 999,
                    background: 'rgba(15,23,42,0.88)',
                    border: `1px solid ${current.accent}`,
                    color: current.accent,
                  }}
                >
                  {copy.hudTop}
                </span>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 800,
                    color: '#f8fafc',
                    background: 'rgba(15,23,42,0.88)',
                    padding: '4px 8px',
                    borderRadius: 6,
                  }}
                >
                  {current.elo}
                </span>
              </div>

              <div
                style={{
                  background: 'rgba(9, 13, 22, 0.88)',
                  border: `1px solid ${current.accent}`,
                  borderRadius: 10,
                  padding: '12px 14px',
                }}
              >
                <div
                  style={{
                    fontSize: 16,
                    fontWeight: 900,
                    color: '#f8fafc',
                  }}
                >
                  {copy.hudMain}
                </div>
                <div style={{ fontSize: 12, color: '#cbd5e1', marginTop: 4 }}>
                  {copy.hudSub}
                </div>
              </div>
            </>
          }
        />

        <div>
          <div
            style={{
              fontSize: 12,
              fontWeight: 800,
              color: current.accent,
              letterSpacing: 1.2,
            }}
          >
            {current.step} · {current.belt}
          </div>
          <h3
            style={{
              fontSize: 26,
              fontWeight: 900,
              color: '#f8fafc',
              margin: '8px 0 12px',
              lineHeight: 1.25,
            }}
          >
            {copy.title}
          </h3>
          <p
            style={{
              fontSize: 15,
              lineHeight: 1.7,
              color: '#cbd5e1',
              marginBottom: 20,
            }}
          >
            {copy.desc}
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <LocaleLink
              href={
                activeIndex < 2 ? `${Routes.Coach}?mode=camera` : Routes.Ring
              }
              className="brawl-cta"
              style={{
                background: current.accent,
                color: '#090d16',
                fontWeight: 900,
                borderRadius: 10,
                textDecoration: 'none',
              }}
            >
              {activeIndex < 2
                ? isZh
                  ? '📷 立即体验本阶段 AI 训练'
                  : '📷 Try This Training Stage'
                : isZh
                  ? '🥊 立即登台 1v1 实战'
                  : '🥊 Enter Live 1v1 Ring'}
            </LocaleLink>
          </div>
        </div>
      </div>
    </section>
  );
}

export function LiveFeatureBento({
  isZh,
  availableVideos,
}: {
  isZh: boolean;
  availableVideos: string[];
}) {
  return (
    <section className="brawl-section" style={{ maxWidth: 1120 }}>
      <h2 className="brawl-h2">
        {isZh
          ? '眼见为实：AI 动作捕手 × 1v1 擂台 × 职业裁判'
          : 'See It In Action: AI Camera · Live Ring · AI Referee'}
      </h2>
      <p className="brawl-note" style={{ marginBottom: 24 }}>
        {isZh
          ? '一套真正打通“居家练动作 + 跨城打比赛 + 官方记分晋升”的闭环拳击系统'
          : 'One complete loop connecting home form drills, cross-city 1v1 bouts, and official championship scorecards.'}
      </p>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: 18,
        }}
      >
        {/* Bento 1: AI Camera Demo Video */}
        <div className="brawl-card" style={{ textAlign: 'left', padding: 18 }}>
          <SmartVideoSlot
            src={pickVideoSrc('/videos/demo-camera-ai.mp4', availableVideos)}
            fallbackVideoSrc="/brawlverse/training-sparring.mp4"
            poster="/brawlverse/assets/legends/aegis-philly-shell.jpg"
            aspectRatio="16 / 10"
            fallbackOverlay={
              <>
                <span
                  style={{
                    alignSelf: 'flex-start',
                    padding: '4px 10px',
                    borderRadius: 6,
                    background: 'rgba(16,185,129,0.2)',
                    border: '1px solid #10b981',
                    color: '#34d399',
                    fontSize: 11,
                    fontWeight: 800,
                  }}
                >
                  01 · MEDIAPIPE POSE AI
                </span>
                <div
                  style={{
                    background: 'rgba(9,13,22,0.88)',
                    borderRadius: 8,
                    padding: '10px 12px',
                    fontSize: 12,
                    color: '#e2e8f0',
                  }}
                >
                  {isZh
                    ? '实时追踪：护头高度 · 左右直拳 · 转髋发力 · 摇闪下潜'
                    : 'Live Sensors: High Guard · Jab/Cross · Hip Pivot · Slip/Duck'}
                </div>
              </>
            }
          />
          <h3 style={{ fontSize: 19, color: '#f8fafc', marginTop: 14 }}>
            {isZh ? '摄像头实时动作纠错' : 'Real-Time Webcam Form Coach'}
          </h3>
          <p className="brawl-bio" style={{ color: '#94a3b8', minHeight: 0 }}>
            {isZh
              ? 'GPU 自动降级 CPU 兼容老电脑，支持 3 秒校准、FPS 实时监控与无摄像头模拟器。'
              : 'GPU-to-CPU auto fallback, 3s calibration, live FPS HUD, and zero-webcam simulator.'}
          </p>
        </div>

        {/* Bento 2: 1v1 Ring & Spectators Video */}
        <div className="brawl-card" style={{ textAlign: 'left', padding: 18 }}>
          <SmartVideoSlot
            src={pickVideoSrc('/videos/demo-ring-1v1.mp4', availableVideos)}
            fallbackVideoSrc="/brawlverse/branch-a.mp4"
            poster="/brawlverse/assets/legends/typhoon-southpaw.jpg"
            aspectRatio="16 / 10"
            fallbackOverlay={
              <>
                <span
                  style={{
                    alignSelf: 'flex-start',
                    padding: '4px 10px',
                    borderRadius: 6,
                    background: 'rgba(56,189,248,0.2)',
                    border: '1px solid #38bdf8',
                    color: '#7dd3fc',
                    fontSize: 11,
                    fontWeight: 800,
                  }}
                >
                  02 · CLOUDFLARE 1v1 RING
                </span>
                <div
                  style={{
                    background: 'rgba(9,13,22,0.88)',
                    borderRadius: 8,
                    padding: '10px 12px',
                    fontSize: 12,
                    color: '#fef08a',
                  }}
                >
                  {isZh
                    ? '模式 A 反应窗口对打 · 单房支持千人观众实时观战'
                    : 'Mode A Reaction-Window Combat · Live Spectator Broadcasts'}
                </div>
              </>
            }
          />
          <h3 style={{ fontSize: 19, color: '#f8fafc', marginTop: 14 }}>
            {isZh ? '跨城 1v1 擂台与观众观战' : '1v1 Live Ring & Spectators'}
          </h3>
          <p className="brawl-bio" style={{ color: '#94a3b8', minHeight: 0 }}>
            {isZh
              ? '开房即发邀请链接，满 2 位拳手后其余访客自动进入观众席直播视角。'
              : 'Share any room link: two fighters square off while unlimited fans watch live.'}
          </p>
        </div>

        {/* Bento 3: Official 3-Judge AI Referee Card */}
        <div
          className="brawl-card"
          style={{
            textAlign: 'left',
            padding: 18,
            borderColor: 'rgba(234, 179, 8, 0.5)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <div>
            <span
              style={{
                display: 'inline-block',
                padding: '4px 10px',
                borderRadius: 6,
                background: 'rgba(234,179,8,0.18)',
                border: '1px solid #eab308',
                color: '#fef08a',
                fontSize: 11,
                fontWeight: 800,
                marginBottom: 14,
              }}
            >
              03 · OFFICIAL AI REFEREE
            </span>
            <div style={{ display: 'grid', gap: 8, marginBottom: 14 }}>
              {[
                {
                  name: isZh ? '综合裁判（Balanced）' : 'Judge A (Balanced)',
                  score: '10 - 9',
                },
                {
                  name: isZh ? '重击裁判（Power）' : 'Judge B (Power)',
                  score: '10 - 8',
                },
                {
                  name: isZh ? '防守裁判（Defense）' : 'Judge C (Defense)',
                  score: '10 - 9',
                },
              ].map((j) => (
                <div
                  key={j.name}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    background: '#0b1220',
                    border: '1px solid #1e293b',
                    borderRadius: 8,
                    padding: '10px 12px',
                  }}
                >
                  <span style={{ fontSize: 13, color: '#cbd5e1' }}>
                    {j.name}
                  </span>
                  <span
                    style={{
                      fontSize: 16,
                      fontWeight: 900,
                      color: '#f59e0b',
                    }}
                  >
                    {j.score}
                  </span>
                </div>
              ))}
            </div>
          </div>
          <div>
            <h3 style={{ fontSize: 19, color: '#f8fafc' }}>
              {isZh ? '职业 10 分必给制 AI 裁判' : '10-Point Must AI Referee'}
            </h3>
            <p className="brawl-bio" style={{ color: '#94a3b8', minHeight: 0 }}>
              {isZh
                ? '按有效重击、防守闪避、压迫与控制 4 维独立裁决，输出 KO/TKO/UD/SD/MD 官方记分卡。'
                : '3 independent AI judges score Clean Punching, Defense, Aggressiveness & Control.'}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

export function GooglePlayWaitlistBar({ isZh }: { isZh: boolean }) {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'ok' | 'err'>(
    'idle'
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setStatus('loading');
    try {
      const res = await fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });
      setStatus(res.ok ? 'ok' : 'err');
      if (res.ok) setEmail('');
    } catch {
      setStatus('err');
    }
  };

  return (
    <section className="brawl-section" style={{ maxWidth: 980 }}>
      <div
        className="brawl-panel"
        style={{
          maxWidth: 960,
          borderColor: '#10b981',
          background:
            'linear-gradient(135deg, rgba(16, 185, 129, 0.12), rgba(15, 23, 42, 0.95))',
          textAlign: 'center',
          padding: '32px 24px',
        }}
      >
        <span
          style={{
            display: 'inline-block',
            padding: '4px 12px',
            borderRadius: 999,
            background: 'rgba(16, 185, 129, 0.2)',
            border: '1px solid #10b981',
            color: '#34d399',
            fontSize: 11,
            fontWeight: 800,
            letterSpacing: 1.2,
            marginBottom: 12,
          }}
        >
          🤖 GOOGLE PLAY ANDROID APP · CLOSED BETA
        </span>
        <h2
          style={{
            fontSize: 28,
            fontWeight: 900,
            color: '#f8fafc',
            margin: '0 0 10px',
          }}
        >
          {isZh
            ? '预约 FEINT Android 版内测（限量 100 名创始拳手）'
            : 'Join the FEINT Android Closed Beta on Google Play'}
        </h2>
        <p style={{ color: '#cbd5e1', maxWidth: 620, margin: '0 auto 20px' }}>
          {isZh
            ? '原生 60fps 手机摄像头姿态识别 + 震动打击反馈 + 断签提醒。留下邮箱，首批获邀参与 Google Play 内测并永久解锁创始拳手勋章。'
            : 'Native mobile pose tracking, haptic punch feedback, and streak alerts. Leave your email to get early Google Play Closed Beta access.'}
        </p>

        <form
          onSubmit={(e) => void handleSubmit(e)}
          style={{
            display: 'flex',
            justifyContent: 'center',
            flexWrap: 'wrap',
            gap: 10,
            maxWidth: 520,
            margin: '0 auto',
          }}
        >
          <input
            type="email"
            required
            className="brawl-field"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={
              isZh
                ? '输入你的 Google 邮箱（用于内测邀请）'
                : 'Enter your Google email for Beta invite'
            }
            style={{ flex: '1 1 260px' }}
          />
          <button
            type="submit"
            disabled={status === 'loading'}
            className="brawl-cta"
            style={{
              background: '#10b981',
              color: '#03120b',
              border: 'none',
              cursor: 'pointer',
              fontWeight: 900,
              borderRadius: 10,
              padding: '12px 22px',
            }}
          >
            {status === 'loading'
              ? isZh
                ? '提交中…'
                : 'Joining…'
              : isZh
                ? '免费预约内测'
                : 'Join Beta Waitlist'}
          </button>
        </form>

        {status === 'ok' && (
          <p style={{ color: '#34d399', fontWeight: 700, marginTop: 12 }}>
            ✓{' '}
            {isZh
              ? '预约成功！Google Play 封闭测试开启时我们将第一时间发送邀请链接。'
              : 'You are on the list! We will email your Google Play Closed Beta invite first.'}
          </p>
        )}
        {status === 'err' && (
          <p style={{ color: '#f87171', fontSize: 13, marginTop: 12 }}>
            {isZh
              ? '提交失败，请检查邮箱格式后重试。'
              : 'Could not subscribe right now — please check your email and try again.'}
          </p>
        )}
      </div>
    </section>
  );
}
