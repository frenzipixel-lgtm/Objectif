import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, updateProfile, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

// Configuration Firebase fournie
const firebaseConfig = {
  apiKey: "AIzaSyCdrgWFXQQoCXAfKKwrNKBtFmSjxfNKtro",
  authDomain: "lien-2047f.firebaseapp.com",
  projectId: "lien-2047f",
  storageBucket: "lien-2047f.firebasestorage.app",
  messagingSenderId: "573586114173",
  appId: "1:573586114173:web:8543d80536a4a7d3001314"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const $ = id => document.getElementById(id);
const STORE = "vanta_goals_v1";
let goals = JSON.parse(localStorage.getItem(STORE) || "[]");
let user = null, goalPeriod = "day", statsPeriod = "week", saveTimer;
const periodNames = {day:"Jour",week:"Semaine",month:"Mois"};
const icons = {Personnel:"✦",École:"📚",Sport:"⚡",Créativité:"🎨",Autre:"◎"};
const now = () => new Date();
const dateKey = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
const startWeek = d => { const x = new Date(d); x.setHours(0,0,0,0); x.setDate(x.getDate()-((x.getDay()+6)%7)); return x; };
const startMonth = d => new Date(d.getFullYear(),d.getMonth(),1);
const startFor = (period,d=now()) => period==="day" ? new Date(d.getFullYear(),d.getMonth(),d.getDate()) : period==="week" ? startWeek(d) : startMonth(d);
const inPeriod = (g,p) => { const created=new Date(g.createdAt); return p==="all" || created>=startFor(p); };
function persistLocal(){localStorage.setItem(STORE,JSON.stringify(goals));}
function queueCloudSave(){persistLocal(); if(user){clearTimeout(saveTimer);saveTimer=setTimeout(()=>saveCloud().catch(e=>showMessage("Synchronisation impossible : "+friendlyError(e),"error")),500);}}
async function saveCloud(){if(!user)return;await setDoc(doc(db,"users",user.uid),{pseudo:user.displayName||user.email?.split("@")[0]||"Membre",email:user.email,goals,updatedAt:serverTimestamp()},{merge:true});}
function showToast(msg){const t=$("toast");t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2400);}
function showMessage(msg,type=""){const el=$("authMessage");el.textContent=msg;el.className="status "+type;}
function friendlyError(e){const map={"auth/email-already-in-use":"Cette adresse e-mail possède déjà un compte.","auth/invalid-email":"Adresse e-mail invalide.","auth/weak-password":"Le mot de passe doit contenir au moins 6 caractères.","auth/invalid-credential":"E-mail ou mot de passe incorrect.","auth/network-request-failed":"Connexion internet indisponible."};return map[e.code]||e.message||"Une erreur est survenue.";}
function filtered(p){return goals.filter(g=>g.period===p);}
function makeGoal(title,period,category){return {id:crypto.randomUUID(),title,period,category,done:false,createdAt:new Date().toISOString(),completedAt:null};}
function addGoal(title,period,category="Personnel"){goals.unshift(makeGoal(title,period,category));queueCloudSave();render();showToast("Objectif ajouté ✦");}
function completeGoal(id){const g=goals.find(x=>x.id===id);if(!g||g.done)return;g.done=true;g.completedAt=new Date().toISOString();queueCloudSave();render();showToast("Objectif validé ! Bien joué ✦");}
function renderGoals(){
 const list=filtered(goalPeriod),active=list.filter(g=>!g.done),done=list.filter(g=>g.done);
 $("remainingCount").textContent=active.length;$("completedCount").textContent=done.length;
 $("progressPercent").textContent=(list.length?Math.round(done.length/list.length*100):0)+"%";
 $("goalSubtitle").textContent=goalPeriod==="day"?"Garde le cap aujourd'hui.":goalPeriod==="week"?"Tes priorités de la semaine.":"Tes objectifs du mois.";
 $("doneCaption").textContent=done.length?`${done.length} victoire${done.length>1?"s":""}`:"Tes petites victoires";
 $("activeGoals").innerHTML=active.length?active.map(goalCard).join(""):empty("Tout est calme ici","Ajoute un objectif dans Go Plus pour commencer.");
 $("doneGoals").innerHTML=done.length?done.map(goalCard).join(""):empty("Rien de terminé pour le moment","Tes objectifs validés apparaîtront ici.");
}
function empty(title,desc){return `<div class="empty"><b>${title}</b>${desc}</div>`;}
function goalCard(g){return `<article class="goal ${g.done?"done":""}" data-id="${g.id}"><div class="goal-icon">${icons[g.category]||"✦"}</div><div class="goal-main"><div class="goal-title">${escapeHTML(g.title)}</div><div class="goal-meta">${escapeHTML(g.category)} · ${periodNames[g.period]}${g.done&&g.completedAt?" · Terminé le "+new Date(g.completedAt).toLocaleDateString("fr-FR"):""}</div></div><span class="goal-tag">${g.done?"Terminé":periodNames[g.period]}</span><div class="goal-actions">${g.done?`<button class="mini" data-undo="${g.id}" aria-label="Remettre en cours">↶</button>`:`<button class="mini" data-complete="${g.id}" aria-label="Valider">✓</button>`}<button class="mini" data-delete="${g.id}" aria-label="Supprimer">×</button></div></article>`;}
function escapeHTML(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function renderStats(){
 const arr=goals.filter(g=>inPeriod(g,statsPeriod)),done=arr.filter(g=>g.done),rate=arr.length?Math.round(done.length/arr.length*100):0;
 $("statTotal").textContent=arr.length;$("statDone").textContent=done.length;$("statRate").textContent=rate+"%";$("donutValue").textContent=rate+"%";
 $("donut").style.setProperty("--progress",rate+"%");$("donutDetail").textContent=`${done.length} terminé(s) sur ${arr.length}`;
 const labels=statsPeriod==="week"?["Lun","Mar","Mer","Jeu","Ven","Sam","Dim"]:statsPeriod==="month"?["S1","S2","S3","S4","S5"]:["-5","-4","-3","-2","-1","Actuel"];
 let buckets=labels.map((label,i)=>({label,count:0}));
 for(const g of done){const d=new Date(g.completedAt||g.createdAt);let idx;if(statsPeriod==="week"){idx=(d.getDay()+6)%7;if(d>=startWeek(now())&&d<new Date(startWeek(now()).getTime()+7*86400000))buckets[idx].count++;}else if(statsPeriod==="month"){if(d.getFullYear()===now().getFullYear()&&d.getMonth()===now().getMonth())buckets[Math.min(4,Math.floor((d.getDate()-1)/7))].count++;}else{const diff=Math.floor((startWeek(now())-startWeek(d))/604800000);if(diff>=0&&diff<6)buckets[5-diff].count++;}}
 const max=Math.max(1,...buckets.map(b=>b.count));
 $("activityBars").innerHTML=buckets.map(b=>`<div class="bar-wrap"><div class="bar" style="height:${Math.max(4,b.count/max*100)}%" title="${b.count} terminé(s)"></div><span class="bar-label">${b.label}</span></div>`).join("");
}
function render(){renderGoals();renderStats();$("streakNumber").textContent=goals.filter(g=>g.done).length+" ✦";}
function setPage(page){document.querySelectorAll(".nav button").forEach(b=>b.classList.toggle("active",b.dataset.page===page));document.querySelectorAll(".page").forEach(p=>p.classList.toggle("active",p.id==="page-"+page));if(page==="stats")renderStats();}
document.querySelectorAll(".nav button").forEach(b=>b.addEventListener("click",()=>setPage(b.dataset.page)));
$("goalPeriods").addEventListener("click",e=>{const b=e.target.closest("button[data-period]");if(!b)return;goalPeriod=b.dataset.period;document.querySelectorAll("#goalPeriods button").forEach(x=>x.classList.toggle("active",x===b));renderGoals();});
$("statsPeriods").addEventListener("click",e=>{const b=e.target.closest("button[data-period]");if(!b)return;statsPeriod=b.dataset.period;document.querySelectorAll("#statsPeriods button").forEach(x=>x.classList.toggle("active",x===b));renderStats();});
$("goalForm").addEventListener("submit",e=>{e.preventDefault();const title=$("goalTitle").value.trim();if(!title)return;addGoal(title,$("goalPeriod").value,$("goalCategory").value);$("goalTitle").value="";setPage("goals");goalPeriod=$("goalPeriod").value;document.querySelectorAll("#goalPeriods button").forEach(b=>b.classList.toggle("active",b.dataset.period===goalPeriod));renderGoals();});
$("ideas").addEventListener("click",e=>{const b=e.target.closest("[data-idea]");if(b)addGoal(b.dataset.idea,"week","Personnel");});
document.addEventListener("click",e=>{const c=e.target.closest("[data-complete]"),u=e.target.closest("[data-undo]"),d=e.target.closest("[data-delete]");if(c)completeGoal(c.dataset.complete);if(u){const g=goals.find(x=>x.id===u.dataset.undo);if(g){g.done=false;g.completedAt=null;queueCloudSave();render();}}if(d){goals=goals.filter(x=>x.id!==d.dataset.delete);queueCloudSave();render();showToast("Objectif supprimé");}});
let touch=null;
document.addEventListener("touchstart",e=>{const card=e.target.closest(".goal[data-id]");if(card&&!card.classList.contains("done"))touch={id:card.dataset.id,x:e.touches[0].clientX,y:e.touches[0].clientY,card};},{passive:true});
document.addEventListener("touchend",e=>{if(!touch)return;const dx=e.changedTouches[0].clientX-touch.x,dy=e.changedTouches[0].clientY-touch.y;if(dx>75&&Math.abs(dx)>Math.abs(dy)*1.3)completeGoal(touch.id);touch=null;},{passive:true});
$("createBtn").addEventListener("click",()=>{$("accountForm").dataset.mode="create";});
$("accountForm").addEventListener("submit",async e=>{e.preventDefault();await createAccount();});
$("loginBtn").addEventListener("click",login);
$("logoutBtn").addEventListener("click",async()=>{try{await signOut(auth);showMessage("Déconnecté. Tes objectifs restent sur cet appareil.","ok");}catch(e){showMessage(friendlyError(e),"error");}});
async function createAccount(){
 const pseudo=$("pseudo").value.trim()||$("email").value.split("@")[0],email=$("email").value.trim(),password=$("password").value;
 try{showMessage("Création du compte…");const cred=await createUserWithEmailAndPassword(auth,email,password);await updateProfile(cred.user,{displayName:pseudo});user=cred.user;await mergeLocalAndCloud(cred.user);showMessage("Compte créé. Tes objectifs ont été transférés et synchronisés.","ok");showToast("Bienvenue sur VANTA !");updateProfileUI();}catch(e){showMessage(friendlyError(e),"error");}
}
async function login(){
 const email=$("email").value.trim(),password=$("password").value;
 if(!email||!password){showMessage("Entre ton e-mail et ton mot de passe.","error");return;}
 try{showMessage("Connexion…");const cred=await signInWithEmailAndPassword(auth,email,password);user=cred.user;await mergeLocalAndCloud(cred.user);showMessage("Connexion réussie. Tes objectifs sont synchronisés.","ok");showToast("Content de te revoir !");updateProfileUI();}catch(e){showMessage(friendlyError(e),"error");}
}
async function mergeLocalAndCloud(currentUser){
 const ref=doc(db,"users",currentUser.uid),snap=await getDoc(ref);
 if(snap.exists()){
   const cloudGoals=snap.data().goals||[],byId=new Map(cloudGoals.map(g=>[g.id,g]));
   // Les objectifs de l'appareil sont ajoutés sans écraser ceux déjà présents dans le compte.
   for(const g of goals)if(!byId.has(g.id))byId.set(g.id,g);
   goals=[...byId.values()];
 } // Pour un nouveau compte, les objectifs locaux sont simplement envoyés.
 await setDoc(ref,{pseudo:currentUser.displayName||currentUser.email.split("@")[0],email:currentUser.email,goals,updatedAt:serverTimestamp()},{merge:true});
 persistLocal();render();updateProfileUI();
}
function updateProfileUI(){
 const logged=!!user,pseudo=user?.displayName||user?.email?.split("@")[0]||"Invité",initial=pseudo.charAt(0).toUpperCase();
 $("profileName").textContent=pseudo;$("profileEmail").textContent=user?.email||"Tes données sont enregistrées sur cet appareil.";
 $("profileAvatar").textContent=initial;$("topAvatar").textContent=initial;
 $("accountStatus").textContent=logged?"Compte connecté · synchronisation activée":"Mode invité · crée un compte pour synchroniser.";
 $("createBtn").hidden=logged;$("loginBtn").hidden=logged;$("logoutBtn").hidden=!logged;
 $("authHeading").textContent=logged?"Ton compte est connecté":"Créer un compte ou se connecter";
}
onAuthStateChanged(auth,async current=>{
 user=current;
 if(current){try{await mergeLocalAndCloud(current);showMessage("Compte connecté · sauvegarde cloud activée.","ok");}catch(e){showMessage("Connecté, mais synchronisation impossible : "+friendlyError(e),"error");}}
 updateProfileUI();
});
$("todayLabel").textContent=now().toLocaleDateString("fr-FR",{weekday:"short",day:"numeric",month:"short"});
render();updateProfileUI();
