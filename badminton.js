(() => {
  const get = id => document.getElementById(id);
  const arena = get('arena'), aim = get('aim'), serve = get('hit');
  const set = (id, name, value) => get(id).setAttribute(name, value);
  const move = (id,x,y,angle=0,size=1) =>
    set(id,'transform',`translate(${x} ${y}) rotate(${angle}) scale(${size})`);
  const mix = (a,b,t) => a+(b-a)*t;
  let phase='idle', rally=0, best=0, start, duration, frame;
  let far=270, near=270, previous, contact;
  const opening=.76;
  const progress = now => Math.max(0,Math.min(1,(now-start)/duration));

  function incoming(now){
    previous=near;
    near=rally ? 135+Math.random()*270 : 270;
    phase='incoming';
    start=now;
    duration=Math.max(1020,1900-rally*65);
    move('target',near,254);
    get('target').style.visibility='visible';
    draw(now);
  }

  function flight(t){
    // Depth increases toward the player. The shuttle drops into the ring.
    const z=Math.min(1,t/.88);
    return {
      x:mix(far,near,z*z),
      y:79+175*z*z-225*z*(1-z)+Math.max(0,t-.88)*680,
      size:.55+.75*z,
      ground:142+193*z*z
    };
  }

  function draw(now){
    const t=progress(now);
    let point;
    if(phase==='incoming'){
      const ready=t>=opening;
      point=flight(t);
      const hand=mix(previous,near,Math.min(1,t*2));
      move('player',hand+58-45*t,281-21*t,-30+12*t);
      set('ring','r',48+Math.max(0,opening-t)*56);
      set('ring','stroke',ready?'#72ff81':'#ffe044');
      get('cue').textContent=ready?'HIT!':'Watch the ring';
      if(t===1) return end('Too late!');
    } else {
      const z=1-(1-t)**2;
      point={
        x:mix(contact.x,far,z),
        y:mix(contact.y,79,z)-340*z*(1-z),
        size:mix(contact.size,.55,z),
        ground:mix(contact.ground,142,z)
      };
      const opponent=mix(previous,far,Math.min(1,t*1.6));
      move('opponent',opponent,79,-22,.43);
      set('farShadow','cx',opponent+22);
      move('player',contact.x+58*t,mix(contact.y,281,t),-18-36*Math.sin(Math.PI*t));
      if(t===1) return incoming(now);
    }
    const angle=phase==='incoming' ? (near-far)*.16 : 165+(far-contact.x)*.12;
    move('shuttle',point.x,point.y,angle,point.size);
    set('shadow','cx',point.x);
    set('shadow','cy',point.ground);
    set('shadow','rx',12*point.size);
    frame=requestAnimationFrame(draw);
  }

  function end(message){
    phase='idle';
    get('cue').textContent=message;
    get('feedback').textContent='Rally ended at '+rally+'. Aim when you see HIT!';
    aim.hidden=true;
    serve.hidden=false;
    serve.textContent='Retry';
    serve.focus({preventScroll:true});
  }

  function hit(side){
    if(phase!=='incoming') return;
    const now=performance.now(), t=progress(now);
    cancelAnimationFrame(frame);
    if(t<opening) return end('Too early!');
    if(t>=1) return end('Too late!');
    contact=flight(t);
    previous=far;
    far=270+side*94;
    phase='returning';
    duration=850;
    start=now;
    get('target').style.visibility='hidden';
    get('cue').textContent=Math.abs(t-.88)<.045?'Perfect!':'Nice return!';
    get('rally').value=++rally;
    get('best').value=best=Math.max(rally,best);
    draw(now);
  }

  function begin(){
    near=far=270;
    move('opponent',far,79,-22,.43);
    set('farShadow','cx',292);
    get('rally').value=rally=0;
    serve.hidden=true;
    aim.hidden=false;
    get('feedback').textContent='On HIT! tap either side or use the arrow keys.';
    aim.firstElementChild.focus({preventScroll:true});
    incoming(performance.now());
  }

  serve.onclick=begin;
  aim.firstElementChild.onclick=()=>hit(-1);
  aim.lastElementChild.onclick=()=>hit(1);
  arena.onclick=e=>{
    const rect=arena.getBoundingClientRect();
    if(phase==='idle') begin();
    else hit(e.clientX<rect.left+rect.width/2?-1:1);
  };
  document.addEventListener('keydown',e=>{
    if(phase==='idle'||e.altKey||e.ctrlKey||e.metaKey||e.repeat) return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();
      hit(e.key==='ArrowLeft'?-1:1);
    }
  });
})();
