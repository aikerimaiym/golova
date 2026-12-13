'use strict';
/* Дневник: запись, лента, календарь, поиск, фото, голос, отмена удаления. */
const TYPES=['Свидание','Переписка','Звонок','Мысли','Другое'];
const EMO=['радость','спокойствие','интерес','волнение','тревога','обида','разочарование','злость','грусть','нежность'];
const MOOD=[['before','Настроение до'],['during','Во время'],['after','После'],['comfort','Комфорт'],['trust','Доверие'],['involve','Вовлечённость']];
const about=e=>e.pid?(person(e.pid)?.alias??'без карточки'):'О себе';
const fail=e=>alert(e.message||'Что-то пошло не так.');

/* ---------- вложения: IndexedDB, при включённом PIN зашифрованы ---------- */
let dbp;
const db=()=>dbp??=new Promise((ok,no)=>{const r=indexedDB.open('golova',1);r.onupgradeneeded=()=>r.result.createObjectStore('att',{keyPath:'id'});r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const tx=async(mode,fn)=>{const d=await db();return new Promise((ok,no)=>{const t=d.transaction('att',mode),r=fn(t.objectStore('att'));t.oncomplete=()=>ok(r?.result);t.onerror=()=>no(t.error)})};
async function seal(id,type,buf,key=cryptoKey){
  if(!key)return {id,type,data:buf};
  const iv=crypto.getRandomValues(new Uint8Array(12));
  return {id,type,iv,data:await crypto.subtle.encrypt({name:'AES-GCM',iv},key,buf)};
}
const openRec=(r,key=cryptoKey)=>r.iv?crypto.subtle.decrypt({name:'AES-GCM',iv:r.iv},key,r.data):Promise.resolve(r.data);
async function getAtt(id){const r=await tx('readonly',s=>s.get(id));return r?{type:r.type,buf:await openRec(r)}:null}
async function putAtt(id,type,buf){const rec=await seal(id,type,buf);await tx('readwrite',s=>s.put(rec))}
async function shrink(file){
  const img=await createImageBitmap(file),k=Math.min(1,1600/Math.max(img.width,img.height));
  const c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);
  c.getContext('2d').drawImage(img,0,0,c.width,c.height);
  return new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(new Error('Не удалось обработать фото.')),'image/jpeg',.85));
}
async function addAtt(file,kind='image'){
  const blob=kind==='image'?await shrink(file):file,id=uid();
  await putAtt(id,blob.type,await blob.arrayBuffer());
  return {id,kind,name:file.name||kind};
}
const urls=new Map();
async function attUrl(id){
  if(!urls.has(id)){const a=await getAtt(id);if(!a)return '';urls.set(id,URL.createObjectURL(new Blob([a.buf],{type:a.type})))}
  return urls.get(id);
}
function showAtts(){document.querySelectorAll('[data-att]:not([src])').forEach(el=>attUrl(el.dataset.att).then(u=>{if(u)el.src=u}).catch(()=>{}))}
const usedAtts=()=>new Set([...S.diary.flatMap(e=>e.att.map(a=>a.id)),...S.people.map(p=>p.photo).filter(Boolean),...S.draft.att.map(a=>a.id),...S.people.flatMap(p=>(p.notes||[]).flatMap(n=>n.att.map(a=>a.id)))]);
/* файлы удалённых записей стираются при следующем запуске, чтобы «Отменить» работало */
async function dropOrphans(){const keys=await tx('readonly',s=>s.getAllKeys()),used=usedAtts();for(const k of keys)if(!used.has(k))await tx('readwrite',s=>s.delete(k))}
/* шифрует то, что ещё лежит открытым; ключ данных к этому моменту уже сохранён */
async function sealPlain(){
  if(!cryptoKey)return;
  const next=[];for(const r of await tx('readonly',s=>s.getAll()))if(!r.iv)next.push(await seal(r.id,r.type,r.data));
  if(next.length)await tx('readwrite',s=>{for(const r of next)s.put(r)});
}

/* ---------- отмена ---------- */
let undoState=null,toastTimer;
function undoable(text,restore){
  undoState=restore;
  let t=$('#toast');if(!t){t=document.createElement('div');t.id='toast';document.body.append(t)}
  t.innerHTML=`<span>${esc(text)}</span><button data-act="undo">Отменить</button>`;t.hidden=false;
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>{t.hidden=true;undoState=null},8000);
}

/* ---------- экран записи ---------- */
let extra=null,extraOpen=false;
function vDiary(){
  const who=[['','О себе / общее'],...alive().map(p=>[p.id,p.alias])];
  const x=extra||{};
  return `<h1>Запись</h1><div class="card"><select id="dpid">${opt(who,S.draft.pid)}</select>
  <textarea id="dtext" rows="8" style="margin-top:8px" placeholder="Расскажи как было. Можно без порядка.">${esc(S.draft.text)}</textarea>
  <p><button class="pri record" data-act="dictate">${rec.sr?'■ Остановить диктовку':'🎙 Надиктовать'}</button></p>
  <div class="row"><select id="lang" style="width:auto">${opt([['ru-RU','Русский'],['kk-KZ','Қазақша']],view.lang||'ru-RU')}</select><div><button class="sm" data-act="voice">${rec.mr?'■ Стоп':'Записать голос'}</button> <label class="sm" style="display:inline"><input type="file" id="dfile" accept="image/*" multiple hidden><button class="sm" data-act="attach">Фото / скриншот</button></label></div></div>
  <div class="thumbs">${S.draft.att.map(a=>`<div>${a.kind==='image'?`<img data-att="${a.id}" alt="">`:`<audio controls data-att="${a.id}"></audio>`}<br><button class="sm" data-act="dropAtt" data-id="${a.id}">Убрать</button></div>`).join('')}</div>
  <details id="extra"${extraOpen?' open':''}><summary class="m">Подробности (необязательно)</summary>
  <label>Что это было</label><select id="x_type">${opt([['','—'],...TYPES.map(t=>[t,t])],x.type)}</select>
  <label>Дата</label><input type="date" id="x_date" max="9999-12-31" value="${x.date||today()}">
  <label>Где</label><input id="x_place" value="${esc(x.place||'')}">
  <label>Расходы на встрече, ₸</label><input type="number" min="0" id="x_spent" value="${x.spent??''}">
  <label>Кто проявил инициативу</label><select id="x_init">${opt([['','—'],['он','Он'],['я','Я'],['оба','Оба']],x.init)}</select>
  <label>Что я чувствовала</label>${chips(EMO.map(t=>[t,t]),x.emotions||[],'emo')}
  ${MOOD.map(([k,t])=>`<label>${t} (0–10)</label><select id="m_${k}">${nums(0,x.mood?.[k],'не отмечать')}</select>`).join('')}</details>
  <div class="act"><button data-act="addPerson">+ Новый человек</button><button class="pri" data-act="saveEntry">Сохранить</button></div>
  <p class="m">Черновик текста сохраняется сам. Диктовка в Chrome отправляет звук на серверы Google. Смешанную русско-казахскую речь распознаёт неточно: проверь текст. «Записать голос» сохраняет только звук, на устройстве.</p></div>
  ${feed()}`;
}
function readExtra(){
  if(!$('#x_type'))return extra||{};
  const g=i=>$('#'+i).value,mood={};for(const [k] of MOOD)if(g('m_'+k)!=='')mood[k]=Number(g('m_'+k));
  const spent=g('x_spent');
  extraOpen=$('#extra').open;
  return extra={type:g('x_type'),date:g('x_date'),place:g('x_place'),spent:spent===''?null:Math.max(0,Number(spent)||0),init:g('x_init'),emotions:extra?.emotions||[],mood};
}
function feed(){
  const who=view.filter||'',q=(view.search||'').toLowerCase(),emo=view.emo||'',type=view.type||'';
  const list=[...S.diary].sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time)).filter(e=>
    (!who||(who==='me'?!e.pid:e.pid===who))&&(!emo||e.emotions.includes(emo))&&(!type||e.type===type)&&(!view.day||e.date===view.day)&&
    (!q||[e.text,e.edit,e.place,...e.later.map(l=>l.text)].join(' ').toLowerCase().includes(q)));
  const days={};for(const e of S.diary)days[e.date]=Math.min(1,(days[e.date]||0)+.34);
  return `<h2>Дневник</h2><input id="dsearch" placeholder="Поиск по записям" value="${esc(view.search||'')}">
  <div class="row"><select id="f_who">${opt([['','Все'],['me','О себе'],...S.people.map(p=>[p.id,p.alias])],who)}</select><select id="f_type">${opt([['','Все события'],...TYPES.map(t=>[t,t])],type)}</select><select id="f_emo">${opt([['','Все эмоции'],...EMO.map(t=>[t,t])],emo)}</select></div>
  <details class="card"${view.cal?' open':''} id="dcal"><summary>Календарь</summary>${calendar(view.month??today().slice(0,7),days,{},'pickDay')}</details>
  ${view.day?`<p><button class="sm" data-act="pickDay" data-id="">Показаны записи за ${ru(view.day)} — сбросить</button></p>`:''}
  <div id="feed">${list.map(entryCard).join('')||'<p class="m">Записей нет.</p>'}</div>`;
}
function entryCard(e){
  const meta=[ru(e.date),e.time,about(e),e.type,e.place,e.spent!=null?e.spent+' ₸':'',e.init?'инициатива: '+e.init:''].filter(Boolean).map(esc).join(' · ');
  return `<div class="card"><div class="m">${meta}</div><div class="pre">${esc(e.edit||e.text)}</div>
  ${e.edit?`<details><summary class="m">Оригинал</summary><p class="pre">${esc(e.text)}</p></details>`:''}
  ${e.later.map(l=>`<p class="pre"><span class="m">Позже, ${ru(l.date)}:</span> ${esc(l.text)}</p>`).join('')}
  ${e.emotions.length||Object.keys(e.mood).length?`<div class="m">${esc([...e.emotions,...MOOD.filter(([k])=>e.mood[k]!=null).map(([k,t])=>t.toLowerCase()+' '+e.mood[k])].join(' · '))}</div>`:''}
  <div class="thumbs">${e.att.map(a=>a.kind==='image'?`<img data-att="${a.id}" data-act="zoom" data-id="${a.id}" alt="">`:`<audio controls data-att="${a.id}"></audio>`).join('')}</div>
  ${(l=>l.length?`<div class="m">Изменила оценки: ${l.map(esc).join('; ')}</div>`:'')(S.people.flatMap(p=>S.criteria.flatMap(c=>rating(p,c).history.filter(h=>h.entry===e.id).map(h=>`${p.alias} · ${c.name}: ${h.from??'—'} → ${h.to??'—'}`))))}
  ${e.ai?`<details><summary>Разбор Claude</summary><p class="pre">${esc(e.ai)}</p></details>`:''}
  ${e.att.length?`<details><summary class="m">Удалить вложения</summary>${e.att.map((a,i)=>`<button class="sm" data-act="dropAtt" data-id="${a.id}">${a.kind==='image'?'Фото':'Голос'} ${i+1}</button> `).join('')}</details>`:''}
  <div class="act" style="flex-wrap:wrap"><button class="sm" data-act="delEntry" data-id="${e.id}">Удалить</button><button class="sm" data-act="editEntry" data-id="${e.id}">Править</button><button class="sm" data-act="later" data-id="${e.id}">Дополнить</button><button class="sm" data-act="analyze" data-id="${e.id}">Выгрузить</button><button class="sm" data-act="pasteEntry" data-id="${e.id}">Вставить ответ</button></div></div>`;
}
function askText(id){
  const e=S.diary.find(x=>x.id===id),line=x=>`${ru(x.date)} ${x.time}: ${x.edit||x.text}${x.later.map(l=>' | позже: '+l.text).join('')}`;
  const before=S.diary.filter(x=>x!==e&&x.pid===e.pid).slice(-5);
  return `Выгружаю. О ком: ${about(e)}.\nДай честную оценку, отдели факты от моих чувств и догадок, не соглашайся автоматически, задай 2–3 вопроса.\n\n${line(e)}`+(before.length?`\n\nПрошлые записи:\n${before.map(line).join('\n')}`:'');
}
function copyBox(t){dialog(`<h2>Для разбора в чате</h2><p class="m">Вставив это в чат, ты отправишь текст в Claude.</p><textarea name="t" rows="10" readonly>${esc(t)}</textarea>`,f=>{f.elements.t.select();if(navigator.clipboard)navigator.clipboard.writeText(t).catch(()=>document.execCommand('copy'));else document.execCommand('copy')},'Скопировать')}

/* ---------- голос ---------- */
const rec={sr:null,mr:null,busy:0};
function setText(t){Object.assign(S.draft,{pid:$('#dpid')?.value??S.draft.pid,text:t});const el=$('#dtext');if(el)el.value=t;dirty=true;flush()}
function redrawDiary(){const y=scrollY;render();scrollTo(0,y)}
function dictate(){
  if(rec.sr){rec.sr.stop();return}
  const R=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!R)return alert('Этот браузер не умеет диктовку. Используй микрофон на клавиатуре.');
  const sr=new R();sr.lang=$('#lang').value;view.lang=sr.lang;sr.continuous=true;sr.interimResults=false;
  sr.onresult=ev=>{let add='';for(let i=ev.resultIndex;i<ev.results.length;i++)if(ev.results[i].isFinal)add+=ev.results[i][0].transcript;
    if(add)setText((S.draft.text?S.draft.text.trimEnd()+' ':'')+add.trim())};
  sr.onerror=ev=>{if(ev.error!=='no-speech'&&ev.error!=='aborted')alert('Диктовка остановилась: '+ev.error)};
  sr.onend=()=>{rec.sr=null;if(view.tab==='diary'&&!locked)redrawDiary()};
  rec.sr=sr;sr.start();redrawDiary();
}
async function voice(){
  if(rec.mr){rec.mr.stop();return}
  const stream=await navigator.mediaDevices.getUserMedia({audio:true});
  const mr=new MediaRecorder(stream),parts=[];
  mr.ondataavailable=ev=>parts.push(ev.data);
  mr.onstop=async()=>{stream.getTracks().forEach(t=>t.stop());rec.mr=null;
    rec.busy++;try{S.draft.att.push(await addAtt(new Blob(parts,{type:mr.mimeType}),'audio'));save()}catch(e){fail(e)}rec.busy--;
    if(view.tab==='diary')redrawDiary()};
  rec.mr=mr;mr.start();redrawDiary();
}
function saveEntry(){
  const x=readExtra(),t=($('#dtext')?.value??S.draft.text).trim();
  if(rec.mr||rec.sr)return alert('Сначала останови запись.');
  if(rec.busy)return alert('Подожди: вложение ещё обрабатывается.');
  if(!t&&!S.draft.att.length)return;
  const n=new Date(),pid=S.draft.pid&&person(S.draft.pid)?S.draft.pid:null;
  S.diary.push({id:uid(),date:/^\d{4}-\d\d-\d\d$/.test(x.date)?x.date:today(),time:String(n.getHours()).padStart(2,'0')+':'+String(n.getMinutes()).padStart(2,'0'),pid,text:t,edit:'',later:[],
    type:x.type||'',place:x.place||'',spent:x.spent??null,init:x.init||'',emotions:x.emotions||[],mood:x.mood||{},ai:'',att:S.draft.att});
  S.draft={pid:'',text:'',att:[]};extra=null;extraOpen=false;$('#main').innerHTML='';save();render();
}

document.addEventListener('click',ev=>{
  const b=ev.target.closest('[data-act]');if(!b)return;
  const a=b.dataset.act,id=b.dataset.id,e=S.diary.find(x=>x.id===id);
  if(a==='saveEntry')saveEntry();
  else if(a==='dictate'){ev.preventDefault();dictate()}
  else if(a==='voice')voice().catch(()=>alert('Нет доступа к микрофону.'));
  else if(a==='attach'){ev.preventDefault();readExtra();$('#dfile').click()}
  else if(a==='emo'){const x=readExtra();x.emotions=x.emotions||[];x.emotions=x.emotions.includes(id)?x.emotions.filter(v=>v!==id):[...x.emotions,id];extra=x;b.classList.toggle('on')}
  else if(a==='delEntry'){undoable('Запись удалена',()=>S.diary.push(e));S.diary=S.diary.filter(x=>x.id!==id);save();redrawDiary()}
  else if(a==='undo'&&undoState){undoState();undoState=null;$('#toast').hidden=true;save();render()}
  else if(a==='editEntry')dialog(`<h2>Правка</h2><p class="m">Оригинал сохранится без изменений.</p><textarea name="t" rows="8">${esc(e.edit||e.text)}</textarea>`,f=>{const t=val(f,'t');e.edit=t===e.text?'':t});
  else if(a==='later')dialog('<h2>Позднее наблюдение</h2><textarea name="t" rows="5" required></textarea>',f=>{if(!val(f,'t'))return 'Напиши что-нибудь.';e.later.push({date:today(),text:val(f,'t')})});
  else if(a==='dropAtt'){const owner=[S.draft,...S.diary].find(x=>x.att.some(f=>f.id===id)),f=owner.att.find(f=>f.id===id);undoable('Вложение удалено',()=>owner.att.push(f));owner.att=owner.att.filter(x=>x!==f);save();redrawDiary()}
  else if(a==='zoom')attUrl(id).then(u=>dialog(`<img src="${u}" style="max-width:100%;border-radius:10px" alt="">`,()=>{},'Закрыть'));
  else if(a==='pickDay'){view.day=id;view.cal=!!id;redrawDiary()}
});
document.addEventListener('change',ev=>{
  const t=ev.target;
  if(t.id==='f_who'){view.filter=t.value;redrawDiary()}
  else if(t.id==='f_type'){view.type=t.value;redrawDiary()}
  else if(t.id==='f_emo'){view.emo=t.value;redrawDiary()}
  else if(t.id==='lang')view.lang=t.value;
  else if(t.id==='dfile'){rec.busy++;Promise.all([...t.files].map(f=>addAtt(f))).then(list=>{S.draft.att.push(...list);save();rec.busy--;if(view.tab==='diary')redrawDiary()},e=>{rec.busy--;fail(e)})}
});
document.addEventListener('input',ev=>{
  if(ev.target.id!=='dsearch')return;
  view.search=ev.target.value;const at=ev.target.selectionStart;redrawDiary();const el=$('#dsearch');el.focus();el.setSelectionRange(at,at);
});
