import {ask} from "./confirm"
import DiscussionTimer from "./DiscussionTimer"
import {useEffect,useState} from "react"
import {flushSync} from "react-dom"
import {good,shuffle,type Role} from "./rules"
import {approved,initial,sizesFor,step,type Action} from "./game"
import "./table.css"
export type Seat={number:number,name:string}
export default function Table({seats,roles,reset}:{seats:Seat[],roles:Role[],reset:()=>void}){
  const n=seats.length
  const sizes=sizesFor(n)
  const top=n>=9?3:2
  const right=n>=7?2:1
  const bottom=n%2?top-1:top
  const left=n-top-right-bottom
  const [s,set]=useState(initial)
  const [open,unlock]=useState(false)
  const [revealed,reveal]=useState(false)
  const {phase,team,leader,history,votes,outcome}=s
  const label=(i:number)=>seats[i].name
  const names=team.map(label).join(' · ')
  const restart=<button className="link" onClick={async()=>{if(await ask("Start a new game?","All cards and progress in this game will be lost. Saved players will stay.","New game"))reset()}}>New game</button>
  const quest=history.length
  const won=history.filter(Boolean).length
  function send(action:Action){
    unlock(false)
    set(step(s,action,roles))
    if(action.type!=='seat')window.scrollTo(0,0)
  }
  useEffect(()=>{
    const hide=()=>flushSync(()=>unlock(false))
    window.addEventListener('blur',hide)
    document.addEventListener('visibilitychange',hide)
    return ()=>{
      window.removeEventListener('blur',hide)
      document.removeEventListener('visibilitychange',hide)
    }
  },[])
  const privateTurn=phase==="vote"||phase==="mission"||phase==="assassin"
  const timer=<DiscussionTimer visible={!privateTurn&&phase!=="end"&&phase!=="ready"}/>
  if(privateTurn){
    const voting=phase==='vote'
    const final=phase==='assassin'
    const id=voting?votes.length:team[s.played]
    const title=final?'Find Merlin':voting?'Team vote':'Play quest cards'
    return <main className="pass">{timer}<section key={phase+':'+id+':'+open}>
      <p>{title} {final?'':voting?(id+1)+' / '+n:(s.played+1)+' / '+team.length}</p>
      {!open?<><h2>Pass to</h2><strong>{final?'Assassin':label(id)}</strong>
        <p>{final?'Evil may discuss first. Only the Assassin should look now.':'Make sure only you can see the screen.'}</p>
        <button onClick={()=>unlock(true)}>I’m ready</button></>:final?<><h2>Who is Merlin?</h2><p>Choose one Good player. You have one chance.</p>
        {seats.map((_,i)=>good(roles[i])&&<button key={i} onClick={async()=>{if(await ask("Confirm target?",label(i)+" will be your final choice.","Confirm"))send({type:'target',id:i})}}>{label(i)}</button>)}
      </>:<>
        <h2>{label(id)}</h2>
        {voting?<><p>Leader {label(leader)}</p><div className="info">Proposed team<br/>{names}</div>
          <button onClick={()=>send({type:'vote',yes:true})}>Approve</button>
          <button className="alt" onClick={()=>send({type:'vote',yes:false})}>Reject</button></>:<>
          <p>{good(roles[id])?'Good must play Success.':'Evil may play either card.'}</p>
          <button onClick={()=>send({type:'mission',yes:true})}>Success</button>
          {!good(roles[id])&&<button className="alt" onClick={()=>send({type:'mission',yes:false})}>Fail</button>}
        </>}
      </>}
    </section>{!open&&restart}</main>
  }
  function row(side:string,offset:number,length:number){
    return <div className={side}>{seats.slice(offset,offset+length).map((p,j)=>{
      const i=offset+j
      const selected=team.includes(i)
      return <button key={i} className={'seat'+(leader===i?' leader':'')+(selected?' selected':'')}
        aria-label={(leader===i?"Leader, ":"")+label(i)} title={p.name} aria-pressed={selected} disabled={phase!=='team'}
        onClick={()=>send({type:'seat',id:i})}>
        {leader===i&&<div className="insignia" aria-hidden="true">
          <svg viewBox="0 0 40 32" fill="#ffcf45" stroke="#382300" strokeWidth="1.6" strokeLinejoin="round">
            <path d="M6 25 2 7l11 8 7-13 7 13 11-8-4 18Z"/><rect x="6" y="25" width="28" height="5" rx="2"/>
            <path fill="#fff9c3" d="m20 12 4 6-4 5-4-5Z"/>
          </svg>Leader
        </div>}
        <div className="avatar" aria-hidden="true" style={{backgroundPosition:(i%5)*25+"% "+(i<5?0:100)+"%"}}/>
        <span dir="auto">{p.name}</span>
      </button>
    })}</div>
  }
  const results=<div className="results">
    <h2>{approved(votes)?'Team approved':'Team rejected'} · Approve {votes.filter(Boolean).length}/{n}</h2>
    {votes.map((yes,i)=><div key={i}><span>{label(i)}</span><b>{yes?'Approve':'Reject'}</b></div>)}
  </div>
  const summary=<div className="info">Quest {quest} {history[quest-1]?'Success':'Fail'} · Success {s.played-s.fails} · <em>Fail {s.fails}</em></div>
  return <main className="table">{timer}
    {phase==='ready'?<><header>Avalon</header><p>{n} players · Clockwise</p></>:phase==='end'?<>
      <h2>{outcome==='miss'?'Good':'Evil'} wins</h2>
      <p>{outcome==='failed'?'Three quests failed':outcome==='rejected'?'Five teams rejected in a row':label(s.target!)+(outcome==='hit'?' is Merlin':' is not Merlin')}</p>
    </>:<>
      <h2 className="captain">Leader · {label(leader)}</h2>
      <p>Success {won} · Fail {quest-won} · Rejected {s.rejects}/5</p>
    </>}
    {phase==='team'&&<div><em>Quest {quest+1}</em> · Tap seats {team.length}/{sizes[quest]}</div>}
    {phase==='votes'&&<><p>{names}</p>{results}<button onClick={()=>send({type:'next'})}>{approved(votes)?'Play quest cards':'Next leader'}</button></>}
    {(phase==='result'||outcome==='failed')&&summary}
    {phase==='result'&&<button onClick={()=>send({type:'next'})}>{won===3?'Assassination':'Next quest'}</button>}
    <div className="arena">
      {row('north',0,top)}{row('east',top,right)}{row('south',top+right,bottom)}{row('west',n-left,left)}
      <div className="felt">
        <svg viewBox="0 0 64 40" fill="currentColor" aria-hidden="true">
          <path d="M5 37V15H2L12 2l10 13h-3v9h6V10h-3L32 0l10 10h-3v14h6v-9h-3L52 2l10 13h-3v22H37v-6a5 5 0 0 0-10 0v6Z"/>
          <path stroke="#87b1c9" strokeWidth="3" d="M12 18v6m20-11v7m20-2v6"/>
        </svg>
        <h2>Quest team sizes</h2>
        <div className="quests">{sizes.map((size,i)=>
          <div key={i} className={(i===3&&n>=7?'special ':'')+(i===quest&&phase==='team'?'current':'')}>
            <small>{['I','II','III','IV','V'][i]}</small>
            <strong>{i<quest?(history[i]?'✓':'✕'):size}</strong>
          </div>)}</div>
        {n>=7&&<div className="legend">IV · <em>Fail ≥ 2</em></div>}
      </div>
    </div>
    {phase==='ready'&&<button onClick={()=>send({type:'start',id:shuffle(seats.map((_,i)=>i))[0]})}>Start game</button>}
    {phase==='team'&&<><button className="submit" disabled={team.length!==sizes[quest]} onClick={()=>send({type:'submit'})}>Propose team {team.length}/{sizes[quest]}</button><p>{names}</p></>}
    {outcome==='rejected'&&results}
    {phase==='end'&&<button onClick={()=>reveal(!revealed)}>{revealed?'Hide roles':'Reveal roles'}</button>}
    {revealed&&<ol>{roles.map((r,i)=><li key={i}>{label(i)} · {r}</li>)}</ol>}
    <details><summary>Players and card numbers</summary>
      <ol>{seats.map(p=><li key={p.number}>#{p.number}　{p.name}</li>)}</ol>
    </details>
    {restart}
  </main>
}
