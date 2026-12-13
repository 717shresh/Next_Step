import { useEffect, useMemo, useRef, useState } from 'react'
import { BookOpen, CalendarDays, Check, ChevronLeft, CircleHelp, Clock3, Download, Home, Pause, Play, Plus, RotateCcw, Settings, Sparkles, Users } from 'lucide-react'

type StepSize = 0 | 1 | 2 | 3
type Step = { text: string; size: StepSize; done?: boolean }
type Resource = { name: string; note: string; type: 'file' | 'link' }
type Task = { id: string; title: string; category: string; steps: Step[]; resources: Resource[]; parkedNote: string; parkReason?: string; remindOnOpen?: boolean; lastTouched: number; createdAt: number; startedAt?: number; completedCount: number; saved: boolean }
type EventItem = { at: number; event: string; task: string; detail?: string }
type State = { tasks: Task[]; events: EventItem[]; virtualOffset: number; energy: 'Low'|'Medium'|'High'; minutes: 10|25|45; buddy: string; nudges: boolean[]; reading: boolean[]; activeTask?: string; activeStep?: number; tab: 'Today'|'Buddy'|'Review'; lastFeedback?: string; bannerDismissed?: boolean }

const sizes = ['Tiny', 'Small', 'Medium', 'Large']
const durations = [2, 10, 25, 45]
const sampleTasks: Task[] = [
  { id:'literature', title:'Literature review, section 2', category:'Section 2 · Literature review', steps:[
    {text:'Open the file and write one line',size:0},{text:'Reread the last paragraph and add one sentence',size:1},{text:'Outline 3 headings for section 2',size:2},{text:'Draft the first paragraph under each heading',size:3}
  ], resources:[{name:'Smith2019.pdf',note:'Stopped at page 4',type:'file'}], parkedNote:'Finished the intro, methods section next.', lastTouched:Date.now(), createdAt:Date.now()-86400000*4, completedCount:0, saved:true },
  { id:'vendors', title:'Compare vendor proposals', category:'Planning · Vendor comparison', steps:[
    {text:'Open the first proposal and note its headline',size:0},{text:'Skim three and note each price',size:1},{text:'Build a comparison table',size:2},{text:'Draft the recommendation',size:3}
  ], resources:[{name:'Vendor proposals',note:'3 documents ready',type:'file'}], parkedNote:'', lastTouched:Date.now()-86400000, createdAt:Date.now()-86400000*2, completedCount:0, saved:false },
  { id:'video', title:'Record a short intro video', category:'Creative · Intro video', steps:[
    {text:"Write one sentence you'd say",size:0},{text:'Record 10 seconds without posting',size:1},{text:'Record 60 seconds and watch it',size:2},{text:'Record, edit and schedule it',size:3}
  ], resources:[{name:'Video outline',note:'Your notes',type:'link'}], parkedNote:'', lastTouched:Date.now()-86400000*3, createdAt:Date.now()-86400000*3, completedCount:0, saved:false }
]
const initial: State = { tasks: sampleTasks, events:sampleTasks.map(t=>({at:t.createdAt,event:'task created',task:t.title})), virtualOffset:0, energy:'Medium', minutes:25, buddy:'Riya', nudges:[true,true,false], reading:[true,false], tab:'Today' }
const load = (): State => { try { const raw=localStorage.getItem('next-step-state'); if(raw) return {...initial,...JSON.parse(raw)} } catch {} return initial }
const day = 86400000
const timeNow = (s:State) => Date.now()+s.virtualOffset*day
const ageDays = (stamp:number,s:State) => Math.max(0,Math.floor((timeNow(s)-stamp)/day))
const logEvent = (s:State,event:string,task:string,detail='') => [...s.events,{at:timeNow(s),event,task,detail}]
const stepSizeFor = (s:State):StepSize => {
  let n: number = s.minutes===10?1:s.minutes===25?2:3
  if(s.energy==='Low') n--
  if(s.energy==='High') n++
  return Math.max(0,Math.min(3,n)) as StepSize
}
const currentStep = (task:Task,preferred:StepSize) => task.steps.findIndex(x=>!x.done && x.size===preferred) >= 0 ? task.steps.findIndex(x=>!x.done && x.size===preferred) : task.steps.findIndex(x=>!x.done)
const App = () => {
  const [state,setState] = useState<State>(load)
  const [showPark,setShowPark] = useState(false)
  const [showWelcome,setShowWelcome] = useState(false)
  const [parkNote,setParkNote] = useState('')
  const [parkReason,setParkReason] = useState('Stuck')
  const [remind,setRemind] = useState(true)
  const [timer,setTimer] = useState(120)
  const [timerOn,setTimerOn] = useState(false)
  const [feedbackAsked,setFeedbackAsked] = useState(false)
  const [logoHold,setLogoHold] = useState(false)
  const [showHidden,setShowHidden] = useState(false)
  const [buddyName,setBuddyName] = useState('')
  const [editingBuddy,setEditingBuddy] = useState(false)
  const [installPrompt,setInstallPrompt] = useState<any>(null)
  const holdRef = useRef<number|undefined>(undefined)

  useEffect(()=>{ localStorage.setItem('next-step-state',JSON.stringify(state)) },[state])
  useEffect(()=>{ if(!timerOn) return; const id=window.setInterval(()=>setTimer(v=>Math.max(0,v-1)),1000); return ()=>clearInterval(id) },[timerOn])
  useEffect(()=>{ if(timer===0) setTimerOn(false) },[timer])
  useEffect(()=>{ const handler=(e:Event)=>{e.preventDefault();setInstallPrompt(e)}; window.addEventListener('beforeinstallprompt',handler); return ()=>window.removeEventListener('beforeinstallprompt',handler) },[])

  const activeTask = state.tasks.find(t=>t.id===state.activeTask)
  const preferred = stepSizeFor(state)
  const suggested = useMemo(()=> {
    const parked=[...state.tasks].filter(t=>t.parkedNote || t.parkReason).sort((a,b)=>a.lastTouched-b.lastTouched)
    const task=parked[0] || [...state.tasks].sort((a,b)=>a.createdAt-b.createdAt)[0]
    return task
  },[state.tasks])
  const suggestedIndex = suggested ? currentStep(suggested,preferred) : -1
  const oldParked = state.tasks.find(t=>(t.parkedNote || t.parkReason) && ageDays(t.lastTouched,state)>=2)
  const untouched = state.tasks.find(t=>ageDays(t.lastTouched,state)>=2 && !t.parkReason)
  const updateTask = (id:string,fn:(t:Task)=>Task) => setState(s=>({...s,tasks:s.tasks.map(t=>t.id===id?fn(t):t)}))
  const startTask = (task:Task,index:number,reason='') => {
    setState(s=>({...s,activeTask:task.id,activeStep:index,tab:'Today',tasks:s.tasks.map(t=>t.id===task.id?{...t,lastTouched:timeNow(s),startedAt:timeNow(s)}:t),events:[...logEvent(s,'step started',task.title,reason),...(task.parkedNote||task.parkReason?[{at:timeNow(s),event:'resumed',task:task.title,detail:reason}]:[])]}))
    setTimer(120);setTimerOn(false);setFeedbackAsked(false);setShowWelcome(false)
  }
  const adjust = (delta:number) => {
    if(!activeTask || state.activeStep===undefined) return
    const t=activeTask, step=t.steps[state.activeStep]
    const nextSize=Math.max(0,Math.min(3,step.size+delta)) as StepSize
    updateTask(t.id,x=>({...x,steps:x.steps.map((st,i)=>i===state.activeStep?{...st,size:nextSize}:st)}))
    setState(s=>({...s,events:logEvent(s,delta<0?'Too big':'Too small',t.title,`${sizes[step.size]} → ${sizes[nextSize]}`)}))
  }
  const park = () => {
    if(!activeTask) return
    updateTask(activeTask.id,t=>({...t,parkedNote:parkNote || t.parkedNote || 'Paused here. You can pick this up when you return.',parkReason,remindOnOpen:remind,lastTouched:timeNow(state)}))
    setState(s=>({...s,activeTask:undefined,activeStep:undefined,events:logEvent(s,'parked',activeTask.title,parkReason)}))
    setShowPark(false);setTimerOn(false);setParkNote('')
  }
  const completeStep = () => {
    if(!activeTask || state.activeStep===undefined) return
    updateTask(activeTask.id,t=>({...t,steps:t.steps.map((st,i)=>i===state.activeStep?{...st,done:true}:st),completedCount:t.completedCount+1,lastTouched:timeNow(state),parkedNote:''}))
    setState(s=>({...s,events:logEvent(s,'step done',activeTask.title,activeTask.steps[state.activeStep!].text)}))
    setFeedbackAsked(true);setTimerOn(false)
  }
  const finishFeedback = (answer:string) => {
    setState(s=>({...s,lastFeedback:answer,activeTask:undefined,activeStep:undefined}))
    setFeedbackAsked(false)
  }
  const openSuggested = () => { if(suggested && suggestedIndex>=0) startTask(suggested,suggestedIndex,'Recommended from your task list') }
  const reopenOld = () => { if(oldParked){const idx=currentStep(oldParked,0);startTask(oldParked,Math.max(0,idx),'Welcome back');} }
  const changeTab=(tab:State['tab'])=>setState(s=>({...s,tab,activeTask:undefined,activeStep:undefined}))
  const hiddenTimerStart=()=>{holdRef.current=window.setTimeout(()=>setShowHidden(true),1000)}
  const hiddenTimerEnd=()=>{if(holdRef.current)clearTimeout(holdRef.current)}
  const exportCSV=()=>{
    const rows=[['timestamp','event','task','detail'],...state.events.map(e=>[new Date(e.at).toISOString(),e.event,e.task,e.detail||''])]
    const csv=rows.map(r=>r.map(v=>`"${String(v).replaceAll('"','""')}"`).join(',')).join('\n')
    const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));const a=document.createElement('a');a.href=url;a.download='next-step-event-log.csv';a.click();URL.revokeObjectURL(url)
  }
  useEffect(()=>{
    if(untouched && !state.bannerDismissed && !state.events.some(e=>e.event==='nudge shown' && e.task===untouched.title)) {
      setState(s=>({...s,events:logEvent(s,'nudge shown',untouched.title)}))
    }
  },[untouched?.id, state.bannerDismissed])
  const nudgeAction=(action:string)=>{
    if(!untouched)return
    setState(s=>({...s,events:logEvent(s,action,untouched.title)}))
    if(action==='Stop reminding me') updateTask(untouched.id,t=>({...t,lastTouched:timeNow(state)}))
    if(action==='Later') setState(s=>({...s,events:logEvent(s,'nudge snoozed',untouched.title)}))
    if(action==='Stop reminding me') setState(s=>({...s,events:logEvent(s,'nudge dismissed',untouched.title)}))
    if(action==='Do 2 minutes') startTask(untouched,0,'Gentle nudge')
  }

  if(oldParked && !showWelcome && !state.activeTask && state.tab==='Today' && !state.bannerDismissed && ageDays(oldParked.lastTouched,state)>=2){
    // Welcome-back is presented once per page load; users can choose to continue or dismiss.
    setShowWelcome(true)
  }
  if(showWelcome && oldParked) {
    const days=ageDays(oldParked.lastTouched,state)
    const welcomeIndex=currentStep(oldParked,days>=7?0:1)
    return <main className="phone-shell welcome-screen"><Brand onStart={hiddenTimerStart} onEnd={hiddenTimerEnd} onClick={()=>setShowHidden(true)}/><h1>Welcome back</h1><p className="muted">It has been {days} days. No catch-up needed.</p><section className="panel soft"><small>WHERE YOU LEFT OFF</small><p>“{oldParked.parkedNote || 'You paused here. Pick up whenever you are ready.'}”</p>{oldParked.resources.map(r=><div className="resource" key={r.name}><BookOpen size={18}/><div><b>{r.name}</b><small>{r.note}</small></div></div>)}</section><section className="panel"><small>EASING BACK IN · {days>=7?'2 MIN':'ABOUT 10 MIN'}</small><h2>{oldParked.steps[welcomeIndex]?.text || 'Choose a small next step'}</h2><button className="primary full" onClick={()=>startTask(oldParked,welcomeIndex,'Easing back in')}>Reopen and start</button><button className="secondary full" onClick={()=>{setShowWelcome(false);setState(s=>({...s,bannerDismissed:true}))}}>Pick a different step</button></section><p className="dashed">Lighter plan today: 1 step, nothing carried over from days away.</p><p className="dashed">Your streak is paused, not reset.</p><button className="text-button" onClick={()=>{setShowWelcome(false);setState(s=>({...s,bannerDismissed:true}))}}>See the full plan</button>{showHidden&&<HiddenPanel state={state} setState={setState} onExport={exportCSV} onClose={()=>setShowHidden(false)}/>}</main>
  }

  return <main className="phone-shell">
    <header className="topbar"><Brand onStart={hiddenTimerStart} onEnd={hiddenTimerEnd} onClick={()=>setShowHidden(v=>!v)}/><span className="brand-word">NEXT STEP</span><button className="icon-button" aria-label="Settings" onClick={()=>document.getElementById('settings')?.scrollIntoView({behavior:'smooth'})}><Settings size={18}/></button></header>
    {state.tab==='Today' && (state.activeTask && activeTask && state.activeStep!==undefined ? <section className="screen step-screen">
      <div className="step-nav"><button className="text-button left" onClick={()=>{setState(s=>({...s,activeTask:undefined,activeStep:undefined}))}}>‹ Today</button><button className="secondary compact" onClick={()=>{setParkNote(activeTask.parkedNote);setShowPark(true)}}>Park it</button></div>
      <small>STEP {activeTask.steps.filter(x=>x.done).length+1} OF {activeTask.steps.length}</small><h1>{activeTask.steps[state.activeStep]?.text}</h1><p className="muted">{activeTask.category}</p>
      <div className="timer-card"><div className="timer">{Math.floor(timer/60)}:{String(timer%60).padStart(2,'0')}</div><button className="primary full" onClick={()=>setTimerOn(v=>!v)}>{timerOn?<><Pause size={16}/> Pause timer</>:<><Play size={16}/> Start timer</>}</button></div>
      <h3>Resources for this step</h3>{activeTask.resources.map(r=><div className="resource card" key={r.name}><div className="resource-icon"><BookOpen size={18}/></div><div className="resource-info"><b>{r.name}</b><small>{r.note}</small></div><button className="secondary compact" onClick={()=>{setState(s=>({...s,events:logEvent(s,'resource opened',activeTask.title,r.name)}))}}>{r.type==='file'?'Open':'Resume'}</button></div>)}
      <h3>Not the right size?</h3><div className="two"><button className="secondary" onClick={()=>adjust(-1)}>Too big</button><button className="secondary" onClick={()=>adjust(1)}>Too small</button></div>
      <button className="outline full done-button" onClick={completeStep}>Mark step done</button>
      {feedbackAsked&&<div className="overlay"><div className="modal"><h2>Did this feel easier?</h2><div className="stack"><button className="primary full" onClick={()=>finishFeedback('Yes')}>Yes</button><button className="secondary full" onClick={()=>finishFeedback('A bit')}>A bit</button><button className="secondary full" onClick={()=>finishFeedback('Not really')}>Not really</button></div></div></div>}
      {showPark&&<div className="overlay bottom-overlay"><div className="sheet"><div className="handle"/><h2>Park it</h2><p className="muted">One line is enough. You will see it first when you come back.</p><label>Where did you stop?</label><textarea value={parkNote} onChange={e=>setParkNote(e.target.value)} placeholder="e.g. Finished the intro, methods section next"/><div className="chips">{['Interrupted','Stuck','Out of energy','Done for today'].map(x=><button key={x} className={`chip ${parkReason===x?'selected':''}`} onClick={()=>setParkReason(x)}>{x}</button>)}</div><label className="checkline"><input type="checkbox" checked={remind} onChange={e=>setRemind(e.target.checked)}/> Remind me when I open this task</label><button className="primary full" onClick={park}>Save and close</button><button className="text-button full" onClick={()=>setShowPark(false)}>Cancel</button></div></div>}
    </section> : <section className="screen">
      <p className="muted eyebrow">Today · {new Date(timeNow(state)).toLocaleDateString(undefined,{weekday:'long'})}</p><h1>Good morning</h1>
      <div className="panel soft"><small>YESTERDAY'S NOTE</small><p>Stopped after the intro of Smith 2019. Check the methods section next.</p><button className="secondary full" onClick={()=>{const t=state.tasks[0];startTask(t,Math.max(0,currentStep(t,0)),'Reopened yesterday note')}}>Reopen Smith2019.pdf · page 4</button></div>
      <h3>How is your energy?</h3><div className="three">{(['Low','Medium','High'] as const).map(x=><button key={x} className={`choice ${state.energy===x?'active':''}`} onClick={()=>setState(s=>({...s,energy:x}))}>{x}</button>)}</div>
      <h3>Time you have?</h3><div className="three">{([10,25,45] as const).map(x=><button key={x} className={`choice ${state.minutes===x?'active':''}`} onClick={()=>setState(s=>({...s,minutes:x}))}>{x} min</button>)}</div>
      {untouched&&!state.bannerDismissed&&<div className="nudge-banner"><b>A gentle reminder</b><p>{untouched.title} has been waiting for a little while.</p><div className="nudge-actions"><button className="primary compact" onClick={()=>nudgeAction('Do 2 minutes')}>Do 2 minutes</button><button className="secondary compact" onClick={()=>nudgeAction('Later')}>Later</button><button className="text-button" onClick={()=>nudgeAction('Stop reminding me')}>Stop reminding me</button></div></div>}
      <div className="panel today-step"><small>TODAY'S STEP · {durations[preferred]} MIN</small><h2>{suggested?.steps[suggestedIndex]?.text || 'Choose a task to continue'}</h2><p className="muted">{suggested?.title}</p><div className="two"><button className="secondary" onClick={()=>{if(suggested){const idx=currentStep(suggested,Math.max(0,preferred-1) as StepSize);updateTask(suggested.id,t=>({...t,steps:t.steps.map((st,i)=>i===idx?{...st,size:Math.max(0,st.size-1) as StepSize}:st)}));setState(s=>({...s,events:logEvent(s,'Too big',suggested.title)}))}}}>Too big</button><button className="secondary" onClick={()=>{if(suggested){const idx=suggestedIndex;updateTask(suggested.id,t=>({...t,steps:t.steps.map((st,i)=>i===idx?{...st,size:Math.min(3,st.size+1) as StepSize}:st)}));setState(s=>({...s,events:logEvent(s,'Too small',suggested.title)}))}}}>Too small</button></div><button className="primary full" onClick={()=>openSuggested()}>Start with a 2-minute starter</button><button className="text-button full" onClick={()=>{if(suggested)startTask(suggested,suggestedIndex,'Decided for you: parked task first, then oldest task')}}>Decide for me</button></div>
      <div className="task-list"><h3>Your tasks</h3>{state.tasks.map(t=><button className="task-row" key={t.id} onClick={()=>startTask(t,Math.max(0,currentStep(t,0)))}><span><b>{t.title}</b><small>{t.steps.filter(x=>x.done).length} steps completed · {t.parkedNote?'Paused':'Ready when you are'}</small></span><ChevronLeft className="chevron-right" size={18}/></button>)}</div>
    </section>)}
    {state.tab==='Buddy'&&<section className="screen"><p className="muted eyebrow">Your support, on your terms</p><h1>Study buddy</h1><div className="buddy-row"><div className="avatar">{(state.buddy||'R').slice(0,1)}</div><div className="grow"><b>{state.buddy}</b><small>Sees only your next step</small></div><button className="secondary compact" onClick={()=>setEditingBuddy(v=>!v)}>Change</button></div>{editingBuddy&&<div className="inline-edit"><input value={buddyName} onChange={e=>setBuddyName(e.target.value)} placeholder="Buddy name"/><button className="primary compact" onClick={()=>{setState(s=>({...s,buddy:buddyName.trim()||s.buddy}));setEditingBuddy(false)}}>Save</button></div>}<div className="panel dashed-panel"><small>WHAT {state.buddy.toUpperCase()} SEES</small><h3>Next step: {suggested?.steps[suggestedIndex]?.text || 'A small step when you are ready'}</h3><p className="muted">Only the next step is shared.</p></div><h3>Nudges</h3>{['Early nudges at 25%, 50% and 75% of the way to a deadline','Gentle ping to Riya if a step sits untouched for 2 days','Follow-up 3 days after I save something'].map((x,i)=><label className="setting-row" key={x}><input type="checkbox" checked={state.nudges[i]} onChange={e=>setState(s=>({...s,nudges:s.nudges.map((v,j)=>j===i?e.target.checked:v)}))}/><span>{x}</span></label>)}<h3>Shared reading list</h3>{['Smith 2019 · abstract','Note-taking tutorial · first 5 minutes'].map((x,i)=><label className="setting-row" key={x}><input type="checkbox" checked={state.reading[i]} onChange={e=>setState(s=>({...s,reading:s.reading.map((v,j)=>j===i?e.target.checked:v)}))}/><span>{x}</span></label>)}<p className="fine-print">Mock sharing only. No messages or personal task history are sent.</p></section>}
    {state.tab==='Review'&&<section className="screen"><p className="muted eyebrow">This week</p><h1>Weekly review</h1><h3>What moved</h3>{state.tasks.flatMap(t=>t.steps.filter(x=>x.done).map(x=><div className="review-item" key={t.id+x.text}><Check size={16}/>{x.text}</div>)).concat(state.events.filter(e=>e.event==='step done').length===0?[<div className="review-item muted" key="empty">Your completed steps will appear here.</div>]:[])}<h3>What is stuck</h3>{state.tasks.filter(t=>t.steps.some(x=>!x.done)).slice(0,1).map(t=><div className="panel stuck-row" key={t.id}><div><b>{t.title}</b><small>Untouched for {Math.max(1,ageDays(t.lastTouched,state))} days</small></div><button className="secondary compact" onClick={()=>updateTask(t.id,x=>({...x,steps:x.steps.map(st=>({...st,size:Math.max(0,st.size-1) as StepSize}))}))}>Make it smaller</button></div>)}<h3>Saved vs used</h3><div className="progress-track"><div style={{width:`${Math.min(100,state.tasks.filter(t=>t.saved).length/Math.max(1,state.tasks.length)*100)}%`}}/></div><small className="muted">{state.tasks.filter(t=>t.saved).length} of {state.tasks.length} saved items used. Pick one for next week.</small><div className="dashed">Active on {new Set(state.events.filter(e=>e.event==='step started').map(e=>new Date(e.at).toDateString())).size || 0} of 7 days. Days away pause your streak and never reset it. No scores, just a picture of the week.</div><button className="primary full" onClick={()=>{setState(s=>({...s,minutes:10,energy:'Low',tab:'Today'}))}}>Plan a light next week</button></section>}
    <nav className="bottom-nav"><button className={state.tab==='Today'?'active':''} onClick={()=>changeTab('Today')}><Home size={18}/><span>Today</span></button><button className={state.tab==='Buddy'?'active':''} onClick={()=>changeTab('Buddy')}><Users size={18}/><span>Buddy</span></button><button className={state.tab==='Review'?'active':''} onClick={()=>changeTab('Review')}><CalendarDays size={18}/><span>Review</span></button></nav>
    {showHidden&&<HiddenPanel state={state} setState={setState} onExport={exportCSV} onClose={()=>setShowHidden(false)}/>}
    <div id="settings" className="settings-footer"><span>Next Step · local-only prototype</span>{installPrompt&&<button className="text-button" onClick={async()=>{await installPrompt.prompt();setInstallPrompt(null)}}>Install app</button>}</div>
  </main>
}

function Brand({onStart,onEnd,onClick}:{onStart:()=>void;onEnd:()=>void;onClick:()=>void}) {
  return <button className="logo-button" onPointerDown={onStart} onPointerUp={onEnd} onPointerLeave={onEnd} onClick={onClick} aria-label="Next Step logo"><img src="/next-step-logo.webp" alt="Next Step logo"/></button>
}
function HiddenPanel({state,setState,onExport,onClose}:{state:State;setState:React.Dispatch<React.SetStateAction<State>>;onExport:()=>void;onClose:()=>void}) {
  return <div className="overlay"><div className="modal hidden-modal"><div className="modal-head"><h2>Demo controls</h2><button className="icon-button" onClick={onClose}>×</button></div><p className="muted">Advance the virtual clock to test return experiences.</p><div className="three"><button className="secondary" onClick={()=>setState(s=>({...s,virtualOffset:s.virtualOffset+1}))}>+1 day</button><button className="secondary" onClick={()=>setState(s=>({...s,virtualOffset:s.virtualOffset+3}))}>+3 days</button><button className="secondary" onClick={()=>setState(s=>({...s,virtualOffset:s.virtualOffset+7}))}>+7 days</button></div><p className="fine-print">Virtual date: {new Date(timeNow(state)).toLocaleDateString()}</p><button className="secondary full" onClick={()=>setState(s=>({...s,virtualOffset:0,bannerDismissed:false}))}><RotateCcw size={15}/> Reset virtual clock</button><div className="event-head"><h3>Event log</h3><button className="secondary compact" onClick={onExport}><Download size={15}/> Download CSV</button></div><div className="event-list">{state.events.length===0?<p className="muted">No events yet. Start or park a step to create an event.</p>:[...state.events].reverse().map((e,i)=><div className="event-row" key={i}><b>{e.event}</b><small>{e.task} · {new Date(e.at).toLocaleString()}</small>{e.detail&&<small>{e.detail}</small>}</div>)}</div></div></div>
}
export default App
