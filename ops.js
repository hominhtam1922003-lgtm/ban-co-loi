"use strict";
// Lượng theo 1/1000 đơn vị như engine.js. Không dùng chỉ số dòng làm khóa lâu dài.
const BCLOps = (() => {
  function check(ok, message = "Dữ liệu sổ không hợp lệ.") {
    if (!ok) throw Error(message);
  }
  const clean = s => s.normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();
  const key = x => JSON.stringify([clean(x.name), x.unit]);
  const samePlace = (a, b) => clean(a.place) === clean(b.place);
  const integer = (v, min = 1) => Number.isSafeInteger(v) && v >= min && v <= 1e9;
  const label = v => typeof v === "string" && v.trim() && v.length <= 60 && !/[\x00-\x1f]/.test(v);
  function date(s) {
    return typeof s === "string" && /^[1-9]\d{3}-\d\d-\d\d$/.test(s) &&
      Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;
  }
  function shape(x, fields) {
    check(x && typeof x === "object" && !Array.isArray(x) &&
      Object.keys(x).length === fields.length && fields.every(k => Object.hasOwn(x, k)));
  }
  function product(x) {
    check(label(x.name) && ["g", "ml", "bộ", "cái"].includes(x.unit), "Kiểm tra tên và đơn vị.");
  }
  function quote(q) {
    shape(q, ["place", "name", "unit", "size", "source", "price", "from", "until"]);
    product(q);
    check(label(q.place) && ["A", "B"].includes(q.source), "Kiểm tra khu vực và nguồn A/B.");
    check(integer(q.size) && integer(q.price, 0), "Sai quy cách hoặc giá gói.");
    check(date(q.from) && (q.until === "" || (date(q.until) && q.from <= q.until)), "Sai khoảng hiệu lực.");
    return q;
  }
  function parseAmount(s, scale = 1000) {
    check(typeof s === "string" && /^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,3})?$/.test(s.trim()) &&
      (scale !== 1 || !s.includes(",")), "Dùng số kiểu 1.000,5; tiền nguyên đồng.");
    const v = Math.round(Number(s.trim().replaceAll(".", "").replace(",", ".")) * scale);
    check(integer(v, scale === 1 ? 0 : 1), "Số ngoài giới hạn hoặc lượng bằng 0.");
    return v;
  }
  const header = "Khu vực\tTên\tĐơn vị\tQuy cách\tNguồn\tGiá\tTừ\tĐến";
  function tsv(text) {
    const quotes = [];
    text.split(/\r\n?|\n/).forEach((line, i) => {
      if (!line.trim() || (!i && line.trim() === header)) return;
      try {
        const cells = line.split("\t").map(s => s.trim());
        check([7, 8].includes(cells.length), "Cần 7–8 cột cách bằng Tab.");
        const [place, name, unit, size, source, price, from, until = ""] = cells;
        quotes.push(quote({place, name, unit, size: parseAmount(size), source: source.toUpperCase(),
          price: parseAmount(price, 1), from, until}));
      } catch (e) { throw Error(`Dòng ${i + 1}: ${e.message}`); }
    });
    check(quotes.length, "Chưa có báo giá.");
    return quotes;
  }
  function active(quotes, place, x, day) {
    const result = {};
    for (const q of quotes) {
      if (!samePlace(q, {place}) || key(q) !== key(x) || q.size !== x.size ||
          day < q.from || (q.until && day > q.until)) continue;
      if (!result[q.source] || q.from >= result[q.source].from) result[q.source] = q;
    }
    return result;
  }
  // Phát lại nhật ký theo thứ tự ghi. Mỗi phiếu nhập tạo một lô; cùng HSD thì nhập trước xuất trước.
  function replay(moves) {
    const lots = [], groups = new Map(), issues = [];
    for (const [i, m] of moves.entries()) {
      const incoming = m?.type === "in";
      shape(m, ["name", "unit", "type", "day", "qty", ...(incoming ? ["expiry"] : [])]);
      product(m);
      check((incoming || m.type === "out") && date(m.day) && integer(m.qty), "Sai phiếu kho.");
      const k = key(m);
      if (!groups.has(k)) groups.set(k, {day: "", lots: []});
      const group = groups.get(k);
      check(m.day >= group.day, "Ngày phải từ phiếu gần nhất của nguyên liệu trở đi.");
      group.day = m.day;
      if (incoming) {
        check(date(m.expiry) && m.expiry >= m.day, "Hạn dùng phải từ ngày nhập trở đi.");
        const lot = {...m, id: i + 1, left: m.qty};
        group.lots.push(lot);
        lots.push(lot);
      } else {
        let rest = m.qty;
        const parts = [];
        group.lots.sort((a, b) => a.expiry.localeCompare(b.expiry) || a.id - b.id);
        for (const l of group.lots) {
          if (!rest) break;
          if (!l.left || l.expiry < m.day) continue;
          const take = Math.min(rest, l.left);
          l.left -= take;
          rest -= take;
          parts.push({id: l.id, qty: take});
        }
        check(!rest, "Không đủ tồn còn hạn vào ngày xuất.");
        issues.push({...m, parts});
      }
    }
    return {lots, issues};
  }
  function stock(lots, item, day) {
    return lots.reduce((sum, l) => sum + (key(l) === key(item) && l.day <= day && day <= l.expiry ? l.left : 0), 0);
  }
  function validate(ops) {
    shape(ops, ["quotes", "moves"]);
    check(Array.isArray(ops.quotes) && Array.isArray(ops.moves) && ops.quotes.length <= 5000 && ops.moves.length <= 5000,
      "Sổ cần hai danh sách, tối đa 5.000 báo giá và 5.000 phiếu.");
    for (const q of ops.quotes) quote(q);
    const ledger = replay(ops.moves);
    check(ops.moves.every(m => m.day <= today()), "Không ghi phiếu kho tương lai.");
    return ledger;
  }
  function today() {
    const d = new Date();
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  }
  return {check, key, integer, parseAmount, header, tsv, active, replay, stock, validate, today};
})();

// Nhận toàn bộ kế hoạch, cho phép bản cũ chưa có ops.
function validateOps(data) {
  BCLOps.check(data && typeof data === "object" && !Array.isArray(data));
  if (Object.hasOwn(data, "ops")) BCLOps.validate(data.ops);
  return true;
}

function renderOps(page) {
  const {check, key, integer, parseAmount, header, tsv, active, stock, validate, today} = BCLOps;
  const prices = page === "prices", day = today();
  const ops = p.ops === undefined ? {quotes: [], moves: []} : p.ops;
  let ledger;
  try { ledger = validate(ops); }
  catch (e) {
    $("editor").innerHTML = box("Không đọc được sổ", note(esc(e.message)));
    $("answer").textContent = "Kiểm tra bản sao lưu.";
    $("more").innerHTML = "";
    return;
  }
  const {lots, issues} = ledger;
  const qty = (v, x) => number(v / 1000) + " " + x.unit;
  const input = (name, title, value = "", type = "text", attrs = "required") =>
    `<label>${title}<input name="${name}" type="${type}" value="${esc(value)}" ${attrs}></label>`;
  const pick = `<label>Nguyên liệu<select name="idx">${p.items.map((x, i) =>
    `<option value="${i}">${esc(x.name)} · ${esc(prices ? qty(x.size, x) + "/gói" : x.unit)}</option>`).join("")}</select></label>`;
  const form = (id, body, action) => `<form class="section" id="ops-${id}">${body}<div class="grid"><button type="submit" class="primary">${action}</button></div></form>`;
  function table(head, rows) {
    const cells = (values, tag) => values.map(v => `<${tag}>${esc(v)}</${tag}>`).join("");
    return rows.length ? `<div class="wide"><table><thead><tr>${cells(head, "th")}</tr></thead><tbody>${rows.map(r => `<tr>${cells(r, "td")}</tr>`).join("")}</tbody></table></div>` : note("Chưa có dữ liệu.");
  }
  function bind(id, handler) {
    $("ops-" + id).onsubmit = e => {
      e.preventDefault();
      try {
        check(day === today(), "Đã sang ngày mới. Mở lại trang này.");
        const f = Object.fromEntries(new FormData(e.currentTarget));
        handler(f, p.items[Number(f.idx)]);
      } catch (err) { toast(err.message); }
    };
  }
  function save(next, items = p.items) {
    validate(next);
    if (items !== p.items) BCL.best({...p, items});
    p.ops = next;
    p.items = items;
    dirty = true;
    render();
    toast("Đã cập nhật. Nhớ lưu trên máy.");
  }
  const changes = [];
  const items = p.items.map(x => {
    if (prices) {
      const {A, B} = active(ops.quotes, p.place, x, day);
      const next = {...x};
      for (const [q, field] of [[A, "price"], [B, "alt"]]) {
        if (!q || q.price === x[field]) continue;
        changes.push([`${x.name} · ${qty(x.size, x)} · ${q.source}`, x[field] === null ? "—" : money(x[field]), money(q.price)]);
        next[field] = q.price;
      }
      return next;
    }
    if (!lots.some(l => key(l) === key(x))) return x;
    const value = stock(lots, x, day);
    if (x.stock !== value) changes.push([x.name, qty(x.stock, x), qty(value, x)]);
    return {...x, stock: value};
  });
  $("answer").innerHTML = big(prices ? `Giá thay đổi · ${esc(p.place)}` : "Dòng tồn thay đổi", String(changes.length)) +
    row("Tính đến hết ngày", day) + (changes.length ? form("apply", "", prices ? "Áp giá vào kế hoạch" : "Đồng bộ tồn dùng được") : "");
  $("more").innerHTML = box("Trước khi áp dụng", note(prices ? "Chỉ thay giá đúng vùng, tên, đơn vị và cỡ gói. Nguồn thiếu giá còn hạn giữ nguyên giá cũ, kể cả giá đã hết hạn." : "Chỉ thay tồn dòng đã có lô cùng tên và đơn vị, kể cả về 0. Kho dùng chung mọi khu vực.") +
    (changes.length ? table(["Dòng", "Cũ", "Mới"], changes) : note("Không có thay đổi phù hợp.")));
  if (changes.length) bind("apply", () => {
    if (!prices) {
      check(new Set(items.map(key)).size === items.length, "Đổi tên các nguyên liệu trùng trước khi đồng bộ.");
      check(items.every(x => integer(x.stock, 0)), "Tồn vượt 1.000.000 đơn vị.");
    }
    if (confirm((prices ? `Ghi đè giá gói tại ${p.place}` : "Ghi đè tồn bằng số còn hạn") + ` (${day})?\n` +
        changes.map(([label, a, b]) => `${label}: ${a} → ${b}`).join("\n"))) save(ops, items);
  });
  if (prices) {
    const x = p.items[0];
    const sample = [p.place, x.name, x.unit, number(x.size / 1000), "A", "25000", day, ""].join("\t");
    $("editor").innerHTML = box("Ghi báo giá gói", note("Chọn đúng cỡ gói. Giá 0 là miễn phí. Để trống ngày cuối nếu không giới hạn.") +
      form("quote", grid(pick, input("place", "Khu vực", p.place, "text", "required maxlength=60"),
        '<label>Nguồn<select name="source"><option>A</option><option>B</option></select></label>',
        input("price", "Đồng/gói"), input("from", "Từ ngày", day, "date"), input("until", "Đến hết", "", "date", "")), "Ghi báo giá")) +
      box("Dán từ Excel", note("Sao chép 7–8 cột như mẫu (tiêu đề tùy chọn). Ngày YYYY-MM-DD, lượng 1.000,5; giá nguyên đồng. Mỗi dòng một báo giá, không gộp ô. Sai một dòng sẽ không nhập cả bảng.") +
        `<textarea readonly aria-label="Mẫu Excel" rows="3" wrap="off">${esc(header + "\n" + sample)}</textarea>` +
        form("tsv", '<label>Bảng báo giá<textarea name="sheet" required rows="4" wrap="off"></textarea></label>', "Nhập bảng")) +
      box("Lịch sử báo giá", note("Trong các giá còn hạn, ưu tiên ngày bắt đầu mới nhất; trùng ngày lấy bản ghi sau. Giá cũ có thể dùng lại khi giá mới hết hạn.") +
        table(["Vùng", "Tên", "Gói", "Nguồn", "Giá", "Từ", "Đến", "Trạng thái"], ops.quotes.slice().reverse().map(q =>
          [q.place, q.name, qty(q.size, q), q.source, money(q.price), q.from, q.until || "—", q.from > day ? "Chưa đến" : q.until && q.until < day ? "Hết hạn" : "Trong hạn"])));
    bind("quote", (f, x) => save({...ops, quotes: [...ops.quotes, {place: f.place.trim(), name: x.name, unit: x.unit, size: x.size,
      source: f.source, price: parseAmount(f.price, 1), from: f.from, until: f.until}]}));
    bind("tsv", f => {
      const batch = tsv(f.sheet);
      if (confirm(`Thêm ${batch.length} báo giá vào lịch sử?`)) save({...ops, quotes: ops.quotes.concat(batch)});
    });
  } else {
    const fields = () => [pick, input("qty", "Lượng (ví dụ 1,5)"), input("day", "Ngày ghi nhận", day, "date", `required max="${day}"`)];
    $("editor").innerHTML = box("Nhập lô", note("Nhập theo đơn vị nguyên liệu, không theo số gói. Ghi theo thứ tự ngày. Đổi tên hoặc đơn vị sẽ tách sổ kho.") +
      form("in", grid(...fields(), input("expiry", "Hạn dùng", "", "date")), "Nhập kho")) +
      box("Xuất kho FEFO", note("Xuất lô gần hết hạn trước. Dùng được đến hết ngày ghi trên lô. Sau khi ghi phiếu, đồng bộ riêng để cập nhật kế hoạch.") +
        form("out", grid(...fields()), "Xuất kho")) +
      box("Tồn theo lô", table(["Lô", "Tên", "Ngày nhập", "Hạn dùng", "Nhập", "Còn", "Tình trạng"], lots.map(l =>
        [l.id, l.name, l.day, l.expiry, qty(l.qty, l), qty(l.left, l), !l.left ? "Đã hết" : l.expiry < day ? "Hết hạn" : l.expiry === day ? "Hạn hôm nay" : "Còn hạn"]))) +
      box("Phiếu xuất", table(["Ngày", "Tên", "Lượng", "Theo lô"], issues.reverse().map(m =>
        [m.day, m.name, qty(m.qty, m), m.parts.map(a => `#${a.id}: ${qty(a.qty, m)}`).join("; ")])));
    for (const type of ["in", "out"]) bind(type, (f, x) => {
      check(p.items.filter(y => key(y) === key(x)).length === 1, "Đổi tên nguyên liệu trùng trước khi ghi kho.");
      const m = {name: x.name, unit: x.unit, type, day: f.day, qty: parseAmount(f.qty)};
      if (type === "in") m.expiry = f.expiry;
      const next = {...ops, moves: [...ops.moves, m]};
      validate(next);
      if (confirm(`${type === "in" ? "Nhập" : "Xuất"} ${qty(m.qty, x)} ${x.name} ngày ${m.day}? Phiếu đã ghi không sửa được.`)) save(next);
    });
  }
}
if (typeof module !== "undefined") module.exports = {...BCLOps, validateOps, renderOps};
