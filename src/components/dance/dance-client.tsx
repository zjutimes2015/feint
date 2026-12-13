'use client';

import type { PoseLandmark } from '@/lib/coach/biomechanics';
import {
  CHORUS_BPM,
  CHORUS_DURATION_SEC,
  computeSixAxisSummary,
  createDanceSessionState,
  getStepForElapsedSec,
  ORIGINAL_CHORUS_STEPS,
  scoreDanceFrame,
  type DanceSessionState,
  type SixAxisScores,
} from '@/lib/dance/choreography';
import { useMembership } from '@/components/brawlverse/membership-provider';
import { LocaleLink } from '@/i18n/navigation';
import { Routes } from '@/routes';
import { useLocale } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';

interface AvatarTheme {
  id: string;
  enName: string;
  zhName: string;
  primary: string;
  secondary: string;
  glow: string;
  portrait: string;
}

const AVATAR_THEMES: AvatarTheme[] = [
  {
    id: 'mulan',
    enName: 'Crimson Mulan',
    zhName: '赤焰 · 木兰',
    primary: '#f43f5e',
    secondary: '#f59e0b',
    glow: 'rgba(244, 63, 94, 0.55)',
    portrait: '/brawlverse/assets/legends/crimson-mulan.jpg',
  },
  {
    id: 'kate',
    enName: 'Emerald Kate',
    zhName: '疾风 · 凯特',
    primary: '#10b981',
    secondary: '#38bdf8',
    glow: 'rgba(16, 185, 129, 0.55)',
    portrait: '/brawlverse/assets/legends/emerald-kate.jpg',
  },
  {
    id: 'zephyr',
    enName: 'Neon Zephyr',
    zhName: '蝶影 · 阿利',
    primary: '#38bdf8',
    secondary: '#a855f7',
    glow: 'rgba(56, 189, 248, 0.55)',
    portrait: '/brawlverse/assets/legends/zephyr-butterfly.jpg',
  },
  {
    id: 'kodiak',
    enName: 'Iron Kodiak',
    zhName: '黑铁 · 窥视者',
    primary: '#f97316',
    secondary: '#eab308',
    glow: 'rgba(249, 115, 22, 0.55)',
    portrait: '/brawlverse/assets/legends/kodiak-peekaboo.jpg',
  },
];

const BODY_EDGES: [number, number][] = [
  [11, 12],
  [11, 13],
  [13, 15],
  [12, 14],
  [14, 16],
  [11, 23],
  [12, 24],
  [23, 24],
  [23, 25],
  [25, 27],
  [24, 26],
  [26, 28],
];

const RETENTION_KEY = 'feint_dance_retention_v1';

interface DanceRetention {
  runs: number;
  bestScore: number;
}

function playSynthBeat(
  ctx: AudioContext,
  beatIndex: number,
  audioDest?: MediaStreamAudioDestinationNode | null
) {
  const now = ctx.currentTime;
  const isDownbeat = beatIndex % 4 === 0;
  const isSnare = beatIndex % 2 === 1;

  // Punchy 120 BPM Kick
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(isDownbeat ? 155 : 125, now);
  osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
  gain.gain.setValueAtTime(isDownbeat ? 0.32 : 0.22, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
  osc.connect(gain);
  gain.connect(ctx.destination);
  if (audioDest) gain.connect(audioDest);
  osc.start(now);
  osc.stop(now + 0.17);

  // Crisp Hi-hat / Snare Accent
  if (isSnare) {
    const hat = ctx.createOscillator();
    const hGain = ctx.createGain();
    hat.type = 'triangle';
    hat.frequency.setValueAtTime(420, now);
    hat.frequency.exponentialRampToValueAtTime(180, now + 0.08);
    hGain.gain.setValueAtTime(0.14, now);
    hGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    hat.connect(hGain);
    hGain.connect(ctx.destination);
    if (audioDest) hGain.connect(audioDest);
    hat.start(now);
    hat.stop(now + 0.1);
  }
}

function trackDanceEvent(
  event: 'start' | 'complete' | 'download' | 'share',
  payload: Record<string, unknown> = {}
) {
  try {
    void fetch('/api/dance/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event, ...payload }),
      keepalive: true,
    });
  } catch {
    // non-blocking analytics
  }
}

function pickBestHighlightMime(): { mimeType: string; ext: 'mp4' | 'webm' } {
  if (typeof MediaRecorder === 'undefined') {
    return { mimeType: 'video/mp4', ext: 'mp4' };
  }
  const isAppleMobile =
    typeof navigator !== 'undefined' &&
    /iPad|iPhone|iPod|Macintosh/i.test(navigator.userAgent) &&
    /Safari/i.test(navigator.userAgent) &&
    !/Chrome|CriOS|FxiOS/i.test(navigator.userAgent);

  const candidates: Array<{ mimeType: string; ext: 'mp4' | 'webm' }> =
    isAppleMobile
      ? [
          { mimeType: 'video/mp4;codecs=avc1.42E01E', ext: 'mp4' },
          { mimeType: 'video/mp4', ext: 'mp4' },
          { mimeType: 'video/webm;codecs=vp9', ext: 'webm' },
          { mimeType: 'video/webm', ext: 'webm' },
        ]
      : [
          { mimeType: 'video/mp4;codecs=avc1.42E01E', ext: 'mp4' },
          { mimeType: 'video/mp4', ext: 'mp4' },
          { mimeType: 'video/webm;codecs=vp9', ext: 'webm' },
          { mimeType: 'video/webm;codecs=vp8', ext: 'webm' },
          { mimeType: 'video/webm', ext: 'webm' },
        ];

  for (const c of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(c.mimeType)) return c;
    } catch {
      // continue
    }
  }
  return { mimeType: '', ext: isAppleMobile ? 'mp4' : 'webm' };
}

export default function DanceClient() {
  const locale = useLocale();
  const isZh = locale === 'zh';
  const {
    isVip,
    role,
    danceUsed,
    danceLimit,
    consumeDanceQuota,
    openUpgradeModal,
  } = useMembership();

  const [stage, setStage] = useState<'ready' | 'dancing' | 'result'>('ready');
  const [theme, setTheme] = useState<AvatarTheme>(AVATAR_THEMES[0]);
  const [beatMuted, setBeatMuted] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [liveScore, setLiveScore] = useState(0);
  const [liveCombo, setLiveCombo] = useState(0);
  const [cameraBanner, setCameraBanner] = useState('');
  const [summary, setSummary] = useState<SixAxisScores | null>(null);
  const [highlightUrl, setHighlightUrl] = useState<string | null>(null);
  const [highlightExt, setHighlightExt] = useState<'mp4' | 'webm'>('mp4');
  const [recordError, setRecordError] = useState('');
  const [shareMsg, setShareMsg] = useState('');
  const [retention, setRetention] = useState<DanceRetention>({
    runs: 0,
    bestScore: 0,
  });

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const simRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioDestRef = useRef<MediaStreamAudioDestinationNode | null>(null);
  const beatTimerRef = useRef<number | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordStartedRef = useRef<boolean>(false);
  const recordStoppedRef = useRef<boolean>(false);
  const modeRef = useRef<'camera' | 'demo'>('camera');
  const chunksRef = useRef<Blob[]>([]);
  const highlightBlobRef = useRef<Blob | null>(null);
  const wakeLockRef = useRef<{ release?: () => Promise<void> } | null>(null);
  const danceStateRef = useRef<DanceSessionState>(createDanceSessionState());
  const startedAtRef = useRef<number>(0);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(RETENTION_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as DanceRetention;
        if (typeof parsed.runs === 'number') setRetention(parsed);
      }
    } catch {
      // ignore
    }
  }, []);

  const stopAll = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (simRef.current !== null) {
      window.clearInterval(simRef.current);
      simRef.current = null;
    }
    if (beatTimerRef.current !== null) {
      window.clearInterval(beatTimerRef.current);
      beatTimerRef.current = null;
    }
    if (streamRef.current) {
      for (const tr of streamRef.current.getTracks()) tr.stop();
      streamRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    if (wakeLockRef.current?.release) {
      wakeLockRef.current.release().catch(() => {});
      wakeLockRef.current = null;
    }
  }, []);

  useEffect(() => () => stopAll(), [stopAll]);

  const drawComicAvatarFrame = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      pts: PoseLandmark[],
      elapsed: number,
      matched: boolean,
      activeTheme: AvatarTheme,
      combo: number
    ) => {
      const w = ctx.canvas.width;
      const h = ctx.canvas.height;
      const step = getStepForElapsedSec(elapsed);
      const pulse =
        Math.sin(elapsed * (CHORUS_BPM / 60) * Math.PI * 2) * 0.5 + 0.5;

      // 1. Cyber-Comic Neon Stage Backdrop (Zero real face / messy room exposed!)
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#070a14');
      bg.addColorStop(1, '#120820');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Pulsing radial spotlight
      const rad = ctx.createRadialGradient(
        w * 0.5,
        h * 0.42,
        20,
        w * 0.5,
        h * 0.45,
        260 + pulse * 40
      );
      rad.addColorStop(0, activeTheme.glow);
      rad.addColorStop(1, 'transparent');
      ctx.fillStyle = rad;
      ctx.fillRect(0, 0, w, h);

      // Neon dancefloor grid lines
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1;
      for (let y = h * 0.72; y < h; y += 22) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // 2. Stylized Comic Avatar Silhouette driven by real 33 landmarks
      const mirrorX = (x: number) => (1 - x) * w;

      // Glowing outer aura
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.shadowColor = matched ? activeTheme.primary : '#64748b';
      ctx.shadowBlur = matched ? 22 : 8;

      // Torso Comic Armor Fill
      const ls = pts[11];
      const rs = pts[12];
      const lh = pts[23];
      const rh = pts[24];
      if (ls && rs && lh && rh) {
        ctx.fillStyle = `${activeTheme.primary}cc`;
        ctx.beginPath();
        ctx.moveTo(mirrorX(ls.x), ls.y * h);
        ctx.lineTo(mirrorX(rs.x), rs.y * h);
        ctx.lineTo(mirrorX(rh.x), rh.y * h);
        ctx.lineTo(mirrorX(lh.x), lh.y * h);
        ctx.closePath();
        ctx.fill();
      }

      // Bold comic ink limbs
      for (const [a, b] of BODY_EDGES) {
        const pa = pts[a];
        const pb = pts[b];
        if (!pa || !pb) continue;
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 18;
        ctx.beginPath();
        ctx.moveTo(mirrorX(pa.x), pa.y * h);
        ctx.lineTo(mirrorX(pb.x), pb.y * h);
        ctx.stroke();

        ctx.strokeStyle = matched ? activeTheme.primary : activeTheme.secondary;
        ctx.lineWidth = 11;
        ctx.beginPath();
        ctx.moveTo(mirrorX(pa.x), pa.y * h);
        ctx.lineTo(mirrorX(pb.x), pb.y * h);
        ctx.stroke();
      }

      // Comic Head Mask / Visor (Zero real face!)
      const nose = pts[0];
      if (nose) {
        const hx = mirrorX(nose.x);
        const hy = nose.y * h;
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = activeTheme.secondary;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(hx, hy, 28, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Glowing Cyber Visor Eyes
        ctx.fillStyle = matched ? '#fef08a' : activeTheme.primary;
        ctx.fillRect(hx - 15, hy - 5, 30, 8);
      }

      // Glowing Hand Energy Orbs
      for (const wi of [15, 16]) {
        const wr = pts[wi];
        if (!wr) continue;
        ctx.fillStyle = activeTheme.secondary;
        ctx.beginPath();
        ctx.arc(mirrorX(wr.x), wr.y * h, matched ? 13 : 9, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.shadowBlur = 0;

      // 3. Burn-in Viral Share HUD & Watermark into the 15s Highlight Video!
      ctx.fillStyle = 'rgba(9, 13, 22, 0.78)';
      ctx.fillRect(14, 14, 240, 56);
      ctx.fillStyle = activeTheme.secondary;
      ctx.font = '900 13px system-ui, sans-serif';
      ctx.fillText('FEINT DANCE · 120 BPM', 24, 34);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '800 16px system-ui, sans-serif';
      ctx.fillText(
        `${isZh ? step.zhName : step.enName}  ·  ${combo}x COMBO`,
        24,
        58
      );

      // Bottom-right viral watermark
      ctx.fillStyle = 'rgba(249, 115, 22, 0.92)';
      ctx.font = '900 14px system-ui, sans-serif';
      ctx.fillText('WWW.FEINT.TV/DANCE', w - 185, h - 18);
    },
    [isZh]
  );

  const finishDance = useCallback(() => {
    stopAll();
    const computed = computeSixAxisSummary(danceStateRef.current);
    setSummary(computed);
    setStage('result');

    setRetention((prev) => {
      const next: DanceRetention = {
        runs: prev.runs + 1,
        bestScore: Math.max(prev.bestScore, computed.overall),
      };
      try {
        window.localStorage.setItem(RETENTION_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      trackDanceEvent('complete', {
        mode: modeRef.current,
        score: computed.overall,
        grade: computed.grade,
        runs: next.runs,
      });
      return next;
    });
  }, [stopAll]);

  const startHighlightRecording = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined') {
      setRecordError(
        isZh
          ? '当前浏览器不支持直录高光视频，可使用手机自带录屏功能或切换 Chrome / 最新版 Safari。'
          : 'Your browser does not support in-page highlight recording. Please use system screen recording or Chrome / latest Safari.'
      );
      return;
    }
    try {
      const videoStream = canvas.captureStream(24);
      const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];
      const audioTracks = audioDestRef.current?.stream.getAudioTracks() || [];
      if (audioTracks.length > 0) {
        tracks.push(...audioTracks);
      }
      const mixedStream = new MediaStream(tracks);
      const { mimeType, ext } = pickBestHighlightMime();
      setHighlightExt(ext);
      const rec = mimeType
        ? new MediaRecorder(mixedStream, { mimeType })
        : new MediaRecorder(mixedStream);
      chunksRef.current = [];
      highlightBlobRef.current = null;
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        if (chunksRef.current.length > 0) {
          const finalType =
            mimeType || (ext === 'mp4' ? 'video/mp4' : 'video/webm');
          const blob = new Blob(chunksRef.current, { type: finalType });
          highlightBlobRef.current = blob;
          setHighlightUrl(URL.createObjectURL(blob));
        } else {
          setRecordError(
            isZh
              ? '视频生成为空（部分旧版 iOS WebView 限制录制），可使用手机系统录屏保存。'
              : 'Highlight clip buffer was empty on this browser. Please use device screen recording.'
          );
        }
      };
      rec.start(500);
      recorderRef.current = rec;
    } catch {
      setRecordError(
        isZh
          ? '当前设备不支持自动录制成片，可使用手机系统录屏保存。'
          : 'Auto highlight recording is unavailable on this device. Please use system screen recording.'
      );
    }
  }, [isZh]);

  const ensureHighlightWindow = useCallback(
    (elapsed: number, poseReady: boolean) => {
      // Wait for first detected pose & chorus window [5s..20s] => true 15s highlight reel, zero black intro
      if (
        poseReady &&
        !recordStartedRef.current &&
        elapsed >= 5 &&
        elapsed < 20
      ) {
        recordStartedRef.current = true;
        startHighlightRecording();
      } else if (
        recordStartedRef.current &&
        !recordStoppedRef.current &&
        elapsed >= 20
      ) {
        recordStoppedRef.current = true;
        if (recorderRef.current && recorderRef.current.state !== 'inactive') {
          try {
            recorderRef.current.stop();
          } catch {
            // ignore
          }
        }
      }
    },
    [startHighlightRecording]
  );

  const shareHighlightClip = useCallback(async () => {
    const blob = highlightBlobRef.current;
    if (!blob || !summary) return;
    trackDanceEvent('share', {
      mode: modeRef.current,
      score: summary.overall,
      grade: summary.grade,
      ext: highlightExt,
    });
    const filename = `feint-dance-${summary.grade}-${summary.overall}.${highlightExt}`;
    const file = new File([blob], filename, {
      type: blob.type || (highlightExt === 'mp4' ? 'video/mp4' : 'video/webm'),
    });
    try {
      if (
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function' &&
        navigator.canShare?.({ files: [file] })
      ) {
        await navigator.share({
          title: 'FEINT DANCE Highlight',
          text: isZh
            ? `我在 FEINT DANCE 跳出 ${summary.grade}（${summary.overall}分）！来挑战 www.feint.tv/zh/dance`
            : `I scored ${summary.grade} (${summary.overall}/100) on FEINT DANCE! Try www.feint.tv/en/dance`,
          files: [file],
        });
        setShareMsg(
          isZh ? '✅ 已调起系统分享 / 保存相册' : '✅ Shared / Saved!'
        );
        return;
      }
    } catch {
      // User cancelled share sheet or unsupported
    }
    setShareMsg(
      isZh
        ? '请点击下方绿色按钮直接下载视频'
        : 'Use the green Download button below to save your clip.'
    );
  }, [highlightExt, isZh, summary]);

  const startBeatClock = useCallback(() => {
    audioDestRef.current = null;
    if (!beatMuted) {
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        const ctx = new AudioCtx();
        void ctx.resume().catch(() => {});
        const dest = ctx.createMediaStreamDestination();
        audioCtxRef.current = ctx;
        audioDestRef.current = dest;
        let beat = 0;
        playSynthBeat(ctx, beat, dest);
        beatTimerRef.current = window.setInterval(
          () => {
            beat += 1;
            playSynthBeat(ctx, beat, dest);
          },
          (60 / CHORUS_BPM) * 1000
        );
      } catch {
        // ignore audio errors
      }
    }
  }, [beatMuted]);

  const startDanceSession = useCallback(
    async (useSimulator: boolean) => {
      if (!useSimulator && !consumeDanceQuota()) {
        return;
      }
      stopAll();
      if (highlightUrl) {
        URL.revokeObjectURL(highlightUrl);
        setHighlightUrl(null);
      }
      danceStateRef.current = createDanceSessionState();
      recordStartedRef.current = false;
      recordStoppedRef.current = false;
      modeRef.current = useSimulator ? 'demo' : 'camera';
      trackDanceEvent('start', { mode: modeRef.current });
      setSummary(null);
      setRecordError('');
      setShareMsg('');
      setElapsedSec(0);
      setLiveScore(0);
      setLiveCombo(0);
      setCameraBanner(
        useSimulator
          ? isZh
            ? '🤖 正在运行 AI 漫画舞者演示模式（第 5-20 秒自动录制 9:16 带声高光片）'
            : '🤖 Running Comic Dancer Demo Mode (auto-recording 9:16 15s highlight with audio)'
          : isZh
            ? '📷 正在启动本地 MediaPipe 骨架引擎（检测到人体后自动开录 15 秒高光）…'
            : '📷 Starting on-device MediaPipe Pose engine (15s highlight starts after pose lock)…'
      );
      setStage('dancing');
      startedAtRef.current = performance.now();
      startBeatClock();

      // Prevent mobile screen from sleeping mid-dance
      try {
        const navWithWake = navigator as Navigator & {
          wakeLock?: {
            request: (
              type: 'screen'
            ) => Promise<{ release: () => Promise<void> }>;
          };
        };
        if (navWithWake.wakeLock) {
          wakeLockRef.current = await navWithWake.wakeLock.request('screen');
        }
      } catch {
        // WakeLock not supported or denied
      }

      const isMobilePortrait =
        typeof window !== 'undefined' && window.innerWidth < 768;

      await new Promise((r) => window.setTimeout(r, 120));
      const canvas = canvasRef.current;
      if (canvas) {
        // 9:16 vertical video optimized for TikTok / Douyin / Xiaohongshu / Reels
        canvas.width = 450;
        canvas.height = 800;
      }

      if (useSimulator) {
        let tick = 0;
        simRef.current = window.setInterval(() => {
          tick += 1;
          const elapsed = (performance.now() - startedAtRef.current) / 1000;
          setElapsedSec(elapsed);
          if (elapsed >= CHORUS_DURATION_SEC) {
            finishDance();
            return;
          }
          const tPhase = elapsed * 4;
          const pts: PoseLandmark[] = Array.from({ length: 33 }, () => ({
            x: 0.5,
            y: 0.5,
            z: 0,
            visibility: 0.99,
          }));
          const bounce = Math.sin(tPhase * 1.5) * 0.04;
          pts[0] = { x: 0.5 + Math.sin(tPhase) * 0.04, y: 0.2 + bounce, z: 0 };
          pts[11] = { x: 0.41, y: 0.36 + bounce, z: 0 };
          pts[12] = { x: 0.59, y: 0.36 + bounce, z: 0 };
          pts[13] = { x: 0.33, y: 0.34 + Math.cos(tPhase) * 0.08, z: 0 };
          pts[14] = { x: 0.67, y: 0.34 - Math.cos(tPhase) * 0.08, z: 0 };
          pts[15] = {
            x: 0.25 + Math.sin(tPhase) * 0.08,
            y: 0.19 + Math.sin(tPhase) * 0.08,
            z: 0,
          };
          pts[16] = {
            x: 0.75 - Math.sin(tPhase) * 0.08,
            y: 0.19 - Math.sin(tPhase) * 0.08,
            z: 0,
          };
          pts[23] = { x: 0.43, y: 0.64 + bounce, z: 0 };
          pts[24] = { x: 0.57, y: 0.64 + bounce, z: 0 };
          pts[25] = { x: 0.41, y: 0.8 + bounce, z: 0 };
          pts[26] = { x: 0.59, y: 0.8 + bounce, z: 0 };
          pts[27] = { x: 0.4, y: 0.94, z: 0 };
          pts[28] = { x: 0.6, y: 0.94, z: 0 };

          const scored = scoreDanceFrame(danceStateRef.current, pts, elapsed);
          danceStateRef.current = scored.state;
          setLiveCombo(scored.state.combo);
          setLiveScore(computeSixAxisSummary(scored.state).overall);
          ensureHighlightWindow(elapsed, true);

          const ctx = canvasRef.current?.getContext('2d');
          if (ctx) {
            drawComicAvatarFrame(
              ctx,
              pts,
              elapsed,
              scored.matched,
              theme,
              scored.state.combo
            );
          }
        }, 50);
        return;
      }

      // Live Webcam + Self-Hosted MediaPipe 1.3.0 Pose
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: 'user',
            width: { ideal: isMobilePortrait ? 480 : 640 },
            height: { ideal: isMobilePortrait ? 640 : 480 },
          },
          audio: false,
        });
        streamRef.current = stream;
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
          landmarker = await visionMod.PoseLandmarker.createFromOptions(
            vision,
            {
              baseOptions: { modelAssetPath: modelUrl, delegate: 'GPU' },
              runningMode: 'VIDEO',
              numPoses: 1,
            }
          );
        } catch {
          landmarker = await visionMod.PoseLandmarker.createFromOptions(
            vision,
            {
              baseOptions: { modelAssetPath: modelUrl, delegate: 'CPU' },
              runningMode: 'VIDEO',
              numPoses: 1,
            }
          );
        }

        setCameraBanner(
          isZh
            ? '🟢 骨架已锁定！你的真实动作正在实时驱动漫画分身（绝不露脸）'
            : '🟢 Pose Locked! Your real moves are driving the Comic Avatar (100% face-free)'
        );
        startedAtRef.current = performance.now();
        let lastDetectMs = 0;

        const loop = () => {
          const video = videoRef.current;
          const c = canvasRef.current;
          if (!video || !c || !streamRef.current) return;

          const elapsed = (performance.now() - startedAtRef.current) / 1000;
          setElapsedSec(elapsed);
          if (elapsed >= CHORUS_DURATION_SEC) {
            finishDance();
            return;
          }

          if (video.readyState >= 2 && video.videoWidth > 0) {
            const rawNow = performance.now();
            // Throttle mobile inference to ~20fps to keep iPhones cool & smooth
            if (isMobilePortrait && rawNow - lastDetectMs < 48) {
              rafRef.current = requestAnimationFrame(loop);
              return;
            }
            const nowTs = Math.max(rawNow, lastDetectMs + 1);
            lastDetectMs = nowTs;
            try {
              const res = landmarker.detectForVideo(video, nowTs);
              const ctx = c.getContext('2d');
              if (ctx && res.landmarks && res.landmarks.length > 0) {
                const pts = res.landmarks[0] as PoseLandmark[];
                const scored = scoreDanceFrame(
                  danceStateRef.current,
                  pts,
                  elapsed
                );
                danceStateRef.current = scored.state;
                setLiveCombo(scored.state.combo);
                setLiveScore(computeSixAxisSummary(scored.state).overall);
                ensureHighlightWindow(elapsed, true);
                drawComicAvatarFrame(
                  ctx,
                  pts,
                  elapsed,
                  scored.matched,
                  theme,
                  scored.state.combo
                );
              }
            } catch {
              // Keep RAF alive
            }
          }
          rafRef.current = requestAnimationFrame(loop);
        };
        rafRef.current = requestAnimationFrame(loop);
      } catch {
        setCameraBanner(
          isZh
            ? '⚠️ 无法打开摄像头，已自动切换为 AI 漫画舞者演示模式！'
            : '⚠️ Webcam unavailable — switched to Comic Dancer Demo Mode!'
        );
        void startDanceSession(true);
      }
    },
    [
      drawComicAvatarFrame,
      finishDance,
      highlightUrl,
      isZh,
      startBeatClock,
      startHighlightRecording,
      stopAll,
      theme,
    ]
  );

  const currentStep = getStepForElapsedSec(elapsedSec);
  const timeLeft = Math.max(0, Math.ceil(CHORUS_DURATION_SEC - elapsedSec));

  return (
    <div className="brawl-page">
      <header className="brawl-hero brawl-hero--small">
        <span
          style={{
            display: 'inline-block',
            padding: '5px 12px',
            borderRadius: 999,
            background: 'rgba(244, 63, 94, 0.18)',
            border: '1px solid #f43f5e',
            color: '#fda4af',
            fontSize: 11,
            fontWeight: 800,
            letterSpacing: 1.2,
            marginBottom: 10,
          }}
        >
          🔥 FEINT DANCE MVP · 30s CHORUS · 100% FACE-FREE COMIC AVATAR
        </span>
        <h1 className="brawl-logo">FEINT DANCE</h1>
        <p className="brawl-tagline">
          {isZh ? '开摄像头跟跳 30 秒 — ' : 'DANCE ON WEBCAM — '}
          <span>
            {isZh
              ? '实时漫画分身 + 15 秒高光大片'
              : 'COMIC AVATAR + 15s HIGHLIGHT REEL'}
          </span>
        </p>
        <p className="brawl-sub">
          {isZh
            ? '不露素颜、不露客厅！本地骨架实时驱动你的漫画舞者分身，六轴精准打分，跳完直接免费导出可发抖音/小红书/TikTok 的高光短视频。'
            : 'Zero messy rooms, zero face exposure. On-device pose tracking drives your comic avatar with 6-axis scoring and exports a free shareable highlight reel.'}
        </p>
      </header>

      <section className="brawl-section" style={{ maxWidth: 960 }}>
        {/* Retention Strip */}
        <div
          className="brawl-panel"
          style={{
            maxWidth: 920,
            borderColor: theme.primary,
            marginBottom: 22,
            padding: 16,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ fontSize: 14, color: '#e2e8f0', fontWeight: 700 }}>
              💃{' '}
              {isZh
                ? `你已跳完 ${retention.runs} 遍`
                : `Completed ${retention.runs} runs`}
              {retention.bestScore > 0
                ? ` · 🏆 ${isZh ? '历史最高分' : 'Best'}: ${retention.bestScore}`
                : ''}
            </div>
            <button
              type="button"
              onClick={() => openUpgradeModal()}
              style={{
                padding: '4px 10px',
                borderRadius: 999,
                border: isVip
                  ? '1px solid rgba(251,191,36,0.7)'
                  : '1px solid rgba(56,189,248,0.5)',
                background: isVip
                  ? 'linear-gradient(90deg, rgba(245,158,11,0.2), rgba(15,23,42,0.9))'
                  : 'rgba(15,23,42,0.85)',
                color: isVip ? '#fde68a' : '#7dd3fc',
                fontSize: 11,
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              {isVip
                ? '👑 PRO VIP · ∞'
                : isZh
                  ? `⚡ 今日剩余 ${Math.max(0, danceLimit - danceUsed)}/${danceLimit}（${role === 'guest' ? '访客' : '免费'}）`
                  : `⚡ ${Math.max(0, danceLimit - danceUsed)}/${danceLimit} Left`}
            </button>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {AVATAR_THEMES.map((av) => (
              <button
                key={av.id}
                type="button"
                onClick={() => setTheme(av)}
                style={{
                  padding: '6px 12px',
                  borderRadius: 999,
                  fontSize: 12,
                  fontWeight: 800,
                  cursor: 'pointer',
                  background:
                    theme.id === av.id ? av.primary : 'rgba(15, 23, 42, 0.85)',
                  color: theme.id === av.id ? '#090d16' : '#cbd5e1',
                  border: `1px solid ${av.primary}`,
                }}
              >
                {isZh ? av.zhName : av.enName}
              </button>
            ))}
          </div>
        </div>

        {/* STAGE 1: READY */}
        {stage === 'ready' && (
          <div
            className="brawl-panel"
            style={{ maxWidth: 920, textAlign: 'center', padding: 28 }}
          >
            <h2
              style={{
                fontSize: 26,
                fontWeight: 900,
                color: '#f8fafc',
                marginBottom: 8,
              }}
            >
              {isZh
                ? '30 秒原创副歌挑战 · 120 BPM 动感节拍'
                : '30-Second Original Chorus Challenge · 120 BPM'}
            </h2>
            <p style={{ color: '#94a3b8', marginBottom: 18 }}>
              {isZh
                ? '8 个经典卡点动作循环，内置免版权电子鼓点（也可以静音后放你喜欢的 K-pop 歌曲跟着跳！）'
                : '8 choreographed beat moves with built-in royalty-free synth beat (or mute and play your own K-pop track!).'}
            </p>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                gap: 8,
                marginBottom: 22,
                textAlign: 'left',
              }}
            >
              {ORIGINAL_CHORUS_STEPS.map((st, idx) => (
                <div
                  key={st.id}
                  style={{
                    background: '#0b1220',
                    border: `1px solid ${st.accent}55`,
                    borderRadius: 10,
                    padding: '10px 12px',
                  }}
                >
                  <div
                    style={{ fontSize: 10, fontWeight: 800, color: st.accent }}
                  >
                    {idx + 1}. {st.startSec}s–{st.endSec}s
                  </div>
                  <div
                    style={{
                      fontSize: 14,
                      fontWeight: 900,
                      color: '#f8fafc',
                      marginTop: 2,
                    }}
                  >
                    {isZh ? st.zhName : st.enName}
                  </div>
                </div>
              ))}
            </div>

            <div
              className="brawl-row"
              style={{ justifyContent: 'center', gap: 12 }}
            >
              <button
                type="button"
                className="brawl-cta"
                style={{
                  background: theme.primary,
                  color: '#090d16',
                  border: 'none',
                  cursor: 'pointer',
                  fontWeight: 900,
                  borderRadius: 10,
                  padding: '14px 26px',
                }}
                onClick={() => void startDanceSession(false)}
              >
                📷{' '}
                {isZh
                  ? '开摄像头跳 30 秒（生成漫画大片）'
                  : 'Start 30s Webcam Dance'}
              </button>
              <button
                type="button"
                className="brawl-btn brawl-btn--ghost"
                onClick={() => void startDanceSession(true)}
              >
                🤖 {isZh ? '无摄像头预览演示' : 'Preview Demo Mode'}
              </button>
              <button
                type="button"
                className="brawl-btn brawl-btn--ghost"
                onClick={() => setBeatMuted((m) => !m)}
              >
                {beatMuted
                  ? isZh
                    ? '🔇 节拍已静音（放自己的歌）'
                    : '🔇 Beat Muted (Own Music)'
                  : isZh
                    ? '🔊 内置 120 BPM 鼓点开启'
                    : '🔊 120 BPM Synth Beat ON'}
              </button>
            </div>
          </div>
        )}

        {/* STAGE 2: DANCING */}
        {stage === 'dancing' && (
          <div
            className="brawl-panel"
            style={{ maxWidth: 920, textAlign: 'center' }}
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
                {isZh ? currentStep.zhName : currentStep.enName}
              </span>
              <span style={{ fontSize: 28, fontWeight: 900, color: '#f59e0b' }}>
                ⏱ {timeLeft}s · ⚡ {liveCombo}x · 🎯 {liveScore}
              </span>
              <button
                type="button"
                className="brawl-btn brawl-btn--ghost"
                style={{ fontSize: 12, padding: '6px 12px' }}
                onClick={finishDance}
              >
                {isZh ? '提前结束生成高光片' : 'Finish & Export Clip'}
              </button>
            </div>

            <p
              style={{
                fontSize: 14,
                color: '#fef08a',
                fontWeight: 700,
                marginBottom: 10,
              }}
            >
              {isZh ? currentStep.zhCue : currentStep.enCue}
            </p>
            {cameraBanner && (
              <p style={{ fontSize: 12, color: '#94a3b8', marginBottom: 12 }}>
                {cameraBanner}
              </p>
            )}

            {/* Hidden raw webcam input + Visible Comic Avatar Stage Canvas */}
            <video
              ref={videoRef}
              playsInline
              muted
              style={{ display: 'none' }}
            />
            <canvas
              ref={canvasRef}
              style={{
                width: '100%',
                maxWidth: 380,
                aspectRatio: '9 / 16',
                borderRadius: 16,
                border: `2px solid ${theme.primary}`,
                background: '#070a14',
                margin: '0 auto',
                display: 'block',
              }}
            />
          </div>
        )}

        {/* STAGE 3: 6-AXIS RESULT + 15s HIGHLIGHT REEL DOWNLOAD */}
        {stage === 'result' && summary && (
          <div
            className="brawl-panel"
            style={{ maxWidth: 920, textAlign: 'center', padding: 26 }}
          >
            <div
              style={{
                fontSize: 12,
                fontWeight: 800,
                color: theme.primary,
                letterSpacing: 1.5,
              }}
            >
              FEINT DANCE · 6-AXIS SCORECARD
            </div>
            <h2
              style={{
                fontSize: 42,
                fontWeight: 900,
                color: '#f59e0b',
                margin: '6px 0',
              }}
            >
              {summary.grade} · {summary.overall} / 100
            </h2>

            {/* 6-Axis Breakdown Grid */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
                gap: 10,
                margin: '18px 0 22px',
              }}
            >
              {[
                { k: isZh ? '节奏 Rhythm' : 'Rhythm', v: summary.rhythm },
                {
                  k: isZh ? '幅度 Amplitude' : 'Amplitude',
                  v: summary.amplitude,
                },
                { k: isZh ? '对称 Symmetry' : 'Symmetry', v: summary.symmetry },
                { k: isZh ? '核心 Core' : 'Core', v: summary.core },
                { k: isZh ? '爆发 Energy' : 'Energy', v: summary.energy },
                { k: isZh ? '连贯 Flow' : 'Flow', v: summary.flow },
              ].map((ax) => (
                <div
                  key={ax.k}
                  style={{
                    background: '#0b1220',
                    border: '1px solid #1e293b',
                    borderRadius: 10,
                    padding: '12px 8px',
                  }}
                >
                  <div style={{ fontSize: 11, color: '#94a3b8' }}>{ax.k}</div>
                  <div
                    style={{
                      fontSize: 22,
                      fontWeight: 900,
                      color: '#f8fafc',
                      marginTop: 4,
                    }}
                  >
                    {ax.v}
                  </div>
                </div>
              ))}
            </div>

            {/* Instant 15s Comic Highlight Reel Preview & Download */}
            {recordError && (
              <div
                style={{
                  background: 'rgba(239,68,68,0.12)',
                  border: '1px solid rgba(239,68,68,0.45)',
                  borderRadius: 10,
                  padding: '10px 14px',
                  fontSize: 13,
                  color: '#fca5a5',
                  marginBottom: 16,
                }}
              >
                ⚠️ {recordError}
              </div>
            )}
            {highlightUrl && (
              <div style={{ marginBottom: 20 }}>
                {beatMuted && (
                  <div
                    style={{
                      fontSize: 12,
                      color: '#fbbf24',
                      marginBottom: 10,
                    }}
                  >
                    🔇{' '}
                    {isZh
                      ? '提示：你关闭了内置节拍器，当前高光片为静音视频（发抖音/小红书时直接配热门音乐即可）。'
                      : 'Note: Beat was muted, so this 15s clip is silent — add trending audio when posting to TikTok/Reels!'}
                  </div>
                )}
                <video
                  src={highlightUrl}
                  controls
                  autoPlay
                  loop
                  playsInline
                  style={{
                    width: '100%',
                    maxWidth: 320,
                    borderRadius: 14,
                    border: `2px solid ${theme.secondary}`,
                    margin: '0 auto 12px',
                    display: 'block',
                  }}
                >
                  <track kind="captions" />
                </video>
                <div
                  className="brawl-row"
                  style={{
                    justifyContent: 'center',
                    gap: 10,
                    flexWrap: 'wrap',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => void shareHighlightClip()}
                    className="brawl-cta"
                    style={{
                      display: 'inline-block',
                      background: '#38bdf8',
                      color: '#082f49',
                      fontWeight: 900,
                      borderRadius: 10,
                      border: 'none',
                      cursor: 'pointer',
                      padding: '12px 20px',
                    }}
                  >
                    📱{' '}
                    {isZh
                      ? 'iPhone 一键存相册 / 分享抖音小红书'
                      : 'Share / Save to Photos'}
                  </button>
                  <a
                    href={highlightUrl}
                    download={`feint-dance-${summary.grade}-${summary.overall}.${highlightExt}`}
                    onClick={() =>
                      trackDanceEvent('download', {
                        mode: modeRef.current,
                        score: summary.overall,
                        grade: summary.grade,
                        ext: highlightExt,
                      })
                    }
                    className="brawl-cta"
                    style={{
                      display: 'inline-block',
                      background: '#10b981',
                      color: '#03120b',
                      fontWeight: 900,
                      borderRadius: 10,
                      textDecoration: 'none',
                      padding: '12px 22px',
                    }}
                  >
                    📥{' '}
                    {isZh
                      ? `下载 15 秒竖屏高光 (.${highlightExt})`
                      : `Download 15s 9:16 Clip (.${highlightExt})`}
                  </a>
                </div>
                {shareMsg && (
                  <p
                    style={{
                      fontSize: 12,
                      color: '#94a3b8',
                      marginTop: 8,
                    }}
                  >
                    {shareMsg}
                  </p>
                )}
              </div>
            )}

            <div
              className="brawl-row"
              style={{ justifyContent: 'center', gap: 12 }}
            >
              <button
                type="button"
                className="brawl-cta"
                style={{
                  background: theme.primary,
                  color: '#090d16',
                  border: 'none',
                  cursor: 'pointer',
                  fontWeight: 900,
                  borderRadius: 10,
                }}
                onClick={() => void startDanceSession(false)}
              >
                🔥 {isZh ? '再跳一遍冲 S+！' : 'Dance Again for S+!'}
              </button>
              <LocaleLink
                href={Routes.Coach}
                className="brawl-btn brawl-btn--ghost"
                style={{ textDecoration: 'none' }}
              >
                🥊 {isZh ? '去练 AI 拳击' : 'Try AI Boxing Coach'}
              </LocaleLink>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
