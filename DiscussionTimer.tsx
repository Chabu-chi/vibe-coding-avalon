import {useEffect,useState} from 'react'

const pad=(value:number)=>String(value).padStart(2,'0')

export default function DiscussionTimer({visible}:{visible:boolean}){
  const [minutes,setMinutes]=useState('3')
  const [seconds,setSeconds]=useState('00')
  const [deadline,setDeadline]=useState<number|null>(null)
  const [remaining,setRemaining]=useState<number|null>(null)
  const duration=(Number(minutes)*60+Number(seconds))*1000
  const running=deadline!==null
  const expired=remaining===0
  const display=Math.ceil((remaining??duration)/1000)
  useEffect(()=>{
    if(deadline===null)return
    function tick(){
      const left=Math.max(0,deadline!-Date.now())
      setRemaining(left)
      if(!left)setDeadline(null)
    }
    tick()
    const timer=window.setInterval(tick,200)
    document.addEventListener('visibilitychange',tick)
    return ()=>{
      clearInterval(timer)
      document.removeEventListener('visibilitychange',tick)
    }
  },[deadline])
  function toggle(){
    if(deadline!==null){
      setRemaining(Math.max(0,deadline-Date.now()))
      setDeadline(null)
    }else{
      const ms=remaining||duration
      setRemaining(ms)
      setDeadline(Date.now()+ms)
    }
  }
  return <div hidden={!visible} className="timer"><details>
    <summary>Discussion timer <time aria-live="off">{pad(Math.floor(display/60))}:{pad(display%60)}</time></summary>
    <div className="clock">
      <label>Minutes<input type="text" inputMode="numeric" maxLength={2} disabled={remaining!==null} value={minutes}
        onChange={e=>setMinutes(e.target.value.replace(/\D/g,''))}/></label>
      <label>Seconds<input type="text" inputMode="numeric" maxLength={2} disabled={remaining!==null} value={seconds}
        onChange={e=>setSeconds(e.target.value.replace(/\D/g,''))}/></label>
      <button disabled={!duration||Number(seconds)>59} onClick={toggle}>{running?'Pause':remaining?'Resume':'Start'}</button>
      <button onClick={()=>{setDeadline(null);setRemaining(null)}}>Reset</button>
    </div>
    {Number(seconds)>59&&<small>Enter seconds from 0 to 59.</small>}
  </details>
    <div role="status">{expired?'Time’s up!':''}</div>
  </div>
}
