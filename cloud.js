import {initializeApp} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import * as A from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import * as F from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';

// 1) ضع هنا إعدادات مشروعك من Firebase
const config={apiKey:'AIzaSyDuScJRN9ZhDsML04NeeFhUQqjzwEV36tg',authDomain:'debt-app-b6823.firebaseapp.com',projectId:'debt-app-b6823',appId:'1:594725897824:web:766837e9adb91fd3cba505'};
// 2) إيميلك أنت (صاحب التطبيق) بحروف صغيرة
const ADMIN='foxydz1994@gmail.com';
const TRIAL=7; // أيام التجربة التلقائية (غيّرها أيضاً في firestore.rules)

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
    // الدفعات المسجلة على هذا الجهاز ولم تُرفع بعد
    const paid=[];
    if(same)for(const k of ['owe','get'])for(const x of S[k])for(const y of x.pays||[])if(y.at>+(localStorage.sent||Infinity))paid.push([k,x.at,y]);
    Object.assign(S,cloud);
    for(const [k,at,y] of paid){const d=S[k].find(x=>x.at===at);if(d&&!(d.pays||[]).some(z=>z.at===y.at&&z.a===y.a))(d.pays=d.pays||[]).push(y)}
    for(const k of ['owe','get'])if(unsent[k].length)S[k]=[...unsent[k],...S[k]].sort((a,b)=>(b.at||0)-(a.at||0));
  }
  localStorage.owner=u.uid;localStorage.debts=JSON.stringify(S);
  ready=true;await push();draw();
}

const EXPIRED='انتهت الفترة التجريبية. بياناتك محفوظة، ولتفعيل التطبيق تواصل معنا من زر المساعدة.';
const ENDED='انتهى اشتراكك. بياناتك محفوظة، ولتجديده تواصل معنا من زر المساعدة.';
// مشترك = أضاف له المدير وقتاً (القديمة بدون sub: مدتها أكثر من 8 أيام)
const isSub=g=>!!g?.until&&(g.sub===true||g.until.toMillis()-g.at>8*864e5);
function period(end,sub){
  const days=end?Math.ceil((end-Date.now())/864e5):0,show=!!end&&(!sub||days<=7);
  q('trial').hidden=!show;
  if(show)q('trial').textContent=(sub?'الأيام المتبقية في اشتراكك: ':'نسخة تجريبية: الأيام المتبقية ')+days;
  const text={ar:'⏳ اشتراكك ينتهي قريباً. الأيام المتبقية: ',en:'⏳ Your subscription ends soon. Days left: ',fr:'⏳ Votre abonnement expire bientôt. Jours restants : '}[S.lang];
  window.setDue(sub&&end&&days<=3?{text:text+days,at:end-3*864e5}:null);
}

// بعد تغيير الإيميل: ينقل الاشتراك والمعلومات إلى الإيميل الجديد
async function migrate(u){
  const mref=F.doc(db,'moves',u.uid),m=await F.getDocFromServer(mref).catch(e=>{if(e.code==='permission-denied')return null;throw e});
  if(!m?.exists()||m.data().from===u.email)return;
  const old=m.data().from,at=(c,e)=>F.doc(db,c,e);
  const [now,tri]=await Promise.all([F.getDocFromServer(at('allowed',u.email)),F.getDocFromServer(at('trials',u.email))]);
  const [was,person]=await Promise.all(['allowed','people'].map(c=>F.getDocFromServer(at(c,old)).catch(()=>null)));
  const b=F.writeBatch(db);
  if(person?.exists()){b.set(at('people',u.email),{...person.data(),uid:u.uid,v:true});b.delete(at('people',old))}
  if(!tri.exists())b.set(at('trials',u.email),{at:F.serverTimestamp()});
  if(!now.exists()&&was?.exists()){b.set(at('allowed',u.email),was.data());b.delete(at('allowed',old))}
  b.delete(mref);
  await b.commit();
}
window.myEmail=()=>auth.currentUser?.email||'';
window.googleOnly=()=>!!auth.currentUser&&!auth.currentUser.providerData.some(p=>p.providerId==='password');
// لا يتغير إيميل المدير ولا إيميل حساب Google من داخل التطبيق
window.isAdmin=()=>auth.currentUser?.email===ADMIN||window.googleOnly();
window.saveProfile=async(name,phone)=>{const u=auth.currentUser;if(u&&u.email!==ADMIN)await F.updateDoc(F.doc(db,'people',u.email),{name,phone})};
window.changeEmail=async(email,pw)=>{
  const u=auth.currentUser;
  await A.reauthenticateWithCredential(u,A.EmailAuthProvider.credential(u.email,pw));
  await u.getIdToken(true);
  await F.setDoc(F.doc(db,'moves',u.uid),{from:u.email});
  await A.verifyBeforeUpdateEmail(u,email);
};
const show=(name,title)=>{q('gate').dataset.screen=name;q('gt').textContent=title};
const VERIFY='يرجى تأكيد الرابط المرسل إلى بريدك الإلكتروني (تفقد البريد المزعج)، ثم ارجع إلى هنا.';
function verify(){gate(true);show('verify','تأكيد البريد الإلكتروني');q('chk').hidden=true;say(VERIFY)}
// ينتظر التأكيد بنفسه ثم يدخل
let checking=false;
async function poll(){
  const u=auth.currentUser;
  if(checking||document.hidden||!u||q('gate').hidden||q('gate').dataset.screen!=='verify')return;
  checking=true;
  try{await u.reload();if(u.emailVerified){say('تم التأكيد بنجاح ✅');q('msg').classList.add('ok');await new Promise(r=>setTimeout(r,1500));await enter(u)}}catch(e){}
  checking=false;
}
setInterval(poll,3000);
function cool(){const b=q('resend'),left=Math.ceil(((+localStorage.resendAt||0)-Date.now())/1000);b.disabled=left>0;if(left>0)b.dataset.s=left;else delete b.dataset.s}
const wait60=()=>{localStorage.resendAt=Date.now()+60000;cool()};
setInterval(cool,1000);cool();
function locked(m){show('done','بانتظار الإذن');q('chk').hidden=false;q('chk').textContent='تحقق من الإذن';delete localStorage.ok;ready=false;q('trial').hidden=true;gate(true);say(m,'none');q('ask').hidden=false}

function ban(on){
  document.body.classList.toggle('banned',on);
  if(on){localStorage.banned=1;q('help').close()}else delete localStorage.banned;
}
ban(!!localStorage.banned);

async function enter(u,force){
  stop?.();stop=null;
  ready=false;q('bar').hidden=!u;
  if(!u){delete localStorage.ok;q('lock').hidden=true;gate(true);return}
  try{
    await u.reload();
    if(!u.emailVerified){ban(false);return verify()}
    if(u.email===ADMIN)ban(false);
    await u.getIdToken(true);
    q('adm').hidden=u.email!==ADMIN;
    let end=0,paid=false,prof=null;
    const entering=!q('gate').hidden;
    if(u.email!==ADMIN){
      await migrate(u);
      const me=F.doc(db,'people',u.email),had=await F.getDocFromServer(me);
      let p={};try{p=JSON.parse(localStorage.pending||'{}')}catch(e){}
      if(p.email!==u.email)p={};
      const first=p.email===u.email||q('gate').dataset.screen==='verify';
      if(!had.exists()||!had.data().v||!had.data().uid||!had.data().name&&p.name)await F.setDoc(me,{name:p.name||had.data()?.name||(S.user?S.user.fn+' '+S.user.ln:''),phone:p.phone||had.data()?.phone||S.user?.ph||'',at:F.serverTimestamp(),v:true,uid:u.uid});
      let ok=await F.getDocFromServer(F.doc(db,'allowed',u.email));
      if(!ok.exists()){try{
        const batch=F.writeBatch(db);
        batch.set(F.doc(db,'trials',u.email),{at:F.serverTimestamp()});
        batch.set(F.doc(db,'allowed',u.email),{at:Date.now(),until:F.Timestamp.fromMillis(Date.now()+TRIAL*864e5)});
        await batch.commit();
        ok=await F.getDocFromServer(F.doc(db,'allowed',u.email));
      }catch(e){if(e.code!=='permission-denied')throw e}}
      delete localStorage.pending;
      prof={name:had.data()?.name||p.name||'',phone:had.data()?.phone||p.phone||''};
      if(!ok.exists()&&first){
        locked('تم التأكيد بنجاح ✅ الآن تواصل مع المبرمج للحصول على الإذن.');
        q('msg').classList.add('ok');return}
      if(ok.data()?.blocked){ban(true);return locked('🚫 حسابك محظور. السبب: '+(ok.data().reason||'غير محدد'))}
      ban(false);
      if(!ok.exists())return locked('حسابك مسجل وينتظر الإذن. تواصل معنا من زر المساعدة، ثم اضغط «تحقق من الإذن» بعد التفعيل.');
      end=ok.data().until?.toMillis()||0;paid=isSub(ok.data());
      if(end&&Date.now()>=end)return locked(paid?ENDED:EXPIRED);
    }
    const se=await F.getDocFromServer(sref(u));
    const elsewhere=se.exists()&&se.data().dev!==DEV;
    if(elsewhere&&!force)return busy();
    const want=!elsewhere&&se.data()?.want;
    await F.setDoc(sref(u),{dev:DEV});
    try{await sync(u)}catch(e){if(end&&e.code==='permission-denied')return locked(paid?ENDED:EXPIRED);throw e}
    if(want&&want!==DEV){await F.setDoc(sref(u),{dev:want});return busy()}
    if(end)localStorage.until=end;else delete localStorage.until;
    // معلومات التسجيل تملأ الملف تلقائياً، فلا تظهر صفحة «عرّفنا بنفسك»
    if(!S.user&&prof?.name){const [fn,...ln]=prof.name.trim().split(/\s+/);S.user={fn,ln:ln.join(' '),ph:prof.phone,ci:'',jb:''};save()}
    if(entering){q('help').close();history.replaceState(null,'',location.pathname+location.search)}
    draw();period(end,paid);
    // حساب Google بلا معلومات: نقترح الاسم ويكتب رقم الهاتف
    if(!S.user&&u.displayName){const f=document.getElementById('u');if(f){const [fn,...ln]=u.displayName.split(/\s+/);f.fn.value=fn;f.ln.value=ln.join(' ')}}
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
q('in').onclick=run(async()=>{const c=await A.signInWithEmailAndPassword(auth,...creds());delete localStorage.pin;q('lock').hidden=true;await enter(c.user)});
q('new').onclick=run(async()=>{
  const name=q('nm').value.trim(),phone=q('tel').value.trim();
  const badName=!name,badPhone=!/^\+?[0-9]{8,15}$/.test(phone);
  q('nm').classList.toggle('bad',badName);q('tel').classList.toggle('bad',badPhone);
  if(badName||badPhone)return say(badName?'اكتب اسمك ورقم هاتفك.':'اكتب رقم هاتف صحيحاً.','none');
  localStorage.pending=JSON.stringify({email:creds()[0],name,phone});const c=await A.createUserWithEmailAndPassword(auth,...creds());await A.sendEmailVerification(c.user);wait60();
  await F.setDoc(F.doc(db,'people',c.user.email),{name,phone,at:F.serverTimestamp(),uid:c.user.uid}).catch(()=>{});verify()});
q('forgot').onclick=run(async()=>{await A.sendPasswordResetEmail(auth,creds()[0]);say('أرسلنا رابط تغيير كلمة السر.')},false);
q('chk').onclick=async()=>{
  const u=auth.currentUser;if(!u)return;
  await enter(u);
  if(!u.emailVerified)say('لم يتم التأكيد بعد. افتح الرابط في بريدك ثم اضغط من جديد.','none');
};
q('resend').onclick=async()=>{wait60();try{await A.sendEmailVerification(auth.currentUser);say('أعدنا إرسال الرابط إلى بريدك.')}catch(e){say('انتظر قليلاً ثم أعد المحاولة.','none')}};
document.addEventListener('visibilitychange',poll);
q('google').onclick=async()=>{
  const g=new A.GoogleAuthProvider();g.setCustomParameters({prompt:'select_account'});
  try{await A.signInWithPopup(auth,g);delete localStorage.pin;q('lock').hidden=true}
  catch(e){if(e.code!=='auth/popup-closed-by-user'&&e.code!=='auth/cancelled-popup-request')say('حدث خطأ. حاول مرة أخرى، أو افتح صفحة المساعدة. ('+(e.code||e.message)+')','none')}
};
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
  ['debts','owner','ok','until','sent','pin'].forEach(k=>delete localStorage[k]);
  await A.signOut(auth);location.reload();
};

const el=(tag,text='')=>{const x=document.createElement(tag);x.textContent=text;return x};
const ST={all:'الكل',wait:'ينتظر',full:'مفعّل',sub:'مشترك',trial:'تجريبي',end:'منتهي',block:'محظور'};
let rows=[],filter='all';
async function list(){
  const [ps,as]=await Promise.all(['people','allowed'].map(c=>F.getDocs(F.collection(db,c))));
  const people=new Map(ps.docs.map(d=>[d.id,d.data()])),grant=new Map(as.docs.map(d=>[d.id,d.data()]));
  rows=[...new Set([...people.keys(),...grant.keys()])].filter(e=>e!==ADMIN).map(email=>{
    const p=people.get(email),g=grant.get(email),left=g?.until?g.until.toMillis()-Date.now():null;
    const k=g?.blocked?'block':!g?'wait':left===null?'full':left<=0?'end':isSub(g)?'sub':'trial';
    return {email,p:p||{},has:!!p,g,k,left}});
  const order=Object.keys(ST);
  rows.sort((a,b)=>order.indexOf(a.k)-order.indexOf(b.k)||(b.p.at?.seconds||0)-(a.p.at?.seconds||0));
  render();
}
function render(){
  q('cstats').replaceChildren(...Object.entries(ST).map(([k,label])=>{
    const b=el('button');b.type='button';b.className=k===filter?'on':'';
    b.append(el('b',rows.filter(r=>k==='all'||r.k===k).length),el('span',label));
    b.onclick=()=>{filter=k;render()};return b}));
  const s=q('cq').value.trim().toLowerCase();
  const shown=rows.filter(r=>(filter==='all'||r.k===filter)&&[r.email,r.p.name,r.p.phone].join(' ').toLowerCase().includes(s));
  const head=el('tr');head.append(el('th','الزبون'),el('th','الإجراء'));
  const none=el('tr'),td=el('td','لا يوجد زبائن هنا.');td.colSpan=2;none.append(td);
  q('list').replaceChildren(head,...(shown.length?shown.map(row):[none]));
}
function row({email,p,has,g,k,left}){
  const tr=el('tr'),who=el('td'),act=el('td'),box=el('div');tr.className=k;box.className='bx';act.append(box);tr.append(who,act);
  const ltr=t=>{const x=el('small',t);x.dir='ltr';x.style.textAlign='right';return x};
  who.append(el('b',p.name||'بدون اسم'));
  if(p.phone)who.append(ltr(p.phone));
  who.append(ltr(email));
  if(has&&!p.v)who.append(el('small','✉️ لم يؤكد بريده'));
  if(k==='block')who.append(el('small','السبب: '+(g.reason||'غير محدد')));
  const badge=el('small',ST[k]+(k==='trial'||k==='sub'?' · بقي '+Math.ceil(left/864e5)+' يوم':''));badge.className='badge';who.append(badge);
  const num=(p.phone||'').replace(/[^0-9+]/g,'');
  if(num){const links=el('div');links.className='links';
    for(const [icon,title,href] of [['📞','اتصال','tel:'+num],['💬','واتساب','https://wa.me/'+num.replace(/^\+|^00/,'').replace(/^0/,'213')]]){
      const a=el('a',icon);a.href=href;a.title=title;a.target='_blank';a.rel='noopener';links.append(a)}
    who.append(links)}
  const ref=F.doc(db,'allowed',email);
  const btn=(text,color,fn,confirm)=>{const b=el('button',text);b.type='button';b.className=color;b.onclick=async()=>{
    if(confirm&&!b.dataset.sure){b.dataset.sure=1;b.textContent='تأكيد؟';return}
    b.disabled=true;try{await fn();await list()}catch(e){alert(e.code||e.message);b.disabled=false}};return b};
  const full=()=>btn('تفعيل','g',()=>F.setDoc(ref,{at:Date.now()}));
  // التمديد يضيف الأيام فوق المتبقي
  const trial=text=>btn(text,'u',()=>F.setDoc(ref,{at:Date.now(),sub:true,until:F.Timestamp.fromMillis(Math.max(Date.now(),g?.until?.toMillis()||0)+(+q('cdays').value||30)*864e5)}));
  const revoke=async()=>{await F.setDoc(F.doc(db,'trials',email),{at:F.serverTimestamp()});await F.deleteDoc(ref)};
  const stopIt=()=>btn('إيقاف','o',revoke,true);
  const del=()=>btn('حذف','n',async()=>{
    if(p.uid)for(const c of ['users','sessions'])await F.deleteDoc(F.doc(db,c,p.uid));
    await F.setDoc(F.doc(db,'trials',email),{at:F.serverTimestamp()});
    for(const c of ['allowed','people'])await F.deleteDoc(F.doc(db,c,email))},true);
  const ban=()=>{const b=el('button','حظر');b.type='button';b.className='r';b.onclick=()=>{
    const why=el('input');why.placeholder='سبب الحظر';
    const back=el('button','إلغاء');back.type='button';back.className='n';back.onclick=render;
    box.replaceChildren(why,btn('تأكيد الحظر','r',async()=>{if(!why.value.trim())throw Error('اكتب سبب الحظر أولاً');await F.setDoc(ref,{at:Date.now(),blocked:true,reason:why.value.trim()})}),back);
    why.focus()};return b};
  box.append(...({
    wait:()=>[full(),trial('مدة'),del()],
    full:()=>[stopIt(),ban()],
    sub:()=>[full(),trial('تمديد'),ban()],
    trial:()=>[full(),trial('تمديد'),ban()],
    end:()=>[full(),trial('تمديد'),del()],
    block:()=>[btn('فك الحظر','g',revoke),del()]
  })[k]());
  return tr;
}
q('cq').oninput=render;
q('adm').onclick=()=>{q('panel').hidden=!q('panel').hidden;if(!q('panel').hidden)list().catch(e=>alert(e.code||e.message))};
q('add').onclick=async()=>{const e=q('cust').value.trim().toLowerCase();if(!e.includes('@'))return;await F.setDoc(F.doc(db,'allowed',e),{at:Date.now()});q('cust').value='';list()};
window.sendReset=()=>A.sendPasswordResetEmail(auth,auth.currentUser.email);
window.checkPass=pw=>window.googleOnly()?A.reauthenticateWithPopup(auth.currentUser,new A.GoogleAuthProvider()):A.reauthenticateWithCredential(auth.currentUser,A.EmailAuthProvider.credential(auth.currentUser.email,pw));
window.saveOffers=async list=>{await F.setDoc(F.doc(db,'config','offers'),{list});localStorage.offers=JSON.stringify(list)};
A.onAuthStateChanged(auth,async u=>{if(!u)return;try{const s=await F.getDoc(F.doc(db,'config','offers'));if(s.exists())localStorage.offers=JSON.stringify(s.data().list)}catch(e){}});
// الإشعارات: العامة في broadcast والخاصة في inbox لكل زبون
let subs=[];
A.onAuthStateChanged(auth,u=>{
  subs.forEach(f=>f());subs=[];
  if(!u||!u.emailVerified){window.onNotices([]);return}
  const got=[[],[]];
  [F.collection(db,'broadcast'),F.collection(db,'inbox',u.email,'items')].forEach((col,i)=>subs.push(F.onSnapshot(F.query(col,F.orderBy('at','desc'),F.limit(20)),s=>{
    got[i]=s.docs.map(d=>d.data());window.onNotices(got.flat().sort((a,b)=>b.at-a.at))},()=>{})));
});
window.noticeTargets=async()=>{await list();
  const all=await F.getDocs(F.query(F.collection(db,'broadcast'),F.orderBy('at','desc'),F.limit(10)));
  return {names:ST,rows:rows.map(r=>({email:r.email,name:r.p.name||r.email,k:r.k})),all:all.docs.map(d=>({id:d.id,text:d.data().text}))}};
window.sendNotice=async(to,text)=>{const data={text,at:Date.now()};
  if(!to)return F.addDoc(F.collection(db,'broadcast'),data);
  for(let i=0;i<to.length;i+=450){const b=F.writeBatch(db);for(const e of to.slice(i,i+450))b.set(F.doc(F.collection(db,'inbox',e,'items')),data);await b.commit()}};
window.dropNotice=id=>F.deleteDoc(F.doc(db,'broadcast',id));
