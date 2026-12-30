import test from 'node:test';
import assert from 'node:assert/strict';
import {HEADERS,encodeEntry,replay} from '../src/journal.ts';

const debt=(o={})=>({id:'d1',name:'KTA',contract:'C-1',principal:12000000,months:12,installment:1100000,initialPaid:0,firstDue:'2026-06-10',color:'green',...o});
function journal(actions){const rows=[HEADERS];for(const a of actions){rows.push(encodeEntry(a,replay(rows)));}return rows;}

test('edit updates a debt field and replays cleanly',()=>{
  const rows=journal([{type:'add',debt:debt()},{type:'edit',debtId:'d1',id:'e1',debt:debt({name:'KTA Baru',installment:1200000})}]);
  const {ledger,conflicts}=replay(rows);
  assert.equal(conflicts.length,0);
  assert.equal(ledger.debts.length,1);
  assert.equal(ledger.debts[0].name,'KTA Baru');
  assert.equal(ledger.debts[0].installment,1200000);
});

test('edit keeps existing payments',()=>{
  const rows=journal([{type:'add',debt:debt()},{type:'pay',debtId:'d1',number:1,id:'p1',paidAt:'2026-06-10'},{type:'edit',debtId:'d1',id:'e1',debt:debt({name:'X'})}]);
  const {ledger,conflicts}=replay(rows);
  assert.equal(conflicts.length,0);
  assert.equal(ledger.payments.filter(p=>!p.voidedAt).length,1);
  assert.equal(ledger.debts[0].name,'X');
});

test('remove deletes the debt and its payments',()=>{
  const rows=journal([{type:'add',debt:debt()},{type:'pay',debtId:'d1',number:1,id:'p1',paidAt:'2026-06-10'},{type:'remove',debtId:'d1',id:'r1'}]);
  const {ledger,conflicts}=replay(rows);
  assert.equal(conflicts.length,0);
  assert.equal(ledger.debts.length,0);
  assert.equal(ledger.payments.length,0);
});

test('edit cannot shrink tenor below a paid installment',()=>{
  const rows=journal([{type:'add',debt:debt({months:12,principal:1100000})},{type:'pay',debtId:'d1',number:1,id:'p1',paidAt:'2026-06-10'},{type:'pay',debtId:'d1',number:2,id:'p2',paidAt:'2026-07-10'}]);
  const p=replay(rows);
  assert.throws(()=>encodeEntry({type:'edit',debtId:'d1',id:'e1',debt:debt({months:1,principal:1100000})},p),/Tenor tidak boleh/);
});

test('remove then the debt id is gone from the ledger',()=>{
  const rows=journal([{type:'add',debt:debt()},{type:'remove',debtId:'d1',id:'r1'}]);
  const {ledger}=replay(rows);
  assert.equal(ledger.debts.find(d=>d.id==='d1'),undefined);
});
