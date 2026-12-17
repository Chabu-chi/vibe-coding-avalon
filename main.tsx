import {ask} from "./confirm"
import {namesRequest} from "./history"
import Table, {type Seat} from "./Table"
import Portrait from "./Portrait"
import {useState,useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import {flushSync} from 'react-dom'
import {options,good,setup,shuffle,visible,type Role,type Player} from './rules'
import './style.css'

const hints:Record<Role,string>={
  Merlin:'You see all Evil players except Mordred.',
  Percival:'You see Merlin and Morgana, but cannot tell them apart.',
  Morgana:'You appear as Merlin to Percival.',
  Mordred:'Merlin cannot see you.',
  Oberon:'You and your allies cannot see each other, but Merlin sees you.',
  Assassin:'After three successful quests, identify Merlin to win.',
  'Loyal Servant of Arthur':'Complete quests and protect Merlin.',
  'Minion of Mordred':'Join quest teams and sabotage their missions.'
}
function CardBack({number}:{number:number}){
  return <span className="back" aria-hidden="true">
    <svg viewBox="0 0 48 52" fill="#fff" aria-hidden="true">
      <path d="M5 47Q6 40 17 37L18 33Q13 29 12 21L6 25Q5 17 13 11L8 10Q19 0 36 8L42 5 38 16 42 25 37 26Q36 34 30 35L31 38Q41 40 43 47Q23 54 5 47Z"/>
      <path fill="none" stroke="#ab2d30" strokeWidth="4" d="M19 19C19 10 34 14 29 21L25 25V28M25 30V34"/>
    </svg>
    {number}
  </span>
}
const recentKey='avalon.recentNames'
const keyOf=(name:string)=>name.trim().normalize().toLowerCase()
function readNames():string[]{
  try{
    const values:unknown=JSON.parse(localStorage.getItem(recentKey)??'[]')
    if(!Array.isArray(values))return []
    const names=new Map<string,string>()
    for(const v of values){
      if(typeof v==='string'&&v.trim()&&v.length<=24&&!names.has(keyOf(v)))names.set(keyOf(v),v.trim())
      if(names.size===20)break
    }
    return [...names.values()]
  }catch{return []}
}
function App(){
  const [recent,setRecent]=useState(readNames)
  const [storageError,setError]=useState(false)
  const [offline,setOffline]=useState(false)
  const [managing,manage]=useState(false)
  const [draft,edit]=useState('')
  const [busy,pending]=useState(true)
  const [warning,warn]=useState('')
  const candidate=draft.trim().normalize()
  const exists=recent.some(v=>keyOf(v)===keyOf(candidate))
  const invalid=!candidate||candidate.length>24||/[\p{Cc}\p{Cs}]/u.test(candidate)
  useEffect(()=>{
    let active=true
    namesRequest("GET").then(list=>{if(active)cache(list)}).catch(()=>setOffline(true)).finally(()=>pending(false))
    const sync=(e:StorageEvent)=>{if(e.key===recentKey)setRecent(readNames())}
    window.addEventListener('storage',sync)
    return ()=>{active=false;window.removeEventListener('storage',sync)}
  },[])
  async function changeRoster(method:'POST'|'DELETE',value?:string){
    if(busy||players.length)return
    if(method==='POST'&&(invalid||exists||recent.length>=20))return
    if(method==="DELETE"&&!await ask(value?"Remove player?":"Clear all players?",value?value+" will be removed from saved players.":"All saved names on this Mac will be removed.",value?"Remove":"Clear all"))return
    pending(true)
    warn('')
    try{
      cache(await namesRequest(method,value))
      if(method==='POST')edit('')
      setOffline(false)
    }catch{
      setOffline(true)
      warn('Could not save changes. Check the local database and try again.')
    }finally{pending(false)}
  }
  function remember(names:string[]){
    cache(names)
    namesRequest("POST",names[0]).then(()=>setOffline(false)).catch(()=>setOffline(true))
  }
  function cache(names:string[]){
    setRecent(names)
    try{
      if(names.length)localStorage.setItem(recentKey,JSON.stringify(names))
      else localStorage.removeItem(recentKey)
      setError(false)
    }catch{setError(true)}
  }
  const [n,count]=useState(5)
  const [extras,select]=useState<Role[]>([])
  const [players,save]=useState<Player[]>([])
  const [pick,choose]=useState(-1)
  const [name,type]=useState('')
  const [open,show]=useState(false)
  const [seats,seat]=useState<Seat[]>([])
  const {roles,issue,allies,evil}=setup(n,extras)
  const clean=name.trim().normalize()
  const used=(value:string)=>players.some(p=>keyOf(p.name)===keyOf(value))
  const duplicate=used(clean)
  const suggestions=recent.filter(v=>!used(v))
  function claim(value:string){
    if(!value||used(value))return
    remember([value,...recent.filter(v=>keyOf(v)!==keyOf(value))].slice(0,20))
    seat([...seats,{number:pick+1,name:value}])
    save(players.map((p,i)=>i===pick?{...p,name:value}:p))
    type('');show(true)
  }
  useEffect(()=>{
    const hide=()=>flushSync(()=>show(false))
    const clear=()=>flushSync(()=>{show(false);save([]);choose(-1);type('');seat([])})
    window.addEventListener('pagehide',clear)
    window.addEventListener('blur',hide)
    window.addEventListener('popstate',hide)
    document.addEventListener('visibilitychange',hide)
    return ()=>{
      window.removeEventListener('pagehide',clear)
      window.removeEventListener('blur',hide)
      window.removeEventListener('popstate',hide)
      document.removeEventListener('visibilitychange',hide)
    }
  },[])
  const current=players[pick]
  const done=players.filter(p=>p.name).length
  const label=(i:number)=>'#'+(i+1)+(players[i].name?' '+players[i].name:'')
  function screen(){
    if(!players.length&&managing)return <div className="roster">
      <h2>Manage Players</h2>
      <p>Up to 20 recent names on this Mac</p>
      <form onSubmit={e=>{e.preventDefault();changeRoster('POST',candidate)}}>
        <input aria-label="Player name" placeholder="Name or nickname" autoComplete="off" maxLength={24} value={draft} onChange={e=>edit(e.target.value)}/>
        <button disabled={busy||invalid||exists||recent.length>=20}>Add</button>
      </form>
      {exists&&<p role="status">Already saved</p>}
      {recent.length>=20&&<p>Remove a player to add another.</p>}
      {warning&&<p role="alert">{warning}</p>}
      {storageError&&<p>Browser backup unavailable.</p>}
      {!recent.length&&!busy&&<p>No saved players yet.</p>}
      <ul>{recent.map(v=><li key={keyOf(v)}><bdi>{v}</bdi>
        <button className="link" disabled={busy} aria-label={'Remove '+v} onClick={()=>changeRoster('DELETE',v)}>Remove</button>
      </li>)}</ul>
      {recent.length>0&&(offline?
        <button className="link" disabled={busy} onClick={async()=>{if(await ask("Clear backup?","Only saved names in this browser will be cleared.","Clear"))cache([])}}>Clear browser backup</button>:
        <button className="link" disabled={busy} onClick={()=>changeRoster('DELETE')}>Clear all players</button>)}
      <button disabled={busy} onClick={()=>{manage(false);edit('');warn('')}}>Done</button>
    </div>
    if(!players.length)return <>
      <h2>Number of players</h2>
      <div className="counts">{[5,6,7,8,9,10].map(x=><button key={x} aria-pressed={n===x} onClick={()=>count(x)}>{x}</button>)}</div>
      <p>Good {allies} · Evil {evil}</p>
      <details><summary>Optional roles ({extras.length})</summary>
        <div className="options">{options.map(r=><label key={r}><input type="checkbox" checked={extras.includes(r)} onChange={e=>select(e.target.checked?[...extras,r]:extras.filter(x=>x!==r))}/>{r}</label>)}</div>
      </details>
      {issue&&<p className="evil">{issue}</p>}
      <button className="manage" onClick={()=>manage(true)}>Manage Players</button>
      <button disabled={busy||!!issue} onClick={()=>save(shuffle(roles).map(role=>({role,name:''})))}>Shuffle cards</button>
      {offline&&<p>Local database offline. Using browser names.</p>}
      {storageError&&<p>Browser backup unavailable.</p>}
    </>
    if(current?.name){
      const known=visible(players.map((p,i)=>({...p,name:label(i)})),pick)
      const role=current.role
      return <>
        <p>{label(pick)}</p>
        {open?<><Portrait role={role} hint={role==="Percival"&&known.length===1?"You know who Merlin is.":hints[role]}/>
          {!!known.length&&<div className="info">
            {role==='Percival'?(known.length===1?'Merlin':'One of these two is Merlin'):role==='Merlin'?'Evil players you see':'Your known allies'}
            <div>{known.join(' · ')}</div>
            {done<n&&<small>Match card numbers to names at the table.</small>}
          </div>}</>:<button onClick={()=>show(true)}>Show again</button>}
        <button onClick={()=>{show(false);choose(-1)}}>{done===n?'Hide card':'Hide and pass'}</button>
      </>
    }
    return <>
      <div className="player">Player {done+1} <small>of {n}</small></div>
      <h2>Please pick a card</h2>
      <div className="deck">{players.map((p,i)=><button key={i} aria-label={'Card '+(i+1)} aria-pressed={pick===i} disabled={!!p.name} onClick={()=>choose(i)}>{p.name?'✓':<CardBack number={i+1}/>}</button>)}</div>
      {current&&<form autoComplete="off" onSubmit={e=>{
        e.preventDefault()
        claim(clean)
      }}>
        {suggestions.length>0&&<>
          <p className="recent-title">Tap your name to reveal your role</p>
          <div className="recent">{suggestions.map(v=><button type="button" key={v} onClick={()=>claim(v)}>{v}</button>)}</div>
        </>}
        <input autoFocus={!suggestions.length} aria-label="Name" placeholder="Name or nickname" maxLength={24} value={name} autoComplete="off" spellCheck={false} onChange={e=>type(e.target.value)}/>
        <small>{offline?(storageError?"Names saved for this session only":"Offline · Names saved in this browser"):'Only names are saved on this Mac'}</small>
        {duplicate&&<p className="evil">This name is already taken</p>}
        <button disabled={!clean||duplicate}>Reveal my role</button>
      </form>}
    </>
  }
  if(seats.length===n && pick===-1)return <Table seats={seats} roles={seats.map(s=>players[s.number-1].role)} reset={()=>{seat([]);save([])}}/>
  return <main className={open?"private":""}><header>Avalon</header><section>{screen()}</section>
    {players.length>0&&!current?.name&&<button className="link" onClick={async()=>{if(await ask("Restart deal?","These cards will be discarded. Saved players will stay.","Restart"))location.reload()}}>Restart</button>}
  </main>
}
createRoot(document.getElementById('root')!).render(<App/>)
