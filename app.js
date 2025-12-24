// Main app logic
(function(){
  // state
  const store = loadAll();
  const ui = {
    tabs: document.querySelectorAll('.tab'),
    pages: document.querySelectorAll('.page'),
    dayPicker: document.getElementById('dayPicker'),
    dateDisplay: document.getElementById('dateDisplay'),
    remainCement: document.getElementById('remainCement'),
    lastQuarry: document.getElementById('lastQuarry'),
    lastStone: document.getElementById('lastStone'),
    gensetDiesel: document.getElementById('gensetDiesel'),
    gensetOil: document.getElementById('gensetOil'),
    oilIndicator: document.getElementById('oilIndicator'),
    buyQuarry: document.getElementById('buyQuarry'),
    buyStone: document.getElementById('buyStone'),
    usedCement: document.getElementById('usedCement'),
    buyCementChk: document.getElementById('buyCementChk'),
    boughtCement: document.getElementById('boughtCement'),
    gensetHours: document.getElementById('gensetHours'),
    buyDieselChk: document.getElementById('buyDieselChk'),
    dieselLiters: document.getElementById('dieselLiters'),
    dieselNewHours: document.getElementById('dieselNewHours'),
    newOilChk: document.getElementById('newOilChk'),
    blockSize: document.getElementById('blockSize'),
    palletSize: document.getElementById('palletSize'),
    blockInput: document.getElementById('blockInput'),
    addToSum: document.getElementById('addToSum'),
    outSum: document.getElementById('outSum'),
    blockType: document.getElementById('blockType'),
    endSum: document.getElementById('endSum'),
    undoSum: document.getElementById('undoSum'),
    restartSum: document.getElementById('restartSum'),
    saveDay: document.getElementById('saveDay'),
    exportAll: document.getElementById('exportAll'),
    exportDay: document.getElementById('exportDay'),
    exportWeek: document.getElementById('exportWeek'),
    exportMonth: document.getElementById('exportMonth'),
    importFiles: document.getElementById('importFiles'),
    importBtn: document.getElementById('importBtn'),
    printBtn: document.getElementById('printBtn')
  };

  let currentDate = DateUtil.todayStr();
  let sumStack = [];
  let lastSum = 0;

  // init
  function init(){
    setupTabs();
    ui.dayPicker.value = currentDate;
    ui.dateDisplay.textContent = new Date().toLocaleString('ar-EG', {weekday:'long', year:'numeric', month:'short', day:'numeric'});
    loadControlPanel();
    setupEvents();
    updatePallet();
    registerServiceWorker();
    requestNotificationPermission();
    // hourly autosave
    setInterval(()=>{ saveAll(store); console.log('Auto-saved'); }, 3600*1000);
    // check 9PM notification every minute
    setInterval(checkNightReminder, 60*1000);
  }

  function setupTabs(){
    ui.tabs.forEach(btn=>btn.addEventListener('click', ()=>{
      ui.tabs.forEach(b=>b.classList.remove('active'));
      btn.classList.add('active');
      const target = btn.dataset.target;
      ui.pages.forEach(p=>p.classList.toggle('active', p.id===target));
    }));
  }

  function loadControlPanel(){
    const today = store[DateUtil.todayStr()] || {};
    ui.remainCement.textContent = today.remainCement || 0;
    ui.lastQuarry.textContent = today.lastQuarry || '—';
    ui.lastStone.textContent = today.lastStone || '—';
    ui.gensetDiesel.textContent = today.gensetSinceDiesel || 0;
    ui.gensetOil.textContent = today.gensetSinceOil || 0;
    updateOilIndicator(today.gensetSinceOil || 0);
  }

  function updateOilIndicator(val){
    // gradient from green(0) to red(200). cap at 200
    const capped = Math.min(200, val);
    const pct = capped/200;
    const from = {r:15,g:200,b:0};
    const to = {r:220,g:20,b:20};
    const r = Math.round(from.r + (to.r-from.r)*pct);
    const g = Math.round(from.g + (to.g-from.g)*pct);
    const b = Math.round(from.b + (to.b-from.b)*pct);
    ui.oilIndicator.style.background = `linear-gradient(90deg, rgb(${r},${g},${b}), rgba(0,0,0,0))`;
  }

  function setupEvents(){
    ui.buyCementChk.addEventListener('change', ()=> ui.boughtCement.disabled = !ui.buyCementChk.checked);
    ui.buyDieselChk.addEventListener('change', ()=>{ ui.dieselLiters.disabled = !ui.buyDieselChk.checked; ui.dieselNewHours.disabled = !ui.buyDieselChk.checked; });
    ui.newOilChk.addEventListener('change', ()=>{});
    ui.blockSize.addEventListener('change', updatePallet);
    ui.addToSum.addEventListener('click', addToSum);
    ui.endSum.addEventListener('click', endSum);
    ui.undoSum.addEventListener('click', undoLast);
    ui.restartSum.addEventListener('click', restartSum);
    ui.saveDay.addEventListener('click', saveDay);
    ui.dayPicker.addEventListener('change', onPickDate);
    ui.exportAll.addEventListener('click', ()=>{ downloadFile('BlockFlow_all.json', JSON.stringify(store,null,2)); });
    ui.exportDay.addEventListener('click', ()=>{ const d=ui.dayPicker.value; downloadFile(`BlockFlow_${d}.json`, JSON.stringify({[d]:store[d]||{}},null,2)); });
    ui.exportWeek.addEventListener('click', exportWeek);
    ui.exportMonth.addEventListener('click', exportMonth);
    ui.importBtn.addEventListener('click', importFiles);
    ui.printBtn.addEventListener('click', printMonth);
  }

  function updatePallet(){ const s = ui.blockSize.value; const p = s==='4'?14:(s==='6'?10:8); ui.palletSize.value = p; }

  function addToSum(){ const v = Number(ui.blockInput.value)||0; if(v<=0) return; const out = Number(ui.outSum.textContent)||0; ui.outSum.textContent = out+v; sumStack.push(v); ui.blockInput.value=''; }
  function endSum(){ const v = Number(ui.blockInput.value)||0; if(v>0){ addToSum(); } lastSum = Number(ui.outSum.textContent)||0; alert('العدد الإجمالي للبلوكس: '+lastSum); }
  function undoLast(){ if(!sumStack.length) return; const last = sumStack.pop(); const out = Number(ui.outSum.textContent)||0; ui.outSum.textContent = Math.max(0, out-last); }
  function restartSum(){ if(!confirm('هل أنت متأكد من إعادة بداية الجمع؟')) return; sumStack=[]; ui.outSum.textContent='0'; }

  function saveDay(){ const date = ui.dayPicker.value; if(!date) return alert('اختر تاريخ');
    const isFuture = new Date(date) > new Date();
    if(isFuture){ // only allow storing if it's tomorrow and today is closed
      const today = DateUtil.todayStr();
      if(date !== DateUtil.addDays(today,1)) return alert('التخزين للتواريخ المستقبلية غير مسموح');
      // allow only if today was closed
      if(!(store[today] && store[today].closed)) return alert('لا يمكن حفظ غدًا إلا بعد إغلاق اليوم الحالي');
    }

    const entry = store[date] || {};
    const buyQ = Number(ui.buyQuarry.value)||0;
    const buyS = Number(ui.buyStone.value)||0;
    const usedC = Number(ui.usedCement.value)||0;
    if(ui.buyCementChk.checked){ const bought = Number(ui.boughtCement.value)||0; entry.remainCement = (entry.remainCement||0) + bought - usedC; } else { entry.remainCement = (entry.remainCement||0) - usedC; }
    entry.usedCement = usedC;
    if(buyQ>0){ entry.buyQuarry = (entry.buyQuarry||0)+buyQ; entry.lastQuarry = date; }
    if(buyS>0){ entry.buyStone = (entry.buyStone||0)+buyS; entry.lastStone = date; }
    const gHours = Number(ui.gensetHours.value)||0;
    entry.gensetHours = gHours;
    // separate accumulators
    entry.gensetSinceDiesel = (entry.gensetSinceDiesel||0) + gHours;
    entry.gensetSinceOil = (entry.gensetSinceOil||0) + gHours;
    if(ui.buyDieselChk.checked){ const liters = Number(ui.dieselLiters.value)||0; const afterHours = Number(ui.dieselNewHours.value)||0; entry.dieselLiters = liters; entry.gensetSinceDiesel = afterHours; }
    if(ui.newOilChk.checked){ entry.gensetSinceOil = 0; }

    // blocks
    const size = ui.blockSize.value;
    const pallet = Number(ui.palletSize.value)||0;
    const allBlocks = pallet * (Number(prompt('كم عدد الطبلية لهذا القياس الآن؟', '0'))||0);
    const outSum = Number(ui.outSum.textContent)||0;
    if(ui.blockType.value === 'bad'){
      // bad given as outSum
      if(size==='4') { entry.total4 = (entry.total4||0) + (allBlocks - outSum); entry.bad4 = (entry.bad4||0) + outSum; }
      else if(size==='6'){ entry.total6 = (entry.total6||0) + (allBlocks - outSum); entry.bad6 = (entry.bad6||0) + outSum; }
      else { entry.total8 = (entry.total8||0) + (allBlocks - outSum); entry.bad8 = (entry.bad8||0) + outSum; }
    } else {
      // good
      if(size==='4') { entry.total4 = (entry.total4||0) + outSum; }
      else if(size==='6'){ entry.total6 = (entry.total6||0) + outSum; }
      else { entry.total8 = (entry.total8||0) + outSum; }
    }

    entry.closed = true;
    store[date] = entry;
    saveAll(store);
    alert('تم حفظ يوم '+date);
    loadControlPanel();
  }

  function onPickDate(){ const d = ui.dayPicker.value; const rec = store[d] || {}; // populate form
    ui.buyQuarry.value = rec.buyQuarry||0;
    ui.buyStone.value = rec.buyStone||0;
    ui.usedCement.value = rec.usedCement||0;
    ui.boughtCement.value = 0; ui.buyCementChk.checked=false; ui.boughtCement.disabled=true;
    ui.gensetHours.value = rec.gensetHours||0;
    ui.buyDieselChk.checked=false; ui.dieselLiters.disabled=true; ui.dieselNewHours.disabled=true;
    ui.newOilChk.checked=false;
    ui.outSum.textContent = 0; sumStack=[]; lastSum=0;
  }

  function exportWeek(){ const d = ui.dayPicker.value || DateUtil.todayStr(); // week Monday->Saturday
    const start = getMonday(d); const dates=[]; for(let i=0;i<6;i++){ dates.push(DateUtil.addDays(start,i)); }
    const subset = {}; dates.forEach(x=> subset[x] = store[x] || {});
    downloadFile(`BlokFlow_${start}_to_${dates[dates.length-1]}.json`, JSON.stringify(subset,null,2));
  }
  function getMonday(dStr){ const d = new Date(dStr); const day = (d.getDay()+6)%7; d.setDate(d.getDate()-day); return DateUtil.format(d); }
  function exportMonth(){ const d = ui.dayPicker.value || DateUtil.todayStr(); const dt = new Date(d); const start = new Date(dt.getFullYear(), dt.getMonth(), 1); const end = new Date(dt.getFullYear(), dt.getMonth()+1,0); const subset = {}; for(let dd = new Date(start); dd<=end; dd.setDate(dd.getDate()+1)){ const s = DateUtil.format(new Date(dd)); subset[s] = store[s]||{}; }
    downloadFile(`BlokFlow_${DateUtil.format(start)}_to_${DateUtil.format(end)}.json`, JSON.stringify(subset,null,2));
  }

  async function importFiles(){ const files = ui.importFiles.files; if(!files.length) return alert('اختر ملف/ملفات');
    for(const f of files){ const txt = await f.text(); let imported;
      try{ imported = JSON.parse(txt); }catch(e){ alert('ملف '+f.name+' ليس json صالح'); continue; }
      // imported may contain multiple dates
      for(const date in imported){ const incoming = imported[date]||{}; const existing = store[date]||{};
        // smart replace rules
        const incomingZero = isAllZero(incoming); const existingZero = isAllZero(existing);
        if(existingZero && !incomingZero){ store[date] = incoming; }
        else if(!existingZero && incomingZero){ /* keep existing */ }
        else if(!existingZero && !incomingZero){ // conflict
          // ask user for this date
          const keep = confirm(`تعارض في تاريخ ${date}. اضغط OK للحفاظ على البيانات الحالية على الجهاز، Cancel لاستبدالها بالبيانات المستوردة.`);
          if(!keep) store[date] = incoming;
        } else { store[date] = incoming; }
      }
    }
    saveAll(store); alert('الاستيراد اكتمل'); loadControlPanel();
  }
  function isAllZero(obj){ if(!obj) return true; for(const k in obj){ if(['closed'].includes(k)) continue; if(obj[k] && obj[k] !== 0 && obj[k] !== '' ) return false; } return true; }

  function printMonth(){ // open printable table
    const d = ui.dayPicker.value || DateUtil.todayStr(); const dt = new Date(d); const start = new Date(dt.getFullYear(), dt.getMonth(), 1); const end = new Date(dt.getFullYear(), dt.getMonth()+1,0);
    let html = `<html dir="rtl"><head><meta charset="utf-8"><title>طباعة - Block Flow</title><style>body{font-family:Arial,helvetica,sans-serif}table{width:100%;border-collapse:collapse}td,th{border:1px solid #ccc;padding:6px;text-align:center}</style></head><body>`;
    html += `<h2>Block Flow - ${d}</h2>`;
    html += `<table><thead><tr><th>date</th><th>Remain</th><th>Used</th><th>Quarry</th><th>Stone</th><th>Diesel</th><th>Genset Hours</th><th>Block</th></tr></thead><tbody>`;
    for(let dd=new Date(start); dd<=end; dd.setDate(dd.getDate()+1)){
      const s = DateUtil.format(new Date(dd)); const rec = store[s]||{};
      html += `<tr><td>${s}</td><td>${rec.remainCement||0}</td><td>${rec.usedCement||0}</td><td>${rec.buyQuarry||''}</td><td>${rec.buyStone||''}</td><td>${rec.dieselLiters||''}</td><td>${rec.gensetHours||''}</td><td>${(rec.total4? '4in/'+rec.total4+' ':'')+(rec.total6? '6in/'+rec.total6+' ':'')+(rec.total8? '8in/'+rec.total8:'')}</td></tr>`;
    }
    html += `</tbody></table><script>window.print()</script></body></html>`;
    const w = window.open('','_blank'); w.document.write(html); w.document.close();
  }

  function registerServiceWorker(){ if('serviceWorker' in navigator){ navigator.serviceWorker.register('/sw.js').then(()=>console.log('sw registered')).catch(e=>console.warn('sw fail',e)); }
  }

  function requestNotificationPermission(){ if('Notification' in window){ Notification.requestPermission().then(p=>console.log('notif perm',p)); }
  }

  function checkNightReminder(){ const now=new Date(); if(now.getHours()===21 && now.getMinutes()===0){ // at 21:00
      const today = DateUtil.todayStr(); const rec = store[today]||{}; if(!rec.closed){ showReminder(); }
    }}

  function showReminder(){ if('Notification' in window && Notification.permission==='granted'){ new Notification('تذكير: لم يتم إغلاق اليوم', { body: 'اضغط لفتح التطبيق وإنهاء تسجيل اليوم.' }); } else { alert('تذكير: لم يتم إغلاق اليوم (21:00)'); } }

  init();
})();
