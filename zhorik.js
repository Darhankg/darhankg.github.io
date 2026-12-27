import {initializeApp} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-app.js";
import {getAuth,onAuthStateChanged} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js";
import {getDatabase,ref,onValue,onDisconnect,update,remove,runTransaction} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-database.js";

const app=initializeApp({
  apiKey:"AIzaSyCp_zGkwGkVEIopKGK-yV0HDoKIQLcVLHY",
  authDomain:"zhorik-school.firebaseapp.com",
  databaseURL:"https://zhorik-school-default-rtdb.firebaseio.com",
  projectId:"zhorik-school",
  appId:"1:406785385341:web:e48fa5e7c2cc34e7846214"
});
const db=getDatabase(app);
const saved=()=>{try{return localStorage.getItem('zhorik-nick')||'';}catch(e){return '';}};
const store=n=>{try{localStorage.setItem('zhorik-nick',n);}catch(e){}};

// Фильтр плохих слов
const BAD=/п[ие]д[оа]?р|ху[йеяё]|пизд|бля|[её]бан|сука|муд[ао]к|шлюх|залуп|г[ао]ндон/;
const bad=s=>BAD.test(s.toLowerCase().replace(/[^а-яё]/g,''));
const wrong=n=>n.length>20||/[.#$\[\]\/]/.test(n)||bad(n);
document.addEventListener('click',e=>{
  if(!e.target.closest('button'))return;
  if([...document.querySelectorAll('input[maxlength]')].some(i=>bad(i.value))){
    e.stopImmediatePropagation();
    alert('Мяу! Такие слова нельзя 🐾');
  }
},true);
if(bad(saved()))store('');

// Бан и онлайн
const screen=document.createElement('div');
screen.style.cssText='position:fixed;inset:0;z-index:999;background:#000;color:#ff5555;display:flex;align-items:center;justify-content:center;text-align:center;padding:20px;font:bold 28px Arial';
screen.textContent='🚫 Тебя забанили. Попроси админа разбанить.';
onAuthStateChanged(getAuth(app),user=>{
  if(!user)return;
  const me=ref(db,'players/'+user.uid);
  onValue(ref(db,'banned/'+user.uid),
    s=>s.val()?document.body.append(screen):screen.remove(),
    e=>alert('Бан не работает: '+e.message));
  onValue(ref(db,'.info/connected'),s=>{
    if(s.val())onDisconnect(me).update({online:false}).then(()=>update(me,{online:true}));
  });
});

// Ники
let checked='';
async function claim(nick){
  const user=getAuth(app).currentUser;
  if(!user)return false;
  const r=await runTransaction(ref(db,'nicks/'+nick.toLowerCase()),
    v=>v===null||v===user.uid?user.uid:undefined);
  if(!r.committed)return false;
  await update(ref(db,'players/'+user.uid),{nick});
  return true;
}
function fill(){
  const i=document.getElementById('nick');
  if(i&&saved()){i.value=saved();i.readOnly=true;}
}
async function change(){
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
  const nick=saved();
  if(!nick||nick===checked||!getAuth(app).currentUser)return;
  checked=nick;
  try{
    if(!wrong(nick)&&await claim(nick)){fill();return;}
    store('');
    alert('Этот ник занят или запрещён, выбери другой');
    change();
  }catch(e){alert('Ошибка: '+e.message);}
}
const btn=document.createElement('button');
btn.textContent='✏️ Сменить ник';
btn.style.cssText='position:fixed;left:10px;bottom:10px;z-index:90;width:auto;padding:12px;font-size:16px;border-radius:12px';
btn.onclick=change;
document.body.append(btn);
fill();
onAuthStateChanged(getAuth(app),check);
document.addEventListener('click',()=>setTimeout(check,100));
