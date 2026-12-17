export function ask(title:string,message:string,action:string){
  return new Promise<boolean>(resolve=>{
    const dialog=document.createElement('dialog')
    dialog.className='confirm'
    dialog.setAttribute('aria-labelledby','confirm-title')
    dialog.setAttribute('aria-describedby','confirm-message')
    dialog.innerHTML=`
      <svg aria-hidden="true" viewBox="0 0 48 52" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round">
        <path d="M24 3 44 10V23Q44 39 24 49Q4 39 4 23V10Z" fill="#ffd26a12"/>
        <path d="M24 15V27M24 34V35" stroke-width="4" stroke-linecap="round"/>
      </svg>
      <h2 id="confirm-title"></h2>
      <p id="confirm-message"></p>
      <form method="dialog">
        <button value="cancel" autofocus>Cancel</button>
        <button value="accept"></button>
      </form>`
    dialog.querySelector('h2')!.textContent=title
    dialog.querySelector('p')!.textContent=message
    dialog.querySelector('button[value=accept]')!.textContent=action
    const dismiss=()=>dialog.close('cancel')
    dialog.onclick=e=>{
      if(e.target!==dialog)return
      const box=dialog.getBoundingClientRect()
      if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)dismiss()
    }
    dialog.onclose=()=>{
      window.removeEventListener('blur',dismiss)
      document.removeEventListener('visibilitychange',dismiss)
      dialog.remove()
      resolve(dialog.returnValue==='accept')
    }
    document.body.append(dialog)
    dialog.showModal()
    window.addEventListener('blur',dismiss)
    document.addEventListener('visibilitychange',dismiss)
  })
}
