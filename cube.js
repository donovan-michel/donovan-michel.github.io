const $ = selector => document.querySelector(selector);
const cube = $('#cube'), scene = $('.scene');
const rear = $('#rear');
// CSS coordinates: right, down, toward viewer.
const faces = {
  F:[2,1,'Front','#35ce92','rotateY(0deg)'],
  R:[0,1,'Right','#ff5048','rotateY(90deg)'],
  U:[1,-1,'Up','#ffe044','rotateX(90deg)'],
  L:[0,-1,'Left','#ff9433','rotateY(-90deg)'],
  D:[1,1,'Down','#fff','rotateX(-90deg)'],
  B:[2,-1,'Back','#488bff','rotateY(180deg)']
};
const keys = Object.keys(faces);
let stickers, historyStack, pitch, yaw, drag, animation;
const queue = [];

let scrambling=false;
function setScrambling(active){
  scrambling=active;
  $('#shuffle').disabled=active;
  for(const button of $('#moves').children) button.disabled=active;
}

function reset() {
  setScrambling(false);
  queue.length = 0;
  animation?.cancel();
  animation = null;
  historyStack = [];
  stickers = [];
  for (const face of keys) {
    const [axis,sign] = faces[face];
    for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++){
      const position = [i,j];
      position.splice(axis,0,sign);
      stickers.push({position,face,color:face,center:!i&&!j});
    }
  }
  render();
}

function scramble(){
  reset();
  let last;
  for(let i=0;i<24;i++){
    const options=keys.filter(k=>k!==last);
    last=options[Math.floor(Math.random()*options.length)];
    queue.push([last,Math.random()<.5?1:-1]);
  }
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){
    for(const move of queue) rotate(...move);
    queue.length=0;
    render();
    return;
  }
  setScrambling(true);
  updateScore();
  advance();
}

function rotate(key,direction){
  const [axis,sign] = faces[key];
  const a=(axis+1)%3, b=(axis+2)%3, d=sign*direction;
  for(const s of stickers){
    const p=s.position;
    if(p[axis]!==sign) continue;
    [p[a],p[b]]=[-d*p[b],d*p[a]];
    const [normal,n]=faces[s.face];
    if(normal===axis) continue;
    const next=normal===a?b:a, side=normal===a?n*d:-n*d;
    s.face=keys.find(k=>faces[k][0]===next && faces[k][1]===side);
  }
}

function render(){
  cube.replaceChildren();
  rear.replaceChildren();
  for(const s of stickers){
    const tile=document.createElement('div');
    tile.className='tile';
    tile.dataset.face=s.face;
    tile.style.background=faces[s.color][3];
    if(s.center) tile.textContent=s.face;
    const coords=s.position.map(v=>'calc(var(--unit) * '+v+')');
    tile.style.transform='translate3d('+coords.join(',')+') '+faces[s.face][4]+' translateZ(calc(var(--unit) / 2))';
    cube.append(tile);
    s.tile=tile;
    s.preview=tile.cloneNode(true);
    rear.append(s.preview);
  }
  updateScore();
}

function updateScore(){
  const solved=stickers.every(s=>s.face===s.color);
  $('#score').textContent=String(historyStack.length).padStart(2,'0');
  $('#status').textContent=scrambling?'Scrambling…':solved?'Solved':historyStack.length?'Playing':'Ready';
  $('#status').classList.toggle('solved',solved&&!scrambling);
  $('#undo').disabled=!historyStack.length;
}

function requestTurn(key,reverse=false){
  if(scrambling) return;
  queue.push([key,reverse?-1:1]);
  advance();
}
function advance(){
  if(animation || !queue.length) return;
  let [key,d]=queue.shift();
  if(key==='Z'){
    if(!historyStack.length) return advance();
    [key,d]=historyStack.pop();
    d=-d;
  } else if(!scrambling) historyStack.push([key,d]);
  const [axis,sign]=faces[key];
  const transform='rotate'+'XYZ'[axis]+'('+sign*d*90+'deg)';
  const timing={
    duration:matchMedia('(prefers-reduced-motion: reduce)').matches?0:scrambling?95:160,easing:scrambling?'linear':'ease-out'
  };
  function animateLayer(container,property){
    const layer=document.createElement('div');
    layer.className='layer';
    container.append(layer);
    for(const s of stickers) if(s.position[axis]===sign) layer.append(s[property]);
    return layer.animate([{transform:'none'},{transform}],timing);
  }
  animation=animateLayer(cube,'tile');
  animateLayer(rear,'preview');
  const current=animation;
  animation.onfinish=()=>{
    if(animation!==current) return;
    animation=null;
    rotate(key,d);
    if(scrambling&&!queue.length) setScrambling(false);
    render();
    advance();
  };
}

for(const key of keys){
  const button=document.createElement('button');
  button.innerHTML=key+'<em>'+faces[key][2]+'</em>';
  button.style.setProperty('--color',key==='D'?'#c5c7d0':faces[key][3]);
  button.onclick=e=>requestTurn(key,e.shiftKey);
  $('#moves').append(button);
}
document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||e.repeat) return;
  const key=e.key.toUpperCase();
  if(keys.includes(key)||key==='Z') requestTurn(key,e.shiftKey);
});
function view(x=-24,y=-34){
  pitch=x;
  yaw=y;
  const orientation='rotateX('+x+'deg) rotateY('+y+'deg)';
  cube.style.transform='perspective(1050px) '+orientation;
  // Reverse the viewing direction while keeping screen-up unchanged.
  rear.style.transform='perspective(320px) rotateY(180deg) '+orientation;
}
scene.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0||e.target.closest('button')) return;
  scene.setPointerCapture(e.pointerId);
  drag={x:e.clientX,y:e.clientY,pitch,yaw,face:e.target.dataset.face};
};
scene.onpointermove=e=>{
  if(!drag||!e.isPrimary) return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(Math.hypot(dx,dy)>5) drag.moved=true;
  if(drag.moved) view(drag.pitch-dy*.55,drag.yaw+dx*.55);
};
scene.onpointerup=e=>{
  if(!drag||!e.isPrimary) return;
  if(!drag.moved&&drag.face) requestTurn(drag.face,e.shiftKey);
  drag=null;
};
scene.onlostpointercapture=()=>drag=null;
$('#undo').onclick=()=>requestTurn('Z');
$('#shuffle').onclick=scramble;
$('#reset').onclick=()=>{reset();view()};
view();
reset();
