import {stick} from './controls.js'

// Binary frames are range checked by the SDK. Require the same for JSON.
export function validWheel({input}){
  const {axes,buttons}=input??{}
  return Array.isArray(axes)&&axes.length===4&&axes.every(x=>Number.isFinite(x)&&Math.abs(x)<=1)
    &&Array.isArray(buttons)&&buttons.length===16&&buttons.every(x=>Number.isFinite(x)&&x>=0&&x<=1)
}

export function wheelView(mode,practice){
  const main={ready:'START',countdown:'CANCEL',play:'PAUSE',paused:'RESUME',end:practice?'RETRY':'AGAIN'}
  const riding=mode==='play'||mode==='countdown'
  return {
    kind:'gamepad',title:'Blind Crest',playerLabel:'P1 PHONE',playerColor:'#e0ff34',
    modes:['wheel'],motion:'steering',
    faceLabels:{
      'face.south':main[mode],'face.east':'HUD',
      'face.west':practice?'RETRY':riding?'RESTART':'PRACTICE','face.north':'RESET'
    },
    instruments:{lcd:['BLIND CREST P1 PHONE',practice?'BEND PRACTICE':'ROAD RACE','- / +  FINE STEER']}
  }
}

// The SDK sends a full snapshot, including when just one thumb lifts.
export function wheelControls(game){
  let mode,practice,previous=[]
  const wheel={
    controls:null,
    update(state,bend){
      mode=state
      practice=bend
      if(mode!=='play'&&mode!=='countdown')wheel.controls=null
    },
    release(){
      // Keep button edges across a gap. A held button may be repeated,
      // but the first packet after a host reconnect can also be a new tap.
      wheel.controls=null
    },
    input({axes,buttons},recovered=false){
      // Advance under the old input, including taps between display frames.
      game.advance(performance.now())
      // A recovered snapshot restores held controls after a stale release.
      const pressed=i=>!recovered&&buttons[i]>.5&&!(previous[i]>.5)
      const drive=pressed(0)||pressed(9)
      const bend=pressed(2),reset=pressed(3),hud=pressed(1)||pressed(8)
      previous=buttons
      if(hud)game.toggleHUD()
      if(reset)game.reset()
      else if(bend){
        if(mode==='countdown'||mode==='play'&&!practice){
          const retry=practice
          game.reset()
          if(retry)game.practiceBend()
          else game.launch()
        }else game.practiceBend()
      }else if(drive){
        if(mode==='play'||mode==='countdown')game.pause()
        else game.launch()
      }
      if(mode==='play'||mode==='countdown'){
        const fine=Number(buttons[5]>.5)-Number(buttons[4]>.5)
        wheel.controls={gas:buttons[7],brake:buttons[6],steer:.3*fine||stick(axes[0])}
      }
    }
  }
  return wheel
}
