/**
 * 双轨身份:登录用户绑定 Better Auth userId,游客用设备指纹。
 * 数据表主键列(device_hash)统一存 identity key:
 *   游客:sha256(device_id) —— 与原站行为完全一致
 *   登录用户:'u:' + userId
 */
import { auth } from '@/lib/auth';
import { qWrite, sha } from './db';

export interface Identity {
  /** 写入 device_hash 列的值 */
  key: string;
  /** 是否已登录 */
  authed: boolean;
  /** Better Auth userId(游客为 null) */
  userId: string | null;
}

const GUEST_KEY_MIN_LEN = 8;

/**
 * 解析请求身份。登录态优先;否则要求客户端带 device_id(>=8 位)。
 * 返回 null 表示连游客身份都不合法,接口应拒绝。
 */
export async function resolveIdentity(
  req: Request,
  deviceId?: string
): Promise<Identity | null> {
  try {
    const session = await auth.api.getSession({ headers: req.headers });
    if (session?.user?.id) {
      return {
        key: 'u:' + session.user.id,
        authed: true,
        userId: session.user.id,
      };
    }
  } catch {
    // session 解析失败按游客处理
  }
  const d = (deviceId || '').trim();
  if (d.length < GUEST_KEY_MIN_LEN) return null;
  return { key: sha(d), authed: false, userId: null };
}

/**
 * 是否管理员。
 * 1) 机器令牌:X-Admin-Token 命中 ADMIN_OPS_TOKEN(供生产管线 / Cron 调用,不依赖浏览器会话)
 * 2) 浏览器:Better Auth admin 插件角色
 */
export async function isAdmin(req: Request): Promise<boolean> {
  const ops = process.env.ADMIN_OPS_TOKEN || process.env.ADMIN_TOKEN || '';
  if (ops) {
    const got = req.headers.get('x-admin-token') || '';
    if (got.length === ops.length && got === ops) return true;
  }
  try {
    const session = await auth.api.getSession({ headers: req.headers });
    return session?.user?.role === 'admin';
  } catch {
    return false;
  }
}

/**
 * 登录后把游客数据归并到账号:重写各业务表的 device_hash。
 * 幂等;player_credits 主键冲突时合并余额。
 */
export async function claimGuestData(
  userId: string,
  deviceId: string
): Promise<void> {
  const d = (deviceId || '').trim();
  if (!userId || d.length < GUEST_KEY_MIN_LEN) return;
  const from = sha(d);
  const to = 'u:' + userId;
  if (from === to) return;

  // 站内积分:若用户键已存在,合并余额后删除游客账户;否则直接改键
  // 注意:$1 必须被引用,否则 Postgres 无法推断参数类型(could not determine data type of parameter $1)
  await qWrite(
    `INSERT INTO player_credits (device_hash, balance, updated_at)
     SELECT $2, 0, $3
     WHERE NOT EXISTS (SELECT 1 FROM player_credits WHERE device_hash = $2)
       AND $1 <> ''`,
    [from, to, Date.now() / 1000]
  );
  await qWrite(
    `UPDATE player_credits SET
       balance = (SELECT balance FROM player_credits WHERE device_hash = $1)
              + (SELECT balance FROM player_credits WHERE device_hash = $2),
       updated_at = $3
     WHERE device_hash = $2 AND EXISTS (SELECT 1 FROM player_credits WHERE device_hash = $1)`,
    [from, to, Date.now() / 1000]
  );
  await qWrite('DELETE FROM player_credits WHERE device_hash = $1', [from]);

  // votes 有 (bout_id, round_no, device_hash) 唯一约束:冲突时保留用户键已有投票
  await qWrite(
    `DELETE FROM votes g
     WHERE g.device_hash = $1
       AND EXISTS (
         SELECT 1 FROM votes u
         WHERE u.device_hash = $2
           AND u.bout_id = g.bout_id
           AND u.round_no = g.round_no
       )`,
    [from, to]
  );
  await qWrite('UPDATE votes SET device_hash = $2 WHERE device_hash = $1', [
    from,
    to,
  ]);
  await qWrite(
    'UPDATE fan_captions SET device_hash = $2 WHERE device_hash = $1',
    [from, to]
  );
  // fantasy_teams 有 (device_hash, season) 唯一约束:冲突时保留用户键已有行
  await qWrite(
    'DELETE FROM fantasy_teams WHERE device_hash = $1 AND season IN (SELECT season FROM fantasy_teams WHERE device_hash = $2)',
    [from, to]
  );
  await qWrite(
    'UPDATE fantasy_teams SET device_hash = $2 WHERE device_hash = $1',
    [from, to]
  );
  // subscriptions 主键冲突时保留用户键已有记录(付费记录以支付侧为准)
  await qWrite(
    'DELETE FROM subscriptions WHERE device_hash = $1 AND EXISTS (SELECT 1 FROM subscriptions WHERE device_hash = $2)',
    [from, to]
  );
  await qWrite(
    'UPDATE subscriptions SET device_hash = $2 WHERE device_hash = $1',
    [from, to]
  );

  // Arena 战绩、对局、每日同题、连胜与挑战码归并
  await qWrite('UPDATE arena_matches SET player_a = $2 WHERE player_a = $1', [
    from,
    to,
  ]);
  await qWrite('UPDATE arena_matches SET player_b = $2 WHERE player_b = $1', [
    from,
    to,
  ]);
  await qWrite(
    'UPDATE arena_challenges SET created_by = $2 WHERE created_by = $1',
    [from, to]
  );

  // arena_rankings 主键为 player: 双方都存在时叠加胜负/KO，保留更高段位与连胜
  await qWrite(
    `UPDATE arena_rankings u
     SET wins = u.wins + g.wins,
         losses = u.losses + g.losses,
         kos = u.kos + g.kos,
         rating = GREATEST(u.rating, g.rating),
         streak = GREATEST(u.streak, g.streak),
         best_streak = GREATEST(u.best_streak, g.best_streak),
         updated_at = GREATEST(u.updated_at, g.updated_at)
     FROM arena_rankings g
     WHERE u.player = $2 AND g.player = $1`,
    [from, to]
  );
  await qWrite(
    `DELETE FROM arena_rankings
     WHERE player = $1
       AND EXISTS (SELECT 1 FROM arena_rankings WHERE player = $2)`,
    [from, to]
  );
  await qWrite('UPDATE arena_rankings SET player = $2 WHERE player = $1', [
    from,
    to,
  ]);

  // arena_daily_runs 主键为 (day_key, player): 同日冲突时累加尝试次数并保留更优成绩
  await qWrite(
    `UPDATE arena_daily_runs u
     SET attempts = u.attempts + g.attempts,
         wins = CASE
           WHEN (g.wins > u.wins)
             OR (g.wins = u.wins AND g.hp_left > u.hp_left)
             OR (g.wins = u.wins AND g.hp_left = u.hp_left AND g.rounds < u.rounds)
           THEN g.wins ELSE u.wins END,
         hp_left = CASE
           WHEN (g.wins > u.wins)
             OR (g.wins = u.wins AND g.hp_left > u.hp_left)
             OR (g.wins = u.wins AND g.hp_left = u.hp_left AND g.rounds < u.rounds)
           THEN g.hp_left ELSE u.hp_left END,
         rounds = CASE
           WHEN (g.wins > u.wins)
             OR (g.wins = u.wins AND g.hp_left > u.hp_left)
             OR (g.wins = u.wins AND g.hp_left = u.hp_left AND g.rounds < u.rounds)
           THEN g.rounds ELSE u.rounds END,
         updated_at = GREATEST(u.updated_at, g.updated_at)
     FROM arena_daily_runs g
     WHERE u.player = $2 AND g.player = $1 AND u.day_key = g.day_key`,
    [from, to]
  );
  await qWrite(
    `DELETE FROM arena_daily_runs g
     WHERE g.player = $1
       AND EXISTS (
         SELECT 1 FROM arena_daily_runs u
         WHERE u.player = $2 AND u.day_key = g.day_key
       )`,
    [from, to]
  );
  await qWrite('UPDATE arena_daily_runs SET player = $2 WHERE player = $1', [
    from,
    to,
  ]);

  // arena_daily_streaks 主键为 player: 保留更长连击与最近打卡日
  await qWrite(
    `UPDATE arena_daily_streaks u
     SET days = GREATEST(u.days, g.days),
         best = GREATEST(u.best, g.best),
         last_day = GREATEST(u.last_day, g.last_day),
         updated_at = GREATEST(u.updated_at, g.updated_at)
     FROM arena_daily_streaks g
     WHERE u.player = $2 AND g.player = $1`,
    [from, to]
  );
  await qWrite(
    `DELETE FROM arena_daily_streaks
     WHERE player = $1
       AND EXISTS (SELECT 1 FROM arena_daily_streaks WHERE player = $2)`,
    [from, to]
  );
  await qWrite('UPDATE arena_daily_streaks SET player = $2 WHERE player = $1', [
    from,
    to,
  ]);
}
