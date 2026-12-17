import {Pool} from 'pg'
import {userInfo} from 'node:os'
import {resolve} from 'node:path'
import {loadEnv} from 'vite'

function names(server){
  const pool=new Pool({host:resolve('.local'),port:55438,user:userInfo().username,database:'avalon',ssl:false,connectionTimeoutMillis:1200,statement_timeout:2500})
  pool.on('error',()=>{})
  server.httpServer?.once('close',()=>pool.end())
  server.middlewares.use('/api/names',async(req,res)=>{
    res.setHeader('Content-Type','application/json')
    res.setHeader('Cache-Control','no-store')
    const reply=(status,data=[])=>{res.statusCode=status;res.end(JSON.stringify(data))}
    const host='127.0.0.1:'+req.socket.localPort
    if(req.headers.host!==host||req.headers['x-avalon']!=='1'||(req.headers.origin&&req.headers.origin!=='http://'+host))return reply(403)
    if(req.url!=='/'||!['GET','POST','DELETE'].includes(req.method))return reply(400)
    let name
    if(req.method!=='GET'){
      if(req.headers['content-type']!=='application/json')return reply(400)
      try{
        let raw=''
        req.setEncoding('utf8')
        for await(const chunk of req){raw+=chunk;if(raw.length>512)return reply(413)}
        const body=JSON.parse(raw)
        if(Object.keys(body).length!==1)return reply(400)
        if(req.method==='DELETE'&&body.all===true)name=null
        else {
          if(typeof body.name!=='string')return reply(400)
          name=body.name.trim().normalize()
          if(!name||name.length>24||/[\p{Cc}\p{Cs}]/u.test(name))return reply(400)
        }
      }catch{return reply(400)}
    }
    let client
    try{
      client=await pool.connect()
      await client.query('BEGIN')
      if(req.method!=='GET'){
        await client.query('LOCK TABLE recent_names IN SHARE ROW EXCLUSIVE MODE')
        if(req.method==='DELETE'&&name){
          await client.query('DELETE FROM recent_names WHERE name_key=$1',[name.toLowerCase()])
        }else if(name){
          await client.query('INSERT INTO recent_names(name_key,name) VALUES ($1,$2) ON CONFLICT(name_key) DO UPDATE SET name=excluded.name, seq=DEFAULT',[name.toLowerCase(),name])
          await client.query('DELETE FROM recent_names WHERE name_key IN (SELECT name_key FROM recent_names ORDER BY seq DESC OFFSET 20)')
        }else await client.query('DELETE FROM recent_names')
      }
      const result=await client.query('SELECT name FROM recent_names ORDER BY seq DESC LIMIT 20')
      await client.query('COMMIT')
      reply(200,result.rows.map(r=>r.name))
    }catch{
      await client?.query('ROLLBACK').catch(()=>{})
      reply(503)
    }finally{client?.release()}
  })
}
export default ({mode})=>{
  const port=Number(loadEnv(mode,process.cwd(),'AVALON_').AVALON_PORT||4173)
  const local={host:'127.0.0.1',strictPort:true,port,cors:false}
  return {plugins:[{name:'local-names',configureServer:names,configurePreviewServer:names}],
    server:{...local,fs:{deny:['.env','.env.*','**/.local/**','**/.git/**','*.{crt,pem}']},watch:{ignored:['**/.local/**']}},
    preview:local}
}
