import {JsonLd} from '@/components/seo/json-ld';
import {getSchemaUrl} from '@/lib/structured-data';
import {LocaleLink} from '@/i18n/navigation';
import {constructMetadata} from '@/lib/metadata';
import {COACH_LESSONS} from '@/lib/coach/curriculum';
import {guides} from '@/lib/gym';
import type {Locale} from 'next-intl';
import {Tools} from './tools';
import {League,Log} from './account';
import './gym.css';

type Props={params:Promise<{locale:Locale}>};
export function gymPage(slug:string){
 const g=guides.find(x=>x[0]===slug)!;
 const lesson=COACH_LESSONS.find(l=>l.id===slug);
 const camera=['boxing-form-checker','punch-counter'].includes(slug);
 const day=lesson?.day??(slug==='shadow-boxing'?7:slug==='punch-counter'?2:1);
 const plan=slug==='shadow-boxing'?[1,4,7]:slug==='boxing-training-at-home'?[1,2,4]:slug==='boxing-workout'?[1,2,4,5]:[];
 async function metadata({params}:Props){
 const {locale}=await params,z=locale==='zh';
 return constructMetadata({locale,title:g[z?2:1]+' | FEINT',description:g[z?4:3],pathname:'/'+slug,noIndex:slug==='training-log'})
 }
 async function Page({params}:Props){
 const {locale}=await params;
 const z=locale==='zh';
 const copy=lesson?.[z?'zh':'en'];
 return <main className="fg">
 {slug!=='training-log'&&<JsonLd data={{
   '@context':'https://schema.org','@type':lesson?'LearningResource':'WebPage',
   name:g[z?2:1],description:g[z?4:3],url:getSchemaUrl('/'+slug,locale),
   inLanguage:z?'zh-CN':'en',isPartOf:{'@type':'WebSite',name:'FEINT BOXING',url:getSchemaUrl('',locale)}
 }}/>}
 <small>FEINT / {lesson?'DAY 0'+day:slug==='league'?'LEAGUE':'TRAINING'}</small>
 <h1>{g[z?2:1]}</h1><p>{g[z?4:3]}</p>
 {slug==='virtual-boxing'&&<section>
 <h2>{z?'虚拟拳手与真人训练有什么区别？':'Are Brawlverse fighters real opponents?'}</h2>
 <p>{z?'Viper 和 Iron Jaw 是虚构角色。竞技场里选择回合策略。想与真人对战，请在实时擂台创建房间，通过链接邀请朋友。':'Viper and Iron Jaw are fictional fighters. Choose tactics in the Arena. For a human opponent, create a live Ring room and share its link. A fictional match never counts toward your monthly league points.'}</p>
 <LocaleLink href="/fighters/viper">Viper</LocaleLink><LocaleLink href="/fighters/iron-jaw">Iron Jaw</LocaleLink><LocaleLink href="/arena">Arena</LocaleLink><LocaleLink href="/ring">1v1 Ring</LocaleLink>
 <h2>{z?'想提高实际动作？':'How do I practice my own technique?'}</h2>
 <p>{z?'从语音跟练开始。摄像头模式可以估计护手位置，无法测量冲击力。':'Start with the voice-led stance lesson. Camera tracking estimates guard position and counts movements. It cannot measure impact force.'}</p>
 </section>}
 {slug==='league'&&<p>{z?'每月按 UTC 结算，胜3平1负0。仅统计两个已报名账号相互匹配的真人对局，同一对手每日最多三场计分。':'Monthly UTC standings award three points for a win, one for a draw and zero for a loss. Both enrolled players must submit matching results. Only the first three confirmed bouts per pair per UTC day count.'} <LocaleLink href="/virtual-boxing">Brawlverse</LocaleLink></p>}
 {copy&&<section><h2>{copy.subtitle}</h2>{copy.cues.map((c,i)=><p key={c}>{i+1}. {c}</p>)}<strong>{lesson?.durationSec}s · {lesson?.targetPunches} {z?'拳目标':'target punches'}</strong></section>}
 {camera&&<section><h2>{z?'开练前':'Before you start'}</h2><p>{z?'摄像头用于本机姿态识别。AI 复盘会发送训练数字。登录后新记录同步到账号，游客保存在本机。拒绝权限时可选语音。':'Video is processed on device. AI review sends round metrics. New rounds sync when signed in and stay on this device for guests. Prefer no camera? Choose voice.'}</p></section>}
 <Tools slug={slug} z={z}/>
 {slug==='training-log'?<Log z={z}/>:slug==='league'?<League z={z}/>:slug!=='boxing-tools'&&<>
 <LocaleLink href={'/coach?day='+day+'&mode=camera'}>{z?'摄像头训练':'Camera training'} →</LocaleLink>
 <LocaleLink href={'/coach?day='+day}>{z?'无摄像头语音跟练':'Voice only'}</LocaleLink>
 </>}
 {plan.map((d,i)=>{const l=COACH_LESSONS[d-1],x=l[z?'zh':'en'];return <section key={d}><small>0{i+1}</small><h2>{x.title}</h2><p>{x.cues[0]}</p><LocaleLink href={'/'+l.id}>{z?'学习动作':'Learn the movement'} →</LocaleLink></section>})}
 {slug!=='boxing-tools'&&<><h2>{z?'七天拳击课程':'Seven days of boxing'}</h2><div className="fg-grid">{COACH_LESSONS.filter(l=>l.id!==slug).map(l=><LocaleLink key={l.id} href={'/'+l.id}>0{l.day} · {l[z?'zh':'en'].title}</LocaleLink>)}</div></>}
 <h2>{z?'训练馆':'Explore the gym'}</h2>
 <div className="fg-grid">{guides.filter(x=>!x[0].startsWith('day-')&&x[0]!==slug).map(x=><LocaleLink key={x[0]} href={'/'+x[0]}>{x[z?2:1]} ↗</LocaleLink>)}</div>
 </main>
 }
 return {metadata,Page};
}
