async function fitCopy(){
  await Promise.all(['780 50px Unbounded','400 24px Onest','600 18px Onest'].map(font=>document.fonts.load(font,'ĞİğışŁęŚ')));
  await document.fonts.ready;
  const widths={overview:582,stats:banner?418:434,emotes:banner?555:588,hold:banner?583:605,watch:512,roles:banner?585:605};
  for(const s of document.querySelectorAll('#art section')){
    const box=s.querySelector('.copy');
    if(!box)continue;
    const wasHidden=s.hidden;
    s.hidden=false;
    const limit=widths[s.id];
    for(const n of box.querySelectorAll('h1,p,ul')){
      const measure=document.createElement('div');
      measure.style.cssText='position:absolute;width:max-content;visibility:hidden;left:0;top:0';
      n.parentElement.insertBefore(measure,n);
      const twin=n.cloneNode(true);
      measure.append(twin);
      const nodes= n.matches('ul')?'li':null;
      const fontSize=parseFloat(getComputedStyle(nodes?n.querySelector(nodes):n).fontSize);
      const max=Math.min(limit,n.matches('p')&&s.id==='watch'?488:Infinity);
      const size=Math.min(fontSize,Math.floor(fontSize*max/Math.max(1,twin.offsetWidth)*10)/10);
      if(size<fontSize){
        if(nodes)n.querySelectorAll(nodes).forEach(li=>li.style.fontSize=size+'px');
        else n.style.fontSize=size+'px';
      }
      measure.remove();
    }
    s.hidden=wasHidden;
  }
}
