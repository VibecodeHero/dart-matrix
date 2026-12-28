// A separate window can stay visible alongside Autodarts, avoiding hidden-tab
// timer throttling. Reuse it to keep one sender in charge of the panels.
chrome.action.onClicked.addListener(async () => {
  const url=chrome.runtime.getURL('index.html');
  const [found]=await chrome.tabs.query({url});
  if (!found) return chrome.windows.create({url,type:'popup',width:1040,height:900});
  await chrome.tabs.update(found.id,{active:true});
  await chrome.windows.update(found.windowId,{focused:true});
});
