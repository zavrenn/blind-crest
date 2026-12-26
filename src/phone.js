import {validWheel,wheelControls,wheelView} from './wheel.js'
import './phone.css'

const sdk='/controller-plus/src/relay-host.mjs'
const relay='https://controller.plus'

export function phoneControls(game){
  const wheel=wheelControls(game)
  const button=document.createElement('button')
  button.id='phone'
  button.className='secondary'
  button.setAttribute('aria-haspopup','dialog')
  button.setAttribute('aria-live','polite')
  const dialog=document.createElement('dialog')
  dialog.id='pair'
  dialog.setAttribute('aria-labelledby','phone-title')
  dialog.innerHTML=`
    <small><span class="flag"></span>BLIND CREST / P1 PHONE</small>
    <h2 id="phone-title" role="status"></h2>
    <p></p>
    <img hidden alt="Scan to open the phone controller">
    <strong hidden></strong>
    <div class="actions">
      <button class="secondary"></button>
      <button></button>
    </div>`
  document.body.append(button,dialog)
  const $=s=>dialog.querySelector(s)
  const qr=$('img'),code=$('strong'),cancel=$('.secondary'),action=$('button:last-child')
  let room,seat,online=false,attempt=0,view,players
  function show(title,text,label){
    $('h2').textContent=title
    $('p').textContent=text
    action.hidden=!label
    action.textContent=label||''
    cancel.textContent=seat?'Close':'Cancel'
    qr.hidden=code.hidden=true
    qr.removeAttribute('src')
    code.textContent=''
  }
  function offline(){
    if(!online)return
    online=false
    button.removeAttribute('data-paired')
    wheel.release()
    game.pause()
  }
  function stop(){
    removeEventListener('beforeunload',stop)
    attempt++
    players?.close()
    players=null
    const old=room
    room=seat=null
    offline()
    old?.close()
    button.textContent='Phone controls'
    show('Phone controls','Connect to the Controller+ relay at controller.plus to share pairing details and controller input. Anyone with the code can take the phone seat. No app or account needed.','Connect')
  }
  function fail(reason){
    stop()
    if(!dialog.open)button.textContent='Phone offline'
    const busy=reason==='rate_limited'||reason==='room_limit'
    show('Phone offline',busy?'Room limit reached. Wait a minute before trying again.':
      'Could not connect to controller.plus. Check your network or continue with local controls.','Retry')
  }
  function invite(){
    button.textContent='Phone controls'
    show('Scan to ride','Scan this code with your phone camera. Choose “Join in your browser”, then Play or Skip.')
    if(room.qrSVG){
      qr.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(room.qrSVG)
      qr.hidden=false
    }
    if(room.joinCode){
      code.textContent='Enter code  '+room.joinCode
      code.hidden=false
    }
    if(!room.qrSVG)qr.onerror()
  }
  qr.onerror=()=>{
    qr.hidden=true
    if(!code.hidden)$('p').textContent='Open Controller+ on your phone and choose Enter Code.'
    else if(room&&!seat)fail()
  }
  function roster(all){
    const rider=seat?all.get(seat):all.values().next().value
    if(seat&&!rider)return fail()
    if(!all.online||rider&&!rider.connected){
      offline()
      button.textContent=all.online?'P1 phone lost':'Reconnecting…'
      show(button.textContent,'Return to the same phone tab to reconnect, or disconnect to pair again. Local controls still work.','Disconnect')
    }else if(!rider)invite()
    else if(!online){
      seat=rider.id
      online=true
      room.view(seat,view)
      button.dataset.paired=''
      button.textContent='P1 phone · Paired'
      show('P1 phone paired','Drag the wheel or enable tilt and tap Center. Slide up for more gas or brake. Use − and + for small corrections.','Disconnect')
      dialog.close()
    }
  }
  async function connect(){
    const id=++attempt
    button.textContent='Phone controls'
    show('Connecting…','Opening a private controller room at controller.plus.')
    try{
      const {createRoom,trackPlayers}=await import(/* @vite-ignore */sdk)
      if(id!==attempt)return
      const host=await createRoom({
        game:{id:'blind-crest',name:'Blind Crest'},maxPlayers:1,
        relay,peer:false,localControllers:false,inputFilter:validWheel
      })
      if(id!==attempt)return host.close()
      room=host
      // Firefox can close the socket before pagehide delivers the room's end command.
      addEventListener('beforeunload',stop)
      host.on('input',({playerId,input,recovered})=>{
        if(room!==host||!online||playerId!==seat)return
        // The SDK also emits a neutral frame as a connection goes away.
        if(!host.session.ready||!host.players.get(seat)?.connected)return
        if(!dialog.open&&document.hasFocus())wheel.input(input,recovered)
      })
      host.on('event',({playerId,event})=>{
        if(room===host&&playerId===seat&&event==='controller-leave')stop()
      })
      host.on('error',({code})=>{
        if(room===host&&code)fail(code)
      })
      host.session.on('disconnected',()=>{
        if(room===host&&!host.session.reconnect)fail()
      })
      players=trackPlayers(host,{changed:roster})
    }catch(error){
      if(id===attempt)fail(error.code)
    }
  }
  button.onclick=()=>{button.blur();dialog.showModal()}
  cancel.onclick=()=>dialog.close()
  dialog.onclose=()=>{if(!seat)stop()}
  action.onclick=()=>{
    if(room){stop();dialog.close()}
    else connect()
  }
  addEventListener('pagehide',stop)
  stop()
  return {
    get open(){return dialog.open},
    get controls(){return wheel.controls},
    update(mode,practice){
      wheel.update(mode,practice)
      view=wheelView(mode,practice)
      if(online)room.view(seat,view)
    }
  }
}
