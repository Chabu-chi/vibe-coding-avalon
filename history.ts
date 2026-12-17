let queue=Promise.resolve()
export function namesRequest(method:'GET'|'POST'|'DELETE',name?:string){
  const task=queue.then(async()=>{
    const response=await fetch('/api/names',{method,headers:{'X-Avalon':'1','Content-Type':'application/json'},
      body:method==='GET'?undefined:JSON.stringify(name===undefined?{all:true}:{name}),signal:AbortSignal.timeout(4000),keepalive:true})
    if(!response.ok)throw Error('Local database unavailable')
    return await response.json() as string[]
  })
  queue=task.then(()=>{},()=>{})
  return task
}
