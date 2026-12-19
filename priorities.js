'use strict';
/* Каталог критериев: мои приоритеты (S.pri), ответы по человеку (p.marks), тревожные события (p.alarms).
   Тексты каталога живут в catalog*.js и в данные не копируются: дублей и перезаписи настроек не бывает. */
const STAGE=['Начало знакомства','После нескольких встреч','Отношения','Совместный быт'];
const ANSWER=[['','Пока не знаю'],['0','Не соответствует'],['1','Частично'],['2','Соответствует']];
const SRCS={seen:'Я наблюдала',told:'Он рассказал',quiz:'Его ответ в опроснике'};
const HOW={'':'не уточнять',self:'проявил сам',asked:'проявил после просьбы',refused:'отказался',none:'ситуации ещё не было'};
const ALARMS={threat:'Угроза',violence:'Насилие',coercion:'Принуждение',control:'Контроль'};
const SECTIONS=CATALOG.map(([title,text])=>({title,items:text.split('\n').map(l=>{const [name,desc,ex,contra,q,stage]=l.split('~');return {name,desc,ex:ex.split('|'),contra,q,stage:Number(stage)}})}));
const BASE=SECTIONS.flatMap((s,i)=>s.items.map((c,j)=>({...c,id:'s'+(i+1)+'k'+(j+1),sec:i})));

function allCrit(){
  const own=S.pri.own.map(c=>({...c,ex:[],contra:'',q:'',stage:0,own:true}));
  return [...BASE,...own].map(c=>{const s=S.pri.set[c.id]||{};return {...c,name:s.name||c.name,desc:s.desc||c.desc,w:s.w??null,on:s.on!==false,must:!!s.must,edited:!c.own&&!!(s.name||s.desc)}});
}
const mark=(p,id)=>p.marks?.[id]||{v:null,note:'',date:'',hist:[],obs:[]};
function match(p){
  const list=allCrit().filter(c=>c.on&&c.w!=null);
  let got=0,known=0,total=0,n=0;
  for(const c of list){total+=c.w;const v=p?mark(p,c.id).v:null;if(v!=null){got+=c.w*v/2;known+=c.w;n++}}
  return {pct:known?got/known*100:null,n,all:list.length,share:total?known/total*100:null};
}
function musts(p){
  const m=allCrit().filter(c=>c.on&&c.must);
  return {all:m.length,bad:m.filter(c=>mark(p,c.id).v===0),part:m.filter(c=>mark(p,c.id).v===1),unknown:m.filter(c=>mark(p,c.id).v==null)};
}
const obsAll=(p,id)=>[...mark(p,id).obs,...p.facts.flatMap(f=>(f.links||[]).filter(l=>l.id===id).map(l=>({fact:true,date:f.date,src:f.src||'seen',how:f.how||'',sign:l.sign,text:f.text+(f.ctx?' ('+f.ctx+')':'')})))];
const contradicts=l=>l.some(o=>o.sign==='+')&&l.some(o=>o.sign==='-');
const critOptions=sel=>`<option value="">— критерий —</option>`+SECTIONS.map((s,i)=>`<optgroup label="${esc(s.title)}">${opt(allCrit().filter(c=>c.sec===i).map(c=>[c.id,c.name]),sel)}</optgroup>`).join('');
const hasPri=()=>allCrit().some(c=>c.on&&(c.w!=null||c.must));
const fillText=s=>s.all?`оценено ${s.n} из ${s.all}${s.share==null?'':' · известно '+Math.round(s.share)+'% суммарной важности'}`:'важность ещё не задана';

/* ---------- блок на карточке человека ---------- */
function priBlock(p){
  const s=match(p),m=musts(p),al=p.alarms||[];
  const names=l=>l.map(c=>esc(c.name)).join(', ');
  return `${al.length?`<div class="alert"><b>Тревожные события: ${al.length}.</b> Совпадение их не отменяет.${al.map(a=>`<div>${ru(a.date)} · ${ALARMS[a.type]}: ${esc(a.text)} <button class="sm" data-act="alarm" data-id="${a.id}">Изменить</button></div>`).join('')}</div>`:''}
  <div class="card"><div class="m">Совпадение с моими приоритетами</div><div class="big" style="${s.pct==null?'font-size:17px':''}">${pc(s.pct)}</div>${bar(s.pct)}<div class="m">${fillText(s)}</div>
  ${m.bad.length?`<p><span class="tag bad">Не выполнено обязательное: ${m.bad.length}</span> ${names(m.bad)}</p>`:''}${m.part.length?`<p><span class="tag bad">Обязательное выполнено частично: ${m.part.length}</span> ${names(m.part)}</p>`:''}
  ${m.unknown.length?`<details><summary><span class="tag no">Нужно выяснить: ${m.unknown.length}</span></summary><p class="m">${names(m.unknown)}</p></details>`:''}
  <p><button class="sm" data-act="alarm">+ Тревожное событие</button> <button class="sm" data-act="tab" data-id="pri">Мои приоритеты</button></p></div>`;
}

/* ---------- фильтры и разделы ---------- */
const FILTERS=[['all','Все'],['unknown','Не оценено'],['big','Важные (8–10)'],['must','Обязательные']];
const filterBar=(filters,stage)=>`<div class="chips">${filters.map(([k,t])=>`<button data-act="pfilter" data-id="${k}" class="${(view.filter||'all')===k?'on':''}">${t}</button>`).join('')}</div>`
  +`<select id="pstg" aria-label="Этап знакомства">${opt([['','Любой этап знакомства'],...STAGE.map((t,i)=>[i+1,t])],view.stg)}</select><input id="pfind" placeholder="Поиск по критериям" value="${esc(view.find||'')}" style="margin:6px 0 10px">`;
function sections(list,head,row){
  const open=view.openSec??={},searching=!!(view.find||'').trim();
  return SECTIONS.map((s,i)=>{const l=list.filter(c=>c.sec===i);
    return l.length?`<details class="card" data-sec="${i}"${open[i]||searching?' open':''}><summary>${esc(s.title)} <span class="m">${head(i,l)}</span></summary>${l.map(row).join('')}</details>`:''}).join('')||'<p class="m">Ничего не найдено.</p>';
}
function filtered(p){
  const f=view.filter||'all',q=(view.find||'').trim().toLowerCase(),st=Number(view.stg)||0;
  return allCrit().filter(c=>(!st||c.stage===st)&&(!q||(c.name+' '+c.desc).toLowerCase().includes(q))
    &&(f!=='unknown'||(p?mark(p,c.id).v==null:c.w==null))&&(f!=='big'||c.w>=8)&&(f!=='must'||c.must)&&(f!=='off'||!c.on));
}
const about_=c=>`${c.ex.length?`<b>Как проявляется</b><ul>${c.ex.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}${c.contra?`<b>Что противоречит</b><p>${esc(c.contra)}</p>`:''}${c.q?`<b>Вопрос для разговора</b><p>${esc(c.q)}</p>`:''}${c.stage?`<p class="m">Когда можно выяснить: ${STAGE[c.stage-1].toLowerCase()}</p>`:''}`;

/* ---------- экран «Мои приоритеты» ---------- */
function vPri(){
  const all=allCrit(),set=all.filter(c=>c.on&&c.w!=null).length,must=all.filter(c=>c.on&&c.must).length;
  const row=c=>`<div class="row" style="flex-wrap:wrap${c.on?'':';opacity:.55'}"><div style="flex:1 1 240px"><b>${esc(c.name)}</b>${c.own?' <span class="tag no">мой</span>':''}<div class="m">${esc(c.desc)}</div></div>
    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><select data-pri="w" data-id="${c.id}" aria-label="Важность: ${esc(c.name)}" style="width:auto">${nums(1,c.w,'важность —')}</select>
    <label class="chk" style="margin:0"><input type="checkbox" data-pri="on" data-id="${c.id}"${c.on?' checked':''}>учитывать</label>
    <label class="chk" style="margin:0"><input type="checkbox" data-pri="must" data-id="${c.id}"${c.must?' checked':''}>обязательное</label>
    <button class="sm" data-act="pinfo" data-id="${c.id}">Подробнее</button></div></div>`;
  return `<h1>Мои приоритеты</h1><p class="m">Важность — твоё предпочтение, одна для всех людей. Пока она не выбрана, критерий в процент не входит. Задавай понемногу и лучше не думая о конкретном человеке.</p>
  <p class="m">Всего критериев: ${all.length} · с важностью: ${set} · обязательных: ${must}</p>
  ${filterBar([...FILTERS.map(x=>x[0]==='unknown'?['unknown','Без важности']:x),['off','Отключённые']])}
  ${sections(filtered(null),(i,l)=>`· ${l.filter(c=>c.on&&c.w!=null).length} из ${l.length}`,row)}
  <p><button class="pri" data-act="pown">+ Свой критерий</button></p>`;
}
function setPri(id,patch){
  const s={...S.pri.set[id],...patch};
  if(s.w==null)delete s.w;if(s.on!==false)delete s.on;if(!s.must)delete s.must;if(!s.name)delete s.name;if(!s.desc)delete s.desc;
  if(Object.keys(s).length)S.pri.set[id]=s;else delete S.pri.set[id];
}
function editPri(id){
  const c=allCrit().find(x=>x.id===id);
  dialog(`<h2>${esc(c.name)}</h2><p>${esc(c.desc)}</p>${about_(c)}<details><summary class="m">Изменить формулировку</summary><label>Название</label><input name="name" value="${esc(c.name)}"><label>Пояснение</label><textarea name="desc">${esc(c.desc)}</textarea>
  ${c.edited?'<label class="chk"><input type="checkbox" name="reset">Вернуть исходную формулировку</label>':''}${c.own?`<p><button type="button" class="sm" data-act="pdel" data-id="${id}">Удалить мой критерий</button></p>`:''}</details>`,
  f=>{
    const name=val(f,'name'),desc=val(f,'desc');
    if(f.elements.reset?.checked){const orig=BASE.find(x=>x.id===id).name.toLowerCase();
      if(allCrit().some(x=>x.id!==id&&x.name.toLowerCase()===orig))return 'Исходное название занято другим критерием: сначала переименуй его.';
      setPri(id,{name:'',desc:''});return}
    if(!name)return 'Нужно название.';
    if(allCrit().some(x=>x.id!==id&&x.name.toLowerCase()===name.toLowerCase()))return 'Такой критерий уже есть: не считай одно дважды.';
    if(c.own){const o=S.pri.own.find(x=>x.id===id);o.name=name;o.desc=desc;return}
    const b=BASE.find(x=>x.id===id);setPri(id,{name:name===b.name?'':name,desc:desc===b.desc?'':desc});
  });
}
function addOwn(){
  dialog(`<h2>Свой критерий</h2><label>Раздел</label><select name="sec">${opt(SECTIONS.map((s,i)=>[i,s.title]),0)}</select><label>Название</label><input name="name" required><label>Как это видно по поведению</label><textarea name="desc"></textarea>`,
  f=>{const name=val(f,'name');if(!name)return 'Нужно название.';
    if(allCrit().some(x=>x.name.toLowerCase()===name.toLowerCase()))return 'Такой критерий уже есть: не считай одно дважды.';
    const sec=Number(val(f,'sec'));S.pri.own.push({id:'o'+uid(),sec,name,desc:val(f,'desc')});(view.openSec??={})[sec]=true});
}

/* обязательное снимается только с причиной */
function dropMust(c,k){
  dialog(`<h2>${k==='must'?'Снять «обязательное»':'Отключить обязательный критерий'}: ${esc(c.name)}?</h2><p class="m">Это правило ты задала сама. Причина попадёт в журнал.</p><label>Причина</label><textarea name="reason"></textarea>`,
  f=>{const r=val(f,'reason');if(!r)return 'Напиши причину.';addLog(`«${c.name}»: ${k==='must'?'снято «обязательное условие»':'обязательный критерий отключён'}`,r);setPri(c.id,{[k]:false})},'Подтвердить');
}
function delOwn(id){
  const c=allCrit().find(x=>x.id===id);
  dialog(`<h2>Удалить «${esc(c.name)}»?</h2><p class="m">Ответы по нему удалятся у всех. Вернуть нельзя.</p><label>Причина</label><textarea name="reason"></textarea>`,
  f=>{const r=val(f,'reason');if(!r)return 'Напиши причину.';addLog(`«${c.name}»: мой критерий удалён${c.must?' (был обязательным)':''}`,r);
    S.pri.own=S.pri.own.filter(x=>x.id!==id);delete S.pri.set[id];for(const x of S.people)delete x.marks?.[id]},'Удалить');
}

/* ---------- ответы по человеку ---------- */
function markRow(p,c){
  const m=mark(p,c.id),ob=obsAll(p,c.id);
    return `<div class="row" style="flex-wrap:wrap"><div style="flex:1 1 220px"><b>${esc(c.name)}</b> ${c.must?'<span class="tag">обязательное</span>':''}${contradicts(ob)?' <span class="tag bad">есть противоречия</span>':''}<div class="m">${esc(c.desc)}${c.w!=null?' · важность '+c.w:' · без важности'}${ob.length?' · наблюдений: '+ob.length:''}${m.date?' · '+ru(m.date):''}${m.note?' · '+esc(m.note):''}</div></div>
    <div style="display:flex;gap:8px"><select data-mark="${c.id}" aria-label="Оценка: ${esc(c.name)}" style="width:auto">${opt(ANSWER,m.v)}</select><button class="sm" data-act="pmark" data-id="${c.id}">Заметка</button></div></div>`;
}
function critTab(p){
  const row=c=>markRow(p,c);
  return filterBar(FILTERS)+sections(filtered(p).filter(c=>c.on),(i,l)=>`· оценено ${l.filter(c=>mark(p,c.id).v!=null).length} из ${l.length}`,row);
}
function setMark(p,id,v,note,date){
  const old=mark(p,id),m={...old,note,date,v};
  if(v!==old.v)m.hist=[...old.hist,{date:today(),v}];
  (p.marks??={})[id]=m;
}
function editMark(p,id){
  const c=allCrit().find(x=>x.id===id),m=mark(p,id),ob=obsAll(p,id);
  dialog(`<h2>${esc(c.name)}</h2><p>${esc(c.desc)}</p><details><summary class="m">Примеры и вопрос</summary>${about_(c)}</details>
  <label>Оценка (выбираешь ты)</label><select name="v">${opt(ANSWER,m.v)}</select><label>Заметка с конкретным примером</label><textarea name="note">${esc(m.note)}</textarea><label>Дата наблюдения</label><input type="date" name="date" max="9999-12-31" value="${m.date}">
  ${ob.length?`<b>Наблюдения</b>${[...ob].reverse().map(o=>`<div class="m">${ru(o.date)} · ${SRCS[o.src]}${o.how?' · '+HOW[o.how]:''} · ${o.sign==='+'?'за':o.sign==='-'?'против':'неясно'}: ${esc(o.text)} ${o.fact?'<span class="tag no">из событий</span>':`<label class="chk" style="display:inline"><input type="checkbox" name="rm" value="${o.id}">удалить</label>`}</div>`).join('')}`:''}
  ${ob.length===1?'<p class="m">Это одно событие: само по себе оно ещё не показывает устойчивое качество.</p>':''}
  <details><summary>+ Новое наблюдение</summary><label>Что произошло</label><textarea name="ot"></textarea><label>Дата события</label><input type="date" name="od" max="9999-12-31" value="${today()}">
  <label>Откуда знаю</label><select name="os">${opt(Object.entries(SRCS),'seen')}</select><label>Как проявил</label><select name="oh">${opt(Object.entries(HOW),'')}</select>
  <label>Это говорит</label><select name="og">${opt([['+','за соответствие'],['-','против'],['0','неясно']],'0')}</select></details>`,
  f=>{
    const d=val(f,'date'),od=val(f,'od'),ot=val(f,'ot'),ok=x=>/^\d{4}-\d\d-\d\d$/.test(x);
    if((d&&!ok(d))||(ot&&!ok(od)))return 'Проверь дату.';
    const raw=val(f,'v'),note=val(f,'note'),rm=new Set([...f.querySelectorAll('[name=rm]:checked')].map(x=>x.value));
    setMark(p,id,raw===''?null:Number(raw),note,d||(note?today():''));
    const n=p.marks[id];n.obs=n.obs.filter(o=>!rm.has(o.id));
    if(ot)n.obs=[...n.obs,{id:uid(),date:od,src:val(f,'os'),how:val(f,'oh'),sign:val(f,'og'),text:ot}];
  });
}

/* ---------- тревожные события ---------- */
function editAlarm(p,aid){
  const x=(p.alarms||[]).find(a=>a.id===aid)||{date:today(),type:'control',src:'seen',text:''};
  dialog(`<h2>Тревожное событие</h2><p class="m">Записывается отдельно от баллов и не влияет на процент. Это факт о поступке, а не диагноз.</p><label>Что это</label><select name="t">${opt(Object.entries(ALARMS),x.type)}</select><label>Что произошло</label><textarea name="text">${esc(x.text)}</textarea>
  <label>Дата</label><input type="date" name="d" max="9999-12-31" value="${x.date}"><label>Откуда знаю</label><select name="s">${opt(Object.entries(SRCS),x.src)}</select>
  ${aid?'<label class="chk"><input type="checkbox" name="del">Удалить эту запись</label><label>Причина изменения или удаления</label><textarea name="reason"></textarea>':''}`,
  f=>{
    if(f.elements.del?.checked){const r=val(f,'reason');if(!r)return 'Напиши причину удаления.';addLog(`«${p.alias}»: удалено тревожное событие «${x.text}»`,r);p.alarms=p.alarms.filter(a=>a.id!==aid);return}
    const text=val(f,'text'),d=val(f,'d');if(!text)return 'Опиши, что произошло.';if(!/^\d{4}-\d\d-\d\d$/.test(d))return 'Проверь дату.';
    const n={id:aid||uid(),date:d,type:val(f,'t'),src:val(f,'s'),text};
    if(aid&&(n.text!==x.text||n.type!==x.type||n.date!==x.date||n.src!==x.src)){const r=val(f,'reason');if(!r)return 'Напиши причину изменения.';addLog(`«${p.alias}»: изменено тревожное событие. Было: ${ALARMS[x.type]}, ${ru(x.date)}, ${x.text}`,r)}
    const i=(p.alarms??=[]).findIndex(a=>a.id===aid);if(i<0)p.alarms.push(n);else p.alarms[i]=n;
  });
}

/* ---------- действия ---------- */
const keep=()=>{const y=scrollY;render();scrollTo(0,y)};
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act]');if(!b)return;
  const a=b.dataset.act,id=b.dataset.id,p=person(view.id);
  if(a==='pfilter'){view.filter=id;keep()}
  else if(a==='pinfo')editPri(id);
  else if(a==='pown')addOwn();
  else if(a==='pdel')delOwn(id);
  else if(a==='pmark')editMark(p,id);
  else if(a==='alarm')editAlarm(p,id);
});
document.addEventListener('change',e=>{
  const t=e.target,y=scrollY;
  if(t.dataset.pri){
    const id=t.dataset.id,k=t.dataset.pri,before=allCrit().find(c=>c.id===id);
    if(before.must&&before.on&&(k==='must'||k==='on')&&!t.checked){t.checked=true;dropMust(before,k);return}
    setPri(id,{[k]:k==='w'?numOrNull(t.value):t.checked});
  }else if(t.dataset.mark){
    const p=person(view.id),m=mark(p,t.dataset.mark);setMark(p,t.dataset.mark,t.value===''?null:Number(t.value),m.note,m.date||today());
  }else if(t.id==='pstg')view.stg=t.value;
  else return;
  save();render();scrollTo(0,y);
});
document.addEventListener('input',e=>{if(e.target.id==='pfind'){view.find=e.target.value;const at=e.target.selectionStart;render();const el=$('#pfind');el.focus();el.setSelectionRange(at,at)}});
document.addEventListener('toggle',e=>{const s=e.target.dataset?.sec;if(s!=null&&!(view.find||'').trim())(view.openSec??={})[s]=e.target.open},true);
