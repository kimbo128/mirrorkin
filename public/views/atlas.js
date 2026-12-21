import { h, go, api, enterTile, realmCoords, toast, creatureCanvas } from '../app.js';
import { tileInfo, validCoord, REALMS, LIMIT } from '../mk1.js';
import { peek, prune, onReady } from '../painter.js';
import { onAtlas, tilePath } from '../depth.js';
import { accession } from '../observation.js';

const bound = n => Math.max(-LIMIT, Math.min(LIMIT, n));
const colours = ['#173343','#343739','#42282a','#143733'];
const clamp = (n, a, b) => Math.max(a, Math.min(b,n));
const key = (x,y) => x + ',' + y;

let lastArea;
export default function atlas(view) {
  let lastURL=location.href;
  const query = new URLSearchParams(location.search);
  const num = (k,d) => query.has(k) && Number.isFinite(+query.get(k)) ? +query.get(k) : d;
  let x = bound(Math.round(num('x',10))), y = bound(Math.round(num('y',-5)));
  let dx = clamp(num('dx',0),-.5,.5), dy = clamp(num('dy',0),-.5,.5);
  let density = query.get('layer') === 'records';
  let scale = num('s', [24,38,62,100,166,266,392,560][num('z',-1)] || (density ? 50 : innerWidth < 750 ? 166 : 274));
  let w, height, raf, timer, disposed, generation = 0, hover, cells = [], hits = [];
  let marks = new Map(), visited = new Set(), loaded = false, truncated = false;
  if (lastArea && lastArea.url === location.href) {
    ({ marks, visited, truncated } = lastArea);
    loaded=true;
  }
  const cv = h('canvas', { tabindex: 0, 'aria-label':'Atlas. Arrow keys move, plus and minus zoom, Enter opens the centre.' });
  const g = cv.getContext('2d', { alpha:false });
  const btn = (text, onclick, label) => h('button',{onclick, title:label, 'aria-label':label},text);
  const field = btn('Images', () => layer(false));
  const records = btn('Distribution', () => layer(true));
  const legend = h('div',{class:'legend'});
  const readout = h('div',{class:'readout'});
  const title = h('h1');
  const locate = h('div',{class:'mono'});
  const recent = h('div',{class:'recent'});
  const scope = h('div',{class:'scope'}, cv,
    h('div',{class:'layers'}, field, records),
    h('div',{class:'magnification'},btn('+',()=>zoom(1.45),'Zoom in'),btn('−',()=>zoom(.69),'Zoom out'),btn('⌖',()=>jump(0,0),'Go to origin')),
    legend,readout);
  const input = h('input',{placeholder:'x, y  or  MK-000001', 'aria-label':'Tile address or record ID'});
  const regions = h('select',{'aria-label':'Jump to region',onchange:()=>jump(...realmCoords[+regions.value])},
    REALMS.map((r,i)=>h('option',{value:i},r.name)));
  const local = h('div',{class:'local'});
  const inspect = h('button',{class:'btn primary',onclick:()=>open(x,y)},'Inspect field  →');
  view.append(h('div',{class:'survey'},scope,h('aside',{},
    h('div',{class:'selection'},h('div',{},h('div',{class:'kicker'},'Field atlas'),title,locate),inspect),
    h('form',{class:'search',onsubmit:search},input,btn('Go',undefined,'Go to address')),regions,
    local,h('div',{class:'recentBlock'},h('h2',{},'Latest records'),h('p',{class:'small mu'},'Each find is registered once. Select a name for its record or Locate to see it on the map.'),recent),
    h('a',{href:'/api/export.json',download:'mirrorkin.json',class:'download'},'Download catalogue · JSON ↓'))));
  function search(e) {
    e.preventDefault();
    const value = input.value.trim().replaceAll('−','-').replaceAll('\u2009','');
    const id = value.match(/^#?(?:MK-)?(\d+)$/i);
    if (id) return go('/c/'+Number(id[1]));
    const m = value.toUpperCase().match(/^(?:MK[12][·,\s]+)?(-?\d+)[·,\s]+(-?\d+)(?:[·,\s]+([A-Y]+))?$/);
    if (!m || !validCoord(+m[1]) || !validCoord(+m[2])) return toast('Enter x, y or a record ID');
    jump(+m[1],+m[2]);
    if (m[3]) go(tilePath(x,y,m[3]));
  }
  function jump(a,b) {
    x=a; y=b; dx=dy=0;
    scale=density ? 64 : innerWidth<750 ? 166 : 274;
    hover=null;
    changed(); persist();
    view.querySelector('aside').scrollTop=0;
    cv.focus({preventScroll:true});
  }
  function layer(next) {
    if (density !== next) scale = next ? 48 : innerWidth<750 ? 166 : 274;
    density=next;
    field.setAttribute('aria-pressed',String(!next));
    records.setAttribute('aria-pressed',String(next));
    legend.textContent=next ? '○ Opened    ● Records per field' : 'Drag to move  ·  Scroll to zoom  ·  Click to inspect';
    changed();
  }
  function persist() {
    if (disposed || location.pathname !== '/atlas') return;
    const url = '/atlas?x='+x+'&y='+y+'&s='+scale.toFixed(3)+'&dx='+dx.toFixed(6)+'&dy='+dy.toFixed(6)+(density?'&layer=records':'');
    history.replaceState(null,'',url);
    lastURL=location.href;
  }
  function open(a,b) {
    persist();
    const cell = cells.find(c=>c.info.x===a && c.info.y===b);
    if (cell && !density) enterTile(cell,cv);
    else go(tilePath(a,b));
  }
  function changed() {
    scale=clamp(scale,Math.max(22,w/94,height/94),720);
    if (bounds) {
      const [a,b]=extent();
      loaded=bound(x-a)>=bounds.x0 && bound(x+a)<=bounds.x1 && bound(y-b)>=bounds.y0 && bound(y+b)<=bounds.y1;
    }
    const info=tileInfo(x,y);
    if (locate.textContent !== 'X '+x+'   Y '+y) {
      title.textContent=info.realmName;
      locate.textContent='X '+x+'   Y '+y;
      regions.value=info.realm;
      showLocal();
    }
    schedule();
    clearTimeout(timer);
    timer=setTimeout(()=>{ persist(); load(); },110);
  }
  function showLocal() {
    const list=marks.get(key(x,y)) || [];
    local.replaceChildren(h('h2',{},'At this position'),
      ...(list.length ? list.map(c=>h('a',{href:'/c/'+c.id,'data-nav':true},accession(c.id)+'  ·  '+c.name)) :
        [h('p',{class:'mu'},unavailable ? 'Records unavailable' : !loaded ? 'Checking records…' : truncated ? 'Zoom in to check records.' : 'No records here yet.')]));
  }
  function extent(extra=0) {
    return [Math.ceil(w/scale/2)+extra,Math.ceil(height/scale/2)+extra];
  }
  let bounds, pending, unavailable=false;
  async function load() {
    const [a,b]=extent();
    if (!unavailable && !pending && bounds && loaded && !truncated) { showLocal(); return; }
    const box={x0:bound(x-a-2),x1:bound(x+a+2),y0:bound(y-b-2),y1:bound(y+b+2)};
    const request=new URLSearchParams(box).toString();
    if (request===pending) return;
    pending=request;
    const id=++generation;
    try {
      const data=await api('/area?'+request);
      if (disposed || id!==generation) return;
      bounds=box; unavailable=false;
      const [rx,ry]=extent();
      loaded=bound(x-rx)>=box.x0 && bound(x+rx)<=box.x1 && bound(y-ry)>=box.y0 && bound(y+ry)<=box.y1; truncated=data.truncated;
      visited=new Set(data.tiles.map(t=>key(...t)));
      marks=new Map();
      for (const c of data.creatures) {
        const k=key(c.x,c.y);
        if (!marks.has(k)) marks.set(k,[]);
        marks.get(k).push(onAtlas(c));
      }
      showLocal(); schedule();
    } catch { if (!disposed && id===generation) { unavailable=true; showLocal(); schedule(); } }
    finally { if (id===generation) pending=null; }
  }
  function schedule() {
    if (!raf && !disposed) raf=requestAnimationFrame(draw);
  }
  function draw() {
    raf=0;
    const [a,b]=extent();
    const size=scale>420?768:scale>198?384:scale>98?192:96;
    const images=!density && scale>=64;
    prune(j=>images && j.size===size && Math.abs(j.x-x)<=a && Math.abs(j.y-y)<=b);
    cells=[]; hits=[];
    g.fillStyle='#080f13'; g.fillRect(0,0,w,height);
    g.font='11px monospace'; g.textBaseline='middle';
    let count=0, opened=0;
    // Centre first, so the workers always serve the next inspection first.
    for(let ring=0;ring<=Math.max(a,b);ring++) {
      for(let j=-Math.min(b,ring);j<=Math.min(b,ring);j++) {
        const edge=Math.min(a,ring);
        if (ring>a && Math.abs(j)<ring) continue;
        for(let i=-edge;i<=edge;i+=Math.abs(j)===ring?1:Math.max(1,edge*2)) {
          const tx=x+i, ty=y+j;
          if (!validCoord(tx)||!validCoord(ty)) continue;
          const sx=w/2+(i-dx)*scale, sy=height/2+(j-dy)*scale, r=scale/2;
          if (sx<-r||sx>w+r||sy<-r||sy>height+r) continue;
          const k=key(tx,ty), info=tileInfo(tx,ty), selected=!i&&!j;
          const image=images ? peek(tx,ty,size) : null;
          const list=marks.get(k)||[];
          cells.push({info,sx,sy,r,image,list});
          const l=sx-r,t=sy-r;
          g.fillStyle=colours[info.realm];
          g.globalAlpha=density?.48:1;
          g.fillRect(l+1,t+1,scale-2,scale-2);
          if(image) {
            g.globalAlpha=selected||hover===k?1:.62;
            g.drawImage(image,l+2,t+2,scale-4,scale-4);
          }
          g.globalAlpha=1;
          if (selected || hover===k) {
            g.strokeStyle=selected?'#a1eddb':'#d4e2dc'; g.lineWidth=selected?2:1;
            g.strokeRect(l+1,t+1,scale-2,scale-2);
          }
          if (scale>128) {
            const label=tx+'  /  '+ty;
            g.fillStyle='#071013d9'; g.fillRect(l+8,t+8,g.measureText(label).width+14,21);
            g.fillStyle=selected?'#a1eddb':'#d4e2dc'; g.fillText(label,l+15,t+19);
          }
          if (visited.has(k)) {
            opened++;
            if (!images && !list.length) circle(sx,sy,3,'#82bdb6');
          }
          count+=list.length;
        }
      }
    }
    for(const cell of cells) {
      const {sx,sy,list}=cell;
      if(!list.length) continue;
      if (!images) {
        const radius=Math.min(scale*.43,8+Math.log2(list.length)*3);
        circle(sx,sy,radius,'#ffc47e',true);
        g.fillStyle='#10171a'; g.textAlign='center'; g.fillText(list.length,sx,sy+1); g.textAlign='left';
        hits.push({sx,sy,r:radius,c:list.length===1?list[0]:null});
      } else for(const c of list) {
        const u=sx+(c.cx-.5)*scale,v=sy+(c.cy-.5)*scale,r=Math.max(8,c.r*scale);
        circle(u,v,r,'#070d10',false,4); circle(u,v,r,'#ffc47e',false,2);
        if (scale>148) {
          g.fillStyle='#ffc47e'; g.fillRect(u-37,v+r-6,74,18);
          g.fillStyle='#10171a'; g.fillText(accession(c.id),u-30,v+r+4);
        }
        hits.push({sx:u,sy:v,r,c});
      }
    }
    const value=unavailable?'Records unavailable':truncated?'Partial data · zoom in':loaded?count+(count===1?' record  /  ':' records  /  ')+opened+' opened':'Loading records…';
    if(readout.textContent!==value) readout.textContent=value;
  }
  function circle(u,v,r,colour,fill=false,width=1) {
    g.beginPath(); g.arc(u,v,r,0,2*Math.PI);
    if(fill){g.fillStyle=colour;g.fill();}
    else {g.strokeStyle=colour;g.lineWidth=width;g.stroke();}
  }

  function move(u,v) {
    dx+=u; dy+=v;
    const i=Math.round(dx), j=Math.round(dy);
    x=bound(x+i); y=bound(y+j); dx-=i; dy-=j;
    hover=null; changed();
  }
  function zoom(f,u=w/2,v=height/2) {
    const prev=scale;
    scale=clamp(scale*f,Math.max(22,w/94,height/94),720);
    move((u-w/2)*(1/prev-1/scale),(v-height/2)*(1/prev-1/scale));
  }
  function at(u,v) {
    return [bound(x+Math.round(dx+(u-w/2)/scale)),bound(y+Math.round(dy+(v-height/2)/scale))];
  }
  const pointers=new Map();
  let start;
  cv.onpointerdown=e=>{
    if(e.button!==0) return;
    cv.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,e);
    start=pointers.size===1?e:null;
  };
  const distance=([a,b])=>Math.hypot(a.offsetX-b.offsetX,a.offsetY-b.offsetY);
  cv.onpointermove=e=>{
    const prev=pointers.get(e.pointerId);
    if(!prev) {
      const k=key(...at(e.offsetX,e.offsetY));
      if(hover!==k){hover=k;schedule();}
      return;
    }
    const old=[...pointers.values()];
    pointers.set(e.pointerId,e);
    if(pointers.size===2) {
      const pair=[...pointers.values()];
      zoom(distance(pair)/Math.max(1,distance(old)),(pair[0].offsetX+pair[1].offsetX)/2,(pair[0].offsetY+pair[1].offsetY)/2);
    }
    if(start && Math.hypot(e.clientX-start.clientX,e.clientY-start.clientY)<5) return;
    const base=start||prev;
    start=null;
    move((base.clientX-e.clientX)/scale/pointers.size,(base.clientY-e.clientY)/scale/pointers.size);
  };
  cv.onpointerleave=()=>{hover=null;schedule();};
  cv.onpointercancel=e=>{pointers.delete(e.pointerId);start=null;};
  cv.onpointerup=e=>{
    pointers.delete(e.pointerId);
    if (!start) return;
    start=null; persist();
    const u=e.offsetX,v=e.offsetY;
    const hit=hits.findLast(p=>Math.hypot(p.sx-u,p.sy-v)<=Math.max(12,p.r) ||
      (!density && scale>148 && Math.abs(p.sx-u)<37 && Math.abs(p.sy+p.r+3-v)<10));
    if(hit?.c) go('/c/'+hit.c.id);
    else if(hit) {jump(...at(u,v));layer(false);}
    else open(...at(u,v));
  };
  cv.onwheel=e=>{
    e.preventDefault();
    if(scale===720 && e.deltaY<0 && !density) return open(...at(e.offsetX,e.offsetY));
    zoom(Math.exp(-clamp(e.deltaY*(e.deltaMode?24:1)*(e.ctrlKey?.009:.002),-.55,.55)),e.offsetX,e.offsetY);
  };
  cv.onkeydown=e=>{
    const dir={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
    if(dir) move(...dir);
    else if(e.key==='Enter') open(x,y);
    else if(['+','=','-'].includes(e.key)) zoom(e.key==='-'?.69:1.45);
    else return;
    e.preventDefault();
  };
  function resize() {
    w=cv.clientWidth; height=cv.clientHeight;
    const ratio=Math.min(2,devicePixelRatio);
    cv.width=w*ratio; cv.height=height*ratio;
    g.setTransform(ratio,0,0,ratio,0,0);
    changed();
  }
  const observer=new ResizeObserver(resize);
  observer.observe(scope);
  const off=onReady(job=>{if(!job.zoom && !density && job.size<=768) schedule();});
  resize(); layer(density); cancelAnimationFrame(raf); draw(); load();
  api('/top').then(({fresh})=>{
    if(disposed) return;
    recent.replaceChildren(...fresh.slice(0,4).map(c=>h('div',{},
      h('a',{href:'/c/'+c.id,'data-nav':true},creatureCanvas(c,90),h('span',{},c.name,h('small',{},accession(c.id)))),
      btn('Locate',()=>jump(c.x,c.y),'Locate '+c.name))));
  }).catch(()=>{recent.textContent='Catalogue unavailable';});
  return ()=>{lastArea={marks,visited,truncated,url:lastURL}; disposed=true; observer.disconnect(); off(); clearTimeout(timer);cancelAnimationFrame(raf);prune(()=>false);};
}
