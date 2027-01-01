'use client';
import {useEffect,useState} from 'react';
import {LocaleLink} from '@/i18n/navigation';
import {trainingBlock,nextDrill,type Round} from '@/lib/gym';
import {Share} from './tools';

const key='feint.gym.rounds.v1';
async function send(body:object){
 return fetch('/api/gym',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}).catch(()=>null);
}
function local():Round[]{
 try{const rows=JSON.parse(localStorage.getItem(key)??'[]');return Array.isArray(rows)?rows.filter(r=>r&&Number.isInteger(r.day)&&r.day>=1&&r.day<=7):[]}catch{return []}
}
export async function recordRound(round:Round){
 const response=await send({...round,op:'round'});
 if(response?.ok)return 'cloud';
 try{localStorage.setItem(key,JSON.stringify([round,...local()].slice(0,365)));return 'local'}catch{return 'failed'}
}
export async function saveTip(id:string,value:string,storage:string){
 const tip=value.slice(0,500);
 if(storage==='cloud'){await send({op:'tip',id,tip});return}
 if(storage==='local')try{localStorage.setItem(key,JSON.stringify(local().map(r=>r.id===id?{...r,tip}:r)))}catch{}
}
export function Log({z,compact=false}:{z:boolean;compact?:boolean}){
 const [rows,set]=useState<Round[]>([]),[status,change]=useState('loading');
 useEffect(()=>{let live=true;
 void fetch('/api/gym?view=log',{cache:'no-store'}).then(async r=>{
 if(r.status===401){if(live){change('guest');set(local())}return}
 if(!r.ok)throw Error();
 const data=await r.json();if(live){set(data.rounds);change('cloud')}
 }).catch(()=>{if(live){set(local());change('offline')}});return ()=>{live=false}},[]);
 if(status==='loading'||(compact&&!rows.length))return null;
 const d=nextDrill(rows),last=rows[0];
 const weeks=trainingBlock(rows,Date.now());
 const recentGuard=weeks[3]?.guard ?? 100;
 const focus=recentGuard < 70 ? 1 : d.day;
 const schedule=[focus,focus===1?2:4,5,7];
 return <div className="fg"><section>
 <small>{status==='cloud'?(z?'账号记录':'ACCOUNT LOG'):status==='guest'?(z?'本机记录':'DEVICE LOG'):(z?'离线 · 本机记录':'OFFLINE · DEVICE LOG')}</small>
 <h2>{d.reason[z?1:0]} · {z?'第'+d.day+'课':'Day '+d.day}</h2>
 {last?.tip&&<p>{z?'上次教练建议':'Last coaching note'} · {last.tip}</p>}
 <a href={(z?'/zh':'')+'/coach?day='+d.day+(last?.guard!=null?'&mode=camera':'')}>{z?'继续练习':'Train next'} →</a>
 {compact?<LocaleLink href="/training-log">{z?'训练记录':'Training log'}</LocaleLink>:<>
 {status==='guest'&&<LocaleLink href="/auth/login">{z?'登录后同步新回合':'Sign in to sync future rounds'}</LocaleLink>}
 <h2>{z?'过去 28 天':'Last 28 days'}</h2>
 {weeks.map((w,i)=><p key={i}>{z?'第 '+(i+1)+' 周':'Week '+(i+1)} · {w.days} {z?'天':'days'} · {w.minutes} min · {z?'护手':'Guard'} {w.guard===null?'—':w.guard+'%'}</p>)}
 <h2>{z?'未来四周练习重点':'Next four weeks'}</h2>
 <p>{z?'根据训练记录动态调整，薄弱护手优先。每周选择两天复习。':'Based on logged practice. Revisit each focus twice that week. Low guard scores bring stance work forward.'}</p>
 {schedule.map((day,i)=><a key={i} href={(z?'/zh':'')+'/coach?day='+day}>{z?'第'+(i+1)+'周':'Week '+(i+1)} · {z?'课程':'Lesson'} {day}</a>)}
 <p>{z?'最近最多365回合，护手分仅适用于摄像头。':'Last 365 rounds • Guard scores require camera tracking.'}</p>
 {last&&<Share z={z} text={'FEINT · Day '+last.day+' · '+last.seconds+'s'+' · '+last.punches+' punches'+(last.guard===null?'':' · Guard '+last.guard+'%')}/>}
 {rows.map(r=><p key={r.id}>{new Date(r.at).toLocaleDateString()} · D{r.day} · {r.seconds}s · {r.guard===null?r.punches+' 🥊':r.punches+' 🥊 · '+r.guard+'% 🛡'} {r.tip&&<small>{r.tip}</small>}</p>)}
 {!!rows.length&&<button onClick={async()=>{if(!confirm(z?'清空当前日志？':'Clear this training log?'))return;
 if(status==='cloud'){if(!(await send({op:'clear'}))?.ok){alert(z?'清除失败':'Could not clear');return}}else localStorage.removeItem(key);set([])}}>{z?'清空日志':'Clear log'}</button>}
 </>}
 </section></div>
}
type Member={tag:string;handle:string;city:string;country:string;club:string|null;title:string|null};
type Board={me:Member|null;rows:(Member&{points:number;bouts:number})[];season:string};
export function League({z}:{z:boolean}){
 const [data,set]=useState<Board>(),[scope,filter]=useState('world'),[prev,season]=useState(false),[version,refresh]=useState(0),[error,warn]=useState(''),[busy,lock]=useState(false);
 const fail=z?'无法保存，请检查输入或稍后重试。':'Could not save. Check your input or try again.';
 useEffect(()=>{let live=true;warn('');
 void fetch('/api/gym?scope='+scope+'&previous='+Number(prev),{cache:'no-store'}).then(async r=>{
 if(r.status===401){if(live)warn('login');return}
 if(!r.ok)throw Error();const d=await r.json();if(live)set(d)
 }).catch(()=>{if(live)warn(z?'暂时无法读取联赛':'League unavailable')});return ()=>{live=false}},[scope,prev,version,z]);
 async function act(body:object){
 lock(true);const r=await send(body);lock(false);if(!r?.ok){warn(fail);return}
 refresh(n=>n+1)
 }
 const me=data?.me;
 return <section>
 <LocaleLink href="/ring">{z?'创建对战房间并复制好友邀请':'Open Ring → Create room → Copy invite'}</LocaleLink>
 {error==='login'?<LocaleLink href="/auth/login">{z?'登录加入联赛':'Sign in to join the league'}</LocaleLink>:<p role="status">{error}</p>}
 {data&&<>
 <h2>{me?me.handle+' #'+me.tag.slice(0,6):(z?'拳手档案':'Fighter profile')}</h2>
 <p>{z?'保存后昵称、城市、国家和赛季成绩对登录用户公开。请使用别名，不填写住址。':'Saving publishes your alias, city, country and standings to members. Use a nickname and never enter an address.'}</p>
 <form onSubmit={e=>{e.preventDefault();void act({...Object.fromEntries(new FormData(e.currentTarget)),op:'profile'})}}>
 <label>{z?'昵称':'Alias'}<input required name="handle" maxLength={24} defaultValue={me?.handle}/></label>
 <label>{z?'国家代码':'Country code'}<input required name="country" placeholder="US" pattern="[A-Za-z]{2}" defaultValue={me?.country}/></label>
 <label>{z?'城市':'City'}<input required name="city" maxLength={40} defaultValue={me?.city}/></label>
 <button disabled={busy}>{z?'保存公开资料':'Publish profile'}</button>
 </form>
 {me&&<>
 <h2>{me.title??(z?'俱乐部':'Clubs')}</h2>
 {me.club?<><p>{z?'入会邀请码':'Invite code'} · {me.club}</p><button disabled={busy} onClick={()=>act({op:'leave'})}>{z?'退出俱乐部':'Leave club'}</button></>:<>
 <form onSubmit={e=>{e.preventDefault();void act({op:'create',title:new FormData(e.currentTarget).get('title')})}}><input required maxLength={36} name="title" placeholder={z?'俱乐部名称':'Club name'}/><button disabled={busy}>{z?'创建或更名并加入':'Create / rename my club and join'}</button></form>
 <form onSubmit={e=>{e.preventDefault();void act({op:'join',code:String(new FormData(e.currentTarget).get('code')).trim().toLowerCase()})}}><input required name="code" placeholder={z?'邀请码':'Invite code'}/><button disabled={busy}>{z?'加入':'Join club'}</button></form></>}
 <h2>{z?'月度联赛':'Monthly league'} · {data.season} UTC</h2>
 <p>{z?'社区积分，双方登录参赛并上报一致才计分。胜3平1负0，按当前地区和俱乐部筛选前100。':'Community points • Matching reports from two enrolled accounts only. Win 3 / draw 1 / loss 0. Top 100 by current region or club.'}</p>
 <select aria-label="Season" value={Number(prev)} onChange={e=>season(e.target.value==='1')}><option value="0">{z?'本月':'Current'}</option><option value="1">{z?'上月':'Previous'}</option></select>
 <select aria-label="Region" value={scope} onChange={e=>filter(e.target.value)}>{['world','country','city','club'].map((v,i)=><option key={v} value={v}>{(z?['全球','国家','城市','俱乐部']:['World','Country','City','Club'])[i]}</option>)}</select>
 {data.rows.map((r,i)=><p key={r.tag}>{i+1}. {r.handle} #{r.tag.slice(0,6)} · {r.city}, {r.country} · {r.bouts} {z?'场':'bouts'} · <strong>{r.points} {z?'分':'pts'}</strong></p>)}
 {!data.rows.length&&<p>{z?'暂无成员':'No members in this group'}</p>}
 <button disabled={busy} onClick={()=>{if(confirm(z?'移除公开资料？':'Remove public profile?'))void act({op:'withdraw'})}}>{z?'撤下资料':'Unpublish profile'}</button>
 </>}
 </>}
 </section>
}
