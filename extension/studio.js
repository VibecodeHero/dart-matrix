'use strict';
const $=id=>document.getElementById(id);
const integrated=!!globalThis.chrome?.runtime?.id;
const screens=[$('left'),$('right')];
const rules={}, gifs={}, prefs={};
let scores=[501,501], animation=null, link=null, busy=false, pending=null;
let listening=false, source=null, route='', last=null, seen=0;

function note(s='') { $('message').hidden=!s; $('message').textContent=s; }
function draw(canvas,pixels) {
  const ctx=canvas.getContext('2d'), size=canvas.width/16;
  ctx.clearRect(0,0,canvas.width,canvas.height);
  for(let i=0;i<256;i++){
    const c=pixels[i], x=(i%16+.5)*size,y=(Math.floor(i/16)+.5)*size;
    ctx.fillStyle=c==='000000'?'#1b2641':'#'+c;
    ctx.beginPath();ctx.arc(x,y,size*.365,0,2*Math.PI);ctx.fill();
    if(c!=='000000' && size>10) {
      const g=ctx.createRadialGradient(x,y,0,x,y,size*1.06);
      g.addColorStop(0,'#'+c+'77');g.addColorStop(1,'#'+c+'00');
      ctx.fillStyle=g;ctx.fillRect(x-size,y-size,2*size,2*size);
    }
  }
}
function display(fx,elapsed) {
  const pair=scores.map((n,i)=>Art.render(n,i,fx,elapsed,fx==='custom'?gifs[animation.key]:null));
  screens.forEach((canvas,i)=>{draw(canvas,pair[i]);canvas.setAttribute('aria-label','Player '+(i+1)+' • '+scores[i]);});
  if(link) {
    pending=pair;
    pump();
  }
}
async function pump(){
  if(busy || !link) return;
  busy=true;
  let failure;
  try {
    while(pending && link) {
      const pair=pending;
      pending=null;
      await link.frame(pair);
    }
  } catch(e){failure=e;}
  finally{busy=false;}
  if(failure && link) await disconnect(failure.message);
}
function play(key) {
  clearTimeout(play.timer);
  if(animation) rules[animation.key].row.classList.remove('playing');
  const fx=prefs[key];
  if (!key || !fx || fx==='off' || (fx==='custom'&&!gifs[key])) {
    animation=null; $('effect').textContent='Scores'; display('',0); return;
  }
  const start=performance.now();
  animation={key};
  $('effect').textContent=Art.events[key]+' • '+(Art.effects[fx]||'GIF');
  rules[key].row.classList.add('playing');
  const tick=()=>{
    const elapsed=performance.now()-start;
    if(elapsed>=parseInt($('duration').value,10)*1000) return play();
    display(fx,elapsed);
    play.timer=setTimeout(tick,100);
  };
  tick();
}
$('reset').onclick=()=>play();
function thumbnail(key) {
  const {icon}=rules[key], fx=prefs[key];
  const pixels=fx==='off'?Array(256).fill('000000'):Art.render(501,0,fx,300,fx==='custom'?gifs[key]:null);
  draw(icon,pixels);
}
function save(key) {
  prefs[key]=rules[key].select.value;
  if(integrated) localStorage.setItem('fx-'+key,prefs[key]);
  thumbnail(key);
}
function choices(key,selected,initial=false) {
  const sel=rules[key].select;
  sel.replaceChildren();
  for(const [v,label] of Object.entries(Art.effects)) sel.add(new Option(label,v));
  if(gifs[key]) {
    sel.add(new Option('GIF • '+gifs[key].name,'custom'));
    sel.add(new Option('Remove GIF','remove'));
  }
  sel.add(new Option('Disabled','off'));
  sel.value=selected;
  if(sel.selectedIndex===-1)sel.value=key;
  if(initial){prefs[key]=sel.value;thumbnail(key);}else save(key);
}
async function buildRule(key,label) {
  const row=document.createElement('div');
  row.className='rule';
  row.innerHTML='<canvas width="128" height="128"></canvas><strong></strong><button class="play">▶</button><select></select><button class="plain upload">GIF</button><input hidden type="file" accept="image/gif">';
  row.querySelector('strong').textContent=label;
  const [icon,,trigger,select,upload,file]=row.children;
  $('rules').append(row);
  rules[key]={row,icon,select};
  trigger.setAttribute('aria-label','Play '+label);
  upload.setAttribute('aria-label','Import GIF for '+label);
  select.setAttribute('aria-label',label+' effect');
  trigger.onclick=()=>{if(prefs[key]==='off')return note('Select an effect to enable this throw.');play(key);};
  upload.onclick=()=>file.click();
  select.onchange=async()=>{
    if(select.value==='remove'){
      try {
        if(integrated) await gifStore(key,null);
        delete gifs[key]; choices(key,key);
      } catch(e){select.value=prefs[key];note(e.message);return;}
    }
    save(key);play(key);
  };
  file.onchange=async()=>{
    if(!file.files.length)return;
    upload.disabled=select.disabled=true;
    try{
      const art=await decodeGif(file.files[0]);
      if(integrated)await gifStore(key,art);
      gifs[key]=art; choices(key,'custom'); play(key);
      note(art.name+' • '+art.frames.length+' frames • fitted to 16 × 16.');
    }catch(e){note(e.message);}
    finally{upload.disabled=select.disabled=false;file.value='';}
  };
  const saved=integrated?localStorage.getItem('fx-'+key):key;
  choices(key,key,true);
  if(integrated){
    select.disabled=upload.disabled=true;
    try{gifs[key]=await gifStore(key);}catch{note('Saved GIFs could not be loaded.');}
    choices(key,saved||key,true);
    select.disabled=upload.disabled=false;
  }
}
for(const [key,label] of Object.entries(Art.events))buildRule(key,label);
$('duration').value=(integrated&&localStorage.getItem('duration'))||'2 s';
$('duration').onchange=()=>{if(integrated)localStorage.setItem('duration',$('duration').value);};
play();

// First two-player match to answer owns the display until unlinked or timed out.
function forget() {
  source=null;last=null;route='';
  $('status').textContent=listening?'Waiting for X01':'Demo scores';
  if(!listening) scores=[501,501];
  play();
}
$('source').onclick=()=>{
  if(!integrated)return note('Load the extension in desktop Chrome to link a match. This preview uses demo scores.');
  listening=!listening;forget();
  $('source').textContent=listening?'Unlink Autodarts':'Link Autodarts';
  note(listening?'Open one two-player X01 match in Chrome. Refresh its tab if it was already open.':'');
};
if(integrated) {
  chrome.runtime.onMessage.addListener((m,sender)=>{
    if(!listening||sender.id!==chrome.runtime.id||!sender.tab||m.kind!=='x01')return;
    const id=sender.tab.id;
    if(source!==null&&source!==id)return;
    if(!m.state){if(source===id)forget();return;}
    if(source===null) note();
    source=id;seen=Date.now();
    $('status').textContent='Autodarts linked';
    const changedMatch=route!==m.route;
    if(changedMatch){last=null;route=m.route;}
    if(JSON.stringify(last)===JSON.stringify(m.state))return;
    const key=Match.event(last,m.state);
    const dart=last&&m.state.shots.length>last.shots.length;
    scores=m.state.scores; last=m.state;
    if(changedMatch||key||dart||!animation)play(key);
  });
  setInterval(()=>{if(source!==null&&Date.now()-seen>16000){forget();note('Feed paused. Showing the last scores until the match returns.');}},4000);
}
const settings=['mode','host','host2','swap','snake','brightness'];
let checked=null;
function refreshSetup(){
  $('level').textContent=$('brightness').value+'%';
  $('second').hidden=$('mode').value==='one';
  $('start').disabled=true;checked=null;
  $('result').textContent='Check reads device details only. Start output sends the scores and effects shown here.';
}
if(integrated) {
  for(const name of settings){
    const el=$(name),saved=localStorage.getItem(name);
    if(saved!==null) {
      if(el.type==='checkbox')el.checked=saved==='true';else el.value=saved;
    }
  }
}
refreshSetup();
$('settings').oninput=refreshSetup;
$('setup').onclick=()=>{
  if(link)return disconnect();
  if(!integrated)return note('This file is a local preview. Install DartGlow in desktop Chrome to connect WLED.');
  refreshSetup();$('dialog').showModal();
};
function lock(value) {
  $('settings').disabled=$('check').disabled=$('setup').disabled=value;
  $('start').disabled=value||!checked;
  $('dialog').querySelector('.close').disabled=value;
}
$('dialog').oncancel=e=>{if($('settings').disabled)e.preventDefault();};
async function probe(hosts) {
  const list=[];
  for(const host of hosts)list.push({host,...Wled.inspect(await Wled.request(host),512/hosts.length)});
  return list;
}
$('check').onclick=async()=>{
  checked=null;lock(true);
  try {
    const hosts=[$('host').value];
    if($('mode').value==='two')hosts.push($('host2').value);
    const urls=hosts.map(Wled.origin);
    if(new Set(urls).size!==urls.length)throw Error('Use two different controller addresses.');
    const granted=await chrome.permissions.request({origins:urls.map(u=>u+'/*')});
    if(!granted)throw Error('Allow access to the selected WLED address, then try again.');
    $('result').textContent='Checking WLED…';
    checked=await probe(urls);
    $('result').textContent=checked.map(d=>d.name+' • '+d.ver+' • '+d.w+' × '+d.h).join(' / ')+' — ready. Start sends the current display.';
  } catch(e) {$('result').textContent=e.message;}
  finally{lock(false);}
};
$('start').onclick=async()=>{
  if(!checked||link)return;
  lock(true);let session;
  try{
    const devices=await probe(checked.map(d=>d.host));
    if(devices.some((d,i)=>d.mac!==checked[i].mac||d.w!==checked[i].w))throw Error('Controller changed. Check again.');
    session=new Wled.Link(devices,$('snake').checked,$('swap').checked);
    await session.start(Math.round(Number($('brightness').value)*2.55));
    for(const k of settings)localStorage.setItem(k,$(k).type==='checkbox'?$(k).checked:$(k).value);
    link=session;
    $('badge').textContent='Live output';$('badge').classList.add('live');
    $('setup').textContent='Stop output';$('setup').classList.add('stop');
    $('dialog').close();note();play();
  }catch(e){
    let msg=e.message;
    try{await session?.stop();}catch(err){msg+=' '+err.message;}
    $('result').textContent=msg;
  }finally{checked=null;lock(false);}
};
async function disconnect(reason='') {
  const session=link;
  link=null;pending=null;$('setup').disabled=true;
  $('setup').textContent='Stopping…';
  while(busy)await new Promise(resolve=>setTimeout(resolve,30));
  try{await session.stop();note(reason||'Output stopped. WLED controls the panels again.');}
  catch(e){note((reason+' '+e.message).trim());}
  $('badge').textContent='Preview only';$('badge').classList.remove('live');
  $('setup').textContent='Connect WLED';$('setup').classList.remove('stop');$('setup').disabled=false;
}
window.addEventListener('beforeunload',e=>{if(link||$('setup').disabled){e.preventDefault();e.returnValue=true;}});
