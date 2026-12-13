'use strict';
/* Черновик, блокировка, PIN, копии, удаление и запуск. Подключается последним. */
let draftTimer,hiddenAt=0,picking=false;
document.addEventListener('click',e=>{if(e.target.matches('input[type=file]'))picking=true},true);
function flush(){clearTimeout(draftTimer);if(dirty){dirty=false;save()}}
const relock=()=>rec.busy?setTimeout(relock,500):saving.then(()=>location.reload());
document.addEventListener('input',e=>{if(e.target.id==='dtext'||e.target.id==='dpid'){Object.assign(S.draft,{pid:$('#dpid').value,text:$('#dtext').value});dirty=true;clearTimeout(draftTimer);draftTimer=setTimeout(flush,500)}});
document.addEventListener('submit',e=>{if(e.target.id!=='unlock')return;e.preventDefault();const m=$('#lockerr');m.textContent='Открываю…';
  unlock(e.target.elements.pin.value).then(()=>{view={tab:'home'};render();sealPlain().then(dropOrphans).catch(()=>{})},()=>{m.textContent='Неверный PIN.'})});
/* свернула приложение дольше чем на минуту — снова спросить PIN; открытое окно и идущую запись не обрываем */
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){hiddenAt=Date.now();flush()}
  else if(cryptoKey&&Date.now()-hiddenAt>60000&&!rec.mr){
    const away=Date.now()-hiddenAt;if(picking&&away<300000){picking=false;return}
    if($('#dlg').open&&away<300000)$('#dlg').addEventListener('close',relock,{once:true});else relock()}});
window.addEventListener('storage',e=>{if(e.key===KEY){stale=true;location.reload()}});

const toB64=buf=>b64(buf);
async function exportAll(){
  const atts=[];for(const id of usedAtts()){const a=await getAtt(id);if(a)atts.push({id,type:a.type,data:toB64(a.buf)})}
  const copy={...S,atts};
  const u=URL.createObjectURL(new Blob([JSON.stringify(copy)],{type:'application/json'})),l=document.createElement('a');
  l.href=u;l.download=`ясная-голова-копия-${today()}.json`;l.click();setTimeout(()=>URL.revokeObjectURL(u),1000);
}
async function importAll(file){
  let raw;try{raw=JSON.parse(await file.text())}catch(e){raw=null}
  const d=raw&&clean(raw);
  if(!d)return alert('Это не копия приложения или файл повреждён.');
  dialog('<h2>Заменить всё данными из копии?</h2><p class="m">Текущие записи на этом устройстве пропадут.</p>',()=>{
    S=d;
    (async()=>{for(const a of Array.isArray(raw.atts)?raw.atts:[])if(/^[a-z0-9]{1,40}$/i.test(a.id)&&typeof a.type==='string')await putAtt(a.id,a.type,unb64(a.data).buffer);urls.clear();await save();render()})().catch(fail)},'Заменить');
}
function setPin(){
  dialog('<h2>PIN для входа</h2><p class="m">Не меньше 6 цифр или знаков. Если забудешь, записи не восстановить.</p><label>PIN</label><input type="password" name="a" autocomplete="off"><label>Ещё раз</label><input type="password" name="b" autocomplete="off">',f=>{
    const x=f.elements.a.value;if(x.length<6)return 'Слишком короткий.';if(x!==f.elements.b.value)return 'Не совпадает.';
    const sl=crypto.getRandomValues(new Uint8Array(16));
    (async()=>{const kek=await derive(x,sl),dek=cryptoKey||await crypto.subtle.generateKey({name:'AES-GCM',length:256},true,['encrypt','decrypt']);
      const iv=crypto.getRandomValues(new Uint8Array(12)),sealed=await crypto.subtle.encrypt({name:'AES-GCM',iv},kek,await crypto.subtle.exportKey('raw',dek));
      await saving;cryptoKey=dek;salt=sl;wrap={wiv:b64(iv),dek:b64(sealed)};localStorage.removeItem(KEY+'.bad');await save();await sealPlain();render();alert('PIN включён.')})().catch(e=>alert('PIN не включён: '+e.message))});
}
async function wipeAll(){
  locked=false;broken=false;cryptoKey=null;wrap=null;S=blank();extra=null;urls.clear();
  localStorage.removeItem(KEY+'.bad');await tx('readwrite',s=>s.clear());await save();view={tab:'home'};render();
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act]');if(!b)return;
  const a=b.dataset.act;
  if(a==='pin')setPin();
  else if(a==='export')exportAll().catch(fail);
  else if(a==='wipe')sure('Удалить всё: записи, карточки, фото, правила?',()=>{wipeAll().catch(fail)});
  else if(a==='forgot')sure('Без PIN записи не открыть. Удалить всё и начать заново?',()=>{wipeAll().catch(fail)});
});
document.addEventListener('change',e=>{if(e.target.id==='file'&&e.target.files[0]){importAll(e.target.files[0]).catch(fail);e.target.value=''}});
if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js').catch(()=>{});
view={tab:'home'};
render();
if(broken)alert('Сохранённые данные не прочитались. Ничего не удаляю: не вноси новое и напиши Claude.');
else if(!locked)dropOrphans().catch(()=>{});
