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
 const z=(await params).locale==='zh';
 const copy=lesson?.[z?'zh':'en'];
 return <main className="fg">
 <small>FEINT / {lesson?'DAY 0'+day:slug==='league'?'LEAGUE':'TRAINING'}</small>
 <h1>{g[z?2:1]}</h1><p>{g[z?4:3]}</p>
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
