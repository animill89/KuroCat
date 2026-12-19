import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { KeyboardAndMouse3D, approach, clamp } from './keyboard3d'
import { NightLamp3D } from './nightLamp3d'
import { formatBubbleForVk } from './keyboardLayout'

const modifiers = {
  ShiftLeft:160, ShiftRight:161, ControlLeft:162, ControlRight:163,
  AltLeft:164, AltRight:165, MetaLeft:91, MetaRight:92
}

export function createDollKeyboard(scene, camera, canvas) {
  const desk = new KeyboardAndMouse3D(scene)
  desk.rebuildBoard('macbook','cat')
  desk.deskGroup.scale.setScalar(.79)
  desk.deskGroup.position.z = -.08
  const wood = new T.MeshStandardMaterial({color:0xbf9174,roughness:.76})
  const surface = new T.Mesh(new RoundedBoxGeometry(3.45,.095,1.25,3,.04),wood)
  surface.position.set(0,-.05,.99)
  surface.receiveShadow=true
  desk.deskGroup.add(surface)
  for(const side of [-1,1]){
    const support = new T.Mesh(new RoundedBoxGeometry(.105,.60,.82,2,.03),wood)
    support.position.set(side*1.49,-.395,.99)
    desk.deskGroup.add(support)
  }
  const lamp = new NightLamp3D(desk.deskGroup)
  lamp.root.position.x=-1.42
  lamp.setActive(true)
  const minimumPress = new Map()
  const held = new Map()
  const popups = []
  const hands = [-1,1].map(side=>({
    side, home:new T.Vector3(side*.48,.89,.55),
    rest:new T.Vector3(side*.25,-.494,.447).normalize(),
    target:new T.Vector3(), direction:new T.Vector3(), rotation:new T.Quaternion(),
    key:null, last:-Infinity
  }))
  let mouseUntil=0, buttons=0, lastFrame=0, turn=0
  const pointer = new T.Vector2()
  const ray = new T.Raycaster()

  function popup(key,label,time) {
    const node=document.createElement('span')
    node.className='key-bubble'
    node.textContent=label
    document.body.append(node)
    if(popups.length>=6) popups.shift().node.remove()
    popups.push({key,node,time,point:new T.Vector3()})
  }

  function strike(key,label,source,repeat=false) {
    const now=performance.now()
    const side=key.spec.id==='space'?turn:Number(desk.keyTopWorld(key.spec.id).x>0)
    const index=buttons?1:side
    if(!buttons) mouseUntil=0
    turn=1-index
    const hand=hands[index]
    if(repeat && now-hand.last<95)return
    hand.last=now
    hand.key=key.spec.id
    held.set(source,hand.key)
    minimumPress.set(hand.key,now+85)
    desk.setKeyDown(hand.key,true)
    if(!repeat)popup(hand.key,label,now)
  }
  function release(source) {
    const id=held.get(source)
    held.delete(source)
    for(const hand of hands){
      if(hand.key!==id)continue
      const previous=[...held.values()].reverse().find(k=>k!=='space' && Math.sign(desk.keyTopWorld(k).x)===hand.side)
      if(previous)hand.key=previous
    }
    if(id && !minimumPress.has(id) && ![...held.values()].includes(id))desk.setKeyDown(id,false)
  }
  window.addEventListener('keydown',e=>{
    if(!scene.visible || e.isComposing || e.target.closest?.('input,textarea,[contenteditable=true]'))return
    if(e.code==='Space' && e.target===document.body)e.preventDefault()
    const vk=modifiers[e.code] || e.keyCode
    const key=desk.resolveKey(vk)
    if(key)strike(key,formatBubbleForVk(vk,key.spec,desk.getLayoutId())||key.spec.label,e.code,e.repeat)
  })
  window.addEventListener('keyup',e=>release(e.code))
  function reset(){
    held.clear()
    minimumPress.clear()
    desk.releaseAllKeys()
    buttons=mouseUntil=0
    for(const {node} of popups)node.remove()
    popups.length=0
    for(const hand of hands)hand.key=null
  }
  window.addEventListener('blur',reset)
  scene.addEventListener('reset',reset)
  function move(e) {
    const rect=canvas.getBoundingClientRect()
    const x=(e.clientX-rect.left)/rect.width, y=(e.clientY-rect.top)/rect.height
    pointer.set(x*2-1,1-y*2)
    desk.setMouseNormalized(x,y)
    mouseUntil=performance.now()+650
  }
  canvas.addEventListener('pointermove',e=>{if(!e.buttons)move(e)})
  canvas.addEventListener('pointerdown',e=>{
    if(!scene.visible)return
    move(e)
    ray.setFromCamera(pointer,camera)
    if(lamp.hitTestRay(ray)){
      lamp.setState(true,!lamp.isLit())
      lamp.kickClickImpulse()
      return
    }
    const spec=desk.hitTestKey(ray)
    if(spec && e.button===0)strike(desk.getKeyById(spec.id),spec.bubble||spec.label,'pointer')
    else buttons=e.buttons
  })
  function endPointer(e){
    buttons=e.type==='pointercancel'?0:e.buttons
    release('pointer')
  }
  window.addEventListener('pointerup',endPointer)
  canvas.addEventListener('pointercancel',endPointer)
  canvas.addEventListener('wheel',e=>desk.pulseScrollWheel(e.deltaY),{passive:true})

  return function animate(model,t,wave) {
    const dt=clamp((t-lastFrame)/1000,0,.05)
    lastFrame=t
    const mouse=!!buttons || t<mouseUntil
    lamp.step(dt,false)
    for(const [id,until] of minimumPress){
      if(t<until)continue
      minimumPress.delete(id)
      if(![...held.values()].includes(id))desk.setKeyDown(id,false)
    }
    desk.update(dt,!!(buttons&1),!!(buttons&2),.55,0,mouse)
    const head=model.getObjectByName('Head')
    const rounded=head.userData.restPitch!==undefined
    let nod=0
    for(const hand of hands){
      const {side,target,direction,rotation}=hand
      const arm=model.getObjectByName(side===1?'LeftUpperArm':'RightUpperArm')
      const age=t-hand.last
      const pressing=hand.key && [...held.values()].includes(hand.key)
      const hit=pressing?1:clamp((200-age)/100,0,1)
      target.copy(hand.home)
      if(rounded)target.set(side*.36,.828,.58)
      if(mouse && side<0 && (!pressing||buttons)){
        desk.mouseTopWorld(target)
        target.y+=buttons ? .032 : .059
      }else if(hit && hand.key){
        direction.copy(target)
        desk.pawKeyTopWorld(hand.key,side,target)
        target.y+=.096
        target.lerp(direction,1-hit)
        if(rounded){
          const u=clamp(age/85,0,1)
          target.y+=.084*Math.sin(Math.PI*u)
        }
        nod=Math.max(nod,hit)
      }
      // Aim the shoulder at the reachable key and keep the fingers at their original size.
      arm.parent.updateWorldMatrix(true,false)
      direction.copy(arm.parent.worldToLocal(target)).sub(arm.position)
      const length=clamp(direction.length()/.712,.88,1.24)
      rotation.setFromUnitVectors(hand.rest,direction.normalize())
      if(side>0 && wave)rotation.premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),wave))
      const blend=approach(35,dt)
      arm.quaternion.slerp(rotation,blend)
      const forearm=arm.children.find(o=>o.isBone)
      direction.set(side*.2,-.24,.05).multiplyScalar(1+(length-1)*1.8)
      forearm.position.lerp(direction,forearm.userData.blendReach?blend:1)
    }
    head.rotation.x=T.MathUtils.lerp(head.rotation.x,(head.userData.restPitch??.045)+(rounded?.065:.12)*nod-(mouse?pointer.y*.09:0),approach(14,dt))
    head.rotation.y=T.MathUtils.lerp(head.rotation.y,mouse?pointer.x*.23:0,approach(8,dt))
    if(!popups.length)return
    const rect=canvas.getBoundingClientRect()
    for(let i=popups.length-1;i>=0;i--){
      const {node,key,time,point}=popups[i]
      const age=(t-time)/680
      if(age>=1){node.remove();popups.splice(i,1);continue}
      desk.keyTopWorld(key,point).project(camera)
      const x=rect.left+(point.x+1)*rect.width/2
      const y=rect.top+(1-point.y)*rect.height/2-28-64*age
      node.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-50%)'
      node.style.opacity=String(clamp((1-age)*3,0,1))
    }
  }
}
