const test=require('node:test');
const assert=require('node:assert/strict');
const http=require('node:http');
const Match=require('../extension/score.js');
const Art=require('../extension/art.js');
const Wled=require('../extension/wled.js');

const led=(w,h=1)=>({info:{brand:'WLED',ver:'0.15.1',leds:{count:w*h}},
 state:{on:false,bri:123,pl:-1,seg:[{id:0,start:0,stop:w,startY:0,stopY:h,bri:175,on:true,grp:1}]}});
const pair=[Art.render(501,0),Art.render(321,1)];
const state=(shots=[],visit='',scores=[501,501])=>({shots,visit,scores,active:0});

test('accepts only private IPv4 controller addresses',()=>{
 for(const x of ['127.0.0.1','8.8.8.8','172.32.1.1','192.168.0.999','10.0.0.1/path','10.0.0.1@evil','192.168.0.01','0x0a000001'])assert.throws(()=>Wled.origin(x));
 for(const x of ['192.168.1.42','10.0.0.8','172.30.0.23'])assert.equal(Wled.origin('http://'+x+'/'),'http://'+x);
});
test('rejects incompatible firmware, LED count, frozen state, multiple segments and grouping',()=>{
 assert.throws(()=>Wled.inspect({},512));
 assert.throws(()=>Wled.inspect(led(256),512));
 for(const patch of [{frz:true},{grp:2},{rev:true},{mi:true},{spc:1},{of:1}]) {
   const d=led(512);Object.assign(d.state.seg[0],patch);assert.throws(()=>Wled.inspect(d,512));
 }
 const d=led(512);d.state.seg.push({});assert.throws(()=>Wled.inspect(d,512));
});
test('supports single, dual, vertical and horizontal layouts without losing pixels',()=>{
 const data=Array.from({length:2},(_,j)=>Array.from({length:256},(_,i)=>i+j*256));
 for(const [w,h] of [[32,16],[16,32],[512,1],[256,1],[16,16]]) {
  const d=Wled.inspect(led(w,h),w*h);
  const seq=Wled.layout(data,d,0,true,false);
  assert.equal(seq.length,w*h);
  assert.equal(new Set(seq).size,seq.length);
  assert.equal(seq[16],w===32?256:h===1?31:16);
  assert.equal(Wled.layout(data,d,0,false,true)[0],256);
  if(w*h===256)assert.deepEqual(Wled.layout(data,d,1,false,false),data[1]);
 }
});
test('renders all scores and every animation as 16×16 hex frames',()=>{
 for(const fx of ['',...Object.keys(Art.effects)])for(const i of [0,1])for(let t=0;t<3000;t+=100){
  const frame=Art.render(t,i,fx,t);
  assert.equal(frame.length,256);
  assert.ok(frame.every(c=>/^[0-9a-f]{6}$/i.test(c)));
 }
 assert.notDeepEqual(...pair);
});
test('custom GIF playback loops on frame durations',()=>{
 const gif={duration:350,frames:[{until:100,pixels:pair[0]},{until:350,pixels:pair[1]}]};
 for(const [t,k] of [[0,0],[100,1],[349,1],[350,0],[800,1]])assert.equal(Art.render(0,0,'custom',t,gif),pair[k]);
});
test('X01 parsing rejects empty scores and wrong variants',()=>{
 function fixture(scores,v){
   const nodes=x=>x.map(textContent=>({textContent}));
   return {querySelector:s=>s==='#ad-ext-game-variant'?nodes([v])[0]:null,
     querySelectorAll:s=>s==='.ad-ext-player-score'?nodes(scores):nodes([' T20 ','–',''])};
 }
 assert.equal(Match.read(fixture(['501',''],'X01')),null);
 assert.equal(Match.read(fixture(['501','301'],'Cricket')),null);
 assert.equal(Match.read(fixture(['501'],'X01')),null);
 const x=Match.read(fixture([' 501 ','301'],'X01'));
 assert.deepEqual(x.scores,[501,301]); assert.deepEqual(x.shots,['T20']);
});
test('six triggers fire once, ignoring initial load and duplicate observations',()=>{
 const a=state();
 for(const [s,e] of [[state(['D25'],'50'),'bull'],[state(['0'],'0'),'miss'],[state(['T20','T20','T20'],'180'),'max'],
 [state(['S5','S20','S1'],'26'),'pub'],[state(['T20'],'BUST'),'bust'],[state(['D25'],'50',[0,100]),'win']]){
  assert.equal(Match.event(a,s),e);assert.equal(Match.event(s,s),'');assert.equal(Match.event(null,s),'');
 }
 assert.equal(Match.event(a,state(['T20'],'60')),'');
 assert.equal(Match.event(a,state(['D13'],'26')),'');
});
test('loopback WLED API confirms separate power, sequential writes, deduplication and restore',async t=>{
 const calls=[];let waiting=0,peak=0;
 const server=http.createServer(async(req,res)=>{
   peak=Math.max(peak,++waiting);let body='';
   for await(const chunk of req)body+=chunk;
   calls.push([req.url,body?JSON.parse(body):null]);
   res.setHeader('Content-Type','application/json');
   setTimeout(()=>{waiting--;res.end(JSON.stringify(body?{success:true}:led(32,16)));},6);
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(()=>server.close());
 const host='http://127.0.0.1:'+server.address().port;
 const d={host,...Wled.inspect(await Wled.request(host),512)};
 const session=new Wled.Link([d],false,false);
 await session.start(31);await session.frame(pair);await session.frame(pair);await session.stop();
 assert.equal(peak,1);assert.equal(calls.length,5);assert.equal(calls[0][0],'/json');
 assert.equal(calls[1][1].on,true);assert.equal(calls[1][1].seg.i,undefined);
 for(const [index,offset] of [[2,0],[3,256]]){
  assert.equal(calls[index][0],'/json/state');
  const pixels=calls[index][1].seg.i;
  assert.equal(pixels[0],offset);assert.equal(pixels.length,257);
 }
 assert.deepEqual(calls[4][1],d.restore);assert.equal(d.restore.on,false);assert.equal(d.restore.seg.frz,false);
});
test('failed second controller start still restores the first controller',async()=>{
 const devices=['left','right'].map(host=>({host,...Wled.inspect(led(16,16),256)}));
 const sent=[];
 const session=new Wled.Link(devices,false,false,async(host,body)=>{
  sent.push([host,body]);if(host==='right')throw Error('offline');
 });
 await assert.rejects(session.start(31),/offline/);
 await assert.rejects(session.stop(),/right/);
 assert.deepEqual(sent[2],['left',devices[0].restore]);
});
test('extension manifest, page bindings and script paths are consistent',()=>{
 const fs=require('node:fs');
 const m=require('../extension/manifest.json');
 assert.equal(m.manifest_version,3);
 const html=fs.readFileSync('extension/index.html','utf8');
 const ids=Array.from(html.matchAll(/ id="([^"]+)"/g),s=>s[1]);
 assert.equal(new Set(ids).size,ids.length);
 for(const [,id] of fs.readFileSync('extension/studio.js','utf8').matchAll(/\$\('([^']+)'\)/g))assert.ok(ids.includes(id),id);
 const files=[...m.content_scripts[0].js,m.background.service_worker,...Array.from(html.matchAll(/src="([^"]+)"/g),s=>s[1])];
 for(const f of files)assert.ok(fs.existsSync('extension/'+f),f);
});

test('FLIGHT studio fonts are bundled offline and panel colours match player markers',()=>{
 const fs=require('node:fs');
 const css=fs.readFileSync('extension/studio.css','utf8');
 for(const [,url] of css.matchAll(/url\(([^)]+)\)/g)){
   assert.ok(url.startsWith('fonts/'));
   assert.equal(fs.readFileSync('extension/'+url).subarray(0,4).toString(),'wOF2');
 }
 for(const font of ['barlow-condensed','dm-sans'])assert.ok(fs.existsSync('extension/fonts/'+font+'-LICENSE.txt'));
 for(const [i,colour] of Art.colours.entries()){
   assert.ok(css.includes('--p'+(i+1)+':#'+colour.toLowerCase()));
   assert.ok(Art.render(501,i).includes(colour));
 }
});
