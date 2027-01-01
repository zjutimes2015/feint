'use client';
import {useState,useEffect,useRef} from 'react';
import {intervalAt} from '@/lib/gym';
import { COACH_LESSONS } from '@/lib/coach/curriculum';
export function Share({text,z}:{text:string;z:boolean}){
 const [msg,set]=useState('');
 return <><button type="button" onClick={async()=>{try{await navigator.clipboard.writeText(text+' · https://www.feint.tv/');set(z?'已复制':'Copied')}catch{set(text)}}}>{z?'复制成绩':'Copy result'}</button><small role="status">{msg}</small></>
}
function Timer({z,workout}:{z:boolean;workout:boolean}){
 const [settings,set]=useState(workout?[120,40,4]:[180,60,3]);
 const [work,rest,count]=settings;
 const [ms,tick]=useState(0),[running,run]=useState(false);
 const audio=useRef<AudioContext|null>(null);
 const time=intervalAt(ms,work,rest,count);
 const phase=time?time.round+'-'+time.resting:'done';
 const prior=useRef(phase);
 useEffect(()=>()=>{void audio.current?.close()},[]);
 useEffect(()=>{
 if(!running)return;
 const start=Date.now()-ms;
 const id=setInterval(()=>tick(Date.now()-start),120);
 return ()=>clearInterval(id);
 },[running]);
 useEffect(()=>{
 if(!running||prior.current===phase)return;
 prior.current=phase;
 if(phase==='done')run(false);
 const a=audio.current;
 if(a){const tone=a.createOscillator(),gain=a.createGain();tone.frequency.value=phase.endsWith('true')?440:880;gain.gain.value=.15;gain.gain.exponentialRampToValueAtTime(.001,a.currentTime+.6);tone.connect(gain).connect(a.destination);tone.start();tone.stop(a.currentTime+.6)}
 },[phase,running]);
 return <section>
 <div className="fg-grid">{settings.map((v,i)=><label key={i}>{(z?['训练秒数','休息秒数','回合']:['Round seconds','Rest seconds','Rounds'])[i]}<input type="number" min={i===1?0:1} max={i===2?30:900} disabled={running||ms>0} value={v||''} placeholder="0" onChange={e=>set(settings.map((n,k)=>k===i?Math.min(i===2?30:900,Math.max(0,Math.floor(Number(e.target.value)))):n))}/></label>)}</div>
 <strong>{time?(time.resting?(z?'休息':'Rest'):(z?'回合 ':'Round ')+time.round+' / '+count):(z?'结束':'Finished')}</strong>
 <output>{time?Math.floor(time.left/60)+':'+String(time.left%60).padStart(2,'0'):'0:00'}</output>
 <button disabled={!time||!count||!work} onClick={()=>{try{audio.current??=new AudioContext();void audio.current.resume()}catch{}run(!running)}}>{running?(z?'暂停':'Pause'):(z?'开始':'Start / resume')}</button>
 <button onClick={()=>{tick(0);run(false);prior.current='1-false'}}>{z?'重置':'Reset'}</button></section>
}
function Reaction({z}:{z:boolean}){
 const [state,set]=useState('start'),[scores,save]=useState<number[]>([]);
 const signal=useRef(0);
 useEffect(()=>{
 if(state!=='wait')return;
 const id=setTimeout(()=>{signal.current=performance.now();set('tap')},1500+Math.random()*2800);
 return ()=>clearTimeout(id);
 },[state]);
 const done=scores.length===5;
 const result=(z?'反应中位数 ':'Median reaction ')+scores.slice().sort((a,b)=>a-b)[2]+' ms';
 return <section><button style={{width:'100%',height:165,fontSize:26,background:state==='tap'?'#6ee7a3':'#ff9147'}} onClick={()=>{
 if(state==='wait')return set('early');
 if(state==='tap'){save([...scores,Math.round(performance.now()-signal.current)]);return set('start')}
 if(done)save([]);set('wait')
 }}>{state==='tap'?(z?'点！':'TAP!'):state==='wait'?(z?'等绿色':'Wait for green'):state==='early'?(z?'过早，重试':'Too early · retry'):(z?'开始':'Start')+' '+(done?1:scores.length+1)+'/5'}</button>
 <p>{scores.join(' · ')} ms</p>{done&&<><h2>{result}</h2><Share z={z} text={result}/></>}</section>
}
function Combos({z}:{z:boolean}){
 const [line,show]=useState('—'),[level,change]=useState(3),[running,run]=useState(false);
 useEffect(()=>{
 if(!running)return;
 const list=COACH_LESSONS.slice(1,level).flatMap(l=>l.combos);
 function cue(){const c=list[Math.floor(Math.random()*list.length)];const text=z?c.zh:c.en;show(text);
 if('speechSynthesis' in window){const u=new SpeechSynthesisUtterance(text);u.lang=z?'zh-CN':'en-US';window.speechSynthesis.cancel();window.speechSynthesis.speak(u)}}
 cue();const id=setInterval(cue,level===3?6000:4000);
 return ()=>{clearInterval(id);window.speechSynthesis?.cancel()};
 },[running,z,level]);
 return <section><select value={level} onChange={e=>change(+e.target.value)} aria-label="Pace"><option value={3}>{z?'基础':'Basic'} · 6s</option><option value={7}>{z?'提高':'Advanced'} · 4s</option></select><h2 aria-live="polite">{line}</h2><button onClick={()=>run(!running)}>{running?(z?'停止':'Stop'):(z?'开始跟练':'Start callouts')}</button></section>
}
function Style({z}:{z:boolean}){
 const [answers,set]=useState<number[]>([]);
 const q=z?[['远距离','近距离'],['主动出击','等待反击'],['连续出拳','单发点打']]:[['Long range','Close range'],['Lead','Counter'],['Combinations','Single shots']];
 const result=(z?['外线','近身']:['Outside ','Inside '])[answers[0]]+(z?['主动型','反击型']:['pressure','counter'])[answers[1]]+(z?[' · 组合拳',' · 单拳']:[' · combinations',' · single shots'])[answers[2]];
 return <section>{answers.length<3?<><h2>{answers.length+1}/3 · {z?'你更喜欢？':'Which feels natural?'}</h2>{q[answers.length].map((v,i)=><button key={v} onClick={()=>set([...answers,i])}>{v}</button>)}</>:<><h2>{result}</h2><Share text={result} z={z}/><button onClick={()=>set([])}>{z?'重测':'Retry'}</button></>}</section>
}
export function Tools({slug,z}:{slug:string;z:boolean}){
 switch(slug){
 case 'boxing-workout':case 'boxing-timer':return <Timer z={z} workout={slug==='boxing-workout'}/>;
 case 'boxing-combo-generator':return <Combos z={z}/>;
 case 'boxing-reaction-test':return <Reaction z={z}/>;
 case 'boxing-style':return <Style z={z}/>;
 default:return null;
 }
}
