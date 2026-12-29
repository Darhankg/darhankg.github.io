import {initializeApp} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-app.js";
import {getAuth,onAuthStateChanged} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js";
import {getDatabase,ref,onValue,onDisconnect,update,remove,runTransaction,push,query,limitToLast,serverTimestamp} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-database.js";

// История обновлений: новая версия всегда сверху
const HISTORY=[
 ['1.1','• Общий чат\n• Сообщения от админа\n• Метки для гостей без ника\n• Ник больше не пропадает после админки'],
 ['1.0','• Запуск сайта с котом Жориком\n• Вступительный тест и ЕГЭ Жорика 3000\n• Замочек на ЕГЭ\n• Ники и смена ника\n• Бан из админки\n• Фильтр плохих слов\n• Видно, кто в сети']
];

const app=initializeApp({
  apiKey:"AIzaSyCp_zGkwGkVEIopKGK-yV0HDoKIQLcVLHY",
  authDomain:"zhorik-school.firebaseapp.com",
  databaseURL:"https://zhorik-school-default-rtdb.firebaseio.com",
  projectId:"zhorik-school",
  appId:"1:406785385341:web:e48fa5e7c2cc34e7846214"
});
const db=getDatabase(app);
const auth=getAuth(app);
const read=k=>{try{return localStorage.getItem(k)||'';}catch(e){return '';}};
const write=(k,v)=>{try{localStorage.setItem(k,v);}catch(e){}};
const saved=()=>read('zhorik-nick');
const store=n=>write('zhorik-nick',n);

// Фильтр плохих слов
const BAD=/п[ие]д[оа]?р|ху[йеяё]|пизд|бля|[её]бан|сука|муд[ао]к|шлюх|залуп|г[ао]ндон/;
const bad=s=>BAD.test(String(s).toLowerCase().replace(/[^а-яё]/g,''));
const wrong=n=>n.length>20||/[.#$\[\]\/]/.test(n)||bad(n);
document.addEventListener('click',e=>{
  if(!e.target.closest('button'))return;
  if([...document.querySelectorAll('input[maxlength]')].some(i=>bad(i.value))){
    e.stopImmediatePropagation();
    alert('Мяу! Такие слова нельзя 🐾');
  }
},true);
if(bad(saved()))store('');

// Метка гостя и устройство
function tag(uid){
  let n=0;
  for(const c of uid)n=(n*31+c.charCodeAt(0))%9000;
  return 'Гость 🐱'+(n+1000);
}
function device(){
  const u=navigator.userAgent;
  const d=/iPhone|iPad/.test(u)?'iPhone/iPad':/Android/.test(u)?'телефон Android':'компьютер';
  const b=/YaBrowser/.test(u)?'Яндекс':/Edg/.test(u)?'Edge':/OPR/.test(u)?'Opera':/Firefox|FxiOS/.test(u)?'Firefox':/Chrome|CriOS/.test(u)?'Chrome':'Safari';
  return d+' · '+b;
}

// Бан и онлайн
const screen=document.createElement('div');
screen.style.cssText='position:fixed;inset:0;z-index:999;background:#000;color:#ff5555;display:flex;align-items:center;justify-content:center;text-align:center;padding:20px;font:bold 28px Arial';
screen.textContent='🚫 Тебя забанили. Попроси админа разбанить.';
let stops=[];
let owned=''; // ник, который точно закреплён за этим устройством
onAuthStateChanged(auth,user=>{
  stops.forEach(f=>f());
  stops=[];
  if(!user)return;
  const me=ref(db,'players/'+user.uid);
  let live=false;
  const here=()=>{
    if(!live)return;
    update(me,{online:true});
    update(me,{tag:tag(user.uid),device:device()}).catch(()=>{});
    const nick=saved();
    if(nick&&(!user.isAnonymous||nick===owned))update(me,{nick}).catch(()=>{});
  };
  stops.push(onValue(ref(db,'banned/'+user.uid),
    s=>s.val()?document.body.append(screen):screen.remove(),
    e=>alert('Бан не работает: '+e.message)));
  stops.push(onValue(ref(db,'.info/connected'),s=>{
    live=s.val()===true;
    if(!live)return;
    onDisconnect(me).update({online:false}).then(here);
  }));
  // Каждые 5 секунд: «я тут»
  const beat=setInterval(here,5000);
  stops.push(()=>clearInterval(beat));
  listen(user);
});

// Ники
let checked='';
async function claim(nick){
  const user=auth.currentUser;
  if(!user)return false;
  const r=await runTransaction(ref(db,'nicks/'+nick.toLowerCase()),
    v=>v===null||v===user.uid?user.uid:undefined);
  if(!r.committed)return false;
  await update(ref(db,'players/'+user.uid),{nick});
  owned=nick;
  return true;
}
function fill(){
  const i=document.getElementById('nick');
  if(i&&saved()){i.value=saved();i.readOnly=true;}
}
async function change(){
  if(auth.currentUser&&!auth.currentUser.isAnonymous){
    alert('Ты вошёл как админ. Выйди из админки, потом меняй ник');return;
  }
  const nick=(prompt('Напиши новый ник:',saved())||'').trim();
  if(!nick)return;
  if(wrong(nick)){alert('Мяу! Такой ник нельзя');return;}
  const old=saved().toLowerCase();
  try{
    if(!await claim(nick)){alert('Этот ник уже занят 🐾');return;}
    checked=nick;store(nick);fill();
    if(old&&old!==nick.toLowerCase()&&!wrong(old))
      await remove(ref(db,'nicks/'+old)).catch(()=>alert('Старый ник не освободился, проверь правила'));
    alert('Твой ник: '+nick);
  }catch(e){alert('Ошибка: '+e.message);}
}
async function check(){
  const nick=saved(),user=auth.currentUser;
  if(!nick||nick===checked||!user||!user.isAnonymous)return;
  checked=nick;
  try{
    if(!wrong(nick)&&await claim(nick)){fill();return;}
    if(saved()!==nick)return;
    store('');
    alert('Этот ник занят или запрещён, выбери другой');
    change();
  }catch(e){alert('Ошибка: '+e.message);}
}
// Админ поменял ник: запоминаем новый на этом устройстве
function forced(){
  const m=[...mine].reverse().find(m=>m.from==='admin'&&m.nick);
  if(!m||m.t<=Number(read('zhorik-forced'))||wrong(m.nick))return;
  write('zhorik-forced',m.t);
  const old=saved().toLowerCase();
  store(m.nick);checked='';fill();check();
  if(old&&old!==m.nick.toLowerCase()&&!/[.#$\[\]\/]/.test(old))
    remove(ref(db,'nicks/'+old)).catch(()=>{});
}

// Окошки
function popup(){
  const back=document.createElement('div');
  back.style.cssText='position:fixed;inset:0;z-index:95;background:#000b;display:flex;align-items:center;justify-content:center;padding:12px';
  const box=document.createElement('div');
  box.style.cssText='background:#fffdf3;color:#222;border-radius:16px;padding:14px;width:100%;max-width:420px;max-height:80vh;overflow:auto;text-align:left;font:17px Arial;white-space:pre-line';
  back.append(box);
  document.body.append(back);
  return {back,box};
}
function button(text,action){
  const b=document.createElement('button');
  b.textContent=text;
  b.style.cssText='width:auto;margin:4px;padding:10px;font-size:16px;border-radius:12px';
  b.onclick=action;
  return b;
}
function news(){
  const {back,box}=popup();
  box.textContent='📢 Обновления\n\n'+HISTORY.map(([v,t])=>'Версия '+v+'\n'+t).join('\n\n');
  box.append('\n\n',button('Закрыть',()=>back.remove()));
}

// Чат
let all=[],mine=[],tab='all',list=null,error='',lastSent=0;
const values=s=>Object.values(s.val()||{});
function listen(user){
  all=[];mine=[];error='';
  const fail=()=>{error='Чат пока закрыт: админ ещё не настроил правила';draw();};
  stops.push(onValue(query(ref(db,'chat'),limitToLast(50)),s=>{all=values(s);draw();},fail));
  stops.push(onValue(query(ref(db,'dm/'+user.uid),limitToLast(50)),s=>{
    mine=values(s);
    forced();
    const last=mine[mine.length-1];
    if(last&&last.from==='admin'&&last.t>Number(read('zhorik-seen')))chatButton.textContent='💬 Чат 🔴';
    draw();
  },fail));
}
function draw(){
  if(!list||!list.isConnected)return;
  const items=tab==='all'?all:mine;
  list.textContent=error||(items.length?'':'Пока пусто');
  if(!error)items.forEach(m=>{
    const p=document.createElement('div');
    const who=tab==='all'?m.name:(m.from==='admin'?'👑 Админ':'Ты');
    p.textContent=(bad(who)?'***':who)+': '+(bad(m.text)?'***':m.text);
    p.style.cssText='padding:6px 0;border-bottom:1px solid #ddd;overflow-wrap:anywhere';
    list.append(p);
  });
  list.scrollTop=list.scrollHeight;
  if(tab==='admin'&&mine.length){
    write('zhorik-seen',mine[mine.length-1].t);
    chatButton.textContent='💬 Чат';
  }
}
function chat(){
  const {back,box}=popup();
  box.style.whiteSpace='normal';
  list=document.createElement('div');
  list.style.cssText='height:40vh;overflow:auto;margin:8px 0';
  const input=document.createElement('input');
  input.maxLength=200;
  input.placeholder='Сообщение';
  input.style.cssText='width:100%;box-sizing:border-box;padding:10px;font-size:16px';
  const warn=document.createElement('small');
  warn.textContent='Не пиши телефон, адрес и пароли 🐾';
  const send=button('Отправить',async()=>{
    const user=auth.currentUser,text=input.value.trim();
    if(!user||!text||Date.now()-lastSent<2000)return;
    lastSent=Date.now();
    try{
      if(tab==='all')await push(ref(db,'chat'),{uid:user.uid,name:saved()||tag(user.uid),text,t:serverTimestamp()});
      else await push(ref(db,'dm/'+user.uid),{from:'user',text,t:serverTimestamp()});
      input.value='';
    }catch(e){alert('Не отправилось: '+e.message);}
  });
  input.onkeydown=e=>{if(e.key==='Enter')send.click();};
  const me=auth.currentUser;
  box.append(
    button('Общий',()=>{tab='all';draw();}),
    button('Админ',()=>{tab='admin';draw();}),
    button('✖',()=>back.remove()),
    list,input,send,document.createElement('br'),warn
  );
  if(me){
    const id=document.createElement('div');
    id.textContent='Ты: '+(saved()||tag(me.uid));
    box.append(id);
  }
  draw();
}

function corner(text,side,action,bottom=10){
  const b=button(text,action);
  b.style.cssText+=';position:fixed;z-index:90;margin:0;padding:12px;bottom:'+bottom+'px;'+side+':10px';
  document.body.append(b);
  return b;
}
corner('✏️ Сменить ник','left',change);
corner('📢 Версия '+HISTORY[0][0],'right',news);
const chatButton=corner('💬 Чат','right',chat,70);
fill();
onAuthStateChanged(auth,check);
document.addEventListener('click',()=>setTimeout(check,100));
