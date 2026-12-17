import {good,type Role} from './rules'
import heroes from './heroes.jpg'
import minion from './minion.jpg'

const tile:Record<Role,number>={
  Merlin:0,Percival:1,'Loyal Servant of Arthur':2,Assassin:4,Morgana:5,Mordred:6,Oberon:7,'Minion of Mordred':8
}
export default function Portrait({role,hint}:{role:Role,hint:string}){
  const i=tile[role]
  return <article className="portrait">
    <div className="art" aria-hidden="true" style={{backgroundImage:'url('+(i===8?minion:heroes)+')',backgroundSize:i===8?'100% 100%':'400% 200%',backgroundPosition:i===8?'center':(i%4)*100/3+'% '+(i<4?0:100)+'%'}}/>
    <b className={good(role)?'good':'evil'}>{good(role)?'Good':'Evil'}</b>
    <footer><strong>{role}</strong><p>{hint}</p></footer>
  </article>
}
