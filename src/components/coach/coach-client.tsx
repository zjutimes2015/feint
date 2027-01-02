'use client';

import {Log,recordRound,saveTip} from '@/components/gym/account';
import '@/components/gym/gym.css';
import Turnstile from '@/components/brawlverse/turnstile';
import type { CoachReviewResponse } from '@/app/api/coach/review/route';
import { useMembership } from '@/components/brawlverse/membership-provider';
import ActionDemoCard from '@/components/coach/action-demo-card';
import { LocaleLink } from '@/i18n/navigation';
import {
  analyzePoseFrame,
  computeSessionSummary,
  createBiomechanicsState,
  type BiomechanicsState,
  type PoseLandmark,
  type SessionSummary,
} from '@/lib/coach/biomechanics';
import { COACH_LESSONS, type CoachLesson } from '@/lib/coach/curriculum';
import { BOXING_LEGENDS, type BoxingLegend } from '@/lib/coach/legends';
import { Routes } from '@/routes';
import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';

type TrainMode = 'voice' | 'camera';
type PaceKey = 'beginner' | 'standard' | 'pro';
type Stage = 'select' | 'train' | 'report';

const PACE_MS: Record<PaceKey, number> = {
  beginner: 5500,
  standard: 4000,
  pro: 2800,
};

const STORAGE_KEY = 'bv_coach_progress_v1';

interface SavedProgress {
  completedIds: string[];
  totalPunches: number;
  sessions: number;
  lastDayKey: string;
  streakDays: number;
}

const DEFAULT_PROGRESS: SavedProgress = {
  completedIds: [],
  totalPunches: 0,
  sessions: 0,
  lastDayKey: '',
  streakDays: 0,
};

const SKELETON_EDGES: [number, number][] = [
  [11, 12],
  [11, 13],
  [13, 15],
  [12, 14],
  [14, 16],
  [11, 23],
  [12, 24],
  [23, 24],
];

function loadProgress(): SavedProgress {
  if (typeof window === 'undefined') return DEFAULT_PROGRESS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<SavedProgress>;
    return {
      completedIds: Array.isArray(parsed.completedIds)
        ? parsed.completedIds
        : [],
      totalPunches: Number(parsed.totalPunches) || 0,
      sessions: Number(parsed.sessions) || 0,
      lastDayKey:
        typeof parsed.lastDayKey === 'string' ? parsed.lastDayKey : '',
      streakDays: Number(parsed.streakDays) || 0,
    };
  } catch {
    return DEFAULT_PROGRESS;
  }
}

function saveProgress(p: SavedProgress) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
  } catch {
    // Ignore storage quota errors
  }
}

function playBoxingBell() {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    for (let i = 0; i < 2; i++) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(i === 0 ? 880 : 1320, now);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.95);
    }
  } catch {
    // Audio playback may require user gesture
  }
}

function speakText(text: string, locale: string, muted: boolean) {
  if (muted || typeof window === 'undefined' || !('speechSynthesis' in window))
    return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = locale === 'zh' ? 'zh-CN' : 'en-US';
    utter.rate = locale === 'zh' ? 1.12 : 1.15;
    window.speechSynthesis.speak(utter);
  } catch {
    // Speech synthesis unavailable
  }
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export default function CoachClient() {
  const t = useTranslations('Coach');
  const locale = useLocale();
  const isZh = locale === 'zh';
  const {
    isVip,
    role,
    coachUsed,
    coachLimit,
    consumeCoachQuota,
    openUpgradeModal,
  } = useMembership();

  const [stage, setStage] = useState<Stage>('select');
  const [selectedLesson, setSelectedLesson] = useState<CoachLesson>(
    COACH_LESSONS[0]
  );
  const [mode, setMode] = useState<TrainMode>('voice');
  const [pace, setPace] = useState<PaceKey>('standard');
  const [muted, setMuted] = useState(false);
  const [progress, setProgress] = useState<SavedProgress>(DEFAULT_PROGRESS);

  // Active workout state
  const [timeLeft, setTimeLeft] = useState(90);
  const [paused, setPaused] = useState(false);
  const [calloutIndex, setCalloutIndex] = useState(0);
  const [alertBanner, setAlertBanner] = useState('');
  const [cameraStatus, setCameraStatus] = useState<
    'idle' | 'loading' | 'calibrating' | 'ready' | 'simulating' | 'error'
  >('idle');
  const [cameraError, setCameraError] = useState('');
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState('');
  const [mirrored, setMirrored] = useState(true);
  const [liveFps, setLiveFps] = useState(0);
  const [poseLocked, setPoseLocked] = useState(false);
  const [calibCountdown, setCalibCountdown] = useState(0);
  const [metrics, setMetrics] = useState<BiomechanicsState>(
    createBiomechanicsState()
  );

  // Post-session state
  const [summary, setSummary] = useState<SessionSummary | null>(null);
  const [review, setReview] = useState<CoachReviewResponse | null>(null);
  const [validation,setValidation]=useState(false);
  const [reviewError,setReviewError]=useState('');
  const requestReview=useRef<null|((token:string)=>Promise<void>)>(null);
  const submitVerified=useCallback((token:string)=>{
    const run=requestReview.current;
    if(!token||!run)return;
    requestReview.current=null;
    setValidation(false);
    void run(token);
  },[]);
  const [reviewLoading, setReviewLoading] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const simTimerRef = useRef<number | null>(null);
  const metricsRef = useRef<BiomechanicsState>(createBiomechanicsState());
  const secondsDone = useRef(0);
  const finished = useRef(false);
  const trackedFrames=useRef(0);
  const motionOnly=useRef(false);
  const [saved,setSaved]=useState('');
  const fpsCounterRef = useRef<{ frames: number; lastTs: number }>({
    frames: 0,
    lastTs: 0,
  });

  useEffect(() => {
    setProgress(loadProgress());
    const params = new URLSearchParams(window.location.search);
    if (params.get('mode') === 'camera') setMode('camera');
    const dayNum = Number(params.get('day'));
    if (dayNum >= 1 && dayNum <= COACH_LESSONS.length) {
      setSelectedLesson(COACH_LESSONS[dayNum - 1]);
    }
    const legendId = params.get('legend');
    if (legendId) {
      const leg = BOXING_LEGENDS.find((l) => l.id === legendId);
      if (leg) {
        setSelectedLesson({
          id: `legend-${leg.id}`,
          day: 7,
          focus: 'shadowboxing',
          difficulty: 'intermediate',
          durationSec: 150,
          targetPunches: 65,
          targetSlips: 12,
          en: {
            title: `${leg.name} — ${leg.style}`,
            subtitle: leg.en.philosophy,
            goal: leg.en.cameraTip,
            cues: leg.en.mechanics,
          },
          zh: {
            title: `${leg.zhName} — ${leg.zhStyle}`,
            subtitle: leg.zh.philosophy,
            goal: leg.zh.cameraTip,
            cues: leg.zh.mechanics,
          },
          combos: leg.signatureCombos,
        });
      }
    }
    if (navigator.mediaDevices?.enumerateDevices) {
      navigator.mediaDevices
        .enumerateDevices()
        .then((list) => {
          const vids = list.filter((d) => d.kind === 'videoinput');
          setCameras(vids);
        })
        .catch(() => {});
    }
  }, []);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (simTimerRef.current !== null) {
      window.clearInterval(simTimerRef.current);
      simTimerRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) track.stop();
      streamRef.current = null;
    }
    setPoseLocked(false);
    setLiveFps(0);
    setCalibCountdown(0);
    setCameraStatus('idle');
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [stopCamera]);

  const finishSession = useCallback(async () => {
    if(finished.current)return;
    finished.current=true;
    const simulated=simTimerRef.current!==null;
    stopCamera();
    playBoxingBell();
    const finalMetrics = metricsRef.current;
    const elapsed = secondsDone.current;
    const computed = computeSessionSummary(
      finalMetrics,
      selectedLesson.targetPunches
    );
    setSummary(computed);
    setStage('report');

    if(simulated||elapsed<10||(mode==='camera'&&trackedFrames.current<10)){
      setSaved(isZh?'演示、过短或未识别的回合不计入日志。':'Demo, short or untracked rounds are excluded.');
      return;
    }
    const round={id:crypto.randomUUID(),at:Date.now(),day:selectedLesson.day,seconds:elapsed,punches:computed.punches,guard:mode==='camera'&&!motionOnly.current?Math.round(computed.guardScore):null};
    const storage=recordRound(round);
    void storage.then(status=>setSaved(status==='cloud'?(isZh?'已同步':'Synced'):status==='local'?(isZh?'已保存在此设备':'Saved on device'):(isZh?'保存失败':'Save failed')));
    // Update localStorage progress
    const today = new Date().toISOString().slice(0, 10);
    setProgress((prev) => {
      const completedSet = new Set(prev.completedIds);
      completedSet.add(selectedLesson.id);
      let streakDays = prev.streakDays;
      if (prev.lastDayKey !== today) {
        const yest = new Date();
        yest.setUTCDate(yest.getUTCDate() - 1);
        const yestKey = yest.toISOString().slice(0, 10);
        streakDays = prev.lastDayKey === yestKey ? prev.streakDays + 1 : 1;
      }
      const next: SavedProgress = {
        completedIds: Array.from(completedSet),
        totalPunches: prev.totalPunches + computed.punches,
        sessions: prev.sessions + 1,
        lastDayKey: today,
        streakDays: Math.max(1, streakDays),
      };
      saveProgress(next);
      return next;
    });

    // Fetch AI Coach review (gated by 3-tier daily quota)
    if(motionOnly.current){
      setSaved(isZh?'轻量模式仅记录回合和出拳，无法判断护手。':'Motion mode measures activity, not guard quality.');
      return;
    }
    const runReview=async(token:string)=>{
    if (coachUsed >= coachLimit) {
      openUpgradeModal();
      setReviewError(isZh?'今日复盘额度已用完':'Daily review limit reached');
      return;
    }
    setReviewLoading(true);
    setReview(null);
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), 15500);
    try {
      const res = await fetch('/api/coach/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: ctrl.signal,
        body: JSON.stringify({
          lessonId: selectedLesson.id,
          turnstile_token:token,
          durationSec: elapsed,
          ...computed,
          mode,
          locale: isZh ? 'zh' : 'en',
        }),
      });
      if (!res.ok) setReviewError((isZh?'复盘未完成，状态码 ':'Review failed · HTTP ')+res.status);
      if (res.ok) {
        const data = (await res.json()) as CoachReviewResponse;
        if (data.source === 'openrouter') consumeCoachQuota();
        setReview(data);
        if(typeof data.nextDrill==='string')void saveTip(round.id,data.nextDrill,await storage);
      }
    } catch {
      setReviewError(isZh?'复盘服务连接失败':'Review connection failed')
    } finally {
      window.clearTimeout(timer);
      setReviewLoading(false);
    }
    };
    if(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY){
      requestReview.current=runReview;
      setValidation(true);
    }else await runReview('');
  }, [coachUsed, coachLimit, openUpgradeModal, consumeCoachQuota, isZh, mode, selectedLesson, stopCamera]);

  const drawSkeleton = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      pts: PoseLandmark[],
      guardTight: boolean
    ) => {
      const w = ctx.canvas.width;
      const h = ctx.canvas.height;
      const strokeColor = guardTight ? '#10b981' : '#ef4444';
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 4;
      for (const [a, b] of SKELETON_EDGES) {
        const pa = pts[a];
        const pb = pts[b];
        if (!pa || !pb) continue;
        ctx.beginPath();
        ctx.moveTo(pa.x * w, pa.y * h);
        ctx.lineTo(pb.x * w, pb.y * h);
        ctx.stroke();
      }
      ctx.fillStyle = '#f59e0b';
      for (const idx of [0, 11, 12, 13, 14, 15, 16, 23, 24]) {
        const p = pts[idx];
        if (!p) continue;
        ctx.beginPath();
        ctx.arc(p.x * w, p.y * h, 6, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    []
  );

  /** Built-in 33-landmark pose simulator so users without a webcam can verify live tracking */
  const startPoseSimulator = useCallback(() => {
    stopCamera();
    setCameraError('');
    setCameraStatus('simulating');
    setPoseLocked(true);
    setLiveFps(20);
    let tick = 0;

    simTimerRef.current = window.setInterval(() => {
      tick += 1;
      const canvas = canvasRef.current;
      if (!canvas) return;
      if (canvas.width !== 640) {
        canvas.width = 640;
        canvas.height = 480;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const phase = tick % 50;
      const pts: PoseLandmark[] = Array.from({ length: 33 }, () => ({
        x: 0.5,
        y: 0.5,
        z: 0,
        visibility: 0.99,
      }));
      pts[0] = { x: 0.5, y: 0.24, z: 0, visibility: 0.99 };
      pts[11] = { x: 0.4, y: 0.4, z: 0, visibility: 0.99 };
      pts[12] = { x: 0.6, y: 0.4, z: 0, visibility: 0.99 };
      pts[13] = { x: 0.37, y: 0.52, z: 0, visibility: 0.99 };
      pts[14] = { x: 0.63, y: 0.52, z: 0, visibility: 0.99 };
      pts[15] = { x: 0.45, y: 0.33, z: 0, visibility: 0.99 };
      pts[16] = { x: 0.55, y: 0.33, z: 0, visibility: 0.99 };
      pts[23] = { x: 0.42, y: 0.72, z: 0, visibility: 0.99 };
      pts[24] = { x: 0.58, y: 0.72, z: 0, visibility: 0.99 };

      if (phase >= 8 && phase <= 11) {
        pts[13] = { x: 0.27, y: 0.4, z: -0.1, visibility: 0.99 };
        pts[15] = { x: 0.14, y: 0.39, z: -0.2, visibility: 0.99 };
      } else if (phase >= 18 && phase <= 21) {
        pts[14] = { x: 0.73, y: 0.4, z: -0.1, visibility: 0.99 };
        pts[16] = { x: 0.86, y: 0.39, z: -0.2, visibility: 0.99 };
        pts[23] = { x: 0.46, y: 0.72, z: 0, visibility: 0.99 };
        pts[24] = { x: 0.54, y: 0.72, z: 0, visibility: 0.99 };
      } else if (phase >= 28 && phase <= 31) {
        pts[0] = { x: 0.59, y: 0.26, z: 0, visibility: 0.99 };
      } else if (phase >= 36 && phase <= 46) {
        pts[15] = { x: 0.44, y: 0.56, z: 0, visibility: 0.99 };
      }

      const analyzed = analyzePoseFrame(
        metricsRef.current,
        pts,
        performance.now()
      );
      metricsRef.current = analyzed.state;
      setMetrics(analyzed.state);
      for (const ev of analyzed.events) {
        if (ev.kind === 'guard_drop') setAlertBanner(t('alertHandsUp'));
        else if (ev.kind === 'hip_rotation') setAlertBanner(t('alertHipPivot'));
        else if (ev.kind === 'good_slip') setAlertBanner(t('alertGoodSlip'));
      }
      drawSkeleton(ctx, pts, analyzed.state.guardTight);
    }, 80);
  }, [drawSkeleton, stopCamera, t]);

  const startCameraPose = useCallback(async () => {
    stopCamera();
    setCameraStatus('loading');
    setCameraError('');
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error(t('cameraUnsupported'));
      }
      const videoConstraints: MediaTrackConstraints = selectedCameraId
        ? {
            deviceId: { exact: selectedCameraId },
            width: { ideal: 640 },
            height: { ideal: 480 },
          }
        : {
            facingMode: 'user',
            width: { ideal: 640 },
            height: { ideal: 480 },
          };
      const stream = await navigator.mediaDevices.getUserMedia({
        video: videoConstraints,
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      if (navigator.mediaDevices?.enumerateDevices) {
        const list = await navigator.mediaDevices.enumerateDevices();
        setCameras(list.filter((d) => d.kind === 'videoinput'));
      }

      // 1. Load 100% self-hosted MediaPipe WASM & Pose model (exact version match, works in China)
      //    with a 12s timeout; if WebGL/WASM fails, keep webcam LIVE using Optical-Motion Tracker!
      const loadPoseLandmarker = async () => {
        const visionMod = await import('@mediapipe/tasks-vision');
        const vision =
          await visionMod.FilesetResolver.forVisionTasks('/mediapipe/wasm');
        const modelUrl = '/models/pose_landmarker_lite.task';
        try {
          return await visionMod.PoseLandmarker.createFromOptions(vision, {
            baseOptions: { modelAssetPath: modelUrl, delegate: 'GPU' },
            runningMode: 'VIDEO',
            numPoses: 1,
          });
        } catch {
          return await visionMod.PoseLandmarker.createFromOptions(vision, {
            baseOptions: { modelAssetPath: modelUrl, delegate: 'CPU' },
            runningMode: 'VIDEO',
            numPoses: 1,
          });
        }
      };

      let landmarker: Awaited<ReturnType<typeof loadPoseLandmarker>> | null =
        null;
      try {
        landmarker = await Promise.race([
          loadPoseLandmarker(),
          new Promise<null>((_, reject) =>
            window.setTimeout(
              () => reject(new Error('mediapipe_timeout')),
              12000
            )
          ),
        ]);
      } catch {
        landmarker = null;
      }

      if (!streamRef.current) return;

      setCameraStatus('calibrating');
      for (const sec of [3, 2, 1]) {
        setCalibCountdown(sec);
        await new Promise((r) => window.setTimeout(r, 550));
        if (!streamRef.current) return;
      }
      setCalibCountdown(0);
      setCameraStatus('ready');
      fpsCounterRef.current = { frames: 0, lastTs: performance.now() };

      // Fallback: Zero-dependency Local Canvas Optical-Motion Boxing Tracker (never blocks workout!)
      if (!landmarker) {
        setAlertBanner(
          isZh
            ? '⚡ 已自动切换为轻量视觉动作感应模式（对着镜头左右出拳即可实时计数）'
            : '⚡ Switched to lightweight webcam motion-zone tracking — throw punches toward the left/right zones!'
        );
        const probeCanvas = document.createElement('canvas');
        probeCanvas.width = 64;
        probeCanvas.height = 48;
        const probeCtx = probeCanvas.getContext('2d', {
          willReadFrequently: true,
        });
        let prevPixels: Uint8ClampedArray | null = null;
        let lastMotionPunchMs = 0;

        const motionLoop = () => {
          const video = videoRef.current;
          const canvas = canvasRef.current;
          if (!video || !canvas || !streamRef.current || !probeCtx) return;

          if (video.readyState >= 2) {
            if (canvas.width !== (video.videoWidth || 640)) {
              canvas.width = video.videoWidth || 640;
              canvas.height = video.videoHeight || 480;
            }
            const nowMs = performance.now();
            fpsCounterRef.current.frames += 1;
            if (nowMs - fpsCounterRef.current.lastTs >= 1000) {
              setLiveFps(fpsCounterRef.current.frames);
              fpsCounterRef.current = { frames: 0, lastTs: nowMs };
            }

            motionOnly.current=true;
            trackedFrames.current++;
            probeCtx.drawImage(video, 0, 0, 64, 48);
            const curr = probeCtx.getImageData(0, 0, 64, 48).data;
            setPoseLocked(true);

            let leftEnergy = 0;
            let rightEnergy = 0;
            if (prevPixels) {
              for (let y = 8; y < 38; y += 2) {
                for (let x = 4; x < 60; x += 2) {
                  const idx = (y * 64 + x) * 4;
                  const diff =
                    Math.abs(curr[idx] - prevPixels[idx]) +
                    Math.abs(curr[idx + 1] - prevPixels[idx + 1]) +
                    Math.abs(curr[idx + 2] - prevPixels[idx + 2]);
                  if (diff > 75) {
                    if (x < 32) leftEnergy += 1;
                    else rightEnergy += 1;
                  }
                }
              }
            }
            prevPixels = new Uint8ClampedArray(curr);

            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.clearRect(0, 0, canvas.width, canvas.height);
              ctx.strokeStyle =
                leftEnergy > 28 ? '#f97316' : 'rgba(16, 185, 129, 0.55)';
              ctx.lineWidth = 3;
              ctx.strokeRect(
                16,
                canvas.height * 0.18,
                canvas.width * 0.42,
                canvas.height * 0.62
              );
              ctx.strokeStyle =
                rightEnergy > 28 ? '#f97316' : 'rgba(16, 185, 129, 0.55)';
              ctx.strokeRect(
                canvas.width * 0.54,
                canvas.height * 0.18,
                canvas.width * 0.42,
                canvas.height * 0.62
              );
            }

            if (
              (leftEnergy > 28 || rightEnergy > 28) &&
              nowMs - lastMotionPunchMs > 420
            ) {
              lastMotionPunchMs = nowMs;
              const isLeft = leftEnergy >= rightEnergy;
              const prev = metricsRef.current;
              const next: BiomechanicsState = {
                ...prev,
                framesAnalyzed: prev.framesAnalyzed + 1,
                guardTightFrames: prev.guardTightFrames + 1,
                guardTight: true,
                punches: prev.punches + 1,
                leftPunches: prev.leftPunches + (isLeft ? 1 : 0),
                rightPunches: prev.rightPunches + (isLeft ? 0 : 1),
              };
              metricsRef.current = next;
              setMetrics(next);
            }
          }
          rafRef.current = requestAnimationFrame(motionLoop);
        };
        rafRef.current = requestAnimationFrame(motionLoop);
        return;
      }

      let lastVideoTime = -1;
      let lastDetectMs = 0;

      const loop = () => {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (!video || !canvas || !streamRef.current || !landmarker) return;

        if (
          video.readyState >= 2 &&
          video.videoWidth > 0 &&
          video.currentTime !== lastVideoTime
        ) {
          lastVideoTime = video.currentTime;
          if (canvas.width !== video.videoWidth) {
            canvas.width = video.videoWidth || 640;
            canvas.height = video.videoHeight || 480;
          }
          const nowMs = Math.max(performance.now(), lastDetectMs + 1);
          lastDetectMs = nowMs;
          fpsCounterRef.current.frames += 1;
          if (nowMs - fpsCounterRef.current.lastTs >= 1000) {
            setLiveFps(fpsCounterRef.current.frames);
            fpsCounterRef.current = { frames: 0, lastTs: nowMs };
          }

          try {
            const result = landmarker.detectForVideo(video, nowMs);
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.clearRect(0, 0, canvas.width, canvas.height);
              if (result.landmarks && result.landmarks.length > 0) {
                setPoseLocked(true);
                const pts = result.landmarks[0] as PoseLandmark[];
                const analyzed = analyzePoseFrame(
                  metricsRef.current,
                  pts,
                  nowMs
                );
                trackedFrames.current++;
                metricsRef.current = analyzed.state;
                setMetrics(analyzed.state);

                for (const ev of analyzed.events) {
                  if (ev.kind === 'guard_drop') {
                    const msg = t('alertHandsUp');
                    setAlertBanner(msg);
                    speakText(msg, locale, muted);
                  } else if (ev.kind === 'hip_rotation') {
                    setAlertBanner(t('alertHipPivot'));
                  } else if (ev.kind === 'good_slip') {
                    setAlertBanner(t('alertGoodSlip'));
                  } else if (ev.kind === 'good_duck') {
                    setAlertBanner(t('alertGoodDuck'));
                  }
                }

                drawSkeleton(ctx, pts, analyzed.state.guardTight);
              } else {
                setPoseLocked(false);
              }
            }
          } catch {
            // Keep RAF loop alive even if a single frame throws
          }
        }
        rafRef.current = requestAnimationFrame(loop);
      };
      rafRef.current = requestAnimationFrame(loop);
    } catch (err) {
      stopCamera();
      setCameraStatus('error');
      setCameraError(
        err instanceof Error ? err.message : t('cameraDeniedFallback')
      );
    }
  }, [drawSkeleton, isZh, locale, muted, selectedCameraId, stopCamera, t]);

  const startTraining = useCallback(
    (lesson: CoachLesson, chosenMode: TrainMode) => {
      const fresh = createBiomechanicsState();
      metricsRef.current = fresh;
      setMetrics(fresh);
      setSelectedLesson(lesson);
      setMode(chosenMode);
      setTimeLeft(lesson.durationSec);
      setPaused(false);
      setCalloutIndex(0);
      setAlertBanner('');
      requestReview.current=null;
      setValidation(false);setReviewError('');
      setSummary(null);
      setReview(null);
      secondsDone.current=0;finished.current=false;trackedFrames.current=0;motionOnly.current=false;setSaved("");
      setStage('train');
      playBoxingBell();

      const first = lesson.combos[0];
      if (first) {
        speakText(isZh ? first.zh : first.en, locale, muted);
      }
      if (chosenMode === 'camera') {
        window.setTimeout(() => void startCameraPose(), 150);
      }
    },
    [isZh, locale, muted, startCameraPose]
  );

  // Seamless 1-click autostart when arriving from homepage `?mode=camera&autostart=1`
  const autoStartedRef = useRef(false);
  useEffect(() => {
    if (autoStartedRef.current) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') !== '1') return;
    autoStartedRef.current = true;
    const chosenMode: TrainMode =
      params.get('mode') === 'camera' ? 'camera' : 'voice';
    const dayNum = Number(params.get('day'));
    const targetLesson =
      dayNum >= 1 && dayNum <= COACH_LESSONS.length
        ? COACH_LESSONS[dayNum - 1]
        : COACH_LESSONS[0];
    window.setTimeout(() => {
      startTraining(targetLesson, chosenMode);
    }, 100);
  }, [startTraining]);

  // Round countdown timer
  useEffect(() => {
    if (stage !== 'train' || paused) return;
    if(mode==='camera'&&cameraStatus!=='ready'&&cameraStatus!=='simulating')return;
    const id=window.setInterval(()=>{
      secondsDone.current++;
      const left=Math.max(0,selectedLesson.durationSec-secondsDone.current);
      setTimeLeft(left);
      if(!left){window.clearInterval(id);void finishSession()}
    },1000);
    return ()=>window.clearInterval(id);
  },[stage,paused,finishSession,mode,cameraStatus,selectedLesson]);

  // Voice Pad-Man combo callout loop
  useEffect(() => {
    if (stage !== 'train' || paused) return;
    const id = window.setInterval(() => {
      setCalloutIndex((prev) => {
        const next = (prev + 1) % selectedLesson.combos.length;
        const combo = selectedLesson.combos[next];
        if (combo) {
          speakText(isZh ? combo.zh : combo.en, locale, muted);
        }
        return next;
      });
    }, PACE_MS[pace]);
    return () => window.clearInterval(id);
  }, [stage, paused, pace, selectedLesson, isZh, locale, muted]);

  // Manual tap / Spacebar punch logging for Voice Pad-Man mode
  const logManualAction = useCallback((kind: 'punch' | 'slip') => {
    const prev = metricsRef.current;
    const next: BiomechanicsState = {
      ...prev,
      punches: kind === 'punch' ? prev.punches + 1 : prev.punches,
      leftPunches:
        kind === 'punch' && prev.punches % 2 === 0
          ? prev.leftPunches + 1
          : prev.leftPunches,
      rightPunches:
        kind === 'punch' && prev.punches % 2 === 1
          ? prev.rightPunches + 1
          : prev.rightPunches,
      slips: kind === 'slip' ? prev.slips + 1 : prev.slips,
    };
    metricsRef.current = next;
    setMetrics(next);
  }, []);

  useEffect(() => {
    if (stage !== 'train' || paused || mode !== 'voice') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'Space') {
        e.preventDefault();
        logManualAction('punch');
      } else if (e.key.toLowerCase() === 's') {
        logManualAction('slip');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stage, paused, mode, logManualAction]);

  const currentCombo =
    selectedLesson.combos[calloutIndex % selectedLesson.combos.length];
  const lessonCopy = isZh ? selectedLesson.zh : selectedLesson.en;
  const guardScoreLive =
    metrics.framesAnalyzed > 0
      ? Math.round((metrics.guardTightFrames / metrics.framesAnalyzed) * 100)
      : 100;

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

      {/* Progress Strip */}
      <section className="brawl-section" style={{ paddingBottom: 10 }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
            gap: 12,
            maxWidth: 900,
            margin: '0 auto',
          }}
        >
          <div
            className="brawl-panel"
            style={{ margin: 0, textAlign: 'center', padding: 14 }}
          >
            <div style={{ fontSize: 11, color: '#999', letterSpacing: 1 }}>
              {t('statCurriculum')}
            </div>
            <div style={{ fontSize: 26, fontWeight: 900, color: '#ffcc00' }}>
              {progress.completedIds.length} / {COACH_LESSONS.length}
            </div>
          </div>
          <div
            className="brawl-panel"
            style={{ margin: 0, textAlign: 'center', padding: 14 }}
          >
            <div style={{ fontSize: 11, color: '#999', letterSpacing: 1 }}>
              {t('statStreak')}
            </div>
            <div style={{ fontSize: 26, fontWeight: 900, color: '#39ff6a' }}>
              🔥 {progress.streakDays}
            </div>
          </div>
          <div
            className="brawl-panel"
            style={{ margin: 0, textAlign: 'center', padding: 14 }}
          >
            <div style={{ fontSize: 11, color: '#999', letterSpacing: 1 }}>
              {t('statTotalPunches')}
            </div>
            <div style={{ fontSize: 26, fontWeight: 900, color: '#fff' }}>
              {progress.totalPunches}
            </div>
          </div>
        </div>
      </section>

      {stage === 'select' && (
        <section className="brawl-section" style={{ maxWidth: 1000 }}>
          <Log compact z={isZh}/>
          {/* Selected Lesson Brief + Start Controls */}
          <div
            className="brawl-panel"
            style={{
              maxWidth: 960,
              borderColor: '#ffcc00',
              marginBottom: 28,
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 10,
                marginBottom: 10,
              }}
            >
              <span className="brawl-tag" style={{ marginLeft: 0 }}>
                DAY {selectedLesson.day} ·{' '}
                {formatClock(selectedLesson.durationSec)}
              </span>
              <span style={{ fontSize: 12, color: '#aaa' }}>
                {t('privacyBadge')}
              </span>
            </div>
            <h2
              style={{
                fontSize: 28,
                color: '#ffcc00',
                fontWeight: 900,
                marginBottom: 6,
              }}
            >
              {lessonCopy.title}
            </h2>
            <p style={{ color: '#ddd', marginBottom: 14 }}>{lessonCopy.goal}</p>

            <ul
              style={{
                listStyle: 'none',
                padding: 0,
                margin: '0 0 18px',
                display: 'grid',
                gap: 8,
              }}
            >
              {lessonCopy.cues.map((cue, idx) => (
                <li
                  key={idx}
                  style={{
                    background: '#111',
                    borderLeft: '3px solid #ffcc00',
                    padding: '8px 12px',
                    fontSize: 14,
                    color: '#e6e6e6',
                  }}
                >
                  {cue}
                </li>
              ))}
            </ul>

            {/* Mode & Pace controls */}
            <div
              className="brawl-row"
              style={{ justifyContent: 'space-between', marginBottom: 18 }}
            >
              <div className="brawl-row">
                <button
                  type="button"
                  className={`brawl-chip${mode === 'voice' ? ' is-on' : ''}`}
                  onClick={() => setMode('voice')}
                >
                  🎙️ {t('modeVoice')}
                </button>
                <button
                  type="button"
                  className={`brawl-chip${mode === 'camera' ? ' is-on' : ''}`}
                  onClick={() => setMode('camera')}
                >
                  📷 {t('modeCamera')}
                </button>
              </div>

              <div className="brawl-row">
                <span style={{ fontSize: 12, color: '#999' }}>
                  {t('paceLabel')}:
                </span>
                {(['beginner', 'standard', 'pro'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    className={`brawl-chip${pace === k ? ' is-on' : ''}`}
                    style={{ padding: '4px 10px', fontSize: 12 }}
                    onClick={() => setPace(k)}
                  >
                    {t(`pace.${k}`)}
                  </button>
                ))}
              </div>
            </div>

            <div
              className="brawl-row"
              style={{ alignItems: 'center', flexWrap: 'wrap', gap: 10 }}
            >
              <button
                type="button"
                className="brawl-cta"
                style={{ border: 'none', cursor: 'pointer', fontWeight: 900 }}
                onClick={() => startTraining(selectedLesson, mode)}
              >
                {mode === 'camera' ? t('startCameraBtn') : t('startVoiceBtn')}
              </button>
              <button
                type="button"
                className="brawl-btn brawl-btn--ghost"
                onClick={() => setMuted((m) => !m)}
              >
                {muted ? t('voiceOff') : t('voiceOn')}
              </button>
              <button
                type="button"
                onClick={() => openUpgradeModal()}
                style={{
                  padding: '8px 14px',
                  borderRadius: 999,
                  border: isVip
                    ? '1px solid rgba(251,191,36,0.7)'
                    : '1px solid rgba(56,189,248,0.5)',
                  background: isVip
                    ? 'linear-gradient(90deg, rgba(245,158,11,0.2), rgba(15,23,42,0.9))'
                    : 'rgba(15,23,42,0.85)',
                  color: isVip ? '#fde68a' : '#7dd3fc',
                  fontSize: 12,
                  fontWeight: 800,
                  cursor: 'pointer',
                }}
              >
                {isVip
                  ? isZh
                    ? '👑 PRO VIP · ∞ 无限 AI 复盘'
                    : '👑 PRO VIP · ∞ Unlimited'
                  : isZh
                    ? `⚡ AI 复盘剩余 ${Math.max(0, coachLimit - coachUsed)}/${coachLimit}（${role === 'guest' ? '访客' : '免费会员'}）· 升级`
                    : `⚡ ${Math.max(0, coachLimit - coachUsed)}/${coachLimit} AI Reviews Left · Upgrade`}
              </button>
            </div>
          </div>

          {/* 7-Day Curriculum Grid */}
          <h2 className="brawl-h2">{t('curriculumTitle')}</h2>
          <div className="brawl-cards">
            {COACH_LESSONS.map((lesson) => {
              const copy = isZh ? lesson.zh : lesson.en;
              const isSelected = lesson.id === selectedLesson.id;
              const isDone = progress.completedIds.includes(lesson.id);
              return (
                <button
                  key={lesson.id}
                  type="button"
                  onClick={() => setSelectedLesson(lesson)}
                  className={`brawl-card${isSelected ? ' brawl-card--gold' : ''}`}
                  style={{
                    textAlign: 'left',
                    cursor: 'pointer',
                    color: 'inherit',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: 8,
                    }}
                  >
                    <span
                      style={{
                        fontSize: 12,
                        fontWeight: 800,
                        color: '#ffcc00',
                        letterSpacing: 1,
                      }}
                    >
                      DAY {lesson.day} · {formatClock(lesson.durationSec)}
                    </span>
                    {isDone && (
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 800,
                          color: '#39ff6a',
                        }}
                      >
                        ✓ {t('completedBadge')}
                      </span>
                    )}
                  </div>
                  <h3 style={{ fontSize: 19, margin: '4px 0 8px' }}>
                    {copy.title}
                  </h3>
                  <p className="brawl-bio" style={{ minHeight: 44 }}>
                    {copy.subtitle}
                  </p>
                  <div className="brawl-stats">
                    <span>🥊 {lesson.targetPunches}</span>
                    <span>
                      {lesson.targetSlips > 0
                        ? `💨 ${lesson.targetSlips}`
                        : t(`difficulty.${lesson.difficulty}`)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* World Boxing Legends Technical Library */}
          <h2 className="brawl-h2" style={{ marginTop: 48 }}>
            {t('legendsTitle')}
          </h2>
          <p className="brawl-note" style={{ marginBottom: 22 }}>
            {t('legendsSub')}
          </p>
          <div className="brawl-cards">
            {BOXING_LEGENDS.map((leg: BoxingLegend) => {
              const lName = isZh ? leg.zhName : leg.name;
              const lStyle = isZh ? leg.zhStyle : leg.style;
              const lInspired = isZh ? leg.zhInspiredBy : leg.inspiredBy;
              const lData = isZh ? leg.zh : leg.en;
              return (
                <div
                  key={leg.id}
                  className="brawl-card"
                  style={{
                    textAlign: 'left',
                    borderColor: `${leg.accentColor}66`,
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
                        border: `1px solid ${leg.accentColor}55`,
                        background: '#0b1220',
                      }}
                    >
                      <img
                        src={leg.portrait}
                        alt={lName}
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
                            leg.division === 'women'
                              ? 'rgba(244, 63, 94, 0.92)'
                              : 'rgba(15, 23, 42, 0.86)',
                          color: '#fff',
                          letterSpacing: 0.8,
                        }}
                      >
                        {leg.division === 'women'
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
                        {leg.eloRating} Elo
                      </span>
                    </div>
                    <div
                      style={{
                        fontSize: 11,
                        fontWeight: 800,
                        color: leg.accentColor,
                        letterSpacing: 0.8,
                      }}
                    >
                      {lInspired}
                    </div>
                    <h3
                      style={{
                        fontSize: 20,
                        margin: '4px 0 4px',
                        color: '#f8fafc',
                      }}
                    >
                      {lName}
                    </h3>
                    <div
                      style={{
                        fontSize: 13,
                        color: '#f59e0b',
                        marginBottom: 8,
                      }}
                    >
                      {lStyle}
                    </div>
                    <p
                      className="brawl-bio"
                      style={{ minHeight: 0, marginBottom: 10 }}
                    >
                      {lData.philosophy}
                    </p>
                    <ul
                      style={{
                        margin: '0 0 12px 16px',
                        padding: 0,
                        fontSize: 12,
                        color: '#cbd5e1',
                        lineHeight: 1.55,
                      }}
                    >
                      {lData.mechanics.slice(0, 2).map((m, idx) => (
                        <li key={idx}>{m}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="brawl-row" style={{ gap: 8 }}>
                    <button
                      type="button"
                      className="brawl-btn"
                      style={{ flex: 1, fontSize: 12 }}
                      onClick={() =>
                        startTraining(
                          {
                            id: `legend-${leg.id}`,
                            day: 7,
                            focus: 'shadowboxing',
                            difficulty: 'intermediate',
                            durationSec: 150,
                            targetPunches: 65,
                            targetSlips: 12,
                            en: {
                              title: `${leg.name} — ${leg.style}`,
                              subtitle: leg.en.philosophy,
                              goal: leg.en.cameraTip,
                              cues: leg.en.mechanics,
                            },
                            zh: {
                              title: `${leg.zhName} — ${leg.zhStyle}`,
                              subtitle: leg.zh.philosophy,
                              goal: leg.zh.cameraTip,
                              cues: leg.zh.mechanics,
                            },
                            combos: leg.signatureCombos,
                          },
                          mode
                        )
                      }
                    >
                      {t('trainLegendBtn', { name: lName })}
                    </button>
                    <LocaleLink
                      href={Routes.Ring}
                      className="brawl-btn brawl-btn--ghost"
                      style={{
                        textDecoration: 'none',
                        fontSize: 12,
                        padding: '10px 12px',
                      }}
                    >
                      🥊 {t('sparLegendBtn')}
                    </LocaleLink>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {stage === 'train' && (
        <section className="brawl-section" style={{ maxWidth: 920 }}>
          {/* Live Combo Callout & Timer */}
          <div
            className="brawl-panel"
            style={{
              maxWidth: 900,
              borderColor: metrics.guardTight ? '#ffcc00' : '#ff3333',
              textAlign: 'center',
            }}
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
                DAY {selectedLesson.day} · {lessonCopy.title}
              </span>
              <span
                style={{
                  fontSize: 32,
                  fontWeight: 900,
                  color: timeLeft <= 15 ? '#ff4444' : '#ffcc00',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                ⏱ {formatClock(timeLeft)}
              </span>
            </div>

            {currentCombo && (
              <div
                style={{
                  background: '#0d0d0d',
                  border: '2px solid #ffcc00',
                  borderRadius: 12,
                  padding: '18px 14px',
                  marginBottom: 16,
                }}
              >
                <div
                  style={{
                    fontSize: 36,
                    fontWeight: 900,
                    letterSpacing: 3,
                    color: '#ffcc00',
                  }}
                >
                  {currentCombo.code}
                </div>
                <div style={{ fontSize: 18, color: '#fff', marginTop: 6 }}>
                  {isZh ? currentCombo.zh : currentCombo.en}
                </div>
              </div>
            )}

            {currentCombo && (
              <ActionDemoCard comboCode={currentCombo.code} isZh={isZh} />
            )}

            {alertBanner && (
              <div
                style={{
                  background: metrics.guardTight ? '#122918' : '#3a1111',
                  color: metrics.guardTight ? '#39ff6a' : '#ff8080',
                  border: `1px solid ${metrics.guardTight ? '#39ff6a' : '#ff4444'}`,
                  borderRadius: 8,
                  padding: '8px 14px',
                  fontWeight: 800,
                  marginBottom: 14,
                }}
              >
                {alertBanner}
              </div>
            )}

            {/* Camera View with MediaPipe Skeleton Overlay & Telemetry HUD */}
            {mode === 'camera' && (
              <div style={{ marginBottom: 16 }}>
                <div
                  className="brawl-row"
                  style={{
                    justifyContent: 'space-between',
                    maxWidth: 640,
                    margin: '0 auto 8px',
                    fontSize: 12,
                    color: '#94a3b8',
                  }}
                >
                  <span>
                    {poseLocked
                      ? `🟢 ${t('trackingLocked')} · ${liveFps} FPS`
                      : `🟡 ${t('trackingSearching')}`}
                  </span>
                  <div className="brawl-row" style={{ gap: 8 }}>
                    {cameras.length > 1 && (
                      <select
                        value={selectedCameraId}
                        onChange={(e) => setSelectedCameraId(e.target.value)}
                        className="brawl-field"
                        style={{ padding: '4px 8px', fontSize: 12 }}
                      >
                        {cameras.map((cam, i) => (
                          <option key={cam.deviceId} value={cam.deviceId}>
                            {cam.label || `Camera ${i + 1}`}
                          </option>
                        ))}
                      </select>
                    )}
                    <button
                      type="button"
                      className="brawl-btn brawl-btn--ghost"
                      style={{ padding: '4px 10px', fontSize: 12 }}
                      onClick={() => setMirrored((m) => !m)}
                    >
                      {mirrored ? t('mirrorOn') : t('mirrorOff')}
                    </button>
                    <button
                      type="button"
                      className="brawl-btn brawl-btn--ghost"
                      style={{ padding: '4px 10px', fontSize: 12 }}
                      onClick={startPoseSimulator}
                    >
                      🤖 {t('simulatorBtn')}
                    </button>
                  </div>
                </div>
                <div
                  style={{
                    position: 'relative',
                    width: '100%',
                    maxWidth: 640,
                    margin: '0 auto',
                    borderRadius: 12,
                    overflow: 'hidden',
                    border: `3px solid ${metrics.guardTight ? '#10b981' : '#ef4444'}`,
                    background: '#050810',
                    aspectRatio: '4 / 3',
                  }}
                >
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      transform: mirrored ? 'scaleX(-1)' : 'none',
                    }}
                  />
                  <canvas
                    ref={canvasRef}
                    style={{
                      position: 'absolute',
                      inset: 0,
                      width: '100%',
                      height: '100%',
                      transform:
                        mirrored && cameraStatus !== 'simulating'
                          ? 'scaleX(-1)'
                          : 'none',
                      pointerEvents: 'none',
                    }}
                  />
                  {cameraStatus === 'loading' && (
                    <div
                      style={{
                        position: 'absolute',
                        inset: 0,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: 'rgba(5,8,16,0.78)',
                        color: '#f59e0b',
                        fontWeight: 800,
                      }}
                    >
                      {t('cameraLoading')}
                    </div>
                  )}
                  {cameraStatus === 'calibrating' && (
                    <div
                      style={{
                        position: 'absolute',
                        inset: 0,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 8,
                        background: 'rgba(5,8,16,0.72)',
                        color: '#f8fafc',
                        fontWeight: 800,
                      }}
                    >
                      <div style={{ fontSize: 48, color: '#f59e0b' }}>
                        {calibCountdown}
                      </div>
                      <div>{t('calibratingHint')}</div>
                    </div>
                  )}
                  {cameraStatus === 'error' && (
                    <div
                      style={{
                        position: 'absolute',
                        inset: 0,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 12,
                        padding: 20,
                        background: 'rgba(5,8,16,0.9)',
                        color: '#fca5a5',
                      }}
                    >
                      <div>{cameraError || t('cameraDeniedFallback')}</div>
                      <div
                        className="brawl-row"
                        style={{ justifyContent: 'center' }}
                      >
                        <button
                          type="button"
                          className="brawl-btn"
                          onClick={startPoseSimulator}
                        >
                          🤖 {t('simulatorBtn')}
                        </button>
                        <button
                          type="button"
                          className="brawl-btn brawl-btn--ghost"
                          onClick={() => setMode('voice')}
                        >
                          {t('switchToVoiceBtn')}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Live HUD Counters */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
                gap: 10,
                marginBottom: 16,
              }}
            >
              <div
                style={{ background: '#111', padding: 12, borderRadius: 10 }}
              >
                <div style={{ fontSize: 11, color: '#999' }}>
                  {t('hudPunches')}
                </div>
                <div
                  style={{ fontSize: 26, fontWeight: 900, color: '#ffcc00' }}
                >
                  {metrics.punches}
                  <span style={{ fontSize: 12, color: '#777' }}>
                    /{selectedLesson.targetPunches}
                  </span>
                </div>
              </div>
              <div
                style={{ background: '#111', padding: 12, borderRadius: 10 }}
              >
                <div style={{ fontSize: 11, color: '#999' }}>
                  {t('hudGuard')}
                </div>
                <div
                  style={{
                    fontSize: 26,
                    fontWeight: 900,
                    color: metrics.guardTight ? '#39ff6a' : '#ff4444',
                  }}
                >
                  {mode === 'camera' ? `${guardScoreLive}%` : 'TIGHT'}
                </div>
              </div>
              <div
                style={{ background: '#111', padding: 12, borderRadius: 10 }}
              >
                <div style={{ fontSize: 11, color: '#999' }}>
                  {t('hudSlips')}
                </div>
                <div
                  style={{ fontSize: 26, fontWeight: 900, color: '#33e0ff' }}
                >
                  {metrics.slips + metrics.ducks}
                </div>
              </div>
              <div
                style={{ background: '#111', padding: 12, borderRadius: 10 }}
              >
                <div style={{ fontSize: 11, color: '#999' }}>
                  {t('hudDrops')}
                </div>
                <div
                  style={{ fontSize: 26, fontWeight: 900, color: '#ff8888' }}
                >
                  {metrics.guardDrops}
                </div>
              </div>
            </div>

            {/* Smooth Round Progress Bar & Beginner Guidance */}
            <div
              style={{
                width: '100%',
                height: 6,
                background: '#1e293b',
                borderRadius: 999,
                overflow: 'hidden',
                marginBottom: 10,
              }}
            >
              <div
                style={{
                  width: `${Math.max(
                    0,
                    Math.min(
                      100,
                      ((selectedLesson.durationSec - timeLeft) /
                        Math.max(1, selectedLesson.durationSec)) *
                        100
                    )
                  )}%`,
                  height: '100%',
                  background: 'linear-gradient(90deg, #f97316, #ffcc00)',
                  transition: 'width 0.5s linear',
                }}
              />
            </div>
            <p
              style={{
                fontSize: 12,
                color: '#94a3b8',
                marginBottom: 14,
              }}
            >
              {mode === 'camera'
                ? isZh
                  ? '📷 面对摄像头站稳后跟着黄色大字口令出拳，系统会自动实时纠错并计分。'
                  : '📷 Face your webcam and throw punches on each yellow callout for live AI scoring.'
                : isZh
                  ? '🎙️ 当前为纯语音靶师模式：听口令出拳（可按 Space 记拳），或直接点下方绿色按钮一键开启摄像头自动识别！'
                  : '🎙️ Voice Pad-Man mode: follow callouts (tap Space to log) or click the green button below to enable live AI Webcam tracking!'}
            </p>

            {/* Manual counter controls + 1-click switch to Camera AI inside active round */}
            {mode === 'voice' && (
              <div
                className="brawl-row"
                style={{ justifyContent: 'center', marginBottom: 16, gap: 10 }}
              >
                <button
                  type="button"
                  className="brawl-btn"
                  style={{
                    background: '#10b981',
                    color: '#03120b',
                    fontWeight: 900,
                  }}
                  onClick={() => {
                    setMode('camera');
                    window.setTimeout(() => void startCameraPose(), 150);
                  }}
                >
                  📷{' '}
                  {isZh
                    ? '一键开启摄像头 AI 自动识别'
                    : 'Enable Live AI Webcam Now'}
                </button>
                <button
                  type="button"
                  className="brawl-btn"
                  onClick={() => logManualAction('punch')}
                >
                  🥊 {t('tapPunchBtn')} [Space]
                </button>
                <button
                  type="button"
                  className="brawl-btn brawl-btn--ghost"
                  onClick={() => logManualAction('slip')}
                >
                  💨 {t('tapSlipBtn')} [S]
                </button>
              </div>
            )}

            {/* Workout Control Bar */}
            <div className="brawl-row" style={{ justifyContent: 'center' }}>
              <button
                type="button"
                className="brawl-btn brawl-btn--ghost"
                onClick={() => setPaused((p) => !p)}
              >
                {paused ? t('resumeBtn') : t('pauseBtn')}
              </button>
              <button
                type="button"
                className="brawl-btn brawl-btn--ghost"
                onClick={() => setMuted((m) => !m)}
              >
                {muted ? t('voiceOff') : t('voiceOn')}
              </button>
              <button
                type="button"
                className="brawl-btn"
                onClick={() => void finishSession()}
              >
                {t('finishBtn')}
              </button>
              <button
                type="button"
                className="brawl-btn brawl-btn--ghost"
                onClick={() => {
                  stopCamera();
                  setStage('select');
                }}
              >
                {t('cancelBtn')}
              </button>
            </div>
          </div>
        </section>
      )}

      {stage === 'report' && summary && (
        <section className="brawl-section" style={{ maxWidth: 820 }}>
          <div role="status">{saved} · <LocaleLink href="/training-log">{isZh?'查看记录和下一课':'Training log & next drill'} →</LocaleLink></div>
          <div className="brawl-panel" style={{ borderColor: '#ffcc00' }}>
            <div style={{ textAlign: 'center', marginBottom: 18 }}>
              <div style={{ fontSize: 12, color: '#ffcc00', letterSpacing: 2 }}>
                {t('reportComplete')} · DAY {selectedLesson.day}
              </div>
              <div
                style={{
                  fontSize: 64,
                  fontWeight: 900,
                  color:
                    summary.grade === 'S'
                      ? '#ffcc00'
                      : summary.grade === 'A'
                        ? '#39ff6a'
                        : '#33e0ff',
                  lineHeight: 1.1,
                }}
              >
                {summary.grade}
              </div>
              <h2 style={{ fontSize: 24, color: '#fff', marginTop: 6 }}>
                {review?.headline || lessonCopy.title}
              </h2>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
                gap: 10,
                marginBottom: 20,
                textAlign: 'center',
              }}
            >
              <div
                style={{ background: '#111', padding: 12, borderRadius: 10 }}
              >
                <div style={{ fontSize: 11, color: '#999' }}>
                  {t('hudPunches')}
                </div>
                <div
                  style={{ fontSize: 24, fontWeight: 900, color: '#ffcc00' }}
                >
                  {summary.punches}
                </div>
              </div>
              <div
                style={{ background: '#111', padding: 12, borderRadius: 10 }}
              >
                <div style={{ fontSize: 11, color: '#999' }}>
                  {t('hudGuard')}
                </div>
                <div
                  style={{ fontSize: 24, fontWeight: 900, color: '#39ff6a' }}
                >
                  {mode==='camera'&&!motionOnly.current?summary.guardScore+'%':'—'}
                </div>
              </div>
              <div
                style={{ background: '#111', padding: 12, borderRadius: 10 }}
              >
                <div style={{ fontSize: 11, color: '#999' }}>
                  {t('hudSlips')}
                </div>
                <div
                  style={{ fontSize: 24, fontWeight: 900, color: '#33e0ff' }}
                >
                  {summary.slips + summary.ducks}
                </div>
              </div>
              <div
                style={{ background: '#111', padding: 12, borderRadius: 10 }}
              >
                <div style={{ fontSize: 11, color: '#999' }}>
                  {t('hudDrops')}
                </div>
                <div
                  style={{ fontSize: 24, fontWeight: 900, color: '#ff8888' }}
                >
                  {summary.guardDrops}
                </div>
              </div>
            </div>

            {/* AI Coach Technical Review */}
            <div
              style={{
                background: '#111',
                border: '1px solid #333',
                borderRadius: 12,
                padding: 16,
                marginBottom: 20,
              }}
            >
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 800,
                  color: '#ffcc00',
                  letterSpacing: 1,
                  marginBottom: 10,
                }}
              >
                🧠 {t('aiReviewTitle')}
              </div>
              {validation?<div><p>{isZh?'请完成验证以获取训练复盘':'Complete verification for your round review'}</p><Turnstile onToken={submitVerified}/></div>:reviewError?<p role="alert">{reviewError}</p>:reviewLoading ? (
                <p>{t('aiReviewLoading')}</p>
              ) : review ? (
                <div style={{ display: 'grid', gap: 10 }}>
                  <div>
                    <p>{review.source==='openrouter'?'AI · OpenRouter':(isZh?'规则复盘 · 本次未扣 AI 额度':'Rule-based review · No AI credit used')}</p>
                    <strong style={{ color: '#39ff6a' }}>
                      {t('reviewStrengths')}:
                    </strong>
                    <ul style={{ margin: '4px 0 0 18px', color: '#ddd' }}>
                      {review.strengths.slice(0,3).map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <strong style={{ color: '#ff8888' }}>
                      {t('reviewFixNext')}:
                    </strong>{' '}
                    <span style={{ color: '#eee' }}>{review.fixNext}</span>
                  </div>
                  <div>
                    <strong style={{ color: '#33e0ff' }}>
                      {t('reviewNextDrill')}:
                    </strong>{' '}
                    <span style={{ color: '#eee' }}>{review.nextDrill}</span>
                  </div>
                </div>
              ) : (
                <p>{t('aiReviewFallback')}</p>
              )}
            </div>

            <div className="brawl-row" style={{ justifyContent: 'center' }}>
              {selectedLesson.day < COACH_LESSONS.length && (
                <button
                  type="button"
                  className="brawl-cta"
                  style={{ border: 'none', cursor: 'pointer', fontWeight: 900 }}
                  onClick={() =>
                    startTraining(COACH_LESSONS[selectedLesson.day], mode)
                  }
                >
                  {t('nextDayBtn', { day: selectedLesson.day + 1 })}
                </button>
              )}
              <button
                type="button"
                className="brawl-btn brawl-btn--ghost"
                onClick={() => startTraining(selectedLesson, mode)}
              >
                {t('trainAgainBtn')}
              </button>
              <button
                type="button"
                className="brawl-btn brawl-btn--ghost"
                onClick={() => setStage('select')}
              >
                {t('backToCurriculumBtn')}
              </button>
              <LocaleLink
                href={Routes.Arena}
                className="brawl-btn brawl-btn--ghost"
                style={{ textDecoration: 'none' }}
              >
                {t('tryArenaBtn')}
              </LocaleLink>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
