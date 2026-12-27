"use strict";

// Thư viện là phần tùy chọn của kế hoạch. Bản chụp không chứa sổ vận hành.
const RecipeLibrary = (() => {
  const limit = 50;
  function check(ok, message = "Dữ liệu thư viện không hợp lệ.") {
    if (!ok) throw Error(message);
  }
  function shape(obj, fields) {
    check(obj && Object.getPrototypeOf(obj) === Object.prototype &&
      Object.keys(obj).length === fields.length && fields.every(k => Object.hasOwn(obj, k)));
  }
  function text(value, max = 60) {
    check(typeof value === "string" && value.length > 0 && value.length <= max &&
      value === value.trim() && !/[\x00-\x1f\x7f]/.test(value), "Kiểm tra tên và thông tin hồ sơ.");
  }
  function profile(f) {
    shape(f, ["channel", "region", "date", "source", "fee", "after"]);
    text(f.channel);
    text(f.region);
    text(f.source, 240);
    check(typeof f.date === "string" && /^[1-9]\d{3}-\d{2}-\d{2}$/.test(f.date) &&
      Number.isFinite(Date.parse(f.date)) && new Date(f.date).toISOString().slice(0, 10) === f.date,
      "Ngày hiệu lực không hợp lệ.");
    check(Number.isInteger(f.fee) && f.fee >= 0 && f.fee <= 9999 && typeof f.after === "boolean",
      "Phí phải từ 0 đến 99,99%.");
  }
  const keyOf = name => name.normalize().toLocaleLowerCase("vi");
  function validate(data, verify) {
    if (data === undefined) return;
    shape(data, ["recipes", "fees"]);
    for (const list of [data.recipes, data.fees])
      check(Array.isArray(list) && list.length <= limit, "Tối đa 50 món và 50 hồ sơ phí.");
    const names = new Set();
    for (const r of data.recipes) {
      shape(r, ["name", "plan"]);
      text(r.name);
      check(!names.has(keyOf(r.name)), "Tên món đã có.");
      names.add(keyOf(r.name));
      const q = r.plan;
      check(q && Object.getPrototypeOf(q) === Object.prototype && !("ops" in q) && !("library" in q));
      verify(q);
      check(q.actual === null && q.items.every(x => x.stock === 0));
    }
    for (const f of data.fees) profile(f);
  }
  function snapshot(current) {
    const { ops, library, ...core } = current;
    const q = structuredClone(core);
    q.actual = null;
    for (const x of q.items) x.stock = 0;
    return q;
  }
  function open(current, recipe) {
    const { place, fruit, ...fields } = snapshot(recipe.plan);
    return { ...current, ...fields };
  }
  function rate(raw) {
    check(/^\d{1,2}([.,]\d{1,2})?$/.test(raw), "Nhập phí 0–99,99%, tối đa hai số lẻ.");
    return Math.round(Number(raw.replace(",", ".")) * 100);
  }
  // Cùng cơ sở tính và làm tròn nửa lên theo từng đơn như BCL.plan.
  function settlement(f, sale, discount) {
    const base = f.after ? sale - discount : sale;
    const charge = Math.floor((base * f.fee + 5000) / 10000);
    return { charge, net: sale - discount - charge };
  }
  function reconcile(f, input) {
    profile(f);
    check(typeof input === "string" && input.length <= 50000, "Tối đa 50.000 ký tự.");
    const lines = input.replace(/\r\n?/g, "\n").replace(/\n+$/, "").split("\n");
    check(lines.length <= 500, "Tối đa 500 đơn.");
    return lines.map((line, i) => {
      const cells = line.split("\t").map(s => s.trim());
      const [sale, discount, actual] = cells.map(Number);
      check(cells.length === 3 && cells.every((v, j) =>
        (j === 2 ? /^-?\d+$/ : /^\d+$/).test(v) && Math.abs(Number(v)) <= 1e9) &&
        sale > 0 && discount <= sale, `Dòng ${i + 1}: cần giá bán, giảm và thực nhận (đ nguyên, tối đa 1 tỷ).`);
      const { charge, net } = settlement(f, sale, discount);
      return { sale, discount, charge, net, actual, diff: actual - net };
    });
  }
  return { validate, snapshot, open, rate, settlement, reconcile, keyOf };
})();

function validateLibrary(data) {
  RecipeLibrary.validate(data, q => validatePlan(q));
}

function renderLibrary(page) {
  const lib = p.library ?? { recipes: [], fees: [] };
  const { recipes, fees } = lib;
  const { snapshot, open, rate, settlement, reconcile, keyOf } = RecipeLibrary;
  const input = (name, label, max = 60, type = "text") =>
    `<label>${label}<input required name="${name}" maxlength="${max}" type="${type}"></label>`;
  const form = (id, body) => `<form id="${id}">${body}</form>`;
  function bind(id, handler) {
    $(id).onsubmit = e => {
      e.preventDefault();
      try {
        handler(new FormData(e.currentTarget), e.submitter?.value);
      } catch (err) {
        toast(err.message || "Kiểm tra lại dữ liệu.");
      }
    };
  }
  function finish(message) {
    dirty = true;
    render();
    toast(message);
  }
  function save(change, message) {
    const next = { ...lib, ...change };
    validateLibrary(next);
    p.library = next;
    finish(message);
  }
  const editor = $("editor"), answer = $("answer"), more = $("more");
  more.innerHTML = "";
  if (page === "menu") {
    const current = snapshot(p);
    const preview = BCL.plan(p);
    answer.innerHTML = big("Đang tính · còn lại / ly (có xét tồn)", money(preview.left / p.n), preview.left < 0) +
      row("Giá bán", money(p.sale)) + row("Số ly", p.n) + row("Món trong sổ", recipes.length);
    editor.innerHTML = box("Cất công thức hiện tại",
      note("Sửa món ở Giá vốn, rồi lưu theo tên. Trùng tên sẽ hỏi trước khi thay. Nhấn Lưu trên thanh công cụ để giữ sổ trên máy.") +
      form("libSave", input("recipe", "Tên món") + button("libStore", "Lưu công thức"))) +
      box("So sánh còn lại / ly", note("Giá A, tính ship theo số ly từng món, không dùng tồn, chưa trừ chi phí cố định.") +
        (recipes.length ? table(["Món", "Ly", "Giá bán", "Còn / ly", "Thao tác"], recipes.map(({ name, plan }, i) => [
          esc(name), plan.n, money(plan.sale), money(BCL.plan(plan).left / plan.n),
          form(`libRow${i}`, '<button value="open">Mở</button> <button value="copy">Nhân bản</button> <button value="delete" class="danger">Xóa</button>'),
        ])) : note("Chưa có công thức.")));
    more.innerHTML = box("Khi mở món", note("Thay giá, phí và định lượng; xóa tồn và thực nhận của bản đang tính. Giữ khu vực, sổ vận hành và bài tính táo."));
    const find = name => recipes.findIndex(r => keyOf(r.name) === keyOf(name));
    bind("libSave", data => {
      const name = data.get("recipe").trim();
      const index = find(name);
      if (index !== -1 && !confirm(`Thay công thức “${recipes[index].name}”?`)) return;
      const list = recipes.slice();
      list[index === -1 ? list.length : index] = { name, plan: current };
      save({ recipes: list }, "Đã ghi công thức vào sổ.");
    });
    recipes.forEach((recipe, i) => bind(`libRow${i}`, (_, action) => {
      if (action === "open" && confirm(`Mở “${recipe.name}”? Bản đang tính sẽ bị thay, tồn về 0 và xóa thực nhận.`)) {
        const next = open(p, recipe);
        validatePlan(next);
        p = next;
        finish("Đã mở món. Vào Giá vốn để chỉnh.");
      } else if (action === "copy") {
        let n = 2, name;
        do { name = `${Array.from(recipe.name).slice(0, 26).join("")} (${n++})`; } while (find(name) !== -1);
        save({ recipes: [...recipes, { name, plan: snapshot(recipe.plan) }] }, `Đã tạo ${name}.`);
      } else if (action === "delete" && confirm(`Xóa “${recipe.name}” khỏi sổ?`)) {
        save({ recipes: recipes.filter((_, j) => j !== i) }, "Đã xóa món.");
      }
    }));
    return;
  }

  editor.innerHTML = box("Quy tắc theo hợp đồng", form("libFee",
    grid(input("channel", "Kênh"), input("region", "Vùng"), input("date", "Hiệu lực từ", 10, "date"),
      input("source", "Nguồn / điều khoản", 240), input("rate", "Phí tổng (%)", 20)) +
    '<label class="check"><input name="after" type="checkbox"> Tính sau giảm của quán</label>' +
    button("libCreate", "Lưu hồ sơ phí")) + note("Một tỷ lệ, làm tròn đến đồng mỗi đơn. Không tự thêm thuế hoặc phí cố định. Tự kiểm tra vùng và ngày áp dụng.")) +
    (fees.length ? box("Đối soát nhiều đơn", form("libAudit",
      '<label>Chọn hồ sơ<select id="libSelect" name="index">' + fees.map((f, i) =>
        `<option value="${i}">${esc(f.channel)} · ${esc(f.region)} · ${f.date} · ${number(f.fee / 100)}%</option>`).join("") +
      '</select></label><div id="libInfo"></div>' +
      '<button value="apply">Áp dụng phí</button> <button class="danger" value="delete">Xóa hồ sơ</button>' +
      note("Dán 3 cột cách nhau bằng Tab, không tiêu đề: giá bán, giảm quán chịu, sàn trả. Mỗi dòng một đơn, ghi số đ nguyên. Không lưu dữ liệu dán.") +
      '<label>Giao dịch TSV<textarea name="orders" rows="5" placeholder="25000&#9;1000&#9;18000"></textarea></label>' +
      '<button class="primary" value="audit">Đối soát</button>') + '<div id="libResult" aria-live="polite"></div>') : "");
  bind("libFee", data => {
    const read = name => data.get(name).trim();
    const f = { channel: read("channel"), region: read("region"), date: read("date"), source: read("source"),
      fee: rate(read("rate")), after: data.has("after") };
    save({ fees: [f, ...fees] }, "Đã thêm hồ sơ, chưa áp dụng.");
  });
  answer.innerHTML = big("Phí đang dùng", number(p.fee / 100) + "%") + row("Hồ sơ", fees.length);
  if (!fees.length) {
    more.innerHTML = box("Đối soát", note("Tạo hồ sơ để so sánh với báo cáo sàn."));
    return;
  }
  const describe = f => `${f.channel} · ${f.region} · ${f.date} · ${number(f.fee / 100)}% ${f.after ? "sau" : "trước"} giảm`;
  function preview() {
    const f = fees[+$("libSelect").value];
    const { charge, net } = settlement(f, p.sale, p.discount);
    $("libInfo").innerHTML = note(esc(describe(f)) + "<br>Nguồn: " + esc(f.source));
    $("libResult").innerHTML = "";
    answer.innerHTML = big("Dự trả theo hồ sơ / đơn", money(net), net < 0) + row("Giá bán", money(p.sale)) +
      row("Giảm của quán", money(p.discount)) + row("Phí theo hồ sơ", money(charge)) + row("Phí đang dùng", money(BCL.plan(p).charge));
    more.innerHTML = box("Chênh lệch", note("Thực nhận − dự trả. Số âm là nhận thiếu. Chọn hồ sơ không tự đổi phí ở Giá vốn."));
  }
  $("libAudit").oninput = preview;
  preview();
  bind("libAudit", (data, action) => {
    const index = +data.get("index"), f = fees[index];
    if (action === "apply") {
      if (!confirm(`Thay phí đang dùng bằng ${describe(f)}?\nNguồn: ${f.source}`)) return;
      p.fee = f.fee;
      p.after = f.after;
      finish("Đã áp dụng phí cho kế hoạch hiện tại.");
    } else if (action === "delete") {
      if (confirm(`Xóa hồ sơ ${describe(f)}?`))
        save({ fees: fees.filter((_, j) => index !== j) }, "Đã xóa hồ sơ, không đổi phí đang dùng.");
    } else if (action === "audit") {
      preview();
      const rows = reconcile(f, data.get("orders"));
      const sum = k => rows.reduce((s, x) => s + x[k], 0);
      answer.innerHTML = big("Tổng chênh lệch", money(sum("diff")), sum("diff") < 0) +
        row("Đơn lệch", `${rows.filter(x => x.diff !== 0).length} / ${rows.length}`) +
        row("Tổng phí", money(sum("charge"))) + row("Dự trả", money(sum("net"))) + row("Thực nhận", money(sum("actual")));
      $("libResult").innerHTML = table(["Dòng", "Phí", "Dự trả", "Thực nhận", "Chênh"],
        rows.map((x, i) => [i + 1, money(x.charge), money(x.net), money(x.actual), money(x.diff)]));
    }
  });
}

if (typeof module !== "undefined") module.exports = RecipeLibrary;
