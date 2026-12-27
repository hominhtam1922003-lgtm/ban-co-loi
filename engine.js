// Tiền VND nguyên. Lượng dùng, tồn và quy cách lưu theo 1/1000 đơn vị.
// Phí tính theo điểm cơ bản, làm tròn đến đồng mỗi đơn một phần.
const BCL = (() => {
  const valid = (n, min = 0, max = 1e9) => {
    if (!Number.isSafeInteger(n) || n < min || n > max)
      throw Error("Số liệu ngoài phạm vi. Kiểm tra lại số lượng và chi phí.");
    return n;
  };
  const ceil = (a, b) => Math.floor((a - 1) / b) + 1;
  const round = (a, b) => Number((2n * a + b) / (2n * b));
  function line(x, n, alt = false) {
    const price = valid(alt ? x.alt : x.price),
      size = valid(x.size, 1),
      use = valid(x.use, 1),
      stock = valid(x.stock);
    const yieldBp = 10000 - valid(x.loss, 0, 9999);
    const need = valid(
      Number(
        (BigInt(valid(n, 1, 5000)) * BigInt(use) * 10000n +
          BigInt(yieldBp - 1)) /
          BigInt(yieldBp),
      ),
      1,
      Number.MAX_SAFE_INTEGER - size,
    );
    const packs = ceil(Math.max(0, need - stock), size);
    const cash = valid(price * packs, 0, 1e11);
    const cost = round(
      BigInt(n) * BigInt(use) * 10000n * BigInt(price),
      BigInt(size) * BigInt(yieldBp),
    );
    valid(cost, 0, 1e11);
    return {
      price,
      need,
      packs,
      cash,
      cost,
      left: stock + packs * size - need,
      alt,
    };
  }
  function plan(p, mask = 0) {
    if (!Array.isArray(p.items) || !p.items.length || p.items.length > 12)
      throw Error("Cần từ 1 đến 12 nguyên liệu.");
    const n = valid(p.n, 1, 5000),
      sale = valid(p.sale, 1),
      fee = valid(p.fee, 0, 9999),
      discount = valid(p.discount, 0, sale);
    const rows = p.items.map((x, i) => line(x, n, Boolean(mask & (1 << i))));
    const totals = [0, 0],
      active = [false, false];
    for (const r of rows)
      if (r.packs) {
        totals[+r.alt] += r.cash;
        active[+r.alt] = true;
      }
    const ship = totals.reduce(
      (s, t, i) =>
        s +
        (!active[i] || (valid(p.free[i]) > 0 && t >= p.free[i])
          ? 0
          : valid(p.ship[i])),
      0,
    );
    const cash = totals[0] + totals[1] + ship;
    const ingredients = rows.reduce((s, x) => s + x.cost, 0),
      other = valid(p.other);
    const charge = (price) =>
      Math.floor(((price - (p.after ? discount : 0)) * fee + 5000) / 10000);
    const result = (price) =>
      (price - charge(price) - discount - other) * n - ingredients - ship;
    const left = result(sale),
      goal = valid(p.target),
      costs = ingredients + ship + n * other;
    let lo = Math.max(1, discount),
      hi = 1e9;
    while (lo < hi) {
      const m = Math.floor((lo + hi) / 2);
      if (result(m) >= goal * n) hi = m;
      else lo = m + 1;
    }
    const net = sale - charge(sale) - discount;
    return {
      rows,
      mask,
      ship,
      totals,
      cash,
      ingredients,
      costs,
      charge: charge(sale),
      net,
      left,
      goalPrice: result(lo) >= goal * n ? lo : null,
      diff: p.actual === null ? null : valid(p.actual, -1e9) - net,
      breakeven: left > 0 ? ceil(valid(p.fixed) * n, left) : null,
    };
  }
  function best(p) {
    let winner = plan(p);
    const bits = p.items.flatMap((x, i) =>
      x.alt !== null && winner.rows[i].packs ? [i] : [],
    );
    for (let k = 1; k < 2 ** bits.length; k++) {
      const mask = bits.reduce((m, b, j) => m | (((k >> j) & 1) << b), 0);
      const option = plan(p, mask);
      if (option.cash < winner.cash) winner = option;
    }
    return { winner, count: 2 ** bits.length };
  }
  // Đơn vị 0,01 kg. So sánh tiền theo từng kịch bản trước khi làm tròn hiển thị.
  function fruit({ q, u, s, a, b, fa, fb, la, lb, hard }) {
    valid(q, 0, 100);
    [a, b, fa, fb, u, s].forEach((x) => valid(x));
    [la, lb].forEach((x) => valid(x, 0, 99));
    if (s > Math.min(a, b, u))
      throw Error("Giá thu hồi không nên cao hơn giá mua.");
    const rows = [];
    for (let i = 1; i <= 11; i++) {
      const bulk = i === 11,
        kg = bulk ? 10 : i,
        cost = bulk ? 10 * b + fb : kg * a + fa,
        usable = kg * (100 - (bulk ? lb : la));
      if (hard && usable < 800) continue;
      const z = [300, 600, 800].map(
        (d) =>
          cost * 100 +
          Math.max(0, d - usable) * u -
          Math.max(0, usable - d) * s,
      );
      rows.push({
        bulk,
        kg,
        cost,
        usable: usable / 100,
        z,
        mean: ((z[0] + z[1]) * (100 - q) + 2 * q * z[2]) / 20000,
      });
    }
    if (!rows.length) throw Error("Không có phương án đủ 8 kg sau hao hụt.");
    const low = [0, 1, 2].map((i) => Math.min(...rows.map((r) => r.z[i])));
    for (const r of rows)
      r.regret = Math.max(...r.z.map((v, i) => v - low[i])) / 100;
    return rows.sort((a, b) => a.mean - b.mean);
  }
  return { plan, best, fruit };
})();
if (typeof module !== "undefined") module.exports = BCL;
