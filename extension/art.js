// Each effect returns exactly 256 RGB hex strings. Time is elapsed milliseconds.
const Art = (() => {
  const colours=['CCFF51','62E3FF'];
  const glyphs = [
    '6999996','2622227','691248F','E16119E','1359F11',
    'F88E19E','688E996','F112244','6996996','6997116'
  ];
  const effects={max:'Fireworks',bull:'Bullseye',bust:'Shatter',win:'Trophy',miss:'Winking face',pub:'Pint'};
  const events={max:'180',bull:'Bull',bust:'Bust',win:'Checkout',miss:'Miss',pub:'26'};
  function render(n,side,fx='',time=0,custom=null) {
    const out=Array(256).fill('000000');
    const colour=colours[side], gold='FFBD36', white='FFFCE0', red='FF453F';
    const dot=(x,y,c)=>{x=Math.round(x);y=Math.round(y);if(x>=0&&x<16&&y>=0&&y<16)out[y*16+x]=c;};
    function digits(v,c,dy=0) {
      const str=String(v);
      const step=str.length===4?4:5;
      const x0=Math.floor((16-str.length*step+(step-4))/2);
      [...str].forEach((d,j)=>[...glyphs[+d]].forEach((bits,y)=>{
        for(let x=0;x<4;x++)if(parseInt(bits,16)&(8>>x))dot(x0+j*step+x,4+y+dy,c);
      }));
    }
    function sprite(rows,palette,offset=0) {
      rows.forEach((line,y)=>[...line].forEach((key,x)=>{
        if(palette[key]) dot(x+Math.floor((16-line.length)/2),y+offset,palette[key]);
      }));
    }
    const t=time/1000;
    if (custom) {
      const at=time%custom.duration;
      return (custom.frames.find(f=>at<f.until)||custom.frames.at(-1)).pixels;
    }
    if(!fx) digits(n,colour);
    if(fx==='max'||fx==='win') {
      for(let j=0;j<5;j++){
        const phase=(t*1.28+j*.31)%1;
        for(let k=0;k<10;k++) {
          const a=k*Math.PI/5+side*.3;
          const r=Math.sqrt(phase)*6;
          if(phase<.83) dot((j*7+side*9)%16+r*Math.cos(a),(j%2?13:1)+r*Math.sin(a)+phase*2,
            phase<.14?white:[gold,'5BB9FF',colour,'F364FF','7EFFDD'][j]);
        }
      }
      if(fx==='max') {
        for(let y=3;y<12;y++)out.fill('000000',16*y,16*(y+1));
        digits(180,Math.floor(t*2)%2?white:gold);
      } else sprite(['..gggggggg..','gggwhhhhgggg','g.gwhhhhg..g','g.gwhhhhg..g','.ggwhhhhggg.','..ggghhhgg..','...gggggg...','....gggg....','.....gg.....','.....gg.....','...gggggg...','..wwwwwwww..'],{w:white,g:gold,h:'F58B0A'},2+Math.round(Math.sin(6*t)));
    }
    if(fx==='bull') {
      for(let i=0;i<256;i++){
        const r=Math.hypot(i%16-7.5,Math.floor(i/16)-7.5);
        if(r<7.7)out[i]=r<1.8?red:Math.abs((t*8)%8-r)<.65?white:r<3.4?'19DC7D':r<5?'062319':r<6?red:'18BC78';
      }
    }
    if(fx==='bust') {
      const spread=Math.max(0,(t%1.2-.54)*8);
      for(let y=2;y<14;y++)for(let x=2;x<14;x++)
        if(Math.abs(x-y)<2||Math.abs(15-x-y)<2)
          dot(x+Math.sign(x-7.5)*spread,y+spread*spread*.34*Math.sin(x*3+y),spread>0?gold:red);
    }
    if(fx==='miss') {
      for (let i=0;i<256;i++)if(Math.hypot(i%16-7.5,Math.floor(i/16)-7.5)<7.3)out[i]=gold;
      for(let x=3;x<13;x++)dot(x,11-(x-7.5)**2*.13,'000000');
      for(let x of [4,5,10,11]) for(let y=4;y<=6;y++)
        if(x<8 || t%1>.44 || y===5)dot(x,y,'000000');
      dot(12,10,'52C5FF'); dot(12,11,'52C5FF'); dot(13,11,'52C5FF');
    }
    if(fx==='pub') {
      sprite(['.wwwwwww....','wwwccwwww...','wgggggggw...','wgygggggwwww','wgygggggw..w','wgygggggw..w','wgygggggw..w','wgygggggw..w','wgggggggwwww','wgggggggw...','wwwwwwwww...'],{g:'E87D04',y:gold,w:white,c:'FFE2B1'},4);
      for(let k=0;k<4;k++)dot(4+k*2,4-(t*5+k)%5,white);
    }
    return out;
  }
  return {events,effects,colours,render};
})();
if(typeof module!=='undefined')module.exports=Art;
