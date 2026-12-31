// Added by Tanvirul86: tabs, history, sample, paste, live mode, text size
(()=>{
const $ = id => document.getElementById(id);
const box = $('inputText'), out = $('outputText'), preview = $('resultPreview'), list = $('historyList');

// Tabs
const tabs = [...document.querySelectorAll('[data-tab]')];
const show = name => tabs.forEach(b => {
    const on = b.dataset.tab === name;
    b.setAttribute('aria-current', on);
    $('tab-' + b.dataset.tab).hidden = !on;
});
tabs.forEach(b => b.addEventListener('click', () => show(b.dataset.tab)));

// Theme
$('themeToggle').addEventListener('click', () => {
    toggleMode();
    try{ localStorage.setItem('theme', document.body.classList.contains('dark') ? 'dark' : 'light'); }catch(e){}
});

// Conversion and history
const setInput = v => { box.value = v; box.dispatchEvent(new Event('input')); };
const convert = back => {
    clearTimeout(timer);
    if(back){ deabbreviateText(); } else { abbreviateText(); }
    reveal();
    record(back);
};
// Changed words light up one after another after a conversion
let revealTimer;
const reveal = () => {
    preview.querySelectorAll('.changed-word').forEach((w, i) => w.style.setProperty('--i', Math.min(i, 24)));
    preview.classList.add('fresh');
    clearTimeout(revealTimer);
    revealTimer = setTimeout(() => preview.classList.remove('fresh'), 1900);
};
const record = back => {
    const input = box.value, output = out.value;
    if(!input.trim() || !output){ return; }
    const first = list.querySelector('.item');
    if(first && first.dataset.key === back + output){ return; }
    if(!first){ list.textContent = ''; }
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'item';
    item.dataset.key = back + output;
    const kind = document.createElement('small'), text = document.createElement('span');
    kind.textContent = back ? 'Deabbreviated' : 'Abbreviated';
    text.textContent = output.slice(0, 200);
    item.append(kind, text);
    item.addEventListener('click', () => { setInput(input); show('converter'); convert(back); });
    list.prepend(item);
    while(list.children.length > 10){ list.lastChild.remove(); }
};
$('abbrBtn').addEventListener('click', () => convert(false));
$('deabbrBtn').addEventListener('click', () => convert(true));
box.addEventListener('keydown', e => {
    if(e.key === 'Enter' && (e.ctrlKey || e.metaKey)){ e.preventDefault(); convert(e.shiftKey); }
});

// Keep the result pane in step with the converter
const sync = () => {
    const has = !!out.value;
    preview.classList.toggle('empty', !has);
    document.querySelectorAll('.needs-result').forEach(b => { b.disabled = !has; });
    const longest = Math.max(box.value.length, out.value.length, 1);
    $('barIn').style.width = has ? box.value.length / longest * 100 + '%' : 0;
    $('barOut').style.width = has ? out.value.length / longest * 100 + '%' : 0;
    $('savedCount').textContent = has ? Math.max(0, box.value.length - out.value.length) : 0;
};
new MutationObserver(sync).observe(preview, {childList:true, characterData:true, subtree:true});

// Search shortcuts
document.addEventListener('keydown', e => {
    const search = $('abbrSearch');
    if(e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.target.closest('input,textarea')){ e.preventDefault(); search.focus(); }
    if(e.key === 'Escape' && e.target.closest('.finder')){ e.target.blur(); }
});

// Live mode
let timer;
const live = $('liveMode');
const queueLive = () => {
    clearTimeout(timer);
    if(live.checked){ timer = setTimeout(() => { if(box.value.trim()){ abbreviateText(); } }, 600); }
};
box.addEventListener('input', queueLive);
live.addEventListener('change', queueLive);

// Input tools
$('sampleBtn').addEventListener('click', () => setInput('The battalion commander will attend the headquarters conference.'));
$('pasteBtn').addEventListener('click', async () => {
    try{ setInput(await navigator.clipboard.readText()); }
    catch(e){ box.focus(); showMessage('Clipboard is blocked. Press Ctrl+V to paste.'); }
});
let size = 17;
const zoom = d => {
    size = Math.min(26, Math.max(13, size + d));
    document.documentElement.style.setProperty('--text-size', size + 'px');
};
$('smaller').addEventListener('click', () => zoom(-1));
$('larger').addEventListener('click', () => zoom(1));

// Files: chosen or dropped
const file = $('fileInput'), pane = $('inputPane'), fileHint = $('fileName').textContent;
const readFile = () => {
    $('fileName').textContent = file.files[0] ? file.files[0].name : fileHint;
    if(file.files[0]){ loadFileText(); }
};
file.addEventListener('change', readFile);
// Clearing first lets the same file be opened twice in a row
file.addEventListener('click', () => { file.value = ''; });
const hasFile = e => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
pane.addEventListener('dragover', e => { if(hasFile(e)){ e.preventDefault(); pane.classList.add('dropping'); } });
pane.addEventListener('dragleave', e => { if(!pane.contains(e.relatedTarget)){ pane.classList.remove('dropping'); } });
pane.addEventListener('drop', e => {
    pane.classList.remove('dropping');
    if(!hasFile(e)){ return; }
    e.preventDefault();
    file.files = e.dataTransfer.files;
    readFile();
});
const baseClear = clearAll;
clearAll = () => { baseClear(); $('fileName').textContent = fileHint; };
})();
