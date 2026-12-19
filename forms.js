'use strict';
/* Анкеты ожиданий (S.my — мои ответы, p.ans — его), сравнение и подборки критериев по этапам.
   Это вопросы для разговора, а не психологические тесты. id вопроса = тема и номер: новые дописывать только в конец темы. */
const FORMS=[
['Деньги и подарки',[
 ['Как вести бюджет в паре?',['Всё общее','Общий счёт на обязательное и личные деньги','Раздельно, расходы делим','Всем управляет один']],
 ['Кто платит на свиданиях в начале?',['В основном мужчина','По очереди','Пополам','Кто пригласил']],
 ['Крупная покупка',['Обсуждаем заранее и решаем вдвоём','Решает тот, кто зарабатывает','Каждый сам из своих']],
 ['Подарки по важным датам',['Важны, стоит готовиться','Приятны, но не обязательны','Лучше вместо них общие траты','Не отмечаю']],
 ['Отношение к кредитам',['Только крупное и с расчётом','Нормальны и для повседневного','Стараюсь не брать совсем']],
 ['Помощь родителям деньгами',['Регулярно, по договорённости в паре','Когда нужно','Каждый своим из личных денег','Не планирую']]]],
['Общение и личное пространство',[
 ['Как часто быть на связи в обычный день?',['Почти весь день','Несколько раз','Достаточно одного разговора','Не обязательно каждый день']],
 ['Пароли и телефон партнёра',['У каждого своё, доступа нет','Пароли знаем, но не читаем','Можно смотреть друг у друга']],
 ['Геолокация',['Не нужна','Включаем по ситуации, для безопасности','Всегда видим друг друга']],
 ['Встречи с друзьями без партнёра',['Нормально и регулярно','Изредка','Лучше только вместе']],
 ['Время наедине с собой',['Нужно каждый день','Несколько раз в неделю','Почти не нужно']],
 ['Фото и рассказы о паре в соцсетях',['Только с согласия обоих','Свободно публикуем','Личное не публикуем']]]],
['Конфликты и поддержка',[
 ['Когда ссоримся',['Обсуждаем сразу','Пауза и разговор в тот же день','Пауза на несколько дней','Лучше замять']],
 ['Кто первым идёт мириться',['Тот, кто задел','Любой, кто готов','Обычно мужчина','Обычно женщина']],
 ['С кем можно обсуждать наши ссоры',['Ни с кем','С одним близким, по договорённости','С психологом','С родными и друзьями свободно']],
 ['Семейный психолог',['Нормально обратиться','Только если всё совсем плохо','Не пойду']],
 ['Когда мне плохо, партнёр',['Сначала выслушивает','Предлагает решение','Даёт побыть одной или одному','Отвлекает и развлекает']],
 ['Повышенный голос в споре',['Недопустим','Бывает, потом обсуждаем','Это нормально']]]],
['Быт и обязанности',[
 ['Домашние дела, когда оба работают',['Делим поровну','Каждый берёт то, что умеет и любит','В основном женщина','В основном мужчина','Наём помощи']],
 ['Готовка',['По очереди','Кто свободнее','В основном женщина','В основном мужчина']],
 ['Порядок дома',['Чисто всегда','Уборка раз в неделю достаточна','Спокойно к беспорядку']],
 ['Где жить вначале',['Отдельно','С его родителями','С моими или её родителями','Как получится по деньгам']],
 ['Гости в доме',['Только по договорённости','Родные могут приходить свободно','Гости редко']],
 ['Домашние животные',['Хочу','Возможно','Не хочу']]]],
['Брак, дети и будущее',[
 ['Брак',['Хочу в ближайшие 1–2 года','Хочу позже','Не обязателен','Не хочу']],
 ['Дети',['Хочу','Возможно позже','Не хочу']],
 ['Когда первый ребёнок',['В первый год брака','Через 2–3 года','Когда будут жильё и доход','Не планирую']],
 ['Жена после рождения ребёнка',['Сама решает, когда работать','Возвращается к работе, заботу делим','Остаётся дома надолго','Решаем вдвоём по ситуации']],
 ['Религия в семье',['Важная часть быта','Личное дело каждого','Без религии']],
 ['Город и переезд',['Остаться в нынешнем городе','Готов(а) к переезду по стране','Готов(а) за границу','Хочу вернуться в родные места']]]],
['Романтика, телесность и согласие',[
 ['Близость до брака',['Нет','Возможно, когда оба готовы','Да, это нормально']],
 ['Знаки внимания',['Нужны часто','Время от времени','Не главное']],
 ['Прикосновения при людях',['Нормально','Только держаться за руки','Не хочу']],
 ['Если партнёр говорит «не хочу»',['Останавливаюсь без уговоров и обид','Обсуждаем и пробуем уговорить','В браке отказывать не стоит']],
 ['Защита и обследования',['Обязательны','По договорённости','Не считаю нужными']],
 ['Откровенные фото',['Нет','Только по явному согласию, с возможностью удалить','Нормально между своими']]]]];
const QS=FORMS.flatMap(([topic,list],t)=>list.map(([q,opts],i)=>({id:'f'+(t+1)+'q'+(i+1),t,topic,q,opts})));
const RES={same:['Совпадает',''],differ:['Есть различия','no'],talk:['Нужно обсудить','no'],conflict:['Противоречит моему обязательному условию','bad'],unknown:['Пока неизвестно','no']};
/* ответ: -1 = «пока не решил(а)»; ok — другие приемлемые варианты */
function compare(id,p){
  const me=S.my[id],he=p.ans?.[id];
  if(me?.a==null||he?.a==null)return 'unknown';
  if(me.a===-1||he.a===-1)return 'talk';
  if(me.a!==he.a&&!me.ok.includes(he.a))return me.must?'conflict':'talk';
  if(he.ok.length&&me.a!==he.a&&!he.ok.includes(me.a))return 'talk';
  return me.a===he.a?'same':'differ';
}
const tally=p=>{const r={same:0,differ:0,talk:0,conflict:0,unknown:0};for(const q of QS)r[compare(q.id,p)]++;return r};
const ansText=(q,x)=>x?.a==null?'—':x.a===-1?'пока не решено':q.opts[x.a];
const answers=(q,sel,none)=>opt([['',none],...q.opts.map((o,i)=>[i,o]),['-1','Пока не решено']],sel);

/* ---------- окно ответов по одной теме: mine — мои, his — записываю за ним, self — он сам ---------- */
function formDialog(t,mode,p){
  const list=QS.filter(q=>q.t===t),mine=mode==='mine',self=mode==='self';
  const saved=q=>(mine?S.my[q.id]:p.ans?.[q.id])||{};
  const cur=q=>!self?saved(q):saved(q).src==='quiz'?{...saved(q),note:''}:{};
  if(self){view={tab:'handover'};render();scrollTo(0,0)}
  dialog(`<h2>${esc(FORMS[t][0])}</h2><p class="m">${mine?'Мои ожидания. «Приемлемо» — другие варианты, с которыми я согласна.':self?'Отвечай о себе и только если хочешь. Любой вопрос можно пропустить. После сохранения верни телефон.':'Только то, что он сам сказал. Свои догадки не записывай.'}</p>
  ${self?'<label class="chk"><input type="checkbox" name="consent">Отвечаю добровольно и согласен, чтобы ответы сохранились</label>':''}
  ${list.map(q=>{const x=cur(q);return `<div class="card"><b>${esc(q.q)}</b><label>${self?'Мой ответ':mine?'Мой ответ':'Его ответ'}</label><select name="a_${q.id}">${answers(q,x.a,'—')}</select>
    <details><summary class="m">Приемлемо, важность${mine?', обязательное':''}</summary>${q.opts.map((o,i)=>`<label class="chk"><input type="checkbox" name="ok_${q.id}" value="${i}"${x.ok?.includes(i)?' checked':''}>${esc(o)}</label>`).join('')}
    <label>Важность темы</label><select name="i_${q.id}">${nums(1,x.imp,'не указана')}</select>${mine?`<label class="chk"><input type="checkbox" name="m_${q.id}"${x.must?' checked':''}>Обязательное условие: другое мне не подходит</label>`:''}
    <label>Заметка</label><textarea name="n_${q.id}" rows="1">${esc(x.note||'')}</textarea></details></div>`}).join('')}
  ${mine?'<div id="why" hidden><label>Причина изменения</label><textarea name="reason"></textarea></div>':''}`,
  f=>{
    if(self&&!f.elements.consent.checked)return 'Без согласия ответы не сохраняются.';
    const next={},changedMust=[];
    for(const q of list){
      const x=cur(q),a=numOrNull(val(f,'a_'+q.id)),ok=[...f.querySelectorAll(`[name=ok_${q.id}]:checked`)].map(e=>Number(e.value)),imp=numOrNull(val(f,'i_'+q.id)),note=val(f,'n_'+q.id),must=mine&&f.elements['m_'+q.id].checked;
      if(mine&&x.must&&(!must||a!==x.a||ok.some(v=>!x.ok.includes(v))))changedMust.push(`«${q.q}» (было: ${ansText(q,x)})`);
      const empty=a==null&&!ok.length&&imp==null&&!note&&!must;
      const changed=a!==(x.a??null)||JSON.stringify(ok)!==JSON.stringify(x.ok||[])||imp!==(x.imp??null)||note!==(x.note||'')||must!==!!x.must;
      if(self&&empty){next[q.id]=saved(q).a!==undefined?saved(q):null;continue}
      next[q.id]=empty?null:{a,ok,imp,note:self?[saved(q).note,note].filter(Boolean).join(' · '):note,...(mine?{must}:{src:!changed&&x.src?x.src:self?'quiz':'told',date:!changed&&x.date?x.date:today()})};
    }
    if(changedMust.length){const r=val(f,'reason');if(!r)return 'Ты меняешь своё обязательное условие. Напиши причину или отмени.';addLog('Ожидания, изменено обязательное условие: '+changedMust.join('; '),r)}
    const store=mine?S.my:(p.ans??={});
    for(const [k,v] of Object.entries(next))if(v)store[k]=v;else delete store[k];
  });
}
function vMy(){
  return `<h1>Мои ожидания</h1><p class="m">Авторские вопросы для разговора, не психологический тест. Ответь до того, как сравнивать кого-то.</p>
  ${FORMS.map(([name,list],t)=>{const l=QS.filter(q=>q.t===t),n=l.filter(q=>S.my[q.id]?.a!=null).length;
    return `<details class="card"><summary>${name} <span class="m">· отвечено ${n} из ${l.length}</span></summary>${l.map(q=>`<div class="m" style="margin:6px 0">${q.q} <b>${esc(ansText(q,S.my[q.id]))}</b>${S.my[q.id]?.must?' <span class="tag">обязательное</span>':''}</div>`).join('')}<button class="pri sm" data-act="qmine" data-id="${t}">Заполнить</button></details>`}).join('')}`;
}
function formsTab(p){
  return `<p class="m">Вопросы для обсуждения, без заявления о психологической проверке. Сравниваются только названные ответы.</p>`+FORMS.map(([name],t)=>{
    const l=QS.filter(q=>q.t===t),res=l.map(q=>compare(q.id,p));
    const sum=Object.keys(RES).map(k=>[k,res.filter(x=>x===k).length]).filter(x=>x[1]).map(([k,n])=>`<span class="tag ${RES[k][1]}">${k==='conflict'?'Противоречит условию':RES[k][0]}: ${n}</span>`).join(' ');
    return `<details class="card" data-sec="q${t}"${view.openSec?.['q'+t]?' open':''}><summary>${name}</summary><p>${sum}</p>${l.map((q,i)=>`<div class="row"><div><b>${q.q}</b><div class="m">Я: ${esc(ansText(q,S.my[q.id]))}<br>Он: ${esc(ansText(q,p.ans?.[q.id]))}${p.ans?.[q.id]?.src?' ('+SRCS[p.ans[q.id].src].toLowerCase()+', '+ru(p.ans[q.id].date)+')':''}${p.ans?.[q.id]?.note?'<br>'+esc(p.ans[q.id].note):''}</div><span class="tag ${RES[res[i]][1]}">${RES[res[i]][0]}</span></div></div>`).join('')}
    <p><button class="sm" data-act="qhis" data-id="${t}">Записать его ответы</button> <button class="sm" data-act="qself" data-id="${t}">Пусть ответит сам</button></p></details>`}).join('')
    +'<p><button class="sm" data-act="tab" data-id="my">Мои ожидания</button></p>';
}

/* ---------- итоговый обзор на карточке ---------- */
function overview(p){
  const s=match(p),m=musts(p),r=tally(p),obs=allCrit().reduce((n,c)=>n+obsAll(p,c.id).length,0),bad=QS.filter(q=>compare(q.id,p)==='conflict');
  const talk=QS.filter(q=>compare(q.id,p)==='talk').slice(0,5);
  return card('Итоговый обзор',`<div class="row"><div>Мои приоритеты</div><div>${pc(s.pct)} · ${s.n} из ${s.all}</div></div>
  <div class="row"><div>Обязательные критерии</div><div>не выполнено ${m.bad.length}, частично ${m.part.length}, выяснить ${m.unknown.length}</div></div>
  <div class="row"><div>Поступки и наблюдения</div><div>по критериям ${obs}, в истории ${p.facts.length}, тревожных ${(p.alarms||[]).length}</div></div>
  <div class="row"><div>Проговорённые ожидания</div><div>совпадает ${r.same}, различия ${r.differ}, обсудить ${r.talk}, неизвестно ${r.unknown}</div></div>
  ${bad.length?`<p><span class="tag bad">Противоречит моему обязательному условию: ${bad.length}</span> ${bad.map(q=>esc(q.q)).join('; ')}</p>`:''}
  ${talk.length?`<details><summary>Что обсудить</summary><ul>${talk.map(q=>`<li>${esc(q.q)}</li>`).join('')}</ul></details>`:''}`);
}

/* ---------- подборки по этапам ---------- */
const stageOf=p=>['Отношения','Пауза'].includes(p.stage)?3:['Встречаемся иногда','Свидания'].includes(p.stage)?2:1;
function batch(p){
  const mode=view.mode??stageOf(p);
  const pool=allCrit().filter(c=>c.on&&(c.stage===mode||c.own)&&mark(p,c.id).v==null);
  /* сначала обязательные и важные, остальные по очереди из разных разделов */
  const seen={},turn=new Map(pool.map(c=>[c.id,seen[c.sec]=(seen[c.sec]??-1)+1]));
  pool.sort((a,b)=>(b.must-a.must)||((b.w??0)-(a.w??0))||(turn.get(a.id)-turn.get(b.id)));
  const from=pool.length?Math.min((view.skip||0)%Math.ceil(pool.length/7)*7,Math.max(0,pool.length-7)):0;
  return `<select id="bmode" aria-label="Режим">${opt(STAGE.map((t,i)=>[i+1,t]),mode)}</select><p class="m">Наблюдай в обычной жизни и спрашивай прямо. Без провокаций и скрытых проверок: если ситуации ещё не было, оставь «Пока не знаю».</p>
  <div class="card">${pool.slice(from,from+7).map(c=>markRow(p,c)+(c.q?`<div class="m">Можно спросить: ${esc(c.q)}</div>`:'')).join('')||'<p class="m">На этом этапе всё оценено.</p>'}</div>
  <p class="m">Не оценено на этом этапе: ${pool.length}</p>${pool.length>7?'<p><button data-act="bskip">Другая подборка</button></p>':''}`;
}
function critView(p){
  const all=view.list==='all';
  return `<div class="chips"><button data-act="blist" data-id="batch" class="${all?'':'on'}">Подборка</button><button data-act="blist" data-id="all" class="${all?'on':''}">Весь список</button></div>`+(all?critTab(p):batch(p));
}

document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act]');if(!b)return;
  const a=b.dataset.act,id=b.dataset.id,p=person(view.id);
  if(a==='qmine')formDialog(Number(id),'mine');
  else if(a==='qhis'){(view.openSec??={})['q'+id]=true;formDialog(Number(id),'his',p)}
  else if(a==='qself')formDialog(Number(id),'self',p);
  else if(a==='qback'){if(cryptoKey){flush();saving.then(()=>location.reload())}else{view={tab:'home'};render()}}
  else if(a==='blist'){view.list=id;keep()}
  else if(a==='bskip'){view.skip=(view.skip||0)+1;keep()}
});
document.addEventListener('change',e=>{if(e.target.id==='bmode'){view.mode=Number(e.target.value);view.skip=0;keep()}});
