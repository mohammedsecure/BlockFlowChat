// Small helpers used by app.js
const DateUtil = {
  todayStr(){ const d=new Date(); return this.format(d); },
  format(d){ const y=d.getFullYear(); const m=('0'+(d.getMonth()+1)).slice(-2); const day=('0'+d.getDate()).slice(-2); return `${y}-${m}-${day}`; },
  addDays(dateStr, n){ const d=new Date(dateStr); d.setDate(d.getDate()+n); return this.format(d); }
};

const STORAGE_KEY = 'blockflow_data_v1';
function loadAll(){ try{ return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}'); }catch(e){return {}} }
function saveAll(data){ localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); }

function downloadFile(filename, content){ const a=document.createElement('a'); a.href = URL.createObjectURL(new Blob([content],{type:'text/plain'})); a.download = filename; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),5000); }

function toCSV(data){ // simple CSV for export
  const header=['date','remainCement','usedCement','buyQuarry','buyStone','dieselLiters','gensetHours','gensetSinceDiesel','gensetSinceOil','blocks4','blocks6','blocks8'];
  const rows=[header.join(',')];
  Object.keys(data).sort().forEach(date=>{
    const d=data[date];
    const row = [date, d.remainCement||0, d.usedCement||0, d.buyQuarry||0, d.buyStone||0, d.dieselLiters||0, d.gensetHours||0, d.gensetSinceDiesel||0, d.gensetSinceOil||0, d.total4||0, d.total6||0, d.total8||0];
    rows.push(row.join(','));
  });
  return rows.join('\n');
}