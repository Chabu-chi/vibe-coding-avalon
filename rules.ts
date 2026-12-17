export const options = ['Percival','Morgana','Mordred','Oberon'] as const
export type Role = typeof options[number] | 'Merlin' | 'Assassin' | 'Loyal Servant of Arthur' | 'Minion of Mordred'
export const good = (r:Role) => ['Merlin','Percival','Loyal Servant of Arthur'].includes(r)
export function setup(n:number, extra:Role[]){
  const evil = [2,2,3,3,3,4][n-5]
  const allies = n-evil
  const roles:Role[]=['Merlin','Assassin',...extra]
  const missing = allies-roles.filter(good).length
  const slots = n-roles.length-missing
  const issue = slots<0 ? 'Too many Evil roles. Remove one to continue.' :
    n===5 && extra.includes('Percival') && !extra.includes('Mordred') && !extra.includes('Morgana')
    ? 'With 5 players, Percival needs Morgana or Mordred.' : ''
  for(let i=0;i<missing;i++) roles.push('Loyal Servant of Arthur')
  for(let i=0;i<slots;i++) roles.push('Minion of Mordred')
  return {allies,evil,issue,roles}
}
export function shuffle<T>(values:T[]){
  const a=[...values]
  for(let i=a.length;i>1;i--){
    let x
    do { x=crypto.getRandomValues(new Uint32Array(1))[0] } while(x>=Math.floor(2**32/i)*i)
    const j=x%i
    ;[a[i-1],a[j]]=[a[j],a[i-1]]
  }
  return a
}
export type Player={name:string,role:Role}
export function visible(players:Player[], me:number){
  const role=players[me].role
  return players.filter(({role:r},i)=>{
    if(i===me)return false
    if(role==='Merlin')return !good(r)&&r!=='Mordred'
    if(role==='Percival')return r==='Merlin'||r==='Morgana'
    return !good(role)&&role!=='Oberon'&&!good(r)&&r!=='Oberon'
  }).map(p=>p.name)
}
