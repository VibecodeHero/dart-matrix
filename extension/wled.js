// Standard WLED HTTP JSON interface. Never send a preset or configuration write.
const Wled = (() => {
  function origin(value) {
    const s = value.trim().toLowerCase().replace(/^http:\/\//,'').replace(/\/$/,'');
    const ip = s.split('.').map(Number);
    const [a,b] = ip;
    if (!/^(?:\d{1,3}\.){3}\d{1,3}$/.test(s) || ip.join('.')!==s ||
        ip.some(n=>n>255) || !(a===10 || (a===172&&b>=16&&b<=31) || (a===192&&b===168)))
      throw Error('Enter a private IPv4 address, such as 192.168.1.42.');
    return 'http://'+s;
  }
  function inspect({info, state}, count) {
    if (info?.brand!=='WLED' || !info.ver || !state?.seg) throw Error('No standard WLED response. Check the controller firmware.');
    if (+info.leds?.count!==count) throw Error('Expected '+count+' LEDs. WLED reports '+info.leds?.count+'. Check the layout.');
    if (state.seg.length!==1) throw Error('Use one full segment on this controller.');
    const s = state.seg[0], w=s.stop-s.start, h=(s.stopY??1)-(s.startY??0);
    if (s.start!==0 || (s.startY??0)!==0 || w*h!==count ||
        ![16,32,count].includes(w) || (s.grp??1)!==1 || s.spc || s.mi || s.mY || s.tp || s.rev || s.rY || s.of)
      throw Error('Use one full, unrotated segment without grouping, mirroring, reverse or offset.');
    if (info.live || state.pl>=0 || state.nl?.on || s.frz)
      throw Error('Stop realtime input, playlists, nightlight or frozen effects in WLED first.');
    return {w,h,id:s.id??0,ver:info.ver,name:info.name||'WLED',mac:info.mac,
      restore:{on:state.on,bri:state.bri,tt:0,seg:{id:s.id??0,on:s.on,bri:s.bri,frz:false}}};
  }
  // WLED uses row-major order for a 2D matrix and handles its own wiring.
  function layout(pair, device, index, snake, swap) {
    const frames = swap ? [pair[1],pair[0]] : pair;
    const {w,h} = device;
    return Array.from({length:w*h},(_,i)=>{
      const y=Math.floor(i/w), x=i%w;
      const side = w*h===256 ? index : w===32 ? +(x>=16) : +(i>=256);
      const row = h===1 ? Math.floor(i/16)%16 : y%16;
      const col = h===1 && snake && row%2 ? 15-i%16 : x%16;
      return frames[side][row*16+col];
    });
  }
  function chunks(pixels, id, previous) {
    const out=[];
    for(let i=0;i<pixels.length;i+=256) {
      const part=pixels.slice(i,i+256);
      if(previous && part.every((v,k)=>v===previous[i+k])) continue;
      out.push({tt:0,seg:{id,i:[i,...part]}});
    }
    return out;
  }
  async function request(host, body) {
    const options={credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(3200)};
    if (body) Object.assign(options,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    try {
      const res=await fetch(host+(body?'/json/state':'/json'),options);
      if (!res.ok) throw Error('HTTP '+res.status);
      const data=await res.json();
      if(body && data.success!==true) throw Error('Command not acknowledged');
      return data;
    } catch(e) {throw Error(host.replace('http://','')+' • '+e.message+' • Check Wi-Fi and WLED.');}
  }
  class Link {
    constructor(devices, snake, swap, send=request) {
      this.devices=devices; this.snake=snake; this.swap=swap; this.send=send;
    }
    async start(brightness) {
      for (const d of this.devices) {
        d.changed=true;
        await this.send(d.host,{on:true,bri:brightness,tt:0,seg:{id:d.id,on:true,frz:false}});
      }
    }
    async frame(pair) {
      for(const [i,d] of this.devices.entries()) {
        const pixels=layout(pair,d,i,this.snake,this.swap);
        for(const body of chunks(pixels,d.id,d.last)) await this.send(d.host,body);
        d.last=pixels;
      }
    }
    async stop() {
      const failed=[];
      for (const d of this.devices) if(d.changed) {
        try {await this.send(d.host,d.restore); d.changed=false; delete d.last;}
        catch {failed.push(d.host.replace('http://',''));}
      }
      if (failed.length) throw Error('Restore failed on '+failed.join(', ')+'. Turn WLED off and on to release frozen pixels.');
    }
  }
  return {origin,inspect,layout,chunks,request,Link};
})();
if (typeof module !== 'undefined') module.exports=Wled;
