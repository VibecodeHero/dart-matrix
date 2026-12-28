(() => {
  let timer, last;
  function update(force=false) {
    timer = null;
    if (!chrome.runtime?.id) { observer.disconnect(); clearInterval(heartbeat); return; }
    const state = Match.read(document);
    const key = location.pathname+'|'+JSON.stringify(state);
    if (force || last!==key) {
      last=key;
      chrome.runtime.sendMessage({kind:'x01', route:location.pathname, state}).catch(()=>{});
    }
  }
  const observer = new MutationObserver(()=>{
    if (!timer) timer = setTimeout(update,90);
  });
  observer.observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['class']});
  const heartbeat = setInterval(()=>update(true),3000);
  update();
})();
