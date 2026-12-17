import {step,initial} from "./game.ts"
import {good} from "./rules.ts"

import assert from 'node:assert/strict'
import {setup,shuffle,visible,options} from './rules.ts'
import {chromium} from 'playwright'
let passed=0
for(let n=5;n<=10;n++)for(let mask=0;mask<16;mask++){
  const selected=options.filter((_,i)=>mask&(1<<i))
  const {roles,issue}=setup(n,selected)
  const evil=[2,2,3,3,3,4][n-5]
  const invalid=selected.filter(x=>x!=='Percival').length>=evil ||
    (n===5 && !!(mask&1) && !(mask&6))
  assert.equal(!!issue,invalid)
  if(invalid)continue
  const deck=shuffle(roles)
  assert.equal(deck.length,n)
  assert.deepEqual([...deck].sort(),[...roles].sort())
  assert.equal(deck.filter(x=>/^(Merlin|Percival|Loyal)/.test(x)).length,n-evil)
  const players=deck.map((role,i)=>({role,name:String(i)}))
  const team=['Assassin','Mordred','Morgana','Minion of Mordred']
  players.forEach(({role},i)=>{
    const allowed=role==='Merlin'?['Oberon','Assassin','Morgana','Minion of Mordred']:
      role==='Percival'?['Merlin','Morgana']:team.includes(role)?team:[]
    assert.deepEqual(visible(players,i),players.filter((p,j)=>i!==j&&allowed.includes(p.role)).map(p=>p.name))
  })
  passed++
}
console.log('Valid setups',passed,'invalid',96-passed)
checkGame()
const browser=await chromium.launch({channel:'chrome'})
try{
  const art=new Map()
  for(const [width,height,n] of [[1440,900,5],[320,568,5],[320,568,10],[390,844,10],[430,900,6],[375,667,7],[360,740,8],[390,844,9]]){
    const page=await browser.newPage({viewport:{width,height},isMobile:width<500,hasTouch:width<500})
    page.setDefaultTimeout(3000)
    const click=t=>page.getByRole('button',{name:t,exact:true})[width<500?'tap':'click']()
    const absent=async t=>assert.equal(await page.getByText(t,{exact:true}).count(),0)
    const fits=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await page.route("**/api/names",route=>route.abort())
    await page.goto('http://127.0.0.1:4173/')
    const minus=page.getByRole('button',{name:'Decrease players'})
    const plus=page.getByRole('button',{name:'Increase players'})
    assert(await minus.isDisabled())
    for(const button of [minus,plus]){
      const rect=await button.boundingBox()
      assert(rect.width>=44&&rect.height>=44)
    }
    if(width>500){
      await plus.press('Enter')
      assert.equal(await page.locator('output').innerText(),'6')
      await minus.press('Space')
    }
    for(let i=5;i<n;i++)await click('Increase players')
    assert.equal(await page.locator('output').innerText(),String(n))
    assert.equal(await plus.isDisabled(),n===10)
    const script=await page.locator('script[src]').getAttribute('src')
    const {readFileSync}=await import('node:fs')
    assert.deepEqual(await (await page.request.get('http://127.0.0.1:4173'+script)).body(),readFileSync('dist'+script))
    console.log(script)
    const action=name=>page.getByRole('button',{name,exact:true})
    const checkGuide=async()=>{
      const link=action('Role Guide')
      const rect=await link.boundingBox()
      assert(rect.width>=44&&rect.height>=44)
      const selection=await page.locator('.role-link span').innerText()
      if(width>500)await link.press('Enter')
      else await link.tap()
      await page.getByRole('heading',{name:'Role Guide'}).waitFor()
      await fits()
      const roles=['Merlin','Percival','Loyal Servant of Arthur','Assassin','Morgana','Mordred','Oberon','Minion of Mordred']
      const cards=page.getByRole('article')
      assert.equal(await cards.count(),8)
      assert.equal(await page.locator('.guide .art').count(),8)
      assert.equal(await page.locator('input,.info,.seat,.portrait,.deck').count(),0)
      for(const role of roles){
        const card=page.getByRole('article',{name:role,exact:true})
        assert.equal(await card.locator('small').innerText().then(s=>s.toLowerCase()),good(role)?'good':'evil')
        assert((await card.locator('p').textContent()).length>15)
      }
      await cards.last().scrollIntoViewIfNeeded()
      if(width>500)await page.keyboard.press('Escape')
      else await click('‹ Back')
      assert.equal(await page.locator('output').innerText(),String(n))
      assert.equal(await page.locator('.role-link span').innerText(),selection)
    }
    await checkGuide()
    await click('Special Roles')
    await fits()
    assert.equal(await action('Court Intrigue').isDisabled(),n<7)
    assert.equal(await page.locator('label .art').count(),4)
    if(n===5){
      await page.getByLabel('Percival',{exact:true}).check()
      assert(await action('Confirm').isDisabled())
      await page.getByLabel('Morgana',{exact:true}).check()
      assert(await action('Confirm').isEnabled())
    }
    if(n===7||n===10){
      await click('Court Intrigue')
      assert.deepEqual(await page.locator('input:checked').evaluateAll(xs=>xs.map(x=>x.ariaLabel)),['Percival','Morgana','Mordred'])
      await click('Confirm')
      assert.equal(await page.locator('output').innerText(),String(n))
      if(n===7){
        await click('Decrease players')
        assert(await action('Shuffle & Deal').isDisabled())
        await click('Increase players')
      }
      await click('Special Roles')
      await page.getByLabel('Oberon',{exact:true}).check()
      assert.equal(await action('Confirm').isDisabled(),n===7)
      await click('‹ Back')
      assert.equal(await page.locator('.role-link span').innerText(),'Percival, Morgana, Mordred')
      await checkGuide()
      await click('Special Roles')
      if(n===10)await page.getByLabel('Oberon',{exact:true}).check()
      else for(const r of options.slice(0,3))await page.getByLabel(r,{exact:true}).uncheck()
      await click('Confirm')
    }else await click('‹ Back')
    assert(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight))
    await fits()
    await click('Shuffle & Deal')
    await absent('Role Guide')
    const players=Array(n)
    for(let i=0;i<n;i++){
      await absent('Start game')
      await fits()
      assert.equal(await page.locator('.portrait').count(),0)
      assert.equal(await page.locator('.back svg').count(),n-i)
      assert.equal(await page.locator('.deck button:enabled').count(),n-i)
      await click('Card '+(n-i))
      const input=page.getByRole('textbox')
      if(i===1){
        await input.fill('คน0')
        assert(await page.getByText('Reveal my role').isDisabled())
      }
      await input.fill('คน'+i)
      await click('Reveal my role')
      const role=await page.locator('strong').innerText()
      const portrait=page.locator('.portrait')
      assert(await portrait.isVisible())
      art.set(role,await page.locator(".art").getAttribute("style"))
      if(process.env.SHOW_BOARD&&width===390&&n===10&&role==="Merlin")await page.screenshot({path:"reveal.png"})
      assert(setup(n,n===10?options:[]).roles.includes(role))
      await fits()
      const info=page.locator('.info div')
      players[n-i-1]={role,name:'#'+(n-i),seen:await info.count()?await info.innerText():''}
      if(i===0){
        await page.evaluate(()=>window.dispatchEvent(new Event('blur')))
        assert.equal(await portrait.count(),0)
        await absent(role)
        await click('Show again')
      }
      await absent('Start game')
      const close=i===n-1?'Hide card':'Hide and pass'
      const rect=await page.getByRole('button',{name:close,exact:true}).boundingBox()
      assert(rect.y>=0 && rect.y+rect.height<=height && rect.height>=48)
      await click(close)
      assert.equal(await portrait.count(),0)
      await absent(role)
      assert.equal(await page.locator('section strong,.info').count(),0)
    }
    players.forEach((p,i)=>{
      const labels=players.map((q,j)=>({...q,name:q.name+(j>i?' คน'+(n-j-1):'')}))
      assert.equal(p.seen,visible(labels,i).join(' · '))
    })
    assert.equal(await page.locator('li').count(),n)
    assert.deepEqual(await page.locator('.seat span').allTextContents(),Array.from({length:n},(_,i)=>'คน'+i))
    assert.equal(await page.locator('.seat .avatar').count(),n)
    assert.equal(await page.locator('.leader,.portrait,.info').count(),0)
    assert.equal(await page.locator('.special').count(),Number(n>=7))
    assert.equal((await page.locator('.quests strong').allTextContents()).join(''),['23233','23434','23344','34455','34455','34455'][n-5])
    await click('Start game')
    await page.locator('.leader').waitFor()
    assert.equal(await page.locator('.leader').count(),1)
    assert.equal(await page.locator('.leader .insignia svg').count(),1)
    if(width===320&&n===5){
      await page.locator('.seat').first().tap()
      const captain=await page.locator('.captain').innerText()
      for(const cancel of ['backdrop','Escape','Cancel']){
        await click('New game')
        const dialog=page.getByRole('dialog')
        await dialog.waitFor()
        assert(await dialog.locator('[value=cancel]').evaluate(el=>el===document.activeElement))
        await fits()
        if(cancel==='backdrop')await page.touchscreen.tap(5,5)
        else if(cancel==='Escape')await page.keyboard.press('Escape')
        else await click('Cancel')
        await dialog.waitFor({state:'detached'})
        assert.equal(await page.locator('.selected').count(),1)
        assert.equal(await page.locator('.captain').innerText(),captain)
      }
      await page.locator('.seat').first().tap()
      const timer=page.locator('.timer')
      await timer.locator('summary').tap()
      await page.getByLabel('Minutes').fill('0')
      await page.getByLabel('Seconds').fill('2')
      await fits()
      await click('Start')
      await click('Pause')
      const paused=await timer.locator('time').innerText()
      await page.waitForTimeout(1100)
      assert.equal(await timer.locator('time').innerText(),paused)
      await click('Resume')
      await timer.locator('summary').tap()
      await timer.getByText('Time’s up!').waitFor({timeout:4000})
      assert.equal(await timer.locator('time').innerText(),'00:00')
      assert(await page.locator('.submit').isDisabled())
      await timer.locator('summary').tap()
      await click('Reset')
      assert.equal(await timer.locator('time').innerText(),'00:02')
      await timer.locator('summary').tap()
    }
    assert.equal(await page.locator('.seat').count(),n)
    await fits()
    assert(await page.evaluate(()=>{
      const boxes=[...document.querySelectorAll('.seat,.felt')].map(el=>el.getBoundingClientRect())
      return boxes.every((a,i)=>boxes.slice(i+1).every(b=>a.right<=b.left||a.left>=b.right||a.top>=b.bottom||a.bottom<=b.top))
    }))
    if(process.env.SHOW_BOARD && (width===390&&n===10||width===320&&n===5))await page.screenshot({path:'board-'+n+'.png',animations:'disabled'})
    if(width<500 && n<=6)await playPhone(page,n,players,click)
    const saved=()=>page.evaluate(()=>({...localStorage}))
    assert.deepEqual(await saved(),{'avalon.recentNames':JSON.stringify(Array.from({length:n},(_,i)=>'คน'+(n-1-i)))})
    if(width===320&&n===5){
      await click('New game')
      await page.locator("dialog button[value=accept]").tap()
      await click('Shuffle & Deal')
      await click('Card 1')
      await click('คน0')
      assert(await page.locator('.portrait').isVisible())
    }
    await page.reload()
    await page.getByText('Number of players').waitFor()
    assert(!(await page.locator('body').innerText()).includes('คน0'))
    assert.equal(await page.locator('.portrait,.arena,.results').count(),0)
    if(width===320&&n===5){
      await click('Shuffle & Deal')
      await click('Card 1')
      await click('คน0')
      await click('Hide and pass')
      await click('Card 2')
      await absent('คน0')
      await page.getByRole('textbox').fill('  Robin  ')
      await click('Reveal my role')
      await click('Hide and pass')
      await click('Card 3')
      await page.getByRole('textbox').fill(' rObIn ')
      assert(await page.getByText('Reveal my role').isDisabled())
      await page.reload()
      await click('Shuffle & Deal')
      await click('Card 5')
      await page.getByRole('textbox').fill('ROBIN')
      await click('Reveal my role')
      assert.deepEqual(JSON.parse((await saved())['avalon.recentNames']),['ROBIN','คน0','คน4','คน3','คน2','คน1'])
      await page.reload()
      await click('Manage Players')
      await click('Clear browser backup')
      await click("Clear")
      await page.getByText('No saved players yet.').waitFor()
      assert.deepEqual(await saved(),{})
      await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked')}}))
      await page.reload()
      await click('Shuffle & Deal')
      await click('Card 1')
      await page.getByRole('textbox').fill('Robin')
      await click('Reveal my role')
      assert(await page.locator('.portrait').isVisible())
    }
    console.log(width,height,'passed')
  }
  assert.equal(art.size,8)
  assert.equal(new Set(art.values()).size,8)
}finally{await browser.close()}

function checkGame(){
  const roles=['Merlin','Assassin','Mordred','Morgana','Percival','Loyal Servant of Arthur','Loyal Servant of Arthur']
  const act=(s,type,id=0)=>step(s,{type,id,yes:!!id},roles)
  const team={...initial,phase:'team',leader:6}
  assert.equal(act(team,'submit'),team)
  const pick=act(act(team,'seat',6),'seat',1)
  assert.equal(act(pick,'seat',2),pick)
  const rejected={...pick,phase:'votes',votes:Array(7).fill(false),rejects:4}
  assert.equal(act(rejected,'next').leader,0)
  const accept=act({...rejected,phase:'vote',votes:[true,true,true,true,false,false]},'vote')
  assert.equal(accept.rejects,0)
  const mission=act(accept,'next')
  const ally=act(mission,'mission')
  assert.equal(act(ally,'mission'),ally)
  assert.equal(act(act(ally,'mission',1),'next').leader,0)
  const fourth={...mission,history:[true,false,false],team:[1,2,4,5]}
  const play=(s,cards)=>cards.reduce((g,c)=>act(g,'mission',c),s)
  assert.equal(play(fourth,[0,1,1,1]).history[3],true)
  assert.equal(play(fourth,[0,0,1,1]).outcome,'failed')
  const assassination=act({...mission,phase:'result',history:[true,true,true]},'next')
  assert.equal(act(assassination,'target',1),assassination)
  assert.equal(act(assassination,'target',0).outcome,'hit')
  assert.equal(act(assassination,'target',4).outcome,'miss')
}

async function playPhone(page,n,players,click){
  const bySeat=players.slice().reverse()
  const button=t=>page.getByRole('button',{name:t,exact:true})
  const leader=()=>page.locator('.leader span').innerText()
  const hidden=async()=>assert.equal(await page.locator('.portrait,.results,.info,.arena,.alt').count(),0)
  const vote=async(size,tie)=>{
    assert(await page.locator('.submit').isDisabled())
    for(let j=0;j<size;j++)await page.locator('.seat').nth(j).tap()
    assert.equal(await page.locator('.selected').count(),size)
    await click('Propose team '+size+'/'+size)
    for(let i=0;i<n;i++){
      await hidden()
      assert((await page.locator('strong').innerText()).endsWith('คน'+i))
      await click('I’m ready')
      assert.equal(await page.locator('.results').count(),0)
      await click(tie&&i>=n/2?'Reject':'Approve')
    }
    assert.equal(await page.locator('.results>div').count(),n)
  }
  if(n===6){
    for(let i=0;i<5;i++){
      const previous=await leader()
      await vote(2,true)
      if(i!==4){
        await click('Next leader')
        assert.equal(await page.locator('.leader .insignia svg').count(),1)
        assert.equal(await leader(),'คน'+((Number(previous.slice(-1))+1)%n))
      }
    }
    await page.getByText('Evil wins').waitFor()
    assert.equal(await page.locator('.submit').count(),0)
    return
  }
  for(const size of [2,3,2]){
    await vote(size,false)
    await click('Play quest cards')
    for(let j=0;j<size;j++){
      await hidden()
      assert((await page.locator('strong').innerText()).endsWith('คน'+j))
      await click('I’m ready')
      assert.equal(await button('Fail').count(),Number(!good(bySeat[j].role)))
      await click('Success')
    }
    assert.equal(await page.locator('.info').innerText(),'Quest '+(await page.locator('.quests strong').filter({hasText:'✓'}).count())+' Success · Success '+size+' · Fail 0')
    await click(await button('Next quest').count()?'Next quest':'Assassination')
  }
  await hidden()
  await click('I’m ready')
  const merlin=bySeat.findIndex(p=>p.role==='Merlin')
  await click('คน'+merlin)
  await click("Confirm")
  await page.getByText('Evil wins').waitFor()
  await click('Reveal roles')
  await page.getByText('คน'+merlin+' · Merlin').waitFor()
  await click('New game')
  await page.keyboard.press("Escape")
  await click("New game")
  await click("Cancel")
  await page.getByText('Evil wins').waitFor()
}
