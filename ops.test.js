import {expect, test} from 'bun:test';
const {tsv, header, active, replay, stock, validateOps, parseAmount} = require('./ops.js');
const item = {name: 'Trà', unit: 'g'};
const line = 'Cần Thơ\tTrà\tg\t1.000,5\tA\t25.000\t2025-01-01\t2025-01-31';
const q = tsv(line)[0];
const day = '2025-01-01';
const lot = (expiry, qty = 1000) => ({...item, day, type:'in', expiry, qty});
const issue = (day, qty) => ({...item, day, type:'out', qty});
const plan = (moves, quotes = [q]) => ({ops:{quotes, moves}});

test('Excel TSV: đơn vị nghìn, giá nguyên, tiêu đề, lỗi cả bảng', () => {
  expect(tsv(header+'\r\n'+line)).toEqual([{...q, size:1000500, price:25000}]);
  expect(() => tsv(line+'\n'+line.replace('01-31','02-31'))).toThrow('Dòng 2');
  expect(() => parseAmount('1,0001')).toThrow();
  expect(() => parseAmount('1,5',1)).toThrow();
  expect(parseAmount('0',1)).toBe(0);
});

test('khớp vùng, đơn vị, gói; giá mới nhất theo nguồn, tính cả ngày cuối', () => {
  const b = {...q, source:'B', until:'', price:0};
  const latest = {...q, from:'2025-01-10', price:11000};
  const all = [latest,q,b,{...latest,place:'Huế'},{...latest,size:1},{...latest,unit:'ml'}];
  expect(active(all,' cần  thơ ',q,q.until)).toEqual({A:latest,B:b});
  expect(active(all,q.place,q,day)).toEqual({A:q,B:b});
  expect(active(all,q.place,q,'2025-02-01')).toEqual({B:b});
  expect(active([...all,{...latest,price:1}],q.place,q,q.until).A.price).toBe(1);
});

test('FEFO: bỏ hết hạn, cùng hạn ưu tiên nhập trước, tách lô, không sửa phiếu gốc', () => {
  const moves = [lot(day),lot('2025-01-30'),lot('2025-01-10'),lot('2025-01-10'),issue('2025-01-10',1500)];
  const {lots,issues} = replay(moves);
  expect(issues[0].parts).toEqual([{id:3,qty:1000},{id:4,qty:500}]);
  expect(stock(lots,item,'2025-01-10')).toBe(1500);
  expect(stock(lots,item,'2025-01-11')).toBe(1000);
  expect(stock(lots,item,'2025-02-01')).toBe(0);
  expect(moves[2].qty).toBe(1000);
  expect(validateOps(plan(moves))).toBe(true);
});

test('JSON cũ và mới; chặn sai kiểu, ngày, lượng và xuất âm', () => {
  expect(validateOps({})).toBe(true);
  for (const data of [{ops:null}, plan([], [{...q,price:'1'}]), plan([], [{...q,source:'C'}]),
    plan([lot(day,0)]),plan([lot('2025-02-29')]),plan([lot(day),issue('2025-01-02',1)]),
    plan([lot(day),issue(day,1001)]),plan([lot(day), issue('2024-12-31',1)]),
    plan([lot(day),{...issue(day,1),unit:'ml'}])]) expect(() => validateOps(data)).toThrow();
});

test('classic script: xem trước, từ chối hoặc xác nhận áp giá và tồn', async () => {
  const {runInNewContext} = require('node:vm');
  const nodes = {};
  const $ = id => nodes[id] ??= {};
  let accepted = false, renders = 0;
  const p = {place:q.place, items:[{...item,size:q.size,price:1,alt:null,stock:100}],
    ops:{quotes:[{...q,until:''}],moves:[lot(day)]}};
  const ctx = {p, $, dirty:false, render:()=>renders++, confirm:()=>accepted,
    note:String, number:String, money:String, esc:String, big:String, row:String, box:String, grid:String,
    FormData:class { *[Symbol.iterator]() {} }, BCL:{best:()=>{}}, toast:message=>{if (!message.startsWith('Đã')) throw Error(message);}};
  runInNewContext(await Bun.file(import.meta.dir+'/ops.js').text(),ctx);
  const apply = () => $('ops-apply').onsubmit({preventDefault(){}});
  ctx.renderOps('prices');
  apply();
  expect(p.items[0].price).toBe(1);
  expect(ctx.dirty).toBe(false);
  accepted = true;
  apply();
  expect(p.items[0].price).toBe(q.price);
  expect(p.items[0].alt).toBeNull();
  ctx.renderOps('lots');
  apply();
  expect(p.items[0].stock).toBe(0);
  expect(ctx.dirty).toBe(true);
  expect(renders).toBe(2);
});
