const { test, expect } = require("bun:test");
const BCL = require("./engine.js");
const { validate, snapshot, open, rate, settlement, reconcile } = require("./library.js");
const f = { channel: "Kênh 1", region: "Cần Thơ", source: "Điều 4", date: "2024-02-29", fee: 2500, after: false };
const p = {
  place: "A", ops: { entries: [] }, library: { recipes: [], fees: [f] }, fruit: {},
  items: [{ name: "Trà", unit: "g", price: 20000, alt: null, stock: 10000, size: 5000, use: 1000, loss: 0 }],
  n: 3, sale: 25002, fee: 2500, discount: 1001, after: false, other: 20,
  ship: [15, 40], free: [0, 0], fixed: 3000, target: 440, actual: 12000,
};

test("Bản chụp độc lập, không kéo theo sổ, tồn hoặc tiền thực nhận", () => {
  const plan = snapshot(p);
  expect(plan).not.toHaveProperty("ops");
  expect(plan).not.toHaveProperty("library");
  expect(plan.actual).toBeNull();
  expect(plan.items[0].stock).toBe(0);
  expect(BCL.plan(plan).ship).toBe(15);
  expect(p.items[0].stock).toBe(10000);
  const opened = open({ ...p, place: "B", sale: 1 }, { plan });
  expect(opened.sale).toBe(p.sale);
  expect(opened.place).toBe("B");
  for (const k of ["ops", "library", "fruit"]) expect(opened[k]).toBe(p[k]);
  opened.items[0].stock = 999;
  expect(plan.items[0].stock).toBe(0);
});

test("Kiểm kế hoạch con và từ chối dữ liệu thừa, tên trùng, ngày giả", () => {
  const recipe = { name: "Trà", plan: snapshot(p) };
  const lib = { recipes: [recipe], fees: [f] };
  validate(lib, BCL.plan);
  validate(undefined, BCL.plan);
  for (const bad of [null, [], { ...lib, extra: 1 }, { ...lib, fees: Array(51).fill(f) },
    { ...lib, recipes: [recipe, { ...recipe, name: "TRÀ" }] },
    ...[{ n: 0 }, { ops: {} }, { library: lib }, { actual: 1 }, { items: p.items }].map(fields =>
      ({ ...lib, recipes: [{ ...recipe, plan: { ...recipe.plan, ...fields } }] })),
    ...[{ date: "2025-02-29" }, { fee: 10000 }, { after: 0 }, { fee: 1.1 }, { source: "" },
      { region: " " }, { channel: "a\nb" }].map(fields => ({ ...lib, fees: [{ ...f, ...fields }] }))])
    expect(() => validate(bad, BCL.plan)).toThrow();
});

test("Phí khớp engine trước và sau giảm, làm tròn từng đơn", () => {
  expect(rate("25,01")).toBe(2501);
  expect(rate("0.29")).toBe(29);
  for (const raw of ["100", "0.001", "-1", "2e1", ""]) expect(() => rate(raw)).toThrow();
  for (const after of [true, false]) {
    const { charge, net } = BCL.plan({ ...p, after });
    expect(settlement({ ...f, after }, p.sale, p.discount)).toEqual({ charge, net });
  }
  const rows = reconcile(f, "2\t0\t1\r\n100\t100\t-26\r\n");
  expect(rows.map(r => r.charge)).toEqual([1, 25]);
  expect(rows.map(r => r.diff)).toEqual([0, -1]);
});

test("Không bỏ qua dòng TSV sai hoặc vượt giới hạn", () => {
  for (const raw of ["", "1\t0\t", "1\t2\t0", "1\t0\t0\t3", "1\t0\t1.5", "1\t0\t1\n".repeat(501), "1000000001\t0\t1"])
    expect(() => reconcile(f, raw)).toThrow();
  expect(() => reconcile(f, "1\t0\t0\n2\t0\tx")).toThrow("Dòng 2");
});
