import { h, api, creatureCard, fmt } from '../app.js';
import { accession, projection } from '../observation.js';
import { REALMS, tileInfo } from '../mk1.js';
import { pins } from '../quest.js';

export default function catalogue(view) {
  const results = h('section', {}, 'Loading records…');
  const chart = h('div', { class:'profile' });
  const summary = h('p',{class:'mu',role:'status'});
  const query = h('input',{type:'search',placeholder:'Name, observer or MK number', 'aria-label':'Search catalogue',oninput:filter});
  const region = h('select',{'aria-label':'Region',onchange:filter},h('option',{value:''},'All regions'),
    REALMS.map(r=>h('option',{},r.name)));
  const saved = h('button',{'aria-pressed':'false',onclick:()=>{
    saved.setAttribute('aria-pressed',String(saved.getAttribute('aria-pressed')!=='true')); filter();
  }},'Saved');
  const more = h('button',{hidden:true,onclick:append},'More records');
  view.append(h('div',{class:'wrap ledger'},
    h('div',{class:'kicker'},'Observations  /  Open data'),
    h('h1',{},'Catalogue'),
    h('div',{class:'switcher'},query,region,saved,h('a',{href:'/api/export.json',download:'mirrorkin.json'},'JSON ↓')),
    summary,chart,results,more));
  let all=[], filtered=[], offset=0;
  api('/export.json').then(({creatures})=>{
    if (!results.isConnected) return;
    all=creatures.reverse().map(c=>c.region ? c : {...c,...projection(c),region:tileInfo(c.x,c.y).realmName});
    filter();
  }).catch(()=>{results.textContent='Could not load the catalogue.';});
  function filter() {
    const ids=new Set(pins());
    const term=query.value.trim().toLowerCase();
    filtered=all.filter(c=>(!region.value || c.region===region.value) &&
      (saved.getAttribute('aria-pressed')==='false' || ids.has(c.id)) &&
      [c.name,c.explorer,c.accession].some(v=>v.toLowerCase().includes(term)));
    const bins=Array(10).fill(0);
    const fields=new Set();
    for(const c of filtered) {
      fields.add(c.x+','+c.y);
      bins[Math.min(9,Math.floor(Math.abs(c.rootU-.5)*20))]++;
    }
    summary.textContent=fmt(filtered.length)+(filtered.length===1?' record in ':' records in ')+fmt(fields.size)+(fields.size===1?' field':' fields')+' · One number per registered find.';
    const max=Math.max(1,...bins);
    chart.hidden=!filtered.length;
    chart.replaceChildren(h('h2',{},'Distance from the mirror axis'),
      h('div',{class:'bins'},bins.map((n,i)=>{
        const bar=h('div',{title:i*5+'–'+(i+1)*5+'% of field width'},fmt(n));
        bar.style.setProperty('--share',n/max*100+'%');
        return bar;
      })),
      h('div',{class:'axis'},'Centre',h('span',{},'Outer edge')),
      h('small',{class:'mu'},'Both halves combined in 5% intervals. Counts reflect where observers chose to look and mark.'));
    results.className='grid';
    results.replaceChildren();
    if(!filtered.length) results.textContent='No matching records.';
    offset=0; append();
  }
  function append() {
    results.append(...filtered.slice(offset,offset+12).map(c=>creatureCard(c,accession(c.id)+' · '+c.explorer)));
    offset+=12;
    more.hidden=offset>=filtered.length;
  }
}
