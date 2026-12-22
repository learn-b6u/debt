import {initializeApp} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import * as A from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import * as F from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';

// 1) ضع هنا إعدادات مشروعك من Firebase
const config={apiKey:'AIzaSyDuScJRN9ZhDsML04NeeFhUQqjzwEV36tg',authDomain:'debt-app-b6823.firebaseapp.com',projectId:'debt-app-b6823',appId:'1:594725897824:web:766837e9adb91fd3cba505'};
// 2) إيميلك أنت (صاحب التطبيق) بحروف صغيرة
const ADMIN='foxydz1994@gmail.com';

const app=initializeApp(config),auth=A.getAuth(app),db=F.getFirestore(app);
const q=id=>document.getElementById(id);
const mark=(...ids)=>['em','pw'].forEach(i=>q(i).classList.toggle('bad',ids.includes(i)));
const say=(m,...bad)=>{q('ask').hidden=true;q('take').hidden=true;q('msg').textContent=m;const c=q('msg').classList;c.remove('err','ok');void q('msg').offsetWidth;c.toggle('err',bad.length>0);mark(...bad)};
['em','pw'].forEach(i=>q(i).addEventListener('input',()=>q(i).classList.remove('bad')));
document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>say('')));
const ERR={
 'auth/invalid-email':['خانة الإيميل خاطئة: اكتبه بشكل صحيح.','em'],
 'auth/missing-email':['خانة الإيميل فارغة.','em'],
 'auth/user-not-found':['خانة الإيميل خاطئة: لا يوجد حساب بهذا الإيميل.','em'],
 'auth/wrong-password':['خانة كلمة المرور خاطئة.','pw'],
 'auth/missing-password':['خانة كلمة المرور فارغة.','pw'],
 'auth/weak-password':['كلمة المرور قصيرة: 6 أحرف على الأقل.','pw'],
 'auth/email-already-in-use':['هذا الإيميل لديه حساب. ارجع واختر تسجيل الدخول.','em'],
 'auth/invalid-credential':['الإيميل أو كلمة المرور غير صحيحة. تحقق منهما ثم أعد المحاولة.','em','pw'],
 'auth/too-many-requests':['محاولات كثيرة. انتظر قليلاً ثم أعد المحاولة.','none'],
 'auth/network-request-failed':['لا يوجد اتصال بالإنترنت. شغّل الإنترنت ثم أعد المحاولة.','none']};
const gate=on=>q('gate').hidden=!on;
let ready=false,stop=null;
const DEV=localStorage.dev||(localStorage.dev=Date.now().toString(36)+Math.random().toString(36).slice(2));
const sref=u=>F.doc(db,'sessions',u.uid);
function busy(){locked('هذا الحساب مفتوح في جهاز آخر. ثم اضغط «اطلب الدخول».');const b=q('take');b.hidden=false;b.disabled=false;delete b.dataset.force;b.textContent='اطلب الدخول'}

const push=()=>{const t=Date.now();return F.setDoc(F.doc(db,'users',auth.currentUser.uid),{json:JSON.stringify(S),dev:DEV}).then(()=>{localStorage.sent=t})};
window.cloudSave=()=>{if(ready)push().catch(()=>{})};

async function sync(u){
  const snap=await F.getDocFromServer(F.doc(db,'users',u.uid));
  const cloud=snap.exists()?JSON.parse(snap.data().json):null;
  const other=localStorage.owner&&localStorage.owner!==u.uid;
  if(other)Object.assign(S,{cash:0,owe:[],get:[],user:null,ts:0});
  const same=!other&&localStorage.owner===u.uid;
  const foreign=cloud&&snap.data().dev&&snap.data().dev!==DEV;
  if(cloud&&(!same||foreign||(cloud.ts||0)>(S.ts||0))){
    // العمليات التي لم تُرفع بعد تُدمج حسب وقت تسجيلها
    const unsent={};
    for(const k of ['owe','get']){const have=new Set(cloud[k].map(x=>x.at));
      unsent[k]=same?S[k].filter(x=>x.at>+(localStorage.sent||Infinity)&&!have.has(x.at)):[]}
    Object.assign(S,cloud);
    for(const k of ['owe','get'])if(unsent[k].length)S[k]=[...unsent[k],...S[k]].sort((a,b)=>(b.at||0)-(a.at||0));
  }
  localStorage.owner=u.uid;localStorage.debts=JSON.stringify(S);
  ready=true;await push();draw();
}

const EXPIRED='انتهت الفترة التجريبية. بياناتك محفوظة، ولتفعيل التطبيق تواصل معنا من زر المساعدة.';
const show=(name,title)=>{q('gate').dataset.screen=name;q('gt').textContent=title};
const VERIFY='يرجى تأكيد الرابط المرسل إلى بريدك الإلكتروني (تفقد البريد المزعج)، ثم ارجع إلى هنا.';
function verify(){gate(true);show('verify','تأكيد البريد الإلكتروني');q('chk').textContent='أكدت الرابط';say(VERIFY)}
function locked(m){show('done','بانتظار الإذن');q('chk').textContent='تحقق من الإذن';delete localStorage.ok;ready=false;q('trial').hidden=true;gate(true);say(m,'none');q('ask').hidden=false}

function ban(on){
  document.body.classList.toggle('banned',on);
  if(on){localStorage.banned=1;q('help').close()}else delete localStorage.banned;
}
ban(!!localStorage.banned);

async function enter(u,force){
  stop?.();stop=null;
  ready=false;q('bar').hidden=!u;
  if(!u){delete localStorage.ok;gate(true);return}
  try{
    await u.reload();
    if(!u.emailVerified){ban(false);return verify()}
    if(u.email===ADMIN)ban(false);
    await u.getIdToken(true);
    q('adm').hidden=u.email!==ADMIN;
    let end=0;
    if(u.email!==ADMIN){
      const me=F.doc(db,'people',u.email),had=await F.getDocFromServer(me);
      let p={};try{p=JSON.parse(localStorage.pending||'{}')}catch(e){}
      if(p.email!==u.email)p={};
      const first=p.email===u.email||q('gate').dataset.screen==='verify';
      if(!had.exists()||!had.data().v||!had.data().uid||!had.data().name&&p.name)await F.setDoc(me,{name:p.name||had.data()?.name||(S.user?S.user.fn+' '+S.user.ln:''),phone:p.phone||had.data()?.phone||S.user?.ph||'',at:F.serverTimestamp(),v:true,uid:u.uid});
      const ok=await F.getDocFromServer(F.doc(db,'allowed',u.email));
      delete localStorage.pending;
      if(!ok.exists()&&first){
        locked('تم التأكيد بنجاح ✅ الآن تواصل مع المبرمج للحصول على الإذن.');
        q('msg').classList.add('ok');if(!q('help').open)q('help').showModal();return}
      if(ok.data()?.blocked){ban(true);return locked('🚫 حسابك محظور. السبب: '+(ok.data().reason||'غير محدد'))}
      ban(false);
      if(!ok.exists())return locked('حسابك مسجل وينتظر الإذن. تواصل معنا من زر المساعدة، ثم اضغط «تحقق من الإذن» بعد التفعيل.');
      end=ok.data().until?.toMillis()||0;
      if(end&&Date.now()>=end)return locked(EXPIRED);
    }
    const se=await F.getDocFromServer(sref(u));
    const elsewhere=se.exists()&&se.data().dev!==DEV;
    if(elsewhere&&!force)return busy();
    const want=!elsewhere&&se.data()?.want;
    await F.setDoc(sref(u),{dev:DEV});
    try{await sync(u)}catch(e){if(end&&e.code==='permission-denied')return locked(EXPIRED);throw e}
    if(want&&want!==DEV){await F.setDoc(sref(u),{dev:want});return busy()}
    if(end)localStorage.until=end;else delete localStorage.until;
    q('trial').hidden=!end;
    if(end)q('trial').textContent='نسخة تجريبية: الأيام المتبقية '+Math.ceil((end-Date.now())/864e5);
    localStorage.ok=1;gate(false);
    let handing=false;
    stop=F.onSnapshot(sref(u),async x=>{
      if(!ready||x.metadata.hasPendingWrites||!x.exists())return;
      const d=x.data();
      if(d.dev!==DEV)return busy();
      if(d.want&&d.want!==DEV&&!handing){handing=true;
        try{await push();ready=false;await F.setDoc(sref(u),{dev:d.want});busy()}catch(e){handing=false}}
    });
  }catch(e){
    if(localStorage.ok&&localStorage.owner===u.uid&&!(Date.now()>+localStorage.until))gate(false);
    else{gate(true);say('تعذر الاتصال: '+(e.code||e.message))}
  }
}
A.onAuthStateChanged(auth,enter);
addEventListener('online',()=>auth.currentUser&&enter(auth.currentUser));

const creds=()=>[q('em').value.trim().toLowerCase(),q('pw').value];
const run=(f,needPw=true)=>async()=>{
  const [em,pw]=creds();
  if(!em)return say(...ERR['auth/missing-email']);
  if(needPw&&!pw)return say(...ERR['auth/missing-password']);
  say('...');try{await f()}catch(e){say(...(ERR[e.code]||['حدث خطأ. حاول مرة أخرى، أو افتح صفحة المساعدة. ('+(e.code||e.message)+')','none']))}};
q('in').onclick=run(async()=>{const c=await A.signInWithEmailAndPassword(auth,...creds());await enter(c.user)});
q('new').onclick=run(async()=>{
  const name=q('nm').value.trim(),phone=q('tel').value.trim();
  if(!name||!phone)return say('اكتب اسمك ورقم هاتفك.','none');
  localStorage.pending=JSON.stringify({email:creds()[0],name,phone});const c=await A.createUserWithEmailAndPassword(auth,...creds());await A.sendEmailVerification(c.user);
  await F.setDoc(F.doc(db,'people',c.user.email),{name,phone,at:F.serverTimestamp(),uid:c.user.uid}).catch(()=>{});verify()});
q('forgot').onclick=run(async()=>{await A.sendPasswordResetEmail(auth,creds()[0]);say('أرسلنا رابط تغيير كلمة السر.')},false);
q('chk').onclick=async()=>{
  const u=auth.currentUser;if(!u)return;
  await enter(u);
  if(!u.emailVerified)say('لم يتم التأكيد بعد. افتح الرابط في بريدك ثم اضغط من جديد.','none');
};
q('resend').onclick=async()=>{try{await A.sendEmailVerification(auth.currentUser);say('أعدنا إرسال الرابط إلى بريدك.')}catch(e){say('انتظر قليلاً ثم أعد المحاولة.','none')}};
document.addEventListener('visibilitychange',async()=>{
  const u=auth.currentUser;
  if(document.hidden||!u||q('gate').dataset.screen!=='verify')return;
  try{await u.reload();if(u.emailVerified)await enter(u)}catch(e){}
});
q('take').onclick=async()=>{
  const u=auth.currentUser,b=q('take');if(!u)return;
  stop?.();stop=null;
  if(b.dataset.force){delete b.dataset.force;return enter(u,true)}
  try{await F.updateDoc(sref(u),{want:DEV})}catch(e){return say('تعذر الطلب. تأكد من الإنترنت.','none')}
  say('ننتظر الجهاز الآخر حتى يرفع بياناته...','none');b.hidden=false;b.disabled=true;b.textContent='انتظار...';
  const late=setTimeout(()=>{
    say('لم يرد الجهاز الآخر. ما لم يرفعه بعد لن يظهر هنا الآن.','none');
    b.hidden=false;b.disabled=false;b.dataset.force=1;b.textContent='الجهاز الآخر غير متصل: ادخل الآن'},20000);
  const off=F.onSnapshot(sref(u),x=>{if(x.data()?.dev===DEV){clearTimeout(late);off();b.disabled=false;enter(u)}});
  stop=()=>{off();clearTimeout(late)};
};
q('out').onclick=async()=>{
  if(!navigator.onLine||!ready&&localStorage.ok)return alert('اتصل بالإنترنت أولاً حتى لا تضيع بياناتك.');
  if(ready){await push();stop?.();await F.deleteDoc(sref(auth.currentUser))}
  ['debts','owner','ok','until','sent'].forEach(k=>delete localStorage[k]);
  await A.signOut(auth);location.reload();
};

const el=(tag,text='')=>{const x=document.createElement(tag);x.textContent=text;return x};
async function list(){
  const [ps,as]=await Promise.all(['people','allowed'].map(c=>F.getDocs(F.collection(db,c))));
  const people=new Map(ps.docs.map(d=>[d.id,d.data()])),grant=new Map(as.docs.map(d=>[d.id,d.data()]));
  const head=el('tr');['الشخص','الحالة','الإذن'].forEach(t=>head.append(el('th',t)));
  const rows=[...new Set([...people.keys(),...grant.keys()])].filter(e=>e!==ADMIN).map(email=>{
    const p=people.get(email)||{},g=grant.get(email),left=g?.until?g.until.toMillis()-Date.now():null;
    const status=g?.blocked?'🚫 محظور: '+(g.reason||''):!g?'⏳ ينتظر الإذن':left===null?'✅ صلاحية كاملة':left>0?'🕒 تجريبي، بقي '+Math.ceil(left/864e5)+' يوم، حتى '+g.until.toDate().toLocaleDateString('ar-DZ'):'⛔ انتهت التجربة';
    const tr=el('tr'),who=el('td'),act=el('td');
    who.append(el('b',p.name||'بدون اسم'),el('small',p.phone||''),el('small',email));
    if(people.has(email)&&!p.v)who.append(el('small','✉️ لم يؤكد بريده بعد'));
    const days=el('input');days.type='number';days.min=1;days.value=7;days.title='أيام التجربة';
    const btn=(text,fn,confirm)=>{const b=el('button',text);b.type='button';b.onclick=async()=>{
      if(confirm&&!b.dataset.sure){b.dataset.sure=1;b.textContent='تأكيد؟';return}
      try{await fn();await list()}catch(e){alert(e.code||e.message)}};act.append(b)};
    const ref=F.doc(db,'allowed',email);
    btn('كامل',()=>F.setDoc(ref,{at:Date.now()}));
    act.append(el('small','أيام التجربة'),days);
    btn('تجريبي',()=>F.setDoc(ref,{at:Date.now(),until:F.Timestamp.fromMillis(Date.now()+(+days.value||7)*864e5)}));
    if(g)btn('إيقاف',()=>F.deleteDoc(ref),true);
    const why=el('input');why.placeholder='سبب الحظر';act.append(why);
    btn('حظر',async()=>{if(!why.value.trim())return alert('اكتب سبب الحظر أولاً');await F.setDoc(ref,{at:Date.now(),blocked:true,reason:why.value.trim()})});
    btn('حذف الحساب',async()=>{
      if(p.uid)for(const c of ['users','sessions'])await F.deleteDoc(F.doc(db,c,p.uid));
      for(const c of ['allowed','people'])await F.deleteDoc(F.doc(db,c,email))},true);
    tr.append(who,el('td',status),act);return tr});
  q('list').replaceChildren(head,...rows);
}
q('adm').onclick=()=>{q('panel').hidden=!q('panel').hidden;if(!q('panel').hidden)list().catch(e=>alert(e.code||e.message))};
q('add').onclick=async()=>{const e=q('cust').value.trim().toLowerCase();if(!e.includes('@'))return;await F.setDoc(F.doc(db,'allowed',e),{at:Date.now()});q('cust').value='';list()};
