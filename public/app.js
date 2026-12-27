import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "https://tdwwnpbviixvbcfjmfwg.supabase.co";
const SUPABASE_KEY = "sb_publishable_cte37ukBMwcDVtI7EKansw_KHqf7_-w";
const sb = createClient(SUPABASE_URL, SUPABASE_KEY);

const $=s=>document.querySelector(s), E=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])),uid=()=>crypto.randomUUID();
const tz="Asia/Ho_Chi_Minh", nowDay=()=>new Intl.DateTimeFormat("en-CA",{timeZone:tz}).format(new Date()),nowTime=()=>new Intl.DateTimeFormat("en-GB",{hour:"2-digit",minute:"2-digit",hourCycle:"h23",timeZone:tz}).format(new Date());
const dt=s=>new Date(s+"T12:00:00Z"),shift=(s,n)=>new Date(+dt(s)+n*86400000).toISOString().slice(0,10),short=s=>s.slice(8)+"/"+s.slice(5,7),full=s=>dt(s).toLocaleDateString("vi-VN",{weekday:"long",day:"numeric",month:"long",year:"numeric",timeZone:tz}),nf=n=>Number(n||0).toLocaleString("vi-VN",{maximumFractionDigits:2});
const routines={pull:"Pull + Legs",push:"Push + Legs",abs:"Bụng"},focus={pull:"Lưng · Chân · Tay trước",push:"Ngực · Chân · Tay sau",abs:"Cơ bụng"},mealTypes=["Bữa sáng","Bữa trưa","Bữa tối"],modes=["Meal đủ","Meal nhịn","PSMF"],sports=["Tennis","Bóng đá","Đạp xe","Chạy bộ","Bơi"];
const opts={traps:["Low Row","Chest-Supported T-Bar Row"],legs:["Đùi trước + đùi sau","Chỉ Squat"],front:["Leg Press","Leg Extension"],back:["Seated Leg Curl","Lying Leg Curl","Standing Leg Curl"],fly:["Pec Deck","Incline Chest Fly"],incline:["Incline Dumbbell Press","Incline Machine Chest Press"],abs:["Crunch","Leg Raise","Tập bụng riêng"]};
const blank=()=>({plan:"",sessions:[],meals:[],mode:"",steps:null,sports:[],checks:[]}),K=()=>days[date]||blank();

let date=nowDay(),tab="home",days={},queue={},scope="",user=null,authChecked=false,ready=false,busy=false,issue="",delayed,dlg="",activeId="",openLift=0,chosen="pull",settings={},mealId="",photoId="",newImage=null,metric="kg",filterName="Single-Arm High Row",photoUrls={};
const root=$("#view"),modal=$("#modal"),body=$("#dialogBody"),tabs={home:"Tổng quan",workout:"Lịch tập",meals:"Bữa ăn",activity:"Vận động",progress:"Tiến bộ"};
const googleSvg=`<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.8-5.5 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.2.8 3.9 1.5l2.7-2.6C16.9 3.2 14.7 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12s4.4 9.8 9.8 9.8c5.7 0 9.4-4 9.4-9.6 0-.6-.1-1.1-.2-2H12z"/></svg>`;

function toast(s){$("#toast").textContent=s;clearTimeout(toast.t);toast.t=setTimeout(()=>$("#toast").textContent="",2200)}
function status(){const n=$("#status");n.innerHTML=issue?`${E(issue)} ${btn("retry","Thử lại","light")}`:"";}
function cache(){if(scope)try{localStorage.setItem("fitlog:"+scope,JSON.stringify({days,queue}));}catch{issue="Bộ nhớ máy đã đầy. Giữ trang mở đến khi đồng bộ xong.";status()}}

function renderAuthBox(){
  const box=$("#authBox");
  if(!authChecked){box.innerHTML="";return;}
  if(!user){box.innerHTML=`<button class="btn dark" data-act="signin">Đăng nhập</button>`;return;}
  const name=user.user_metadata?.full_name||user.email||"Tài khoản";
  const avatar=user.user_metadata?.avatar_url||"";
  box.innerHTML=`<div class="auth-pill">${avatar?`<img src="${E(avatar)}" alt="" referrerpolicy="no-referrer">`:""}<span class="auth-name">${E(name)}</span><button class="icon" data-act="signout" title="Đăng xuất">Thoát</button></div>`;
}

async function signInGoogle(){
  const {error}=await sb.auth.signInWithOAuth({
    provider:"google",
    options:{redirectTo:window.location.origin+window.location.pathname}
  });
  if(error)toast("Chưa mở được đăng nhập Google: "+error.message);
}

async function signOut(){
  await flush();
  await sb.auth.signOut();
  user=null;scope="";days={};queue={};photoUrls={};ready=false;issue="";
  status();render();toast("Đã đăng xuất");
}

const photoPath=(d,id)=>`${scope}/${d}/${id}.jpg`;
const photoURL=(d,id)=>photoUrls[photoPath(d,id)]||"";

async function hydratePhotos(){
  if(!user||!scope)return;
  const paths=[];
  for(const [d,v] of Object.entries(days)){
    for(const m of v.meals||[]){
      if(m.photo){
        const p=photoPath(d,m.photo);
        if(!photoUrls[p])paths.push(p);
      }
    }
  }
  if(!paths.length)return;
  const {data,error}=await sb.storage.from("meal-photos").createSignedUrls(paths,3600);
  if(error||!data)return;
  let updated=false;
  for(const item of data){
    if(item.signedUrl&&item.path){photoUrls[item.path]=item.signedUrl;updated=true;}
  }
  if(updated)render();
}

async function load(){
  if(!user){ready=false;render();return;}
  const who=user.id;
  if(scope!==who){
    scope=who;days={};queue={};photoUrls={};
    try{const c=JSON.parse(localStorage.getItem("fitlog:"+scope));if(c){days=c.days||{};queue=c.queue||{};}}catch{}
  }
  ready=true;render();
  try{
    const {data,error}=await sb.from("fitlog_days").select("day,data");
    if(error)throw error;
    for(const row of data||[]){
      if(!queue[row.day])days[row.day]=row.data;
    }
    issue="";cache();status();render();
    void hydratePhotos();
    void flush();
  }catch{
    issue="Chưa đồng bộ được với máy chủ. Dữ liệu đang lưu trên máy.";status();
  }
}

function save(){
  if(!ready||!user)return;
  queue[date]=uid();cache();clearTimeout(delayed);delayed=setTimeout(flush,300);
}

async function flush(){
  if(busy||!ready||!user)return;
  const pending=Object.keys(queue);
  if(!pending.length)return;
  busy=true;
  try{
    for(const d of pending){
      const tag=queue[d];
      const {error}=await sb.from("fitlog_days").upsert(
        {user_id:user.id,day:d,data:days[d],updated_at:new Date().toISOString()},
        {onConflict:"user_id,day"}
      );
      if(error)throw error;
      if(queue[d]===tag)delete queue[d];
      cache();
    }
    issue="";status();
    if(Object.keys(queue).length)setTimeout(flush,0);
  }catch{
    issue="Bản nháp đang ở trên máy. Kết nối lại để đồng bộ.";status();
  }finally{busy=false;}
}

function edit(fn){if(!user){toast("Đăng nhập Google để lưu lịch trình riêng");return false}if(!ready){toast("Đang mở nhật ký…");return false}let d=days[date]??=blank();fn(d);save();return true}
window.addEventListener("online",()=>{if(user){ready?flush():load();}void garminRefresh();});
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&!busy&&!dlg&&user){load();void garminRefresh()}});
const btn=(action,label,style="light",val="")=>`<button class="btn ${style}" data-act="${action}" data-val="${E(val)}">${E(label)}</button>`;
const chip=(act,label,val,on=false)=>`<button class="pill ${on?"on":""}" data-act="${act}" data-val="${E(val)}">${E(label)}</button>`;
const sel=(name,label,list,v)=>`<label class="field">${E(label)}<select data-choice="${name}">${list.map(x=>`<option ${x===v?"selected":""}>${E(x)}</option>`).join("")}</select></label>`;
const head=(t,extra="")=>`<div class="between"><h2>${E(t)}</h2>${extra}</div>`,card=s=>`<section class="card">${s}</section>`,empty=s=>`<p class="empty">${E(s)}</p>`;
function open(kind,title,contents){dlg=kind;body.innerHTML=`<div class="between dialoghead"><h2>${E(title)}</h2>${btn("close","✕","light")}</div>`+contents;if(!modal.open)modal.showModal()}
function close(){dlg="";modal.close();newImage=null;render()}
modal.addEventListener("cancel",()=>{dlg="";newImage=null;render()});
function navigate(t){tab=t in tabs?t:"home";history.replaceState(null,"","#"+tab);render();scrollTo(0,0)}
function specs(t,o){const a=[],add=(name,group,n=3)=>a.push({name,group,n});if(t==="pull"){add("Single-Arm High Row","Xô");add("Chest-Supported Row","Xô");add("Linear Bent-Over Row","Cơ thang");add(o.traps,"Cơ thang")}if(t==="push"){add(o.fly,"Ngực");add(o.incline,"Ngực trên");add("Flat Bench Press","Ngực",2)}if(t!=="abs"){if(o.legs==="Chỉ Squat")add("Squat","Chân");else{add(o.front,"Đùi trước");add(o.back,"Đùi sau")}add(t==="pull"?"Biceps Curl":"Triceps Pushdown",t==="pull"?"Tay trước":"Tay sau")}if(t==="abs"||o.abs!=="Tập bụng riêng")add(o.abs==="Tập bụng riêng"?"Crunch":o.abs,"Bụng");return a}
const sessions=()=>Object.entries(days).sort(([a],[b])=>a.localeCompare(b)).flatMap(([d,v])=>v.sessions.map(w=>({d,w})));
function historySets(name,exclude=""){return sessions().filter(({d,w})=>d<=date&&w.id!==exclude).flatMap(({d,w})=>w.lifts.filter(l=>l.name===name&&l.sets.some(s=>s.done)).map(l=>({d,sets:l.sets.filter(s=>s.done)})))}
const done=w=>w.lifts.flatMap(l=>l.sets).filter(s=>s.done),val=x=>Number(String(x).replace(",",".")),vol=sets=>sets.reduce((n,s)=>n+val(s.kg)*val(s.reps),0);
const modalW=()=>K().sessions.find(w=>w.id===activeId);
function week(){const start=shift(date,-((dt(date).getUTCDay()+6)%7));return card(head("Lịch tuần",`<div>${btn("week","‹","light","-7")} ${btn("week","›","light","7")}</div>`)+`<div class="days">${["T2","T3","T4","T5","T6","T7","CN"].map((n,i)=>{let d=shift(start,i),p=days[d]?.sessions?.[0]?.type||days[d]?.plan;return `<button class="day ${d===date?"on":""}" data-act="day" data-val="${d}"><small>${n}</small><b>${+d.slice(8)}</b><small>${p==="rest"?"Nghỉ":p==="pull"?"Pull":p==="push"?"Push":p==="abs"?"Bụng":d===nowDay()?"Hôm nay":"—"}</small></button>`}).join("")}</div><div class="actions">${btn("plan","Xếp lịch · "+short(date))}</div>`)}
function workoutCard(){const day=K();return card(head("Buổi tập",btn("plan","Lịch","light"))+ (day.sessions.length?day.sessions.map(w=>`<button class="line" data-act="log" data-val="${w.id}"><b>${routines[w.type]}</b><small>${done(w).length} set · ${nf(vol(done(w)))} kg · ${w.finished?"Đã xong":"Tiếp tục"}</small></button>`).join(""):`<small>LỊCH NGÀY ${short(date)}</small><h3>${routines[day.plan]||(day.plan==="rest"?"Ngày nghỉ":"Chưa xếp lịch")}</h3>`)+`<div class="actions">${Object.keys(routines).map(t=>chip("build",routines[t],t)).join("")}</div>`)}
function reminders(){const d=K();return card(head("Nhắc bổ sung")+[["Sáng","Kẽm","Vitamin D"],["Tối","Dầu cá"],...(d.mode==="PSMF"?[["Ngày PSMF","Magie"]]:[])].map(([t,...list])=>`<div class="line"><small>${t}</small><div class="actions">${list.map(s=>chip("supp",(d.checks.includes(s)?"✓ ":"")+s,s,d.checks.includes(s))).join("")}</div></div>`).join("")+btn("calendar","Nhắc qua ứng dụng lịch"))}
function meals(){const d=K();return card(head("Bữa ăn trong ngày",btn("meal","+"))+mealTypes.map(type=>{const a=d.meals.filter(m=>m.type===type);return a.length?a.map(m=>mealRow(m,date)).join(""):`<button class="line" data-act="meal" data-val="${type}"><b>${type}</b><small>Chưa ghi ＋</small></button>`}).join(""))}
function mealRow(m,day){const src=m.photo?photoURL(day,m.photo):"";return `<button class="line" data-act="editmeal" data-val="${day}|${E(m.id)}">${src?`<img class="thumb" src="${src}" alt="${E(m.type)}">`:""}<span class="fill"><b>${E(m.name||m.type)}</b><small>${E(m.time)} · ${E(m.type)}</small></span></button>`}


let garminConnected=false, garminDataByDate={}, garminLoading=false, garminPending=false, garminError="", garminStamp={};
async function garminStatus(){
  try {
    const r=await fetch("/api/garmin/status",{cache:"no-store"});
    if(r.ok){garminConnected=(await r.json()).connected;if(garminConnected)await garminRefresh();else render();}
  }catch{}
}
async function garminRefresh(force=false){
  if(!garminConnected)return;
  if(garminLoading){garminPending=true;return;}
  if(!force && Date.now()-(garminStamp[date]||0)<60000)return;
  const requested=date;
  garminLoading=true;garminError="";render();
  try {
    const r=await fetch("/api/garmin/day?day="+encodeURIComponent(requested),{cache:"no-store"});
    const result=await r.json();
    if(!r.ok)throw Error(result.error||"Chưa lấy được dữ liệu Garmin.");
    if(!garminConnected)return;
    garminDataByDate[requested]=result;
    garminStamp[requested]=Date.now();
  } catch(error){garminError=error.message||"Chưa lấy được dữ liệu Garmin.";}
  finally {
    garminLoading=false;render();
    if(garminPending || date!==requested){garminPending=false;void garminRefresh();}
  }
}
function garminControls(){
  if(!garminConnected)return '<div class="line"><span><b>Garmin Connect</b><small>Kết nối để tự hiển thị dữ liệu đồng hồ.</small></span>'+btn("garminopen","Kết nối")+'</div>';
  const info=garminLoading?"Đang cập nhật…":garminError||"Tự cập nhật khi mở site";
  return '<div class="line"><span><b>Garmin Connect</b><small>'+E(info)+'</small></span>'+btn("garminrefresh","Cập nhật")+'</div><div class="actions">'+btn("garmindisconnect","Ngắt kết nối")+'</div>';
}
function garminConnect(){
 open("garmin","Kết nối Garmin",'<p>Đăng nhập Garmin Connect và tạo Personal API key. Sau đó nhập khóa vào ô dưới đây.</p><p><a href="https://connect.garmin.com/app/settings/personalApiToken" target="_blank" rel="noopener noreferrer">Mở Garmin Connect để tạo khóa</a></p><form id="garminform"><label class="field">Personal API key<input id="garminKey" type="password" autocomplete="off" required minlength="8" maxlength="2048" placeholder="Dán khóa Garmin vào đây"></label><button class="btn" id="garminSave">Kết nối Garmin</button><p id="garminError" role="alert"></p></form>');
}

function activity(){
  const d=K(), synced=garminDataByDate[date], steps=synced?.steps ?? d.steps;
  const stepsLabel=synced?.steps != null?"Garmin":d.steps!=null?"Đã nhập":"Chưa ghi";
  const garminActivities=(synced?.activities||[]).map(a=>'<div class="line"><span><b>'+E(a.name)+'</b><small>Garmin'+(a.type?' · '+E(a.type.replaceAll("_"," ")):'')+(a.start?' · '+E(a.start.slice(11,16)):'')+'</small></span><small>'+nf(a.minutes)+' phút</small></div>').join("");
  const manual=d.sports.map(s=>'<button class="line" data-act="sport" data-val="'+E(s.id)+'"><span><b>'+E(s.name)+'</b><small>Nhập thủ công</small></span><small>'+nf(s.minutes)+' phút</small></button>').join("");
  return card(head("Vận động",btn("sport","+ Thể thao"))+
    '<button class="line" data-act="steps"><span>Số bước <small>'+stepsLabel+'</small></span><b>'+(steps==null?"Ghi bước":nf(steps)+" bước")+'</b></button>'+
    (d.steps!=null && synced?.steps!=null?'<small>Số bước đã nhập: '+nf(d.steps)+'</small>':"")+
    garminActivities+manual+(!garminActivities&&!manual?empty(garminLoading?"Đang tải hoạt động…":"Chưa có môn thể thao trong ngày."):"")+
    (synced?.truncated?'<small>Hiển thị 100 hoạt động Garmin đầu tiên.</small>':"")+garminControls());
}
function archives(type){let a=Object.keys(days).sort().reverse().filter(d=>type==="meals"?days[d].meals.length:type==="activity"?days[d].sports.length||days[d].steps!=null:days[d].sessions.length);return card(head(type==="meals"?"Lịch sử ăn uống":type==="activity"?"Lịch sử vận động":"Lịch sử tập")+`<div class="history">${a.length?a.map(d=>`<details><summary>${E(full(d))}</summary>${type==="meals"?days[d].meals.map(m=>mealRow(m,d)).join(""):type==="activity"?`${nf(days[d].steps)} bước · ${days[d].sports.map(s=>E(s.name)+" "+s.minutes+" phút").join(", ")} ${btn("day","Xem ngày","light",d)}`:days[d].sessions.map(w=>btn("historyLog",routines[w.type]+" · "+done(w).length+" set","light",d+"|"+w.id)).join("")}</details>`).join(""):empty("Chưa có dữ liệu.")}</div>`)}
function modePanel(){const d=K();const prev=days[shift(date,-1)]?.meals.map(m=>m.time).sort().at(-1),first=d.meals.map(m=>m.time).sort()[0],minutes=t=>Number(t.slice(0,2))*60+Number(t.slice(3)),gap=prev&&first?1440-minutes(prev)+minutes(first):null;return card(head("Kiểu ăn trong ngày")+`<div class="actions">${modes.map(m=>chip("mode",m,m,d.mode===m)).join("")}</div><p class="sub">${d.mode==="Meal đủ"?"Sáng và trưa ghi bữa protein cùng rau. Bữa tối tùy chọn.":d.mode==="PSMF"?"Ba bữa protein cùng rau. Có thêm mục magie trong nhắc bổ sung.":d.mode==="Meal nhịn"?(gap!=null?`Cách hai bữa ${Math.floor(gap/60)} giờ ${gap%60} phút (${prev} → ${first}). `:"Ghi giờ bữa cuối hôm trước và bữa đầu hôm nay. ")+"Mốc cá nhân 16–18 giờ.":""}</p>`)}

function render(){
  renderAuthBox();
  const nav=Object.entries(tabs).map(([k,v])=>`<button data-tab="${k}" class="navbtn ${tab===k?"on":""}">${v}</button>`).join("");
  $("#nav").innerHTML=nav;$("#mobile").innerHTML=nav;$("#date").value=date;$("#dateText").textContent="▦  "+(date===nowDay()?"Hôm nay":short(date))+"  ﹀";
  if(!authChecked){root.innerHTML=`<div class="login-wrap"><div class="login-card"><p>Đang kiểm tra tài khoản…</p></div></div>`;return;}
  if(!user){
    root.innerHTML=`<section class="hero"><div class="eyebrow">${full(date)}</div><h1>Nhật ký<br><em>tập luyện.</em></h1><p style="max-width:460px;margin:0 0 18px;opacity:.92">Đăng nhập bằng Google để tạo lịch trình riêng và tự động lưu toàn bộ tiến trình tập luyện, bữa ăn trên mọi thiết bị.</p><div class="actions"><button class="btn" data-act="signin">${googleSvg} Tiếp tục với Google</button></div></section>`;
    return;
  }
  const d=K();
  const sets=d.sessions.flatMap(done),hero=`<section class="hero"><div class="eyebrow">${full(date)}</div><h1>Nhật ký<br><em>tập luyện.</em></h1><div class="actions">${btn("begin",d.sessions.some(w=>!w.finished)?"▶  Tiếp tục tập":"▶  Bắt đầu tập","")}${btn("meal","Ghi bữa ăn","glass")}</div></section>`;
  const stats=`<div class="stats">${[["✓","Set đã tập",sets.length,"set","workout"],["▱","Tổng volume",nf(vol(sets)),"kg","progress"],["◷","Bữa đã ghi",new Set(d.meals.map(m=>m.type)).size,"/ 3 bữa","meals"],["〽","Số bước",(garminDataByDate[date]?.steps ?? d.steps)==null?"—":nf(garminDataByDate[date]?.steps ?? d.steps),"bước","activity"]].map(([i,t,v,u,k])=>`<button class="metric" data-tab="${k}"><span class="tile">${i}</span><span><small>${t}</small><strong>${v} <em>${u}</em></strong></span></button>`).join("")}</div>`;
  root.innerHTML=(tab==="home"?hero+stats+`<h2 class="title">Nhật ký ${date===nowDay()?"hôm nay":short(date)}</h2>`:`<div class="small">${full(date)}</div><h2 class="title">${tabs[tab]}</h2>`)+`<div class="grid">${tab==="home"?week()+workoutCard()+meals()+activity()+reminders():tab==="workout"?week()+workoutCard()+archives("workout"):tab==="meals"?modePanel()+meals()+reminders()+archives("meals"):tab==="activity"?activity()+archives("activity"):progress()}</div>`;
}

function progress(){let names=[...new Set(["Single-Arm High Row","Chest-Supported Row","Linear Bent-Over Row","Flat Bench Press","Squat","Biceps Curl","Triceps Pushdown",...Object.values(opts).flat().filter(s=>!["Chỉ Squat","Đùi trước + đùi sau","Tập bụng riêng"].includes(s)),...sessions().flatMap(e=>e.w.lifts.map(l=>l.name))])].sort();const h=historySets(filterName),sets=h.flatMap(r=>r.sets),best=sets.slice().sort((a,b)=>val(b.kg)-val(a.kg)||val(b.reps)-val(a.reps))[0];const points={};for(const r of h){const v=metric==="volume"?vol(r.sets):Math.max(...r.sets.map(s=>val(s[metric])));points[r.d]=metric==="volume"?(points[r.d]||0)+v:Math.max(points[r.d]||0,v)}
const a=Object.entries(points),max=Math.max(1,...Object.values(points)),x=i=>40+(a.length===1?.5:i/(a.length-1))*480,y=v=>140-v/max*110,unit=metric==="reps"?"rep":"kg";return card(head("Kỷ lục cá nhân")+sel("exercise","Bài tập",names,filterName)+`<small>PR đến ${short(date)}</small><div class="num">${best?nf(val(best.kg))+" kg × "+best.reps+" rep":"Chưa ghi nhận"}</div>`)+card(head("Tiến bộ từng bài")+`<div class="seg">${[["kg","Mức tạ"],["reps","Rep"],["volume","Volume"]].map(([k,t])=>`<button data-act="metric" data-val="${k}" class="${metric===k?"on":""}">${t}</button>`).join("")}</div>`+(a.length?`<svg class="chart" viewBox="0 0 560 180" role="img" aria-label="Biểu đồ ${E(filterName)}">${[0,.5,1].map(f=>`<path d="M40 ${y(f*max)} H520" stroke="#dfe3d7"/><text x="2" y="${y(f*max)+4}">${nf(f*max)}</text>`).join("")}<polyline fill="none" stroke="#698730" stroke-width="3" points="${a.map(([,v],i)=>x(i)+","+y(v)).join(" ")}"/>${a.map(([d,v],i)=>`<circle cx="${x(i)}" cy="${y(v)}" r="4" fill="#5d7929"><title>${short(d)} · ${nf(v)} ${unit}</title></circle>`).join("")}<text x="25" y="165">${short(a[0][0])}</text><text x="485" y="165">${short(a.at(-1)[0])}</text></svg><div class="history">${a.slice().reverse().map(([d,v])=>`<div class="line"><span>${short(d)}/${d.slice(0,4)}</span><b>${nf(v)} ${unit}</b></div>`).join("")}</div>`:empty("Đánh dấu xong một set để xem biểu đồ.")))}
function builder(t,reset=true){chosen=t;if(reset){let last=sessions().filter(e=>e.w.type===t&&e.d<=date).at(-1)?.w.options||{};settings=Object.fromEntries(Object.entries(opts).map(([k,a])=>[k,last[k]||a[0]]));if(t==="abs"&&settings.abs==="Tập bụng riêng")settings.abs="Crunch"}
const select=(key,label)=>sel(key,label,key==="abs"&&t==="abs"?opts.abs.slice(0,2):opts[key],settings[key]);
open("builder","Chọn buổi tập",`<div class="seg">${Object.entries(routines).map(([k,v])=>`<button class="${k===t?"on":""}" data-act="build" data-val="${k}">${v}</button>`).join("")}</div><p class="sub">3 set đến failure, riêng Flat Bench Press 2 set.</p>`+(t==="push"?select("fly","Bài ngực mở đầu")+select("incline","Đẩy ngực trên"):t==="pull"?select("traps","Bài cơ thang thứ hai"):"")+(t!=="abs"?select("legs","Phần chân")+(settings.legs===opts.legs[0]?`<div class="two">${select("front","Đùi trước")}${select("back","Đùi sau")}</div>`:""):"")+select("abs","Bài bụng")+`<details><summary>${specs(t,settings).length} bài tập</summary>${specs(t,settings).map(e=>`<div class="line">${E(e.name)}<small>${e.n} set</small></div>`).join("")}</details>`+btn("start","▶ Bắt đầu buổi tập",""))}
function logger(id,i=0){activeId=id;const w=modalW();if(!w)return;openLift=i;const count=done(w).length;open("log",routines[w.type],`<small>${short(date)} · ${focus[w.type]}</small><p id="logtotal">${count} set đã ghi · ${nf(vol(done(w)))} kg volume</p>`+w.lifts.map((l,j)=>{const last=historySets(l.name,id).at(-1);return `<details ${i===j?"open":""} data-lift="${j}"><summary>${String(j+1).padStart(2,"0")}　${E(l.name)} <small>· ${E(l.group)}</small></summary><div class="sets"><small>Set</small><small>Tạ (kg)</small><small>Rep</small><small>Xong</small></div>${l.sets.map((s,k)=>`<div class="sets"><b>${k+1}</b>${["kg","reps"].map(f=>`<input aria-label="${E(l.name)} set ${k+1} ${f}" data-i="${j}" data-k="${k}" data-f="${f}" inputmode="${f==="kg"?"decimal":"numeric"}" placeholder="${f==="kg"?"kg":"rep"}" value="${E(s[f])}" ${w.finished?"disabled":""}>`).join("")}<button class="icon ${s.done?"on":""}" data-act="checkset" data-val="${j}|${k}" aria-pressed="${s.done}" ${w.finished?"disabled":""}>✓</button></div>`).join("")}<small>${last?"Buổi trước "+short(last.d)+" · "+last.sets.map(s=>E(s.kg)+" kg × "+E(s.reps)).join(" / "):"Chưa có set từ buổi trước."}</small></details>`}).join("")+`<div class="actions">${btn(w.finished?"resume":"finish",w.finished?"Chỉnh buổi tập":"Kết thúc buổi","")}${btn("deletework","Xóa buổi")}</div>`)}
function mealEditor(id="",type=""){const d=K(),m=d.meals.find(a=>a.id===id);mealId=id||uid();photoId=m?.photo||"";newImage=null;const src=photoId?photoURL(date,photoId):"";
open("meal",m?"Chỉnh bữa ăn":"Ghi bữa ăn",`<form id="mealform">${sel("mealtype","Bữa",mealTypes,m?.type||type||mealTypes.find(k=>!d.meals.some(a=>a.type===k))||mealTypes[2])}<img id="photoPreview" alt="Ảnh bữa ăn" class="preview ${src?"":"hide"}" ${src?`src="${src}"`:""}><div class="actions"><label class="btn dark">Chụp ảnh<input class="hide" data-file type="file" accept="image/*" capture="environment"></label><label class="btn light">Chọn ảnh từ máy<input class="hide" data-file type="file" accept="image/*"></label></div><label class="field">Giờ ăn<input id="mealtime" required type="time" value="${E(m?.time||nowTime())}"></label><label class="field">Món ăn hoặc ghi chú (tùy chọn nếu có ảnh)<input id="mealname" maxlength="300" value="${E(m?.name||"")}"></label><button id="savemeal" class="btn">Lưu bữa ăn</button>${m?'<button type="button" class="chip" data-act="delmeal">Xóa bữa</button>':""}<p id="photoerror" role="alert"></p></form>`)}
async function handlePhoto(file){if(!file)return;const err=$("#photoerror"),save=$("#savemeal");save.disabled=true;err.textContent="Đang xử lý ảnh…";let url=URL.createObjectURL(file);try{const im=new Image();im.src=url;await im.decode();const c=document.createElement("canvas"),s=Math.min(1,1500/Math.max(im.width,im.height));c.width=Math.max(1,Math.round(im.width*s));c.height=Math.max(1,Math.round(im.height*s));const ctx=c.getContext("2d");ctx.fillStyle="white";ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(im,0,0,c.width,c.height);newImage=await new Promise(r=>c.toBlob(r,"image/jpeg",.82));if(!newImage)throw Error();photoId=uid();$("#photoPreview").src=c.toDataURL("image/jpeg",.65);$("#photoPreview").classList.remove("hide");err.textContent=""}catch{err.textContent="Không đọc được ảnh. Thử JPEG, PNG hoặc WebP."}finally{URL.revokeObjectURL(url);save.disabled=false}}
function calendar(){open("calendar","Nhắc qua ứng dụng lịch",`<p>Chọn giờ rồi mở tệp trong ứng dụng lịch trên điện thoại.</p>${sel("alarm","Nhắc",K().mode==="PSMF"?["Kẽm + vitamin D và dầu cá hằng ngày","Magie riêng ngày "+short(date)]:["Kẽm + vitamin D và dầu cá hằng ngày"],"")}<label class="field">Buổi sáng<input id="am" type="time" value="08:00"></label><label class="field">Buổi tối / magie<input id="pm" type="time" value="20:00"></label>${btn("export","Tải tệp lịch","")}`)}
function exportCal(){const mg=$('[data-choice="alarm"]').selectedIndex===1,stamp=new Date().toISOString().replace(/[-:]/g,"").replace(/\.\d{3}/,""),d=date.replaceAll("-","");let a=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//FitLog//VI"];for(const [name,time,id] of mg?[["Magie",$("#pm").value,d]]:[["Kẽm + vitamin D",$("#am").value,"am"],["Dầu cá",$("#pm").value,"pm"]]){if(!time)return toast("Chọn giờ nhắc");a.push("BEGIN:VEVENT","UID:fitlog-"+id+"@private","DTSTAMP:"+stamp,"DTSTART:"+d+"T"+time.replace(":","")+"00","DURATION:PT5M","SUMMARY:FitLog · "+name,...(mg?[]:["RRULE:FREQ=DAILY"]),"BEGIN:VALARM","TRIGGER:PT0M","ACTION:DISPLAY","DESCRIPTION:"+name,"END:VALARM","END:VEVENT")}a.push("END:VCALENDAR");let link=document.createElement("a");link.href=URL.createObjectURL(new Blob([a.join("\r\n")+"\r\n"],{type:"text/calendar"}));link.download="FitLog-"+(mg?date:"hang-ngay")+".ics";link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1500)}
document.addEventListener("click",e=>{const nav=e.target.closest("[data-tab]");if(nav)return navigate(nav.dataset.tab);const el=e.target.closest("[data-act]");if(!el)return;const a=el.dataset.act,v=el.dataset.val||"",d=K();
if(a==="signin"){void signInGoogle();return}
if(a==="signout"){void signOut();return}
if(a==="retry"){ready?flush():load();return}
if(a==="close")return close();if(a==="day"||a==="week"){date=a==="day"?v:shift(date,+v);render();void garminRefresh();return}if(a==="metric"){metric=v;render();return}if(!user){toast("Đăng nhập Google để bắt đầu");return}if(!ready){toast("Đang mở nhật ký…");return}
if(a==="garminopen")return garminConnect();
if(a==="garminrefresh"){void garminRefresh(true);return}
if(a==="garmindisconnect"){if(confirm("Ngắt kết nối Garmin khỏi FitLog?")){fetch("/api/garmin/connect",{method:"DELETE"}).then(r=>{if(!r.ok)throw Error();garminConnected=false;garminDataByDate={};garminStamp={};garminError="";render();toast("Đã ngắt kết nối")}).catch(()=>toast("Chưa ngắt được kết nối."))}return}
if(a==="plan")return open("plan","Xếp lịch · "+short(date),Object.entries({...routines,rest:"Nghỉ tập tạ","":"Để trống"}).map(([k,t])=>`<button class="choice ${d.plan===k?"on":""}" data-act="setplan" data-val="${k}"><b>${t}</b><small>${focus[k]||""}</small></button>`).join(""));
if(a==="setplan"){edit(d=>d.plan=v);return close()}
if(a==="build")return builder(v);if(a==="begin"){const w=d.sessions.find(w=>!w.finished);return w?logger(w.id):builder(d.plan in routines?d.plan:"pull")}
if(a==="start"){const w={id:uid(),type:chosen,options:{...settings},finished:false,lifts:specs(chosen,settings).map(l=>{let prev=historySets(l.name).at(-1)?.sets;return {...l,sets:Array.from({length:l.n},(_,i)=>({kg:prev?.[Math.min(i,prev.length-1)]?.kg??(l.group==="Bụng"?"0":""),reps:"",done:false}))}})};edit(d=>d.sessions.push(w));return logger(w.id)}
if(a==="log")return logger(v);if(a==="historyLog"){const [day,id]=v.split("|");date=day;render();return logger(id)}
if(a==="checkset"){const [i,k]=v.split("|").map(Number),w=modalW(),s=w.lifts[i].sets[k];if(!s.done&&(!/^\d{1,4}([.,]\d{1,2})?$/.test(s.kg)||!/^[1-9]\d{0,2}$/.test(s.reps)))return toast("Nhập số kg và rep. Bài không tạ ghi 0 kg.");edit(()=>s.done=!s.done);el.classList.toggle("on",s.done);el.setAttribute("aria-pressed",s.done);$("#logtotal").textContent=done(w).length+" set đã ghi · "+nf(vol(done(w)))+" kg volume";return}
if(a==="finish"){if(!done(modalW()).length)return toast("Ghi ít nhất một set trước khi kết thúc");edit(()=>modalW().finished=true);return close()}if(a==="resume"){edit(()=>modalW().finished=false);return logger(activeId)}if(a==="deletework"){if(confirm("Xóa buổi tập cùng các set đã ghi?")){edit(d=>d.sessions=d.sessions.filter(w=>w.id!==activeId));close()}return}
if(a==="meal")return mealEditor("",v);if(a==="editmeal"){const [day,id]=v.split("|");date=day;render();return mealEditor(id)}if(a==="delmeal"){if(confirm("Xóa bữa ăn khỏi lịch sử?")){edit(d=>d.meals=d.meals.filter(m=>m.id!==mealId));close()}return}
if(a==="steps")return open("steps","Số bước · "+short(date),`<form id="stepform"><label class="field">Tổng số bước trong ngày<input type="number" id="steps" inputmode="numeric" min="0" max="250000" value="${E(d.steps??"")}"></label><button class="btn">Lưu số bước</button></form>`);
if(a==="sport"){const s=d.sports.find(x=>x.id===v);return open("sport","Ghi môn thể thao",`<form id="sportform" data-id="${E(v||uid())}">${sel("sport","Môn thể thao",sports,s?.name||"Tennis")}<label class="field">Thời lượng (phút)<input id="minutes" required type="number" inputmode="numeric" min="1" max="1440" value="${E(s?.minutes||"")}"></label><button class="btn">Lưu hoạt động</button></form>`)}
if(a==="mode"){edit(d=>d.mode=d.mode===v?"":v);return render()}if(a==="supp"){edit(d=>d.checks=d.checks.includes(v)?d.checks.filter(k=>k!==v):[...d.checks,v]);return render()}if(a==="calendar")return calendar();if(a==="export")return exportCal();
});
document.addEventListener("change",e=>{let t=e.target;if(t.id==="date"&&t.value){date=t.value;render();void garminRefresh();return}if(t.hasAttribute("data-file"))return handlePhoto(t.files[0]);if(t.dataset.choice==="exercise"){filterName=t.value;return render()}if(dlg==="builder"&&t.dataset.choice){settings[t.dataset.choice]=t.value;builder(chosen,false)}});
document.addEventListener("input",e=>{const t=e.target;if(!t.dataset.f||dlg!=="log")return;const w=modalW(),s=w.lifts[+t.dataset.i].sets[+t.dataset.k],f=t.dataset.f;if(!(f==="kg"?/^\d{0,4}([.,]\d{0,2})?$/:/^\d{0,3}$/).test(t.value)){t.value=s[f];return}edit(()=>{s[f]=t.value;s.done=false});let b=t.parentElement.querySelector("button");b.classList.remove("on");b.setAttribute("aria-pressed","false");$("#logtotal").textContent=done(w).length+" set đã ghi · "+nf(vol(done(w)))+" kg volume"});
document.addEventListener("focusin",e=>{if(e.target.dataset?.f)e.target.select()});
document.addEventListener("submit",async e=>{e.preventDefault();const f=e.target;if(f.id==="garminform"){const input=$("#garminKey"),button=$("#garminSave"),err=$("#garminError");button.disabled=true;err.textContent="Đang xác minh với Garmin…";try{const r=await fetch("/api/garmin/connect",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({key:input.value.trim()})});const result=await r.json();if(!r.ok)throw Error(result.error||"Chưa bật backend Garmin trên bản static.");input.value="";garminConnected=true;close();await garminRefresh();}catch(error){err.textContent=error.message||"Chưa kết nối được Garmin.";}finally{button.disabled=false;}return}if(f.id==="stepform"){edit(d=>d.steps=$("#steps").value===""?null:Number($("#steps").value));return close()}if(f.id==="sportform"){let s={id:f.dataset.id,name:$('[data-choice="sport"]').value,minutes:Number($("#minutes").value)};edit(d=>d.sports=[...d.sports.filter(x=>x.id!==s.id),s]);return close()}
if(f.id==="mealform"){const b=$("#savemeal"),err=$("#photoerror"),m={id:mealId,type:$('[data-choice="mealtype"]').value,time:$("#mealtime").value,name:$("#mealname").value.trim(),photo:photoId};if(!m.name&&!m.photo)return err.textContent="Thêm ảnh hoặc tên món.";b.disabled=true;try{if(newImage){const p=photoPath(date,m.photo);const {error}=await sb.storage.from("meal-photos").upload(p,newImage,{contentType:"image/jpeg",upsert:true});if(error)throw error;photoUrls[p]=URL.createObjectURL(newImage);}edit(d=>d.meals=[...d.meals.filter(x=>x.id!==m.id),m]);close();toast("Đã ghi bữa ăn")}catch{err.textContent="Chưa lưu được ảnh. Kiểm tra mạng rồi thử lại.";b.disabled=false}}});

tab=location.hash.slice(1) in tabs?location.hash.slice(1):"home";
render();

sb.auth.getSession().then(({data:{session}})=>{
  user=session?.user||null;
  authChecked=true;
  if(user){void load();void garminStatus();}
  else render();
});

sb.auth.onAuthStateChange((_event,session)=>{
  const nextUser=session?.user||null;
  const changed=(nextUser?.id||null)!==(user?.id||null);
  user=nextUser;
  authChecked=true;
  if(changed){
    if(user){void load();void garminStatus();}
    else{scope="";days={};queue={};photoUrls={};ready=false;render();}
  }
});

setInterval(()=>{if(document.visibilityState==="visible" && garminConnected)void garminRefresh();},300000);
