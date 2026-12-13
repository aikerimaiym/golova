'use strict';
/* Графики на SVG без библиотек и расчёт рядов по истории оценок. */
const COL=['var(--c1)','var(--c2)','var(--c3)','var(--c4)','var(--c5)','var(--c6)'];
const empty=t=>`<p class="m">Недостаточно данных${t?': '+t:''}.</p>`;
const legend=items=>`<div class="legend">${items.map(([n,c])=>`<span><i style="background:${c}"></i>${esc(n)}</span>`).join('')}</div>`;
const short=d=>d.slice(8,10)+'.'+d.slice(5,7);

function donut(p,label,color){
  const r=34,c=2*Math.PI*r;
  return `<svg class="chart" viewBox="0 0 90 90" role="img" aria-label="${esc(label)}"><circle cx="45" cy="45" r="${r}" class="grid-l" stroke-width="8"/>
  ${p==null?'':`<circle cx="45" cy="45" r="${r}" fill="none" stroke="${color}" stroke-width="8" stroke-linecap="round" stroke-dasharray="${c*p/100} ${c}" transform="rotate(-90 45 45)"/>`}
  <text x="45" y="50" text-anchor="middle" style="font-size:16px">${p==null?'—':Math.round(p)+'%'}</text></svg>`;
}
function radar(labels,series){
  if(labels.length<3)return empty('для радара нужно хотя бы три категории с оценками');
  const W=420,H=280,cx=W/2,cy=H/2,R=95,n=labels.length;
  labels=labels.map(l=>l.replace(' · совместимость','').replace(' · отношение',' (отн.)'));
  const pt=(i,v)=>{const a=-Math.PI/2+i*2*Math.PI/n;return [cx+Math.cos(a)*R*v/100,cy+Math.sin(a)*R*v/100]};
  const poly=vs=>vs.map((v,i)=>pt(i,v??0).join(',')).join(' ');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}">${[25,50,75,100].map(v=>`<polygon class="grid-l" points="${poly(labels.map(()=>v))}"/>`).join('')}
  ${labels.map((l,i)=>{const [x,y]=pt(i,118);return `<text class="lbl" x="${x}" y="${y}" text-anchor="${x<cx-5?'end':x>cx+5?'start':'middle'}">${esc(l.length>17?l.slice(0,16)+'…':l)}</text>`}).join('')}
  ${series.map(s=>`<polygon points="${poly(s.values)}" fill="${s.color}" fill-opacity=".14" stroke="${s.color}" stroke-width="2"/>${s.values.map((v,i)=>v==null?'':`<circle cx="${pt(i,v)[0]}" cy="${pt(i,v)[1]}" r="3" fill="${s.color}"><title>${esc(s.name)} · ${esc(labels[i])}: ${Math.round(v)}%</title></circle>`).join('')}`).join('')}</svg>
  ${legend(series.map(s=>[s.name,s.color]))}<p class="m">Точка в центре без кружка означает «нет данных», а не ноль.</p>`;
}
function hbars(rows,color='var(--c1)'){
  if(!rows.length)return empty();
  return rows.map(([name,v,note])=>`<div class="hbar"><span>${esc(name)}</span><div class="bar">${v==null?'':`<i style="width:${v}%;background:${color}"></i>`}</div><span class="m">${esc(note??(v==null?'нет':Math.round(v)+'%'))}</span></div>`).join('');
}
/* series: [{name,color,points:[[date,value 0..100]]}] */
function lines(series,click){
  const dates=[...new Set(series.flatMap(s=>s.points.map(p=>p[0])))].sort();
  if(dates.length<2)return empty('нужны записи хотя бы за два разных дня');
  const W=420,H=200,L=30,B=22,T=8;
  const t=d=>Date.parse(d),a=t(dates[0]),z=t(dates[dates.length-1]);
  const x=d=>L+(t(d)-a)/(z-a)*(W-L-10),y=v=>T+(100-v)/100*(H-T-B);
  const ticks=[...new Set([dates[0],dates[Math.floor(dates.length/2)],dates[dates.length-1]])];
  return `<svg class="chart" viewBox="0 0 ${W} ${H}">${[0,50,100].map(v=>`<line class="grid-l" x1="${L}" x2="${W-6}" y1="${y(v)}" y2="${y(v)}"/><text class="lbl" x="${L-4}" y="${y(v)+4}" text-anchor="end">${v}</text>`).join('')}
  ${ticks.map(d=>`<text class="lbl" x="${x(d)}" y="${H-6}" text-anchor="${d===dates[0]?'start':d===dates[dates.length-1]?'end':'middle'}">${short(d)}</text>`).join('')}
  ${series.map(s=>`<polyline fill="none" stroke="${s.color}" stroke-width="2" points="${s.points.map(p=>x(p[0])+','+y(p[1])).join(' ')}"/>${s.points.map(p=>`<circle cx="${x(p[0])}" cy="${y(p[1])}" r="5" fill="${s.color}" ${click?`data-act="point" data-id="${p[0]}"`:''}><title>${esc(s.name)} ${ru(p[0])}: ${Math.round(p[1])}</title></circle>`).join('')}`).join('')}</svg>
  ${legend(series.map(s=>[s.name,s.color]))}`;
}
/* месяц: values {дата: 0..1}, title {дата: подпись} */
function calendar(month,values,titles={},act='day'){
  const [Y,M]=month.split('-').map(Number),first=(new Date(Y,M-1,1).getDay()+6)%7,n=new Date(Y,M,0).getDate();
  const name=new Date(Y,M-1,1).toLocaleDateString('ru-RU',{month:'long',year:'numeric'});
  let h=`<div class="row"><button class="sm" data-act="month" data-id="-1">←</button><b>${name}</b><button class="sm" data-act="month" data-id="1">→</button></div><div class="cal">${['пн','вт','ср','чт','пт','сб','вс'].map(x=>`<span style="background:none">${x}</span>`).join('')}${'<span style="background:none"></span>'.repeat(first)}`;
  for(let d=1;d<=n;d++){const k=month+'-'+String(d).padStart(2,'0'),v=values[k];
    h+=v==null?`<span>${d}</span>`:`<button data-act="${act}" data-id="${k}" title="${esc(titles[k]||'')}" style="background:color-mix(in srgb,var(--c1) ${Math.round(18+v*72)}%,var(--card));color:${v>.45?'#fff':'var(--t)'}">${d}</button>`}
  return h+'</div>';
}

/* ---------- ряды по истории ---------- */
const lastAt=(list,d)=>{let v=null;for(const x of list)if(x.date<=d)v=x;return v};
/* значение критерия на дату: по последнему изменению не позже даты */
function valAt(p,c,d){const h=lastAt(rating(p,c).history,d);return h&&typeof h.to==='number'?h.to:null}
/* процент показателя на дату по нынешним весам */
function pctSeries(p,list){
  const use=list.filter(c=>c.type==='pref'&&!c.arch&&c.weight!=null);
  const dates=[...new Set(use.flatMap(c=>rating(p,c).history.map(h=>h.date)))].sort();
  return dates.map(d=>{let got=0,max=0;for(const c of use){const v=valAt(p,c,d);if(v!=null){got+=c.weight*v;max+=c.weight*10}}return max?[d,got/max*100]:null}).filter(Boolean);
}
const byDate=pairs=>{const m=new Map();for(const [d,v] of pairs){if(!m.has(d))m.set(d,[]);m.get(d).push(v)}return [...m].sort((a,b)=>a[0].localeCompare(b[0])).map(([d,v])=>[d,v.reduce((s,x)=>s+x,0)/v.length])};
const moodSeries=(entries,key)=>byDate(entries.filter(e=>e.mood[key]!=null).map(e=>[e.date,e.mood[key]*10]));
