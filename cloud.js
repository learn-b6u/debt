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
const say=(m,...bad)=>{q('msg').textContent=m;q('msg').classList.toggle('err',bad.length>0);mark(...bad)};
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
 'auth/invalid-credential':['البيانات المدخلة خاطئة: تحقق من الإيميل وكلمة المرور.','em','pw'],
 'auth/too-many-requests':['محاولات كثيرة. انتظر قليلاً ثم أعد المحاولة.'],
 'auth/network-request-failed':['لا يوجد اتصال بالإنترنت.']};
const gate=on=>q('gate').hidden=!on;
let ready=false;

const push=()=>F.setDoc(F.doc(db,'users',auth.currentUser.uid),{json:JSON.stringify(S)});
window.cloudSave=()=>{if(ready)push().catch(()=>{})};

async function sync(u){
  const snap=await F.getDocFromServer(F.doc(db,'users',u.uid));
  const cloud=snap.exists()?JSON.parse(snap.data().json):null;
  const other=localStorage.owner&&localStorage.owner!==u.uid;
  if(other)Object.assign(S,{cash:0,owe:[],get:[],user:null,ts:0});
  if(cloud&&(other||localStorage.owner!==u.uid||(cloud.ts||0)>(S.ts||0)))Object.assign(S,cloud);
  localStorage.owner=u.uid;localStorage.debts=JSON.stringify(S);
  ready=true;await push();draw();
}

async function enter(u){
  ready=false;q('bar').hidden=!u;
  if(!u){delete localStorage.ok;gate(true);return}
  try{
    await u.reload();
    if(!u.emailVerified){gate(true);say('افتح رابط التأكيد في إيميلك ثم اضغط «دخول».');return}
    await u.getIdToken(true);
    q('adm').hidden=u.email!==ADMIN;
    if(u.email!==ADMIN&&!(await F.getDocFromServer(F.doc(db,'allowed',u.email))).exists()){
      delete localStorage.ok;gate(true);say('هذا الحساب غير مفعّل. تواصل مع البائع لشراء التطبيق.');return}
    await sync(u);localStorage.ok=1;gate(false);
  }catch(e){
    if(localStorage.ok&&localStorage.owner===u.uid)gate(false);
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
  say('...');try{await f()}catch(e){say(...(ERR[e.code]||['حدث خطأ: '+(e.code||e.message)]))}};
q('in').onclick=run(async()=>{const c=await A.signInWithEmailAndPassword(auth,...creds());await enter(c.user)});
q('new').onclick=run(async()=>{const c=await A.createUserWithEmailAndPassword(auth,...creds());await A.sendEmailVerification(c.user);say('أرسلنا رابط التأكيد إلى إيميلك (تفقد البريد المزعج). بعد فتحه اضغط «دخول».')});
q('forgot').onclick=run(async()=>{await A.sendPasswordResetEmail(auth,creds()[0]);say('أرسلنا رابط تغيير كلمة السر.')},false);
q('out').onclick=async()=>{
  if(!navigator.onLine||!ready&&localStorage.ok)return alert('اتصل بالإنترنت أولاً حتى لا تضيع بياناتك.');
  if(ready)await push();
  ['debts','owner','ok'].forEach(k=>delete localStorage[k]);
  await A.signOut(auth);location.reload();
};

async function list(){
  const s=await F.getDocs(F.collection(db,'allowed'));
  q('list').replaceChildren(...s.docs.map(d=>{
    const b=document.createElement('button');b.type='button';b.textContent='حذف '+d.id;
    b.onclick=async()=>{if(b.dataset.sure){await F.deleteDoc(d.ref);list()}else{b.dataset.sure=1;b.textContent='اضغط للتأكيد: '+d.id}};
    return b}));
}
q('adm').onclick=()=>{q('panel').hidden=!q('panel').hidden;list()};
q('add').onclick=async()=>{const e=q('cust').value.trim().toLowerCase();if(!e.includes('@'))return;await F.setDoc(F.doc(db,'allowed',e),{at:Date.now()});q('cust').value='';list()};
