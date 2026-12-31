// Officers tab. Ships with made-up records only.
// A list opened from the device is saved in this browser only (IndexedDB) and is never uploaded.
// "Remove list" deletes it.
// Never commit a real Army List to this repository: it is public.
(()=>{
const $ = id => document.getElementById(id);
const box = $('officerSearch'), results = $('officerResults'), status = $('officerStatus'), source = $('officerSource'), file = $('officerFile'), reset = $('officerReset');
const PAGE = 40;

// Record: number, name, honours, course, arm, rank, birth, commission, seniority, retirement (service), retirement (age), note, page, photo index
// Birth and retirement dates are blanked on load and never shown
const HIDDEN = [6, 9, 10];
const ranks = [['LIEUTENANT', 2], ['CAPTAIN', 6], ['MAJOR', 12], ['LIEUTENANT COLONEL', 20]];
const arms = ['Infantry', 'Artillery', 'Engineers', 'Signals', 'Armoured'];
const words = 'Alpha Bravo Charlie Delta Echo Foxtrot Golf Hotel India Juliett Kilo Lima Mike November Oscar Papa Quebec Romeo Sierra Tango Uniform Victor Whiskey Xray Yankee Zulu'.split(' ');
const dummy = words.map((word, i) => {
    const [rank, served] = ranks[i % 4], joined = 2026 - served, day = String(i + 1).padStart(2, '0');
    return ['TEST-' + (1001 + i), 'Dummy Officer ' + word, '', 'Test Course ' + (i % 9 + 1), arms[i % 5], rank,
        '', day + '-06-' + joined, day + '-06-2025', '', '', 'Made-up record for testing', i + 1, -1];
});

let people = [], photos = [], found = [], shown = 0;
const clean = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const make = (tag, text, cls) => { const e = document.createElement(tag); if(text){ e.textContent = text; } if(cls){ e.className = cls; } return e; };

const use = (records, images, label, own) => {
    people = records.map(r => ({r:r.map((v, i) => HIDDEN.includes(i) ? '' : v), name:clean(r[1]), number:clean(r[0])}));
    photos = images;
    source.textContent = label;
    reset.hidden = !own;
    box.value = '';
    search();
};
const search = () => {
    const words = clean(box.value).split(' ').filter(Boolean);
    results.textContent = '';
    shown = 0;
    if(!words.length){ found = []; status.textContent = people.length.toLocaleString('en-US') + ' officers listed. Type a number or a name.'; return; }
    const all = words.join(' '), digits = /^\d+$/.test(all);
    const score = p => {
        if(p.number === all || p.number.split(' ')[1] === all){ return 0; }
        if(p.number.startsWith(all) || (digits && (p.number.split(' ')[1] || '').startsWith(all))){ return 1; }
        if(digits){ return p.number.includes(all) ? 4 : 9; }
        if(!words.every(w => p.name.includes(w))){ return 9; }
        return words.every(w => p.name.split(' ').some(n => n.startsWith(w))) ? 2 : 3;
    };
    found = people.map(p => [score(p), p]).filter(x => x[0] < 9).sort((a, b) => a[0] - b[0] || a[1].name.localeCompare(b[1].name)).map(x => x[1]);
    status.textContent = found.length ? found.length.toLocaleString('en-US') + (found.length === 1 ? ' officer found' : ' officers found') : 'No officer found. Check the number, or try one word of the name.';
    more();
};
const card = ({r}) => {
    const [number, name, honours, course, arm, rank, , commission, seniority, , , note, , photo] = r;
    const item = make('article', '', 'officer'), head = make('div', '', 'officer-head'), who = make('div');
    let face = make('div', String(name).split(' ').slice(-2).map(w => w[0]).join(''), 'face');
    if(/^[A-Za-z0-9+/=]+$/.test(photos[photo] || '')){ face = make('img', '', 'face'); face.alt = ''; face.src = 'data:image/jpeg;base64,' + photos[photo]; }
    const job = String(rank).toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase());
    who.append(make('h3', name), make('b', number), make('div', [job, arm].filter(Boolean).join(', ')));
    head.append(face, who);
    const facts = make('dl');
    for(const [label, value] of [['Commission', commission], ['Seniority in rank', seniority], ['Course', course]]){
        if(value){ const pair = make('div'); pair.append(make('dt', label), make('dd', value)); facts.append(pair); }
    }
    item.append(head);
    if(honours){ item.append(make('p', honours)); }
    item.append(facts);
    if(note){ item.append(make('p', note, 'note')); }
    return item;
};
const more = () => {
    const next = found.slice(shown, shown + PAGE);
    shown += next.length;
    results.append(...next.map(card));
    if(shown < found.length){
        const b = make('button', 'Show more (' + (found.length - shown) + ' left)', 'soft');
        b.type = 'button';
        b.addEventListener('click', () => { b.remove(); more(); });
        results.append(b);
    }
};

// Saved list
const store = (mode, work) => new Promise((done, fail) => {
    const open = indexedDB.open('officer-list', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('list');
    open.onerror = () => fail(open.error);
    open.onsuccess = () => {
        const db = open.result, tx = db.transaction('list', mode), request = work(tx.objectStore('list'));
        tx.oncomplete = () => { db.close(); done(request.result); };
        tx.onerror = tx.onabort = () => { db.close(); fail(tx.error); };
    };
});
const SAVED = 'Your list is saved in this browser only. Anyone who can unlock this device can open it.';

const useDummy = () => use(dummy, [], 'Dummy data for testing. These are not real officers.', false);
box.addEventListener('input', search);
reset.addEventListener('click', async () => {
    try{ await store('readwrite', s => s.delete('current')); }
    catch(e){ showMessage('The list could not be removed. Clear this site\'s browser data.'); return; }
    useDummy();
    showMessage('List removed from this browser');
});
file.addEventListener('click', () => { file.value = ''; });
file.addEventListener('change', async () => {
    if(!file.files[0]){ return; }
    try{
        // DOMParser does not run scripts in the opened file
        const page = new DOMParser().parseFromString(await file.files[0].text(), 'text/html');
        const records = JSON.parse(page.getElementById('d').textContent);
        const images = JSON.parse((page.getElementById('p') || {textContent:'[]'}).textContent);
        if(!records.length || !records.every(r => Array.isArray(r) && r.length > 5)){ throw new Error('format'); }
        use(records, images, 'Your list is open.', true);
        try{
            // Hidden dates are already blanked in people
            await store('readwrite', s => s.put({records:people.map(p => p.r), photos}, 'current'));
            if(navigator.storage && navigator.storage.persist){ navigator.storage.persist(); }
            source.textContent = SAVED;
        }catch(e){ source.textContent = 'Your list is open, but this browser could not save it. Select it again after a reload.'; }
    }catch(e){ showMessage('This file is not an Army List search page'); }
});
useDummy();
store('readonly', s => s.get('current')).then(saved => {
    if(saved && reset.hidden){ use(saved.records, saved.photos, SAVED, true); }
}).catch(() => {});
})();
