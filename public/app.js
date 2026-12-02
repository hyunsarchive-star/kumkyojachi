// =====================================================================
//  우리 학교 학생자치회 — 화면과 기능
//  (데이터 저장은 api.js 를 통해 서버 /api 로 보내요)
// =====================================================================
const GRADES = [
  // council: 전교회의 출결에 들어가는지 · officers: 학급 임원(회장·부회장)이 있는지 · homeroom: 담임 선생님 성함을 적는지
  {g:1, classes:3, council:false, officers:false, homeroom:true},   // 1학년: 임원 없음, 담임 선생님이 관리
  {g:2, classes:3, council:false, officers:true,  homeroom:true},   // 2~3학년: 담임 선생님이 관리 (전교회의 출결에는 들어가지 않아요)
  {g:3, classes:3, council:false, officers:true,  homeroom:true},
  {g:4, classes:4, council:true,  officers:true,  homeroom:false},
  {g:5, classes:4, council:true,  officers:true,  homeroom:false},
  {g:6, classes:5, council:true,  officers:true,  homeroom:false},
];
const MONTHS = [3,4,5,6,7,8,9,10,11,12,1,2];
const TABS = [
  {id:"notice",   label:"선생님 안내",   who:"교사"},
  {id:"activity", label:"월별 활동",     who:"학생"},
  {id:"school",   label:"전교회의 결과", who:"교사"},
  {id:"suggest",  label:"건의사항",      who:"학생"},
  {id:"pledge",   label:"전교임원 공약", who:"교사"},
  {id:"meeting",  label:"학급회의 결과", who:"학생"},
];
const COLL = {notice:"notices", school:"schoolMeetings", meeting:"meetings", activity:"activities", suggest:"suggestions", agenda:"agendas", send:"sends", msg:"councilMsgs", reply:"councilReplies", poster:"posters"};
/* 기지개 체조 체크표: 달마다 하나씩 (다음 달을 이어서 하려면 여기에 한 줄 추가) */
const CHALLENGES = {
  10:{year:2026, month:10, key:"2026-10", title:"기지개 체조", goal:2,
      desc:"10월 전교회의 결정: 중간놀이 시간에 주 2번 이상 기지개 체조를 해요.",
      holidays:{5:"개천절 대체휴일", 9:"한글날"}, holidayNote:"주말과 휴일(5일 개천절 대체휴일, 9일 한글날)은 빠져 있어요."},
  11:{year:2026, month:11, key:"2026-11", title:"기지개 체조", goal:2, prev:10,
      desc:"11월에도 이어서 해요: 중간놀이 시간에 주 2번 이상 기지개 체조!",
      holidays:{}, holidayNote:"주말은 빠져 있어요."},
};
function curChallenge(){ const t=new Date(); return (t.getFullYear()===2026 && CHALLENGES[t.getMonth()+1]) || CHALLENGES[t<new Date(2026,9,1)?10:11]; }
function exDays(id, ch){ return new Set(((state.exercise[ch.key])||{})[id]||[]); }
const ROLES = [["president","회장"],["vpBoy","남자 부회장"],["vpGirl","여자 부회장"]];
const ALL_CLASSES = GRADES.flatMap(({g,classes})=>Array.from({length:classes},(_,i)=>`${g}-${i+1}`));
const gradeDef = g => GRADES.find(x=>x.g===g) || {};
const COUNCIL_GRADES = GRADES.filter(x=>x.council);   // 전교회의에 오는 학년 (4~6학년)
const COUNCIL_CLASSES = COUNCIL_GRADES.flatMap(({g,classes})=>Array.from({length:classes},(_,i)=>`${g}-${i+1}`));
const MEETING_PLAN = [
  {date:"2026-09-30", time:"오후 2시", place:""},
  {date:"2026-10-28", time:"중간놀이 시간", place:"2층 6-1반 옆 회의실", special:"평소와 시간·장소가 달라요"},
  {date:"2026-11-25", time:"오후 2시", place:"6-2반"},
  {date:"2026-12-23", time:"오후 2시", place:"6-2반"},
];
const STATUS = {new:"접수", review:"검토 중", done:"답변 완료"};

const state = {
  db:null, teacher:false, dbReady:false, dbFailed:false,
  data:{notices:[], schoolMeetings:[], meetings:[], activities:[], suggestions:[], agendas:[], sends:[], councilMsgs:[], councilReplies:[], ringApply:[], ringScores:[], ringSchedule:[], rentals:[], posters:[]},
  ctab:"pledge", sFilter:"all", agendaDraft:null, editing:null,
  pins:{classes:{}, council:{}}, pinsLoaded:false, pinsExists:false, units:new Set(), councilUser:null, lockErr:"",
  backupMeta:null, fileMeta:null, restorePending:null, busy:"", sendFile:null, downloads:null,
  homeComposing:false, route:"home", loginErr:"", exSaving:false, adminConfigured:true,
  exercise:{}, officers:{}, pledges:{}, attendance:{}, dtab:"classes", attDate:null, attSaving:false,
  classId:null, tab:"notice", month:null, composing:false, confirmDel:null, readOnly:false,
};
state.month = new Date().getMonth()+1;

/* ---------- helpers ---------- */
function h(tag, attrs={}, ...kids){
  const el = document.createElement(tag);
  for (const [k,v] of Object.entries(attrs||{})){
    if (v==null || v===false) continue;
    if (k==="class") el.className=v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k==="text") el.textContent=v;
    else el.setAttribute(k, v===true?"":v);
  }
  for (const kid of kids.flat()){
    if (kid==null || kid===false) continue;
    el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return el;
}
const gradeOf = id => Number(id.split("-")[0]);
const fmtDate = ts => { if(!ts) return ""; const d=new Date(ts); return `${d.getMonth()+1}월 ${d.getDate()}일`; };
const fmtYmd = s => { if(!s) return ""; const [y,m,d]=s.split("-"); return `${Number(m)}월 ${Number(d)}일`; };
function toast(msg){ const t=document.getElementById("toast"); t.textContent=msg; t.hidden=false; clearTimeout(toast._t); toast._t=setTimeout(()=>t.hidden=true,2400); }
function forClass(list, id){ return list.filter(d=>d.classId===id); }
function noticesFor(id){ return state.data.notices.filter(d=>d.classId===id || d.classId==="all"); }
function unansweredCount(id){ return forClass(state.data.suggestions,id).filter(s=>s.status!=="done").length; }

/* ---------- routing ---------- */
function readHash(){
  if (location.hash==="#teacher"){ state.route="teacher"; state.classId=null; return; }
  if (location.hash==="#council"){ state.route="council"; state.classId="council"; return; }
  const m = location.hash.match(/^#c([1-6])-(\d)$/);
  if (m){
    const g=Number(m[1]), c=Number(m[2]);
    const def = GRADES.find(x=>x.g===g);
    if (def && c>=1 && c<=def.classes){ state.classId=`${g}-${c}`; state.route="class"; return; }
  }
  state.classId=null; state.route="home";
}
function go(id){
  state.composing=false; state.homeComposing=false; state.editing=null; state.confirmDel=null; state.posterDraft=null;
  if (!id || id==="teacher" || id==="council") state.posterJump=false;
  if (id==="teacher"){ location.hash="teacher"; }
  else if (id==="council"){ location.hash="council"; }
  else if (id){ location.hash = "c"+id; }
  else { history.pushState("", "", location.pathname+location.search); state.classId=null; state.route="home"; render(); }
  window.scrollTo(0,0);
}
addEventListener("hashchange", ()=>{ readHash(); state.composing=false; render(); });

/* ---------- render ---------- */
function render(){
  const app=document.getElementById("app");
  let v;
  if (state.route==="class") v = needsLock(state.classId) ? lockView(state.classId) : classView();
  else if (state.route==="teacher") v = teacherView();
  else if (state.route==="council") v = (!state.teacher && !state.councilUser) ? councilLogin() : councilView();
  else v = homeView();
  // 사진을 고르는 등 화면을 다시 그릴 때, 쓰던 글이 지워지지 않게 그대로 옮겨요.
  const keep={};
  app.querySelectorAll("form[data-key]").forEach(f=>{
    const vals={}; f.querySelectorAll("input[id],textarea[id],select[id]").forEach(el=>{
      if (el.type==="file") return; vals[el.id] = (el.type==="checkbox") ? {c:el.checked} : {v:el.value};
    }); keep[f.dataset.key]=vals;
  });
  app.replaceChildren(v);
  app.querySelectorAll("form[data-key]").forEach(f=>{
    const vals=keep[f.dataset.key]; if (!vals) return;
    for (const [id,o] of Object.entries(vals)){ const el=f.querySelector("#"+CSS.escape(id)); if (!el) continue; if ("c" in o) el.checked=o.c; else el.value=o.v; }
  });
  // 첫 화면 ‘포스터 제출하러 가기’로 들어오면 12월 제출 칸까지 내려가요
  if (state.posterJump && state.route==="class" && document.getElementById("poster")){
    state.posterJump=false;
    setTimeout(()=>document.getElementById("poster")?.scrollIntoView({behavior:"smooth",block:"start"}),60);
  }
}

function roleBadge(){
  if (state.teacher) return h("div",{class:"topbar"},
    h("span",{class:"role teacher"},"선생님 모드"),
    h("button",{class:"linkbtn",onclick:()=>go("teacher")},"교사 화면"),
    h("button",{class:"linkbtn",onclick:logout},"로그아웃"));
  return h("div",{class:"topbar"}, h("span",{class:"role"},"학생 화면"),
    h("button",{class:"linkbtn",onclick:()=>go("teacher")},"교사 로그인"));
}

/* ---------- 학생자치회 임원 선거 현수막 (첫 화면 맨 위) ---------- */
const ELECTION = { until:"2026-12-17",
  banner: window.ELECTION_BANNER_SRC || "img/election-banner.jpg",
  poster: window.ELECTION_POSTER_SRC || "img/election-poster.jpg",
  alt:"2027학년도 1학기 학생자치회 임원 선거 - 우리의 한 표로 만드는 학교. 후보자등록 12월 2일(수)~4일(금), 선거운동 12월 14일(월)~17일(목), 합동소견발표회·투표·개표 및 공고 12월 17일(목)" };
function electionBanner(){
  if (todayYmd()>ELECTION.until) return null;
  return h("button",{class:"elbanner",type:"button","aria-label":"학생자치회 임원 선거 포스터 크게 보기",onclick:()=>openElectionPoster()},
    h("img",{src:ELECTION.banner,alt:ELECTION.alt}),
    h("span",{class:"el-hint"},"눌러서 포스터 크게 보기"));
}
function openElectionPoster(){ openLightbox(ELECTION.poster, ELECTION.alt, "학생자치회 임원 선거 포스터"); }

/* 사진 크게 보기 (선거 포스터·학생 포스터 같이 써요) */
let lightboxBack=null;
function openLightbox(src, alt, label, extra){
  closeLightbox();
  lightboxBack=document.activeElement;
  const box=h("div",{class:"elmodal",id:"elmodal",role:"dialog","aria-modal":"true","aria-label":label||alt||"사진 크게 보기",onclick:e=>{ if(e.target.id==="elmodal") closeLightbox(); }},
    h("div",{class:"el-inner"},
      h("div",{class:"el-bar"}, extra||null, h("button",{class:"btn small el-close",type:"button",onclick:closeLightbox},"닫기 ✕")),
      h("img",{src,alt:alt||""})));
  document.body.append(box); document.body.style.overflow="hidden";
  box.querySelector(".el-close").focus();
  document.addEventListener("keydown", lightboxEsc);
}
function lightboxEsc(e){ if (e.key==="Escape") closeLightbox(); }
function closeLightbox(){
  const m=document.getElementById("elmodal"); if (!m) return;
  m.remove(); document.body.style.overflow=""; document.removeEventListener("keydown", lightboxEsc);
  if (lightboxBack && document.contains(lightboxBack)) lightboxBack.focus();
  lightboxBack=null;
}

function homeView(){
  const latestAll = state.data.notices.filter(n=>n.classId==="all")[0];
  return h("div",{},
    electionBanner(),
    h("header",{class:"top"},
      h("div",{},
        h("div",{class:"eyebrow"},"2026학년도 2학기"),
        h("h1",{},"우리 학교 학생자치회"),
        h("p",{class:"muted",style:"margin:6px 0 0"},"우리 반 명패를 눌러 들어가세요. 안내를 확인하고, 회의 결과·활동·건의사항을 남길 수 있어요.")
      ),
      roleBadge()
    ),
    posterHomeBanner(),
    scheduleBlock(true),
    ringHomeBanner(),
    latestAll ? h("div",{class:"notice-strip"},
      h("span",{class:"tag"},"전체 안내"),
      h("p",{}, h("strong",{},latestAll.title), "  ", h("span",{class:"muted"},fmtDate(latestAll.createdAt)))
    ) : null,
    isChallengeMonth() ? h("div",{class:"promise"},
      h("span",{class:"tag"},`${curChallenge().month}월 우리 학교 약속`),
      h("p",{},"중간놀이 시간에 ", h("strong",{},"주 2번 이상 기지개 체조"), `! 반 페이지 → 월별 활동 → ${curChallenge().month}월에서 한 날을 체크해요.`)
    ) : null,
    statusBanner(),
    h("section",{class:"floor council-floor"},
      h("div",{}, h("h2",{},"전교임원"), h("div",{class:"sub"},"회장 1 · 부회장 2")),
      h("div",{class:"door cdoor"},
        h("div",{class:"cplates"}, SCHOOL_ROLES.map(([k,l])=>h("button",{class:"plate cpick","aria-label":`${l} 로그인`,onclick:()=>openCouncilAs(k)},
          h("span",{},l), h("b",{}, officerLabel(k)), h("small",{}, state.councilUser===k ? "로그인 중 · 들어가기 →" : "눌러서 로그인 →")))),
        h("div",{class:"meta"}, h("span",{},"내 이름을 눌러 로그인해요 · 공약 · 회의 안건 · 전교 건의 · 활동 기록 · 선생님께 보내기"),
          h("button",{class:"linkbtn",onclick:()=>go("council")},"둘러보기 →"))
      )
    ),
    h("div",{class:"hall"},
      [...GRADES].sort((a,b)=>(a.g>=4?0:1)-(b.g>=4?0:1) || a.g-b.g).map(({g,classes})=>   // 4~6학년 먼저, 1~3학년 아래
        h("section",{class:`floor g${g}`},
          h("div",{}, h("h2",{},`${g}학년`), h("div",{class:"sub"},`${classes}개 반`)),
          h("div",{class:"doors"},
            Array.from({length:classes},(_,i)=>{
              const id=`${g}-${i+1}`;
              const open=unansweredCount(id);
              const posts=forClass(state.data.meetings,id).length+forClass(state.data.activities,id).length+forClass(state.data.suggestions,id).length;
              return h("button",{class:"door","aria-label":`${g}학년 ${i+1}반 들어가기`,onclick:()=>go(id)},
                h("div",{class:"plate"}, h("b",{},`${g}-${i+1}`), h("span",{},"반")),
                h("div",{class:"meta"},
                  h("span",{}, state.dbReady ? `기록 ${posts}개` : " "),
                  state.teacher && open ? h("span",{class:"new"},`건의 ${open}`) : h("span",{},"")
                )
              );
            })
          )
        )
      )
    ),
    h("section",{class:"school-sec"},
      h("div",{class:"pane-intro"},
        h("div",{}, h("h2",{style:"font-size:26px;color:var(--ink)"},"전교회의 결과"),
          h("p",{},"전교 학생회의에서 정한 내용이에요. 올리면 모든 반 페이지에 함께 전달돼요.")),
        writeAllowed("school") && !state.homeComposing ? h("button",{class:"btn",onclick:()=>{state.homeComposing=true;render();setTimeout(()=>document.getElementById("w_topic")?.focus(),0);}},"전교회의 결과 발송") : null
      ),
      state.homeComposing && writeAllowed("school") ? schoolForm() : null,
      schoolList(3)
    )
  );
}

/* ----- 전교회의 결과 (공통) ----- */
function todayYmd(){ const t=new Date(); return `${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,"0")}-${String(t.getDate()).padStart(2,"0")}`; }
function closeCompose(){ state.composing=false; state.homeComposing=false; render(); }
function schoolForm(m){
  const v=m||{};
  return h("form",{class:"compose",style:"--gc:var(--ink)",onsubmit:e=>{e.preventDefault();
    const f=e.target;
    const body={date:f.w_date.value, topic:f.w_topic.value.trim(), result:f.w_result.value.trim(), relay:f.w_relay.value.trim(), author:f.w_author.value.trim(), classId:"all"};
    if (m) saveEdit("school", m.id, body, "수정한 내용을 모든 반에 다시 보냈어요");
    else save("school", body, null, "모든 반에 발송했어요");
  }},
    m ? h("div",{class:"info",style:"font-weight:500;color:var(--ink)"},"전교회의 결과 수정 중 · 저장하면 모든 반 페이지에 고친 내용이 보여요") : null,
    h("div",{class:"row"},
      h("label",{},"회의 날짜", h("input",{type:"date",id:"w_date",name:"w_date",required:true,value:v.date||todayYmd()})),
      h("label",{},"기록한 사람", h("input",{type:"text",id:"w_author",name:"w_author",required:true,maxlength:"30",value:v.author||"",placeholder:"예: 전교 부회장 정유나"}))
    ),
    h("label",{},"회의 주제(안건)", h("input",{type:"text",id:"w_topic",name:"w_topic",required:true,maxlength:"100",value:v.topic||"",placeholder:"예: 11월 학교 축제 반별 부스 정하기"})),
    h("label",{},"결정한 내용", h("textarea",{id:"w_result",name:"w_result",required:true,placeholder:"전교회의에서 정한 내용을 적어 주세요."}, v.result||"")),
    h("label",{},"각 반에 전달할 내용 (선택)", h("textarea",{id:"w_relay",name:"w_relay",style:"min-height:60px",placeholder:"예: 각 반 대표는 금요일까지 부스 주제를 정해 오세요."}, v.relay||"")),
    h("div",{class:"actions"},
      h("button",{type:"button",class:"btn ghost",onclick:()=>{ if(m){ state.editing=null; render(); } else closeCompose(); }},"취소"),
      h("button",{type:"submit",class:"btn"}, m ? "수정 저장" : "모든 반에 발송")
    )
  );
}
/* ----- 교사 글 수정 (안내 · 전교회의 결과) ----- */
function isEditing(kind, id){ return state.editing && state.editing.kind===kind && state.editing.id===id; }
function startEdit(kind, id){
  state.editing={kind, id}; state.noticeDraft=null; state.composing=false; state.homeComposing=false; state.confirmDel=null; render();
  setTimeout(()=>document.querySelector("form.compose input[type=text], form.compose textarea")?.focus(),0);
}
function editBtn(kind, d){
  if (!state.teacher || state.editing) return null;
  return h("button",{class:"btn small ghost",onclick:()=>startEdit(kind,d.id)},"수정");
}
function editedNote(d){ return d.editedAt ? ` · ${fmtDate(d.editedAt)} 수정됨` : ""; }
async function saveEdit(kind, id, body, msg){
  const btn=document.querySelector("form.compose button[type=submit]"); if(btn) btn.disabled=true;
  try{ await state.db.collection(COLL[kind]).doc(id).update({...body, editedAt:Date.now()}); state.editing=null; state.noticeDraft=null; render(); toast(msg); }
  catch(e){ if(btn) btn.disabled=false; toast(e?.message||"수정하지 못했어요. 다시 시도해 주세요."); }
}
function schoolList(max){
  let list=state.data.schoolMeetings.slice().sort((a,b)=>(b.date||"").localeCompare(a.date||"")||(b.createdAt-a.createdAt));
  if (max) list=list.slice(0,max);
  if (!list.length) return emptyState("아직 전교회의 결과가 없어요", state.teacher ? "‘전교회의 결과 발송’을 누르면 모든 반에 함께 전달돼요." : "전교회의가 끝나면 결과가 여기에 올라와요.");
  return h("div",{class:"list"}, list.map(m=> isEditing("school",m.id) ? schoolForm(m) : h("article",{class:"card"},
    h("div",{class:"head"}, h("h3",{},m.topic), h("span",{class:"pill all"},fmtYmd(m.date)+" 전교회의")),
    h("dl",{},
      h("dt",{},"결정"), h("dd",{},m.result),
      m.relay ? [h("dt",{},"전달"), h("dd",{},m.relay)] : null
    ),
    attendanceBlock(m.date),
    h("div",{class:"head"}, h("span",{class:"info"},`기록: ${m.author||"-"}${editedNote(m)}`), h("span",{style:"display:flex;gap:6px;flex-wrap:wrap"}, editBtn("school",m), delControls("school",m)))
  )));
}
function schoolPane(){
  return h("div",{},
    scheduleBlock(false),
    intro("전교 학생회의 결과예요. 모든 반에 똑같이 전달돼요.", "school", "전교회의 결과 발송"),
    state.composing && writeAllowed("school") ? schoolForm() : null,
    schoolList()
  );
}

function statusBanner(){
  if (state.dbFailed) return h("div",{class:"banner"},"지금은 서버에 연결할 수 없어요. 인터넷 연결을 확인하고 잠시 후 새로고침해 주세요.");
  if (!state.dbReady) return h("div",{class:"banner"},"게시판을 불러오는 중이에요…");
  if (state.readOnly) return h("div",{class:"banner"},"이 화면에서는 글을 쓸 수 없어요. 로그인이 풀렸다면 다시 들어와 주세요.");
  return null;
}

function classView(){
  const id=state.classId, g=gradeOf(id), [,c]=id.split("-");
  const counts={
    notice:noticesFor(id).length,
    school:state.data.schoolMeetings.length,
    meeting:forClass(state.data.meetings,id).length,
    activity:forClass(state.data.activities,id).length+forClass(state.data.posters,id).length,
    suggest:forClass(state.data.suggestions,id).length,
    pledge:SCHOOL_ROLES.reduce((n,[k])=>n+((state.pledges[k]?.items)||[]).length,0),
  };
  return h("div",{class:`g${g}`},
    state.teacher ? h("button",{class:"back",onclick:()=>go("teacher")},"← 교사 화면") : h("button",{class:"back",onclick:()=>go(null)},"← 전체 반 보기"),
    state.teacher ? classSwitcher(id) : null,
    !state.teacher && state.units.has(id) ? h("button",{class:"linkbtn",style:"float:right",onclick:()=>lockUnit(id)},"나가기(잠그기)") : null,
    h("div",{class:"classhead"},
      h("div",{style:"display:flex;align-items:center;gap:14px;flex-wrap:wrap"},
        h("div",{class:"plate"}, h("b",{},id)),
        h("div",{style:"display:grid;gap:4px"},
          h("h1",{style:"font-size:26px"},`${g}학년 ${c}반 자치회`),
          officerLines(id))
      ),
      roleBadge()
    ),
    statusBanner(),
    h("div",{class:"tabs",role:"tablist"},
      TABS.map(t=>h("button",{class:"tab",role:"tab","aria-selected":String(state.tab===t.id),
        onclick:()=>{state.tab=t.id;state.composing=false;state.confirmDel=null;state.editing=null;render();}},
        t.label, h("span",{class:"count"},counts[t.id]||""), h("span",{class:"who"},t.who)))
    ),
    h("div",{role:"tabpanel"}, paneFor(state.tab))
  );
}

/* 반 페이지 머리말: 회장 / 그 밑에 부회장 */
function officerLines(id){
  const o=state.officers[id]||{}, def=gradeDef(gradeOf(id));
  const nm=v=>v ? h("b",{},v) : h("span",{class:"muted"},"미등록");
  return h("div",{class:"olines"},
    def.homeroom ? h("div",{}, h("span",{class:"orole"},"담임"), o.teacher ? h("b",{},`${o.teacher} 선생님`) : h("span",{class:"muted"},"미등록")) : null,
    def.officers!==false ? [
      h("div",{}, h("span",{class:"orole"},"회장"), nm(o.president)),
      h("div",{}, h("span",{class:"orole"},"부회장"), nm(o.vpBoy), h("span",{class:"muted",style:"font-size:12px"},"(남)"), nm(o.vpGirl), h("span",{class:"muted",style:"font-size:12px"},"(여)"))] : null
  );
}

function paneFor(tab){
  if (tab==="notice") return noticePane();
  if (tab==="school") return schoolPane();
  if (tab==="meeting") return meetingPane();
  if (tab==="activity") return activityPane();
  if (tab==="pledge") return pledgePane();
  if (tab==="ring"){ state.tab="activity"; state.month=11; return activityPane(); }   // 예전 고리던지기 탭 → 월별 활동 11월
  return suggestPane();
}

function writeAllowed(kind){
  if (!state.db || state.readOnly) return false;
  if (kind==="notice" || kind==="school") return state.teacher;
  return true;
}

function intro(text, kind, btnLabel){
  return h("div",{class:"pane-intro"},
    h("p",{},text),
    writeAllowed(kind) && !state.composing && !state.editing ? h("button",{class:"btn",onclick:()=>{state.composing=true;state.noticeDraft=null;render();setTimeout(()=>document.querySelector("form.compose input,form.compose textarea")?.focus(),0);}},btnLabel) : null
  );
}

function delControls(kind, d){
  if (!state.teacher) return null;
  const key=kind+":"+d.id;
  if (state.confirmDel===key){
    return h("span",{class:"confirm"},"정말 지울까요?",
      h("button",{class:"btn small danger",onclick:()=>removeDoc(kind,d.id)},"지우기"),
      h("button",{class:"btn small ghost",onclick:()=>{state.confirmDel=null;render();}},"취소"));
  }
  return h("button",{class:"btn small ghost",onclick:()=>{state.confirmDel=key;render();}},"삭제");
}

function emptyState(title, body){ return h("div",{class:"empty"}, h("strong",{},title), body); }

/* ----- 안내 ----- */
function noticePane(){
  const id=state.classId, list=noticesFor(id);
  return h("div",{},
    intro("선생님이 우리 반 또는 전체 학생에게 알리는 내용이에요.", "notice", "안내 쓰기"),
    state.composing && writeAllowed("notice") ? noticeForm(id) : null,
    list.length ? h("div",{class:"list"}, list.map(n=> isEditing("notice",n.id) ? noticeForm(id, n) : h("article",{class:"card"},
      h("div",{class:"head"}, h("h3",{},n.title), n.classId==="all"?h("span",{class:"pill all"},"전체 안내"):h("span",{class:"pill all"},`${n.classId}반 안내`)),
      h("p",{},n.body),
      noticeMedia(n),
      h("div",{class:"head"}, h("span",{class:"info"},fmtDate(n.createdAt)+editedNote(n)), h("span",{style:"display:flex;gap:6px;flex-wrap:wrap"}, editBtn("notice",n), delControls("notice",n)))
    ))) : emptyState("아직 안내가 없어요", state.teacher ? "‘안내 쓰기’를 눌러 첫 안내를 올려 보세요." : "선생님이 안내를 올리면 여기에 보여요.")
  );
}

/* 안내에 붙이는 사진·링크 */
const MAX_NOTICE_IMAGES = API.limits?.noticeImages || 6;
function noticeDraft(n){
  const key = n ? n.id : "new";
  if (!state.noticeDraft || state.noticeDraft.key!==key)
    state.noticeDraft = {key, images:[...((n&&n.images)||[])]};
  return state.noticeDraft;
}
async function addNoticeImages(files){
  const d=state.noticeDraft; if (!d) return;
  for (const f of files){
    if (d.images.length>=MAX_NOTICE_IMAGES){ toast(`사진은 ${MAX_NOTICE_IMAGES}장까지 올릴 수 있어요.`); break; }
    if (!f.type.startsWith("image/")){ toast("사진 파일만 올릴 수 있어요."); continue; }
    try{ d.images.push(f.type==="image/gif" && f.size<=MAX_IMAGE ? {name:f.name, type:f.type, data:await fileToDataURL(f)} : await shrinkImage(f)); }
    catch{ toast(`${f.name} 사진을 읽지 못했어요.`); }
  }
  render();
}
function imgSrc(im){ return im.data || API.fileUrl(im.id, render) || ""; }
function parseLinks(text){
  return text.split("\n").map(t=>t.trim()).filter(Boolean).map(line=>{
    const m=line.match(/(https?:\/\/\S+)/i); if(!m) return null;
    const label=line.replace(m[1],"").replace(/[-–:|]+\s*$/,"").trim();
    return {url:m[1], label};
  }).filter(Boolean);
}
function noticeMedia(n){
  const imgs=n.images||[], links=n.links||[];
  if (!imgs.length && !links.length) return null;
  return h("div",{class:"nmedia"},
    imgs.length ? h("div",{class:"nimgs"}, imgs.map(im=>h("a",{href:imgSrc(im),target:"_blank",rel:"noopener",title:"크게 보기"}, h("img",{src:imgSrc(im),alt:im.name||"안내 사진",loading:"lazy"})))) : null,
    links.length ? h("ul",{class:"nlinks"}, links.map(l=>h("li",{}, "🔗 ", h("a",{href:l.url,target:"_blank",rel:"noopener"}, l.label||l.url)))) : null
  );
}

function noticeForm(id, n){
  const v=n||{};
  const dr=noticeDraft(n);
  return h("form",{class:"compose","data-key":"notice-"+dr.key,onsubmit:e=>{e.preventDefault();
    const f=e.target;
    const body={title:f.n_title.value.trim(), body:f.n_body.value.trim(), classId:f.n_all.checked?"all":(n && n.classId!=="all" ? n.classId : id),
      images:dr.images, links:parseLinks(f.n_links.value)};
    const bad=f.n_links.value.split("\n").map(t=>t.trim()).filter(t=>t && !/https?:\/\//i.test(t));
    if (bad.length){ toast("링크는 http:// 또는 https:// 로 시작하는 주소를 적어 주세요."); return; }
    if (n) saveEdit("notice", n.id, body, "안내를 수정했어요");
    else save("notice", body);
  }},
    n ? h("div",{class:"info",style:"font-weight:500;color:var(--gc)"},"안내 수정 중 · 저장하면 받는 반 모두에게 고친 내용이 보여요") : null,
    h("label",{},"제목", h("input",{type:"text",id:"n_title",name:"n_title",required:true,maxlength:"80",value:v.title||"",placeholder:"예: 10월 학급회의 주제 안내"})),
    h("label",{},"내용", h("textarea",{id:"n_body",name:"n_body",required:true,placeholder:"학생들에게 알릴 내용을 적어 주세요."}, v.body||"")),
    h("div",{class:"nupload"},
      h("label",{},`사진 (선택 · ${MAX_NOTICE_IMAGES}장까지 · 자동으로 줄여서 올려요)`,
        h("input",{type:"file",id:"n_imgs",accept:"image/*",multiple:true,onchange:e=>{ addNoticeImages([...e.target.files]); e.target.value=""; }})),
      dr.images.length ? h("div",{class:"nthumbs"}, dr.images.map((im,i)=>h("div",{class:"nthumb"},
        h("img",{src:imgSrc(im),alt:im.name||"사진"}),
        h("button",{type:"button",class:"btn small ghost",onclick:()=>{dr.images.splice(i,1);render();},"aria-label":`${im.name||"사진"} 빼기`},"빼기")))) : null
    ),
    h("label",{},"링크 (선택 · 한 줄에 하나씩 · 주소 앞에 설명을 적어도 돼요)",
      h("textarea",{id:"n_links",name:"n_links",style:"min-height:60px",placeholder:"예: 가정통신문 https://school.example.kr/notice/123\nhttps://padlet.com/우리학교/자치회"},
        (v.links||[]).map(l=>(l.label?l.label+" ":"")+l.url).join("\n"))),
    h("label",{class:"check"}, h("input",{type:"checkbox",id:"n_all",name:"n_all",checked:v.classId==="all"}), "모든 반(1~6학년)에 함께 안내하기"),
    n ? h("div",{class:"actions"},
          h("button",{type:"button",class:"btn ghost",onclick:()=>{state.editing=null;render();}},"취소"),
          h("button",{type:"submit",class:"btn"},"수정 저장"))
      : formActions()
  );
}

/* ----- 학급회의 결과 ----- */
function meetingPane(){
  const id=state.classId, list=forClass(state.data.meetings,id).slice().sort((a,b)=>(b.date||"").localeCompare(a.date||""));
  const today=new Date(); const ymd=`${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,"0")}-${String(today.getDate()).padStart(2,"0")}`;
  return h("div",{},
    intro("학급회의를 마치면 기록 담당이 회의 결과를 남겨 주세요.", "meeting", "회의 결과 쓰기"),
    state.composing && writeAllowed("meeting") ? h("form",{class:"compose",onsubmit:e=>{e.preventDefault();
      const f=e.target;
      save("meeting",{date:f.m_date.value, topic:f.m_topic.value.trim(), result:f.m_result.value.trim(), next:f.m_next.value.trim(), author:f.m_author.value.trim(), classId:id});
    }},
      h("div",{class:"row"},
        h("label",{},"회의 날짜", h("input",{type:"date",id:"m_date",name:"m_date",required:true,value:ymd})),
        h("label",{},"기록한 사람", h("input",{type:"text",id:"m_author",name:"m_author",required:true,maxlength:"20",placeholder:"예: 서기 김하늘"}))
      ),
      h("label",{},"회의 주제(안건)", h("input",{type:"text",id:"m_topic",name:"m_topic",required:true,maxlength:"100",placeholder:"예: 쉬는 시간 교실 정리 방법"})),
      h("label",{},"결정한 내용", h("textarea",{id:"m_result",name:"m_result",required:true,placeholder:"회의에서 정한 내용을 적어 주세요."})),
      h("label",{},"앞으로 할 일 (선택)", h("textarea",{id:"m_next",name:"m_next",style:"min-height:60px",placeholder:"누가, 언제까지 무엇을 할지"})),
      formActions()
    ) : null,
    list.length ? h("div",{class:"list"}, list.map(m=>h("article",{class:"card"},
      h("div",{class:"head"}, h("h3",{},m.topic), h("span",{class:"info"},fmtYmd(m.date)+" 회의")),
      h("dl",{},
        h("dt",{},"결정"), h("dd",{},m.result),
        m.next ? [h("dt",{},"할 일"), h("dd",{},m.next)] : null
      ),
      h("div",{class:"head"}, h("span",{class:"info"},`기록: ${m.author||"-"}`), delControls("meeting",m))
    ))) : emptyState("아직 회의 기록이 없어요", "학급회의를 마치면 ‘회의 결과 쓰기’로 첫 기록을 남겨 주세요.")
  );
}

/* ----- 월별 활동 ----- */
function activityPane(){
  const id=state.classId, all=forClass(state.data.activities,id);
  const list=all.filter(a=>a.month===state.month);
  return h("div",{},
    intro(id==="council" ? "전교임원이 그달에 한 활동을 기록해요." : "우리 반 자치회가 그달에 한 활동을 기록해요.", "activity", "활동 기록하기"),
    h("div",{class:"months",role:"group","aria-label":"월 선택"},
      MONTHS.map(m=>{ const n=all.filter(a=>a.month===m).length;
        return h("button",{class:"mbtn","aria-pressed":String(state.month===m),onclick:()=>{state.month=m;render();}}, `${m}월`, n?h("span",{class:"n"},n):null);
      })
    ),
    CHALLENGES[state.month] && id!=="council" ? exerciseTable(id, CHALLENGES[state.month]) : null,
    state.month===11 && id!=="council" ? h("section",{class:"rent ringsec",id:"ring"},
      h("div",{class:"ex-head"}, h("div",{}, h("h3",{},`🎯 ${RING.title}`))), ringPane()) : null,
    state.month===RENTAL.month && id!=="council" ? rentalSection(id) : null,
    state.month===POSTER.month && id!=="council" ? posterSection(id) : null,
    state.composing && writeAllowed("activity") ? h("form",{class:"compose",onsubmit:e=>{e.preventDefault();
      const f=e.target; const m=Number(f.a_month.value);
      save("activity",{month:m, title:f.a_title.value.trim(), body:f.a_body.value.trim(), author:f.a_author.value.trim(), classId:id}, ()=>{state.month=m;});
    }},
      h("div",{class:"row"},
        h("label",{},"활동한 달", h("select",{id:"a_month",name:"a_month"}, MONTHS.map(m=>h("option",{value:m,selected:m===state.month},`${m}월`)))),
        h("label",{},"쓴 사람", h("input",{type:"text",id:"a_author",name:"a_author",required:true,maxlength:"20",placeholder:"예: 회장 이도윤"}))
      ),
      h("label",{},"활동 이름", h("input",{type:"text",id:"a_title",name:"a_title",required:true,maxlength:"80",placeholder:"예: 복도 바르게 걷기 캠페인"})),
      h("label",{},"한 일과 느낀 점", h("textarea",{id:"a_body",name:"a_body",required:true,placeholder:"무엇을 했고, 어떤 점이 좋았는지 적어 주세요."})),
      formActions()
    ) : null,
    list.length ? h("div",{class:"list"}, list.map(a=>h("article",{class:"card"},
      h("div",{class:"head"}, h("h3",{},a.title), h("span",{class:"info"},`${a.month}월 활동`)),
      h("p",{},a.body),
      h("div",{class:"head"}, h("span",{class:"info"},`${a.author||"-"} · ${fmtDate(a.createdAt)}`), delControls("activity",a))
    ))) : (state.month===POSTER.month && isPosterClass(id) ? emptyState(`포스터 말고 다른 ${state.month}월 활동 기록은 아직 없어요`, "다른 활동을 했다면 ‘활동 기록하기’로 남겨 주세요.") : CHALLENGES[state.month] ? emptyState(`체조 말고 다른 ${state.month}월 활동 기록은 아직 없어요`, "다른 활동을 했다면 ‘활동 기록하기’로 남겨 주세요.") : emptyState(`${state.month}월 활동 기록이 없어요`, "활동을 마쳤다면 ‘활동 기록하기’로 남겨 주세요."))
  );
}

/* ----- 건의사항 ----- */
function suggestPane(){
  const id=state.classId, list=forClass(state.data.suggestions,id);
  return h("div",{},
    intro("우리 반이나 학교에 바라는 점을 선생님께 전해요. 선생님이 답변을 달아 주세요.", "suggest", "건의하기"),
    state.composing && writeAllowed("suggest") ? h("form",{class:"compose",onsubmit:e=>{e.preventDefault();
      const f=e.target;
      const to=`${f.s_grade.value}-${f.s_class.value}`;
      save("suggest",{category:f.s_cat.value, title:f.s_title.value.trim(), body:f.s_body.value.trim(), author:f.s_author.value.trim()||"익명", status:"new", reply:"", classId:to},
        null,
        `${f.s_grade.value}학년 ${f.s_class.value}반 건의로 올렸어요`);
    }},
      h("div",{class:"row"},
        h("label",{},"학년", h("select",{id:"s_grade",name:"s_grade",required:true,onchange:e=>{
            const sel=document.getElementById("s_class"); const def=GRADES.find(x=>x.g===Number(e.target.value));
            sel.replaceChildren(h("option",{value:""},"반 선택"), ...(def?Array.from({length:def.classes},(_,i)=>h("option",{value:i+1},`${i+1}반`)):[]));
            sel.disabled=!def;
          }},
          h("option",{value:""},"학년 선택"), GRADES.map(x=>h("option",{value:x.g},`${x.g}학년`)))),
        h("label",{},"반", h("select",{id:"s_class",name:"s_class",required:true,disabled:true}, h("option",{value:""},"반 선택"))),
        h("label",{},"분류", h("select",{id:"s_cat",name:"s_cat"}, ["학급","학교 시설","행사·활동","급식","기타"].map(c=>h("option",{},c))))
      ),
      h("div",{class:"row"},
        h("label",{},"이름 (비워 두면 익명)", h("input",{type:"text",id:"s_author",name:"s_author",maxlength:"20",placeholder:"예: 박서준"}))
      ),
      h("label",{},"제목", h("input",{type:"text",id:"s_title",name:"s_title",required:true,maxlength:"80",placeholder:"예: 운동장 공 보관함이 필요해요"})),
      h("label",{},"건의 내용", h("textarea",{id:"s_body",name:"s_body",required:true,placeholder:"무엇이 불편한지, 어떻게 바뀌면 좋을지 적어 주세요."})),
      formActions()
    ) : null,
    list.length ? sugBoard(list, false) : emptyState("아직 건의사항이 없어요", "바라는 점이 있다면 ‘건의하기’를 눌러 선생님께 전해 주세요.")
  );
}

/* 건의 카드 하나 */
function sugCard(s, showClass){
  const st=s.status||"new";
  return h("article",{class:"card scard"+(showClass?` g${gradeOf(s.classId)}`:"")},
    h("div",{class:"head"},
      h("span",{style:"display:flex;gap:8px;align-items:center;min-width:0"},
        showClass ? h("button",{class:"plate splate",title:`${s.classId}반 페이지로`,onclick:()=>{state.tab="suggest";go(s.classId);}}, h("b",{},s.classId)) : null,
        h("h3",{},s.title)),
      h("span",{class:`pill s-${st}`},STATUS[st])),
    h("span",{class:"info"},`${showClass?"":s.classId.replace("-","학년 ")+"반 · "}${s.category||"기타"} · ${s.author||"익명"} · ${fmtDate(s.createdAt)} 건의`),
    h("p",{},s.body),
    s.reply ? h("div",{class:"reply"}, h("b",{},`선생님 답변${s.answeredAt?` · ${fmtDate(s.answeredAt)}`:""}`), s.reply) : null,
    state.teacher ? teacherReply(s) : null
  );
}
/* 들어온 건의 | 처리한 건의 — 두 칸으로 한 번에 보여요 */
function sugBoard(list, showClass){
  const open=list.filter(x=>x.status!=="done").sort((a,b)=>(a.createdAt||0)-(b.createdAt||0));
  const done=list.filter(x=>x.status==="done").sort((a,b)=>(b.answeredAt||b.createdAt||0)-(a.answeredAt||a.createdAt||0));
  const col=(cls, title, sub, items, empty)=>h("section",{class:"scol "+cls},
    h("div",{class:"scol-head"}, h("h3",{},title, h("span",{class:"scount"},items.length)), h("small",{},sub)),
    items.length ? h("div",{class:"list"}, items.map(x=>sugCard(x, showClass))) : h("div",{class:"empty",style:"padding:22px 14px"}, empty));
  return h("div",{class:"sboard"},
    col("s-open","📥 들어온 건의","아직 답변 전이에요 · 먼저 온 건의부터", open, "답변을 기다리는 건의가 없어요"),
    col("s-fin","✅ 처리한 건의","선생님이 답변한 건의 · 최근 답변부터", done, "아직 처리한 건의가 없어요"));
}

/* 교사 화면 → 건의사항: 모든 반 건의를 한 화면에 */
const SUG_CATS=["학급","학교 시설","행사·활동","급식","기타"];
function suggestAllPage(){
  const all=state.data.suggestions;
  const g=state.sugGrade||"all", c=state.sugCat||"all", q=(state.sugQ||"").trim();
  let list=all;
  if (g!=="all") list=list.filter(x=>gradeOf(x.classId)===Number(g));
  if (c!=="all") list=list.filter(x=>(x.category||"기타")===c);
  if (q) list=list.filter(x=>[x.title,x.body,x.reply,x.author,x.classId].join(" ").includes(q));
  const n=k=>all.filter(x=>(x.status||"new")===k).length;
  return h("div",{},
    h("div",{class:"pane-intro"}, h("div",{},
      h("h2",{style:"font-size:24px;color:var(--ink)"},"건의사항 한눈에 보기"),
      h("p",{},"모든 반에서 들어온 건의와 처리한 건의를 한 화면에서 봐요. 답변을 적고 저장하면 ‘처리한 건의’ 칸으로 옮겨 가요."))),
    h("div",{class:"sstat"},
      h("div",{}, h("small",{},"전체"), h("b",{},all.length)),
      h("div",{class:"st-new"}, h("small",{},"접수"), h("b",{},n("new"))),
      h("div",{class:"st-review"}, h("small",{},"검토 중"), h("b",{},n("review"))),
      h("div",{class:"st-done"}, h("small",{},"답변 완료"), h("b",{},n("done")))),
    h("div",{class:"sfilters"},
      h("div",{class:"months",role:"group","aria-label":"학년 거르기",style:"--gc:var(--ink);margin:0"},
        [["all","전체"],...GRADES.map(x=>[String(x.g),`${x.g}학년`])].map(([k,l])=>
          h("button",{class:"mbtn","aria-pressed":String(g===k),onclick:()=>{state.sugGrade=k;render();}},l))),
      h("div",{class:"sfrow"},
        h("label",{class:"sfl"},"분류", h("select",{id:"sug_cat",onchange:e=>{state.sugCat=e.target.value;render();}},
          [["all","전체"],...SUG_CATS.map(x=>[x,x])].map(([k,l])=>h("option",{value:k,selected:c===k},l)))),
        h("label",{class:"sfl",style:"flex:1;min-width:160px"},"찾기", h("input",{type:"search",id:"sug_q",value:state.sugQ||"",placeholder:"제목·내용·답변에서 찾기",
          oninput:e=>{state.sugQ=e.target.value; clearTimeout(suggestAllPage._t); suggestAllPage._t=setTimeout(()=>{render(); const el=document.getElementById("sug_q"); if(el){el.focus(); el.setSelectionRange(el.value.length,el.value.length);}},250);}})),
        h("button",{class:"btn ghost",type:"button",style:"align-self:end",onclick:()=>sugCsv(list)},`⬇ 엑셀로 받기 (${list.length}건)`))),
    list.length ? sugBoard(list, true) : emptyState(all.length?"조건에 맞는 건의가 없어요":"아직 들어온 건의가 없어요", "각 반 페이지 → 건의사항에서 올리면 여기에 모여요.")
  );
}
function sugCsv(list){
  const d=ts=>{ if(!ts) return ""; const x=new Date(ts); return `${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,"0")}-${String(x.getDate()).padStart(2,"0")}`; };
  const esc=v=>`"${String(v??"").replace(/"/g,'""')}"`;
  const rows=[["반","분류","제목","건의 내용","이름","건의한 날","상태","선생님 답변","답변한 날"],
    ...[...list].sort((a,b)=>byClass(a.classId,b.classId)||(a.createdAt||0)-(b.createdAt||0)).map(x=>
      [`${x.classId}반`, x.category||"기타", x.title, x.body, x.author||"익명", d(x.createdAt), STATUS[x.status||"new"], x.reply||"", d(x.answeredAt)])];
  API.saveBlob(new Blob(["\uFEFF"+rows.map(r=>r.map(esc).join(",")).join("\r\n")],{type:"text/csv;charset=utf-8"}), `건의사항_${todayYmd()}.csv`);
}

function teacherReply(s){
  const rid="r_"+s.id, sid="st_"+s.id;
  return h("div",{class:"teacher-tools"},
    h("div",{style:"display:grid;gap:6px;width:100%"},
      h("textarea",{id:rid,style:"min-height:56px",placeholder:"답변을 적어 주세요"}, s.reply||""),
      h("div",{class:"actions",style:"justify-content:space-between"},
        h("select",{id:sid,"aria-label":"처리 상태"}, Object.entries(STATUS).map(([k,v])=>h("option",{value:k,selected:(s.status||"new")===k},v))),
        h("div",{style:"display:flex;gap:6px;flex-wrap:wrap"},
          delControls("suggest",s),
          h("button",{class:"btn small",onclick:()=>{
            const reply=document.getElementById(rid).value.trim();
            let status=document.getElementById(sid).value;
            if (reply && status==="new") status="done";
            document.activeElement?.blur();
            updateDoc("suggest", s.id, {reply, status, ...(status==="done" && s.status!=="done" ? {answeredAt:Date.now()} : {})}, status==="done" ? "답변을 저장했어요 · ‘처리한 건의’로 옮겼어요" : "답변을 저장했어요").then(render);
          }},"답변 저장")
        )
      )
    )
  );
}

function formActions(){
  return h("div",{class:"actions"},
    h("button",{type:"button",class:"btn ghost",onclick:()=>{state.composing=false;render();}},"취소"),
    h("button",{type:"submit",class:"btn"},"올리기")
  );
}

/* ---------- 교사 로그인 ---------- */
function isTyping(){ const a=document.activeElement; return !!(a && a.closest && a.closest("form, .teacher-tools")); }
function syncTeacher(){ state.teacher = !!API.tokens.teacher; }
function logout(){ API.logout("teacher"); syncTeacher(); state.composing=false; state.homeComposing=false; go(null); toast("로그아웃했어요"); }

function teacherView(){
  if (state.teacher) return dashboard();
  const back = h("button",{class:"back",onclick:()=>go(null),style:"justify-self:start;margin:0"},"← 학생 화면으로");
  const box = (...kids)=>h("div",{class:"login"}, back, h("h1",{},"교사 로그인"), ...kids);
  if (state.dbFailed) return box(h("p",{},"지금은 서버에 연결할 수 없어요. 잠시 후 새로고침해 주세요."));
  if (!state.adminConfigured) return box(h("p",{},"교사 비밀번호가 아직 설정되지 않았어요. Cloudflare Pages 설정의 환경변수에 ADMIN_PASSWORD를 넣고 다시 배포해 주세요."));
  return box(
    h("p",{},"교사 비밀번호를 입력하면 모든 반 관리, 안내·전교회의 발송, 건의 답변을 할 수 있어요."),
    h("form",{style:"display:grid;gap:10px",onsubmit:async e=>{e.preventDefault();
      const btn=e.target.querySelector("button[type=submit]"); btn.disabled=true;
      try{ const lr=await API.login("teacher", null, e.target.pin.value); state.loginErr=""; if (lr?.firstTime) toast("처음이라 이 비밀번호를 교사 비밀번호로 정했어요"); syncTeacher(); await state.db.refresh(); render(); loadBackupMeta(); }
      catch(err){ btn.disabled=false; state.loginErr = err.code==="wrong_password" ? "비밀번호가 맞지 않아요." : (err.message||"로그인하지 못했어요."); render(); setTimeout(()=>document.getElementById("pin")?.focus(),0); }
    }},
      h("label",{},"비밀번호", h("input",{type:"password",id:"pin",name:"pin",autocomplete:"current-password",required:true})),
      h("div",{class:"err"},state.loginErr),
      h("button",{class:"btn",type:"submit"},"로그인")
    ));
}

function exStats(id, ch=curChallenge()){
  const days=exDays(id, ch);
  const weeks=calWeeks(ch);
  let ok=0; weeks.forEach(w=>{ if (w.done(days)>=w.goal) ok++; });
  return {count:days.size, ok, total:weeks.length};
}

function dashboard(){
  const pending = state.data.suggestions.filter(s=>s.status!=="done");
  const lastMeeting = id => { const l=forClass(state.data.meetings,id).map(m=>m.date).filter(Boolean).sort(); return l.length?fmtYmd(l[l.length-1]):"없음"; };
  return h("div",{},
    h("header",{class:"top"},
      h("div",{}, h("div",{class:"eyebrow"},"우리 학교 학생자치회"), h("h1",{},"교사 화면"),
        h("p",{class:"muted",style:"margin:6px 0 0"},"반을 누르면 그 반 페이지로 들어가요. 반 페이지 위쪽에서 다른 반으로 바로 옮길 수 있어요.")),
      h("div",{class:"topbar"},
        h("button",{class:"linkbtn",onclick:()=>go(null)},"학생 첫 화면 보기"),
        h("button",{class:"linkbtn",onclick:()=>go("council")},"전교임원 화면"),
        h("button",{class:"linkbtn",onclick:logout},"로그아웃"))
    ),
    statusBanner(),
    h("div",{class:"tabs",role:"tablist",style:"--gc:var(--ink)"},
      [["classes","반 현황"],["inbox",`받은 자료${state.data.sends.filter(x=>x.status!=="seen").length?" "+state.data.sends.filter(x=>x.status!=="seen").length:""}`],["msgs",`전교임원 메시지함${msgUnreadForTeacher()?" "+msgUnreadForTeacher():""}`],["attend","전교회의 출결"],["org","자치회 관리"],["sug",`건의사항${state.data.suggestions.filter(x=>x.status!=="done").length?" "+state.data.suggestions.filter(x=>x.status!=="done").length:""}`],["pledge","전교임원 공약"],["ring","고리던지기 대항전"],["rental","놀이 물품 대여"],["poster",`12월 포스터${state.data.posters.filter(p=>p.status!=="seen").length?" "+state.data.posters.filter(p=>p.status!=="seen").length:""}`],["backup","백업·설정"]].map(([k,l])=>
        h("button",{class:"tab",role:"tab","aria-selected":String(state.dtab===k),onclick:()=>{state.dtab=k;state.homeComposing=false;state.editing=null;render();}},l))
    ),
    state.dtab==="inbox" ? inboxPage() : state.dtab==="msgs" ? msgPane() : state.dtab==="backup" ? backupPage() : state.dtab==="attend" ? attendPage() : state.dtab==="org" ? orgPage() : state.dtab==="pledge" ? pledgePane() : state.dtab==="ring" ? ringJudgePane() : state.dtab==="rental" ? rentalSection(null) : state.dtab==="poster" ? posterBoard() : state.dtab==="sug" ? suggestAllPage() : classesPage(pending, lastMeeting)
  );
}

function classesPage(pending, lastMeeting){
  return h("div",{},
    GRADES.map(({g,classes})=>h("section",{class:`dash-sec g${g}`},
      h("h2",{style:"color:var(--gc)"},`${g}학년`),
      h("div",{class:"dash-grid"}, Array.from({length:classes},(_,i)=>{
        const id=`${g}-${i+1}`, open=unansweredCount(id), ex=exStats(id);
        return h("button",{class:"dcard",onclick:()=>go(id),"aria-label":`${g}학년 ${i+1}반 관리`},
          h("div",{class:"plate"}, h("b",{},id), h("span",{},"반")),
          h("dl",{},
            gradeDef(g).homeroom ? [h("dt",{},"담임"), h("dd",{}, state.officers[id]?.teacher ? `${state.officers[id].teacher} 선생님` : h("span",{class:"muted"},"미등록"))] : null,
            gradeDef(g).officers!==false ? [
            h("dt",{},"회장"), h("dd",{}, state.officers[id]?.president || h("span",{class:"muted"},"미등록")),
            h("dt",{},"부회장 (남)"), h("dd",{}, state.officers[id]?.vpBoy || h("span",{class:"muted"},"미등록")),
            h("dt",{},"부회장 (여)"), h("dd",{}, state.officers[id]?.vpGirl || h("span",{class:"muted"},"미등록"))] : null,
            h("dt",{},"미답변 건의"), h("dd",{class:open?"alert":""},`${open}건`),
            h("dt",{},`${curChallenge().month}월 체조`), h("dd",{class:ex.ok===ex.total?"good":""},`${ex.count}회 · ${ex.ok}/${ex.total}주 달성`),
            h("dt",{},"최근 학급회의"), h("dd",{},lastMeeting(id))
          ));
      }))
    )),
    h("section",{class:"dash-sec"},
      h("div",{style:"display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap"},
        h("h2",{},`답변 기다리는 건의 ${pending.length}건`),
        h("button",{class:"linkbtn",onclick:()=>{state.dtab="sug";render();window.scrollTo(0,0);}},"건의사항 한눈에 보기 →")),
      pending.length ? h("div",{class:"qlist"}, pending.slice(0,12).map(s=>h("button",{class:`qitem g${gradeOf(s.classId)}`,onclick:()=>{state.tab="suggest";go(s.classId);}},
        h("span",{class:"c"},s.classId), h("span",{class:"t"},s.title), h("span",{class:"info muted",style:"font-size:12.5px"},fmtDate(s.createdAt))
      ))) : emptyState("모든 건의에 답했어요","새 건의가 오면 여기에 모여요.")
    ),
    h("section",{class:"dash-sec school-sec",style:"margin-top:28px"},
      h("div",{class:"pane-intro"},
        h("div",{}, h("h2",{style:"color:var(--ink)"},"전교회의 결과"), h("p",{},"발송하면 모든 반 페이지에 함께 전달돼요.")),
        writeAllowed("school") && !state.homeComposing ? h("button",{class:"btn",style:"--gc:var(--ink)",onclick:()=>{state.homeComposing=true;render();}},"전교회의 결과 발송") : null
      ),
      state.homeComposing ? schoolForm() : null,
      schoolList(3)
    )
  );
}

function classSwitcher(cur){
  return h("nav",{class:"switcher","aria-label":"다른 반으로 이동"},
    h("span",{class:"lbl"},"반 이동"),
    GRADES.flatMap(({g,classes})=>Array.from({length:classes},(_,i)=>{ const id=`${g}-${i+1}`;
      return h("button",{class:`chip g${g}`,"aria-current":String(id===cur),onclick:()=>go(id)},id); }))
  );
}

/* ---------- 전교회의 출결 ---------- */
const SCHOOL_ROLES = [["president","6학년 전교회장"],["vp6","6학년 전교부회장"],["vp5","5학년 전교부회장"]];
const ATT_UNITS = ["school", ...COUNCIL_CLASSES];
const rolesFor = c => c==="school" ? SCHOOL_ROLES : ROLES;
const unitLabel = c => c==="school" ? "전교임원" : c;
function cleanNames(o){ const n={...(o||{})}; delete n.classId; delete n.updatedAt; return n; }

function attSummary(rec){
  let inn=0, checked=0, total=0;
  ATT_UNITS.forEach(c=>{ const rs=rolesFor(c); total+=rs.length; const r=rec?.records?.[c]; if(!r) return;
    rs.forEach(([k])=>{ if (k in r){ checked++; if (r[k]) inn++; } }); });
  return {inn, checked, total};
}
function markCell(r, k, name){
  const has = r && (k in r);
  return h("td",{}, h("span",{class:"mark"},
    has ? (r[k] ? h("span",{class:"m-in"},"출석") : h("span",{class:"m-out"},"결석")) : h("span",{class:"m-none"},"–"),
    name ? h("span",{class:"nm"},name) : null));
}
function attendanceBlock(date){
  const rec = date ? state.attendance[date] : null;
  if (!rec) return state.teacher ? h("p",{class:"att-sum",style:"margin:0"},"이 날짜의 출결 기록이 없어요. 교사 화면 → 전교회의 출결에서 체크할 수 있어요.") : null;
  const sm=attSummary(rec), mine=state.classId;
  const sr=rec.records?.school, snames=sr?.names||cleanNames(state.officers.school);
  return h("details",{class:"att",open:!!mine||null},
    h("summary",{}, "출석 현황", h("span",{class:"att-sum"},`출석 ${sm.inn}명 / ${sm.total}명`)),
    h("div",{class:"tbl-wrap"}, h("table",{class:"atbl"},
      h("thead",{}, h("tr",{}, h("th",{},"전교임원"), SCHOOL_ROLES.map(([,l])=>h("th",{},l)))),
      h("tbody",{}, h("tr",{class:"mine",style:"--gcs:var(--surface-2)"}, h("td",{}, h("span",{class:"cls"},"전교")), SCHOOL_ROLES.map(([k])=>markCell(sr,k,snames[k]))))
    )),
    h("div",{class:"tbl-wrap"}, h("table",{class:"atbl"},
      h("thead",{}, h("tr",{}, h("th",{},"반"), ROLES.map(([,l])=>h("th",{},l)))),
      h("tbody",{}, COUNCIL_CLASSES.map(c=>{ const r=rec.records?.[c], names=r?.names||cleanNames(state.officers[c]);
        return h("tr",{class:(c===mine?"mine ":"")+`g${gradeOf(c)}`}, h("td",{}, h("span",{class:"cls"},c)),
          ROLES.map(([k])=>markCell(r,k,names[k]))); }))
    ))
  );
}
function attRow(date, rec, c, color){
  const rs=rolesFor(c), r=rec?.records?.[c], off=state.officers[c]||{};
  const all={}; rs.forEach(([k])=>all[k]=true);
  return h("tr",{}, h("td",{}, h("span",{class:"cls",style:`color:${color}`},unitLabel(c))),
    rs.map(([k,l])=>h("td",{}, h("label",{class:"chk"+(r&&(k in r)?"":" none")},
      h("input",{type:"checkbox",checked:!!r?.[k],disabled:state.attSaving,"aria-label":`${unitLabel(c)} ${l} 출석`,onchange:e=>setAtt(date,c,{[k]:e.target.checked})}),
      off[k] || "이름 미등록"))),
    h("td",{}, h("button",{class:"btn small ghost",disabled:state.attSaving,onclick:()=>setAtt(date,c,all)},"모두 출석")));
}
function attendPage(){
  const dates = Object.keys(state.attendance).concat(state.data.schoolMeetings.map(m=>m.date).filter(Boolean));
  const uniq=[...new Set(dates)].sort().reverse().slice(0,8);
  const date = state.attDate || todayYmd();
  const rec = state.attendance[date];
  const sm = attSummary(rec);
  return h("div",{class:"attpage"},
    h("div",{class:"bar"},
      h("div",{style:"display:grid;gap:8px"},
        h("label",{},"전교회의 날짜", h("input",{type:"date",id:"att_date",value:date,onchange:e=>{state.attDate=e.target.value;render();}})),
        uniq.length ? h("div",{class:"dchips"}, uniq.map(d=>h("button",{class:"mbtn","aria-pressed":String(d===date),onclick:()=>{state.attDate=d;render();}},fmtYmd(d)))) : null
      ),
      h("div",{style:"text-align:right;display:grid;gap:6px;justify-items:end"}, h("div",{class:"att-total"},`출석 ${sm.inn} / ${sm.total}`),
        h("div",{class:"att-sum"}, `${sm.checked}칸 체크함 · 체크 안 한 칸은 ‘–’로 보여요`),
        rec ? (state.attDelConfirm===date
          ? h("span",{class:"confirm"}, `${fmtYmd(date)} 출결 기록을 모두 지울까요?`,
              h("button",{class:"btn small danger",onclick:()=>deleteAtt(date)},"지우기"),
              h("button",{class:"btn small ghost",onclick:()=>{state.attDelConfirm=null;render();}},"취소"))
          : h("button",{class:"btn small danger",onclick:()=>{state.attDelConfirm=date;render();}},"이 날짜 출결 삭제")) : null)
    ),
    h("p",{class:"muted",style:"margin:0 0 12px;font-size:13.5px"},"출석한 학생에 체크하세요. 한 줄에서 하나라도 체크하면 그 줄의 체크 안 된 칸은 결석으로 기록돼요. 이 날짜에 올린 전교회의 결과에 출석표가 함께 보여요."),
    h("section",{class:"dash-sec",style:"margin-top:14px"},
      h("h2",{style:"color:var(--ink)"},"전교임원"),
      h("div",{class:"tbl-wrap"}, h("table",{class:"atbl"},
        h("thead",{}, h("tr",{}, h("th",{},""), SCHOOL_ROLES.map(([,l])=>h("th",{},l)), h("th",{},""))),
        h("tbody",{}, attRow(date, rec, "school", "var(--ink)"))
      ))
    ),
    COUNCIL_GRADES.map(({g,classes})=>h("section",{class:`dash-sec g${g}`,style:"margin-top:14px"},
      h("h2",{style:"color:var(--gc)"},`${g}학년`),
      h("div",{class:"tbl-wrap"}, h("table",{class:"atbl"},
        h("thead",{}, h("tr",{}, h("th",{},"반"), ROLES.map(([,l])=>h("th",{},l)), h("th",{},""))),
        h("tbody",{}, Array.from({length:classes},(_,i)=>attRow(date, rec, `${g}-${i+1}`, "var(--gc)")))
      ))
    ))
  );
}
async function deleteAtt(date){
  state.attDelConfirm=null;
  try{
    await state.db.collection("schoolAttendance").doc(date).delete();
    const rest={...state.attendance}; delete rest[date]; state.attendance=rest;
    if (state.attDate===date) state.attDate=null;
    render(); toast(`${fmtYmd(date)} 출결 기록을 지웠어요`);
  }catch(e){ toast(e?.message||"지우지 못했어요. 다시 시도해 주세요."); render(); }
}
async function setAtt(date, c, patch){
  if (!state.db || state.attSaving) return;
  const prev = state.attendance[date]?.records?.[c] || {};
  const row = {}; rolesFor(c).forEach(([k])=>row[k]=!!prev[k]);
  Object.assign(row, patch, {names:cleanNames(state.officers[c])});
  const ref = state.db.collection("schoolAttendance").doc(date);
  state.attSaving=true;
  const exists = !!state.attendance[date];
  state.attendance={...state.attendance, [date]:{date, records:{...(state.attendance[date]?.records||{}), [c]:row}}};
  render();
  try{
    if (exists) await ref.update({records:{[c]:row}, updatedAt:Date.now()});
    else await ref.set({date, records:{[c]:row}, updatedAt:Date.now()});
  }catch(e){ toast("저장하지 못했어요. 다시 체크해 주세요."); }
  finally{ state.attSaving=false; render(); }
}

/* ---------- 자치회 관리 ---------- */
function officerInput(c,k,l,ph="이름"){
  const off=state.officers[c]||{};
  return h("input",{type:"text",id:`o_${c}_${k}`,maxlength:"20",value:off[k]||"",placeholder:ph,"aria-label":`${unitLabel(c)} ${l} 이름`,
    onchange:e=>saveOfficer(c,k,e.target.value.trim())});
}
function orgPage(){
  return h("form",{onsubmit:e=>e.preventDefault()},
    h("p",{class:"muted",style:"margin:0 0 12px;font-size:13.5px"},"전교임원과 각 반 회장·부회장 이름을 적으세요. 1~3학년은 담임 선생님 성함을 적어요(1학년은 임원이 없어요). 칸을 벗어나면 바로 저장돼요. 비밀번호 칸에 새 비밀번호를 적으면 그 반(전교임원은 그 사람)이 들어갈 때 쓰는 비밀번호가 바뀌어요. 비밀번호가 없으면 누구나 들어갈 수 있어요."),
    h("section",{class:"dash-sec",style:"margin-top:14px"},
      h("h2",{style:"color:var(--ink)"},"전교임원"),
      h("div",{class:"tbl-wrap"}, h("table",{class:"atbl otbl"},
        h("thead",{}, h("tr",{}, h("th",{},"직책"), h("th",{},"이름"), h("th",{},"반"), h("th",{},"개인 비밀번호"))),
        h("tbody",{}, SCHOOL_ROLES.map(([k,l])=>{ const g = k==="vp5"?5:6, def=GRADES.find(x=>x.g===g), off=state.officers.school||{};
          return h("tr",{}, h("td",{style:"text-align:left;font-weight:500"},l),
            h("td",{}, officerInput("school",k,l)),
            h("td",{}, h("select",{id:`oc_${k}`,"aria-label":`${l} 반`,style:"width:auto",onchange:e=>saveOfficer("school",k+"Class",e.target.value)},
              h("option",{value:""},"반 선택"), Array.from({length:def.classes},(_,i)=>{ const c=`${g}-${i+1}`; return h("option",{value:c,selected:off[k+"Class"]===c},`${c}반`); }))),
            h("td",{}, pinInput("council",k,`${l} 비밀번호`)));
        }))
      ))
    ),
    GRADES.map(({g,classes})=>h("section",{class:`dash-sec g${g}`,style:"margin-top:14px"},
      h("h2",{style:"color:var(--gc)"},`${g}학년`),
      h("div",{class:"tbl-wrap"}, h("table",{class:"atbl otbl"},
        h("thead",{}, h("tr",{}, h("th",{},"반"), gradeDef(g).homeroom ? h("th",{},"담임 선생님") : null, gradeDef(g).officers!==false ? ROLES.map(([,l])=>h("th",{},l)) : null, h("th",{},"반 비밀번호"))),
        h("tbody",{}, Array.from({length:classes},(_,i)=>{ const c=`${g}-${i+1}`;
          return h("tr",{}, h("td",{}, h("span",{class:"cls",style:"color:var(--gc)"},c)),
            gradeDef(g).homeroom ? h("td",{}, officerInput(c,"teacher","담임 선생님","성함")) : null,
            gradeDef(g).officers!==false ? ROLES.map(([k,l])=>h("td",{}, officerInput(c,k,l))) : null, h("td",{}, pinInput("classes",c,`${c} 반 비밀번호`)));
        }))
      ))
    ))
  );
}
async function saveOfficer(c, k, v){
  if (!state.db) return;
  const body={...(state.officers[c]||{}), classId:c};
  rolesFor(c).forEach(([key])=>{ body[key]=body[key]||""; });
  body[k]=v; body.updatedAt=Date.now();
  state.officers={...state.officers, [c]:body};
  try{ await state.db.collection("officers").doc(c).set(body); toast(`${unitLabel(c)} ${k==="teacher"?"담임 선생님":(rolesFor(c).find(r=>r[0]===k)||[,"반"])[1]} 저장했어요`); render(); }
  catch(e){ toast("저장하지 못했어요. 다시 입력해 주세요."); }
}

/* ---------- 전교임원 화면 ---------- */
const CTABS = [
  {id:"msgs", label:"📬 선생님 메시지"},
  {id:"pledge", label:"공약"},
  {id:"agenda", label:"전교회의 안건"},
  {id:"allsug", label:"전교 건의 모아보기"},
  {id:"school", label:"전교회의 결과"},
  {id:"activity", label:"활동 기록"},
  {id:"ring", label:"🎯 고리던지기 대항전"},
  {id:"rental", label:"🎲 놀이 물품 대여"},
  {id:"exercise", label:"기지개 체조"},
  {id:"send", label:"✉ 선생님께 보내기"},
];
const AG_ST = {proposed:"제안", adopted:"다음 회의 안건", done:"회의에서 다룸", held:"보류"};
function councilView(){
  const off=state.officers.school||{};
  const pending=state.data.suggestions.filter(x=>x.status!=="done").length;
  const counts={
    pledge:SCHOOL_ROLES.reduce((n,[k])=>n+((state.pledges[k]?.items)||[]).length,0),
    agenda:state.data.agendas.filter(a=>a.status==="proposed"||a.status==="adopted").length,
    allsug:pending, school:state.data.schoolMeetings.length,
    activity:forClass(state.data.activities,"council").length,
    send:state.councilUser ? state.data.sends.filter(x=>x.from===state.councilUser).length : state.data.sends.length,
    msgs:state.councilUser ? myUnanswered().length : state.data.councilMsgs.length,
  };
  return h("div",{style:"--gc:var(--ink);--gcs:var(--surface-2)"},
    state.teacher ? h("button",{class:"back",onclick:()=>go("teacher")},"← 교사 화면") : h("button",{class:"back",onclick:()=>go(null)},"← 첫 화면"),
    h("div",{class:"classhead chead"},
      h("div",{style:"display:grid;gap:8px"},
        h("div",{style:"display:flex;align-items:center;gap:14px;flex-wrap:wrap"},
          h("div",{class:"plate"}, h("b",{},"전교")), h("h1",{style:"font-size:26px"},"전교임원 화면")),
        h("div",{class:"names"}, SCHOOL_ROLES.map(([k,l])=>h("span",{},l," ",h("b",{},officerLabel(k))))),
        state.councilUser ? h("div",{class:"whoami"}, h("b",{},(state.officers.school||{})[state.councilUser] ? officerLabel(state.councilUser) : roleName(state.councilUser)), (state.officers.school||{})[state.councilUser] ? ` (${roleName(state.councilUser)}) 로그인 중 ` : " 로그인 중 ",
          h("button",{class:"linkbtn",onclick:councilLogout},"로그아웃")) : null
      ),
      roleBadge()
    ),
    statusBanner(),
    state.councilUser && myUnanswered().length && state.ctab!=="msgs" ? h("div",{class:"sendbar",style:"border-color:var(--ink);background:var(--surface)"},
      h("div",{}, h("b",{},`선생님이 보낸 메시지 ${myUnanswered().length}개에 아직 답하지 않았어요`), h("span",{},"메시지를 읽고 답장을 남겨 주세요.")),
      h("button",{class:"btn",style:"--gc:var(--ink)",onclick:()=>{state.ctab="msgs";render();}},"📬 메시지 보기")
    ) : null,
    state.councilUser && state.ctab!=="send" ? h("div",{class:"sendbar"},
      h("div",{}, h("b",{},"선생님께 하고 싶은 말이 있나요?"), h("span",{},"글, 사진, 파일을 선생님께 바로 보낼 수 있어요.")),
      h("button",{class:"btn",style:"--gc:var(--hl)",onclick:()=>{state.ctab="send";state.composing=false;state.editing=null;render();setTimeout(()=>document.getElementById("d_title")?.focus(),0);}},"✉ 선생님께 보내기")
    ) : null,
    state.teacher ? h("div",{class:"sendbar"},
      h("div",{}, h("b",{},"선생님 모드로 보고 있어요"), h("span",{},"전교임원이 보낸 글과 자료는 교사 화면 ‘받은 자료’에서 확인하고 답장해요.")),
      h("button",{class:"btn ghost",style:"--gc:var(--ink)",onclick:()=>{state.dtab="inbox";go("teacher");}},"받은 자료 보기")
    ) : null,
    h("div",{class:"tabs",role:"tablist"},
      CTABS.map(t=>h("button",{class:"tab",role:"tab","aria-selected":String(state.ctab===t.id),
        onclick:()=>{state.ctab=t.id;state.composing=false;state.confirmDel=null;state.agendaDraft=null;state.editing=null;render();}},
        t.label, h("span",{class:"count"},counts[t.id]||"")))
    ),
    h("div",{role:"tabpanel"},
      state.ctab==="msgs" ? msgPane() :
      state.ctab==="agenda" ? agendaPane() :
      state.ctab==="allsug" ? allSuggestPane() :
      state.ctab==="school" ? schoolPane() :
      state.ctab==="activity" ? activityPane() :
      state.ctab==="ring" ? ringJudgePane() :
      state.ctab==="rental" ? rentalSection(null) :
      state.ctab==="exercise" ? exerciseBoard() :
      state.ctab==="send" ? sendPane() : pledgePane())
  );
}

function agendaPane(){
  const d=state.agendaDraft||{};
  const groups=["adopted","proposed","done","held"];
  const list=state.data.agendas;
  return h("div",{},
    intro("다음 전교회의에서 이야기할 안건을 모아요. 반 건의에서 골라 올리거나 직접 제안할 수 있어요.", "agenda", "안건 제안하기"),
    state.composing && writeAllowed("agenda") ? h("form",{class:"compose",onsubmit:e=>{e.preventDefault();
      const f=e.target;
      save("agenda",{title:f.g_title.value.trim(), reason:f.g_reason.value.trim(), proposer:f.g_by.value, source:f.g_src.value.trim(), sugId:d.sugId||"", status:"proposed", classId:"council"},
        ()=>{state.agendaDraft=null;}, "안건을 올렸어요");
    }},
      h("div",{class:"row"},
        h("label",{},"제안한 사람", h("select",{id:"g_by",name:"g_by"},
          SCHOOL_ROLES.filter(([k])=>!state.councilUser||k===state.councilUser).map(([k,l])=>{ const t=`${l} ${officerLabel(k)}`; return h("option",{value:t},t); }))),
        h("label",{},"출처 (선택)", h("input",{type:"text",id:"g_src",name:"g_src",maxlength:"40",value:d.source||"",placeholder:"예: 5-3 건의"}))
      ),
      h("label",{},"안건", h("input",{type:"text",id:"g_title",name:"g_title",required:true,maxlength:"100",value:d.title||"",placeholder:"예: 점심시간 운동장 사용 순서 정하기"})),
      h("label",{},"제안하는 까닭", h("textarea",{id:"g_reason",name:"g_reason",required:true,placeholder:"왜 이 안건을 회의에서 다뤄야 하는지 적어 주세요."}, d.reason||"")),
      h("div",{class:"actions"},
        h("button",{type:"button",class:"btn ghost",onclick:()=>{state.agendaDraft=null;closeCompose();}},"취소"),
        h("button",{type:"submit",class:"btn"},"올리기"))
    ) : null,
    list.length ? groups.map(st=>{ const g=list.filter(a=>(a.status||"proposed")===st); if(!g.length) return null;
      return h("section",{class:"agroup"}, h("h3",{class:"gh"},`${AG_ST[st]} ${g.length}`),
        h("div",{class:"list"}, g.map(a=>h("article",{class:"card"},
          h("div",{class:"head"}, h("h3",{},a.title), h("span",{class:`pill a-${st}`},AG_ST[st])),
          h("p",{},a.reason),
          h("div",{class:"head"},
            h("span",{class:"info"}, [a.proposer, a.source?`출처: ${a.source}`:null, fmtDate(a.createdAt)].filter(Boolean).join(" · ")),
            h("span",{style:"display:flex;gap:6px;align-items:center;flex-wrap:wrap"},
              writeAllowed("agenda") ? h("select",{id:`ag_${a.id}`,"aria-label":"안건 상태",style:"width:auto;padding:3px 6px;font-size:13px",
                onchange:e=>updateDoc("agenda",a.id,{status:e.target.value},"상태를 바꿨어요")},
                Object.entries(AG_ST).map(([v,t])=>h("option",{value:v,selected:(a.status||"proposed")===v},t))) : null,
              delControls("agenda",a))
          )
        ))));
    }) : emptyState("아직 올라온 안건이 없어요","‘안건 제안하기’를 누르거나, 전교 건의 모아보기에서 건의를 안건으로 올려 보세요.")
  );
}

function allSuggestPane(){
  const F=[["all","전체"],["open","답변 전"],["done","답변 완료"]];
  let list=state.data.suggestions;
  if (state.sFilter==="open") list=list.filter(x=>x.status!=="done");
  if (state.sFilter==="done") list=list.filter(x=>x.status==="done");
  const used=new Set(state.data.agendas.map(a=>a.sugId).filter(Boolean));
  return h("div",{},
    h("div",{class:"pane-intro"}, h("p",{},"모든 반에서 올라온 건의사항이에요. 여러 반이 함께 바라는 것은 전교회의 안건으로 올려 보세요.")),
    h("div",{class:"sfilter"}, F.map(([k,l])=>h("button",{class:"mbtn","aria-pressed":String(state.sFilter===k),onclick:()=>{state.sFilter=k;render();}},l))),
    list.length ? h("div",{class:"list"}, list.map(x=>h("article",{class:"card"},
      h("div",{class:"head"},
        h("span",{style:"display:flex;gap:8px;align-items:center;min-width:0"},
          h("span",{class:`plate g${gradeOf(x.classId)}`,style:"padding:1px 8px"}, h("b",{style:"font-size:17px"},x.classId)),
          h("h3",{},x.title)),
        h("span",{class:`pill s-${x.status||"new"}`},STATUS[x.status||"new"])),
      h("span",{class:"info"},`${x.category||"기타"} · ${fmtDate(x.createdAt)}`),
      h("p",{},x.body),
      x.reply ? h("div",{class:"reply"}, h("b",{},"선생님 답변"), x.reply) : null,
      writeAllowed("agenda") ? h("div",{class:"actions",style:"justify-content:flex-start"},
        used.has(x.id) ? h("span",{class:"src"},"✓ 안건으로 올렸어요") :
        h("button",{class:"btn small ghost",onclick:()=>{
          state.agendaDraft={title:x.title, reason:x.body, source:`${x.classId} 건의`, sugId:x.id};
          state.ctab="agenda"; state.composing=true; render(); window.scrollTo(0,0);
        }},"안건으로 올리기")) : null
    ))) : emptyState("해당하는 건의가 없어요","각 반에서 건의가 올라오면 여기에 모여요.")
  );
}

/* ---------- 전교임원 공약 ---------- */
const PLEDGE_ST = {plan:"준비 중", doing:"진행 중", done:"이행 완료"};
function pledgePane(){
  const off=state.officers.school||{};
  return h("div",{},
    h("div",{class:"pane-intro"}, h("p",{},"전교임원 선거 때 약속한 공약과 지금 얼마나 지켜지고 있는지 보여 줘요.")),
    h("div",{class:"pledges"}, SCHOOL_ROLES.map(([k,l])=>{
      const items=(state.pledges[k]?.items)||[];
      const done=items.filter(x=>x.status==="done").length;
      return h("article",{class:"card pcard"},
        h("div",{class:"head"},
          h("div",{}, h("div",{class:"prole"},l), h("h3",{class:"pname"}, off[k] || "이름 미등록")),
          items.length ? h("div",{class:"pprog"}, h("b",{},`${done}/${items.length}`), h("span",{},"이행 완료")) : null
        ),
        items.length ? h("div",{class:"pbar","aria-hidden":"true"}, h("i",{style:`width:${Math.round(done/items.length*100)}%`})) : null,
        items.length ? h("ol",{class:"plist"}, items.map((it,i)=>h("li",{},
          h("span",{class:"ptext"},it.text),
          state.teacher
            ? h("span",{class:"pctl"},
                h("select",{id:`ps_${k}_${i}`,"aria-label":"이행 상태",onchange:e=>updatePledge(k,i,{status:e.target.value})},
                  Object.entries(PLEDGE_ST).map(([v,t])=>h("option",{value:v,selected:it.status===v},t))),
                h("button",{class:"btn small ghost",onclick:()=>removePledge(k,i),"aria-label":"공약 지우기"},"삭제"))
            : h("span",{class:`pill p-${it.status||"plan"}`},PLEDGE_ST[it.status||"plan"])
        ))) : h("p",{class:"muted",style:"margin:0;font-size:14px"},"아직 등록된 공약이 없어요."),
        state.teacher && state.db ? h("form",{class:"padd",onsubmit:e=>{e.preventDefault(); const v=e.target.elements[0].value.trim(); if(v){ addPledge(k,v); e.target.reset(); }}},
          h("input",{type:"text",id:`pa_${k}`,maxlength:"120",placeholder:"공약 추가 (예: 쉬는 시간 운동장 공 대여함 만들기)","aria-label":`${l} 공약 추가`}),
          h("button",{class:"btn small",type:"submit",style:"--gc:var(--ink)"},"추가")) : null
      );
    }))
  );
}
async function writePledges(k, items, msg){
  state.pledges={...state.pledges, [k]:{items}}; render();
  try{ await state.db.collection("pledges").doc(k).set({role:k, items, updatedAt:Date.now()}); if(msg) toast(msg); }
  catch(e){ toast("저장하지 못했어요. 다시 시도해 주세요."); }
}
function addPledge(k, text){ writePledges(k, [...((state.pledges[k]?.items)||[]), {text, status:"plan"}], "공약을 추가했어요"); }
function updatePledge(k, i, patch){ const items=((state.pledges[k]?.items)||[]).map((x,j)=>j===i?{...x,...patch}:x); writePledges(k, items, "상태를 바꿨어요"); }
function removePledge(k, i){ writePledges(k, ((state.pledges[k]?.items)||[]).filter((_,j)=>j!==i), "공약을 지웠어요"); }

/* ---------- 전교회의 일정 ---------- */
const DOW="일월화수목금토";
function planLabel(m){ const [y,mo,d]=m.date.split("-").map(Number); return `${mo}월 ${d}일 (${DOW[new Date(y,mo-1,d).getDay()]})`; }
function scheduleBlock(big){
  const today=todayYmd();
  const next=MEETING_PLAN.find(m=>m.date>=today);
  let dday="";
  if (next){ const [y,mo,d]=next.date.split("-").map(Number); const t=new Date(); t.setHours(0,0,0,0);
    const n=Math.round((new Date(y,mo-1,d)-t)/86400000); dday = n===0 ? "오늘" : `D-${n}`; }
  return h("section",{class:"sched"+(big?"":" compact"),"aria-label":"전교회의 일정"},
    next ? h("div",{class:"next"},
      h("span",{class:"lbl"},"다음 전교회의"),
      h("div",{style:"display:grid;gap:2px;min-width:0"},
        h("div",{class:"when"}, `${planLabel(next)} ${next.time}`),
        h("div",{class:"where"}, next.place ? `📍 ${next.place}` : "장소는 추후 안내"),
      ),
      next.special ? h("span",{class:"warn"},next.special) : null,
      h("span",{class:"dday"},dday)
    ) : h("p",{class:"muted",style:"margin:0"},"올해 예정된 전교회의를 모두 마쳤어요."),
    h("div",{class:"slist"}, MEETING_PLAN.map(m=>{ const past=m.date<today, isNext=m===next;
      return h("div",{class:"sitem"+(past?" past":"")+(isNext?" isnext":"")+(m.special?" special":"")},
        h("span",{class:"st"}, past?"완료":isNext?"다음 회의":"예정"),
        h("b",{},planLabel(m)),
        h("span",{},m.time),
        m.place ? h("span",{class:"sp"},m.place) : null);
    }))
  );
}

/* ---------- 비밀번호 (반 · 전교임원) ---------- */
function loadSession(){
  state.units=new Set(Object.keys(API.tokens.classes||{}));
  state.councilUser=API.tokens.council ? API.tokens.councilRole : null;
}
function needsLock(c){
  if (state.teacher) return false;
  if (!state.pinsLoaded) return !state.dbFailed;
  return !!state.pins.classes?.[c] && !state.units.has(c);
}
function lockUnit(c){ API.logout("class", c); state.units.delete(c); go(null); toast("잠갔어요"); }
function lockView(c){
  const g=gradeOf(c), [,n]=c.split("-");
  if (!state.pinsLoaded) return h("div",{class:"login"}, h("p",{},"확인하는 중이에요…"));
  return h("div",{class:`login g${g}`},
    h("button",{class:"back",onclick:()=>go(null),style:"justify-self:start;margin:0"},"← 첫 화면"),
    h("div",{class:"plate",style:"justify-self:start"}, h("b",{},c), h("span",{},"반")),
    h("h1",{style:"color:var(--gc)"},`${g}학년 ${n}반 들어가기`),
    h("p",{},"우리 반 비밀번호를 입력하세요. 비밀번호는 담임 선생님께 물어보세요."),
    h("form",{style:"display:grid;gap:10px",onsubmit:async e=>{e.preventDefault();
      try{ await API.login("class", c, e.target.upin.value.trim()); }
      catch(err){ state.lockErr = err.code==="wrong_password" ? "비밀번호가 맞지 않아요." : (err.message||"들어가지 못했어요."); render(); setTimeout(()=>document.getElementById("upin")?.focus(),0); return; }
      state.lockErr=""; state.units.add(c); render();
    }},
      h("label",{},"반 비밀번호", h("input",{type:"password",id:"upin",name:"upin",autocomplete:"off",required:true})),
      h("div",{class:"err"},state.lockErr),
      h("button",{class:"btn",type:"submit",style:"--gc:var(--gc)"},"들어가기")),
    state.teacherInline ? h("form",{class:"tinline",onsubmit:async e=>{e.preventDefault();
      try{ const lr=await API.login("teacher", null, e.target.tpin.value); if (lr?.firstTime) toast("처음이라 이 비밀번호를 교사 비밀번호로 정했어요"); syncTeacher(); state.teacherInline=false; state.lockErr=""; await state.db.refresh(); render(); loadBackupMeta(); toast("선생님 모드로 들어왔어요"); }
      catch(err){ state.lockErr = err.code==="wrong_password" ? "교사 비밀번호가 맞지 않아요." : (err.message||"로그인하지 못했어요."); render(); setTimeout(()=>document.getElementById("tpin")?.focus(),0); }
    }},
      h("label",{},"교사 비밀번호", h("input",{type:"password",id:"tpin",name:"tpin",autocomplete:"current-password",required:true})),
      h("button",{class:"btn ghost",type:"submit",style:"--gc:var(--ink)"},"교사로 들어가기"))
    : h("button",{class:"linkbtn",style:"justify-self:center",onclick:()=>{state.teacherInline=true;state.lockErr="";render();setTimeout(()=>document.getElementById("tpin")?.focus(),0);}},"선생님이신가요? 교사 비밀번호로 들어가기")
  );
}
function roleName(k){ return (SCHOOL_ROLES.find(r=>r[0]===k)||[,""])[1]; }
function officerLabel(k){ const o=state.officers.school||{}; const nm=o[k]; if(!nm) return "미등록"; return o[k+"Class"] ? `${nm} (${o[k+"Class"]})` : nm; }
function openCouncilAs(k){
  if (state.teacher || state.councilUser===k){ go("council"); return; }
  if (state.councilUser && state.councilUser!==k){ API.logout("council"); state.councilUser=null; }
  state.loginPick=k; state.lockErr=""; go("council");
  setTimeout(()=>document.getElementById("cpin")?.focus(),300);
}
function councilLogout(){ API.logout("council"); state.councilUser=null; go(null); state.db.refresh(); toast("로그아웃했어요"); }
function councilLogin(){
  const pick=state.loginPick;
  const back=h("button",{class:"back",onclick:()=>{state.loginPick=null;go(null);},style:"justify-self:start;margin:0"},"← 첫 화면");
  if (!state.pinsLoaded && !state.dbFailed) return h("div",{class:"login"}, back, h("p",{},"확인하는 중이에요…"));
  const needPin = pick && !!state.pins.council?.[pick];
  return h("div",{class:"login wide"}, back,
    h("h1",{},"전교임원 로그인"),
    h("p",{},"누구인지 고르고 자기 비밀번호를 입력하세요."),
    h("div",{class:"who-grid"}, SCHOOL_ROLES.map(([k,l])=>h("button",{class:"who-card","aria-pressed":String(pick===k),
      onclick:()=>{state.loginPick=k;state.lockErr="";render();setTimeout(()=>document.getElementById("cpin")?.focus(),0);}},
      h("span",{},l), h("b",{},officerLabel(k))))),
    pick ? h("form",{style:"display:grid;gap:10px",onsubmit:async e=>{e.preventDefault();
      try{ await API.login("council", pick, needPin ? e.target.cpin.value.trim() : ""); }
      catch(err){ state.lockErr = err.code==="wrong_password" ? "비밀번호가 맞지 않아요." : (err.message||"로그인하지 못했어요."); render(); setTimeout(()=>document.getElementById("cpin")?.focus(),0); return; }
      state.lockErr=""; state.councilUser=pick; state.loginPick=null; render(); state.db.refresh();
      toast(`${(state.officers.school||{})[pick] || roleName(pick)} 님, 반가워요`);
    }},
      needPin ? h("label",{},`${roleName(pick)} 비밀번호`, h("input",{type:"password",id:"cpin",name:"cpin",autocomplete:"off",required:true}))
              : h("p",{class:"muted",style:"margin:0;font-size:13.5px"},"아직 비밀번호가 정해지지 않았어요. 선생님께 비밀번호를 정해 달라고 하세요."),
      h("div",{class:"err"},state.lockErr),
      h("button",{class:"btn",type:"submit",style:"--gc:var(--ink)"},"로그인")) : null
  );
}
function pinInput(kind, key, label){
  const on=!!state.pins[kind]?.[key];
  return h("div",{class:"pinset"},
    h("input",{type:"text",id:`pin_${kind}_${key}`,maxlength:"12",autocomplete:"off",placeholder:on?"새 비밀번호":"정하기","aria-label":label,
      onchange:async e=>{ const v=e.target.value.trim(); if(!v) return; await savePin(kind,key,v); e.target.value=""; }}),
    h("span",{class:"st "+(on?"on":"off")}, on?"설정됨":"없음"),
    on ? h("button",{class:"btn small ghost",type:"button",onclick:()=>savePin(kind,key,"")},"해제") : null);
}
async function savePin(kind, key, password){
  try{
    await API.req("PUT","/pins",{kind, key, password});
    const next={classes:{...state.pins.classes}, council:{...state.pins.council}};
    if (password) next[kind][key]=true; else delete next[kind][key];
    state.pins=next; render();
    toast(password?"비밀번호를 정했어요":"비밀번호를 해제했어요");
  }catch(e){ toast(e.message||"저장하지 못했어요. 다시 시도해 주세요."); }
}

/* ---------- 선생님께 자료 보내기 ---------- */
const MAX_ATTACH = API.limits?.attach || 8*1024*1024;   // 첨부파일 최대 크기 (웹: 8MB)
const MAX_IMAGE = API.limits?.image || 1200*1024;       // 사진은 이 크기 안으로 줄여서 보내요 (웹: 1.2MB)
const fmtSize = n => n>=1024*1024 ? `${Math.round(n/1024/1024)}MB` : `${Math.round(n/1024)}KB`;
const OK_EXT = ["png","jpg","jpeg","gif","webp","pdf","txt","hwp","hwpx","doc","docx","ppt","pptx","xls","xlsx","csv","zip"];
function fileToDataURL(f){ return new Promise((res,rej)=>{ const r=new FileReader(); r.onload=()=>res(r.result); r.onerror=rej; r.readAsDataURL(f); }); }
async function shrinkImage(f){
  const url=await fileToDataURL(f);
  const img=await new Promise((res,rej)=>{ const i=new Image(); i.onload=()=>res(i); i.onerror=rej; i.src=url; });
  for (const [max,q] of [[2000,.82],[1600,.78],[1280,.72],[1024,.66],[800,.6],[640,.55],[480,.5]]){
    const sc=Math.min(1, max/Math.max(img.width,img.height));
    const c=document.createElement("canvas"); c.width=Math.round(img.width*sc); c.height=Math.round(img.height*sc);
    c.getContext("2d").drawImage(img,0,0,c.width,c.height);
    const out=c.toDataURL("image/jpeg",q);
    if (out.length*0.75<=MAX_IMAGE) return {name:f.name.replace(/\.[^.]+$/,"")+".jpg", type:"image/jpeg", data:out};
  }
  throw new Error("too_big");
}
async function pickAttach(f){
  if (!f){ state.sendFile=null; return render(); }
  const ext=(f.name.split(".").pop()||"").toLowerCase();
  try{
    if (f.type.startsWith("image/") && ext!=="gif") state.sendFile=await shrinkImage(f);
    else {
      if (!OK_EXT.includes(ext)){ toast("이 종류의 파일은 보낼 수 없어요 (사진, pdf, 한글, 워드, 엑셀, 파워포인트, zip)"); return; }
      if (f.size>MAX_ATTACH){ toast(`파일이 너무 커요. ${fmtSize(MAX_ATTACH)}보다 작은 파일만 보낼 수 있어요.`); return; }
      const data=await fileToDataURL(f);
      state.sendFile={name:f.name, type:f.type||"application/octet-stream", data};
    }
    render();
  }catch{ toast("파일을 읽지 못했어요. 더 작은 파일로 다시 골라 주세요."); }
}
const attachUrls = {};
function attachView(a, owner){
  if (!a) return null;
  const kb=Math.max(1, Math.round((a.size || (a.data ? a.data.length*0.75 : 0))/1024));
  const isImg=(a.type||"").startsWith("image/");
  let src=a.data||null;
  if (!src && isImg && a.id){
    if (attachUrls[a.id]) src=attachUrls[a.id];
    else if (attachUrls[a.id]!==false && (state.teacher || owner)){
      attachUrls[a.id]=false;
      API.blobUrl(`/attach/${a.id}`).then(u=>{ attachUrls[a.id]=u; render(); }).catch(()=>{});
    }
  }
  return h("div",{class:"attach"},
    src && isImg ? h("img",{src,alt:a.name}) : null,
    h("span",{}, `📎 ${a.name} · ${kb>=1024?(kb/1024).toFixed(1)+"MB":kb+"KB"}`),
    a.id && (state.teacher || owner) ? h("button",{class:"btn small ghost",type:"button",onclick:()=>saveAttach(a)},"파일로 저장") : null);
}
async function saveAttach(a){
  try{
    if (a.data){ API.saveBlob(await (await fetch(a.data)).blob(), a.name); return; }
    await API.download(`/attach/${a.id}`, a.name);
  }
  catch(e){ toast("저장하지 못했어요. 다시 시도해 주세요."); }
}
function sendPane(){
  const me=state.councilUser;
  const preview = state.teacher && !me;           // 선생님은 학생이 보는 칸을 미리보기로 봐요
  const as = preview ? (state.previewRole||"president") : me;
  const list = me ? state.data.sends.filter(x=>x.from===me) : state.data.sends;
  return h("div",{},
    h("div",{class:"pane-intro"}, h("p",{}, state.teacher ? "전교임원이 보낸 자료는 교사 화면 ‘받은 자료’에서 확인하고 답장할 수 있어요." : "선생님께 하고 싶은 말, 회의 자료, 사진, 계획서를 바로 보내요. 내용만 적어서 보내도 되고, 파일은 넣지 않아도 돼요. 보낸 글은 아래에서 확인할 수 있어요.")),
    preview ? h("div",{class:"sendbar",style:"margin-bottom:10px"},
      h("div",{}, h("b",{},"학생 화면 미리보기"), h("span",{},"전교임원이 로그인하면 아래 칸이 보이고, 쓴 글은 교사 화면 ‘받은 자료’로 와요. 미리보기에서는 보낼 수 없어요.")),
      h("label",{style:"display:flex;gap:6px;align-items:center;font-size:13px"},"누구로 보기",
        h("select",{id:"prev_role",style:"width:auto",onchange:e=>{state.previewRole=e.target.value;render();}},
          SCHOOL_ROLES.map(([k,l])=>h("option",{value:k,selected:as===k},`${l} ${officerLabel(k)}`))))
    ) : null,
    (me || preview) && state.db ? h("form",{class:"compose","data-key":"send",onsubmit:e=>{e.preventDefault(); if (preview){ toast("미리보기에서는 보낼 수 없어요"); return; }
      const f=e.target; const o=state.officers.school||{};
      save("send",{from:me, fromRole:roleName(me), fromName:o[me]||"", fromClass:o[me+"Class"]||"", title:f.d_title.value.trim(), body:f.d_body.value.trim(),
        link:f.d_link.value.trim(), attach:state.sendFile||null, status:"new", reply:"", classId:"council"}, ()=>{state.sendFile=null;}, "선생님께 보냈어요");
    }},
      h("div",{class:"info"}, `보내는 사람: ${roleName(as)} ${officerLabel(as)}`),
      h("label",{},"제목", h("input",{type:"text",id:"d_title",name:"d_title",required:true,maxlength:"80",placeholder:"예: 10월 전교회의 안건 정리"})),
      h("label",{},"내용", h("textarea",{id:"d_body",name:"d_body",required:true,placeholder:"선생님께 전할 내용을 적어 주세요."})),
      h("label",{},"링크 (선택)", h("input",{type:"text",id:"d_link",name:"d_link",maxlength:"300",placeholder:"예: 구글 드라이브나 패들렛 주소"})),
      h("label",{},`파일 첨부 (선택 · ${fmtSize(MAX_ATTACH)}까지 · 사진은 자동으로 줄여서 보내요)`, h("input",{type:"file",id:"d_file",accept:"image/*,.pdf,.txt,.hwp,.hwpx,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.csv,.zip",onchange:e=>pickAttach(e.target.files[0])})),
      state.sendFile ? h("div",{class:"bkrow"}, attachView(state.sendFile), h("button",{class:"btn small ghost",type:"button",onclick:()=>{state.sendFile=null;render();}},"첨부 빼기")) : null,
      h("div",{class:"actions"}, h("button",{type:"submit",class:"btn",disabled:preview||null}, preview?"선생님께 보내기 (미리보기)":"선생님께 보내기"))
    ) : null,
    list.length ? h("div",{class:"list"}, list.map(x=>sendCard(x))) : emptyState("보낸 자료가 없어요", me ? "위 칸을 채우고 ‘선생님께 보내기’를 눌러 보세요." : "전교임원이 자료를 보내면 여기에 보여요.")
  );
}
function sendCard(x){
  const st=x.status==="seen"?"seen":"new";
  return h("article",{class:"card"},
    h("div",{class:"sender"}, h("span",{class:"srole"}, x.fromRole||roleName(x.from)), h("b",{}, x.fromName||"이름 미등록"), x.fromClass?h("span",{class:"muted"},`${x.fromClass}반`):null, h("span",{class:"muted"},`· ${fmtDate(x.createdAt)} 보냄`)),
    h("div",{class:"head"}, h("h3",{},x.title), h("span",{class:`pill n-${st}`}, st==="seen"?"선생님 확인함":"확인 전")),
    h("p",{},x.body),
    x.link ? h("p",{style:"font-size:14px"}, "🔗 ", /^https?:\/\//.test(x.link) ? h("a",{href:x.link,target:"_blank",rel:"noopener"},x.link) : x.link) : null,
    attachView(x.attach, x.from===state.councilUser),
    x.reply ? h("div",{class:"reply"}, h("b",{},"선생님 답장"), x.reply) : null,
    state.teacher ? h("div",{class:"teacher-tools"},
      h("div",{style:"display:grid;gap:6px;width:100%"},
        h("textarea",{id:"sr_"+x.id,style:"min-height:52px",placeholder:"답장을 적어 주세요 (선택)"}, x.reply||""),
        h("div",{class:"actions",style:"justify-content:space-between"},
          delControls("send",x),
          h("button",{class:"btn small",onclick:()=>updateDoc("send",x.id,{reply:document.getElementById("sr_"+x.id).value.trim(), status:"seen"},"확인하고 저장했어요")}, "확인 · 답장 저장"))
      )) : null
  );
}
/* ---------- 선생님 → 전교임원 메시지함 ---------- */
function msgTargets(m){ return m.to==="all" ? SCHOOL_ROLES.map(r=>r[0]) : [m.to]; }
function repliesFor(m){ return state.data.councilReplies.filter(r=>r.msgId===m.id); }
function myUnanswered(){
  const me=state.councilUser; if (!me) return [];
  return state.data.councilMsgs.filter(m=>msgTargets(m).includes(me) && !repliesFor(m).some(r=>r.from===me));
}
function msgUnreadForTeacher(){
  const ids=new Set(state.data.councilMsgs.map(m=>m.id));
  return state.data.councilReplies.filter(r=>!r.seen && ids.has(r.msgId)).length;
}
function msgPane(){
  const me=state.councilUser, teacher=state.teacher;
  let list=state.data.councilMsgs;
  if (me && !teacher) list=list.filter(m=>msgTargets(m).includes(me));
  const toLabel = to => to==="all" ? "전교임원 모두" : `${roleName(to)} ${officerLabel(to)}`;
  return h("div",{},
    h("div",{class:"pane-intro"},
      h("p",{}, teacher ? "전교임원에게만 보이는 메시지예요. 받은 임원이 각자 답장을 남길 수 있어요." : "선생님이 전교임원에게 보낸 메시지예요. 읽고 답장을 남겨 주세요."),
      teacher && !state.composing && !state.editing ? h("button",{class:"btn",style:"--gc:var(--ink)",onclick:()=>{state.composing=true;render();setTimeout(()=>document.getElementById("cm_title")?.focus(),0);}},"메시지 보내기") : null),
    teacher && state.composing ? msgForm() : null,
    list.length ? h("div",{class:"list"}, list.map(m=> isEditing("msg",m.id) ? msgForm(m) : msgCard(m, toLabel))) :
      emptyState("아직 메시지가 없어요", teacher ? "‘메시지 보내기’를 눌러 전교임원에게 첫 메시지를 보내 보세요." : "선생님이 메시지를 보내면 여기에 보여요.")
  );
}
function msgForm(m){
  const v=m||{};
  return h("form",{class:"compose",style:"--gc:var(--ink)","data-key":"msg-"+(m?m.id:"new"),onsubmit:e=>{e.preventDefault();
    const f=e.target;
    const body={title:f.cm_title.value.trim(), body:f.cm_body.value.trim(), to:f.cm_to.value, link:f.cm_link.value.trim(), needReply:f.cm_need.checked, classId:"council"};
    if (m) saveEdit("msg", m.id, body, "메시지를 수정했어요");
    else save("msg", body, null, "전교임원에게 보냈어요");
  }},
    m ? h("div",{class:"info",style:"font-weight:500;color:var(--ink)"},"메시지 수정 중") : null,
    h("div",{class:"row"},
      h("label",{},"받는 사람", h("select",{id:"cm_to",name:"cm_to"},
        h("option",{value:"all",selected:(v.to||"all")==="all"},"전교임원 모두"),
        SCHOOL_ROLES.map(([k,l])=>h("option",{value:k,selected:v.to===k},`${l} ${officerLabel(k)}`)))),
      h("label",{class:"check",style:"align-self:end"}, h("input",{type:"checkbox",id:"cm_need",name:"cm_need",checked:v.needReply!==false}), "답장을 받을게요")
    ),
    h("label",{},"제목", h("input",{type:"text",id:"cm_title",name:"cm_title",required:true,maxlength:"80",value:v.title||"",placeholder:"예: 10월 28일 전교회의 준비 부탁해요"})),
    h("label",{},"내용", h("textarea",{id:"cm_body",name:"cm_body",required:true,placeholder:"전교임원에게 전할 내용을 적어 주세요."}, v.body||"")),
    h("label",{},"링크 (선택)", h("input",{type:"text",id:"cm_link",name:"cm_link",maxlength:"300",value:v.link||"",placeholder:"예: https://..."})),
    h("div",{class:"actions"},
      h("button",{type:"button",class:"btn ghost",onclick:()=>{ if(m){state.editing=null;render();} else closeCompose(); }},"취소"),
      h("button",{type:"submit",class:"btn"}, m?"수정 저장":"보내기"))
  );
}
function msgCard(m, toLabel){
  const me=state.councilUser, teacher=state.teacher;
  const reps=repliesFor(m), targets=msgTargets(m);
  const mine=reps.find(r=>r.from===me);
  const answered=targets.filter(t=>reps.some(r=>r.from===t)).length;
  return h("article",{class:"card msgcard"},
    h("div",{class:"head"},
      h("span",{class:"sender"}, h("span",{class:"srole"},"선생님"), h("span",{class:"muted"},`→ ${toLabel(m.to)} · ${fmtDate(m.createdAt)}${editedNote(m)}`)),
      m.needReply!==false ? h("span",{class:"pill "+(answered===targets.length?"s-done":"s-review")}, `답장 ${answered}/${targets.length}`) : h("span",{class:"pill all"},"알림")),
    h("h3",{},m.title),
    h("p",{},m.body),
    m.link ? h("p",{style:"font-size:14px;margin:0"}, "🔗 ", /^https?:\/\//.test(m.link) ? h("a",{href:m.link,target:"_blank",rel:"noopener"},m.link) : m.link) : null,
    reps.length ? h("div",{class:"replies"}, reps.slice().sort((a,b)=>a.createdAt-b.createdAt).map(r=>h("div",{class:"reply"+(r.from===me?" mine":"")},
      h("b",{}, `${r.fromRole||roleName(r.from)} ${r.fromName||""}${r.fromClass?` (${r.fromClass})`:""}`, h("span",{class:"muted",style:"font-weight:400;margin-left:6px"}, fmtDate(r.updatedAt||r.createdAt))),
      h("div",{style:"white-space:pre-wrap;overflow-wrap:anywhere"}, r.text),
      teacher && !r.seen ? h("div",{style:"display:flex;gap:8px;align-items:center;margin-top:6px"}, h("span",{class:"pill s-new"},"새 답장"), h("button",{class:"btn small ghost",onclick:()=>updateDoc("reply",r.id,{seen:true},"확인했어요")},"확인했어요")) : null
    ))) : (m.needReply!==false ? h("p",{class:"muted",style:"margin:0;font-size:13.5px"},"아직 답장이 없어요.") : null),
    me && targets.includes(me) && m.needReply!==false ? h("form",{class:"replyform","data-key":"reply-"+m.id,onsubmit:async e=>{e.preventDefault();
      const text=e.target["rp_"+m.id].value.trim(); if(!text) return;
      const o=state.officers.school||{}, id=`${m.id}_${me}`;
      const btn=e.target.querySelector("button[type=submit]"); btn.disabled=true;
      try{
        await state.db.collection("councilReplies").doc(id).set({msgId:m.id, from:me, fromRole:roleName(me), fromName:o[me]||"", fromClass:o[me+"Class"]||"",
          text, createdAt:mine?.createdAt||Date.now(), updatedAt:Date.now(), seen:false, classId:"council"});
        e.target.reset(); toast(mine?"답장을 고쳤어요":"선생님께 답장을 보냈어요");
      }catch(err){ btn.disabled=false; toast(err?.message||"보내지 못했어요. 다시 시도해 주세요."); }
    }},
      h("label",{}, mine?"내 답장 고치기":"답장 쓰기", h("textarea",{id:"rp_"+m.id,required:true,style:"min-height:60px",placeholder:"선생님께 답장을 적어 주세요."}, mine?.text||"")),
      h("div",{class:"actions"}, h("button",{type:"submit",class:"btn small",style:"--gc:var(--ink)"}, mine?"답장 고치기":"답장 보내기"))
    ) : null,
    teacher ? h("div",{class:"head"}, h("span",{}), h("span",{style:"display:flex;gap:6px;flex-wrap:wrap"}, editBtn("msg",m), delControls("msg",m))) : null
  );
}

function inboxPage(){
  const list=state.data.sends;
  const unseen=list.filter(x=>x.status!=="seen");
  return h("div",{},
    h("div",{class:"pane-intro"}, h("p",{},`전교임원이 보낸 자료예요. 확인 전 ${unseen.length}건.`),
      h("button",{class:"btn ghost",style:"--gc:var(--ink)",onclick:()=>go("council")},"전교임원 화면 보기")),
    list.length ? h("div",{class:"list"}, [...unseen, ...list.filter(x=>x.status==="seen")].map(sendCard)) : emptyState("받은 자료가 없어요","전교임원이 ‘선생님께 자료 보내기’로 보내면 여기에 모여요.")
  );
}

/* ---------- 백업 · 설정 ---------- */
const fmtFull = ts => { if(!ts) return "없음"; const d=new Date(ts); return `${d.getFullYear()}년 ${d.getMonth()+1}월 ${d.getDate()}일 ${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`; };
function countDocs(data){ return Object.values(data||{}).reduce((n,a)=>n+(Array.isArray(a)?a.length:Object.keys(a||{}).length),0); }
async function loadBackupMeta(){
  if (!state.teacher) return;
  try{ const m=await API.req("GET","/backup/meta"); state.backupMeta=m.server||null; state.fileMeta=m.file||null; render(); }catch{}
}
async function serverSave(){
  if (state.busy) return;
  state.busy="서버에 저장하는 중이에요…"; render();
  try{ const m=await API.req("POST","/backup/save"); state.backupMeta=m.server||null; state.fileMeta=m.file||state.fileMeta; toast("서버에 저장했어요"); }
  catch(e){ toast(e.message||"서버 저장에 실패했어요. 다시 시도해 주세요."); }
  finally{ state.busy=""; render(); }
}
function prepareServerRestore(){
  if (!state.backupMeta?.savedAt){ toast("서버에 저장된 백업이 없어요."); return; }
  state.restorePending={source:"서버 백업", savedAt:state.backupMeta.savedAt, count:state.backupMeta.docCount||0, from:"server"};
  render();
}
async function fileSave(){
  if (state.busy) return;
  state.busy="파일을 만드는 중이에요…"; render();
  try{
    const j=await API.req("GET","/backup/file");
    API.saveBlob(new Blob([JSON.stringify(j)],{type:"application/json"}), `학생자치회_백업_${todayYmd()}.json`);
    state.fileMeta={savedAt:j.savedAt, docCount:countDocs(j.collections)};
    toast("파일로 저장했어요");
  }catch(e){ toast(e.message||"파일 저장에 실패했어요."); }
  finally{ state.busy=""; render(); }
}
async function fileRestorePick(f){
  if (!f) return;
  try{
    const j=JSON.parse(await f.text());
    if (j.app!=="student-council" || !j.collections) throw new Error("bad");
    state.restorePending={source:`파일 (${f.name})`, savedAt:j.savedAt, count:countDocs(j.collections), data:j}; render();
  }catch{ toast("학생자치회 백업 파일이 아니에요. 다른 파일을 골라 주세요."); }
}
async function doRestore(){
  const p=state.restorePending; if (!p || state.busy) return;
  state.restorePending=null;
  state.busy="되돌리는 중이에요…"; render();
  try{
    await API.req("POST","/backup/restore", p.from==="server" ? {from:"server"} : {data:p.data});
    await state.db.refresh();
    toast("되돌렸어요");
  }catch(e){ toast(e.message||"되돌리지 못했어요. 다시 시도해 주세요."); }
  finally{ state.busy=""; render(); }
}
function backupPage(){
  const bm=state.backupMeta, fm=state.fileMeta, p=state.restorePending, busy=!!state.busy;
  return h("div",{class:"bk"},
    state.busy ? h("div",{class:"busy"},state.busy) : null,
    p ? h("div",{class:"warnbox",role:"alert"},
      h("p",{}, h("strong",{},`${p.source} · ${fmtFull(p.savedAt)} 저장본`), `으로 되돌릴까요? 글 ${p.count}개가 그때 상태로 바뀌고, 그 뒤에 쓴 글은 사라져요. 비밀번호와 백업 기록은 그대로예요.`),
      h("div",{class:"bkrow"},
        h("button",{class:"btn",style:"--gc:var(--danger)",onclick:doRestore},"되돌리기"),
        h("button",{class:"btn ghost",style:"--gc:var(--ink)",onclick:()=>{state.restorePending=null;render();}},"취소"))) : null,
    h("section",{class:"bkbox"},
      h("h3",{},"서버 저장"),
      h("p",{class:"muted",style:"margin:0;font-size:13.5px"},"지금 홈페이지의 모든 글과 기록을 서버(Cloudflare KV)에 저장본으로 남겨요. 저장본은 한 개만 남고, 새로 저장하면 바뀌어요."),
      h("div",{class:"when"},"마지막 서버 저장: ", h("b",{},fmtFull(bm?.savedAt)), bm?.docCount!=null?` · 글 ${bm.docCount}개`:""),
      h("div",{class:"bkrow"},
        h("button",{class:"btn",style:"--gc:var(--ink)",disabled:busy,onclick:serverSave},"서버 저장"),
        h("button",{class:"btn ghost",style:"--gc:var(--ink)",disabled:busy||!bm?.savedAt,onclick:prepareServerRestore},"서버 복원"))
    ),
    h("section",{class:"bkbox"},
      h("h3",{},"파일 저장"),
      h("p",{class:"muted",style:"margin:0;font-size:13.5px"},"모든 기록과 첨부파일을 JSON 파일 하나로 컴퓨터에 내려받아요. 학기 말이나 큰 변경 전에 저장해 두세요."),
      h("div",{class:"when"},"마지막 파일 저장: ", h("b",{},fmtFull(fm?.savedAt))),
      h("div",{class:"bkrow"},
        h("button",{class:"btn",style:"--gc:var(--ink)",disabled:busy,onclick:fileSave},"파일 저장"),
        h("label",{class:"btn ghost",style:"--gc:var(--ink);display:inline-block;cursor:pointer"},"파일 복원",
          h("input",{type:"file",id:"restore_file",accept:".json,application/json",hidden:true,disabled:busy,onchange:e=>{fileRestorePick(e.target.files[0]); e.target.value="";}})))
    ),
    h("section",{class:"bkbox"},
      h("h3",{},"교사 비밀번호"),
      API.canChangeTeacherPassword
        ? [h("p",{class:"muted",style:"margin:0;font-size:13.5px"},"교사 비밀번호는 반·전교임원 비밀번호와 따로 관리돼요. 학생은 볼 수 없어요."),
           h("form",{class:"bkrow",onsubmit:async e=>{e.preventDefault();
             const a=e.target.np1.value, b=e.target.np2.value;
             if (a.length<4) return toast("4자 이상으로 정해 주세요.");
             if (a!==b) return toast("두 비밀번호가 달라요.");
             try{ await API.req("PUT","/teacher-password",{password:a}); e.target.reset(); toast("교사 비밀번호를 바꿨어요"); }
             catch(err){ toast(err.message||"바꾸지 못했어요. 다시 시도해 주세요."); }
           }},
             h("input",{type:"password",id:"np1",name:"np1",autocomplete:"new-password",placeholder:"새 비밀번호",style:"max-width:160px",required:true}),
             h("input",{type:"password",id:"np2",name:"np2",autocomplete:"new-password",placeholder:"한 번 더",style:"max-width:160px",required:true}),
             h("button",{class:"btn small",type:"submit",style:"--gc:var(--ink)"},"바꾸기"))]
        : h("p",{class:"muted",style:"margin:0;font-size:13.5px"},"교사 비밀번호는 반·전교임원 비밀번호와 따로 관리돼요. 코드에는 들어 있지 않고, Cloudflare Pages 설정의 환경변수 ADMIN_PASSWORD에 저장돼요. 바꾸려면 그 값을 고친 뒤 다시 배포하세요. 바꾸면 모든 교사 로그인이 풀려요.")
    )
  );
}

/* ---------- 기지개 체조 ---------- */
function isChallengeMonth(){ const t=new Date(); return t.getFullYear()===2026 && !!CHALLENGES[t.getMonth()+1]; }
/* 오늘이 그 달의 며칠째인지 (지난달이면 99, 아직 안 온 달이면 0) */
function chToday(ch){ const t=new Date(); if (t.getFullYear()===ch.year && t.getMonth()+1===ch.month) return t.getDate(); return t>new Date(ch.year,ch.month,0) ? 99 : 0; }
function calWeeks(ch=curChallenge()){
  const {year,month,holidays,goal}=ch, last=new Date(year,month,0).getDate();
  const weeks=[]; let cur=null;
  for (let d=1; d<=last; d++){
    const dow=new Date(year,month-1,d).getDay(); // 0 일 ~ 6 토
    if (dow===0||dow===6) { cur=null; continue; }
    if (!cur){ cur={slots:[null,null,null,null,null]}; weeks.push(cur); }
    cur.slots[dow-1]={d, holiday:holidays[d]||null};
  }
  weeks.forEach(w=>{
    const open=w.slots.filter(x=>x&&!x.holiday).map(x=>x.d);
    w.open=open; w.goal=Math.min(goal, open.length);
    w.done=set=>open.filter(d=>set.has(d)).length;
  });
  return weeks;
}
/* 전교임원이 보는 10월 기지개 체조 결과 (보기만 해요) */
/* ---------- 11월 전통놀이의 달 · 장대 고리던지기 대항전 ---------- */
const RING = { title:"장대 고리던지기 대항전", month:"전통놀이의 달", place:"보도블럭", maxPlayers:10, rounds:3, secs:60,
  applyFrom:"2026-11-09", applyTo:"2026-11-20",          // 신청: 11/9(월)부터 경기 마지막 날 11/20(금)까지 계속 받아요
  days:["2026-11-16","2026-11-17","2026-11-18","2026-11-19","2026-11-20"], slots:["중간놀이 시간","점심시간"] };  // 경기 기간: 11/16(월) ~ 11/20(금)
function ringApplyState(){ const t=todayYmd(); return t<RING.applyFrom ? "before" : t>RING.applyTo ? "after" : "open"; }
const RING_IMG = window.RING_IMG_SRC || "/img/ring-toss.png";
function ringApplied(){ return state.data.ringApply.filter(a=>a.applied!==false); }
function ringScoreOf(c){ return state.data.ringScores.find(s=>s.classId===c); }
/* 예전에 11/9~11/13 주간으로 배정한 일정은 같은 요일의 11/16~11/20로 옮겨서 보여 줘요 */
function ringShiftDate(d){ return d>="2026-11-09" && d<="2026-11-13" ? ymdAdd(d,7) : d; }
function ringSchedOf(c){ const r=state.data.ringSchedule.find(s=>s.classId===c); return r && r.date ? {...r, date:ringShiftDate(r.date)} : null; }
/* 선생님이 대항전 탭을 열면 옮긴 날짜를 실제로 저장해 둬요 (한 번만) */
let ringMigrating=false;
async function ringMigrateOld(){
  if (!state.teacher || ringMigrating || !state.db) return;
  const old=state.data.ringSchedule.filter(r=>r.date && r.date!==ringShiftDate(r.date));
  if (!old.length) return;
  ringMigrating=true;
  try{
    for (const r of old){ const {id,_w,...rest}=r; await state.db.collection("ringSchedule").doc(r.id).set({...rest, date:ringShiftDate(r.date), updatedAt:Date.now()}); }
    toast(`예전 배정 ${old.length}개를 11월 16일 주간 같은 요일로 옮겼어요`);
  }catch(e){ ringMigrating=false; }
}
function ringTotal(sc){ return sc ? (sc.rounds||[]).reduce((n,v)=>n+(Number(v)||0),0) : null; }
function ringWhen(sd){ return sd ? `${planLabel({date:sd.date})} ${sd.slot||""}`.trim() : ""; }
const byClass = (a,b)=>a.localeCompare(b,undefined,{numeric:true});
function ringStanding(){
  const rows = ringApplied().map(a=>{ const sc=ringScoreOf(a.classId); return {c:a.classId, apply:a, sc, sd:ringSchedOf(a.classId), total:ringTotal(sc)}; });
  const played = rows.filter(r=>r.sc && (r.sc.rounds||[]).length===RING.rounds).sort((a,b)=>b.total-a.total || byClass(a.c,b.c));
  let rank=0, prev=null; played.forEach((r,i)=>{ if (r.total!==prev){ rank=i+1; prev=r.total; } r.rank=rank; });
  const waiting = rows.filter(r=>!played.includes(r)).sort((a,b)=>((a.sd?.date||"9")+(a.sd?.slot||"")).localeCompare((b.sd?.date||"9")+(b.sd?.slot||"")) || byClass(a.c,b.c));
  return {played, waiting};
}
function ringHomeBanner(){
  const t=new Date(); if (!(t.getFullYear()===2026 && (t.getMonth()+1===10 || t.getMonth()+1===11))) return null;
  const {played, waiting} = ringStanding();
  const top=played.slice(0,3);
  return h("section",{class:"ringbanner"},
    h("img",{src:RING_IMG,alt:"장대 고리던지기",class:"rb-img"}),
    h("div",{style:"display:grid;gap:8px;min-width:0"},
      h("div",{class:"rb-head"},
        h("span",{class:"rb-tag"},`11월 ${RING.month}`),
        h("b",{},RING.title)),
      h("div",{class:"muted",style:"font-size:13.5px"}, `신청 받는 중 (11월 20일까지) · 경기 11월 16일(월) ~ 20일(금) · 장소: ${RING.place} · 신청 ${played.length+waiting.length}반 · 경기 끝 ${played.length}반`),
      top.length ? h("ol",{class:"rb-top"}, top.map(r=>h("li",{}, h("span",{class:"medal m"+r.rank}, `${r.rank}위`), h("b",{},r.c), h("span",{},`${r.total}개`))))
        : h("p",{class:"muted",style:"margin:0;font-size:13.5px"}, "1~6학년 학급 신청을 받고 있어요. 우리 반 페이지 → 월별 활동 → 11월에서 신청하면 선생님이 경기 날짜와 시간을 정해 알려 줘요."))
  );
}
function ringSchedList(highlight){
  const rows = ringApplied().map(a=>({c:a.classId, sd:ringSchedOf(a.classId)})).filter(r=>r.sd);
  if (!rows.length) return null;
  const byDay = {}; rows.forEach(r=>{ (byDay[r.sd.date] ||= []).push(r); });
  return h("div",{class:"ringsched"}, RING.days.filter(d=>byDay[d]).map(d=>h("div",{class:"rs-day"},
    h("b",{}, planLabel({date:d})),
    byDay[d].sort((a,b)=>RING.slots.indexOf(a.sd.slot)-RING.slots.indexOf(b.sd.slot) || byClass(a.c,b.c)).map(r=>
      h("div",{class:"rs-item g"+gradeOf(r.c)+(r.c===highlight?" mine":"")}, h("span",{class:"cls",style:"color:var(--gc)"},r.c), h("span",{}, r.sd.slot||""))))));
}
function ringBoard(highlight){
  const {played, waiting} = ringStanding();
  const best = {}; played.forEach(r=>{ const g=gradeOf(r.c); if (!best[g] || r.total>best[g]) best[g]=r.total; });
  if (!played.length && !waiting.length) return emptyState("아직 신청한 학급이 없어요","1~6학년 학급이 신청하면 여기에 결과판이 생겨요.");
  return h("div",{class:"tbl-wrap"}, h("table",{class:"atbl ringtbl"},
    h("thead",{}, h("tr",{}, h("th",{},"순위"), h("th",{},"반"), h("th",{},"1판"), h("th",{},"2판"), h("th",{},"3판"), h("th",{},"합계"), h("th",{},"경기 일시"))),
    h("tbody",{},
      played.map(r=>h("tr",{class:`g${gradeOf(r.c)}`+(r.c===highlight?" mine":"")},
        h("td",{}, h("span",{class:"medal m"+(r.rank<=3?r.rank:0)}, `${r.rank}위`)),
        h("td",{}, h("span",{class:"cls",style:"color:var(--gc)"},r.c), best[gradeOf(r.c)]===r.total ? h("span",{class:"gbest"},`${gradeOf(r.c)}학년 1위`) : null),
        (r.sc.rounds||[]).map(v=>h("td",{},`${v}개`)),
        h("td",{}, h("b",{class:"rtotal"},`${r.total}개`)),
        h("td",{}, r.sd ? ringWhen(r.sd) : (r.sc.date ? fmtYmd(r.sc.date) : "-")))),
      waiting.map(r=>h("tr",{class:`g${gradeOf(r.c)} waiting`+(r.c===highlight?" mine":"")},
        h("td",{},"–"), h("td",{}, h("span",{class:"cls",style:"color:var(--gc)"},r.c)),
        h("td",{colspan:"4",class:"muted"}, r.sd ? "경기 전" : "일정 배정 전"), h("td",{}, r.sd ? ringWhen(r.sd) : "-")))
    )
  ));
}
function ringRules(){
  return h("div",{class:"ringintro"},
    h("img",{src:RING_IMG,alt:"장대 고리던지기 하는 모습",class:"ri-img"}),
    h("div",{class:"ringrules"},
      h("div",{}, h("b",{},`최대 ${RING.maxPlayers}명`), h("span",{},"한 판 참가 · 10명보다 적어도 돼요")),
      h("div",{}, h("b",{},`1분 × ${RING.rounds}판`), h("span",{},"한 학생이 여러 판에 나와도 돼요")),
      h("div",{}, h("b",{},"세 판 합산"), h("span",{},"장대에 건 고리 수를 모두 더해요")),
      h("div",{}, h("b",{},RING.place), h("span",{},"경기 장소")),
      h("div",{}, h("b",{},"신청 ~ 11/20"), h("span",{},"1~6학년 원하는 학급은 언제든 신청해요")),
      h("div",{}, h("b",{},"경기 11/16 ~ 11/20"), h("span",{},"선생님이 반별 일시를 배정해요")),
      null));
}
function ringPane(){
  const id=state.classId, g=gradeOf(id);
  const mine=state.data.ringApply.find(a=>a.classId===id);
  const applied = mine && mine.applied!==false;
  const sc=ringScoreOf(id), sd=ringSchedOf(id);
  return h("div",{},
    h("div",{class:"pane-intro"}, h("p",{}, `11월은 ${RING.month}! 참여하고 싶은 학급이 신청하면 선생님이 경기 날짜와 시간을 정해 알려 줘요. 결과는 모든 반에 공개돼요.`)),
    ringRules(),
    h("section",{class:"card ringapply"},
      h("div",{class:"head"}, h("h3",{},`${id}반 참여 신청`), h("span",{class:"pill "+(applied?"s-done":"all")}, applied?"신청 완료":"신청 전")),
      applied
        ? [sd ? h("div",{class:"ringnotice"}, h("span",{},"📅 경기 일정이 정해졌어요"), h("b",{}, ringWhen(sd)), h("span",{},`장소: ${RING.place}`))
              : h("p",{class:"muted",style:"margin:0;font-size:14px"},`희망 시간: ${mine.slot||"상관없음"} · 선생님이 경기 날짜와 시간을 정하면 여기에 알려 드려요.`),
           sc ? h("p",{style:"margin:0"}, h("b",{},`우리 반 기록 ${ringTotal(sc)}개`), ` (${(sc.rounds||[]).join(" + ")})`) : null,
           !sc && !sd && writeAllowed("ring") ? h("div",{class:"actions",style:"justify-content:flex-start"},
             h("button",{class:"btn small ghost",onclick:()=>ringApply(id,false)},"신청 취소")) : null]
        : writeAllowed("ring") && ringApplyState()!=="open" && !state.teacher
          ? h("p",{class:"muted",style:"margin:0"}, ringApplyState()==="before" ? "신청 기간은 11월 9일(월) ~ 13일(금)이에요. 9일부터 이 칸에서 신청할 수 있어요." : "신청이 마감됐어요(11월 20일까지). 결과판에서 다른 반 경기를 응원해요!")
        : writeAllowed("ring") ? h("form",{class:"ringform","data-key":"ring-apply",onsubmit:e=>{e.preventDefault();
            ringApply(id,true,{slot:e.target.r_slot.value});
          }},
            h("label",{style:"max-width:280px"},"희망 시간 (선생님이 참고해요)", h("select",{id:"r_slot",name:"r_slot"}, ["상관없음",...RING.slots].map(o=>h("option",{},o)))),
            h("div",{class:"actions",style:"justify-content:flex-start"}, h("button",{class:"btn",type:"submit"},"우리 반 참여 신청")))
        : h("p",{class:"muted",style:"margin:0"},"반 비밀번호로 들어오면 신청할 수 있어요.")
    ),
    ringSchedList(id) ? [h("h3",{class:"ringtitle"},"경기 일정"), ringSchedList(id)] : null,
    h("h3",{class:"ringtitle"},"전체 결과판"),
    ringBoard(id)
  );
}
async function ringApply(id, on, extra={}){
  const ref=state.db.collection("ringApply").doc(id);
  const cur=state.data.ringApply.find(a=>a.classId===id);
  try{
    await ref.set({classId:id, applied:on, slot:extra.slot||cur?.slot||"", createdAt:cur?.createdAt||Date.now(), updatedAt:Date.now()});
    toast(on?`${id}반 신청 완료! 일정이 정해지면 월별 활동 → 11월에서 알려 드려요`:"신청을 취소했어요");
  }catch(e){ toast(e?.message||"저장하지 못했어요. 다시 시도해 주세요."); }
}
function ringJudgePane(){
  setTimeout(ringMigrateOld,0);
  const canJudge = state.teacher || !!state.councilUser;
  const list = ringApplied().slice().sort((a,b)=>byClass(a.classId,b.classId));
  return h("div",{},
    h("div",{class:"pane-intro"}, h("p",{}, state.teacher ? "신청한 학급에 경기 날짜와 시간을 배정하면 그 반 페이지에 바로 알림이 떠요. 경기가 끝나면 판마다 넣은 고리 수를 적어요." : canJudge ? "경기가 끝나면 판마다 넣은 고리 수를 적고 저장해요. 모든 반 결과판에 바로 보여요." : "전교임원이 로그인하면 기록을 넣을 수 있어요.")),
    ringRules(),
    !list.length ? emptyState("아직 신청한 학급이 없어요","각 반 페이지 → 월별 활동 → 11월에서 신청할 수 있어요.") : null,
    state.teacher && list.length ? [h("h3",{class:"ringtitle"},"경기 일정 배정 (11/16 ~ 11/20)"),
      h("div",{class:"tbl-wrap"}, h("table",{class:"atbl ringjudge"},
        h("thead",{}, h("tr",{}, h("th",{},"반"), h("th",{},"희망 시간"), h("th",{},"날짜"), h("th",{},"시간"), h("th",{},""))),
        h("tbody",{}, list.map(a=>{ const c=a.classId, sd=ringSchedOf(c);
          return h("tr",{class:`g${gradeOf(c)}`},
            h("td",{}, h("span",{class:"cls",style:"color:var(--gc)"},c)),
            h("td",{class:"muted"}, a.slot||"상관없음"),
            h("td",{}, h("select",{id:`rs_${c}_d`,"aria-label":`${c} 경기 날짜`}, h("option",{value:""},"날짜 선택"), RING.days.map(d=>h("option",{value:d,selected:sd?.date===d},planLabel({date:d}))))),
            h("td",{}, h("select",{id:`rs_${c}_s`,"aria-label":`${c} 경기 시간`}, RING.slots.map(o=>h("option",{value:o,selected:(sd?.slot||(a.slot!=="상관없음"?a.slot:""))===o},o)))),
            h("td",{}, h("div",{class:"rowbtns"},
              h("button",{class:"btn small",style:"--gc:var(--ink)",onclick:()=>ringAssign(c)}, sd?"일정 수정":"배정하기"),
              sd ? h("button",{class:"btn small ghost",onclick:()=>ringUnassign(c)},"배정 취소") : null)));
        }))
      )),
      ringSchedList()] : (list.length && ringSchedList() ? [h("h3",{class:"ringtitle"},"경기 일정"), ringSchedList()] : null),
    canJudge && list.length ? [h("h3",{class:"ringtitle"},"경기 기록 입력"),
      h("div",{class:"tbl-wrap"}, h("table",{class:"atbl ringjudge"},
        h("thead",{}, h("tr",{}, h("th",{},"반"), h("th",{},"경기 일시"), h("th",{},"1판"), h("th",{},"2판"), h("th",{},"3판"), h("th",{},""))),
        h("tbody",{}, list.slice().sort((a,b)=>((ringSchedOf(a.classId)?.date||"9")).localeCompare(ringSchedOf(b.classId)?.date||"9") || byClass(a.classId,b.classId)).map(a=>{ const c=a.classId, sc=ringScoreOf(c), r=sc?.rounds||[], sd=ringSchedOf(c);
          const num=(i)=>h("input",{type:"number",id:`rj_${c}_${i}`,min:"0",max:"300",inputmode:"numeric",value:r[i]??"","aria-label":`${c} ${i+1}판`});
          return h("tr",{class:`g${gradeOf(c)}`},
            h("td",{}, h("span",{class:"cls",style:"color:var(--gc)"},c)),
            h("td",{class:"muted"}, sd ? ringWhen(sd) : "배정 전"),
            h("td",{},num(0)), h("td",{},num(1)), h("td",{},num(2)),
            h("td",{}, h("div",{class:"rowbtns"},
              h("button",{class:"btn small",style:"--gc:var(--ink)",onclick:()=>ringSave(c)}, sc?"수정":"저장"),
              sc && state.teacher ? h("button",{class:"btn small ghost",onclick:()=>ringClear(c)},"지우기") : null)));
        }))
      ))] : null,
    h("h3",{class:"ringtitle"},"전체 결과판"),
    ringBoard()
  );
}
async function ringAssign(c){
  const date=document.getElementById(`rs_${c}_d`).value, slot=document.getElementById(`rs_${c}_s`).value;
  if (!date){ toast("경기 날짜를 골라 주세요."); return; }
  const cur=state.data.ringSchedule.find(s=>s.classId===c);
  try{
    await state.db.collection("ringSchedule").doc(c).set({classId:c, date, slot, createdAt:cur?.createdAt||Date.now(), updatedAt:Date.now()});
    toast(`${c}반: ${planLabel({date})} ${slot}로 배정했어요. 반 페이지에 알림이 떠요`);
  }catch(e){ toast(e?.message||"저장하지 못했어요."); }
}
async function ringUnassign(c){
  const cur=state.data.ringSchedule.find(s=>s.classId===c); if (!cur) return;
  try{ await state.db.collection("ringSchedule").doc(c).set({classId:c, date:"", slot:"", createdAt:cur.createdAt||Date.now(), updatedAt:Date.now()}); toast("배정을 취소했어요"); }
  catch(e){ toast(e?.message||"저장하지 못했어요."); }
}
async function ringSave(c){
  const vals=[0,1,2].map(i=>document.getElementById(`rj_${c}_${i}`).value.trim());
  if (vals.some(v=>v==="" || !/^\d+$/.test(v) || Number(v)>300)){ toast("세 판 모두 0~300 사이 숫자로 적어 주세요."); return; }
  const cur=ringScoreOf(c);
  try{
    await state.db.collection("ringScores").doc(c).set({classId:c, rounds:vals.map(Number), date:ringSchedOf(c)?.date||todayYmd(),
      judge:state.councilUser?roleName(state.councilUser):"선생님", createdAt:cur?.createdAt||Date.now(), updatedAt:Date.now()});
    toast(`${c}반 기록 ${vals.reduce((n,v)=>n+Number(v),0)}개 저장했어요`);
  }catch(e){ toast(e?.message||"저장하지 못했어요. 다시 시도해 주세요."); }
}
async function ringClear(c){
  try{ await state.db.collection("ringScores").doc(c).delete(); toast("기록을 지웠어요"); }
  catch(e){ toast(e?.message||"지우지 못했어요."); }
}

/* ---------- 11월 전통놀이 물품 대여 (자치회 관리) ---------- */
const RENTAL = { month:11, days:7,
  items:[
    {id:"yut",    name:"대형 윷놀이",     qty:2, icon:"🎲"},
    {id:"ojaemi", name:"오재미 던지기",   qty:2, icon:"🎯"},
    {id:"ring",   name:"장대 고리던지기", qty:5, icon:"⭕"},
    {id:"ddakji", name:"대형 딱지치기",   qty:1, icon:"🟥"},
  ]};
const RENT_ST = {reserved:"신청됨 · 받기 전", out:"대여 중", returned:"반납 완료", canceled:"취소"};
function ymdAdd(ymd, n){ const [y,m,d]=ymd.split("-").map(Number); const t=new Date(y,m-1,d+n); return `${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,"0")}-${String(t.getDate()).padStart(2,"0")}`; }
function rentItem(id){ return RENTAL.items.find(x=>x.id===id) || {name:id, qty:0, icon:""}; }
function rentActive(){ return state.data.rentals.filter(r=>r.status==="reserved" || r.status==="out"); }
/* 기간 [start, due)이 겹치는 활성 대여 수 */
function rentUsed(item, start, due, exceptId){
  return rentActive().filter(r=>r.item===item && r.id!==exceptId && r.start<due && start<r.due).length;
}
function rentFreeNow(item){ const t=todayYmd(); return rentItem(item).qty - rentUsed(item, t, ymdAdd(t,1)); }
function rentNextFree(item){
  const t=todayYmd(), dues=rentActive().filter(r=>r.item===item && r.due>t).map(r=>r.due).sort();
  return dues[0] || null;
}
function rentLate(r){ return r.status==="out" && r.due<=todayYmd(); }
function rentDateLabel(ymd){ return planLabel({date:ymd}); }
function rentalSection(id){
  const canManage = state.teacher || !!state.councilUser;
  const mine = id ? state.data.rentals.filter(r=>r.classId===id && r.status!=="canceled") : [];
  const t=todayYmd();
  const all = state.data.rentals.filter(r=>r.status!=="canceled")
    .sort((a,b)=>({out:0,reserved:1,returned:2}[a.status]-{out:0,reserved:1,returned:2}[b.status]) || a.start.localeCompare(b.start) || byClass(a.classId,b.classId));
  return h("section",{class:"rent",style:id?null:"--gc:var(--ink)"},
    h("div",{class:"ex-head"},
      h("div",{}, h("h3",{},"🎲 11월 전통놀이 물품 대여"),
        h("p",{}, `신청한 날부터 ${RENTAL.days}일(1주일) 동안 쓰고 반납해요. 물품은 전교임원(자치회)이 빌려주고 돌려받아요.`))),
    h("div",{class:"rent-items"}, RENTAL.items.map(it=>{ const free=rentFreeNow(it.id), next=free<=0?rentNextFree(it.id):null;
      return h("div",{class:"rent-item"+(free<=0?" none":"")},
        h("span",{class:"ri-icon","aria-hidden":"true"},it.icon),
        h("b",{},it.name),
        h("span",{class:"ri-count"}, free>0 ? `지금 빌릴 수 있어요 ${free}/${it.qty}` : `모두 대여 중 (0/${it.qty})`),
        next ? h("small",{},`${rentDateLabel(next)} 반납 예정`) : null);
    })),
    id ? rentForm(id) : null,
    id && mine.length ? h("div",{class:"rent-mine"}, h("b",{},`${id}반 대여`),
      mine.sort((a,b)=>b.start.localeCompare(a.start)).map(r=>h("div",{class:"rent-row"+(rentLate(r)?" late":"")},
        h("span",{}, `${rentItem(r.item).icon} ${rentItem(r.item).name}`),
        h("span",{class:"muted"}, `${rentDateLabel(r.start)} ~ ${rentDateLabel(r.due)} 반납`),
        h("span",{class:`pill rst-${r.status}`}, rentLate(r) ? "반납일 지남" : RENT_ST[r.status]),
        r.status==="reserved" && writeAllowed("rental") && !canManage ? h("button",{class:"btn small ghost",onclick:()=>rentSet(r,"canceled","신청을 취소했어요")},"신청 취소") : null
      ))) : null,
    h("h3",{class:"ringtitle"}, canManage ? "대여 관리 (전교임원·선생님)" : "전체 대여 현황"),
    all.length ? h("div",{class:"tbl-wrap"}, h("table",{class:"atbl renttbl"},
      h("thead",{}, h("tr",{}, h("th",{},"반"), h("th",{},"물품"), h("th",{},"기간"), h("th",{},"상태"), canManage ? h("th",{},"") : null)),
      h("tbody",{}, all.map(r=>h("tr",{class:`g${gradeOf(r.classId)}`+(r.classId===id?" mine":"")+(rentLate(r)?" late":"")},
        h("td",{}, h("span",{class:"cls",style:"color:var(--gc)"},r.classId)),
        h("td",{}, `${rentItem(r.item).icon} ${rentItem(r.item).name}`),
        h("td",{}, `${rentDateLabel(r.start)} ~ ${rentDateLabel(r.due)}`),
        h("td",{}, h("span",{class:`pill rst-${r.status}`}, rentLate(r) ? "반납일 지남" : RENT_ST[r.status])),
        canManage ? h("td",{}, h("div",{class:"rowbtns"},
          r.status==="reserved" ? h("button",{class:"btn small",style:"--gc:var(--ink)",onclick:()=>rentSet(r,"out","빌려줬어요. 반납일을 꼭 알려 주세요")},"빌려줌") : null,
          r.status==="out" ? h("button",{class:"btn small",style:"--gc:var(--ok)",onclick:()=>rentSet(r,"returned","반납을 확인했어요")},"반납 확인") : null,
          r.status!=="returned" ? h("button",{class:"btn small ghost",onclick:()=>rentSet(r,"canceled","대여를 취소했어요")},"취소") : null)) : null
      )))
    )) : emptyState("아직 대여 신청이 없어요", id ? "위에서 물품과 시작일을 골라 신청해요." : "각 반 페이지 → 월별 활동 → 11월에서 신청할 수 있어요.")
  );
}
function rentForm(id){
  if (!writeAllowed("rental")) return h("p",{class:"muted",style:"margin:0"},"반 비밀번호로 들어오면 신청할 수 있어요.");
  const t=todayYmd();
  const d=state.rentDraft && state.rentDraft.classId===id ? state.rentDraft : {classId:id, item:"", start:t};
  const due=d.start ? ymdAdd(d.start, RENTAL.days) : "";
  const left = d.item && d.start ? rentItem(d.item).qty - rentUsed(d.item, d.start, due) : null;
  return h("form",{class:"rent-form",onsubmit:e=>{e.preventDefault(); rentApply(id);}},
    h("div",{class:"row"},
      h("label",{},"빌릴 물품", h("select",{id:"rt_item",onchange:e=>{state.rentDraft={...d,item:e.target.value};render();}},
        h("option",{value:""},"물품 고르기"), RENTAL.items.map(it=>h("option",{value:it.id,selected:d.item===it.id},`${it.icon} ${it.name} (전체 ${it.qty})`)))),
      h("label",{},"쓰기 시작하는 날", h("input",{type:"date",id:"rt_start",min:t,max:"2026-11-30",value:d.start,onchange:e=>{state.rentDraft={...d,start:e.target.value};render();}})),
      h("div",{class:"rent-due"}, h("span",{},"반납일 (1주일 뒤)"), h("b",{}, due ? rentDateLabel(due) : "-"))),
    left!=null ? h("p",{class:left>0?"rent-ok":"rent-no"}, left>0 ? `이 기간에 ${left}세트 빌릴 수 있어요.` : "이 기간에는 모두 대여 중이에요. 다른 날짜를 골라 주세요.") : null,
    h("div",{class:"actions",style:"justify-content:flex-start"}, h("button",{class:"btn",type:"submit",disabled:!(left>0)},"대여 신청")));
}
async function rentApply(id){
  const d=state.rentDraft; if (!d || d.classId!==id || !d.item || !d.start){ toast("물품과 시작일을 골라 주세요."); return; }
  const due=ymdAdd(d.start, RENTAL.days);
  if (rentItem(d.item).qty - rentUsed(d.item, d.start, due) <= 0){ toast("그 기간에는 모두 대여 중이에요."); return; }
  if (state.data.rentals.some(r=>r.classId===id && r.item===d.item && (r.status==="reserved"||r.status==="out"))){ toast("이미 같은 물품을 신청했어요. 반납한 뒤에 다시 신청해요."); return; }
  try{
    await state.db.collection("rentals").add({classId:id, item:d.item, start:d.start, due, status:"reserved", updatedAt:Date.now()});
    state.rentDraft=null; render();
    toast(`${rentItem(d.item).name} 신청 완료! ${rentDateLabel(d.start)}에 전교임원에게 받아 가요`);
  }catch(e){ toast(e?.message||"신청하지 못했어요. 다시 시도해 주세요."); }
}
async function rentSet(r, status, msg){
  const {id, _w, ...rest}=r;
  try{ await state.db.collection("rentals").doc(r.id).set({...rest, status, updatedAt:Date.now(), [status+"At"]:Date.now()}); toast(msg); }
  catch(e){ toast(e?.message||"저장하지 못했어요. 다시 시도해 주세요."); }
}

/* ---------- 12월 목표: 생활 포스터 제출 (4~6학년) ---------- */
const POSTER = { year:2026, month:12, title:"12월 목표 포스터",
  themes:[
    {id:"winter",   name:"겨울철",         icon:"❄️", ex:"빙판길 조심, 감기 예방 손 씻기, 교실 환기, 따뜻한 옷차림"},
    {id:"facility", name:"학교 내 시설",   icon:"🏫", ex:"화장실·복도·계단 바르게 쓰기, 물건 아껴 쓰기, 불 끄기·물 잠그기"},
    {id:"habit",    name:"기본 생활습관", icon:"🌱", ex:"인사하기, 바른 말 고운 말, 정리정돈, 차례 지키기"},
  ],
  maxFiles:4 };
const POSTER_TOTAL = Math.min(20*1024*1024, MAX_ATTACH*POSTER.maxFiles);   // 한 번에 올리는 파일 합계
function posterTheme(id){ return POSTER.themes.find(t=>t.id===id) || {id, name:id||"주제 없음", icon:"🖼️", ex:""}; }
function isPosterClass(id){ return COUNCIL_CLASSES.includes(id); }
function postersOf(id){ return state.data.posters.filter(p=>p.classId===id).sort((a,b)=>(b.createdAt||0)-(a.createdAt||0)); }
function posterMonthNow(){ const t=new Date(); return t.getFullYear()===POSTER.year && t.getMonth()+1===POSTER.month; }
function posterSubmittedClasses(){ return new Set(state.data.posters.map(p=>p.classId)); }
function openPoster(id){ state.tab="activity"; state.month=POSTER.month; state.posterJump=true; go(id); }
function fileSize(f){ return f.size || (f.data ? Math.round(f.data.length*0.75) : 0); }
function isImgFile(f){ return (f.type||"").startsWith("image/"); }

/* 첫 화면 배너: 12월에만 보여요 */
function posterHomeBanner(){
  if (!posterMonthNow()) return null;
  const done=posterSubmittedClasses();
  const n=COUNCIL_CLASSES.filter(c=>done.has(c)).length;
  return h("section",{class:"pbanner",id:"poster-home"},
    h("div",{class:"pb-main"},
      h("div",{class:"rb-head"}, h("span",{class:"pb-tag"},"12월 목표"), h("b",{},"우리 학교 생활 포스터 만들기")),
      h("p",{class:"muted",style:"margin:0;font-size:13.5px"}, `4~6학년 각 반에서 주제를 하나 골라 포스터를 만들어 제출해요 · 제출 ${n}/${COUNCIL_CLASSES.length}반`),
      h("div",{class:"pb-themes"}, POSTER.themes.map(t=>h("span",{class:"pb-theme"}, h("span",{"aria-hidden":"true"},t.icon), t.name)))),
    h("div",{class:"pb-go"},
      h("b",{},"포스터 제출하러 가기 →"),
      h("p",{class:"muted",style:"margin:0;font-size:12.5px"},"우리 반을 누르면 월별 활동 → 12월 제출 칸으로 바로 가요."),
      COUNCIL_GRADES.map(({g,classes})=>h("div",{class:`pb-row g${g}`},
        h("span",{class:"pb-g"},`${g}학년`),
        Array.from({length:classes},(_,i)=>{ const id=`${g}-${i+1}`;
          return h("button",{class:"pb-cls"+(done.has(id)?" done":""),"aria-label":`${g}학년 ${i+1}반 포스터 제출하러 가기${done.has(id)?" (제출함)":""}`,onclick:()=>openPoster(id)},
            `${g}-${i+1}`, done.has(id)?h("span",{class:"pb-ok","aria-hidden":"true"},"✓"):null);
        })
      ))
    )
  );
}

/* 반 페이지 → 월별 활동 → 12월 */
function posterSection(id){
  if (!isPosterClass(id)) return null;
  const mine=postersOf(id);
  const canWrite = writeAllowed("poster");
  const drafting = state.posterDraft && state.posterDraft.classId===id;
  return h("section",{class:"rent poster",id:"poster"},
    h("div",{class:"ex-head"},
      h("div",{}, h("h3",{},"🖼️ 12월 목표 포스터 제출"),
        h("p",{}, "아래 세 주제 중 하나를 골라 우리 반 포스터를 만들어 올려요. 종이에 그렸다면 사진을 찍어 올리고, 컴퓨터로 만들었다면 사진·PDF·한글·파워포인트 파일로 올려요."))),
    h("div",{class:"ptheme-list"}, POSTER.themes.map(t=>h("div",{class:"ptheme"},
      h("span",{class:"ri-icon","aria-hidden":"true"},t.icon), h("b",{},t.name), h("small",{},t.ex)))),
    drafting ? posterForm(id) :
      canWrite ? h("div",{class:"actions",style:"justify-content:flex-start"},
        h("button",{class:"btn",onclick:()=>{state.posterDraft={classId:id, key:"new", theme:"", files:[]}; render(); setTimeout(()=>document.getElementById("p_title")?.focus(),0);}},
          mine.length ? "포스터 하나 더 제출하기" : "포스터 제출하기"))
      : h("p",{class:"muted",style:"margin:0"},"반 비밀번호로 들어오면 제출할 수 있어요."),
    h("h3",{class:"ringtitle"}, `${id}반이 제출한 포스터`),
    mine.length ? h("div",{class:"plist"}, mine.map(p=>posterCard(p,false)))
      : emptyState("아직 제출한 포스터가 없어요", "‘포스터 제출하기’를 눌러 올려 보세요.")
  );
}

function posterForm(id){
  const d=state.posterDraft;
  const editing = d.key!=="new";
  const total = d.files.filter(f=>f.data).reduce((n,f)=>n+fileSize(f),0);
  return h("form",{class:"compose","data-key":"poster",onsubmit:e=>{e.preventDefault(); posterSubmit(e.target);}},
    h("div",{class:"info"}, editing ? `${id}반 포스터 고치기` : `${id}반 포스터 제출`),
    h("fieldset",{class:"pchoose"}, h("legend",{},"주제 고르기"),
      POSTER.themes.map(t=>h("button",{type:"button",class:"pchip","aria-pressed":String(d.theme===t.id),onclick:()=>{d.theme=t.id;render();}}, h("span",{"aria-hidden":"true"},t.icon), t.name))),
    h("div",{class:"row"},
      h("label",{},"포스터 제목", h("input",{type:"text",id:"p_title",name:"p_title",required:true,maxlength:"60",value:editing?d.title||"":null,placeholder:"예: 미끄러운 빙판길, 천천히 걸어요!"})),
      h("label",{},"만든 사람", h("input",{type:"text",id:"p_makers",name:"p_makers",required:true,maxlength:"80",value:editing?d.makers||"":null,placeholder:"예: 회장 김하늘, 부회장 이도윤"}))),
    h("label",{},"포스터 설명 (선택)", h("textarea",{id:"p_note",name:"p_note",maxlength:"500",style:"min-height:64px",placeholder:"포스터에 담은 뜻이나 어디에 붙이면 좋을지 적어 주세요."}, editing?d.note||"":"")),
    h("label",{},`포스터 파일 (${POSTER.maxFiles}개까지 · 사진은 자동으로 줄여서 올려요 · 다른 파일은 ${fmtSize(MAX_ATTACH)}까지)`,
      h("input",{type:"file",id:"p_file",multiple:true,accept:"image/*,.pdf,.hwp,.hwpx,.ppt,.pptx,.doc,.docx",onchange:e=>{posterAddFiles([...e.target.files]); e.target.value="";}})),
    d.files.length ? h("div",{class:"pfiles"}, d.files.map((f,i)=>h("div",{class:"pfile"},
      isImgFile(f) ? h("img",{src:imgSrc(f),alt:f.name||"포스터"}) : h("span",{class:"pdoc","aria-hidden":"true"},"📄"),
      h("span",{class:"pfname"}, f.name, h("small",{}, fmtSize(fileSize(f)))),
      h("button",{type:"button",class:"btn small ghost",onclick:()=>{d.files.splice(i,1);render();},"aria-label":`${f.name} 빼기`},"빼기"))))
      : h("p",{class:"muted",style:"margin:0;font-size:13px"},"아직 고른 파일이 없어요. 포스터 사진이나 파일을 1개 이상 넣어 주세요."),
    total ? h("p",{class:"muted",style:"margin:0;font-size:12.5px"},`새로 올릴 파일 합계 ${fmtSize(total)} / ${fmtSize(POSTER_TOTAL)}`) : null,
    h("div",{class:"actions"},
      h("button",{type:"button",class:"btn ghost",onclick:()=>{state.posterDraft=null;render();}},"취소"),
      h("button",{type:"submit",class:"btn",disabled:state.posterSaving||null}, state.posterSaving ? "올리는 중…" : editing ? "고친 내용 저장" : "선생님께 제출하기"))
  );
}

async function posterAddFiles(files){
  const d=state.posterDraft; if (!d) return;
  for (const f of files){
    if (d.files.length>=POSTER.maxFiles){ toast(`파일은 ${POSTER.maxFiles}개까지 올릴 수 있어요.`); break; }
    const ext=(f.name.split(".").pop()||"").toLowerCase();
    try{
      let item;
      if (f.type.startsWith("image/")) item = f.type==="image/gif" && f.size<=MAX_IMAGE ? {name:f.name, type:f.type, data:await fileToDataURL(f)} : await shrinkImage(f);
      else {
        if (!["pdf","hwp","hwpx","ppt","pptx","doc","docx"].includes(ext)){ toast("사진, PDF, 한글, 파워포인트, 워드 파일만 올릴 수 있어요."); continue; }
        if (f.size>MAX_ATTACH){ toast(`${f.name} 파일이 너무 커요. ${fmtSize(MAX_ATTACH)}보다 작게 저장하거나 PDF·사진으로 바꿔 주세요.`); continue; }
        item = {name:f.name, type:f.type||"application/octet-stream", data:await fileToDataURL(f)};
      }
      const total=d.files.filter(x=>x.data).reduce((n,x)=>n+fileSize(x),0)+fileSize(item);
      if (total>POSTER_TOTAL){ toast(`한 번에 올리는 파일 합계가 너무 커요 (${fmtSize(POSTER_TOTAL)}까지).`); continue; }
      d.files.push(item);
    }catch{ toast(`${f.name} 파일을 읽지 못했어요. 더 작은 파일로 다시 골라 주세요.`); }
  }
  render();
}

async function posterSubmit(f){
  const d=state.posterDraft; if (!d || state.posterSaving) return;
  if (!d.theme){ toast("주제를 먼저 골라 주세요."); return; }
  if (!d.files.length){ toast("포스터 사진이나 파일을 1개 이상 넣어 주세요."); return; }
  const body={classId:d.classId, theme:d.theme, title:f.p_title.value.trim(), makers:f.p_makers.value.trim(), note:f.p_note.value.trim(),
    files:d.files, status:"new", reply:"", updatedAt:Date.now()};
  state.posterSaving=true; render();
  try{
    if (d.key==="new") await state.db.collection("posters").add({...body, createdAt:Date.now()});
    else await state.db.collection("posters").doc(d.key).set({...body, createdAt:d.createdAt||Date.now(), editedAt:Date.now()});
    state.posterDraft=null;
    toast(d.key==="new" ? "포스터를 제출했어요! 선생님이 확인하면 표시돼요" : "고친 내용을 저장했어요");
  }catch(e){
    if (e?.code==="quota_exceeded") toast(e.message||"파일이 너무 커요. 파일 수를 줄이거나 더 작게 저장해 주세요.");
    else toast(e?.message||"올리지 못했어요. 잠시 후 다시 눌러 주세요.");
  }finally{ state.posterSaving=false; render(); }
}

function posterEdit(p){
  const {id, _w, ...rest}=p;
  state.posterDraft={...rest, classId:p.classId, key:p.id, files:[...(p.files||[])]};
  render();
  setTimeout(()=>document.getElementById("poster")?.scrollIntoView({behavior:"smooth",block:"start"}),0);
}

function posterFileView(f, p){
  const name = p ? posterFileName(p, f, (p.files||[]).indexOf(f)) : f.name;
  if (isImgFile(f)){
    const src=imgSrc(f);
    return h("div",{class:"pimgwrap"},
      h("button",{class:"pimg",type:"button",title:"크게 보기","aria-label":`${f.name||"포스터"} 크게 보기`,disabled:!src||null,
        onclick:()=>openLightbox(src, f.name||"포스터", p?`${p.classId}반 포스터 · ${p.title}`:"포스터",
          h("button",{class:"btn small el-close",type:"button",onclick:()=>posterDownload(f,name)},"⬇ 저장"))},
        src ? h("img",{src,alt:f.name||"포스터",loading:"lazy"}) : h("span",{class:"muted"},"사진 불러오는 중…")),
      state.teacher ? h("button",{class:"btn small ghost psave",type:"button",onclick:()=>posterDownload(f,name)},"⬇ 저장") : null);
  }
  return h("div",{class:"pdocfile"}, h("span",{"aria-hidden":"true"},"📄"), h("span",{class:"pfname"}, f.name, h("small",{}, fmtSize(fileSize(f)))),
    h("button",{class:"btn small ghost",type:"button",onclick:()=>posterDownload(f,name)},"⬇ 열어 보기·저장"));
}
async function posterBlob(f){
  if (f.data) return await (await fetch(f.data)).blob();
  const url=await API.blobUrl(`/attach/${f.id}`);
  return await (await fetch(url)).blob();
}
async function posterDownload(f, name){
  try{ API.saveBlob(await posterBlob(f), name||f.name); }
  catch{ toast("파일을 받지 못했어요. 잠시 후 다시 시도해 주세요."); }
}
/* 저장할 때 파일 이름: 6-2반_겨울철_포스터제목(2).jpg */
function safeName(t){ return String(t||"").replace(/[\\/:*?"<>|\n\r\t]+/g," ").replace(/\s+/g," ").trim().slice(0,40); }
function posterFileName(p, f, i){
  const ext=((f.name||"").match(/\.[A-Za-z0-9]{1,5}$/)||[""])[0] || (isImgFile(f)?".jpg":"");
  const n=(p.files||[]).length>1 ? `(${i+1})` : "";
  return `${p.classId}반_${posterTheme(p.theme).name}_${safeName(p.title)||"포스터"}${n}${ext}`;
}
/* 여러 파일을 zip 하나로 묶어요 (압축 없이 담기만 해서 빠르고, 따로 프로그램이 필요 없어요) */
const CRC_TABLE=(()=>{ const t=new Uint32Array(256); for(let n=0;n<256;n++){ let c=n; for(let k=0;k<8;k++) c = c&1 ? 0xEDB88320^(c>>>1) : c>>>1; t[n]=c>>>0; } return t; })();
function crc32(u8){ let c=0xFFFFFFFF; for (let i=0;i<u8.length;i++) c=CRC_TABLE[(c^u8[i])&255]^(c>>>8); return (c^0xFFFFFFFF)>>>0; }
function makeZip(entries){   // entries: [{name, data:Uint8Array}]
  const enc=new TextEncoder(), parts=[], central=[]; let off=0;
  const d=new Date(), dt=((d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1)), dd=(((d.getFullYear()-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate());
  const used=new Set();
  for (const e of entries){
    let nm=e.name, k=2; while (used.has(nm)){ nm=e.name.replace(/(\.[^.]+)?$/, m=>` ${k}${m}`); k++; } used.add(nm);
    const name=enc.encode(nm), crc=crc32(e.data), size=e.data.length;
    const lh=new DataView(new ArrayBuffer(30));
    lh.setUint32(0,0x04034b50,true); lh.setUint16(4,20,true); lh.setUint16(6,0x0800,true); lh.setUint16(8,0,true);
    lh.setUint16(10,dt,true); lh.setUint16(12,dd,true); lh.setUint32(14,crc,true); lh.setUint32(18,size,true); lh.setUint32(22,size,true);
    lh.setUint16(26,name.length,true); lh.setUint16(28,0,true);
    parts.push(lh.buffer, name, e.data);
    const ch=new DataView(new ArrayBuffer(46));
    ch.setUint32(0,0x02014b50,true); ch.setUint16(4,20,true); ch.setUint16(6,20,true); ch.setUint16(8,0x0800,true); ch.setUint16(10,0,true);
    ch.setUint16(12,dt,true); ch.setUint16(14,dd,true); ch.setUint32(16,crc,true); ch.setUint32(20,size,true); ch.setUint32(24,size,true);
    ch.setUint16(28,name.length,true); ch.setUint32(42,off,true);
    central.push(ch.buffer, name);
    off += 30+name.length+size;
  }
  const csize=central.reduce((n,b)=>n+(b.byteLength||b.length),0);
  const end=new DataView(new ArrayBuffer(22));
  end.setUint32(0,0x06054b50,true); end.setUint16(8,entries.length,true); end.setUint16(10,entries.length,true);
  end.setUint32(12,csize,true); end.setUint32(16,off,true);
  return new Blob([...parts, ...central, end.buffer], {type:"application/zip"});
}
async function posterZip(list, zipName){
  if (state.posterZipping) return;
  const items=list.flatMap(p=>(p.files||[]).map((f,i)=>({p,f,i})));
  if (!items.length){ toast("받을 파일이 없어요."); return; }
  if (items.length===1){ await posterDownload(items[0].f, posterFileName(items[0].p, items[0].f, 0)); return; }
  state.posterZipping={done:0, total:items.length}; render();
  const entries=[]; let fail=0;
  for (const it of items){
    try{ entries.push({name:posterFileName(it.p, it.f, it.i), data:new Uint8Array(await (await posterBlob(it.f)).arrayBuffer())}); }
    catch{ fail++; }
    state.posterZipping.done++; render();
  }
  state.posterZipping=null; render();
  if (!entries.length){ toast("파일을 받지 못했어요. 잠시 후 다시 시도해 주세요."); return; }
  API.saveBlob(makeZip(entries), zipName);
  toast(fail ? `${entries.length}개를 묶었어요 (${fail}개는 받지 못했어요)` : `파일 ${entries.length}개를 zip 하나로 묶어 저장해요`);
}

function posterCard(p, showClass){
  const t=posterTheme(p.theme), seen=p.status==="seen";
  const canEdit = !state.teacher && !seen && writeAllowed("poster") && p.classId===state.classId && !state.posterDraft;
  return h("article",{class:"card pcard"+(showClass?` g${gradeOf(p.classId)}`:"")},
    h("div",{class:"head"},
      h("div",{style:"display:flex;gap:8px;align-items:center;flex-wrap:wrap;min-width:0"},
        showClass ? h("button",{class:"cls linkbtn",style:"color:var(--gc);font-weight:800",onclick:()=>openPoster(p.classId)},`${p.classId}반`) : null,
        h("span",{class:"pill ptag"}, `${t.icon} ${t.name}`),
        h("h3",{style:"margin:0"},p.title)),
      h("span",{class:`pill n-${seen?"seen":"new"}`}, seen?"선생님 확인함":"확인 전")),
    h("div",{class:"pgrid"}, (p.files||[]).map(f=>posterFileView(f,p))),
    state.teacher && (p.files||[]).length>1 ? h("div",{class:"actions",style:"justify-content:flex-start"},
      h("button",{class:"btn small ghost",type:"button",disabled:!!state.posterZipping||null,onclick:()=>posterZip([p], `${p.classId}반_${safeName(p.title)||"포스터"}.zip`)},`⬇ 이 포스터 파일 ${p.files.length}개 모두 받기`)) : null,
    p.note ? h("p",{},p.note) : null,
    h("div",{class:"info"}, `만든 사람: ${p.makers||"-"} · ${fmtDate(p.createdAt)} 제출${p.editedAt?" · 고침":""}`),
    p.reply ? h("div",{class:"reply"}, h("b",{},"선생님 한마디"), p.reply) : null,
    canEdit ? h("div",{class:"actions",style:"justify-content:flex-start"}, h("button",{class:"btn small ghost",onclick:()=>posterEdit(p)},"고치기")) : null,
    !state.teacher && seen && p.classId===state.classId ? h("p",{class:"muted",style:"margin:0;font-size:12.5px"},"선생님이 확인한 포스터는 고칠 수 없어요. 새로 만들었다면 ‘포스터 하나 더 제출하기’로 올려요.") : null,
    state.teacher ? h("div",{class:"teacher-tools"},
      h("div",{style:"display:grid;gap:6px;width:100%"},
        h("textarea",{id:"pr_"+p.id,style:"min-height:48px",placeholder:"학생들에게 남길 한마디 (선택)"}, p.reply||""),
        h("div",{class:"actions",style:"justify-content:space-between"},
          delControls("poster",p),
          h("button",{class:"btn small",onclick:()=>posterCheck(p)}, seen?"한마디 저장":"확인 · 한마디 저장"))
      )) : null
  );
}

async function posterCheck(p){
  const reply=document.getElementById("pr_"+p.id).value.trim();
  document.activeElement?.blur();
  await updateDoc("poster",p.id,{reply, status:"seen"},"확인하고 저장했어요");
  render();
}
/* 교사 화면 → 12월 포스터 */
function posterBoard(){
  const all=[...state.data.posters].sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));
  const f=state.posterFilter||"all";
  const list = f==="all" ? all : f==="new" ? all.filter(p=>p.status!=="seen") : all.filter(p=>p.theme===f);
  const byCls={}; all.forEach(p=>{ (byCls[p.classId] ||= []).push(p); });
  const n=COUNCIL_CLASSES.filter(c=>byCls[c]).length;
  return h("div",{},
    h("div",{class:"pane-intro"}, h("div",{},
      h("h2",{style:"font-size:24px;color:var(--ink)"},"12월 목표 포스터"),
      h("p",{},`4~6학년 ${COUNCIL_CLASSES.length}개 반 중 ${n}개 반이 제출했어요. 확인하고 한마디를 남기면 그 반 페이지에 ‘선생님 확인함’으로 보여요. 확인한 포스터는 학생이 더 고칠 수 없어요.`))),
    h("div",{class:"pstatus"}, COUNCIL_GRADES.map(({g,classes})=>h("div",{class:`pb-row g${g}`},
      h("span",{class:"pb-g"},`${g}학년`),
      Array.from({length:classes},(_,i)=>{ const id=`${g}-${i+1}`, ps=byCls[id]||[], unseen=ps.filter(p=>p.status!=="seen").length;
        return h("button",{class:"pb-cls"+(ps.length?" done":""),title:ps.length?`${ps.length}개 제출`:"아직 제출 안 함",onclick:()=>openPoster(id)},
          id, ps.length ? h("span",{class:"pb-ok"}, unseen?`새 ${unseen}`:`✓${ps.length>1?ps.length:""}`) : null); })))),
    h("div",{class:"months",role:"group","aria-label":"포스터 거르기",style:"margin-top:14px;--gc:var(--ink)"},
      [["all",`전체 ${all.length}`],["new",`확인 전 ${all.filter(p=>p.status!=="seen").length}`], ...POSTER.themes.map(t=>[t.id,`${t.icon} ${t.name} ${all.filter(p=>p.theme===t.id).length}`])].map(([k,l])=>
        h("button",{class:"mbtn","aria-pressed":String(f===k),onclick:()=>{state.posterFilter=k;render();}},l))),
    list.length ? h("div",{class:"pdl"},
      h("div",{}, h("b",{}, f==="all" ? "제출한 포스터 한꺼번에 받기" : "지금 보이는 포스터 한꺼번에 받기"),
        h("p",{class:"muted",style:"margin:2px 0 0;font-size:13px"}, `포스터 ${list.length}개 · 파일 ${list.reduce((n,p)=>n+(p.files||[]).length,0)}개를 zip 파일 하나로 저장해요. 파일 이름에 반·주제·제목이 들어가요.`)),
      h("button",{class:"btn",type:"button",disabled:!!state.posterZipping||null,onclick:()=>posterZip(list, `12월_포스터_${f==="all"?"전체":f==="new"?"확인전":posterTheme(f).name}_${todayYmd()}.zip`)},
        state.posterZipping ? `묶는 중… ${state.posterZipping.done}/${state.posterZipping.total}` : "⬇ zip으로 모두 받기")) : null,
    list.length ? h("div",{class:"plist"}, list.map(p=>posterCard(p,true)))
      : emptyState(all.length?"이 조건에 맞는 포스터가 없어요":"아직 제출한 포스터가 없어요", "각 반 페이지 → 월별 활동 → 12월에서 제출하면 여기에 모여요.")
  );
}

function exerciseBoard(){
  const months=Object.keys(CHALLENGES).map(Number);
  const ch=CHALLENGES[state.exBoardMonth] || curChallenge();
  const prev=ch.prev ? CHALLENGES[ch.prev] : null;
  const weeks=calWeeks(ch);
  const wkLabel=w=>{ const ds=w.slots.filter(Boolean).map(x=>x.d); return `${ch.month}/${ds[0]}~${ds[ds.length-1]}`; };
  const todayD=chToday(ch);
  const started=w=>w.slots.some(x=>x && x.d<=todayD);
  const ended=w=>{ const ds=w.slots.filter(Boolean).map(x=>x.d); return ds[ds.length-1]<todayD; };
  const upTo = todayD>=99 ? 31 : todayD;   // 같은 날짜까지 비교
  const rows=ALL_CLASSES.map(c=>{ const days=exDays(c,ch); const r={c, ...exStats(c,ch), days};
    if (prev){ const pd=exDays(c,prev); r.prevSame=[...pd].filter(d=>d<=upTo).length; r.prevAll=pd.size; r.nowSame=[...days].filter(d=>d<=upTo).length; }
    return r; });
  const allOk=rows.filter(r=>weeks.filter(ended).every(w=>w.done(r.days)>=w.goal)).length;
  const sumNow=rows.reduce((n,r)=>n+r.count,0), sumPrevSame=prev?rows.reduce((n,r)=>n+r.prevSame,0):0;
  return h("div",{},
    h("div",{class:"pane-intro"}, h("p",{},`${ch.desc} 각 반이 체크한 결과를 보여 줘요. 이 화면에서는 체크할 수 없어요. 체크는 각 반 페이지에서 해요.`)),
    h("div",{class:"months",role:"group","aria-label":"월 선택"}, months.map(m=>h("button",{class:"mbtn","aria-pressed":String(ch.month===m),onclick:()=>{state.exBoardMonth=m;render();}},`${m}월`))),
    h("section",{class:"ex",style:"--gc:var(--ink)"},
      h("div",{class:"ex-head"},
        h("div",{}, h("h3",{},`${ch.month}월 ${ch.title} 반별 결과`), h("p",{},"주마다 2번 이상 하면 ‘달성’이에요. 휴일이 있는 주도 목표는 2번이에요.")),
        h("div",{class:"ex-sum"},
          h("div",{}, h("b",{},`${sumNow}회`), h("span",{},"전체 반 합계")),
          prev ? h("div",{}, h("b",{class:deltaCls(sumNow-sumPrevSame)},deltaTxt(sumNow-sumPrevSame)), h("span",{},`${prev.month}월 같은 기간 대비`)) : null,
          h("div",{}, h("b",{},`${allOk}/${rows.length}반`), h("span",{},"끝난 주 모두 달성"))
        )
      ),
      h("div",{class:"tbl-wrap"}, h("table",{class:"atbl exb"},
        h("thead",{}, h("tr",{}, h("th",{},"반"), weeks.map((w,i)=>h("th",{},`${i+1}주`, h("br"), h("span",{class:"wkd"},wkLabel(w)))), h("th",{},"합계"), h("th",{},"달성 주"),
          prev ? h("th",{},`${prev.month}월 대비`, h("br"), h("span",{class:"wkd"}, todayD>=99?"한 달 전체":`1~${upTo}일 비교`)) : null)),
        h("tbody",{}, rows.map(r=>h("tr",{class:`g${gradeOf(r.c)}`},
          h("td",{}, h("span",{class:"cls",style:"color:var(--gc)"},r.c)),
          weeks.map(w=>{ const n=w.done(r.days), ok=n>=w.goal, fut=!started(w), now=!fut&&!ended(w);
            return h("td",{}, h("span",{class:"exc "+(fut?"fut":ok?"ok":now?"now":n?"part":"zero")}, fut?"–":`${n}회`, ok?h("small",{},"달성"):now?h("small",{},"이번 주"):null)); }),
          h("td",{}, h("b",{},`${r.count}회`)),
          h("td",{}, `${r.ok}/${r.total}`),
          prev ? h("td",{}, h("span",{class:"cmp"}, h("b",{class:deltaCls(r.nowSame-r.prevSame)}, deltaTxt(r.nowSame-r.prevSame)), h("small",{},`${r.prevSame}회 → ${r.nowSame}회`))) : null
        )))
      )),
      h("p",{class:"ex-note"},"초록 칸은 목표 달성, 노란 칸은 1번만 하고 끝난 주, 빨간 글씨는 한 번도 못 하고 끝난 주예요. ‘이번 주’는 아직 진행 중이고, ‘–’는 아직 오지 않은 주예요.",
        prev ? ` ‘${prev.month}월 대비’는 두 달을 같은 날짜까지(예: 1~${upTo===31?"말":upTo}일) 놓고 비교해요.` : "")
    )
  );
}
function deltaTxt(d){ return d>0 ? `▲ ${d}회` : d<0 ? `▼ ${-d}회` : "같아요"; }
function deltaCls(d){ return d>0 ? "up" : d<0 ? "down" : "same"; }

function exerciseTable(id, ch=curChallenge()){
  const days=exDays(id, ch);
  const weeks=calWeeks(ch);
  const t=new Date(), todayD = (t.getFullYear()===ch.year && t.getMonth()+1===ch.month) ? t.getDate() : null;
  const beforeMonth = t < new Date(ch.year, ch.month-1, 1);
  const canEdit = !!state.db && !state.readOnly;
  const okWeeks = weeks.filter(w=>w.done(days)>=w.goal).length;
  const isFuture = d => beforeMonth || (todayD!==null && d>todayD);
  return h("section",{class:"ex","aria-label":`${ch.month}월 기지개 체조 체크표`},
    h("div",{class:"ex-head"},
      h("div",{}, h("h3",{},`${ch.month}월 ${ch.title} 체크표`), h("p",{},ch.desc)),
      h("div",{class:"ex-sum"},
        h("div",{}, h("b",{},`${days.size}회`), h("span",{},"이번 달 한 횟수")),
        h("div",{}, h("b",{},`${okWeeks}/${weeks.length}주`), h("span",{},"주 2회 달성"))
      )
    ),
    ch.prev ? exCompare(id, ch) : null,
    h("div",{class:"cal-wrap"}, h("table",{class:"cal"},
      h("thead",{}, h("tr",{}, ["월","화","수","목","금"].map(x=>h("th",{scope:"col"},x)), h("th",{scope:"col",class:"wk"},"이번 주"))),
      h("tbody",{}, weeks.map(w=>{
        const n=w.done(days), ok=n>=w.goal;
        return h("tr",{},
          w.slots.map(sl=>{
            if (!sl) return h("td",{}, h("div",{class:"blank"}));
            if (sl.holiday) return h("td",{}, h("button",{class:"day holiday",disabled:true,"aria-label":`${sl.d}일 ${sl.holiday}`}, h("span",{class:"d"},sl.d), h("span",{class:"mk"},sl.holiday)));
            const on=days.has(sl.d), fut=isFuture(sl.d) && !state.teacher;
            return h("td",{}, h("button",{class:"day"+(sl.d===todayD?" today":""),"aria-pressed":String(on),
              disabled: !canEdit || fut || state.exSaving,
              title: fut ? "아직 오지 않은 날이에요" : "",
              "aria-label":`${ch.month}월 ${sl.d}일 ${on?"체조 함, 누르면 취소":"누르면 체조 한 날로 체크"}`,
              onclick:()=>toggleDay(id, sl.d, ch)},
              h("span",{class:"d"},sl.d), h("span",{class:"mk"}, on?"✓ 했어요":(sl.d===todayD?"오늘":""))));
          }),
          h("td",{}, h("div",{class:"wkcell"+(ok?" ok":"")}, h("b",{},`${n}회`), ok?"달성":`목표 ${w.goal}회`))
        );
      }))
    )),
    h("p",{class:"ex-note"}, `날짜를 누르면 체크되고, 한 번 더 누르면 취소돼요. ${ch.holidayNote}`, state.teacher?"":" 아직 오지 않은 날은 체크할 수 없어요.")
  );
}
/* 지난달과 비교: 같은 날짜까지 한 횟수 + 주별 막대 */
function exCompare(id, ch){
  const prev=CHALLENGES[ch.prev];
  const now=exDays(id, ch), pd=exDays(id, prev);
  const todayD=chToday(ch);
  const upTo = todayD>=99 ? 31 : todayD;
  const nowSame=[...now].filter(d=>d<=upTo).length, prevSame=[...pd].filter(d=>d<=upTo).length;
  const d=nowSame-prevSame;
  const wNow=calWeeks(ch).map(w=>w.slots.some(x=>x && x.d<=todayD) ? w.done(now) : null), wPrev=calWeeks(prev).map(w=>w.done(pd));
  const n=Math.max(wNow.length, wPrev.length), max=Math.max(2, ...wNow, ...wPrev);
  const msg = todayD===0 ? `${ch.month}월이 시작되면 ${prev.month}월과 비교해서 보여 줘요. ${prev.month}월에는 모두 ${pd.size}회 했어요.`
    : d>0 ? `${prev.month}월 같은 기간보다 ${d}회 더 했어요! 잘하고 있어요.`
    : d<0 ? `${prev.month}월 같은 기간보다 ${-d}회 적어요. 이번 주에 조금 더 힘내요!`
    : `${prev.month}월 같은 기간과 똑같이 했어요.`;
  return h("div",{class:"excmp"},
    h("div",{class:"excmp-top"},
      h("div",{class:"cmpbox"}, h("span",{},`${prev.month}월`, todayD>0&&todayD<99?` 1~${upTo}일`:""), h("b",{},`${todayD===0?pd.size:prevSame}회`)),
      h("span",{class:"arrow","aria-hidden":"true"},"→"),
      h("div",{class:"cmpbox now"}, h("span",{},`${ch.month}월`, todayD>0&&todayD<99?` 1~${upTo}일`:""), h("b",{},`${nowSame}회`)),
      todayD>0 ? h("b",{class:"cmpdelta "+deltaCls(d)}, deltaTxt(d)) : null,
      h("p",{}, msg)),
    h("div",{class:"wkbars","aria-label":"주별 비교"},
      Array.from({length:n},(_,i)=>h("div",{class:"wkbar"},
        h("div",{class:"bars"},
          h("i",{class:"p",style:`height:${((wPrev[i]||0)/max)*100}%`,title:`${prev.month}월 ${i+1}주 ${wPrev[i]??0}회`}),
          wNow[i]!=null ? h("i",{class:"c",style:`height:${(wNow[i]/max)*100}%`,title:`${ch.month}월 ${i+1}주 ${wNow[i]}회`}) : null),
        h("span",{},`${i+1}주`),
        h("small",{},`${wPrev[i]??"-"} → ${wNow[i]??"–"}`)))),
    h("div",{class:"legend"}, h("span",{}, h("i",{class:"p"}), `${prev.month}월`), h("span",{}, h("i",{class:"c"}), `${ch.month}월`))
  );
}
async function toggleDay(id, d, ch=curChallenge()){
  if (!state.db || state.exSaving) return;
  const cur=exDays(id, ch);
  cur.has(d) ? cur.delete(d) : cur.add(d);
  const days=[...cur].sort((a,b)=>a-b);
  state.exSaving=true; state.exercise={...state.exercise, [ch.key]:{...(state.exercise[ch.key]||{}), [id]:days}}; render();
  try{
    await state.db.collection("exercise").doc(`${ch.key}_${id}`).set({classId:id, month:ch.key, days, updatedAt:Date.now()});
  }catch(e){
    if (e?.code==="invalid_argument"){ toast("체크할 권한이 없어요. 반 비밀번호로 다시 들어와 주세요."); }
    else toast("저장하지 못했어요. 다시 눌러 주세요.");
  }finally{ state.exSaving=false; render(); }
}

/* ---------- data ---------- */
async function save(kind, body, after, msg){
  if (!state.db) return;
  const btn=document.querySelector("form.compose button[type=submit]"); if(btn) btn.disabled=true;
  try{
    await state.db.collection(COLL[kind]).add({...body, createdAt:Date.now()});
    document.querySelectorAll("form.compose[data-key]").forEach(f=>f.reset());
    state.composing=false; state.homeComposing=false; state.noticeDraft=null; after&&after(); render(); toast(msg||"올렸어요");
  }catch(e){
    if(btn) btn.disabled=false;
    if (e?.code==="invalid_argument"){ toast(e.message||"쓸 권한이 없어요. 다시 로그인해 주세요."); }
    else if (e?.code==="quota_exceeded") toast(e.message||"내용이 너무 커요. 줄여서 다시 올려 주세요.");
    else toast("올리지 못했어요. 잠시 후 다시 눌러 주세요.");
  }
}
async function updateDoc(kind, id, patch, msg){
  try{ await state.db.collection(COLL[kind]).doc(id).update(patch); toast(msg); }
  catch(e){ toast("저장하지 못했어요. 잠시 후 다시 시도해 주세요."); }
}
async function removeDoc(kind, id){
  try{ await state.db.collection(COLL[kind]).doc(id).delete(); state.confirmDel=null; render(); toast("지웠어요"); }
  catch(e){ toast("지우지 못했어요. 잠시 후 다시 시도해 주세요."); }
}

async function init(){
  loadSession(); syncTeacher(); readHash(); render();
  try{ const me=await API.req("GET","/me"); state.adminConfigured=me.adminConfigured; API.syncScopes(me.scopes); loadSession(); syncTeacher(); }catch{}
  const db = makeDb(meta=>{
    if (!meta.ok){ if (!state.dbReady){ state.dbFailed=true; render(); } return; }
    state.dbFailed=false;
    state.pins={classes:meta.pinStatus?.classes||{}, council:meta.pinStatus?.council||{}}; state.pinsLoaded=true;
    if (meta.dropped){ const wasTeacher=state.teacher; loadSession(); syncTeacher(); if (wasTeacher && !state.teacher) toast("로그인 시간이 지나서 로그아웃됐어요"); }
  });
  state.db=db;
  if (state.teacher) loadBackupMeta();
  db.collection("pledges").onSnapshot(snap=>{
    const m={}; snap.docs.forEach(d=>{ m[d.id]=d.data(); }); state.pledges=m; if (!isTyping()) render();
  }, ()=>{});
  db.collection("officers").onSnapshot(snap=>{
    const m={}; snap.docs.forEach(d=>{ m[d.id]=d.data(); }); state.officers=m; if (!isTyping()) render();
  }, ()=>{});
  db.collection("schoolAttendance").onSnapshot(snap=>{
    const m={}; snap.docs.forEach(d=>{ m[d.id]=d.data(); }); state.attendance=m; if (!isTyping()) render();
  }, ()=>{});
  db.collection("exercise").onSnapshot(snap=>{
    const m={}; snap.docs.forEach(d=>{ const v=d.data(); if (v.month) (m[v.month] ||= {})[v.classId]=v.days||[]; });
    state.exercise=m; if (!isTyping()) render();
  }, ()=>{});
  for (const name of Object.keys(state.data)){
    db.collection(name).orderBy("createdAt","desc").limit(1000).onSnapshot(snap=>{
      state.data[name]=snap.docs.map(d=>({id:d.id, ...d.data()}));
      state.dbReady=true;
      if (!isTyping()) render();
    }, ()=>{ state.dbFailed=true; render(); });
  }
}
init();
