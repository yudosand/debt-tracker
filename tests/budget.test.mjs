import test from 'node:test';
import assert from 'node:assert/strict';
import {workingDays,workingSaturdays,isWorkingDay,daysInMonth,budgetTotal,validateCategory,sanitizeBudget} from '../src/budget.ts';

test('working days: Mon-Fri plus Saturdays on odd dates, never Sundays',()=>{
  // Januari 2026: 1 Jan jatuh hari Kamis.
  const days=workingDays(2026,1);
  assert.equal(days.length,25);           // 22 Sen-Jum + 3 Sabtu ganjil
  assert.equal(workingSaturdays(2026,1),3);
  // Sabtu: 3,10,17,24,31 -> hanya tanggal ganjil (3,17,31) yang dihitung
  for(const odd of [3,17,31])assert.ok(days.includes(odd),`Sabtu ${odd} harus hari kerja`);
  for(const even of [10,24])assert.ok(!days.includes(even),`Sabtu ${even} tidak dihitung`);
  // Minggu: 4,11,18,25 selalu dikecualikan
  for(const sun of [4,11,18,25])assert.ok(!days.includes(sun),`Minggu ${sun} tidak dihitung`);
  assert.ok(isWorkingDay(2026,1,1));      // Kamis
  assert.ok(!isWorkingDay(2026,1,4));     // Minggu
  assert.ok(!isWorkingDay(2026,1,10));    // Sabtu genap
});

test('daysInMonth handles leap years and short months',()=>{
  assert.equal(daysInMonth(2026,2),28);
  assert.equal(daysInMonth(2024,2),29);
  assert.equal(daysInMonth(2026,4),30);
});

test('budgetTotal multiplies each per-day amount by the working-day count',()=>{
  const cats=[{id:'a',name:'Makan',perDay:50000},{id:'b',name:'Transport',perDay:20000}];
  assert.equal(budgetTotal(cats,25),(50000+20000)*25);
  assert.equal(budgetTotal([],25),0);
});

test('validateCategory rejects blank, formula-leading, and negative values',()=>{
  assert.equal(validateCategory('Makan',50000),null);
  assert.match(validateCategory('   ',10),/wajib/);
  assert.match(validateCategory('=HACK',10),/=/);
  assert.match(validateCategory('Makan',-5),/tidak valid/);
});

test('sanitizeBudget keeps only valid categories',()=>{
  const out=sanitizeBudget({categories:[
    {id:'a',name:'Makan',perDay:1000},
    {id:'bad id!',name:'x',perDay:1},
    {id:'c',name:'',perDay:1},
    {id:'d',name:'Transport',perDay:-1},
  ]});
  assert.equal(out.categories.length,1);
  assert.equal(out.categories[0].name,'Makan');
  assert.deepEqual(sanitizeBudget(null),{categories:[]});
});
