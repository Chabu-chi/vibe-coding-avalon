import {good,type Role} from './rules.ts'

export const sizesFor=(n:number)=>[[2,3,2,3,3],[2,3,4,3,4],[2,3,3,4,4],[3,4,4,5,5]][Math.min(n-5,3)]
type Phase='ready'|'team'|'vote'|'votes'|'mission'|'result'|'assassin'|'end'
type Outcome='rejected'|'failed'|'hit'|'miss'
export type Game={
  phase:Phase, leader:number, team:number[], votes:boolean[], rejects:number,
  history:boolean[], played:number, fails:number, outcome?:Outcome, target?:number
}
export const initial:Game={phase:'ready',leader:-1,team:[],votes:[],rejects:0,history:[],played:0,fails:0}
export type Action={type:'start'|'seat'|'target',id:number}|{type:'submit'|'next'}|{type:'vote'|'mission',yes:boolean}
export function approved(votes:boolean[]){return votes.filter(Boolean).length>votes.length/2}
export function step(s:Game,a:Action,roles:Role[]):Game{
  const n=roles.length
  const q=s.history.length
  const size=sizesFor(n)[q]
  const valid=(i:number)=>Number.isInteger(i)&&i>=0&&i<n
  const rotate=():Game=>({...initial,phase:'team',leader:(s.leader+1)%n,history:s.history,rejects:s.rejects})
  switch(a.type){
    case 'start':return s.phase==='ready'&&valid(a.id)?{...s,phase:'team',leader:a.id}:s
    case 'seat':{
      if(s.phase!=='team'||!valid(a.id))return s
      if(s.team.includes(a.id))return {...s,team:s.team.filter(i=>i!==a.id)}
      return s.team.length<size?{...s,team:[...s.team,a.id].sort((x,y)=>x-y)}:s
    }
    case 'submit':return s.phase==='team'&&s.team.length===size?{...s,phase:'vote'}:s
    case 'vote':{
      if(s.phase!=='vote')return s
      const votes=[...s.votes,a.yes]
      if(votes.length<n)return {...s,votes}
      const rejects=approved(votes)?0:s.rejects+1
      if(rejects===5)return {...s,votes,rejects,phase:'end',outcome:'rejected'}
      return {...s,votes,rejects,phase:'votes'}
    }
    case 'mission':{
      if(s.phase!=='mission'||(!a.yes&&good(roles[s.team[s.played]])))return s
      const played=s.played+1
      const fails=s.fails+Number(!a.yes)
      if(played<size)return {...s,played,fails}
      const history=[...s.history,fails<(q===3&&n>=7?2:1)]
      if(history.filter(x=>!x).length===3)return {...s,played,fails,history,phase:'end',outcome:'failed'}
      return {...s,played,fails,history,phase:'result'}
    }
    case 'next':
      if(s.phase==='votes')return approved(s.votes)?{...s,phase:'mission'}:rotate()
      if(s.phase==='result')return s.history.filter(Boolean).length===3?{...s,phase:'assassin'}:rotate()
      return s
    case 'target':
      if(s.phase!=='assassin'||!valid(a.id)||!good(roles[a.id]))return s
      return {...s,phase:'end',target:a.id,outcome:roles[a.id]==='Merlin'?'hit':'miss'}
  }
}
