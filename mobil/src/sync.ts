import type { Journal } from './activity';
export type Scene = {series:number;chapter:number;panel:number;position:number};
export type Change = {bolum:number;konum:number;zaman:number;sil:boolean};
export type Prize = { id:string; ad:string; acik:boolean; kosul?:string; unvan?:string };
export type Collection = Prize & {
 seri:string; seriId:number; okunan:number; toplam:number; siradaki:number|null;
 karakterler:Prize[]; final:Prize;
};
export type Remote = {
 stiller?:Collection[]; temeller?:Prize[];
 ayar:{yorumStili?:boolean;karakter?:string;cerceve?:string;ton?:number;hiz?:number;sonraki?:boolean};
 avatar:string;hedef:number;donem:{hafta:number;ay:number};
 marks:{bolum:number;konum:number;seri_id:number;sayfa_sayisi:number}[];
 times:{gun:string;saniye:number}[];chapters:{gun:string;bolum_id:number}[];read:number[];
};
export type Outbox = {
 device:string;minutes:Record<string,number>;queue:Change[];
 goals?:{hafta:number;ay:number};prefs?:{hiz:number;sonraki:boolean;ton:number};seen?:number;
};
export const point=(x:Scene)=>Math.max(0,Math.min(10000,Math.round(x.position*10000)));
export function enqueue(queue:Change[],x:Scene,sil:boolean,time:number){
 const konum=point(x);
 return [...queue.filter(v=>v.bolum!==x.chapter||v.konum!==konum),{bolum:x.chapter,konum,zaman:time,sil}];
}
export function mergeMarks(remote:Remote,queue:Change[],local:Scene[]){
 const scenes:Scene[]=remote.marks.map(m=>({series:m.seri_id,chapter:m.bolum,position:m.konum/10000,panel:Math.min(m.sayfa_sayisi-1,Math.floor(m.konum*m.sayfa_sayisi/10000))}));
 for(const item of queue){
  const same=(x:Scene)=>x.chapter===item.bolum&&point(x)===item.konum;
  const i=scenes.findIndex(same);
  if(i!==-1)scenes.splice(i,1);
  const x=local.find(same);
  if(!item.sil&&x)scenes.unshift(x);
 }
 return scenes;
}
export function remoteJournal(r:Remote,j:Journal,extra:Record<string,number>,goal?:Outbox['goals']):Journal{
 const days:Journal['days']={};
 for(const x of r.times)days[x.gun]={seconds:x.saniye,chapters:[]};
 for(const x of r.chapters)(days[x.gun]??={seconds:0,chapters:[]}).chapters.push(x.bolum_id);
 for(const [d,n] of Object.entries(extra))if(n>0)(days[d]??={seconds:0,chapters:[]}).seconds+=n;
 for(const [k,v] of Object.entries(j.days))if(days[k])days[k].chapters=[...new Set([...days[k].chapters,...v.chapters])];
 return {days,week:goal?.hafta??r.donem.hafta,month:goal?.ay??r.donem.ay,seen:j.seen};
}