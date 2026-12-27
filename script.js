const $ = id => document.getElementById(id);
const STORAGE_KEY = 'dompetku_transactions_v1';
const BUDGET_KEY = 'dompetku_budgets_v1';
let transactions = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
let budgets = JSON.parse(localStorage.getItem(BUDGET_KEY) || '{}');
let toastTimer;
const categories = {
  income: ['Uang saku','Gaji/Upah','Bonus','Hadiah','Penjualan','Lainnya'],
  expense: ['Makanan & Minuman','Transportasi','Jajan','Belanja','Pendidikan','Tagihan','Kesehatan','Hiburan','Tabungan','Lainnya']
};
const icons = {'Makanan & Minuman':'🍜','Transportasi':'🚌','Jajan':'🧋','Belanja':'🛍️','Pendidikan':'📚','Tagihan':'🧾','Kesehatan':'💊','Hiburan':'🎮','Tabungan':'🐷','Uang saku':'💵','Gaji/Upah':'💼','Bonus':'🎁','Hadiah':'🎀','Penjualan':'🛒','Lainnya':'✨'};
const today = new Date();
const monthKey = () => $('monthPicker').value || today.toISOString().slice(0,7);
const money = n => new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(n || 0);
const save = () => { localStorage.setItem(STORAGE_KEY,JSON.stringify(transactions)); localStorage.setItem(BUDGET_KEY,JSON.stringify(budgets)); };
function showToast(message){$('toast').textContent=message;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2800)}
function monthTransactions(){return transactions.filter(t=>t.date.slice(0,7)===monthKey())}
function totals(){const list=monthTransactions();return {income:list.filter(t=>t.type==='income').reduce((s,t)=>s+t.amount,0),expense:list.filter(t=>t.type==='expense').reduce((s,t)=>s+t.amount,0)}}
function render(){
  const [y,m]=monthKey().split('-').map(Number);
  $('monthLabel').textContent=new Date(y,m-1,1).toLocaleDateString('id-ID',{month:'long',year:'numeric'});
  const t=totals(), balance=t.income-t.expense, budget=Number(budgets[monthKey()]||0), percent=budget?Math.round(t.expense/budget*100):0;
  $('balance').textContent=money(balance);$('incomeTotal').textContent=money(t.income);$('expenseTotal').textContent=money(t.expense);
  $('spentText').textContent=money(t.expense);$('budgetText').textContent=budget?'dari '+money(budget):'belum diatur';
  const bar=$('budgetProgress');bar.style.width=budget?Math.min(percent,100)+'%':'0%';bar.className='progress-fill'+(percent>=100?' over':percent>=80?' warning':'');
  $('budgetMessage').textContent=!budget?'Atur batas pengeluaran agar kamu mendapat pengingat saat mendekati limit.':percent>=100?`Batas terlampaui ${percent-100}%. Coba tahan pengeluaran yang tidak penting.`:percent>=80?`Hati-hati! ${percent}% dari batas bulanan sudah terpakai.`:`Masih aman. Sisa anggaran ${money(budget-t.expense)} (${100-percent}% tersisa).`;
  const q=$('searchInput').value.toLowerCase(), type=$('typeFilter').value;
  const filtered=monthTransactions().filter(x=>(type==='all'||x.type===type)&&(`${x.name} ${x.category} ${x.note||''}`).toLowerCase().includes(q)).sort((a,b)=>b.date.localeCompare(a.date)||b.created-b.created);
  $('transactionList').innerHTML=filtered.length?filtered.map(x=>`<article class="transaction-item"><div class="tx-icon">${icons[x.category]||'✨'}</div><div class="tx-main"><strong>${escapeHTML(x.name)}</strong><small>${escapeHTML(x.category)} · ${new Date(x.date+'T00:00:00').toLocaleDateString('id-ID',{day:'numeric',month:'short',year:'numeric'})}${x.note?' · '+escapeHTML(x.note):''}</small></div><div class="tx-right"><div class="tx-amount ${x.type}">${x.type==='income'?'+':'−'}${money(x.amount)}</div><div class="tx-buttons"><button data-edit="${x.id}">Edit</button><button data-delete="${x.id}">Hapus</button></div></div></article>`).join(''):'<div class="empty">Belum ada transaksi di bulan ini.<br>Mulai catat uang masuk atau keluar ✦</div>';
  checkBudget(false);
}
function escapeHTML(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function checkBudget(notify=true){
  const b=Number(budgets[monthKey()]||0), e=totals().expense;
  if(!b||e<b*.8)return;
  const level=e>=b?'melewati':'mendekati';const stamp=monthKey()+'_'+(e>=b?'over':'near');
  if(sessionStorage.getItem('alert_'+stamp))return;
  sessionStorage.setItem('alert_'+stamp,'1');
  const msg=e>=b?`Batas pengeluaran terlampaui! Total ${money(e)} dari ${money(b)}.`:`Pengeluaran sudah mencapai 80% dari batas: ${money(e)} dari ${money(b)}.`;
  if(notify)showToast('⚠️ '+msg);
  if('Notification' in window && Notification.permission==='granted' && notify)new Notification('Pengingat DompetKu',{body:msg});
}
function setCategories(type,selected){$('transactionCategory').innerHTML=categories[type].map(c=>`<option ${c===selected?'selected':''}>${c}</option>`).join('')}
function openTransaction(type='expense',item=null){
  $('transactionForm').reset();$('transactionId').value=item?.id||'';$('transactionType').value=item?.type||type;
  $('formTitle').textContent=item?'Edit transaksi':'Tambah '+(type==='income'?'pemasukan':'pengeluaran');
  $('formEyebrow').textContent=item?'UBAH CATATAN':'TRANSAKSI BARU';
  setCategories($('transactionType').value,item?.category);
  $('transactionName').value=item?.name||'';$('transactionAmount').value=item?.amount||'';
  $('transactionDate').value=item?.date||new Date().toISOString().slice(0,10);$('transactionNote').value=item?.note||'';
  $('transactionDialog').showModal();
}
$('transactionType').addEventListener('change',e=>setCategories(e.target.value));
$('transactionForm').addEventListener('submit',e=>{
  e.preventDefault();const id=$('transactionId').value;
  const item={id:id||String(Date.now()),type:$('transactionType').value,name:$('transactionName').value.trim(),amount:Number($('transactionAmount').value),category:$('transactionCategory').value,date:$('transactionDate').value,note:$('transactionNote').value.trim(),created:Date.now()};
  if(!item.name||!item.amount||item.amount<1||!item.date)return;
  if(id)transactions=transactions.map(t=>t.id===id?{...t,...item}:t);else transactions.push(item);
  save();$('transactionDialog').close();render();checkBudget(true);showToast('Transaksi berhasil disimpan.');
});
$('addIncome').onclick=()=>openTransaction('income');$('addExpense').onclick=()=>openTransaction('expense');
$('editBudgetBtn').onclick=()=>{$('budgetInput').value=budgets[monthKey()]||'';$('budgetDialog').showModal()};
$('budgetForm').addEventListener('submit',e=>{e.preventDefault();budgets[monthKey()]=Number($('budgetInput').value)||0;save();$('budgetDialog').close();render();showToast('Batas pengeluaran diperbarui.');checkBudget(true)});
$('transactionList').addEventListener('click',e=>{
  const edit=e.target.dataset.edit, del=e.target.dataset.delete;
  if(edit){const item=transactions.find(t=>t.id===edit);if(item)openTransaction(item.type,item)}
  if(del&&confirm('Hapus transaksi ini?')){transactions=transactions.filter(t=>t.id!==del);save();render();showToast('Transaksi dihapus.')}
});
$('monthPicker').value=today.toISOString().slice(0,7);$('monthPicker').onchange=render;
$('searchInput').oninput=render;$('typeFilter').onchange=render;
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>$(b.dataset.close).close());
$('notifyBtn').onclick=async()=>{
  if(!('Notification' in window)){showToast('Browser ini belum mendukung notifikasi.');return}
  const p=await Notification.requestPermission();
  showToast(p==='granted'?'Notifikasi aktif saat halaman DompetKu terbuka.':'Izin notifikasi belum diberikan.');
};
$('exportBtn').onclick=()=>{
  const rows=[['Tanggal','Jenis','Nama','Kategori','Jumlah (Rp)','Catatan'],...monthTransactions().map(t=>[t.date,t.type==='income'?'Pemasukan':'Pengeluaran',t.name,t.category,t.amount,t.note||''])];
  const csv=rows.map(r=>r.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(';')).join('\r\n');
  const blob=new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8;'}),url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download='DompetKu-'+monthKey()+'.csv';a.click();URL.revokeObjectURL(url);showToast('File CSV sedang diunduh.');
};
render();checkBudget(true);
