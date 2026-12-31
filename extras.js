// Added by Tanvirul86: tabs, history, sample, paste, live mode, text size
(()=>{
const $=id=>document.getElementById(id), box=$('inputText');
const el=(t,p={})=>Object.assign(document.createElement(t),p);
const btn=(label,fn)=>el('button',{type:'button',className:'soft',textContent:label,onclick:fn});
const work=document.querySelector('.work'), search=$('abbrSearch').closest('.card');
const hist=el('div',{className:'card'}), list=el('div');
hist.append(el('h2',{textContent:'History (this session)'}),list);
list.textContent='No conversions yet.';
const help=el('div',{className:'card',innerHTML:'<h2>Help</h2><p>Type, paste or drop a file, then choose Abbreviate or Deabbreviate.</p><p><b>Ctrl+Enter</b> abbreviates. <b>Ctrl+Shift+Enter</b> deabbreviates.</p><p>Tap a highlighted word to change it.</p>'});
work.after(hist,help);
const tabs={Converter:work,Search:search,History:hist,Help:help}, nav=el('nav',{className:'tabs'});
const show=name=>{for(const k in tabs)tabs[k].hidden=k!==name;[...nav.children].forEach(b=>b.setAttribute('aria-current',b.textContent===name));};
Object.keys(tabs).forEach(k=>nav.append(el('button',{type:'button',textContent:k,onclick:()=>show(k)})));
document.querySelector('.header').after(nav);
const saved=el('div',{className:'stat-box',textContent:'Characters saved: 0'});
document.querySelector('.stats').append(saved);
const record=()=>{const i=box.value,o=$('outputText').value;if(!i.trim()||!o)return;
saved.textContent='Characters saved: '+Math.max(0,i.length-o.length);
if(list.firstChild&&list.firstChild.nodeType===3)list.textContent='';
if(list.firstChild&&list.firstChild.title===o)return;
const item=btn(o.slice(0,80),()=>{box.value=i;box.dispatchEvent(new Event('input'));show('Converter');});
item.title=o;item.classList.add('item');list.prepend(item);while(list.children.length>10)list.lastChild.remove();};
document.querySelectorAll('.abbr-btn,.deabbr-btn').forEach(b=>b.addEventListener('click',record));
const bar=el('div',{className:'button-group tools'});
const set=v=>{box.value=v;box.dispatchEvent(new Event('input'));};
let size=16;const zoom=d=>{size=Math.min(24,Math.max(13,size+d));box.style.fontSize=$('resultPreview').style.fontSize=size+'px';};
bar.append(btn('Sample text',()=>set('The battalion commander will attend the headquarters conference.')),
btn('Paste',async()=>{try{set(await navigator.clipboard.readText())}catch(e){box.focus()}}),
btn('A−',()=>zoom(-1)),btn('A+',()=>zoom(1)));
const live=el('input',{type:'checkbox'}), lab=el('label',{className:'live'});
lab.append(live,' Live abbreviate');bar.append(lab);box.before(bar);
let timer;box.addEventListener('input',()=>{clearTimeout(timer);if(live.checked)timer=setTimeout(()=>{if(box.value.trim())abbreviateText()},600);});
show('Converter');
})();
