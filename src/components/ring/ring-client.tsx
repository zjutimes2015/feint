'use client';

import { LocaleLink } from '@/i18n/navigation';
import {
  analyzePoseFrame,
  createBiomechanicsState,
  type BiomechanicsState,
  type PoseLandmark,
} from '@/lib/coach/biomechanics';
import {
  BOXING_LEGENDS,
  getLegendById,
  type BoxingLegend,
} from '@/lib/coach/legends';
import {
  createRingMatchState,
  generateRoomCode,
  launchStrike,
  resolveDefense,
  tickRingState,
  type RingDefenseType,
  type RingMatchState,
  type RingSlot,
  type RingStrikeType,
} from '@/lib/ring/protocol';
import { Routes } from '@/routes';
import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';

interface RingClientProps {
  initialRoomCode?: string;
}

const RING_WS_BASE = (process.env.NEXT_PUBLIC_RING_WS_URL || '')
  .trim()
  .replace(/\/+$/, '');

function formatClock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export default function RingClient({ initialRoomCode }: RingClientProps) {
  const t = useTranslations('Ring');
  const locale = useLocale();
  const isZh = locale === 'zh';

  const [mode, setMode] = useState<'lobby' | 'solo' | 'remote'>('lobby');
  const [selectedLegend, setSelectedLegend] = useState<BoxingLegend>(
    BOXING_LEGENDS[0]
  );
  const [joinCode, setJoinCode] = useState(
    initialRoomCode?.toUpperCase() || ''
  );
  const [playerName, setPlayerName] = useState('');
  const [mySlot, setMySlot] = useState<RingSlot>('A');
  const [wsStatus, setWsStatus] = useState<
    'idle' | 'connecting' | 'connected' | 'offline'
  >('idle');
  const [match, setMatch] = useState<RingMatchState | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [copied, setCopied] = useState(false);
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraMsg, setCameraMsg] = useState('');

  const wsRef = useRef<WebSocket | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const bioRef = useRef<BiomechanicsState>(createBiomechanicsState());
  const matchRef = useRef<RingMatchState | null>(null);
  matchRef.current = match;

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      for (const tr of streamRef.current.getTracks()) tr.stop();
      streamRef.current = null;
    }
    setCameraOn(false);
  }, []);

  const closeWs = useCallback(() => {
    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
      closeWs();
    };
  }, [stopCamera, closeWs]);

  const sendStrike = useCallback(
    (strike: RingStrikeType) => {
      if (mode === 'remote' && wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'strike', strike }));
        return;
      }
      setMatch((prev) => {
        if (!prev) return prev;
        return launchStrike(prev, 'A', strike, Date.now());
      });
    },
    [mode]
  );

  const sendDefense = useCallback(
    (defense: RingDefenseType) => {
      if (mode === 'remote' && wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'defend', defense }));
        return;
      }
      setMatch((prev) => {
        if (!prev) return prev;
        return resolveDefense(prev, 'A', defense, Date.now());
      });
    },
    [mode]
  );

  /** Start Solo Mode A Reaction-Window Sparring against a Legend AI */
  const startSoloSpar = useCallback(
    (legend: BoxingLegend) => {
      closeWs();
      setSelectedLegend(legend);
      setMySlot('A');
      setMode('solo');
      const opponentName = isZh ? legend.zhName : legend.name;
      setMatch(
        createRingMatchState(
          'SOLO',
          playerName.trim() || (isZh ? '你' : 'You'),
          opponentName,
          90,
          Date.now()
        )
      );
    },
    [closeWs, isZh, playerName]
  );

  /** Connect to Cloudflare Durable Object Room via WebSocket */
  const joinRemoteRoom = useCallback(
    (rawCode: string) => {
      const code = (rawCode || generateRoomCode())
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
        .slice(0, 8);
      setJoinCode(code);
      closeWs();

      if (!RING_WS_BASE) {
        // Graceful fallback if Cloudflare DO Worker URL is not configured yet
        setWsStatus('offline');
        setMode('remote');
        setMatch({
          ...createRingMatchState(
            code,
            playerName.trim() || (isZh ? '你' : 'You'),
            isZh ? '等待好友进房…' : 'Waiting for rival…',
            120,
            Date.now()
          ),
          status: 'waiting',
        });
        return;
      }

      setWsStatus('connecting');
      setMode('remote');
      const ws = new WebSocket(`${RING_WS_BASE}/ws/${code}`);
      wsRef.current = ws;

      ws.onopen = () => {
        setWsStatus('connected');
        ws.send(
          JSON.stringify({
            type: 'join',
            name: playerName.trim() || (isZh ? '拳手' : 'Boxer'),
          })
        );
      };

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data)) as
            | { type: 'welcome'; slot: RingSlot | 'SPECTATOR' }
            | { type: 'state'; state: RingMatchState };
          if (
            msg.type === 'welcome' &&
            (msg.slot === 'A' || msg.slot === 'B')
          ) {
            setMySlot(msg.slot);
          } else if (msg.type === 'state') {
            setMatch(msg.state);
          }
        } catch {
          // ignore malformed frames
        }
      };

      ws.onerror = () => setWsStatus('offline');
      ws.onclose = () => {
        setWsStatus((prev) => (prev === 'connected' ? 'offline' : prev));
      };
    },
    [closeWs, isZh, playerName]
  );

  // Auto-join when opened via /ring/[roomCode]
  useEffect(() => {
    if (initialRoomCode) {
      joinRemoteRoom(initialRoomCode);
    }
  }, [initialRoomCode, joinRemoteRoom]);

  // 50ms UI tick for smooth reaction-window progress bar + solo mode AI engine
  useEffect(() => {
    if (mode === 'lobby') return;
    const id = window.setInterval(() => {
      const tNow = Date.now();
      setNowMs(tNow);
      if (mode === 'solo') {
        setMatch((prev) => (prev ? tickRingState(prev, tNow) : prev));
      }
    }, 50);
    return () => window.clearInterval(id);
  }, [mode]);

  // Solo Mode Legend AI loop (throws strikes & reacts to player strikes)
  useEffect(() => {
    if (mode !== 'solo') return;
    const ai = selectedLegend.ringAi;
    const id = window.setInterval(() => {
      const cur = matchRef.current;
      if (!cur || cur.status !== 'fighting') return;
      const tNow = Date.now();

      // If player threw a strike at AI, AI may dodge or guard
      if (cur.incoming.B && tNow - cur.incoming.B.createdAtMs > 220) {
        const roll = Math.random();
        if (roll < ai.dodgeChance) {
          setMatch((p) =>
            p ? resolveDefense(p, 'B', cur.incoming.B!.perfectDefense, tNow) : p
          );
          return;
        }
        if (roll < ai.dodgeChance + 0.25) {
          setMatch((p) => (p ? resolveDefense(p, 'B', 'guard', tNow) : p));
          return;
        }
      }

      // Otherwise AI launches a strike from its signature mix
      if (!cur.incoming.A) {
        const pick = ai.strikes[Math.floor(Math.random() * ai.strikes.length)];
        setMatch((p) => (p ? launchStrike(p, 'B', pick, tNow) : p));
      }
    }, ai.tempoMs);
    return () => window.clearInterval(id);
  }, [mode, selectedLegend]);

  // Keyboard controls for instant reaction play
  useEffect(() => {
    if (mode === 'lobby') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const k = e.key.toLowerCase();
      if (k === 'j') sendStrike('jab');
      else if (k === 'k') sendStrike('cross');
      else if (k === 'l') sendStrike('hook');
      else if (k === 'u') sendStrike('uppercut');
      else if (k === 'a') sendDefense('slip');
      else if (k === 's') sendDefense('duck');
      else if (k === 'd') sendDefense('guard');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, sendDefense, sendStrike]);

  /** Optional Live MediaPipe Webcam Control inside the 1v1 Ring */
  const toggleCameraControl = useCallback(async () => {
    if (cameraOn) {
      stopCamera();
      return;
    }
    setCameraMsg(t('cameraStarting'));
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 480 },
          height: { ideal: 360 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOn(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      const visionMod = await import('@mediapipe/tasks-vision');
      const vision = await visionMod.FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm'
      );
      const modelUrl =
        'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
      let landmarker: Awaited<
        ReturnType<typeof visionMod.PoseLandmarker.createFromOptions>
      >;
      try {
        landmarker = await visionMod.PoseLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: modelUrl, delegate: 'GPU' },
          runningMode: 'VIDEO',
          numPoses: 1,
        });
      } catch {
        landmarker = await visionMod.PoseLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: modelUrl, delegate: 'CPU' },
          runningMode: 'VIDEO',
          numPoses: 1,
        });
      }
      bioRef.current = createBiomechanicsState();
      setCameraMsg(t('cameraActive'));
      let lastVideoTime = -1;
      const loop = () => {
        const video = videoRef.current;
        if (!video || !streamRef.current) return;
        if (video.readyState >= 2 && video.currentTime !== lastVideoTime) {
          lastVideoTime = video.currentTime;
          const res = landmarker.detectForVideo(video, performance.now());
          if (res.landmarks && res.landmarks.length > 0) {
            const analyzed = analyzePoseFrame(
              bioRef.current,
              res.landmarks[0] as PoseLandmark[],
              performance.now()
            );
            bioRef.current = analyzed.state;
            for (const ev of analyzed.events) {
              if (ev.kind === 'good_punch') {
                sendStrike(ev.hand === 'left' ? 'jab' : 'cross');
              } else if (ev.kind === 'good_slip') {
                sendDefense('slip');
              } else if (ev.kind === 'good_duck') {
                sendDefense('duck');
              }
            }
          }
        }
        rafRef.current = requestAnimationFrame(loop);
      };
      rafRef.current = requestAnimationFrame(loop);
    } catch {
      stopCamera();
      setCameraMsg(t('cameraUnavailable'));
    }
  }, [cameraOn, sendDefense, sendStrike, stopCamera, t]);

  const copyInvite = useCallback(async () => {
    const code = match?.roomCode || joinCode;
    if (!code) return;
    const url = `${window.location.origin}/ring/${code}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  }, [joinCode, match?.roomCode]);

  const me = match ? match.players[mySlot] : null;
  const rival = match ? match.players[mySlot === 'A' ? 'B' : 'A'] : null;
  const incomingAtMe = match ? match.incoming[mySlot] : null;
  const counterActive = Boolean(me && me.counterWindowUntilMs > nowMs);
  const incomingPct = incomingAtMe
    ? Math.max(
        0,
        Math.min(
          100,
          ((incomingAtMe.expiresAtMs - nowMs) /
            (incomingAtMe.expiresAtMs - incomingAtMe.createdAtMs)) *
            100
        )
      )
    : 0;

  return (
    <div className="brawl-page">
      <header className="brawl-hero brawl-hero--small">
        <h1 className="brawl-logo">{t('title')}</h1>
        <p className="brawl-tagline">
          {t('taglinePre')}
          <span>{t('taglineHighlight')}</span>
        </p>
        <p className="brawl-sub">{t('subtitle')}</p>
      </header>

      {mode === 'lobby' && (
        <section className="brawl-section" style={{ maxWidth: 1020 }}>
          {/* Remote 1v1 Cloudflare Durable Object Room Card */}
          <div
            className="brawl-panel"
            style={{ maxWidth: 980, borderColor: '#f59e0b', marginBottom: 32 }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 10,
                marginBottom: 12,
              }}
            >
              <span className="brawl-tag" style={{ marginLeft: 0 }}>
                CLOUDFLARE DURABLE OBJECTS · MODE A
              </span>
              <span style={{ fontSize: 12, color: '#94a3b8' }}>
                {RING_WS_BASE ? t('wsReady') : t('wsSetupHint')}
              </span>
            </div>
            <h2 style={{ fontSize: 24, color: '#f8fafc', marginBottom: 8 }}>
              {t('remoteTitle')}
            </h2>
            <p style={{ color: '#94a3b8', marginBottom: 16 }}>
              {t('remoteBody')}
            </p>
            <div className="brawl-row" style={{ gap: 10 }}>
              <input
                className="brawl-field"
                placeholder={t('namePlaceholder')}
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                maxLength={24}
              />
              <button
                type="button"
                className="brawl-cta"
                style={{ border: 'none', cursor: 'pointer', fontWeight: 800 }}
                onClick={() => joinRemoteRoom(generateRoomCode())}
              >
                {t('createRoomBtn')}
              </button>
              <input
                className="brawl-field"
                placeholder={t('roomCodePlaceholder')}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                maxLength={8}
                style={{ width: 140, textTransform: 'uppercase' }}
              />
              <button
                type="button"
                className="brawl-btn brawl-btn--ghost"
                onClick={() => joinRemoteRoom(joinCode || generateRoomCode())}
              >
                {t('joinRoomBtn')}
              </button>
            </div>
          </div>

          {/* Instant Solo Mode A Sparring vs 6 World Legends */}
          <h2 className="brawl-h2">{t('soloTitle')}</h2>
          <p className="brawl-note" style={{ marginBottom: 22 }}>
            {t('soloSub')}
          </p>
          <div className="brawl-cards">
            {BOXING_LEGENDS.map((legend) => {
              const name = isZh ? legend.zhName : legend.name;
              const style = isZh ? legend.zhStyle : legend.style;
              return (
                <div
                  key={legend.id}
                  className="brawl-card"
                  style={{
                    textAlign: 'left',
                    borderColor: `${legend.accentColor}66`,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                  }}
                >
                  <div>
                    <div
                      style={{
                        fontSize: 11,
                        fontWeight: 800,
                        color: legend.accentColor,
                        letterSpacing: 1,
                      }}
                    >
                      {legend.era}
                    </div>
                    <h3
                      style={{ fontSize: 21, color: '#f8fafc', marginTop: 6 }}
                    >
                      {name}
                    </h3>
                    <p
                      style={{
                        fontSize: 13,
                        color: '#f59e0b',
                        marginBottom: 8,
                      }}
                    >
                      {style}
                    </p>
                    <p
                      className="brawl-bio"
                      style={{ minHeight: 48, color: '#94a3b8' }}
                    >
                      {isZh ? legend.zh.philosophy : legend.en.philosophy}
                    </p>
                  </div>
                  <div className="brawl-row" style={{ marginTop: 14, gap: 8 }}>
                    <button
                      type="button"
                      className="brawl-btn"
                      style={{ flex: 1, fontSize: 13 }}
                      onClick={() => startSoloSpar(legend)}
                    >
                      🥊 {t('sparVsBtn')}
                    </button>
                    <LocaleLink
                      href={`${Routes.Coach}?legend=${legend.id}`}
                      className="brawl-btn brawl-btn--ghost"
                      style={{
                        textDecoration: 'none',
                        fontSize: 12,
                        padding: '10px 12px',
                      }}
                    >
                      {t('studyStyleBtn')}
                    </LocaleLink>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {mode !== 'lobby' && match && me && rival && (
        <section className="brawl-section" style={{ maxWidth: 920 }}>
          <div className="brawl-panel" style={{ maxWidth: 900 }}>
            {/* Top Room Bar */}
            <div
              className="brawl-row"
              style={{
                justifyContent: 'space-between',
                marginBottom: 16,
                borderBottom: '1px solid #1f2937',
                paddingBottom: 12,
              }}
            >
              <div className="brawl-row" style={{ gap: 8 }}>
                <span className="brawl-tag" style={{ marginLeft: 0 }}>
                  ROOM {match.roomCode}
                </span>
                {mode === 'remote' && (
                  <button
                    type="button"
                    className="brawl-btn brawl-btn--ghost"
                    style={{ fontSize: 12, padding: '6px 12px' }}
                    onClick={() => void copyInvite()}
                  >
                    {copied ? t('copiedLink') : t('copyInviteBtn')}
                  </button>
                )}
              </div>
              <div
                style={{
                  fontSize: 28,
                  fontWeight: 900,
                  color: '#f59e0b',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                ⏱ {formatClock(match.endsAtMs - nowMs)}
              </div>
              <div className="brawl-row" style={{ gap: 8 }}>
                <button
                  type="button"
                  className="brawl-btn brawl-btn--ghost"
                  style={{ fontSize: 12, padding: '6px 12px' }}
                  onClick={() => void toggleCameraControl()}
                >
                  📷 {cameraOn ? t('cameraOffBtn') : t('cameraOnBtn')}
                </button>
                <button
                  type="button"
                  className="brawl-btn brawl-btn--ghost"
                  style={{ fontSize: 12, padding: '6px 12px' }}
                  onClick={() => {
                    stopCamera();
                    closeWs();
                    setMode('lobby');
                    setMatch(null);
                  }}
                >
                  {t('leaveBtn')}
                </button>
              </div>
            </div>

            {cameraMsg && (
              <p className="brawl-note" style={{ marginBottom: 10 }}>
                {cameraMsg}
              </p>
            )}

            {/* Fighter HP & Stamina Bars */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 20,
                marginBottom: 20,
              }}
            >
              {[
                {
                  f: me,
                  label: `${me.name} (${t('youTag')})`,
                  color: '#10b981',
                },
                { f: rival, label: rival.name, color: '#ef4444' },
              ].map((side) => (
                <div key={side.f.slot}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontWeight: 800,
                      marginBottom: 6,
                    }}
                  >
                    <span>{side.label}</span>
                    <span style={{ color: side.color }}>
                      HP {side.f.hp}/100
                    </span>
                  </div>
                  <div
                    style={{
                      height: 14,
                      background: '#1e293b',
                      borderRadius: 7,
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        width: `${side.f.hp}%`,
                        height: '100%',
                        background: side.color,
                        transition: 'width 0.2s',
                      }}
                    />
                  </div>
                  <div
                    style={{
                      fontSize: 12,
                      color: '#94a3b8',
                      marginTop: 6,
                      display: 'flex',
                      gap: 12,
                    }}
                  >
                    <span>🥊 {side.f.punchesLanded}</span>
                    <span>💨 {side.f.perfectDodges}</span>
                    <span>🛡️ {side.f.blocks}</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Waiting for remote player */}
            {match.status === 'waiting' && (
              <div
                style={{
                  background: '#0f172a',
                  border: '1px dashed #f59e0b',
                  borderRadius: 12,
                  padding: 24,
                  textAlign: 'center',
                  marginBottom: 16,
                }}
              >
                <h3 style={{ color: '#f59e0b', marginBottom: 8 }}>
                  {wsStatus === 'offline'
                    ? t('workerNotDeployed')
                    : t('waitingRival')}
                </h3>
                <p style={{ color: '#94a3b8', marginBottom: 14 }}>
                  {t('shareRoomHint', { code: match.roomCode })}
                </p>
                <div className="brawl-row" style={{ justifyContent: 'center' }}>
                  <button
                    type="button"
                    className="brawl-btn"
                    onClick={() => void copyInvite()}
                  >
                    {copied ? t('copiedLink') : t('copyInviteBtn')}
                  </button>
                  <button
                    type="button"
                    className="brawl-btn brawl-btn--ghost"
                    onClick={() => startSoloSpar(selectedLegend)}
                  >
                    {t('switchToSoloBtn')}
                  </button>
                </div>
              </div>
            )}

            {/* MODE A: LIVE REACTION WINDOW ALERT */}
            {match.status === 'fighting' && (
              <div
                style={{
                  minHeight: 136,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  alignItems: 'center',
                  background: incomingAtMe
                    ? 'rgba(239, 68, 68, 0.14)'
                    : counterActive
                      ? 'rgba(245, 158, 11, 0.16)'
                      : '#0b1220',
                  border: `2px solid ${
                    incomingAtMe
                      ? '#ef4444'
                      : counterActive
                        ? '#f59e0b'
                        : '#1e293b'
                  }`,
                  borderRadius: 14,
                  padding: 18,
                  marginBottom: 18,
                  textAlign: 'center',
                }}
              >
                {incomingAtMe ? (
                  <>
                    <div
                      style={{
                        fontSize: 28,
                        fontWeight: 900,
                        color: '#f87171',
                        letterSpacing: 1,
                      }}
                    >
                      ⚠️{' '}
                      {t('incomingAlert', {
                        strike: incomingAtMe.strike.toUpperCase(),
                      })}
                    </div>
                    <div
                      style={{
                        fontSize: 16,
                        fontWeight: 800,
                        color: '#fef08a',
                        marginTop: 6,
                      }}
                    >
                      {incomingAtMe.perfectDefense === 'slip'
                        ? t('reactSlipHint')
                        : t('reactDuckHint')}
                    </div>
                    <div
                      style={{
                        width: '100%',
                        maxWidth: 420,
                        height: 10,
                        background: '#1e293b',
                        borderRadius: 6,
                        overflow: 'hidden',
                        marginTop: 12,
                      }}
                    >
                      <div
                        style={{
                          width: `${incomingPct}%`,
                          height: '100%',
                          background: '#ef4444',
                        }}
                      />
                    </div>
                  </>
                ) : counterActive ? (
                  <div
                    style={{
                      fontSize: 24,
                      fontWeight: 900,
                      color: '#f59e0b',
                    }}
                  >
                    ⚡ {t('counterWindowBanner')}
                  </div>
                ) : (
                  <div style={{ color: '#94a3b8', fontSize: 15 }}>
                    {match.lastEvent
                      ? `${match.lastEvent.detail}${match.lastEvent.damage ? ` (-${match.lastEvent.damage} HP)` : ''}`
                      : t('readyToFightHint')}
                  </div>
                )}
              </div>
            )}

            {/* Optional Picture-in-Picture Camera Feed */}
            {cameraOn && (
              <div style={{ textAlign: 'center', marginBottom: 14 }}>
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  style={{
                    width: 220,
                    borderRadius: 10,
                    border: '2px solid #10b981',
                    transform: 'scaleX(-1)',
                  }}
                />
              </div>
            )}

            {/* Defense & Strike Controls */}
            {match.status === 'fighting' && (
              <div style={{ display: 'grid', gap: 12 }}>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, 1fr)',
                    gap: 10,
                  }}
                >
                  <button
                    type="button"
                    className="brawl-btn"
                    style={{ background: '#10b981', color: '#03120b' }}
                    onClick={() => sendDefense('slip')}
                  >
                    💨 {t('btnSlip')} [A]
                  </button>
                  <button
                    type="button"
                    className="brawl-btn"
                    style={{ background: '#38bdf8', color: '#03121a' }}
                    onClick={() => sendDefense('duck')}
                  >
                    ⬇️ {t('btnDuck')} [S]
                  </button>
                  <button
                    type="button"
                    className="brawl-btn brawl-btn--ghost"
                    onClick={() => sendDefense('guard')}
                  >
                    🛡️ {t('btnGuard')} [D]
                  </button>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(4, 1fr)',
                    gap: 10,
                  }}
                >
                  {(['jab', 'cross', 'hook', 'uppercut'] as const).map(
                    (st, idx) => {
                      const keys = ['J', 'K', 'L', 'U'];
                      return (
                        <button
                          key={st}
                          type="button"
                          className="brawl-btn"
                          style={{
                            background: counterActive ? '#f59e0b' : '#1e293b',
                            color: counterActive ? '#111' : '#f8fafc',
                            border: '1px solid #334155',
                          }}
                          onClick={() => sendStrike(st)}
                        >
                          🥊 {t(`strikes.${st}`)} [{keys[idx]}]
                        </button>
                      );
                    }
                  )}
                </div>
              </div>
            )}

            {/* Finished Match Overlay */}
            {match.status === 'finished' && (
              <div style={{ textAlign: 'center', padding: 16 }}>
                <h2 style={{ fontSize: 32, color: '#f59e0b', marginBottom: 8 }}>
                  {match.winner === 'draw'
                    ? t('drawResult')
                    : match.winner === mySlot
                      ? `🏆 ${t('youWin')}`
                      : t('rivalWins', { name: rival.name })}
                </h2>
                <p style={{ color: '#94a3b8', marginBottom: 18 }}>
                  {match.winReason === 'ko'
                    ? 'KNOCKOUT (KO)'
                    : t('decisionWin')}
                </p>
                <div className="brawl-row" style={{ justifyContent: 'center' }}>
                  <button
                    type="button"
                    className="brawl-cta"
                    style={{
                      border: 'none',
                      cursor: 'pointer',
                      fontWeight: 800,
                    }}
                    onClick={() => {
                      if (
                        mode === 'remote' &&
                        wsRef.current?.readyState === WebSocket.OPEN
                      ) {
                        wsRef.current.send(JSON.stringify({ type: 'rematch' }));
                      } else {
                        startSoloSpar(selectedLegend);
                      }
                    }}
                  >
                    {t('rematchBtn')}
                  </button>
                  <button
                    type="button"
                    className="brawl-btn brawl-btn--ghost"
                    onClick={() => setMode('lobby')}
                  >
                    {t('backLobbyBtn')}
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
