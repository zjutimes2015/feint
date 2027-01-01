import {it,expect,vi} from 'vitest';
import {randomUUID,randomBytes} from 'node:crypto';
import {Webhook} from 'standardwebhooks';

const auth=vi.hoisted(()=>({id:''}));
vi.mock('@/lib/server',()=>({getSession:async()=>({user:{id:auth.id}})}));
const isolated=process.env.FEINT_TEST_DB==='memory';
vi.mock('@/lib/brawlverse/db',async()=>{
 const {PGlite}=await import('@electric-sql/pglite');
 const db=new PGlite();
 await db.exec(`CREATE TABLE IF NOT EXISTS subscriptions (
  device_hash TEXT PRIMARY KEY,
  tier TEXT NOT NULL DEFAULT 'free',
  status TEXT NOT NULL DEFAULT 'active',
  stripe_customer_id TEXT NOT NULL DEFAULT '',
  stripe_subscription_id TEXT NOT NULL DEFAULT '',
  current_period_end DOUBLE PRECISION NOT NULL DEFAULT 0,
  created_at DOUBLE PRECISION NOT NULL,
  updated_at DOUBLE PRECISION NOT NULL
);CREATE TABLE IF NOT EXISTS webhook_events (
  event_id TEXT PRIMARY KEY,
  created_at DOUBLE PRECISION NOT NULL
);
 ALTER TABLE subscriptions ADD COLUMN dodo_customer_id TEXT DEFAULT '';
 ALTER TABLE subscriptions ADD COLUMN dodo_subscription_id TEXT DEFAULT '';`);
 const qAll=async(sql:string,args:unknown[]=[])=> (await db.query(sql,args)).rows;
 return {qAll,qOne:async(sql:string,args:unknown[])=>(await qAll(sql,args))[0]??null,
 qWrite:async(sql:string,args:unknown[]=[]) => (await db.query(sql,args)).affectedRows,
 sha:(s:string)=>s,checkRate:async()=>true};
});
it('persists private rounds, settles matching reports and applies signed membership events',async()=>{
 expect(isolated).toBe(true);
 const gym=await import('@/app/api/gym/route');
 const {POST:receive}=await import('@/app/api/webhooks/dodo/route');
 const {entitlements}=await import('@/lib/brawlverse/entitlements');
 const a=randomUUID(),b=randomUUID(),id=randomUUID();
 const origin='http://localhost:3000',url=origin+'/api/gym';
 async function post(uid:string,op:string,args:object={},status=200){
  auth.id=uid;
  const res=await gym.POST(new Request(url,{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({op,...args})}));
  expect(res.status,op).toBe(status);
 }
 async function read(uid:string,query:string){
  auth.id=uid;
  const res=await gym.GET(new Request(url+'?'+query));
  expect(res.status,query).toBe(200);
  return res.json();
 }
 const round={id,day:1,guard:0,seconds:90,punches:16};
 await post(a,'round',round);await post(a,'round',round);
 await post(a,'tip',{id,tip:'jab'});
 expect((await read(a,'view=log')).rounds).toMatchObject([{...round,tip:'jab'}]);
 expect((await read(b,'view=log')).rounds).toEqual([]);
 for(const uid of [a,b])await post(uid,'profile',{handle:uid.slice(0,8),country:'US',city:'Seattle'});
 await post(a,'create',{title:'Test Club'});
 const code=(await read(a,'scope=club')).me.club;
 await post(b,'join',{code});
 expect((await read(b,'scope=club')).rows).toHaveLength(2);
 const now=Date.now(),bout='BOX123-'+(now-120000)+'-'+now;
 const match={bout,actions:[now-10000,now-5000]};
 await post(a,'bout',{...match,slot:'A',result:'W',actions:[0,0]},400);
 await post(a,'bout',{...match,slot:'A',result:'W'});
 expect((await read(a,'scope=club')).rows[0].points).toBe(0);
 await post(b,'bout',{...match,slot:'B',result:'L'});
 await post(b,'bout',{...match,slot:'B',result:'L'});
 expect((await read(b,'scope=club')).rows).toMatchObject([{points:3,bouts:1},{points:0,bouts:1}]);
 for(let i=2;i<=4;i++){
   const newer={...match,bout:'X'+i+match.bout};
   await post(a,'bout',{...newer,slot:'A',result:'W'});
   await post(b,'bout',{...newer,slot:'B',result:'L'});
 }
 for(const scope of ['world','country','city','club']){
   expect((await read(b,'scope='+scope)).rows).toMatchObject([{points:9,bouts:3},{points:0,bouts:3}]);
 }
 await post(a,'clear');
 expect((await read(a,'view=log')).rounds).toEqual([]);
 const secret='whsec_'+randomBytes(32).toString('base64');
 vi.stubEnv('DODO_PAYMENTS_WEBHOOK_SECRET',secret);
 const hook=new Webhook(secret);
 async function event(type:string,eventID:string){
  const date=new Date(),payload=JSON.stringify({type,data:{metadata:{device_hash:'u:'+a,tier:'ringside'},subscription_id:'sub_test'}});
  const r=await receive(new Request(origin+'/api/webhooks/dodo',{method:'POST',body:payload,headers:{
   'webhook-id':eventID,'webhook-timestamp':String(Math.floor(date.getTime()/1000)),'webhook-signature':hook.sign(eventID,date,payload)}}));
  expect(r.status).toBe(200);
  return r.json();
 }
 expect((await entitlements('u:'+a)).tier).toBe('free');
 await event('subscription.active',a);
 expect(await entitlements('u:'+a)).toMatchObject({tier:'ringside',arena_all_fighters:true});
 expect((await event('subscription.active',a)).duplicate).toBe(true);
 expect((await entitlements('u:'+b)).tier).toBe('free');
 await event('subscription.cancelled',b);
 expect((await entitlements('u:'+a)).tier).toBe('free');
 vi.unstubAllEnvs();
},45000);
