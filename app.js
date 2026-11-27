const STORAGE_KEY = 'yubai-local-v1';
const seed = {
  energy: 'medium',
  bedtime: '23:00',
  budgets: [{name:'晚餐与收拾',minutes:55},{name:'洗漱与睡前准备',minutes:35},{name:'家务与杂事',minutes:30}],
  projects: [
    {id:'p-invest',name:'建立长期投资看板',description:'把资产和定投情况整理到一个清晰的视图里。',icon:'↗',manualProgress:null},
    {id:'p-jp',name:'日语重新开始',description:'让学习重新成为生活里轻松的一部分。',icon:'文',manualProgress:null},
    {id:'p-home',name:'让一周过得更轻松',description:'从备餐和生活流程开始减少重复消耗。',icon:'⌂',manualProgress:null}
  ],
  tasks: [
    {id:'t1',title:'把一周早午餐备餐方案列出来',kind:'can',project:'p-home',minutes:25,focus:'低专注',difficulty:'容易',feedback:'很快见效',main:true,deadline:'' ,done:false},
    {id:'t2',title:'补上投资看板的账户分类',kind:'must',project:'p-invest',minutes:40,focus:'需要专注',difficulty:'中等',feedback:'阶段反馈',main:true,deadline:'今天',done:false},
    {id:'t3',title:'读日语教材一小节',kind:'can',project:'p-jp',minutes:20,focus:'需要专注',difficulty:'容易',feedback:'慢慢积累',main:false,deadline:'',done:false},
    {id:'t4',title:'整理桌面和下载文件夹',kind:'can',project:'',minutes:15,focus:'低专注',difficulty:'容易',feedback:'很快见效',main:false,deadline:'',done:false},
    {id:'t5',title:'给维修店打电话约时间',kind:'must',project:'',minutes:10,focus:'低专注',difficulty:'容易',feedback:'很快见效',main:false,deadline:'今天',done:false},
    {id:'t6',title:'记录投资看板还需要哪些指标',kind:'can',project:'p-invest',minutes:15,focus:'普通',difficulty:'容易',feedback:'很快见效',main:false,deadline:'',done:true}
  ]
};
let state;
try { state = JSON.parse(localStorage.getItem(STORAGE_KEY)) || structuredClone(seed); } catch { state = structuredClone(seed); }
let recommendationOffset = 0;
let currentView = 'today';

const $ = (s, root=document) => root.querySelector(s);
const $$ = (s, root=document) => [...root.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const save = () => { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); render(); };
const projectById = id => state.projects.find(p => p.id === id);
const taskProject = t => projectById(t.project);
function minutesLabel(n){ n=Math.max(0,Math.round(n)); const h=Math.floor(n/60),m=n%60; return h ? `${h}小时${m ? ` ${m}分钟`:''}` : `${m}分钟`; }
function clockNow(){ return new Date(); }
function currentAvailable(){
  const now=clockNow(), [hh,mm]=state.bedtime.split(':').map(Number);
  let end=new Date(now); end.setHours(hh,mm,0,0); if(end<=now) end.setDate(end.getDate()+1);
  const raw=Math.max(0,Math.floor((end-now)/60000));
  return Math.max(0,raw-state.budgets.reduce((n,b)=>n+Number(b.minutes||0),0));
}
function estimatedEnergy(){
  const h=clockNow().getHours();
  if(h>=22||h<6)return 'low'; if(h>=13&&h<15)return 'medium'; return 'medium';
}
const energyName={high:'充沛',medium:'普通',low:'偏低'};
const energyNote={high:'你反馈精力充沛，可以优先推进需要专注的事项。',medium:'按你的作息，这个时段通常精力平稳。',low:'按作息和时间段估计，当前可能需要轻一点的安排。'};
function taskTags(t){
  const out=[]; if(t.main)out.push('<span class="task-tag">主线</span>');
  out.push(`<span class="task-tag">${esc(t.focus)}</span>`);
  if(t.deadline)out.push(`<span class="task-tag deadline">DDL ${esc(t.deadline)}</span>`);
  return out.join('');
}
function taskRow(t){
  const p=taskProject(t);
  return `<div class="task-row ${t.done?'done':''}" data-task="${esc(t.id)}"><button class="check-button" aria-label="${t.done?'标记未完成':'完成事项'}"></button><div class="task-main"><div class="task-title">${esc(t.title)}</div><div class="task-meta">${taskTags(t)}${p?`<span class="task-tag">${esc(p.name)}</span>`:''}</div></div><span class="task-time">${t.minutes} 分钟</span></div>`;
}
function doneCount(){return state.tasks.filter(t=>t.done).length;}
function projectProgress(p){
  if(Number.isFinite(p.manualProgress))return p.manualProgress;
  const items=state.tasks.filter(t=>t.project===p.id); if(!items.length)return 0;
  return Math.round(items.filter(t=>t.done).length/items.length*100);
}
function projectCard(p,large=false){
  const items=state.tasks.filter(t=>t.project===p.id), progress=projectProgress(p), completed=items.filter(t=>t.done).length;
  return `<article class="project-card ${large?'project-large':''}" data-project="${esc(p.id)}"><div class="project-card-top"><span class="project-emoji">${esc(p.icon||'✳')}</span><span class="project-percent">${progress}%</span></div><div class="project-name">${esc(p.name)}</div>${large?`<p class="project-desc">${esc(p.description||'持续推进中的个人项目。')}</p>${p.tag?`<span class="project-tag">${esc(p.tag)}</span>`:''}`:''}<div class="progress-track"><span style="width:${progress}%"></span></div><div class="project-meta"><span>${completed} 项已完成${items.length?' · 自动计算':''}</span><span>${items.length||0} 个步骤</span></div>${large?`<div class="project-controls"><span>手动调整进度</span><input type="range" min="0" max="100" step="5" value="${progress}" aria-label="调整${esc(p.name)}进度"><span class="control-value">${progress}%</span><button class="reset-progress text-button">自动</button><button class="edit-project text-button">编辑</button></div>`:''}</article>`;
}
function recommendation(){
  const available=state.tasks.filter(t=>!t.done);
  if(!available.length)return null;
  const e=state.energy;
  const ranked=[...available].sort((a,b)=>{
    const score=t=>(t.kind==='must'?6:0)+(t.deadline?4:0)+(t.main?3:0)+(t.feedback==='很快见效'?1.5:0)+(e==='low'?(t.focus==='低专注'?3:-1):e==='high'?(t.focus==='需要专注'?2:0):0)-Math.max(0,t.minutes-currentAvailable())*.04;
    return score(b)-score(a);
  });
  return ranked[recommendationOffset%ranked.length];
}
function renderRecommendation(){
  const t=recommendation(),title=$('#recommend-title'),reason=$('#recommend-reason'),chips=$('#recommend-chips'),start=$('#start-recommend');
  if(!t){title.textContent='今天的清单都完成了';reason.textContent='给自己一点休息时间，也可以记下下一件想做的事。';chips.innerHTML='';start.disabled=true;start.textContent='已完成';return;}
  start.disabled=false; start.innerHTML='开始这一步 <span>→</span>'; title.textContent=t.title;
  const e=state.energy;
  reason.textContent=`${minutesLabel(t.minutes)} · ${e==='low'&&t.focus==='低专注'?'当前精力下比较轻松，':''}${t.feedback==='很快见效'?'完成后很快能看到反馈。':t.main?'这是你正在推进的主线。':'适合用一小段时间往前走。'}`;
  chips.innerHTML=[t.kind==='must'?'今天必须':'有余力可做',t.focus,t.difficulty,t.feedback].map((x,i)=>`<span class="chip ${i===0?'accent':''}">${esc(x)}</span>`).join('');
}
function render(){
  const now=clockNow(),d=now.toLocaleDateString('zh-CN',{month:'long',day:'numeric',weekday:'long'});
  $('#today-date').textContent=d; $('#greeting').textContent=`${d.split('星期').join('周')} · 慢慢来，也来得及`;
  $('#bedtime-label').textContent=state.bedtime;
  const avail=currentAvailable();$('#available-time').textContent=minutesLabel(avail);
  $('#time-track-fill').style.width=`${Math.min(100,Math.max(8,avail/Math.max(1,(23*60))*100))}%`;
  $('#time-ratio').textContent=`预留日常时间后 · ${now.toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'})}`;
  const estimate=estimatedEnergy();$('#energy-estimate').textContent=energyName[estimate];$('#energy-note').textContent=state.energy===estimate?energyNote[estimate]:`已按你的反馈校准为「${energyName[state.energy]}」。`;
  $('#energy-title').textContent=state.energy==='low'?'给自己留点余地':state.energy==='high'?'可以乘着状态推进':'你现在感觉如何？';
  $$('.energy-option').forEach(b=>b.classList.toggle('selected',b.dataset.energy===state.energy));
  $('#detail-now').textContent=now.toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'});
  const must=state.tasks.filter(t=>t.kind==='must'&&!t.done),can=state.tasks.filter(t=>t.kind==='can'&&!t.done);
  $('#must-list').innerHTML=must.length?must.map(taskRow).join(''):'<div class="empty-state">今天没有必须事项，留白也很好。</div>';
  $('#can-list').innerHTML=can.length?can.map(taskRow).join(''):'<div class="empty-state">暂时没有其他事项。</div>';
  $('#must-count').textContent=must.length;$('#can-count').textContent=can.length;
  $('#plan-count').textContent=`${doneCount()} / ${state.tasks.length} 完成`;$('#nav-count').textContent=state.tasks.filter(t=>!t.done).length;
  $('#project-peek').innerHTML=state.projects.slice(0,3).map(p=>projectCard(p)).join('');
  $('#all-projects').innerHTML=state.projects.length?state.projects.map(p=>projectCard(p,true)).join(''):'<div class="empty-state">还没有项目，先记下一件想做的事吧。</div>';
  $('#project-total').textContent=state.projects.length;$('#project-active').textContent=state.projects.filter(p=>state.tasks.some(t=>t.project===p.id&&t.done)).length;
  $('#all-task-list').innerHTML=state.tasks.length?state.tasks.map(taskRow).join(''):'<div class="empty-state">还没有事项，想到什么就先记下来。</div>';
  $('#all-count').textContent=`${state.tasks.length} 件事项`;
  $('#project-task-options').innerHTML='<option value="">暂不关联</option>'+state.projects.map(p=>`<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('');
  renderRecommendation();
}

function openModal(id){$('#'+id).classList.add('open');$('#'+id).setAttribute('aria-hidden','false');}
function closeModal(id){$('#'+id).classList.remove('open');$('#'+id).setAttribute('aria-hidden','true');}
function showView(view){currentView=view;$$('.view').forEach(v=>v.classList.remove('active-view'));$('#view-'+view).classList.add('active-view');$$('.nav-item').forEach(n=>n.classList.toggle('active',n.dataset.view===view));$('#crumb').textContent={today:'今天',projects:'项目进展',all:'所有事项'}[view];window.scrollTo({top:0,behavior:'smooth'});}
function estimateTask(title){
  const s=title.toLowerCase();
  const low=/买|取|拿|预约|电话|回复|发消息|洗|整理|收拾|倒垃圾|缴费/.test(s);
  const hard=/方案|研究|设计|写|学习|分析|搭建|规划|复盘|整理投资|看板/.test(s);
  let minutes=low?15:hard?45:30;
  if(title.length<8&&!hard&&!low)minutes=20;
  return {minutes,focus:low?'低专注':hard?'需要专注':'普通',difficulty:hard?'中等':'容易',feedback:low?'很快见效':'慢慢积累'};
}
function classifyTask(title){
  if(/看医生|预约|洗车|修|维修/.test(title))return '生活';
  if(/运动|健身|羽毛球|跑步|瑜伽/.test(title))return '健康';
  if(/读|学习|教材|日语|英语|课程/.test(title))return '学习';
  if(/项目|工作|投资|报告|客户|会议/.test(title))return '工作/项目';
  return '个人事项';
}

document.addEventListener('click',e=>{
  const nav=e.target.closest('[data-view]');if(nav){showView(nav.dataset.view);return;}
  const go=e.target.closest('[data-go]');if(go){showView(go.dataset.go);return;}
  const close=e.target.closest('[data-close]');if(close){closeModal(close.dataset.close);return;}
  const row=e.target.closest('.task-row');if(row&&e.target.closest('.check-button')){const t=state.tasks.find(x=>x.id===row.dataset.task);t.done=!t.done;save();return;}
  if(e.target.closest('#add-open,#add-inline,#all-add-open')){openModal('task-modal');setTimeout(()=>$('#task-title').focus(),50);return;}
  if(e.target.closest('#project-add-open')){openModal('project-modal');return;}
  if(e.target.closest('#time-detail-open,#settings-open')){openModal('detail-modal');return;}
  if(e.target.closest('#start-recommend')){const t=recommendation();if(t){t.started=true;$('#recommend-reason').textContent='已开始。做到一半也可以暂停，进度会为你保留。';$('#start-recommend').textContent='进行中 · 随时可暂停';}return;}
  if(e.target.closest('#skip-recommend')){recommendationOffset++;renderRecommendation();return;}
  if(e.target.closest('#dismiss-tip')){$('.optimizations').style.display='none';return;}
  const reset=e.target.closest('.reset-progress');if(reset){const p=projectById(reset.closest('[data-project]').dataset.project);p.manualProgress=null;save();return;}
  const edit=e.target.closest('.edit-project');if(edit){const p=projectById(edit.closest('[data-project]').dataset.project);$('#edit-project-id').value=p.id;$('#edit-project-name').value=p.name;$('#edit-project-tag').value=p.tag||'';$('#edit-project-description').value=p.description||'';openModal('edit-project-modal');return;}
});
document.addEventListener('input',e=>{
  if(e.target.matches('.project-controls input[type=range]')){const card=e.target.closest('[data-project]'),p=projectById(card.dataset.project);p.manualProgress=Number(e.target.value);$('.control-value',card).textContent=`${p.manualProgress}%`;$('.project-percent',card).textContent=`${p.manualProgress}%`;$('.progress-track span',card).style.width=`${p.manualProgress}%`;localStorage.setItem(STORAGE_KEY,JSON.stringify(state));}
  if(e.target.id==='task-title'){const estimate=estimateTask(e.target.value);$('#auto-guess').textContent=e.target.value?`✦ 初步判断：${classifyTask(e.target.value)} · ${estimate.minutes} 分钟 · ${estimate.focus} · ${estimate.difficulty}`:'✦ 保存后会自动估计时长和专注要求';}
});
$$('.energy-option').forEach(b=>b.addEventListener('click',()=>{state.energy=b.dataset.energy;save();}));
$('#task-form').addEventListener('submit',e=>{e.preventDefault();const title=$('#task-title').value.trim();if(!title)return;const guess=estimateTask(title);state.tasks.unshift({id:'t'+Date.now(),title,kind:$('#task-kind').value,project:$('#project-task-options').value,minutes:guess.minutes,focus:guess.focus,difficulty:guess.difficulty,feedback:guess.feedback,main:false,deadline:'',done:false,category:classifyTask(title)});$('#task-form').reset();$('#auto-guess').textContent='✦ 保存后会自动估计时长和专注要求';closeModal('task-modal');save();});
$('#project-form').addEventListener('submit',e=>{e.preventDefault();const name=$('#project-title').value.trim();if(!name)return;state.projects.unshift({id:'p'+Date.now(),name,description:'持续推进中的个人项目。',icon:'✳',manualProgress:null});$('#project-title').value='';closeModal('project-modal');save();});
$('#edit-project-form').addEventListener('submit',e=>{e.preventDefault();const p=projectById($('#edit-project-id').value);p.name=$('#edit-project-name').value.trim();p.tag=$('#edit-project-tag').value.trim();p.description=$('#edit-project-description').value.trim();closeModal('edit-project-modal');save();});
$('#bedtime-input').value=state.bedtime;
$('#budget-add').addEventListener('click',()=>{state.budgets.push({name:'新项目',minutes:20});renderBudget();});
function renderBudget(){ $('#budget-list').innerHTML=state.budgets.map((b,i)=>`<div class="budget-line"><input class="budget-name" aria-label="项目名称" value="${esc(b.name)}"><input class="budget-minutes" aria-label="分钟数" type="number" min="0" max="600" value="${Number(b.minutes)}"><button class="remove-budget" data-remove="${i}" aria-label="删除">×</button></div>`).join('');$('#budget-total').textContent=minutesLabel(state.budgets.reduce((n,b)=>n+Number(b.minutes||0),0));}
$('#budget-list').addEventListener('input',e=>{const line=e.target.closest('.budget-line');if(!line)return;const idx=[...$('#budget-list').children].indexOf(line);if(e.target.classList.contains('budget-name'))state.budgets[idx].name=e.target.value;if(e.target.classList.contains('budget-minutes'))state.budgets[idx].minutes=Number(e.target.value);$('#budget-total').textContent=minutesLabel(state.budgets.reduce((n,b)=>n+Number(b.minutes||0),0));});
$('#budget-list').addEventListener('click',e=>{const btn=e.target.closest('[data-remove]');if(btn){state.budgets.splice(Number(btn.dataset.remove),1);renderBudget();}});
$('#budget-save').addEventListener('click',()=>{state.bedtime=$('#bedtime-input').value||'23:00';closeModal('detail-modal');save();});
$('#export-data').addEventListener('click',()=>{
  const backup={app:'yubai',version:1,exportedAt:new Date().toISOString(),data:state};
  const url=URL.createObjectURL(new Blob([JSON.stringify(backup,null,2)],{type:'application/json'}));
  const link=document.createElement('a');link.href=url;link.download=`yubai-backup-${new Date().toISOString().slice(0,10)}.json`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
$('#import-data-button').addEventListener('click',()=>$('#import-data-file').click());
$('#import-data-file').addEventListener('change',async e=>{
  const file=e.target.files[0];if(!file)return;
  try{
    const parsed=JSON.parse(await file.text()),data=parsed.data||parsed;
    if(!Array.isArray(data.tasks)||!Array.isArray(data.projects)||!Array.isArray(data.budgets))throw new Error('文件内容不完整');
    if(confirm('导入会覆盖此设备当前保存的数据，继续吗？')){state={...structuredClone(seed),...data};save();alert('备份已恢复。');}
  }catch{alert('无法读取这个备份文件，请选择余白导出的 JSON 文件。');}
  e.target.value='';
});
$('#plan-adjust').addEventListener('click',()=>showView('all'));
$$('.filter-chip').forEach((b,i)=>b.addEventListener('click',()=>{ $$('.filter-chip').forEach(x=>x.classList.remove('active'));b.classList.add('active');const f=i===1?'open':i===2?'done':'all';$$('#all-task-list .task-row').forEach(r=>r.style.display=f==='all'||(f==='done'&&r.classList.contains('done'))||(f==='open'&&!r.classList.contains('done'))?'':'none');}));
$$('.overlay').forEach(o=>o.addEventListener('click',e=>{if(e.target===o)closeModal(o.id);}));
document.addEventListener('keydown',e=>{if(e.key==='Escape')$$('.overlay.open').forEach(o=>closeModal(o.id));if(e.key==='Enter'&&e.target.id==='task-title'){$('#task-form').requestSubmit();}});
renderBudget();render();

