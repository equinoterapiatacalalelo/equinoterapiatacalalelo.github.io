const explorer=document.querySelector('[data-development]');
if(explorer){
 const tabs=[...explorer.querySelectorAll('[role=tab]')];
 const panels=[...explorer.querySelectorAll('[role=tabpanel]')];
 const container=explorer.querySelector('.development-panels');
 let selection=0;
 const select=async tab=>{
  const current=++selection;
  const target=panels.find(panel=>panel.id===tab.getAttribute('aria-controls'));
  const photo=target.querySelector('img');
  container.setAttribute('aria-busy','true');
  // La foto se prepara antes de mostrar foto y texto en una misma transición.
  photo.loading='eager';
  try{await photo.decode();}catch{}
  if(current!==selection)return;
  tabs.forEach(t=>{const selected=t===tab;t.setAttribute('aria-selected',String(selected));t.tabIndex=selected?0:-1;});
  panels.forEach(panel=>panel.hidden=panel!==target);
  container.setAttribute('aria-busy','false');
 };
 tabs.forEach((tab,index)=>{
  tab.addEventListener('click',()=>select(tab));
  tab.addEventListener('keydown',event=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(event.key))return;event.preventDefault();const next=event.key==='Home'?0:event.key==='End'?tabs.length-1:(index+(['ArrowLeft','ArrowUp'].includes(event.key)?-1:1)+tabs.length)%tabs.length;select(tabs[next]);tabs[next].focus({preventScroll:true});});
 });
}
