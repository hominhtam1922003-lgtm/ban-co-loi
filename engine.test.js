const { test, expect } = require("bun:test");
const { plan, best, fruit } = require("./engine.js");
const x = (price = 100, alt = 80) => ({
  price,
  alt,
  stock: 0,
  use: 1000,
  size: 5000,
  loss: 0,
});
const p = {
  items: [x()],
  n: 3,
  sale: 1000,
  fee: 2500,
  discount: 100,
  after: false,
  other: 20,
  ship: [15, 40],
  free: [0, 0],
  fixed: 3000,
  target: 440,
  actual: null,
};
const f = {
  q: 50,
  u: 130000,
  s: 0,
  la: 5,
  lb: 12,
  fa: 15000,
  fb: 40000,
  a: 90000,
  b: 72000,
  hard: false,
};
test("pack vs used cost and cash after fees", () => {
  expect(plan(p)).toMatchObject({
    cash: 115,
    ingredients: 60,
    charge: 250,
    net: 650,
    left: 1815,
    breakeven: 5,
  });
});
test("discounted base, zero payout is real", () => {
  expect(plan({ ...p, after: true, actual: 0 })).toMatchObject({
    charge: 225,
    net: 675,
    diff: -675,
  });
});
test("stock fully covers order", () => {
  expect(plan({ ...p, items: [{ ...x(), stock: 3000 }] })).toMatchObject({
    ship: 0,
    cash: 0,
    ingredients: 60,
  });
});
test("yield and stock in raw units", () => {
  expect(
    plan({ ...p, items: [{ ...x(), stock: 1000, loss: 5000 }] }).rows[0],
  ).toMatchObject({ packs: 1, cost: 120, left: 0 });
});
test("shipping beats unit price", () => {
  expect(best(p).winner.mask).toBe(0);
});
test("free shipping threshold inclusive", () => {
  expect(best({ ...p, free: [0, 80] }).winner.cash).toBe(80);
});
test("split supplier selection", () => {
  expect(best({ ...p, items: [x(100, 300), x(200, 30)] }).winner).toMatchObject(
    { cash: 185, mask: 2 },
  );
});
test("missing B quote is not zero", () => {
  expect(best({ ...p, items: [x(100, null)] }).count).toBe(1);
});
test("no break-even if loss", () => {
  expect(plan({ ...p, other: 900 }).breakeven).toBeNull();
});
test("rounding halfway up per order", () => {
  expect(plan({ ...p, sale: 1002 }).charge).toBe(251);
});
test("invalid parameters", () => {
  for (const patch of [
    { fee: 10000 },
    { n: 0 },
    { items: [{ ...x(), size: 0 }] },
    { items: [{ ...x(), loss: 10000 }] },
    { sale: 10 },
    { items: [] },
  ])
    expect(() => plan({ ...p, ...patch })).toThrow();
});
test("goal price is minimal across 200 examples", () => {
  for (let i = 0; i < 200; i++) {
    const z = { ...p, fee: i * 50, after: i % 2 === 1, target: 300 + i };
    const t = plan(z).goalPrice;
    expect(plan({ ...z, sale: t }).left).toBeGreaterThanOrEqual(z.target * z.n);
    expect(plan({ ...z, sale: t - 1 }).left).toBeLessThan(z.target * z.n);
  }
});
test("fruit expected cost and worst regret", () => {
  const r = fruit(f);
  expect(r[0]).toMatchObject({ kg: 6, mean: 714250 });
  expect(Math.min(...r.map((x) => x.regret))).toBe(160500);
});
test("no top-up requires enough yield", () => {
  expect(fruit({ ...f, hard: true })[0].bulk).toBe(true);
  expect(() => fruit({ ...f, hard: true, la: 25, lb: 25 })).toThrow();
});
test("replay prior 100 sensitivity scenarios", () => {
  let wins = 0,
    close = 0;
  for (const q of [20, 35, 50, 65, 80])
    for (const u of [110, 130, 150, 180, 220])
      for (const s of [0, 20, 40, 60]) {
        const rows = fruit({ ...f, q, u: u * 1000, s: s * 1000 });
        expect(rows.length).toBe(11);
        wins += Number(rows[0].bulk);
        close += Number(rows[1].mean - rows[0].mean < 10000);
      }
  expect([wins, close]).toEqual([69, 28]);
});
