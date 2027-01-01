import { COACH_LESSONS } from './coach/curriculum';

export const guides = [
 ['learn','Learn Boxing Online • Seven Beginner Lessons','在线学拳击 · 七天入门','Start with your stance. Add one movement each day, then put them together in a freestyle round.','从站姿开始，每天加一个动作，最后完成自由空击。'],
 ['boxing-training-at-home','Boxing Training at Home Without a Bag','无沙袋居家拳击训练','Clear space for a step in every direction. Start with guard, then a jab and a slow one-two. Repeat with the timer.','留出向四周移动的空间。从护手、刺拳到慢速一二直拳，配合计时器重复。'],
 ['shadow-boxing','Shadow Boxing for Beginners','新手空击训练','Face an imaginary opponent. Spend the first round on balance, the second on straight punches and the third on returning to guard.','想象对手站在面前。第一回合练平衡，第二回合练直拳，第三回合专注收拳护脸。'],
 ['boxing-workout','10-Minute Boxing Workout at Home','十分钟居家拳击健身','Four 2-minute rounds with 40 seconds between rounds. Move lightly, jab, add a cross, then alternate attacks and slips.','四回合，每回合两分钟，回合之间休息40秒。依次练移动、刺拳、直拳组合和闪躲反击。'],
 ['boxing-tools','Free Boxing Tools','免费拳击工具','Time a round, call combinations or measure your reaction time. No sign-up required.','无需注册，即可计时、跟练组合拳或测试反应速度。'],
 ['boxing-timer','Free Boxing Round Timer','免费拳击回合计时器','Set your work interval, rest and number of rounds. Keep this tab open for the bells.','设置训练时间、休息和回合数。请保持页面打开以听到铃声。'],
 ['boxing-combo-generator','Boxing Combo Generator','组合拳生成器','Follow the voice or the screen. Return to guard between combinations.','跟随语音或屏幕提示完成动作，组合之间收拳护脸。'],
 ['boxing-reaction-test','Boxing Reaction Test','拳击反应测试','Wait for green, then tap. Compare the median of five attempts on the same device. This measures tap response, not punch speed.','等绿色信号出现后点击。对比同设备五次测试中位数，结果为点击反应时间，并非拳速。'],
 ['boxing-form-checker','Boxing Form Checker','拳击动作检查','Place your device at chest height in good light. Step back until your head, hands and hips fit in the frame. Check your guard after each jab.','设备放在胸口高度并保持光线充足。后退到头、手和髋部全部入镜。刺拳后检查护手。'],
 ['punch-counter','Camera Punch Counter','摄像头出拳计数','Keep both wrists visible. Throw five slow jabs, check the count and adjust the camera if punches are missed.','保持双腕可见。慢打五次刺拳，若出现漏计请调整镜头。'],
 ['boxing-style','What Is My Boxing Style?','我的拳击风格','Answer three questions about how you move. Get a practice profile to share with a training partner.','回答三个练习偏好问题，生成可分享的训练风格卡片。'],
 ['training-log','My Training Log','我的训练日志','Review your recent rounds and pick up your next drill.','回看最近的回合，继续下一项练习。'],
 ['virtual-boxing','Virtual Boxing Online: Brawlverse & FEINT','在线虚拟拳击：Brawlverse 与 FEINT','Brawlverse is the fictional boxing world on FEINT. Choose an Arena strategy duel, invite a friend to a real-time browser bout, or practice shadow boxing on your own.','Brawlverse 是 FEINT 的虚拟拳击世界。可选择策略对决、实时好友擂台，或独自进行空击练习。'],
 ['league','FEINT Boxing League','FEINT 拳击联赛','Create a fighter profile, join a club and invite a friend to a live bout.','建立拳手档案，加入俱乐部，邀请好友实时对战。'],
 ...COACH_LESSONS.map(l=>[l.id,l.en.title+' • Boxing Lesson '+l.day,l.zh.title+' · 第'+l.day+'课',l.en.goal,l.zh.goal])
];
export type Round = {id:string; at:number; day:number; seconds:number; punches:number; guard:number|null; tip?:string};
export function nextDrill(history:Round[]){
 const last=history[0];
 if(!last)return {day:1,reason:['Start with your stance','从站姿开始']};
 const recent=history.filter(r=>r.guard!==null).slice(0,3);
 if(last.guard!==null && recent.reduce((n,r)=>n+(r.guard??0),0)<70*recent.length)
 return {day:1,reason:['Rebuild your guard after each punch','每拳后恢复护手']};
 const l=COACH_LESSONS[last.day-1];
 if(last.seconds<l.durationSec*0.8 || (last.guard!==null && last.punches<l.targetPunches*0.6))
 return {day:last.day,reason:['Repeat at a steady pace','稳住节奏，再练一次']};
 return {day:last.day%7+1,reason:['Continue the course','继续下一课']};
}
export function trainingBlock(rows:Round[], now:number){
 const dayMs=86400000;
 return Array.from({length:4},(_,i)=>{
  const end=now-(3-i)*7*dayMs;
  const week=rows.filter(r=>r.at>end-7*dayMs&&r.at<=end);
  const tracked=week.filter(r=>r.guard!==null);
  return {days:new Set(week.map(r=>Math.floor(r.at/dayMs))).size,
    minutes:Math.round(week.reduce((n,r)=>n+r.seconds,0)/60),
    guard:tracked.length?Math.round(tracked.reduce((n,r)=>n+(r.guard??0),0)/tracked.length):null};
 });
}
export function intervalAt(ms:number,work:number,rest:number,count:number){
 const elapsed=Math.floor(ms/1000), span=work+rest;
 const index=Math.floor(elapsed/span), phase=elapsed%span;
 if(elapsed>=span*count-rest)return null;
 return {round:index+1,resting:phase>=work,left:(phase>=work?span:work)-phase};
}
