import { NextResponse } from 'next/server';

const ALLOWED_EVENTS = new Set(['start', 'complete', 'download', 'share']);

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      event?: string;
      mode?: 'camera' | 'demo';
      score?: number;
      grade?: string;
      runs?: number;
      ext?: string;
    };

    const event = String(body.event || '');
    if (!ALLOWED_EVENTS.has(event)) {
      return NextResponse.json({ error: 'invalid event' }, { status: 400 });
    }

    console.info('[FEINT_DANCE_FUNNEL]', {
      event,
      mode: body.mode || 'unknown',
      score: typeof body.score === 'number' ? body.score : undefined,
      grade: body.grade || undefined,
      runs: typeof body.runs === 'number' ? body.runs : undefined,
      ext: body.ext || undefined,
      ts: new Date().toISOString(),
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
