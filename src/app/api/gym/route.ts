import {getSession} from '@/lib/server';
import {qAll,qOne,qWrite,checkRate,sha} from '@/lib/brawlverse/db';
import {randomUUID} from 'node:crypto';
import {NextResponse} from 'next/server';

export const dynamic='force-dynamic';
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
const schema=[
 'CREATE TABLE IF NOT EXISTS gym_rounds (uid text NOT NULL, id uuid NOT NULL, day int NOT NULL, seconds int NOT NULL, punches int NOT NULL, guard int, logged timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(uid,id))',
 'ALTER TABLE gym_rounds ADD COLUMN IF NOT EXISTS tip text',
 'CREATE INDEX IF NOT EXISTS gym_recent ON gym_rounds(uid,logged DESC)',
 'CREATE TABLE IF NOT EXISTS gym_clubs (code text PRIMARY KEY, title text NOT NULL, owner_id text UNIQUE NOT NULL)',
 'CREATE TABLE IF NOT EXISTS gym_members (uid text PRIMARY KEY, handle text NOT NULL, country text NOT NULL, city text NOT NULL, club text REFERENCES gym_clubs(code), tag uuid UNIQUE NOT NULL)',
 'CREATE TABLE IF NOT EXISTS gym_reports (bout text NOT NULL, slot text NOT NULL, uid text NOT NULL, result text NOT NULL, played timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(bout,slot), UNIQUE(bout,uid))',
 'CREATE INDEX IF NOT EXISTS gym_played ON gym_reports(played)'
];
let ready=false;
async function ensure(){
 if(ready)return;
 for(const sql of schema)await qWrite(sql);
 ready=true;
}
const profile=(uid:string)=>qOne<{handle:string;country:string;city:string;club:string|null;tag:string;title:string|null}>('SELECT m.handle,m.country,m.city,m.club,m.tag,c.title FROM gym_members m LEFT JOIN gym_clubs c ON c.code=m.club WHERE m.uid=$1',[uid]);
export async function GET(req:Request){
 try{
 const uid=(await getSession())?.user.id;
 if(!uid)return reply({error:'login'},401);
 await ensure();
 const query=new URL(req.url).searchParams;
 if(query.get('view')==='log')return reply({rounds:await qAll('SELECT id, day, seconds,punches,guard,tip, (extract(epoch from logged)*1000)::bigint::float8 AS at FROM gym_rounds WHERE uid=$1 ORDER BY logged DESC LIMIT 365',[uid])});
 const me=await profile(uid);
 if(!me)return reply({me:null,rows:[]});
 const scope=query.get('scope');
 const month=new Date();month.setUTCDate(1);month.setUTCHours(0,0,0,0);
 if(query.get('previous')==='1')month.setUTCMonth(month.getUTCMonth()-1);
 const start=month.toISOString();month.setUTCMonth(month.getUTCMonth()+1);
 const where=scope==='club'?'m.club=$4':scope==='city'?'m.country=$2 AND lower(m.city)=lower($3)':scope==='country'?'m.country=$2':'true';
 const rows=await qAll(`WITH paired AS (
 SELECT a.uid,a.result,row_number() over (partition by a.uid,b.uid,((case when a.slot='A' then a.played else b.played end) at time zone 'UTC')::date order by (case when a.slot='A' then a.played else b.played end),a.bout) AS pair_game FROM gym_reports a JOIN gym_reports b ON b.bout=a.bout AND b.slot<>a.slot AND b.uid<>a.uid
 WHERE (a.slot='A' AND a.played >= $1 AND a.played < $5 OR b.slot='A' AND b.played >= $1 AND b.played < $5)
 AND abs(extract(epoch FROM a.played-b.played))<300
 AND (a.result||b.result) IN ('WL','LW','DD')), confirmed AS (SELECT uid,result FROM paired WHERE pair_game<=3)
 SELECT m.tag,m.handle,m.country,m.city,count(c.result)::int AS bouts,
 coalesce(sum(CASE c.result WHEN 'W' THEN 3 WHEN 'D' THEN 1 ELSE 0 END),0)::int AS points
 FROM gym_members m LEFT JOIN confirmed c ON c.uid=m.uid
 WHERE ${where} AND $2::text IS NOT NULL AND $3::text IS NOT NULL AND $4::text IS NOT NULL
 GROUP BY m.uid ORDER BY points DESC,bouts DESC,m.tag LIMIT 100`,[start,me.country,me.city,me.club??'',month.toISOString()]);
 return reply({me,rows,season:start.slice(0,7)});
 }catch{return reply({error:'unavailable'},503)}
}
function clean(v:unknown,max:number){
 return typeof v==='string'&&v.trim().length<=max&&/^[\p{L}\p{M}\p{N} .'-]+$/u.test(v)?v.trim():'';
}
export async function POST(req:Request){
 if(req.headers.get('origin')!==new URL(req.url).origin||!req.headers.get('content-type')?.startsWith('application/json'))return reply({},403);
 if(Number(req.headers.get('content-length'))>4096)return reply({},413);
 try{
 const uid=(await getSession())?.user.id;
 if(!uid)return reply({},401);
 const body=await req.json().catch(()=>null);
 if(!body||typeof body!=='object')return reply({},400);
 await ensure();
 if(!await checkRate('gym:'+sha(uid)))return reply({},429);
 const {op,id,day,seconds,punches,guard,slot,result,bout}=body;
 const ok=()=>reply({ok:true});
 if(op==='round'&&typeof id==='string'&&/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)
 &&[day,seconds,punches].every(Number.isInteger)&&day>=1&&day<=7&&seconds>=10&&seconds<=3600&&punches>=0&&punches<=20000&&(guard===null||(Number.isInteger(guard)&&guard>=0&&guard<=100))){
 await qWrite('INSERT INTO gym_rounds(uid,id,day,seconds,punches,guard) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING',[uid,id,day,seconds,punches,guard]);return ok()}
 if(op==='tip'&&typeof id==='string'&&/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)&&typeof body.tip==='string'&&body.tip.length<=500){
 const changed=await qWrite('UPDATE gym_rounds SET tip=$1 WHERE uid=$2 AND id=$3',[body.tip,uid,id]);return changed?ok():reply({},404)}
 if(op==='clear'){await qWrite('DELETE FROM gym_rounds WHERE uid=$1',[uid]);return ok()}
 if(op==='profile'){
 const handle=clean(body.handle,24),country=clean(body.country,2).toUpperCase(),city=clean(body.city,40);
 if(!handle||!city||!/^([A-Z]{2})$/.test(country))return reply({},400);
 await qWrite('INSERT INTO gym_members(uid,handle,country,city,tag) VALUES ($1,$2,$3,$4,$5) ON CONFLICT(uid) DO UPDATE SET handle=excluded.handle,country=excluded.country,city=excluded.city',[uid,handle,country,city,randomUUID()]);return ok()}
 if(!['withdraw','create','join','leave','bout'].includes(op))return reply({},400);
 if(!await profile(uid))return reply({},409);
 if(op==='withdraw'){await qWrite('DELETE FROM gym_members WHERE uid=$1',[uid]);return ok()}
 if(op==='create'&&clean(body.title,36)){
 await qWrite(`WITH c AS (INSERT INTO gym_clubs(code,title,owner_id) VALUES($1,$2,$3) ON CONFLICT(owner_id) DO UPDATE SET title=excluded.title RETURNING code)
 UPDATE gym_members SET club=c.code FROM c WHERE uid=$3`,[randomUUID().replaceAll('-','').slice(0,16),clean(body.title,36),uid]);return ok()}
 if(op==='join'&&typeof body.code==='string'&&/^[a-f0-9]{16}$/.test(body.code)){
 const changed=await qWrite('UPDATE gym_members SET club=$1 WHERE uid=$2 AND EXISTS(SELECT 1 FROM gym_clubs WHERE code=$1)',[body.code,uid]);return changed?ok():reply({},404)}
 if(op==='leave'){await qWrite('UPDATE gym_members SET club=NULL WHERE uid=$1',[uid]);return ok()}
 if(op==='bout'&&typeof bout==='string'&&/^[a-z0-9_-]{2,64}-\d{13}-\d{13}$/i.test(bout)&&['A','B'].includes(slot)&&['W','L','D'].includes(result)){
 const times=bout.split('-').slice(-2);
 const began=Number(times[0]);
 const ended=Number(times[1]);
 const clock=Date.now();
 if(began>clock+5000 || ended-began<30000 || ended-began>300000 || clock-ended>300000)return reply({},400);
 const actions:unknown[]=Array.isArray(body.actions)?body.actions:[];
 if(actions.length!==2)return reply({},400);
 for(const value of actions){
   if(typeof value!=='number'||!Number.isSafeInteger(value)||value<began||value>ended||value>clock+5000)return reply({},400);
 }
 await qWrite('INSERT INTO gym_reports(bout,slot,uid,result) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING',[sha(bout),slot,uid,result]);return ok()}
 return reply({},400);
 }catch{return reply({error:'unavailable'},503)}
}
