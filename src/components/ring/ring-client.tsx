'use client';

import Turnstile from '@/components/brawlverse/turnstile';
import { LocaleLink } from '@/i18n/navigation';
import { deviceId } from '@/lib/brawlverse/device';
import { mapRingEventToClipId } from '@/lib/coach/action-bridge';
import {
  analyzePoseFrame,
  createBiomechanicsState,
  type BiomechanicsState,
  type PoseLandmark,
} from '@/lib/coach/biomechanics';
import { BOXING_LEGENDS, type BoxingLegend } from '@/lib/coach/legends';
import {
  createInitialRecordBook,
  getBeltForElo,
  HONOR_MEDALS,
  RECORD_STORAGE_KEY,
  recordRingBoutResult,
  type FighterRecordBook,
  type HonorMedal,
} from '@/lib/coach/progression';
import type { LeaderboardEntry } from '@/lib/ring/leaderboard';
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
import {
  evaluateBoutWithAiReferee,
  type RefereeScorecard,
} from '@/lib/ring/referee';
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
  const [mySlot, setMySlot] = useState<RingSlot | 'SPECTATOR'>('A');
  const [spectatorsCount, setSpectatorsCount] = useState(0);
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [recordBook, setRecordBook] = useState<FighterRecordBook>(() =>
    createInitialRecordBook()
  );
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [myGlobalRank, setMyGlobalRank] = useState<number | null>(null);
  const [cloudSynced, setCloudSynced] = useState(false);
  const [lastBoutSummary, setLastBoutSummary] = useState<{
    scorecard: RefereeScorecard;
    eloDelta: number;
    newlyUnlocked: HonorMedal[];
  } | null>(null);
  const recordedBoutKeyRef = useRef<string>('');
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
    let localParsed: FighterRecordBook | null = null;
    try {
      const raw = window.localStorage.getItem(RECORD_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as FighterRecordBook;
        if (typeof parsed.elo === 'number') {
          localParsed = parsed;
          setRecordBook(parsed);
        }
      }
    } catch {
      // ignore localStorage errors
    }

    // Hydrate from Cloud Leaderboard & cross-device Fight Record
    const devId = deviceId();
    void fetch(`/api/ring/leaderboard?device_id=${encodeURIComponent(devId)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          data: {
            cloudSynced?: boolean;
            myRank?: number | null;
            myProfile?: {
              displayName: string;
              elo: number;
              wins: number;
              losses: number;
              draws: number;
              kos: number;
              streak: number;
              bestStreak: number;
              medals: string[];
            } | null;
            leaderboard?: LeaderboardEntry[];
          } | null
        ) => {
          if (!data) return;
          if (Array.isArray(data.leaderboard)) setLeaderboard(data.leaderboard);
          if (typeof data.myRank === 'number') setMyGlobalRank(data.myRank);
          if (data.cloudSynced) setCloudSynced(true);
          if (data.myProfile) {
            const cloudBouts =
              data.myProfile.wins +
              data.myProfile.losses +
              data.myProfile.draws;
            const localBouts = localParsed
              ? localParsed.wins + localParsed.losses + localParsed.draws
              : -1;
            if (cloudBouts >= localBouts) {
              const merged: FighterRecordBook = {
                elo: data.myProfile.elo,
                wins: data.myProfile.wins,
                losses: data.myProfile.losses,
                draws: data.myProfile.draws,
                kos: data.myProfile.kos,
                streak: data.myProfile.streak,
                bestStreak: data.myProfile.bestStreak,
                medals: data.myProfile.medals,
                recentBouts: localParsed?.recentBouts ?? [],
              };
              setRecordBook(merged);
              try {
                window.localStorage.setItem(
                  RECORD_STORAGE_KEY,
                  JSON.stringify(merged)
                );
              } catch {
                // ignore
              }
            }
          }
        }
      )
      .catch(() => {
        // offline fallback gracefully uses localStorage
      });

    return () => {
      stopCamera();
      closeWs();
    };
  }, [stopCamera, closeWs]);

  const sendStrike = useCallback(
    (strike: RingStrikeType) => {
      if (mySlot === 'SPECTATOR') return;
      if (mode === 'remote' && wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'strike', strike }));
        return;
      }
      setMatch((prev) => {
        if (!prev) return prev;
        return launchStrike(prev, 'A', strike, Date.now());
      });
    },
    [mode, mySlot]
  );

  const sendDefense = useCallback(
    (defense: RingDefenseType) => {
      if (mySlot === 'SPECTATOR') return;
      if (mode === 'remote' && wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'defend', defense }));
        return;
      }
      setMatch((prev) => {
        if (!prev) return prev;
        return resolveDefense(prev, 'A', defense, Date.now());
      });
    },
    [mode, mySlot]
  );

  /** Start Solo Mode A Reaction-Window Sparring against a Legend AI */
  const startSoloSpar = useCallback(
    (legend: BoxingLegend) => {
      closeWs();
      setSelectedLegend(legend);
      setMySlot('A');
      setSpectatorsCount(0);
      setLastBoutSummary(null);
      recordedBoutKeyRef.current = '';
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
      setLastBoutSummary(null);
      recordedBoutKeyRef.current = '';
      setTurnstileReset((n) => n + 1);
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
            turnstileToken,
          })
        );
      };

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data)) as
            | { type: 'welcome'; slot: RingSlot | 'SPECTATOR' }
            | {
                type: 'state';
                state: RingMatchState;
                spectatorsCount?: number;
              };
          if (msg.type === 'welcome') {
            setMySlot(msg.slot);
          } else if (msg.type === 'state') {
            setMatch(msg.state);
            if (typeof msg.spectatorsCount === 'number') {
              setSpectatorsCount(msg.spectatorsCount);
            }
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
    [closeWs, isZh, playerName, turnstileToken]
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
      const vision =
        await visionMod.FilesetResolver.forVisionTasks('/mediapipe/wasm');
      const modelUrl = '/models/pose_landmarker_lite.task';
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
      let lastDetectMs = 0;
      const loop = () => {
        const video = videoRef.current;
        if (!video || !streamRef.current) return;
        if (
          video.readyState >= 2 &&
          video.videoWidth > 0 &&
          video.currentTime !== lastVideoTime
        ) {
          lastVideoTime = video.currentTime;
          const nowTs = Math.max(performance.now(), lastDetectMs + 1);
          lastDetectMs = nowTs;
          try {
            const res = landmarker.detectForVideo(video, nowTs);
            if (res.landmarks && res.landmarks.length > 0) {
              const analyzed = analyzePoseFrame(
                bioRef.current,
                res.landmarks[0] as PoseLandmark[],
                nowTs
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
          } catch {
            // Keep RAF alive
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

  // Run Official AI Referee 10-Point Must Scorecard & persist Elo/Medals on match finish
  useEffect(() => {
    if (!match || match.status !== 'finished') return;
    const boutKey = `${match.roomCode}-${match.startedAtMs}-${match.endsAtMs}`;
    if (recordedBoutKeyRef.current === boutKey) return;
    recordedBoutKeyRef.current = boutKey;

    const scorecard = evaluateBoutWithAiReferee(match);
    if (mySlot === 'SPECTATOR') {
      setLastBoutSummary({ scorecard, eloDelta: 0, newlyUnlocked: [] });
      return;
    }

    const myFighter = match.players[mySlot];
    const oppFighter = match.players[mySlot === 'A' ? 'B' : 'A'];
    const outcome: 'W' | 'L' | 'D' =
      scorecard.winner === 'draw'
        ? 'D'
        : scorecard.winner === mySlot
          ? 'W'
          : 'L';
    if(mode==='remote' && (!myFighter.lastStrikeAtMs || !oppFighter.lastStrikeAtMs)){
      setLastBoutSummary({scorecard,eloDelta:0,newlyUnlocked:[]});
      return;
    }
    if(mode==='remote'){
      void fetch('/api/gym',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op:'bout',bout:boutKey,slot:mySlot,result:outcome,actions:[match.players.A.lastStrikeAtMs,match.players.B.lastStrikeAtMs]})}).catch(()=>undefined);
    }
    const opponentElo = mode === 'solo' ? selectedLegend.eloRating : 1200;

    setRecordBook((prev) => {
      const { next, eloDelta, newlyUnlocked } = recordRingBoutResult(prev, {
        opponentName: oppFighter.name,
        opponentElo,
        outcome,
        verdict: scorecard.verdict,
        isKo: scorecard.verdict === 'KO' || scorecard.verdict === 'TKO',
        perfectDodges: myFighter.perfectDodges,
        hpLeft: myFighter.hp,
      });
      try {
        window.localStorage.setItem(RECORD_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      // Sync updated Elo, record & medals to Cloud Postgres + refresh Global Top 50
      void fetch('/api/ring/leaderboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          device_id: deviceId(),
          displayName: myFighter.name || playerName.trim() || 'FEINT Boxer',
          elo: next.elo,
          wins: next.wins,
          losses: next.losses,
          draws: next.draws,
          kos: next.kos,
          streak: next.streak,
          bestStreak: next.bestStreak,
          medals: next.medals,
        }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then(
          (
            res: {
              cloudSynced?: boolean;
              myRank?: number | null;
              leaderboard?: LeaderboardEntry[];
            } | null
          ) => {
            if (!res) return;
            if (Array.isArray(res.leaderboard)) setLeaderboard(res.leaderboard);
            if (typeof res.myRank === 'number') setMyGlobalRank(res.myRank);
            if (res.cloudSynced) setCloudSynced(true);
          }
        )
        .catch(() => {
          // non-blocking
        });
      setLastBoutSummary({ scorecard, eloDelta, newlyUnlocked });
      return next;
    });
  }, [match, mode, mySlot, playerName, selectedLegend.eloRating]);

  const activeSlot: RingSlot = mySlot === 'B' ? 'B' : 'A';
  const me = match ? match.players[activeSlot] : null;
  const rival = match ? match.players[activeSlot === 'A' ? 'B' : 'A'] : null;
  const incomingAtMe =
    match && mySlot !== 'SPECTATOR' ? match.incoming[activeSlot] : null;
  const counterActive = Boolean(
    mySlot !== 'SPECTATOR' && me && me.counterWindowUntilMs > nowMs
  );
  const currentBelt = getBeltForElo(recordBook.elo);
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
        <section className="brawl-section" style={{ maxWidth: 1060 }}>
          <LocaleLink className="brawl-cta" href="/league">{isZh?'月度联赛 · 城市排名 · 俱乐部':'Monthly league · City rankings · Clubs'} →</LocaleLink>
          {/* Fighter Promotion Ladder & Honor Medals Strip */}
          <div
            className="brawl-panel"
            style={{
              maxWidth: 1020,
              borderColor: currentBelt.color,
              marginBottom: 24,
              padding: 18,
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 14,
              }}
            >
              <div>
                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 800,
                    letterSpacing: 1.2,
                    color: currentBelt.color,
                    textTransform: 'uppercase',
                  }}
                >
                  {isZh ? '官方拳击晋升档案' : 'OFFICIAL FIGHTER RECORD & RANK'}
                  {myGlobalRank ? (
                    <span style={{ color: '#38bdf8', marginLeft: 10 }}>
                      ·{' '}
                      {isZh
                        ? `全球第 #${myGlobalRank} 名`
                        : `GLOBAL #${myGlobalRank}`}
                    </span>
                  ) : null}
                  {cloudSynced ? (
                    <span style={{ color: '#34d399', marginLeft: 8 }}>
                      · ☁️ {isZh ? '云端同步' : 'CLOUD SYNC'}
                    </span>
                  ) : null}
                </div>
                <div
                  style={{
                    fontSize: 22,
                    fontWeight: 900,
                    color: '#f8fafc',
                    marginTop: 4,
                  }}
                >
                  {currentBelt.badge} {isZh ? currentBelt.zh : currentBelt.en}{' '}
                  <span style={{ color: '#f59e0b', fontSize: 16 }}>
                    · {recordBook.elo} Elo
                  </span>
                </div>
                <div style={{ fontSize: 13, color: '#94a3b8', marginTop: 4 }}>
                  {isZh
                    ? `战绩：${recordBook.wins} 胜 - ${recordBook.losses} 负 - ${recordBook.draws} 平（${recordBook.kos} KO） · 连胜 ${recordBook.streak}`
                    : `Record: ${recordBook.wins}W - ${recordBook.losses}L - ${recordBook.draws}D (${recordBook.kos} KOs) · Streak ${recordBook.streak}`}
                </div>
              </div>
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 8,
                  alignItems: 'center',
                }}
              >
                {HONOR_MEDALS.map((medal) => {
                  const unlocked = recordBook.medals.includes(medal.id);
                  return (
                    <span
                      key={medal.id}
                      title={isZh ? medal.zhDesc : medal.enDesc}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                        padding: '5px 10px',
                        borderRadius: 999,
                        fontSize: 12,
                        fontWeight: 700,
                        background: unlocked
                          ? 'rgba(245, 158, 11, 0.16)'
                          : 'rgba(30, 41, 59, 0.65)',
                        border: `1px solid ${unlocked ? '#f59e0b' : '#334155'}`,
                        color: unlocked ? '#fef08a' : '#64748b',
                        opacity: unlocked ? 1 : 0.65,
                      }}
                    >
                      <span>{medal.icon}</span>
                      <span>{isZh ? medal.zhTitle : medal.enTitle}</span>
                    </span>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Remote 1v1 Cloudflare Durable Object Room Card */}
          <div
            className="brawl-panel"
            style={{ maxWidth: 1020, borderColor: '#f59e0b', marginBottom: 32 }}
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
                CLOUDFLARE DURABLE OBJECTS · MODE A · LIVE SPECTATORS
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
            <div style={{ marginTop: 12 }}>
              <Turnstile
                onToken={setTurnstileToken}
                resetKey={turnstileReset}
              />
            </div>
          </div>

          {/* Instant Solo Mode A Sparring vs 8 World-Class Comic Archetypes */}
          <h2 className="brawl-h2">{t('soloTitle')}</h2>
          <p className="brawl-note" style={{ marginBottom: 22 }}>
            {t('soloSub')}
          </p>
          <div className="brawl-cards">
            {BOXING_LEGENDS.map((legend) => {
              const name = isZh ? legend.zhName : legend.name;
              const style = isZh ? legend.zhStyle : legend.style;
              const inspired = isZh ? legend.zhInspiredBy : legend.inspiredBy;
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
                        position: 'relative',
                        width: '100%',
                        aspectRatio: '16 / 10',
                        borderRadius: 10,
                        overflow: 'hidden',
                        marginBottom: 12,
                        border: `1px solid ${legend.accentColor}55`,
                        background: '#0b1220',
                      }}
                    >
                      <img
                        src={legend.portrait}
                        alt={name}
                        style={{
                          width: '100%',
                          height: '100%',
                          objectFit: 'cover',
                          objectPosition: 'top center',
                        }}
                      />
                      <span
                        style={{
                          position: 'absolute',
                          top: 8,
                          left: 8,
                          padding: '3px 8px',
                          borderRadius: 6,
                          fontSize: 10,
                          fontWeight: 800,
                          background:
                            legend.division === 'women'
                              ? 'rgba(244, 63, 94, 0.92)'
                              : 'rgba(15, 23, 42, 0.86)',
                          color: '#fff',
                          letterSpacing: 0.8,
                        }}
                      >
                        {legend.division === 'women'
                          ? isZh
                            ? '女子组'
                            : "WOMEN'S"
                          : isZh
                            ? '男子组'
                            : "MEN'S"}
                      </span>
                      <span
                        style={{
                          position: 'absolute',
                          top: 8,
                          right: 8,
                          padding: '3px 8px',
                          borderRadius: 6,
                          fontSize: 10,
                          fontWeight: 800,
                          background: 'rgba(15, 23, 42, 0.86)',
                          color: '#f59e0b',
                        }}
                      >
                        {legend.eloRating} Elo
                      </span>
                    </div>
                    <div
                      style={{
                        fontSize: 11,
                        fontWeight: 800,
                        color: legend.accentColor,
                        letterSpacing: 0.8,
                      }}
                    >
                      {inspired}
                    </div>
                    <h3
                      style={{ fontSize: 20, color: '#f8fafc', marginTop: 4 }}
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

          {/* Global Top 50 Championship Belt Leaderboard */}
          {leaderboard.length > 0 && (
            <div
              className="brawl-panel"
              style={{
                maxWidth: 1020,
                borderColor: '#f59e0b',
                marginTop: 40,
                padding: 20,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 10,
                  marginBottom: 16,
                }}
              >
                <div>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 800,
                      letterSpacing: 1.4,
                      color: '#f59e0b',
                      textTransform: 'uppercase',
                    }}
                  >
                    🏆{' '}
                    {isZh
                      ? 'GLOBAL BELT RANKINGS · TOP 50'
                      : 'GLOBAL BELT RANKINGS · TOP 50'}
                  </span>
                  <h2
                    style={{
                      fontSize: 22,
                      fontWeight: 900,
                      color: '#f8fafc',
                      marginTop: 4,
                    }}
                  >
                    {isZh
                      ? '全球金腰带天梯榜'
                      : 'Global Championship Leaderboard'}
                  </h2>
                </div>
                <span style={{ fontSize: 12, color: '#94a3b8' }}>
                  {isZh
                    ? '每场赛后自动云端同步 Elo、战绩与荣誉勋章'
                    : 'Auto-synced to cloud after every official bout'}
                </span>
              </div>

              <div style={{ overflowX: 'auto' }}>
                <table
                  style={{
                    width: '100%',
                    borderCollapse: 'collapse',
                    fontSize: 13,
                    textAlign: 'left',
                  }}
                >
                  <thead>
                    <tr
                      style={{
                        borderBottom: '1px solid #1e293b',
                        color: '#94a3b8',
                        fontSize: 11,
                        textTransform: 'uppercase',
                      }}
                    >
                      <th style={{ padding: '8px 10px' }}>#</th>
                      <th style={{ padding: '8px 10px' }}>
                        {isZh ? '拳手' : 'Fighter'}
                      </th>
                      <th style={{ padding: '8px 10px' }}>
                        {isZh ? '金腰带段位' : 'Belt'}
                      </th>
                      <th style={{ padding: '8px 10px' }}>Elo</th>
                      <th style={{ padding: '8px 10px' }}>
                        {isZh ? '战绩 (KO)' : 'Record (KO)'}
                      </th>
                      <th style={{ padding: '8px 10px' }}>
                        {isZh ? '勋章' : 'Medals'}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {leaderboard.map((row) => (
                      <tr
                        key={`${row.identityKey}-${row.rank}`}
                        style={{
                          borderBottom: '1px solid #111827',
                          background: row.isMe
                            ? 'rgba(16, 185, 129, 0.14)'
                            : 'transparent',
                        }}
                      >
                        <td
                          style={{
                            padding: '10px',
                            fontWeight: 900,
                            color: row.rank <= 3 ? '#f59e0b' : '#cbd5e1',
                          }}
                        >
                          #{row.rank}
                        </td>
                        <td
                          style={{
                            padding: '10px',
                            fontWeight: 800,
                            color: '#f8fafc',
                          }}
                        >
                          {row.displayName}{' '}
                          {row.isMe && (
                            <span
                              style={{
                                marginLeft: 6,
                                padding: '2px 6px',
                                borderRadius: 4,
                                fontSize: 10,
                                background: '#10b981',
                                color: '#03120b',
                              }}
                            >
                              {isZh ? '你' : 'YOU'}
                            </span>
                          )}
                          {row.isAi && (
                            <span
                              style={{
                                marginLeft: 6,
                                padding: '2px 6px',
                                borderRadius: 4,
                                fontSize: 10,
                                background: '#1e293b',
                                color: '#94a3b8',
                              }}
                            >
                              AI
                            </span>
                          )}
                        </td>
                        <td
                          style={{
                            padding: '10px',
                            color: row.beltColor,
                            fontWeight: 700,
                          }}
                        >
                          {row.beltBadge} {isZh ? row.beltZh : row.beltEn}
                        </td>
                        <td
                          style={{
                            padding: '10px',
                            fontWeight: 900,
                            color: '#f59e0b',
                          }}
                        >
                          {row.elo}
                        </td>
                        <td style={{ padding: '10px', color: '#cbd5e1' }}>
                          {row.wins}W-{row.losses}L-{row.draws}D ({row.kos} KO)
                        </td>
                        <td style={{ padding: '10px', color: '#fef08a' }}>
                          🎖️ {row.medalsCount}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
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
                  <span
                    style={{
                      fontSize: 12,
                      fontWeight: 700,
                      color: '#38bdf8',
                      background: 'rgba(56, 189, 248, 0.14)',
                      border: '1px solid #0284c7',
                      padding: '4px 10px',
                      borderRadius: 999,
                    }}
                  >
                    👁️ {spectatorsCount} {isZh ? '观战' : 'Watching'}
                  </span>
                )}
                {mySlot === 'SPECTATOR' && (
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 800,
                      color: '#f59e0b',
                      padding: '4px 8px',
                      borderRadius: 6,
                      border: '1px solid #f59e0b',
                    }}
                  >
                    {isZh ? '观众席直播视角' : 'LIVE SPECTATOR VIEW'}
                  </span>
                )}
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

            {/* Live Visual Boxing Ring Stage (linked to 27-clip Mixamo Action Library) */}
            {match.status !== 'waiting' && (
              <div
                style={{
                  position: 'relative',
                  display: 'grid',
                  gridTemplateColumns: '1fr auto 1fr',
                  alignItems: 'center',
                  gap: 14,
                  background:
                    'radial-gradient(circle at 50% 30%, rgba(249, 115, 22, 0.16), #070b14 70%)',
                  border: '1px solid #1e293b',
                  borderRadius: 14,
                  padding: '14px 16px',
                  marginBottom: 16,
                  overflow: 'hidden',
                }}
              >
                {/* Corner A Fighter Visual */}
                <div style={{ textAlign: 'center' }}>
                  <div
                    style={{
                      width: 112,
                      height: 76,
                      margin: '0 auto 6px',
                      borderRadius: 10,
                      overflow: 'hidden',
                      border: `2px solid ${
                        match.lastEvent?.actor === activeSlot
                          ? '#10b981'
                          : '#334155'
                      }`,
                      transform:
                        match.lastEvent?.actor === activeSlot
                          ? 'translateX(10px) scale(1.04)'
                          : incomingAtMe
                            ? 'translateX(-6px)'
                            : 'none',
                      transition: 'transform 0.18s ease',
                    }}
                  >
                    <img
                      src="/brawlverse/assets/legends/kodiak-peekaboo.jpg"
                      alt={me.name}
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                        objectPosition: 'top center',
                      }}
                    />
                  </div>
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 800,
                      color: '#34d399',
                    }}
                  >
                    {me.name}
                  </div>
                </div>

                {/* Center Live Action Clip Telemetry */}
                <div style={{ textAlign: 'center' }}>
                  <div
                    style={{
                      fontSize: 10,
                      fontWeight: 800,
                      letterSpacing: 1.2,
                      color: '#f97316',
                    }}
                  >
                    LIVE ACTION CLIP
                  </div>
                  <div
                    style={{
                      marginTop: 4,
                      padding: '4px 10px',
                      borderRadius: 999,
                      background: 'rgba(15, 23, 42, 0.9)',
                      border: '1px solid #f59e0b',
                      color: '#fef08a',
                      fontSize: 11,
                      fontWeight: 800,
                      fontFamily: 'monospace',
                    }}
                  >
                    {match.status === 'finished'
                      ? mapRingEventToClipId(
                          match.winReason === 'ko' ? 'ko' : 'victory'
                        )
                      : incomingAtMe
                        ? mapRingEventToClipId(incomingAtMe.strike)
                        : counterActive
                          ? mapRingEventToClipId('slip')
                          : mapRingEventToClipId('idle')}
                  </div>
                </div>

                {/* Corner B / Rival Fighter Visual */}
                <div style={{ textAlign: 'center' }}>
                  <div
                    style={{
                      width: 112,
                      height: 76,
                      margin: '0 auto 6px',
                      borderRadius: 10,
                      overflow: 'hidden',
                      border: `2px solid ${
                        incomingAtMe ? '#ef4444' : '#334155'
                      }`,
                      transform: incomingAtMe
                        ? 'translateX(-10px) scale(1.04)'
                        : match.lastEvent?.actor === activeSlot
                          ? 'translateX(6px)'
                          : 'none',
                      transition: 'transform 0.18s ease',
                    }}
                  >
                    <img
                      src={selectedLegend.portrait}
                      alt={rival.name}
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                        objectPosition: 'top center',
                      }}
                    />
                  </div>
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 800,
                      color: '#f87171',
                    }}
                  >
                    {rival.name}
                  </div>
                </div>
              </div>
            )}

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

            {/* Defense & Strike Controls (hidden for live spectators) */}
            {match.status === 'fighting' && mySlot !== 'SPECTATOR' && (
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

            {/* Finished Match Overlay — Official AI Referee Scorecard & Elo/Medals */}
            {match.status === 'finished' && (
              <div style={{ textAlign: 'center', padding: 16 }}>
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 800,
                    letterSpacing: 1.5,
                    color: '#38bdf8',
                    marginBottom: 6,
                  }}
                >
                  {isZh
                    ? 'OFFICIAL AI REFEREE · 10 分必给制官方裁决'
                    : 'OFFICIAL AI REFEREE · 10-POINT MUST VERDICT'}
                </div>
                <h2 style={{ fontSize: 30, color: '#f59e0b', marginBottom: 6 }}>
                  {match.winner === 'draw'
                    ? t('drawResult')
                    : mySlot === 'SPECTATOR'
                      ? `🏆 ${match.players[match.winner === 'B' ? 'B' : 'A'].name}`
                      : match.winner === mySlot
                        ? `🏆 ${t('youWin')}`
                        : t('rivalWins', { name: rival.name })}
                </h2>

                {lastBoutSummary && (
                  <>
                    <p
                      style={{
                        color: '#e2e8f0',
                        fontWeight: 700,
                        marginBottom: 14,
                      }}
                    >
                      [{lastBoutSummary.scorecard.verdict}]{' '}
                      {isZh
                        ? lastBoutSummary.scorecard.summaryZh
                        : lastBoutSummary.scorecard.summaryEn}
                    </p>

                    {/* 3-Judge Official Scorecard Grid */}
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns:
                          'repeat(auto-fit, minmax(180px, 1fr))',
                        gap: 10,
                        marginBottom: 14,
                        textAlign: 'left',
                      }}
                    >
                      {lastBoutSummary.scorecard.judges.map((j) => (
                        <div
                          key={j.judgeName}
                          style={{
                            background: '#0f172a',
                            border: '1px solid #334155',
                            borderRadius: 10,
                            padding: '10px 12px',
                          }}
                        >
                          <div
                            style={{
                              fontSize: 11,
                              color: '#94a3b8',
                              fontWeight: 700,
                            }}
                          >
                            {isZh ? j.zhJudgeName : j.judgeName}
                          </div>
                          <div
                            style={{
                              fontSize: 20,
                              fontWeight: 900,
                              color: '#f8fafc',
                              marginTop: 4,
                            }}
                          >
                            {j.scoreA} - {j.scoreB}
                          </div>
                          <div style={{ fontSize: 11, color: '#f59e0b' }}>
                            {j.winner === 'draw'
                              ? isZh
                                ? '平局'
                                : 'Even'
                              : `${match.players[j.winner].name}`}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Referee Cautions / Notes */}
                    <div
                      style={{
                        background: '#0b1220',
                        border: '1px solid #1e293b',
                        borderRadius: 10,
                        padding: '10px 14px',
                        marginBottom: 14,
                        textAlign: 'left',
                        fontSize: 12,
                        color: '#cbd5e1',
                      }}
                    >
                      {(isZh
                        ? lastBoutSummary.scorecard.zhWarnings
                        : lastBoutSummary.scorecard.warnings
                      ).map((w, idx) => (
                        <div key={idx}>⚖️ {w}</div>
                      ))}
                    </div>

                    {/* Elo Delta & Newly Unlocked Honor Medals */}
                    {mySlot !== 'SPECTATOR' && (
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'center',
                          alignItems: 'center',
                          flexWrap: 'wrap',
                          gap: 10,
                          marginBottom: 18,
                        }}
                      >
                        <span
                          style={{
                            padding: '6px 12px',
                            borderRadius: 999,
                            fontWeight: 800,
                            fontSize: 13,
                            background:
                              lastBoutSummary.eloDelta >= 0
                                ? 'rgba(16, 185, 129, 0.16)'
                                : 'rgba(239, 68, 68, 0.16)',
                            border: `1px solid ${lastBoutSummary.eloDelta >= 0 ? '#10b981' : '#ef4444'}`,
                            color:
                              lastBoutSummary.eloDelta >= 0
                                ? '#34d399'
                                : '#f87171',
                          }}
                        >
                          {lastBoutSummary.eloDelta >= 0 ? '+' : ''}
                          {lastBoutSummary.eloDelta} Elo → {recordBook.elo} Elo
                          ({currentBelt.badge}{' '}
                          {isZh ? currentBelt.zh : currentBelt.en})
                        </span>
                        {lastBoutSummary.newlyUnlocked.map((medal) => (
                          <span
                            key={medal.id}
                            style={{
                              padding: '6px 12px',
                              borderRadius: 999,
                              fontWeight: 800,
                              fontSize: 13,
                              background: 'rgba(245, 158, 11, 0.2)',
                              border: '1px solid #f59e0b',
                              color: '#fef08a',
                            }}
                          >
                            🎖️ {isZh ? '解锁新勋章：' : 'NEW MEDAL: '}
                            {medal.icon} {isZh ? medal.zhTitle : medal.enTitle}
                          </span>
                        ))}
                      </div>
                    )}
                  </>
                )}

                <div className="brawl-row" style={{ justifyContent: 'center' }}>
                  {mySlot !== 'SPECTATOR' && (
                    <button
                      type="button"
                      className="brawl-cta"
                      style={{
                        border: 'none',
                        cursor: 'pointer',
                        fontWeight: 800,
                      }}
                      onClick={() => {
                        setLastBoutSummary(null);
                        recordedBoutKeyRef.current = '';
                        if (
                          mode === 'remote' &&
                          wsRef.current?.readyState === WebSocket.OPEN
                        ) {
                          wsRef.current.send(
                            JSON.stringify({ type: 'rematch' })
                          );
                        } else {
                          startSoloSpar(selectedLegend);
                        }
                      }}
                    >
                      {t('rematchBtn')}
                    </button>
                  )}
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
