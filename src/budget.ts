// Rencana pengeluaran bulanan: nominal harian per kategori dikali jumlah hari kerja.
// Aturan hari kerja: Senin–Jumat selalu; Sabtu hanya bila tanggalnya ganjil; Minggu tidak pernah.
export type BudgetCategory={id:string;name:string;perDay:number};
export type Budget={categories:BudgetCategory[]};

export function daysInMonth(year:number,month:number){return new Date(Date.UTC(year,month,0)).getUTCDate();}
// month: 1-12. day: 1-31.
export function isWorkingDay(year:number,month:number,day:number){
  const dow=new Date(Date.UTC(year,month-1,day)).getUTCDay(); // 0=Minggu .. 6=Sabtu
  if(dow>=1&&dow<=5)return true;        // Senin–Jumat
  if(dow===6&&day%2===1)return true;    // Sabtu tanggal ganjil
  return false;
}
// Daftar tanggal (angka) yang terhitung hari kerja pada bulan tsb.
export function workingDays(year:number,month:number):number[]{
  const out:number[]=[],n=daysInMonth(year,month);
  for(let d=1;d<=n;d++)if(isWorkingDay(year,month,d))out.push(d);
  return out;
}
// Berapa dari hari kerja itu yang jatuh pada Sabtu (tanggal ganjil).
export function workingSaturdays(year:number,month:number){
  return workingDays(year,month).filter(d=>new Date(Date.UTC(year,month-1,d)).getUTCDay()===6).length;
}
export function parseMonth(ym:string):[number,number]{const [y,m]=ym.split('-').map(Number);return [y,m];}
export function budgetTotal(categories:BudgetCategory[],days:number){return categories.reduce((sum,c)=>sum+c.perDay*days,0);}

export function validateCategory(name:string,perDay:number):string|null{
  const trimmed=name.trim();
  if(!trimmed)return 'Nama kategori wajib diisi.';
  if(trimmed.length>60)return 'Nama kategori maksimal 60 karakter.';
  if(trimmed.startsWith('='))return 'Nama tidak boleh diawali tanda =.';
  if(!Number.isFinite(perDay)||perDay<0)return 'Nominal per hari tidak valid.';
  if(perDay>1e12)return 'Nominal per hari terlalu besar.';
  return null;
}
// Pembersih defensif untuk data dari localStorage atau backend (data tak tepercaya).
export function sanitizeBudget(raw:unknown):Budget{
  const list=(raw&&typeof raw==='object'&&Array.isArray((raw as {categories?:unknown}).categories))?(raw as {categories:unknown[]}).categories:[];
  const categories:BudgetCategory[]=[];
  for(const c of list){
    if(!c||typeof c!=='object')continue;
    const id=String((c as {id?:unknown}).id??''),name=String((c as {name?:unknown}).name??'').slice(0,60),perDay=Number((c as {perDay?:unknown}).perDay);
    if(!/^[\w-]{1,80}$/.test(id)||!name.trim()||!Number.isFinite(perDay)||perDay<0||perDay>1e12)continue;
    categories.push({id,name,perDay});
    if(categories.length>=50)break;
  }
  return {categories};
}
