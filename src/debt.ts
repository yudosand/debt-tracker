export type Debt = { id:string; name:string; contract:string; principal:number; months:number; installment:number; initialPaid:number; firstDue:string; color:string; indefinite?:boolean; hidden?:boolean };
export type Payment = { id:string; debtId:string; number:number; amount:number; paidAt:string; createdAt:string; voidedAt:string };
export type Ledger = { debts:Debt[]; payments:Payment[] };
export type Action = {type:'add';debt:Debt}|{type:'pay';debtId:string;number:number;id:string;paidAt:string}|{type:'undo';paymentId:string}|{type:'hide';debtId:string;id:string}|{type:'unhide';debtId:string;id:string};
export const rupiah=(v:number)=>new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(v);
export const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export function dueDate(d:Debt,n:number){const[y,m,day]=d.firstDue.split('-').map(Number);const date=new Date(Date.UTC(y,m-1+n-1,1));const last=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,0)).getUTCDate();date.setUTCDate(Math.min(day,last));return date.toISOString().slice(0,10);}
export function stats(d:Debt,ps:Payment[]){
  const count=d.initialPaid+ps.filter(p=>p.debtId===d.id&&!p.voidedAt).length;
  if(d.indefinite)return{count,total:0,paid:0,remaining:0,left:1,percent:0,nextDue:dueDate(d,count+1),indefinite:true as const};
  return{count,total:d.months*d.installment,paid:count*d.installment,remaining:(d.months-count)*d.installment,left:d.months-count,percent:Math.round(count/d.months*100),nextDue:count<d.months?dueDate(d,count+1):null,indefinite:false as const};
}
export function installmentSchedule(d:Debt,ps:Payment[],asOf=today()){
  const paid=ps.filter(p=>p.debtId===d.id&&!p.voidedAt);
  const payments=new Map(paid.map(p=>[p.number,p]));
  const length=d.indefinite?d.initialPaid+paid.length+12:d.months;
  return Array.from({length},(_,index)=>{
    const number=index+1,due=dueDate(d,number),payment=payments.get(number),initial=number<=d.initialPaid;
    const status:'paid'|'overdue'|'due'|'upcoming'=initial||payment?'paid':due<asOf?'overdue':due===asOf?'due':'upcoming';
    return {number,due,amount:d.installment,paidAmount:initial?d.installment:payment?.amount??0,paidAt:payment?.paidAt??null,initial,status};
  });
}
export function validateDebt(d:Debt){
  if(!d||typeof d.id!=='string'||!/^[\w-]{1,80}$/.test(d.id)||typeof d.name!=='string'||!d.name.trim()||d.name.length>80||typeof d.contract!=='string'||d.contract.length>100)throw new Error('Nama atau nomor kontrak tidak valid.');
  if(!Number.isSafeInteger(d.installment)||d.installment<1||d.installment>1e12)throw new Error('Nominal harus berupa rupiah bulat yang positif.');
  if(!validDate(d.firstDue))throw new Error('Tanggal jatuh tempo tidak valid.');
  if(!['green','blue','orange','purple'].includes(d.color))throw new Error('Warna tidak valid.');
  if(d.indefinite){
    if(!Number.isInteger(d.initialPaid)||d.initialPaid<0||d.initialPaid>600)throw new Error('Jumlah bulan terbayar tidak valid.');
    return;
  }
  if(!Number.isSafeInteger(d.principal)||d.principal<1||d.principal>1e12)throw new Error('Nominal harus berupa rupiah bulat yang positif.');
  if(!Number.isInteger(d.months)||d.months<1||d.months>600||!Number.isInteger(d.initialPaid)||d.initialPaid<0||d.initialPaid>d.months)throw new Error('Tenor atau jumlah bulan terbayar tidak valid.');
  if(d.installment*d.months<d.principal)throw new Error('Total cicilan tidak boleh kurang dari pokok pinjaman.');
}
export function validDate(s:string){return /^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;}
export function applyAction(ledger:Ledger,a:Action,now=new Date().toISOString()):Ledger{
  const next=structuredClone(ledger);
  if(a.type==='add'){validateDebt(a.debt);if(next.debts.some(d=>d.id===a.debt.id))return next;if(next.debts.length>=500)throw new Error('Maksimum 500 utang.');next.debts.push({...a.debt,name:a.debt.name.trim(),contract:a.debt.contract.trim()});}
  else if(a.type==='pay'){
    if(typeof a.id!=='string'||!/^[\w-]{1,80}$/.test(a.id))throw new Error('ID pembayaran tidak valid.');if(next.payments.some(p=>p.id===a.id))return next;
    const d=next.debts.find(d=>d.id===a.debtId);if(!d)throw new Error('Utang tidak ditemukan.');const s=stats(d,next.payments);
    if(!s.left||a.number!==s.count+1)throw new Error('Cicilan sudah berubah. Muat ulang data sebelum mencatat pembayaran.');
    if(!validDate(a.paidAt)||a.paidAt>today())throw new Error('Tanggal pembayaran tidak valid atau masih di masa depan.');
    next.payments.push({id:a.id,debtId:d.id,number:a.number,amount:d.installment,paidAt:a.paidAt,createdAt:now,voidedAt:''});
  }else if(a.type==='undo'){
    const p=next.payments.find(p=>p.id===a.paymentId);if(!p)throw new Error('Pembayaran tidak ditemukan.');if(p.voidedAt)return next;
    if(next.payments.some(x=>x.debtId===p.debtId&&!x.voidedAt&&x.number>p.number))throw new Error('Hanya pembayaran terakhir per utang yang dapat dibatalkan.');p.voidedAt=now;
  }else if(a.type==='hide'||a.type==='unhide'){
    if(typeof a.id!=='string'||!/^[\w-]{1,80}$/.test(a.id))throw new Error('ID aksi tidak valid.');
    const d=next.debts.find(d=>d.id===a.debtId);if(!d)throw new Error('Utang tidak ditemukan.');d.hidden=a.type==='hide';
  }else throw new Error('Aksi tidak dikenali.');return next;
}
// Data contoh generik untuk mode lokal/demo (sebelum tersambung ke Google Sheets).
// Bukan data asli; data pribadi disimpan di spreadsheet Anda, bukan di kode.
export function demoLedger():Ledger{return{debts:[
{id:'contoh-cicilan',name:'Cicilan Contoh',contract:'CT-001',principal:12000000,months:12,installment:1100000,initialPaid:3,firstDue:'2026-06-10',color:'orange'},
{id:'contoh-kpr',name:'Pinjaman Contoh',contract:'CT-002',principal:24000000,months:24,installment:1150000,initialPaid:5,firstDue:'2026-03-05',color:'purple'},
{id:'contoh-wajib',name:'Pengeluaran Wajib (contoh)',contract:'Rutin bulanan',principal:1000000,months:1,installment:1000000,initialPaid:0,firstDue:'2026-12-01',color:'green',indefinite:true}
],payments:[]};}
