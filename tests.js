'use strict';
/* Психологические опросники. Отдельно от совпадения с критериями: ни в проценты, ни в выводы не входят.
   IPIP-50: пункты и ключ с ipip.ori.org (public domain), проверено 19.12.2026. ECR-R не встроен: разрешение не подтверждено. */
const IPIP=`Am the life of the party.|Feel little concern for others.|Am always prepared.|Get stressed out easily.|Have a rich vocabulary.|Don't talk a lot.|Am interested in people.|Leave my belongings around.|Am relaxed most of the time.|Have difficulty understanding abstract ideas.|Feel comfortable around people.|Insult people.|Pay attention to details.|Worry about things.|Have a vivid imagination.|Keep in the background.|Sympathize with others' feelings.|Make a mess of things.|Seldom feel blue.|Am not interested in abstract ideas.|Start conversations.|Am not interested in other people's problems.|Get chores done right away.|Am easily disturbed.|Have excellent ideas.|Have little to say.|Have a soft heart.|Often forget to put things back in their proper place.|Get upset easily.|Do not have a good imagination.|Talk to a lot of different people at parties.|Am not really interested in others.|Like order.|Change my mood a lot.|Am quick to understand things.|Don't like to draw attention to myself.|Take time out for others.|Shirk my duties.|Have frequent mood swings.|Use difficult words.|Don't mind being the center of attention.|Feel others' emotions.|Follow a schedule.|Get irritated easily.|Spend time reflecting on things.|Am quiet around strangers.|Make people feel at ease.|Am exacting in my work.|Often feel blue.|Am full of ideas.`.split('|');
const REVERSED=new Set([2,4,6,8,10,12,14,16,18,20,22,24,26,28,29,30,32,34,36,38,39,44,46,49]);
const SCALES=[['Экстраверсия','насколько человек разговорчив и активен в общении'],['Доброжелательность','внимание к чувствам и интересам других'],['Добросовестность','порядок, подготовленность, выполнение дел'],['Эмоциональная стабильность','выше балл — реже тревога и перепады настроения'],['Интеллект и воображение','интерес к идеям, воображение']];
const CHOICE=['Very inaccurate','Moderately inaccurate','Neither','Moderately accurate','Very accurate'];
const scoreIpip=a=>SCALES.map((_,f)=>a.reduce((s,v,i)=>i%5===f?s+(REVERSED.has(i+1)?6-v:v):s,0));
const done=t=>t&&t.a.length===50&&t.a.every(v=>v>=1&&v<=5);
const results=t=>done(t)?scoreIpip(t.a).map((v,i)=>`<div class="row"><div><b>${SCALES[i][0]}</b><div class="m">${SCALES[i][1]}</div></div><div>${v} <span class="m">из 10–50</span></div></div>`).join('')+`<p class="m">Пройдено ${ru(t.date)}, ${t.lang}. Это сумма ответов о себе, не норма и не диагноз.</p>`:'';
const ABOUT=`<p class="m">IPIP Big-Five Factor Markers, 50 утверждений (Goldberg, 1992). Public domain. Английский оригинал, шкала из 5 ответов. <a href="https://ipip.ori.org/new_ipip-50-item-scale.htm" target="_blank" rel="noopener">Источник</a></p>
<p class="m">Проверенной русской адаптации именно этих 50 пунктов найти не удалось. На сайте IPIP есть <a href="https://ipip.ori.org/Russian50-itemBigFiveFactorMarkers.htm" target="_blank" rel="noopener">непроверенный русский перевод</a>: им можно пользоваться как словарём.</p>`;
const ECR=card('ECR-R: опыт близких отношений',`<p class="m">36 утверждений, Fraley, Waller, Brennan (2000): шкалы тревожности и избегания. Теста здесь нет: разрешение на воспроизведение пунктов не подтверждено, а русский текст с проверенным источником и разрешением не найден. <a href="https://labs.psychology.illinois.edu/~rcfraley/measures/ecrritems.htm" target="_blank" rel="noopener">Страница автора</a></p>`);

function testDialog(p){
  const him=!!p;
  if(him){view={tab:'handover'};render();scrollTo(0,0)}
  const old=him?null:S.tests.ipip;
  dialog(`<h2>IPIP-50</h2><p class="m">${him?'Отвечай о себе и только если хочешь. После окна верни телефон.':'Отвечай о себе.'} Оцени, насколько каждое утверждение описывает тебя сейчас. Нужны все 50 ответов.</p>
  ${him?'<label class="chk"><input type="checkbox" name="consent">Прохожу добровольно и согласен поделиться результатом</label>':''}
  ${IPIP.map((t,i)=>`<label>${i+1}. ${esc(t)}</label><select name="q${i}">${opt([['','—'],...CHOICE.map((c,n)=>[n+1,c])],old?.a[i])}</select>`).join('')}`,
  f=>{
    if(him&&!f.elements.consent.checked)return 'Без согласия результат не сохраняется.';
    const a=IPIP.map((_,i)=>numOrNull(val(f,'q'+i))),miss=a.findIndex(v=>v==null);
    if(miss>=0)return `Не отвечено: ${a.filter(v=>v==null).length}. Первый пропуск — № ${miss+1}.`;
    const t={date:today(),lang:'английский оригинал',a};
    if(him)(p.tests??={}).ipip=t;else S.tests.ipip=t;
  });
}
function vTests(){
  return `<h1>Опросники</h1><p class="m">По желанию, для более близкого знакомства. Результат показывается отдельно и не входит в совпадение.</p>
  ${card('Big Five: мои ответы',ABOUT+results(S.tests.ipip)+`<p><button class="pri" data-act="tmine">${done(S.tests.ipip)?'Пройти заново':'Пройти'}</button></p>`)}${ECR}`;
}
function testsTab(p){
  const t=p.tests?.ipip;
  return card('Big Five: его ответы о себе',ABOUT+(results(t)||'<p class="m">Он не проходил. Заполнять за него по переписке и впечатлениям нельзя.</p>')
    +`<p><button class="sm" data-act="thim">Пусть пройдёт сам</button> ${t?'<button class="sm" data-act="tdel">Удалить его результат</button>':''}</p>`)+(done(S.tests.ipip)?card('Мой результат',results(S.tests.ipip)):'')+ECR;
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act]');if(!b)return;
  const a=b.dataset.act,p=person(view.id);
  if(a==='tmine')testDialog();
  else if(a==='thim')testDialog(p);
  else if(a==='tdel')sure('Удалить его результат опросника?',()=>{delete p.tests.ipip});
});
