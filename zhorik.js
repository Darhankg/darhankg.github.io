import {initializeApp} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-app.js";
import {getAuth,onAuthStateChanged} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js";
import {getDatabase,ref,onValue,onDisconnect,update} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-database.js";

const app=initializeApp({
  apiKey:"AIzaSyCp_zGkwGkVEIopKGK-yV0HDoKIQLcVLHY",
  authDomain:"zhorik-school.firebaseapp.com",
  databaseURL:"https://zhorik-school-default-rtdb.firebaseio.com",
  projectId:"zhorik-school",
  appId:"1:406785385341:web:e48fa5e7c2cc34e7846214"
});
const db=getDatabase(app);

// Фильтр плохих слов
const BAD=/п[ие]д[оа]?р|ху[йеяё]|пизд|бля|[её]бан|сука|муд[ао]к|шлюх|залуп|г[ао]ндон/;
const bad=s=>BAD.test(s.toLowerCase().replace(/[^а-яё]/g,''));
document.addEventListener('click',e=>{
  if(!e.target.closest('button'))return;
  if([...document.querySelectorAll('input[maxlength]')].some(i=>bad(i.value))){
    e.stopImmediatePropagation();
    alert('Мяу! Такие слова нельзя 🐾');
  }
},true);
try{
  if(bad(localStorage.getItem('zhorik-nick')||''))localStorage.removeItem('zhorik-nick');
}catch(e){}

// Бан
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
