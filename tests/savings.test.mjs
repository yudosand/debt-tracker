import test from 'node:test';
import assert from 'node:assert/strict';
import {HEADERS,encodeEntry,decodeEntry,replay} from '../src/journal.ts';
import {savingBalance,applyAction} from '../src/debt.ts';

const addSaving={type:'add-saving',saving:{id:'darurat',name:'Dana Darurat',note:'Target 6x',color:'blue'}};
const deposit=(amount,id='dep-1',at='2026-11-05',note='setoran')=>({type:'deposit',savingId:'darurat',id,amount,note,at});
const withdraw=(amount,id='wd-1',at='2026-12-10',note='pakai')=>({type:'withdraw',savingId:'darurat',id,amount,note,at});
const empty=()=>replay([HEADERS]);
const seed=()=>[HEADERS,encodeEntry(addSaving,empty())];

test('savings account, deposits and withdrawal reconstruct a correct balance',()=>{
  const rows=seed();
  rows.push(encodeEntry(deposit(2000000),replay(rows)));
  rows.push(encodeEntry(deposit(2000000,'dep-2','2026-12-05'),replay(rows)));
  rows.push(encodeEntry(withdraw(1000000),replay(rows)));
  const p=replay(rows);
  assert.equal(p.conflicts.length,0);
  assert.equal(p.ledger.savings.length,1);
  const s=p.ledger.savings[0];
  const bal=savingBalance(s,p.ledger.savingEntries);
  assert.equal(bal.deposits,4000000);
  assert.equal(bal.withdrawals,1000000);
  assert.equal(bal.balance,3000000);
  assert.equal(bal.count,3);
});

test('deposit note and date survive the 17-column encode/decode round-trip',()=>{
  const rows=seed();
  rows.push(encodeEntry(deposit(1500000,'dep-9','2026-10-20','gaji'),replay(rows)));
  const e=decodeEntry(rows[2],3);
  assert.equal(e.action.type,'deposit');
  assert.equal(e.action.amount,1500000);
  assert.equal(e.action.note,'gaji');
  assert.equal(e.action.at,'2026-10-20');
  assert.equal(e.action.savingId,'darurat');
});

test('withdrawal beyond balance is rejected as a conflict, balance unchanged',()=>{
  const rows=seed();
  rows.push(encodeEntry(deposit(500000),replay(rows)));
  const before=replay(rows);
  assert.throws(()=>encodeEntry(withdraw(900000),before),/melebihi saldo/);
  const p=replay(rows);
  assert.equal(savingBalance(p.ledger.savings[0],p.ledger.savingEntries).balance,500000);
});

test('undo-saving voids the last entry and restores the balance',()=>{
  const rows=seed();
  rows.push(encodeEntry(deposit(2000000),replay(rows)));
  rows.push(encodeEntry(withdraw(500000),replay(rows)));
  rows.push(encodeEntry({type:'undo-saving',entryId:'wd-1'},replay(rows)));
  const p=replay(rows);
  assert.equal(p.conflicts.length,0);
  assert.equal(savingBalance(p.ledger.savings[0],p.ledger.savingEntries).balance,2000000);
});

test('only the last saving entry can be undone',()=>{
  const rows=seed();
  rows.push(encodeEntry(deposit(2000000,'dep-1','2026-10-05'),replay(rows)));
  rows.push(encodeEntry(deposit(1000000,'dep-2','2026-11-05'),replay(rows)));
  assert.throws(()=>encodeEntry({type:'undo-saving',entryId:'dep-1'},replay(rows)),/terakhir/);
});

test('concurrent deposits against one revision keep both rows, apply only the first',()=>{
  const rows=seed(),before=replay(rows);
  rows.push(encodeEntry(deposit(1000000,'dep-a'),before));
  rows.push(encodeEntry(deposit(2000000,'dep-b'),before));
  const p=replay(rows);
  assert.equal(rows.length,4);
  assert.equal(p.ledger.savingEntries.filter(e=>!e.voidedAt).length,1);
  assert.equal(p.conflicts[0].id,'dep-b');
  assert.equal(savingBalance(p.ledger.savings[0],p.ledger.savingEntries).balance,1000000);
});

test('deposit to a missing saving is rejected',()=>{
  assert.throws(()=>applyAction({debts:[],payments:[],savings:[],savingEntries:[]},deposit(1000000)),/tidak ditemukan/);
});
