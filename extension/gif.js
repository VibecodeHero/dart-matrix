// Decode once with Chromium, preserve frame durations and store only 16×16 frames.
async function decodeGif(file) {
  if(!globalThis.ImageDecoder) throw Error('GIF import requires desktop Chrome with WebCodecs.');
  if(file.size>5*1024*1024) throw Error('Choose a GIF under 5 MB.');
  const data=await file.arrayBuffer(), bytes=new DataView(data);
  if(data.byteLength<13 || bytes.getUint32(0)!==0x47494638) throw Error('Choose a GIF file.');
  const w=bytes.getUint16(6,true),h=bytes.getUint16(8,true);
  if(!w || !h || w*h>1024*1024) throw Error('Use a GIF of up to one megapixel.');
  const decoder=new ImageDecoder({type:'image/gif',data});
  try {
    await decoder.tracks.ready;
    const count=decoder.tracks.selectedTrack.frameCount;
    if(!count || count>180 || count*w*h>48000000) throw Error('Use a shorter or smaller GIF (maximum 180 frames and 48 megapixels total).');
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=16;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
    const frames=[];let duration=0;
    const scale=Math.min(16/w,16/h), dw=Math.max(1,Math.round(w*scale)),dh=Math.max(1,Math.round(h*scale));
    for(let i=0;i<count;i++){
      const {image}=await decoder.decode({frameIndex:i});
      try{
        ctx.fillStyle='#000';ctx.fillRect(0,0,16,16);
        ctx.drawImage(image,Math.floor((16-dw)/2),Math.floor((16-dh)/2),dw,dh);
        const rgba=ctx.getImageData(0,0,16,16).data;
        const pixels=Array.from({length:256},(_,k)=>{
          const j=k*4;
          return ((rgba[j]<<16)|(rgba[j+1]<<8)|rgba[j+2]).toString(16).padStart(6,'0');
        });
        duration+=Math.max(20,(image.duration||100000)/1000);
        frames.push({until:duration,pixels});
      } finally {image.close();}
    }
    return {frames,duration,name:file.name.slice(0,64)};
  } finally {decoder.close();}
}
function gifStore(key,value) {
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('dartglow',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('art');
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>{
      const db=req.result, tx=db.transaction('art',value===undefined?'readonly':'readwrite');
      const store=tx.objectStore('art');
      const action=value===undefined?store.get(key):value===null?store.delete(key):store.put(value,key);
      tx.oncomplete=()=>{db.close();resolve(action.result);};
      tx.onabort=()=>{db.close();reject(tx.error);};
    };
  });
}
