'use strict';
/* Навигация, главная, мужчины, карточка с графиками, сравнение, раздел «Я». */
const ICONS={inbox:'M3 13l3-8h12l3 8v6H3zM3 13h5l1.5 3h5L16 13h5',home:'M4 11l8-7 8 7v9h-5v-6H9v6H4z',people:'M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM3 20c0-3.5 2.7-6 6-6s6 2.5 6 6M16 11a3 3 0 100-6M17 14c2.5.4 4 2.6 4 6',
  diary:'M12 5v14M5 12h14',mentor:'M4 5h16v11H9l-5 4z',me:'M12 12a4 4 0 100-8 4 4 0 000 8zM5 20c0-4 3-6 7-6s7 2 7 6'};
const NAV=[['home','Главная'],['people','Мужчины'],['inbox','Входящие'],['diary','Запись'],['mentor','Наставник'],['me','Я']];
const PARENT={card:'people',compare:'home',analytics:'home',criteria:'me',pri:'me',my:'me',tests:'me',log:'me',data:'me',profile:'me',base:'me'};
const back=()=>PARENT[view.tab]&&view.tab!=='card'?`<button class="sm" data-act="tab" data-id="${PARENT[view.tab]}">← Назад</button>`:'';
const alive=()=>S.people.filter(p=>!p.archived);
const chips=(list,sel,act)=>`<div class="chips">${list.map(([k,t])=>`<button data-act="${act}" data-id="${esc(k)}" class="${(Array.isArray(sel)?sel.includes(k):sel===k)?'on':''}">${esc(t)}</button>`).join('')}</div>`;
const card=(title,html)=>`<div class="card"><h2>${title}</h2>${html}</div>`;
const avatar=p=>p.photo?`<img class="avatar" data-att="${p.photo}" alt="">`:`<span class="avatar">${esc(p.alias.slice(0,1).toUpperCase())}</span>`;
const PERIODS=[['30','30 дней'],['90','90 дней'],['all','Всё время']];
const since=()=>{const n=Number(view.period);if(!n)return '';const d=new Date(Date.now()-n*864e5);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const cut=points=>points.filter(p=>p[0]>=since());
const entriesOf=id=>S.diary.filter(e=>e.pid===id);
const dates=p=>[...entriesOf(p.id).map(e=>e.date),...p.facts.map(f=>f.date)].sort();
const catsOf=()=>[...new Set(prefs().map(catKey))];
const catScores=p=>catsOf().map(n=>score(p,prefs().filter(c=>catKey(c)===n)).pct);
const main3=p=>!prefs().length?[['Симпатия',lastSym(p)==null?null:lastSym(p)*10,COL[3]],['Совпадение',match(p).pct,COL[0]],['Заполнено',match(p).share,COL[1]]]:[['Симпатия',lastSym(p)==null?null:lastSym(p)*10,COL[3]],['Взаимность',axisScore(p,'attitude').pct,COL[1]],['Совместимость',axisScore(p,'compat').pct,COL[0]]];
const coverage=p=>{if(!active().length){const s=match(p);return s.all?s.n/s.all*100:null}const l=active().filter(c=>c.type==='basic'||c.weight!=null);return l.length?l.filter(c=>rating(p,c).val!=null||rating(p,c).yn!=null).length/l.length*100:null};

/* ---------- динамика ---------- */
function seriesFor(p,full){
  const es=p?entriesOf(p.id):S.diary;
  const list=[];
  if(p){
    list.push(['sym','Симпатия',byDate(p.sym.map(s=>[s.date,s.val*10]))]);
    list.push(['att','Взаимность',pctSeries(p,active().filter(c=>c.axis==='attitude'))]);
    list.push(['com','Совместимость',pctSeries(p,active().filter(c=>c.axis==='compat'))]);
    for(const c of prefs())if(/надёжн|надежн|инициатив/i.test(c.name))list.push([c.id,c.name,pctSeries(p,[{...c,weight:c.weight??1}])]);
  }
  list.push(['involve','Вовлечённость',moodSeries(es,'involve')],['after','Настроение после',moodSeries(es,'after')],['comfort','Комфорт',moodSeries(es,'comfort')],['trust','Доверие',moodSeries(es,'trust')]);
  return list.map(([k,name,points],i)=>({k,name,points:full?points:cut(points),color:COL[i%COL.length]}));
}
function dynamics(p){
  const all=seriesFor(p);
  const sel=view.series??(p?['sym','att','after']:['after','comfort','trust']);
  const shown=all.filter(s=>sel.includes(s.k)&&s.points.length);
  const half=a=>{if(a.length<4)return null;const m=Math.floor(a.length/2),avg=l=>l.reduce((s,x)=>s+x[1],0)/l.length;return avg(a.slice(m))-avg(a.slice(0,m))};
  const span=Number(view.period)||30,day=k=>new Date(Date.now()-k*864e5).toISOString().slice(0,10),mean=l=>l.length?l.reduce((s,x)=>s+x[1],0)/l.length:null;
  const cmp=seriesFor(p,true).filter(s=>sel.includes(s.k)).map(s=>[s.name,mean(s.points.filter(x=>x[0]<day(span)&&x[0]>=day(2*span))),mean(s.points.filter(x=>x[0]>=day(span)))]).filter(x=>x[1]!=null||x[2]!=null);
  const periods=`<details><summary class="m">Сравнить периоды: последние ${span} дней и предыдущие ${span}</summary>${cmp.length?`<table><tr><th></th><th>Раньше</th><th>Сейчас</th></tr>${cmp.map(x=>`<tr><td>${esc(x[0])}</td><td>${x[1]==null?'нет данных':Math.round(x[1])}</td><td>${x[2]==null?'нет данных':Math.round(x[2])}</td></tr>`).join('')}</table><p class="m">Средние отметки по шкале 0–100 за даты, когда что-то отмечалось.</p>`:empty()}</details>`;
  const notes=shown.map(s=>[s,half(s.points)]).filter(x=>x[1]!=null&&Math.abs(x[1])>=10).map(([s,d])=>`${s.name} ${d>0?'растёт':'снижается'} (${d>0?'+':''}${Math.round(d)} между ранними и поздними отметками)`);
  return card('Динамика',chips(PERIODS,view.period??'all','period')+chips(all.map(s=>[s.k,s.name]),sel,'series')+lines(shown,true)+(notes.length?`<p class="m">${notes.map(esc).join(' · ')}</p>`:'')+periods+'<p class="m">Нажми на точку, чтобы увидеть записи этого дня. Проценты пересчитаны по нынешним весам.</p>');
}
function showDay(d,pid){
  const es=S.diary.filter(e=>e.date===d&&(!pid||e.pid===pid));
  const fs=S.people.filter(p=>!pid||p.id===pid).flatMap(p=>p.facts.filter(f=>f.date===d).map(f=>`${p.alias}: ${f.text}`));
  dialog(`<h2>${ru(d)}</h2>${es.map(e=>`<p class="pre"><span class="m">${esc(e.time)} · ${esc(about(e))}</span><br>${esc(e.edit||e.text)}</p>`).join('')}${fs.length?`<ul>${fs.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}${es.length||fs.length?'':'<p class="m">За этот день записей нет: изменилась только оценка.</p>'}`,()=>{},'Закрыть');
}

/* ---------- главная ---------- */
function vHome(){
  const ps=alive(),meet=S.diary.filter(e=>e.type==='Свидание').length,obs=S.people.reduce((n,p)=>n+p.facts.length,0);
  const need=ps.map(p=>[p,mentor(p)]).filter(([,m])=>m.risks.length);
  const top=need.find(([,m])=>m.safety)||need[0];
  const changes=S.people.flatMap(p=>active().flatMap(c=>rating(p,c).history.filter(h=>h.from!==h.to).map(h=>({d:h.date,t:`${p.alias} · ${c.name}: ${h.from??'—'} → ${h.to??'—'}`})))).sort((a,b)=>b.d.localeCompare(a.d)).slice(0,5);
  const mood=moodSeries(S.diary,'after');
  return `<h1>Главная</h1><button class="pri record" data-act="tab" data-id="diary">＋ Рассказать, что произошло</button>
  <div class="grid" style="margin-top:12px;grid-template-columns:repeat(auto-fit,minmax(100px,1fr))">${[['Знакомств',ps.length],['Встреч',meet],['Записей',S.diary.length],['Наблюдений',obs],['Требуют внимания',need.length]].map(([t,v])=>`<div class="card"><div class="big">${v}</div><div class="m">${t}</div></div>`).join('')}</div>
  ${top?`<div class="alert"><b>${esc(top[0].alias)}:</b> ${esc(top[1].risks[0][0])}<div class="m">${esc(top[1].todo[0][0])}</div><button class="sm" data-act="open" data-id="${top[0].id}">Открыть</button></div>`:''}
  ${(l=>l.length?card('Скоро дни рождения',l.map(p=>`<div class="row"><div>${esc(p.alias)}: ${birthLine(p.q.birth)}</div></div>`).join('')):'')(ps.filter(p=>p.q?.birth&&daysToBirthday(p.q.birth)<=14))}
  ${card('Активные знакомства',ps.map(p=>`<div class="row"><div class="person">${avatar(p)}<div><b>${esc(p.alias)}</b><div class="m">симпатия ${lastSym(p)??'—'}/10 · совпадение ${pc(match(p).pct)}${prefs().length?` · взаимность ${pc(axisScore(p,'attitude').pct)} · совместимость ${pc(axisScore(p,'compat').pct)}`:''}</div></div></div><button class="sm" data-act="open" data-id="${p.id}">Открыть</button></div>`).join('')||'<p class="m">Пока никого. Начни с записи или добавь человека.</p>')}
  ${card('Настроение после общения',mood.length>1?lines([{name:'Настроение после',color:COL[0],points:mood}],true):empty('отмечай настроение в записях хотя бы в два разных дня'))}
  ${card('Последние записи',[...S.diary].reverse().slice(0,3).map(e=>`<div class="row"><div><div class="m">${ru(e.date)} · ${esc(about(e))}</div>${esc((e.edit||e.text).slice(0,120))}</div></div>`).join('')||'<p class="m">Пусто.</p>')}
  ${card('Последние изменения оценок',changes.map(c=>`<div class="m">${ru(c.d)} — ${esc(c.t)}</div>`).join('')||'<p class="m">Изменений пока нет.</p>')}
  <p><button data-act="tab" data-id="analytics">Вся аналитика</button> <button data-act="tab" data-id="compare">Сравнить</button></p>`;
}
function vAnalytics(){
  const month=view.month??today().slice(0,7),sel=view.who??'';
  const es=sel?entriesOf(sel):S.diary,p=sel?person(sel):null;
  const moods={},act={},titles={};
  for(const e of es){act[e.date]=(act[e.date]||0)+1;if(e.mood.after!=null)moods[e.date]=e.mood.after/10}
  const max=Math.max(1,...Object.values(act));for(const k in act){titles[k]=act[k]+' зап.';act[k]/=max}
  const per=byMonth(es.filter(e=>e.type==='Свидание'));
  const init=['он','я','оба'].map(k=>[k==='он'?'Инициатива его':k==='я'?'Инициатива моя':'Обоюдно',es.filter(e=>e.init===k).length]);
  const itot=init.reduce((s,x)=>s+x[1],0);
  const facts=S.people.filter(x=>!sel||x.id===sel).flatMap(x=>x.facts);
  const sign=[['Хорошие','+'],['Плохие','-'],['Нейтральные','0']].map(([n,k])=>[n,facts.filter(f=>f.sign===k).length]);
  const share=(rows,tot)=>tot?hbars(rows.map(([n,v])=>[n,v/tot*100,v])):empty();
  return `${back()}<h1>Аналитика</h1>${chips([['','Все'],...S.people.map(x=>[x.id,x.alias])],sel,'who')}
  ${dynamics(p)}
  ${card('Календарь настроения',calendar(month,moods)+'<p class="m">Чем темнее, тем лучше настроение после.</p>')}
  ${card('Активность записей',calendar(month,act,titles))}
  ${card('Встречи по месяцам',per.length?hbars(per.map(([m,v])=>[m.split('-').reverse().join('.'),v/Math.max(...per.map(x=>x[1]))*100,v])):empty('выбирай тип «Свидание» в записи'))}
  ${card('Кто проявляет инициативу',share(init,itot))}
  ${card('Обещания',promises(facts))}
  ${card('Хорошее и плохое',share(sign,facts.length))}
  ${card('Мои требования: история изменений',S.log.length?hbars(byMonth(S.log).map(([m,v])=>[m.split('-').reverse().join('.'),Math.min(100,v*20),v])):'<p class="m">Правила не менялись.</p>')}`;
}
const byMonth=list=>{const m={};for(const x of list){const k=x.date.slice(0,7);m[k]=(m[k]||0)+1}return Object.entries(m).sort()};
function promises(facts){
  const rows=[['Выполнено','done'],['Не выполнено','broken'],['Ждёт','wait']].map(([n,k])=>[n,facts.filter(f=>f.promise===k).length]);
  const tot=rows.reduce((s,x)=>s+x[1],0);
  return tot?hbars(rows.map(([n,v])=>[n,v/tot*100,v])):empty('обещаний не записано');
}

/* ---------- мужчины ---------- */
function vPeople(){
  const q=(view.q||'').toLowerCase(),arch=!!view.arch;
  const list=S.people.filter(p=>p.archived===arch&&p.alias.toLowerCase().includes(q)&&(!view.stage||p.stage===view.stage));
  return `<h1>${arch?'Архив':'Мужчины'}</h1>${active().length||hasPri()?'':'<div class="alert">Сначала отметь важное (Я → Мои приоритеты): лучше делать это, пока они не про конкретного человека.</div>'}
  <p><button class="pri" data-act="addPerson">+ Добавить</button> <button data-act="tab" data-id="compare">Сравнить</button> <button data-act="arch">${arch?'Активные':'Архив'}</button></p>
  <input id="psearch" placeholder="Поиск по имени" value="${esc(view.q||'')}"><select id="pstage" style="margin-top:6px">${opt([['','Все этапы'],...STAGES.map(x=>[x,x])],view.stage)}</select><div style="height:10px"></div>
  ${list.map(p=>{const [g,gt]=gate(p),f=flags(p).length,cov=coverage(p),last=dates(p).pop();
    return `<div class="card"><div class="row"><div class="person">${avatar(p)}<div><h2 style="margin:0">${esc(p.alias)}</h2><div class="m">${esc(p.stage||'этап не указан')}${last?' · '+ru(last):''}</div></div></div><button data-act="open" data-id="${p.id}">Открыть</button></div>
    <div class="three" style="margin:6px 0">${main3(p).map(([n,v,c])=>`<div>${donut(v,n,c)}<div class="m">${n}</div></div>`).join('')}</div>
    <span class="tag ${g}">Базовое: ${gt}</span> <span class="tag no">Полнота: ${cov==null?'—':Math.round(cov)+'%'}</span> <span class="tag">Совпадение: ${pc(match(p).pct)}</span> ${musts(p).bad.length?`<span class="tag bad">Не выполнено обязательное: ${musts(p).bad.length}</span>`:''} ${musts(p).part.length?`<span class="tag bad">Обязательное частично: ${musts(p).part.length}</span>`:''} ${musts(p).unknown.length?`<span class="tag no">Нужно выяснить: ${musts(p).unknown.length}</span>`:''} ${(p.alarms||[]).length?`<span class="tag bad">Тревожные события: ${p.alarms.length}</span>`:''} ${f?`<span class="tag bad">Риски: ${f}</span>`:''}</div>`}).join('')||'<p class="m">Никого. Используй псевдоним, а не настоящее имя.</p>'}`;
}
const STAGES=['Только познакомились','Переписываемся','Встречаемся иногда','Свидания','Отношения','Пауза','Завершено'];
function editProfile(p){
  dialog(`<h2>О человеке</h2><label>Псевдоним</label><input name="alias" value="${esc(p.alias)}" required><label>Возраст</label><input name="age" type="number" min="0" max="120" value="${p.age??''}">
  <label>Дата знакомства</label><input name="met" type="date" max="9999-12-31" value="${p.met}"><label>Этап</label><select name="stage">${opt([['','не указан'],...STAGES.map(x=>[x,x])],p.stage)}</select>
  <label>Что ещё известно</label><textarea name="info">${esc(p.info)}</textarea><label>Фото (необязательно)</label><input type="file" name="photo" accept="image/*">
  <label class="chk"><input type="checkbox" name="arch"${p.archived?' checked':''}>В архиве</label>`,
  f=>{const age=val(f,'age'),n=age===''?null:Number(age),met=val(f,'met');
    if(!val(f,'alias'))return 'Нужен псевдоним.';
    if(n!=null&&!(Number.isInteger(n)&&n>=0&&n<=120))return 'Проверь возраст.';
    if(met&&!/^\d{4}-\d\d-\d\d$/.test(met))return 'Проверь дату.';
    Object.assign(p,{alias:val(f,'alias'),age:n,met,stage:val(f,'stage'),info:val(f,'info'),archived:f.elements.arch.checked});
    const file=f.elements.photo.files[0];if(file){rec.busy++;addAtt(file).then(a=>{p.photo=a.id;save();render()}).catch(fail).finally(()=>rec.busy--)}});
}
const SYM=[['like','Нравится'],['attract','Привлекает'],['talk','Интересно общаться'],['involve','Вовлечённость'],['want','Хочу продолжать']];
function editSym(p){
  const last=p.sym[p.sym.length-1];
  dialog(`<h2>Моя симпатия</h2><p class="m">Только чувства, от 0 до 10. Заполни, что хочешь.</p>${SYM.map(([k,t])=>`<label>${t}</label><select name="${k}">${nums(0,last?.parts?.[k],'—')}</select>`).join('')}
  <label>Что я чувствую</label><textarea name="n"></textarea>${p.sym.length?`<details><summary class="m">История</summary>${p.sym.map(s=>`<div class="m">${ru(s.date)}: ${s.val}/10 ${esc(s.note)}</div>`).join('')}</details>`:''}`,
  f=>{const parts={};for(const [k] of SYM)if(val(f,k)!=='')parts[k]=Number(val(f,k));
    const v=Object.values(parts);if(!v.length)return 'Выбери хотя бы одну оценку.';
    p.sym.push({date:today(),val:Math.round(v.reduce((a,b)=>a+b,0)/v.length),note:val(f,'n'),parts})});
}

/* ---------- карточка ---------- */
function ratingRow(p,c){
  const r=rating(p,c),st=status(p,c),fs=r.facts.map(i=>p.facts.find(f=>f.id===i)).filter(Boolean),days=new Set(fs.map(f=>f.date)).size;
  const value=c.type==='basic'?({yes:'Соблюдается',no:'Нарушается'}[r.yn]||'Недостаточно данных'):(r.val==null?'Недостаточно данных':`${r.val}/10`);
  const proof=r.val==null&&r.yn==null?'':!fs.length?'только впечатление':days<2?'одно наблюдение':`наблюдения за ${days} дня/дней`;
  const upd=r.history.length?r.history[r.history.length-1].date:'';
  return `<div class="row"><div><b>${esc(c.name)}</b><div class="m">${c.type==='pref'?`важность ${c.weight??'не задана'} · минимум ${c.min??'не задан'}${r.val!=null&&c.weight!=null?' · балл '+c.weight*r.val:''} · `:''}записей: ${fs.length}${proof?' · '+proof:''}${upd?' · '+ru(upd):''}${r.note?' · '+esc(r.note):''}</div></div>
  <div><span class="tag ${st==='fail'?'bad':(r.val==null&&r.yn==null)?'no':''}">${value}</span> <button class="sm" data-act="rate" data-id="${c.id}">Оценить</button></div></div>`;
}
const CARDTABS=[['over','Обзор'],['crit','Критерии'],['forms','Анкеты ожиданий'],['tests','Опросники'],['charts','Графики'],['rate','Оценки'],['story','История'],['notes','Заметки'],['form','Анкета']];
/* анкета: все поля необязательные */
const ANKETA=[
  ['Основное',[['birth','Дата рождения','date'],['city','Где живёт'],['home','Откуда родом'],['langs','Языки'],['nation','Национальность, род (если важно)'],['height','Рост']]],
  ['Семья',[['members','Сколько человек в семье'],['parents','Родители: кто они, вместе ли'],['siblings','Братья и сёстры'],['order','Какой он по счёту'],['livesWith','С кем живёт'],['married','Был ли женат'],['kids','Есть ли дети'],['familyRel','Отношения с семьёй']]],
  ['Учёба и работа',[['edu','Образование'],['work','Работа'],['housing','Жильё и машина'],['goals','Планы на 5 лет']]],
  ['Взгляды и привычки',[['wantFamily','Хочет ли семью и когда'],['wantKids','Хочет ли детей'],['wife','Как видит роль жены'],['religion','Отношение к религии'],['smoke','Курит, пьёт'],['health','Спорт и здоровье'],['hobby','Увлечения'],['friends','Друзья']]],
  ['Мелочи',[['likes','Что любит'],['dislikes','Что не любит'],['dates','Важные даты'],['other','Другое']]]];
const ageFrom=b=>{const n=new Date(),d=new Date(b);return n.getFullYear()-d.getFullYear()-(n.getMonth()<d.getMonth()||(n.getMonth()===d.getMonth()&&n.getDate()<d.getDate())?1:0)};
const daysToBirthday=b=>{const n=new Date(today()),next=y=>Date.UTC(y,Number(b.slice(5,7))-1,Number(b.slice(8,10)));let t=next(n.getUTCFullYear());if(t<n)t=next(n.getUTCFullYear()+1);return Math.round((t-n)/864e5)};
const birthLine=b=>{const k=daysToBirthday(b);return `день рождения ${b.slice(8,10)}.${b.slice(5,7)}`+(k===0?' — сегодня':k<=30?` — через ${k} дн.`:'')};
function editForm(p){
  const q=p.q||{};
  dialog('<h2>Анкета</h2><p class="m">Заполняй по мере того, как узнаёшь. Пустое можно оставить.</p>'+ANKETA.map(([g,fs])=>`<details${g==='Основное'?' open':''}><summary>${g}</summary>${fs.map(([k,t,type])=>`<label>${t}</label>${type?`<input type="date" max="9999-12-31" name="${k}" value="${esc(q[k]||'')}">`:`<textarea name="${k}" rows="1">${esc(q[k]||'')}</textarea>`}`).join('')}</details>`).join('')
    +`<label class="chk"><input type="checkbox" name="qsend"${p.qsend?' checked':''}>Добавлять анкету в выгрузку для Claude</label>`,
  f=>{const r={};for(const [,fs] of ANKETA)for(const [k] of fs){const v=val(f,k);if(v)r[k]=v}
    if(r.birth&&!/^\d{4}-\d\d-\d\d$/.test(r.birth))return 'Проверь дату рождения.';
    p.q=r;p.qsend=f.elements.qsend.checked;if(r.birth){const a=ageFrom(r.birth);if(a>=0&&a<=120)p.age=a}});
}
function editNote(p){
  dialog('<h2>Заметка</h2><textarea name="t" rows="5"></textarea><label>Фото или скриншоты</label><input type="file" name="f" accept="image/*" multiple>',f=>{
    const t=val(f,'t'),files=[...f.elements.f.files];if(!t&&!files.length)return 'Напиши текст или выбери фото.';
    rec.busy++;Promise.all(files.map(x=>addAtt(x))).then(att=>{(p.notes??=[]).push({id:uid(),date:today(),text:t,att});save();render()}).catch(fail).finally(()=>rec.busy--)});
}
function vCard(){
  const p=person(view.id);if(!p){view.tab='people';return vPeople()}
  const m=mentor(p),[g,gt]=gate(p),fl=flags(p),sub=view.sub??'over';
  const cats={};for(const c of prefs())(cats[catKey(c)]??=[]).push(c);
  const names=Object.keys(cats);
  let body='';
  if(sub==='over'){
    const good=p.facts.filter(f=>f.sign==='+').slice(-3),unknown=active().filter(c=>rating(p,c).val==null&&rating(p,c).yn==null).map(c=>c.name);
    body=`<div class="card"><span class="tag ${g}">Базовое: ${gt}</span> <span class="tag ${fl.length?'bad':''}">Критичное: ${fl.length}</span>${fl.length?`<div class="m">${fl.map(esc).join(' · ')}</div>`:''}
    <div class="m">${[p.age!=null?p.age+' лет':'',p.met?'знакомы с '+ru(p.met)+' ('+Math.max(0,Math.round((Date.now()-Date.parse(p.met))/864e5))+' дн.)':'',p.q?.birth?birthLine(p.q.birth):'',p.stage,'встреч: '+entriesOf(p.id).filter(e=>e.type==='Свидание').length].filter(Boolean).map(esc).join(' · ')}</div>${p.info?`<p class="pre">${esc(p.info)}</p>`:''}
    <button class="sm" data-act="profile">Изменить</button> <button class="sm" data-act="copy">Сводка для Claude</button> <button class="sm" data-act="delPerson">Удалить</button></div>
    <div class="card"><h2>Что видно по записям</h2><p><b>${esc(m.now)}</b></p><b>Риски</b>${items(m.risks)}<b>Что сделать</b>${items(m.todo)}
    <details><summary>Что пока неизвестно и о чём спросить</summary>${items(m.early)}${items(m.ask)}</details>
    <details><summary>Хорошее</summary>${items(good.map(f=>[f.text,ru(f.date)]))}</details>
    ${unknown.length?`<details><summary>Неизвестные характеристики (${unknown.length})</summary><p class="m">${unknown.map(esc).join(', ')}</p></details>`:''}
    <button data-act="askAbout">Обсудить с наставником</button>${p.ai?`<details><summary>Заключение ИИ</summary><p class="pre">${esc(p.ai)}</p></details>`:''}</div>`;
  }else if(sub==='crit'){
    body=critView(p);
  }else if(sub==='forms'){
    body=formsTab(p);
  }else if(sub==='tests'){
    body=testsTab(p);
  }else if(sub==='charts'){
    const shownCats=names.filter(n=>!(view.hide||[]).includes(n));
    body=`<div class="chips">${names.map(n=>`<button data-act="cat" data-id="${esc(n)}" class="${shownCats.includes(n)?'on':''}">${esc(n)}</button>`).join('')}</div>`+card('По категориям',hbars(shownCats.map(n=>{const s=score(p,cats[n]);return [n,s.pct,s.pct==null?'нет':Math.round(s.pct)+'% · '+s.n+'/'+s.all]})))
      +card('Радар совместимости',radar(shownCats,[{name:p.alias,color:COL[0],values:shownCats.map(n=>score(p,cats[n]).pct)}]))
      +card('Как считается',`<p class="m">Важность × оценка по каждому критерию, сумма делится на максимум (важность × 10) только по оценённым.</p>${shownCats.map(n=>`<div class="m"><b>${esc(n)}</b>: ${cats[n].map(c=>{const v=rating(p,c).val;return esc(c.name)+' '+(c.weight!=null&&v!=null?c.weight+'×'+v+'='+c.weight*v:'(не считается)')}).join('; ')}</div>`).join('')}`)
      +card('Полнота информации',hbars([['Оценено критериев',coverage(p)]],COL[1]))+dynamics(p)+card('Обещания',promises(p.facts));
  }else if(sub==='rate'){
    body=`<details class="card" open><summary>Базовые принципы</summary>${basics().map(c=>ratingRow(p,c)).join('')||'<p class="m">Не заданы: Я → Мои правила.</p>'}</details>
    ${names.map(n=>`<details class="card"><summary>${esc(n)} — ${cov(score(p,cats[n]))}</summary>${cats[n].map(c=>ratingRow(p,c)).join('')}</details>`).join('')}`;
  }else if(sub==='form'){
    const q=p.q||{},unknown=ANKETA.flatMap(([,fs])=>fs).filter(([k])=>!q[k]&&k!=='other').map(x=>x[1]);
    body='<p><button class="pri" data-act="editForm">Заполнить анкету</button></p>'+ANKETA.map(([g,fs])=>{const have=fs.filter(([k])=>q[k]);return have.length?card(g,have.map(([k,t])=>`<div class="row"><div class="m">${t}</div><div class="pre">${esc(k==='birth'?ru(q[k])+' ('+birthLine(q[k]).replace('день рождения ','')+')':q[k])}</div></div>`).join('')):''}).join('')
      +(unknown.length?`<details class="card"><summary>Ещё не знаю (${unknown.length})</summary><p class="m">${unknown.join(' · ')}</p></details>`:'');
  }else if(sub==='notes'){
    body=`<p><button class="pri" data-act="addNote">+ Заметка или скриншот</button></p>`+([...(p.notes||[])].reverse().map(n=>`<div class="card"><div class="m">${ru(n.date)}</div><div class="pre">${esc(n.text)}</div><div class="thumbs">${n.att.map(a=>`<img data-att="${a.id}" data-act="zoom" data-id="${a.id}" alt="">`).join('')}</div><div class="act"><button class="sm" data-act="delNote" data-id="${n.id}">Удалить</button></div></div>`).join('')||'<p class="m">Заметок пока нет.</p>');
  }else{
    const line=[...p.facts.map(f=>({d:f.date,h:`<div class="row"><div>${esc(f.text)}${f.ctx?`<div class="m">Контекст: ${esc(f.ctx)}</div>`:''}${f.interp?`<div class="m">Моя интерпретация: ${esc(f.interp)}</div>`:''}${f.feel?`<div class="m">Мои чувства: ${esc(f.feel)}</div>`:''}<div class="m">${ru(f.date)} · ${FTYPES[f.type]} · ${esc(f.kind)}${f.promise?' · '+({wait:'ждёт',done:'выполнено',broken:'не выполнено'}[f.promise]):''}${f.red?' · <span class="tag bad">красный флаг</span>':''}</div></div><button class="sm" data-act="fact" data-id="${f.id}">Изменить</button></div>`})),
      ...entriesOf(p.id).map(e=>({d:e.date,h:`<div class="row"><div class="pre">${esc(e.edit||e.text)}<div class="m">${ru(e.date)} · запись дневника</div></div></div>`}))].sort((a,b)=>b.d.localeCompare(a.d));
    body=`<div class="card"><div class="row"><h2>Поступки и записи</h2><button class="pri sm" data-act="fact">+ Наблюдение</button></div>${line.map(x=>x.h).join('')||'<p class="m">Пусто.</p>'}</div>`;
  }
  if(sub==='over')body=overview(p)+inboxBlock(p)+body;
  return `<div class="row"><div class="person"><button class="sm" data-act="tab" data-id="people">←</button>${avatar(p)}<h1 style="margin:0">${esc(p.alias)}</h1></div></div>
  ${m.safety?`<div class="alert"><b>Речь о твоей безопасности.</b> Не оставайся с этим одна: расскажи тому, кому доверяешь. При угрозе звони в экстренные службы.${helpHtml()}</div>`:''}
  ${g==='bad'?'<div class="alert">Нарушено базовое. Проценты ниже этого не отменяют.</div>':''}
  <div class="three">${main3(p).map(([n,v,c],i)=>`<div class="card">${donut(v,n,c)}<div class="m">${n}</div>${i===0?'<button class="sm" data-act="sym">Изменить</button>':`<div class="m">${(s=>s.n+' из '+s.all)(prefs().length?axisScore(p,i===1?'attitude':'compat'):match(p))}</div>`}</div>`).join('')}</div>
  ${priBlock(p)}
  ${chips(CARDTABS,sub,'sub')}${body}`;
}

/* ---------- сравнение ---------- */
function vCompare(){
  if(!S.people.length)return back()+'<h1>Сравнение</h1><p class="m">Добавь хотя бы одного человека.</p>';
  const sel=(view.pick??alive().slice(0,3).map(p=>p.id)).filter(person).slice(0,4);
  const ps=sel.map(person),names=catsOf();
  const tr=(t,f)=>`<tr><td>${t}</td>${ps.map(p=>`<td>${f(p)}</td>`).join('')}</tr>`;
  const sc=s=>`${pc(s.pct)}<div class="m">${s.n} из ${s.all}</div>`;
  const cell=(p,c)=>{const r=rating(p,c),v=c.type==='basic'?({yes:'да',no:'нет'}[r.yn]):r.val;return v==null?'<span class="m">нет данных</span>':status(p,c)==='fail'?`<span class="tag bad">${v}</span>`:esc(v)};
  const group=(title,f)=>card(title,ps.map((p,i)=>hbars([[p.alias,f(p)]],COL[i])).join(''));
  const mood=key=>ps.map((p,i)=>({name:p.alias,color:COL[i],points:moodSeries(entriesOf(p.id),key)})).filter(s=>s.points.length);
  return `${back()}<h1>Сравнение</h1><p class="m">Без рейтинга и первого места. Разное число наблюдений и срок знакомства делают цифры несравнимыми напрямую.</p>
  ${chips(S.people.map(p=>[p.id,p.alias]),sel,'pick')}${ps.length?`
  ${card('Радар по категориям',radar(names,ps.map((p,i)=>({name:p.alias,color:COL[i],values:catScores(p)}))))}
  ${group('Моя симпатия',p=>lastSym(p)==null?null:lastSym(p)*10)}${group('Наблюдаемая взаимность',p=>axisScore(p,'attitude').pct)}${group('Рациональная совместимость',p=>axisScore(p,'compat').pct)}${group('Полнота информации',coverage)}
  ${card('Настроение после общения',lines(mood('after')))}
  <div class="card tw"><table><tr><th></th>${ps.map(p=>`<th>${esc(p.alias)}</th>`).join('')}</tr>
  ${tr('Совпадение с моими приоритетами',p=>{const s=match(p);return `${pc(s.pct)}<div class="m">${fillText(s)}</div>`})}
  ${tr('Обязательные: не выполнено',p=>musts(p).bad.map(c=>esc(c.name)).join(', ')||'—')}
  ${tr('Обязательные: частично',p=>musts(p).part.map(c=>esc(c.name)).join(', ')||'—')}
  ${tr('Обязательные: выяснить',p=>musts(p).unknown.length)}
  ${tr('Тревожные события',p=>(p.alarms||[]).length)}
  ${tr('Базовое',p=>`<span class="tag ${gate(p)[0]}">${gate(p)[1]}</span>`)}
  ${tr('Критичные несоответствия',p=>flags(p).length)}${tr('Выявленные риски',p=>mentor(p).risks.length)}
  ${tr('Ниже минимума',p=>prefs().filter(c=>status(p,c)==='fail').map(c=>esc(c.name)).join(', ')||'—')}
  ${tr('Записей и наблюдений',p=>entriesOf(p.id).length+p.facts.length)}${tr('Знакомы с',p=>p.met?ru(p.met):'—')}
  ${tr('Моя симпатия',p=>lastSym(p)==null?'—':lastSym(p)+'/10')}${tr('Взаимность',p=>sc(axisScore(p,'attitude')))}${tr('Совместимость',p=>sc(axisScore(p,'compat')))}
  ${names.map(n=>tr(esc(n),p=>sc(score(p,prefs().filter(c=>catKey(c)===n))))).join('')}
  ${active().map(c=>tr(esc(c.name),p=>cell(p,c))).join('')}</table></div>
  <button class="pri" data-act="askCompare">Разобрать различия с наставником</button>`:'<p class="m">Выбери, кого сравнивать (до четырёх).</p>'}`;
}

/* ---------- раздел «Я» ---------- */
const ME=[['values','Мои ценности','Что для тебя в жизни важнее всего?'],['needs','Мои потребности','Что тебе нужно от близкого человека, чтобы было спокойно?'],['boundaries','Мои границы','Что ты не потерпишь ни от кого?'],
  ['prefs','Мои предпочтения','Что тебе нравится в людях, но не обязательно?'],['require','Мои требования к партнёру','Без чего отношения для тебя невозможны?'],['goals','Мои долгосрочные цели','Где ты хочешь быть через пять лет?'],
  ['healthy','Здоровые отношения для меня','Как выглядит хороший обычный день вдвоём?'],['family','Семья и партнёрство','Чего ты ждёшь от семьи и чего точно не хочешь?'],['self','Какой я становлюсь рядом с ним','Что стало с твоими делами, сном и настроением?'],['conclusions','Мои выводы','Что ты поняла о себе за последнее время?']];
function editMe(key){
  const [,title,q]=ME.find(x=>x[0]===key);
  dialog(`<h2>${title}</h2><label>${q}</label><textarea name="t" rows="6">${esc(S.me.fields[key]||'')}</textarea>${S.me.history.filter(h=>h.key===key).map(h=>`<details><summary class="m">Было до ${ru(h.date)}</summary><p class="pre m">${esc(h.old)}</p></details>`).join('')}`,
  f=>{const t=val(f,'t'),old=S.me.fields[key]||'';if(t===old)return;if(old)S.me.history.push({date:today(),key,old});S.me.fields[key]=t});
}
function patterns(){
  const out=[];
  for(const k of KINDS){const who=S.people.filter(p=>p.facts.some(f=>f.kind===k&&f.sign==='-'));if(who.length>1)out.push(`«${k}» с минусом повторяется у разных людей: ${who.map(p=>p.alias).join(', ')}.`)}
  const give=S.people.reduce((n,p)=>n+p.facts.filter(f=>f.kind==='Моя уступка').length,0);if(give>1)out.push(`Записано уступок с твоей стороны: ${give}.`);
  const low=S.diary.filter(e=>e.mood.before!=null&&e.mood.after!=null&&e.mood.after<e.mood.before).length;if(low>1)out.push(`После общения настроение было хуже, чем до, в ${low} записях.`);
  const less=S.log.filter(l=>l.review.length&&/→|удал|архив|флаг/.test(l.what)).length;if(less>1)out.push(`Правила менялись ${less} раз: проверь, не под конкретного ли человека.`);
  return out;
}
function vMe(){
  const next=ME.find(([k])=>!S.me.fields[k]);
  const link=(t,i)=>`<button data-act="tab" data-id="${i}">${t}</button>`;
  return `<h1>Я</h1><p>${link('Мои приоритеты','pri')} ${link('Мои ожидания','my')} ${link('Опросники','tests')} ${link('Мои правила','criteria')} ${link('Принципы и источники','base')} ${link('Журнал изменений','log')} ${link('Аналитика','analytics')} ${link('Данные и PIN','data')}</p>
  ${next?`<div class="card"><h2>Один вопрос</h2><p>${next[2]}</p><button class="pri" data-act="me" data-id="${next[0]}">Ответить</button></div>`:''}
  ${card('Обо мне',ME.map(([k,t])=>`<div class="row"><div><b>${t}</b><div class="m pre">${esc(S.me.fields[k]||'пока не заполнено')}</div></div><button class="sm" data-act="me" data-id="${k}">Изменить</button></div>`).join(''))}
  ${card('Эмоциональная динамика',lines(seriesFor(null).filter(s=>s.points.length),true))}
  ${card('Повторяющиеся модели',items(patterns().map(x=>[x,'по твоим записям']))+'<p class="m">Это наблюдения, а не диагноз.</p>')}
  ${card('Сохранённые рекомендации',S.saved.map(x=>`<div class="row"><div class="pre">${esc(x.text)}<div class="m">${ru(x.date)}</div></div><button class="sm" data-act="delSaved" data-id="${x.id}">Убрать</button></div>`).join('')||'<p class="m">Пока нет.</p>')}
  ${card('Приватность','<p class="m">Приложение ничего никуда не отправляет. В Claude уходит только то, что ты сама выгрузишь и вставишь.</p>')}
  ${card('Оформление',chips([['auto','Как в телефоне'],['light','Светлая'],['dark','Тёмная']],S.theme,'theme'))}`;
}
function vBase(){
  return `${back()}<h1>Принципы и источники</h1><p class="m">Система баллов — инструмент для размышления, а не психологический тест.</p>
  ${card('Принципы с источниками',SRC.principles.map(s=>`<div class="row"><div><b>${esc(s.name)}</b><div class="m">${esc(s.why)} <a href="${esc(s.url)}" target="_blank" rel="noopener">источник</a></div></div></div>`).join(''))}
  ${card('Исследования',`<ul>${SRC.research.map(r=>`<li>${esc(r.text)} <a href="${esc(r.url)}" target="_blank" rel="noopener">источник</a></li>`).join('')}</ul>`)}
  ${card('Где искать помощь',helpHtml())}`;
}
function render(){
  if($('#x_type'))readExtra();
  document.documentElement.dataset.theme=S.theme==='dark'||(S.theme==='auto'&&matchMedia('(prefers-color-scheme: dark)').matches)?'dark':'light';
  if(locked){$('#nav').innerHTML='';$('#main').innerHTML=vLock();return}
  if(view.tab==='handover'){$('#nav').innerHTML='';$('#main').innerHTML='<div class="card" style="max-width:340px;margin:40px auto;text-align:center"><h2>Спасибо!</h2><p>Верни, пожалуйста, телефон.</p><button data-act="qback">Я владелица, открыть приложение</button></div>';return}
  const cur=PARENT[view.tab]||view.tab;
  $('#nav').innerHTML=NAV.map(([k,t])=>`<button data-act="tab" data-id="${k}" class="${cur===k?'on':''} ${k==='diary'?'rec':''}"><svg viewBox="0 0 24 24"><path d="${ICONS[k]}"/></svg>${t}</button>`).join('');
  const V={home:vHome,analytics:vAnalytics,people:vPeople,card:vCard,compare:vCompare,diary:vDiary,mentor:vMentor,me:vMe,base:vBase,
    criteria:()=>back()+vCriteria(),pri:()=>back()+vPri(),my:()=>back()+vMy(),inbox:vInbox,tests:()=>back()+vTests(),log:()=>back()+vLog(),data:()=>back()+vData()};
  $('#main').innerHTML=(V[view.tab]||vHome)();
  showAtts();
}
function vLock(){
  return `<div class="card" style="max-width:340px;margin:40px auto"><h2>Введи PIN</h2><form id="unlock"><input type="password" name="pin" autocomplete="off" required><div class="act"><button class="pri">Открыть</button></div></form><div id="lockerr" class="m"></div><button class="sm" data-act="forgot">Забыла PIN</button></div>`;
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act]');if(!b)return;
  const a=b.dataset.act,id=b.dataset.id,p=person(view.id);
  const redraw=()=>{const y=scrollY;render();scrollTo(0,y)};
  if(a==='sub'){view.sub=id;redraw()}
  else if(a==='period'){view.period=id;redraw()}
  else if(a==='cat'){view.hide=(view.hide||[]).includes(id)?view.hide.filter(x=>x!==id):[...(view.hide||[]),id];redraw()}
  else if(a==='series'){const sel=view.series??(view.tab==='card'||view.who?['sym','att','after']:['after','comfort','trust']);view.series=sel.includes(id)?sel.filter(x=>x!==id):[...sel,id];redraw()}
  else if(a==='who'){view.who=id;view.series=undefined;redraw()}
  else if(a==='pick'){const sel=view.pick??alive().slice(0,3).map(x=>x.id);view.pick=sel.includes(id)?sel.filter(x=>x!==id):[...sel,id].slice(-4);redraw()}
  else if(a==='point')showDay(id,view.tab==='card'?view.id:view.tab==='analytics'?view.who:'');
  else if(a==='day')showDay(id,view.tab==='analytics'?view.who:'');
  else if(a==='month'){const [y,m]=(view.month??today().slice(0,7)).split('-').map(Number),d=new Date(y,m-1+Number(id),1);view.month=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');if(view.tab==='diary')view.cal=true;redraw()}
  else if(a==='arch'){view.arch=!view.arch;redraw()}
  else if(a==='profile')editProfile(p);
  else if(a==='addNote')editNote(p);
  else if(a==='editForm')editForm(p);
  else if(a==='delNote'){const n=p.notes.find(x=>x.id===id);undoable('Заметка удалена',()=>p.notes.push(n));p.notes=p.notes.filter(x=>x!==n);save();redraw()}
  else if(a==='me')editMe(id);
  else if(a==='theme'){S.theme=id;save();redraw()}
  else if(a==='delSaved'){const gone=S.saved.find(x=>x.id===id);undoable('Убрано',()=>S.saved.push(gone));S.saved=S.saved.filter(x=>x.id!==id);save();redraw()}
});
document.addEventListener('input',e=>{if(e.target.id==='psearch'){view.q=e.target.value;const at=e.target.selectionStart;render();const el=$('#psearch');el.focus();el.setSelectionRange(at,at)}});
document.addEventListener('change',e=>{if(e.target.id==='pstage'){view.stage=e.target.value;render()}});
