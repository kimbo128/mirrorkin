import { tilePath } from '../depth.js';
import { pinButton } from '../quest.js';
import { proofButton } from '../proof.js';
import { h, recordById, address, date, toast, atlasLink, cropOf } from '../app.js';
import { tileInfo } from '../mk1.js';
import { tile } from '../painter.js';
import { accession, projection } from '../observation.js';
import { enhance } from '../plate.js';

export default function creatureView(view, [id]) {
  const wrap = h('div', { class:'wrap hunt' }, h('p', {class:'mu'}, 'Opening '+accession(id)+'…'));
  view.append(wrap);
  let alive=true;
  const escape=e=>{
    if(e.key==='Escape' && !document.querySelector('dialog[open]')) wrap.querySelector('.crumbs a')?.click();
  };
  addEventListener('keydown',escape);
  recordById(id).then(c=>{
    if(!alive) return;
    const number=accession(c.id);
    document.title=number+' · '+c.name+' – Mirrorkin';
    const url=tilePath(c.x,c.y,c.zoom);
    const {rootU,rootV,depth}=projection(c);
    const share=async()=>{
      const link=location.origin+'/c/'+c.id;
      if(navigator.share) return navigator.share({title:c.name,url:link}).catch(()=>{});
      try {await navigator.clipboard.writeText(link);toast('Link copied');}
      catch {toast(link);}
    };
    const size=1280;
    const source=h('canvas',{width:size,height:size,'aria-label':'Position in field'});
    const portrait=h('canvas',{width:size,height:size,'aria-label':c.name,role:'img'});
    const frame=h('div',{class:'stage apparition'},source,portrait);
    const [left,top,width]=cropOf(c);
    portrait.style.transformOrigin=width===1?'center':(100*left/(1-width))+'% '+(100*top/(1-width))+'%';
    frame.style.setProperty('--crop',width);
    const reveal=h('button',{onclick:()=>{
      const open=frame.classList.toggle('reveal');
      reveal.textContent=open?'Portrait':'Context';
      detail.disabled=open;
      png.disabled=open || current?.width!==high;
    }},'Context');
    const detail=h('button',{'aria-pressed':'true',title:'Toggle local contrast on the portrait',onclick:()=>{
      detail.setAttribute('aria-pressed',String(!enhanced()));
      paint();
    }},'Contrast');
    const enhanced=()=>detail.getAttribute('aria-pressed')==='true';
    const png=h('button',{disabled:true,onclick:()=>{
      const name=number+(enhanced()?'-contrast':'-source')+'.png';
      portrait.toBlob(blob=>{
        if(!blob) return toast('Could not export portrait');
        const href=URL.createObjectURL(blob);
        h('a',{href,download:name}).click();
        setTimeout(()=>URL.revokeObjectURL(href),30000);
      });
    }},'PNG ↓');
    const note=h('div',{class:'mu small'},'Rendering plate…');
    const fact=(label,value)=>[h('dt',{},label),h('dd',{},value)];
    wrap.replaceChildren(
      h('div',{class:'crumbs'},atlasLink(c.x,c.y),
        h('a',{href:url,'data-nav':true},tileInfo(c.x,c.y).realmName),
        h('span',{class:'addr'},address(c.x,c.y,c.zoom))),
      h('div',{class:'dossier'},
        h('div',{},frame,h('div',{class:'tile-tools'},reveal,detail,png,proofButton(()=>c)),note),
        h('div',{class:'record'},
          h('div',{class:'kicker'},number+'  /  Unique record'),
          h('h1',{},c.name),
          h('p',{},'First recorded by ',h('b',{},c.explorer),' · ',date(c.created_at)),
          h('p',{class:'mu'},'One registration per find. Its reflection shares this number.'),
          h('dl',{class:'facts'},
            ...fact('Field',c.x+' / '+c.y),
            ...fact('Depth',depth+' · '+(depth<10?5**depth:'5^'+depth)+'×'),
            ...fact('Field U / V',rootU.toFixed(5)+' / '+rootV.toFixed(5)),
            ...fact('Local radius',(c.r*100).toFixed(2)+'%')),
          h('div',{class:'row'},
            h('a',{class:'btn primary',href:url,'data-nav':true},'Inspect field'),
            pinButton(c.id),h('button',{onclick:share},'Share ↗')),
          h('a',{class:'download',href:'/atlas?x='+c.x+'&y='+c.y+'&s=380','data-nav':true},'Centre atlas on this record →'))));
    let current;
    const ctx=portrait.getContext('2d',{willReadFrequently:true});
    function paint(){
      if(!current) return;
      const n=current.width;
      ctx.imageSmoothingQuality='high';
      ctx.drawImage(current,left*n,top*n,width*n,width*n,0,0,size,size);
      if(n>=1536 && enhanced()){
        const img=ctx.getImageData(0,0,size,size);
        enhance(img.data,size);
        ctx.putImageData(img,0,0);
      }
      note.textContent=n<1536?'Rendering plate…':n+' px field · '+(enhanced()?'Local contrast · ':'')+'JSON verifies the 1536 px source';
    }
    // Use additional MK1 samples for tight crops. MK2's lattice is fixed.
    const high=c.zoom ? 1536 : 2304;
    for(const n of [384,high]) tile(c.x,c.y,n,c.zoom).then(image=>{
      if(!alive || current?.width>=n) return;
      current=image;
      paint();
      png.disabled=n!==high || frame.classList.contains('reveal');
      const g=source.getContext('2d');
      g.drawImage(image,0,0,size,size);
      g.beginPath();g.arc(size*c.cx,size*c.cy,size*c.r,0,2*Math.PI);
      g.strokeStyle='#ffc47e';g.lineWidth=4;g.stroke();
      g.rect(0,0,size,size);g.fillStyle='#03080899';g.fill('evenodd');
    });
  }).catch(e=>{
    if(alive) wrap.replaceChildren(h('h1',{},e.status===404?'No such record':'Could not load record'),atlasLink(0,0));
  });
  return ()=>{alive=false;removeEventListener('keydown',escape);};
}
