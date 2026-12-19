'use strict';
/* Входящие анкеты: импорт CSV и из закрытой Google Таблицы, перенос в знакомства.
   Ответы человека (x.a) не редактируются; мои статус и заметка лежат отдельно. Всё из анкет выводится только через esc(). */
const FIELDS=[['ts','Дата ответа',/отметка времени|timestamp|дата/i],['name','Имя',/зовут|^имя/i],['age','Возраст',/сколько тебе лет|возраст/i],['city','Город',/город/i],
  ['contact','Ссылка или контакт',/контакт|ссылк|профиль для связи/i],['goal','Цель знакомства',/какого знакомства|цель/i],['job','Занятие',/занимаешься|занятие|работа/i],['free','Свободное время',/свободное|интересы/i],
  ['liked','Что заинтересовало',/заинтересовало/i],['meet','Первая встреча',/встреч/i],['important','Что важно в отношениях',/важно/i],['more','О себе',/еще|ещё|о тебе|о себе/i],['consent','Согласие',/подтвержд|соглас|18 лет/i]];
const STATUS={new:'Новая',like:'Интересен',ask:'Хочу уточнить',talk:'Начали общаться',arch:'В архив'};
const GOALS=['Серьёзные отношения','Общение с возможностью отношений','Дружба','Пока не определился'];
const GSCOPE='https://www.googleapis.com/auth/spreadsheets.readonly';

const hash=s=>{let a=0xdeadbeef,b=0x41c6ce57;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,2654435761);b=Math.imul(b^c,1597334677)}a=Math.imul(a^(a>>>16),2246822507)^Math.imul(b^(b>>>13),3266489909);b=Math.imul(b^(b>>>16),2246822507)^Math.imul(a^(a>>>13),3266489909);return (b>>>0).toString(36)+(a>>>0).toString(36)};
function normContact(v){
  const s=String(v||'').trim().toLowerCase();
  if(/^\+?[\d\s()-]{7,}$/.test(s)){const d=s.replace(/\D/g,'');return d.length===11&&d[0]==='8'?'7'+d.slice(1):d.length===10?'7'+d:d}
  return s.replace(/^https?:\/\//,'').replace(/^www\./,'').replace(/^(t\.me|telegram\.me|instagram\.com)\//,'').replace(/\?.*$/,'').replace(/^@/,'').replace(/\/+$/,'');
}
/* CSV: кавычки, переносы строк внутри ячеек, разделитель , ; или Tab */
function parseCSV(text){
  const s=text.replace(/^\uFEFF/,''),head=s.split('\n')[0],d=[',',';','\t'].map(c=>[c,head.split(c).length]).sort((a,b)=>b[1]-a[1])[0][0];
  const rows=[];let row=[],cell='',q=false;
  for(let i=0;i<s.length;i++){const c=s[i];
    if(q){if(c==='"'){if(s[i+1]==='"'){cell+='"';i++}else q=false}else cell+=c}
    else if(c==='"'&&!cell)q=true;else if(c===d){row.push(cell);cell=''}
    else if(c==='\n'){row.push(cell);rows.push(row);row=[];cell=''}else if(c!=='\r')cell+=c}
  if(cell||row.length){row.push(cell);rows.push(row)}
  return rows.filter(r=>r.some(x=>x.trim()));
}
const autoMap=head=>{const used=new Set();return Object.fromEntries(FIELDS.map(([k,,re])=>{const i=head.findIndex((h,n)=>!used.has(n)&&re.test(String(h)));if(i>=0)used.add(i);return [k,i]}))};
const sameContact=(a,b)=>!!a&&!!b&&normContact(a)===normContact(b);
const dups=x=>S.inbox.filter(y=>y!==x&&sameContact(x.a.contact,y.a.contact));

/* строки (первая — заголовки) -> новые анкеты; уже имеющиеся не трогаются */
function importRows(rows,map,source){
  const r={added:0,skipped:0,flagged:0,errors:[]},have=new Set([...S.inbox.map(x=>x.key),...S.gone]);
  rows.slice(1).forEach((row,n)=>{
    const g=k=>map[k]>=0?String(row[map[k]]??'').trim():'';
    const a=Object.fromEntries(FIELDS.filter(([k])=>k!=='ts'&&k!=='consent').map(([k])=>[k,g(k).slice(0,4000)]));
    const bad=[];
    if(!a.name)bad.push('нет имени');
    const age=/^\d{1,3}(\s*(лет|года|год))?$/i.test(a.age)?parseInt(a.age,10):null;
    if(age==null)bad.push('возраст не указан числом');else if(age<18)bad.push('младше 18 — не импортируется');else if(age>99)bad.push('проверь возраст');
    if(normContact(a.contact).length<3)bad.push('нет контакта для связи');
    if(map.consent>=0&&!g('consent'))bad.push('нет согласия');
    if(bad.length){r.skipped++;r.errors.push(`Строка ${n+2}: ${bad.join(', ')}`);return}
    a.age=String(age);
    const key=hash([g('ts'),a.name.toLowerCase(),normContact(a.contact),g('ts')?'':a.age].join('|'));
    if(have.has(key)){r.skipped++;return}
    have.add(key);
    const item={id:uid()+r.added,key,date:today(),sent:g('ts'),source,a,status:'new',note:'',pid:null,consent:map.consent>=0};
    if(dups(item).length||S.people.some(p=>sameContact(p.contact,a.contact)))r.flagged++;
    S.inbox.push(item);r.added++;
  });
  return r;
}
const report=r=>`<p><b>Импортировано: ${r.added}</b> · пропущено: ${r.skipped} (в том числе уже имеющиеся) · проверить на дубликаты: ${r.flagged}</p>${r.errors.length?`<ul>${r.errors.slice(0,20).map(e=>`<li>${esc(e)}</li>`).join('')}</ul>`:''}`;

async function csvFile(file){
  const buf=await file.arrayBuffer();let text=new TextDecoder().decode(buf);
  if(text.includes('\uFFFD'))text=new TextDecoder('windows-1251').decode(buf);
  const rows=parseCSV(text);
  if(rows.length<2)return alert('В файле нет ответов.');
  const head=rows[0],map=autoMap(head);
  dialog(`<h2>Импорт CSV</h2><p class="m">Ответов в файле: ${rows.length-1}. Проверь, какой столбец что означает.</p>
  ${FIELDS.map(([k,t])=>`<label>${t}</label><select name="c_${k}">${opt([[-1,'— нет —'],...head.map((h,i)=>[i,h.slice(0,60)])],map[k])}</select>`).join('')}
  <details><summary>Предпросмотр первых ответов</summary>${rows.slice(1,4).map(r=>`<div class="card">${head.map((h,i)=>`<div class="m">${esc(h.slice(0,40))}: <b>${esc((r[i]||'').slice(0,200))}</b></div>`).join('')}</div>`).join('')}</details>`,
  f=>{const m=Object.fromEntries(FIELDS.map(([k])=>[k,Number(val(f,'c_'+k))]));
    if(['name','age','contact'].some(k=>m[k]<0))return 'Укажи столбцы для имени, возраста и контакта.';
    const r=importRows(rows,m,'CSV');setTimeout(()=>dialog('<h2>Итог импорта</h2>'+report(r),()=>{},'Закрыть'))},'Импортировать');
}

/* ---------- Google Таблица: только чтение, доступ по моему входу; ключ доступа не сохраняется ---------- */
let gsi;
const loadGsi=()=>gsi??=new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';s.onload=ok;s.onerror=()=>{gsi=null;no(new Error('Не загрузился вход Google: проверь интернет.'))};document.head.appendChild(s)});
const sheetId=v=>(String(v).match(/\/d\/([\w-]{20,})/)||String(v).match(/^([\w-]{20,})$/)||[])[1]||'';
async function syncGoogle(){
  try{
    if(!location.protocol.startsWith('http'))throw new Error('Вход Google работает только по ссылке приложения, а не из файла на компьютере.');
    await loadGsi();
    const token=await new Promise((ok,no)=>google.accounts.oauth2.initTokenClient({client_id:S.sync.client,scope:GSCOPE,
      callback:t=>t.access_token?ok(t.access_token):no(new Error(t.error||'Доступ не выдан.')),error_callback:e=>no(new Error(e.message||'Окно входа закрыто.'))}).requestAccessToken());
    const api=async path=>{const res=await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${S.sync.sheet}${path}`,{headers:{Authorization:'Bearer '+token}});
      if(!res.ok)throw new Error(res.status===403?'Нет доступа к таблице или не включён Google Sheets API (403).':res.status===404?'Таблица не найдена (404).':'Google ответил ошибкой '+res.status+'.');return res.json()};
    const titles=(await api('?fields=sheets.properties.title')).sheets.map(s=>s.properties.title);
    let rows=null,map=null;
    for(const t of titles){const v=(await api('/values/'+encodeURIComponent(`'${t.replace(/'/g,"''")}'`))).values;if(v?.length){const m=autoMap(v[0]);if(['name','age','contact'].every(k=>m[k]>=0)){rows=v;map=m;break}}}
    if(!rows)throw new Error('Не нашла лист с вопросами «как зовут», «сколько лет» и «контакт».');
    const r=importRows(rows,map,'Google Таблица');
    Object.assign(S.sync,{state:'on',err:'',last:new Date().toLocaleString('ru-RU')});save();render();
    dialog('<h2>Синхронизация</h2>'+report(r),()=>{},'Закрыть');
  }catch(e){Object.assign(S.sync,{state:'err',err:e.message||'Неизвестная ошибка.'});save();render()}
}
const syncState=()=>({off:'Не подключено',on:'Подключено',err:'Ошибка'})[S.sync.state];
function editSync(){
  dialog(`<h2>Подключение Google</h2><p class="m">Нужны Client ID из твоего проекта Google Cloud и ссылка на таблицу ответов. Client ID не секрет; пароли и ключи сюда не вводи. Шаги — в файле инструкции.</p>
  <label>OAuth Client ID</label><input name="client" value="${esc(S.sync.client)}" autocomplete="off"><label>Ссылка на таблицу ответов</label><input name="sheet" value="${esc(S.sync.sheet)}">`,
  f=>{const client=val(f,'client'),raw=val(f,'sheet'),sheet=sheetId(raw);
    if(client&&!/^[\w-]+\.apps\.googleusercontent\.com$/.test(client))return 'Client ID должен заканчиваться на .apps.googleusercontent.com';
    if(raw&&!sheet)return 'Не похоже на ссылку на Google Таблицу.';
    Object.assign(S.sync,{client,sheet,state:'off',err:'',last:''});if(client)loadGsi().catch(()=>{})});
}

/* ---------- мои настройки и слова человека ---------- */
const cities=()=>S.wish.cities.toLowerCase().split(',').map(s=>s.trim()).filter(Boolean);
function wishRows(a){
  const out=[];
  if(cities().length&&a.city)out.push(['Город: '+a.city,cities().includes(a.city.trim().toLowerCase())]);
  if(S.wish.goals.length&&a.goal)out.push(['Цель: '+a.goal,S.wish.goals.includes(a.goal)]);
  return out.map(([t,ok])=>`<span class="tag ${ok?'':'bad'}">${esc(t)} — ${ok?'совпадает':'отличается'} (со слов человека)</span>`).join(' ');
}
function editWish(){
  dialog(`<h2>Что мне подходит в анкете</h2><p class="m">Только для пометок «совпадает / отличается». В процент не входит.</p><label>Города через запятую</label><input name="cities" value="${esc(S.wish.cities)}">
  <label>Подходящие цели знакомства</label>${GOALS.map((g,i)=>`<label class="chk"><input type="checkbox" name="g" value="${i}"${S.wish.goals.includes(g)?' checked':''}>${g}</label>`).join('')}`,
  f=>{S.wish={cities:val(f,'cities'),goals:[...f.querySelectorAll('[name=g]:checked')].map(x=>GOALS[x.value])}});
}

/* ---------- экран ---------- */
const answersHtml=x=>FIELDS.filter(([k])=>x.a[k]).map(([k,t])=>`<div class="m">${t}</div><div class="pre">${esc(x.a[k])}</div>`).join('');
const link=v=>/^https?:\/\/\S+$/i.test(v)?`<a href="${esc(v)}" target="_blank" rel="noopener noreferrer">${esc(v)}</a>`:esc(v);
function inboxList(){
  const f=view.in??={q:'',st:'',goal:'',city:'',from:'',to:''},has=(v,q)=>v.toLowerCase().includes(q.trim().toLowerCase());
  return S.inbox.filter(x=>(f.st?x.status===f.st:x.status!=='arch')&&(!f.goal||x.a.goal===f.goal)&&(!f.city||has(x.a.city,f.city))&&(!f.from||Number(x.a.age)>=Number(f.from))&&(!f.to||Number(x.a.age)<=Number(f.to))&&(!f.q||has(Object.values(x.a).join(' ')+' '+x.note,f.q))).reverse();
}
function inboxCards(){
  return inboxList().map(x=>{const p=x.pid&&person(x.pid),d=dups(x).length||S.people.some(q=>q!==p&&sameContact(q.contact,x.a.contact));
    return `<div class="card"><div class="row"><div><h2 style="margin:0">${esc(x.a.name)}, ${esc(x.a.age)}</h2><div class="m">${esc([x.a.city,x.a.goal].filter(Boolean).join(' · '))}</div></div><select data-ist="${x.id}" aria-label="Статус" style="width:auto">${opt(Object.entries(STATUS),x.status)}</select></div>
    <div class="m">${esc((x.a.liked||x.a.job||'').slice(0,120))}</div>${d?'<p><span class="tag bad">Возможный дубликат: проверь контакт</span></p>':''}<p>${wishRows(x.a)}</p>
    <details data-sec="i${x.id}"${view.openSec?.['i'+x.id]?' open':''}><summary>Все ответы</summary>${answersHtml(x).replace(`<div class="pre">${esc(x.a.contact)}</div>`,()=>`<div class="pre">${link(x.a.contact)}</div>`)}<p class="m">Получено ${ru(x.date)} · ${esc(x.source)}${x.sent?' · отправлено '+esc(x.sent):''}${x.consent?'':' · согласие не отмечено в файле'}</p></details>
    ${x.note?`<p class="pre"><b>Моя заметка:</b> ${esc(x.note)}</p>`:''}
    <p><button class="sm" data-act="inote" data-id="${x.id}">Заметка</button> ${p?`<button class="sm pri" data-act="open" data-id="${p.id}">Открыть карточку</button>`:`<button class="sm pri" data-act="iadd" data-id="${x.id}">В знакомства</button>`} <button class="sm" data-act="idel" data-id="${x.id}">Удалить</button></p></div>`}).join('')
    ||`<p class="m">${S.inbox.length?'По этим фильтрам ничего нет.':'Анкет пока нет. Загрузи CSV из таблицы ответов или подключи Google.'}</p>`;
}
function vInbox(){
  inboxList();const f=view.in,n=S.inbox.filter(x=>x.status==='new').length;
  if(S.sync.client)loadGsi().catch(()=>{});
  return `<h1>Входящие${n?` <span class="tag">новых: ${n}</span>`:''}</h1>
  <p><button class="pri" data-act="icsv">Импорт CSV</button> ${S.sync.client&&S.sync.sheet?'<button class="pri" data-act="isync">Синхронизировать</button>':''} <button data-act="iset">Подключение Google</button> <button data-act="iwish">Что мне подходит</button><input type="file" id="csv" accept=".csv,text/csv" hidden></p>
  <p class="m">Google: <b>${syncState()}</b>${S.sync.last?' · последняя удачная синхронизация '+esc(S.sync.last):''}${S.sync.err?' · '+esc(S.sync.err):''}</p>
  <details class="card"${f.st||f.goal||f.city||f.from||f.to?' open':''}><summary>Фильтры</summary><select data-if="st">${opt([['','Все, кроме архива'],...Object.entries(STATUS)],f.st)}</select><select data-if="goal">${opt([['','Любая цель'],...[...new Set([...GOALS,...S.inbox.map(x=>x.a.goal).filter(Boolean)])].map(g=>[g,g])],f.goal)}</select>
  <input data-if="city" placeholder="Город" value="${esc(f.city)}"><div style="display:flex;gap:8px"><input data-if="from" type="number" min="18" placeholder="Возраст от" value="${esc(f.from)}"><input data-if="to" type="number" min="18" placeholder="до" value="${esc(f.to)}"></div></details>
  <input data-if="q" id="iq" placeholder="Поиск по анкетам" value="${esc(f.q)}"><div id="ilist" style="margin-top:10px">${inboxCards()}</div>`;
}
function inboxBlock(p){
  const x=S.inbox.find(y=>y.pid===p.id);
  return x?`<details class="card"><summary>Анкета из входящих (со слов человека)</summary><p>${wishRows(x.a)}</p>${answersHtml(x)}<p class="m">Получено ${ru(x.date)} · ${esc(x.source)}. Эти слова сами по себе не подтверждают качества.</p></details>`:'';
}
function toPerson(x){
  const same=S.people.find(p=>sameContact(p.contact,x.a.contact));
  const add=sep=>{
    if(same&&!sep){x.pid=same.id}else{
      const a=x.a,q={};if(a.city)q.city=a.city;if(a.job)q.work=a.job;if(a.free)q.hobby=a.free;
      const p={id:uid(),alias:a.name.slice(0,60),age:Number(a.age),met:today(),stage:'Только познакомились',info:'',archived:false,photo:null,ai:'',notes:[],q,qsend:false,sym:[],ratings:{},facts:[],marks:{},ans:{},alarms:[],tests:{},contact:a.contact};
      S.people.push(p);x.pid=p.id}
    x.status='talk';view={tab:'card',id:x.pid}};
  if(same)dialog(`<h2>Похоже, этот человек уже есть</h2><p>Контакт совпадает с карточкой «${esc(same.alias)}». Связать анкету с ней?</p><label class="chk"><input type="checkbox" name="sep">Это другой человек: создать отдельную карточку</label>`,f=>{add(f.elements.sep.checked)},'Продолжить');
  else{add(false);save();render();scrollTo(0,0)}
}
function delItem(x){
  const p=x.pid&&person(x.pid);
  dialog(`<h2>Удалить анкету «${esc(x.a.name)}»?</h2><p>Из приложения удалятся ответы, статус и заметка. Повторный импорт этот ответ не вернёт.</p><p class="m">Останутся: ответ в Google Форме и таблице (удали там вручную), скачанные CSV и резервные копии.</p>
  ${p?'<label class="chk"><input type="checkbox" name="p">Удалить и связанную карточку со всеми записями о нём</label>':''}`,
  f=>{S.gone.push(x.key);S.inbox=S.inbox.filter(y=>y!==x);
    if(p){if(f.elements.p.checked){S.people=S.people.filter(y=>y!==p);S.diary=S.diary.filter(e=>e.pid!==p.id);S.chats=S.chats.filter(c=>c.pid!==p.id);if(S.draft.pid===p.id)S.draft.pid=''}}},'Удалить');
}

document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act]');if(!b)return;
  const a=b.dataset.act,x=S.inbox.find(y=>y.id===b.dataset.id);
  if(a==='icsv')$('#csv').click();
  else if(a==='iset')editSync();
  else if(a==='isync')syncGoogle();
  else if(a==='iwish')editWish();
  else if(a==='inote')dialog(`<h2>Моя заметка</h2><textarea name="t" rows="5">${esc(x.note)}</textarea>`,f=>{x.note=val(f,'t')});
  else if(a==='iadd')toPerson(x);
  else if(a==='idel')delItem(x);
});
document.addEventListener('change',e=>{
  const t=e.target;
  if(t.id==='csv'&&t.files[0]){csvFile(t.files[0]).catch(fail);t.value=''}
  else if(t.dataset.ist){const x=S.inbox.find(y=>y.id===t.dataset.ist);x.status=t.value;save();$('#ilist').innerHTML=inboxCards()}
  else if(t.dataset.if&&t.tagName==='SELECT'){view.in[t.dataset.if]=t.value;$('#ilist').innerHTML=inboxCards()}
});
document.addEventListener('input',e=>{const k=e.target.dataset.if;if(k&&e.target.tagName==='INPUT'){view.in[k]=e.target.value;$('#ilist').innerHTML=inboxCards()}});
