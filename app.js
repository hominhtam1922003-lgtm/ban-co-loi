"use strict";
const $ = (id) => document.getElementById(id);
const money = (v) => Math.round(v).toLocaleString("vi-VN") + " đ";
const number = (v) => v.toLocaleString("vi-VN", { maximumFractionDigits: 3 });
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const item = (name, unit, size, price, use, alt = null) => ({
  name,
  unit,
  size: size * 1000,
  price,
  use: use * 1000,
  stock: 0,
  loss: 0,
  alt,
});
function initial() {
  return {
    place: "Ninh Kiều, Cần Thơ",
    n: 50,
    sale: 25000,
    fee: 2500,
    discount: 0,
    after: false,
    other: 0,
    fixed: 9000000,
    target: 10000,
    actual: null,
    ship: [20000, 25000],
    free: [0, 0],
    items: [
      item("Trà đen B251", "g", 500, 56600, 8, 61000),
      item("Sữa đặc ES xanh", "g", 1000, 39300, 30, 37000),
      item("Đường", "g", 1000, 25000, 15, 23000),
      item("Đá viên", "g", 10000, 18000, 180, 20000),
      item("Ly và nắp", "bộ", 50, 40000, 1, 38000),
    ],
    fruit: {
      q: 50,
      a: 90000,
      b: 72000,
      fa: 15000,
      fb: 40000,
      la: 5,
      lb: 12,
      u: 130000,
      s: 0,
      hard: false,
    },
  };
}
const key = "bcl.plan.v1";
let p = initial(),
  page = "tea",
  dirty = false,
  saved = false,
  timer,
  validated = true;
function toast(text) {
  $("toast").textContent = text;
  clearTimeout(timer);
  timer = setTimeout(() => ($("toast").textContent = ""), 3200);
}
try {
  const data = JSON.parse(localStorage.getItem(key));
  if (data) {
    if (
      !data.items.every(
        (x) =>
          ["g", "ml", "bộ", "cái"].includes(x.unit) &&
          typeof x.name === "string",
      ) ||
      typeof data.place !== "string"
    )
      throw Error();
    BCL.best(data);
    BCL.fruit(data.fruit);
    p = data;
    saved = true;
  }
} catch {
  toast("Không đọc được dữ liệu đã lưu. Đang dùng mẫu.");
}
const get = (k) => k.split(".").reduce((v, x) => v[x], p);
function field(k, label, scale = 1, min = 0, max = 1e9, optional = false) {
  const v = get(k);
  return (
    "<label>" +
    label +
    '<input type="text" inputmode="decimal" data-key="' +
    k +
    '" data-scale="' +
    scale +
    '" data-min="' +
    min +
    '" data-max="' +
    max +
    '" ' +
    (optional ? "" : "required") +
    ' value="' +
    (v === null ? "" : number(v / scale)) +
    '"></label>'
  );
}
function textField(k, label) {
  return (
    "<label>" +
    label +
    '<input required maxlength="60" data-key="' +
    k +
    '" value="' +
    esc(get(k)) +
    '"></label>'
  );
}
function check(k, label) {
  return (
    '<label class="check"><input type="checkbox" data-key="' +
    k +
    '" ' +
    (get(k) ? "checked" : "") +
    "> " +
    label +
    "</label>"
  );
}
const box = (title, body) =>
  "<section><h2>" + title + "</h2>" + body + "</section>";
const grid = (...f) => '<div class="grid">' + f.join("") + "</div>";
const note = (s) => '<p class="note">' + s + "</p>";
const button = (id, t) =>
  '<button class="primary" id="' + id + '">' + t + "</button>";
const row = (label, value) =>
  '<div class="row"><span>' + label + "</span><b>" + value + "</b></div>";
const big = (label, value, loss = false) =>
  "<small>" +
  label +
  '</small><strong class="' +
  (loss ? "loss" : "") +
  '">' +
  value +
  "</strong>";
function ingredients() {
  return box(
    "Định lượng & giá nhập",
    note(
      "Mở từng dòng để sửa. Giá một gói, không phải giá mỗi ly. Bỏ trống giá B nếu chỉ mua ở A.",
    ) +
      p.items
        .map((x, i) => {
          const k = "items." + i + ".";
          return (
            '<details><summary id="line' +
            i +
            '"></summary>' +
            grid(
              textField(k + "name", "Tên nguyên liệu"),
              '<label>Đơn vị<select data-key="' +
                k +
                'unit">' +
                ["g", "ml", "bộ", "cái"]
                  .map(
                    (u) =>
                      "<option " +
                      (x.unit === u ? "selected" : "") +
                      ">" +
                      u +
                      "</option>",
                  )
                  .join("") +
                "</select></label>",
              field(k + "size", "Lượng / gói", 1000, 1),
              field(k + "use", "Dùng / ly", 1000, 1),
              field(k + "stock", "Tồn trước sơ chế", 1000),
              field(k + "loss", "Hao hụt (%)", 100, 0, 9999),
              field(k + "price", "Giá A (đ)", 1, 0),
              field(k + "alt", "Giá B (đ)", 1, 0, 1e9, true),
            ) +
            '<p class="note">Dùng cùng đơn vị cho tồn, gói và phần dùng. Chỉ so hai báo giá cùng quy cách.</p><button class="danger" data-remove="' +
            i +
            '">Xóa dòng</button></details>'
          );
        })
        .join("") +
      '<div class="action">' +
      button("add", "＋ Thêm nguyên liệu") +
      "</div>",
  );
}
function sales() {
  return box(
    "Kế hoạch bán trà sữa",
    grid(
      field("n", "Số ly cần bán", 1, 1, 5000),
      field("sale", "Giá bán / ly (đ)", 1, 1),
      field("fee", "Phí sàn (%)", 100, 0, 9999),
      field("discount", "Giảm quán chịu / ly (đ)"),
      field("other", "Biến phí khác / ly (đ)"),
      field("target", "Muốn còn lại / ly (đ)"),
    ) +
      check("after", "Phí tính sau phần giảm của quán") +
      "<details><summary>Đối soát và hòa vốn</summary>" +
      grid(
        field("actual", "Sàn trả / đơn (đ)", 1, -1e9, 1e9, true),
        field("fixed", "Chi phí cố định / tháng (đ)"),
      ) +
      note(
        "Một đơn một ly. Để trống tiền sàn trả nếu chưa có báo cáo. Chênh lệch = thực nhận − dự trả, chưa trừ giá vốn.",
      ) +
      "</details>",
  );
}
function shipping() {
  return box(
    "Giao hàng từ hai nguồn",
    textField("place", "Khu vực ghi trên yêu cầu báo giá") +
      grid(
        ...[0, 1].flatMap((i) => {
          const s = i ? "B" : "A";
          return [
            field("ship." + i, "Ship " + s + " / chuyến (đ)"),
            field("free." + i, "A B".split(" ")[i] + " miễn ship từ (đ)"),
          ];
        }),
      ) +
      note(
        "Ngưỡng 0 = không ưu đãi. Vị trí không tự lấy giá. Chỉ dùng nguồn giao được, đủ hàng và không có mức đặt tối thiểu.",
      ),
  );
}
function fruitForm() {
  const f = (k, l, m = 1e9) => field("fruit." + k, l, 1, 0, m);
  return (
    box(
      "Hai báo giá cùng phẩm cấp",
      grid(
        f("a", "A · bán lẻ (đ/kg)"),
        f("b", "B · thùng 10 kg (đ/kg)"),
        f("fa", "Ship A (đ)"),
        f("fb", "Ship B (đ)"),
        f("la", "Hao hụt A (%)", 99),
        f("lb", "Hao hụt B (%)", 99),
      ),
    ) +
    box(
      "Nếu lượng bán thay đổi?",
      grid(
        f("q", "Xác suất bán 8 kg (%)", 100),
        f("u", "Mua bù gấp (đ/kg)"),
        f("s", "Thu hồi hàng dư (đ/kg)"),
      ) +
        check("fruit.hard", "Không mua bù được, phải đủ 8 kg") +
        note(
          "Phần xác suất còn lại chia đều cho mức bán 3 và 6 kg. Nếu mua bù được, giả định mua ngay đúng lượng thiếu, giá đã gồm giao. Đây là kịch bản do bạn đặt, không phải dự báo.",
        ),
    ) +
    '<div id="options"></div>'
  );
}
function table(head, rows) {
  return (
    '<div class="wide"><table><thead><tr>' +
    head.map((v) => "<th>" + v + "</th>").join("") +
    "</tr></thead><tbody>" +
    rows
      .map(
        (r) => "<tr>" + r.map((x) => "<td>" + x + "</td>").join("") + "</tr>",
      )
      .join("") +
    "</tbody></table></div>"
  );
}
function render() {
  const [title, subtitle] = {
    tea: [
      "Một ly lời bao nhiêu?",
      "Từ giá nhập cả gói đến chi phí cho từng ly.",
    ],
    buy: ["Đi chợ cho quán", "So cả giỏ sau phí giao, không chỉ giá từng món."],
    fruit: [
      "Mua lẻ hay lấy thùng?",
      "Thử thay đổi lượng bán, hao hụt và chi phí mua bù.",
    ],
  }[page];
  $("title").textContent = title;
  $("subtitle").textContent = subtitle;
  document
    .querySelectorAll("nav button")
    .forEach((b) => b.setAttribute("aria-pressed", b.dataset.page === page));
  $("editor").innerHTML =
    page === "fruit"
      ? fruitForm()
      : (page === "tea"
          ? sales()
          : box(
              "Giỏ nguyên liệu",
              grid(field("n", "Số ly cần bán", 1, 1, 5000)) +
                '<div id="options"></div>',
            )) +
        shipping() +
        ingredients();
  $("editor").classList.remove("enter");
  requestAnimationFrame(() => $("editor").classList.add("enter"));
  compute();
}
function compute() {
  $("status").textContent =
    (dirty ? "Đã sửa · " : saved ? "Đã lưu · " : "Mẫu · ") +
    (page === "fruit" ? "Táo giả lập" : p.place) +
    " · Giá chưa xác minh";
  $("more").innerHTML = "";
  if ($("options")) $("options").innerHTML = "";
  if (page !== "fruit")
    p.items.forEach((x, i) => {
      $("line" + i).innerHTML =
        esc(x.name) +
        "<span>" +
        number(x.use / 1000) +
        " " +
        esc(x.unit) +
        "/ly · A " +
        money(x.price) +
        "/gói</span>";
    });
  try {
    if ($("editor").querySelector("[aria-invalid=true]"))
      throw Error("Kiểm tra ô đánh dấu. Gõ 25.000 cho tiền, 1,5 cho lượng lẻ.");
    if (page === "fruit") fruitResult();
    else {
      if (p.discount > p.sale) throw Error("Giảm giá không được vượt giá bán.");
      const base = BCL.plan(p);
      const { winner: w, count } = BCL.best(p);
      if (page === "tea") {
        $("answer").innerHTML =
          big(
            "Còn lại mỗi ly · mua tại A",
            money(base.left / p.n),
            base.left < 0,
          ) +
          "<small>" +
          number((base.left / p.n / p.sale) * 100) +
          "% giá bán · chưa trừ chi phí cố định</small>" +
          row("Nguyên liệu và bao bì", money(base.ingredients / p.n)) +
          row("Ship nhập phân bổ", money(base.ship / p.n)) +
          row("Phí sàn mỗi đơn", money(base.charge)) +
          row("Giảm và biến phí khác", money(p.discount + p.other)) +
          row("Sàn dự trả", money(base.net)) +
          (base.diff === null ? "" : row("Chênh thực nhận", money(base.diff))) +
          row("Còn lại cho " + p.n + " ly", money(base.left)) +
          button("basket", "Xem giỏ nhập →");
        $("more").innerHTML = box(
          "Mốc cần nhớ",
          row(
            "Giá tối thiểu đạt mục tiêu",
            base.goalPrice === null ? "Vượt giới hạn" : money(base.goalPrice),
          ) +
            row(
              "Hòa vốn / tháng",
              base.breakeven === null
                ? "Không khả thi"
                : number(base.breakeven) + " ly",
            ) +
            row("Tiền mua mới tại A", money(base.cash)) +
            note(
              "Giá vốn theo giá thay thế A, kể cả tồn. Phân bổ hết ship mới cho lượt này. Giả định chi phí mỗi ly không đổi khi tính hòa vốn. Không phải lãi ròng.",
            ),
        );
      } else {
        $("options").innerHTML = table(
          ["Vật tư", "Kho", "Gói", "Dư sau dùng", "Tiền mua"],
          w.rows.map((r, i) => [
            esc(p.items[i].name),
            r.packs ? (r.alt ? "B" : "A") : "Tồn",
            r.packs,
            number(r.left / 1000) + " " + esc(p.items[i].unit),
            money(r.cash),
          ]),
        );
        $("answer").innerHTML =
          big("Tiền cần chuẩn bị", money(w.cash)) +
          "<small>Thấp nhất trong " +
          count +
          " cách chia giỏ đã xét</small>" +
          row("Hàng từ A", money(w.totals[0])) +
          row("Hàng từ B", money(w.totals[1])) +
          row("Tổng phí giao", money(w.ship)) +
          row("Nếu chỉ mua A", money(base.cash)) +
          row("Giảm tiền nhập", money(base.cash - w.cash)) +
          button("quote", "Tạo tin nhắn hỏi giá");
        $("more").innerHTML = box(
          "Cách chọn giỏ",
          note(
            "Mỗi dòng mua đủ gói từ một nguồn, sau khi trừ tồn và tính hao hụt. Không mua thừa để săn ưu đãi. Chỉ tối ưu tiền cần trả, không thay đổi giá vốn tham chiếu A ở tab Giá vốn.",
          ),
        );
      }
    }
    validated = true;
  } catch (e) {
    validated = false;
    $("answer").innerHTML = "<b>Chưa thể tính</b><br>" + esc(e.message);
  }
}
function fruitResult() {
  const rows = BCL.fruit(p.fruit),
    first = rows[0],
    safe = rows.reduce((x, y) => (x.regret <= y.regret ? x : y)),
    label = (r) => (r.bulk ? "B" : "A") + " · " + r.kg + " kg";
  $("options").innerHTML = box(
    "Các phương án",
    table(
      ["Mua", "Chi đầu", "Đạt (kg)", "Kỳ vọng"],
      rows.map((r) => [
        label(r),
        money(r.cost),
        number(r.usable),
        money(r.mean),
      ]),
    ),
  );
  $("answer").innerHTML =
    big("Chi phí kỳ vọng thấp nhất", money(first.mean)) +
    row("Phương án", label(first)) +
    row("Chi ban đầu", money(first.cost)) +
    first.z
      .map((v, i) => row("Nếu bán " + [3, 6, 8][i] + " kg", money(v / 100)))
      .join("");
  $("more").innerHTML = box(
    "Nếu sợ chọn sai",
    row("Ít thiệt nhất khi đoán sai", label(safe)) +
      row("Chênh xấu nhất", money(safe.regret)) +
      note(
        "So với lựa chọn tốt nhất khi biết trước từng mức bán. Xét cả ba mức, kể cả xác suất 0. Chọn một nguồn: A từ 1–10 kg hoặc một thùng B.",
      ),
  );
}
function parse(el) {
  const raw = el.value.trim();
  if (el.type === "checkbox") return el.checked;
  if (!el.dataset.scale) {
    if (!raw) throw Error();
    return raw;
  }
  if (!raw && !el.required) return null;
  if (!/^-?(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d+)?$/.test(raw)) throw Error();
  const scale = +el.dataset.scale;
  if ((raw.split(",")[1] || "").length > Math.log10(scale)) throw Error();
  const v = Math.round(
    Number(raw.replaceAll(".", "").replace(",", ".")) * scale,
  );
  if (!Number.isSafeInteger(v) || v < +el.dataset.min || v > +el.dataset.max)
    throw Error();
  return v;
}
$("editor").addEventListener("input", (e) => {
  const el = e.target;
  if (!el.dataset.key) return;
  const path = el.dataset.key.split("."),
    k = path.pop(),
    obj = path.reduce((o, x) => o[x], p);
  try {
    obj[k] = parse(el);
    el.removeAttribute("aria-invalid");
    dirty = true;
  } catch {
    el.setAttribute("aria-invalid", "true");
  }
  compute();
});
$("editor").addEventListener("focusout", (e) => {
  const el = e.target;
  if (el.dataset.scale && !el.hasAttribute("aria-invalid") && el.value !== "")
    el.value = number(get(el.dataset.key) / el.dataset.scale);
});
function modal(html) {
  $("content").innerHTML = html;
  $("modal").showModal();
}
function quote() {
  const { winner } = BCL.best(p);
  let html = "<h2>Hỏi giá từng nguồn</h2>";
  for (const alt of [false, true]) {
    const list = winner.rows.flatMap((r, i) => {
      const x = p.items[i];
      return r.alt === alt && r.packs
        ? [
            "- " +
              x.name +
              ": " +
              r.packs +
              " gói × " +
              number(x.size / 1000) +
              " " +
              x.unit,
          ]
        : [];
    });
    if (list.length)
      html +=
        "<h3>Nguồn " +
        (alt ? "B" : "A") +
        '</h3><textarea readonly rows="7">' +
        esc(
          "Mình cần giao đến " +
            p.place +
            ":\n" +
            list.join("\n") +
            "\nNhờ báo giá đúng quy cách, tồn, VAT, phí giao, thời gian giao và hạn báo giá. Xin ghi riêng nếu thay hàng.",
        ) +
        '</textarea><button class="copy">Sao chép</button>';
  }
  modal(html.includes("textarea") ? html : html + "Đủ tồn, chưa cần nhập.");
}
function guide() {
  modal(
    '<h2>Sử dụng sổ tính</h2><p>Chọn Giá vốn để sửa mẫu trà sữa, mở từng nguyên liệu để nhập định lượng và giá. Nhập tiền 25000 hoặc 25.000; lượng 1,5 dùng dấu phẩy. Giá 0 là miễn phí, không phải chưa biết. Chỉ dùng số liệu đã kiểm tra khi quyết định mua.</p><h3>Phương pháp</h3><p>Giá vốn mỗi ly = tổng lượng dùng × giá gói / quy cách / tỷ lệ thu hồi. Làm tròn chi phí mỗi dòng cho cả lượt đến đồng. Tồn và gói tính trước sơ chế, phần dùng tính sau sơ chế. Phí sàn làm tròn từng đơn. Còn lại = giá bán − giảm − phí − biến phí − nguyên liệu − ship nhập phân bổ. Không tự tính thuế.</p><p>Giỏ nhập so tiền mua cả gói. Nhập táo tính chi phí mua + mua thiếu − giá trị dư. Các mẫu độc lập. Không dự báo nhu cầu thực.</p><h3>Nguồn và giới hạn</h3><p>Giá trà và sữa A khởi tạo theo ví dụ niêm yết <a href="https://cafenguyenchatcantho.com/" target="_blank" rel="noreferrer">Copha</a>, chưa xác nhận tại nơi giao. Các số khác là giả định. Không có cập nhật trực tiếp hay liên kết thương mại. Tự kiểm tra phí trên hợp đồng và báo cáo sàn.</p><h3>Dữ liệu của bạn</h3><p>Tính tại trình duyệt. Chỉ lưu một bản trên thiết bị khi nhấn Lưu; bản mới thay bản cũ. Không đồng bộ hay gửi công thức. Tránh lưu trên máy dùng chung. Xóa dữ liệu trình duyệt có thể làm mất bản lưu. Hosting có thể có nhật ký truy cập. Đặt lại sẽ xóa bản lưu của ứng dụng sau khi xác nhận.</p>',
  );
}
function navigate(next) {
  if (!validated) {
    $("editor").querySelector("[aria-invalid=true]")?.focus();
    toast("Sửa dữ liệu trước khi chuyển trang.");
    return;
  }
  page = next;
  render();
  window.scrollTo(0, 0);
}
document.addEventListener("click", async (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.page) return navigate(b.dataset.page);
  if (b.dataset.remove !== undefined) {
    if ($("editor").querySelector("[aria-invalid=true]"))
      return toast("Sửa ô đánh dấu trước khi xóa dòng.");
    if (p.items.length === 1) return toast("Giữ ít nhất một nguyên liệu.");
    if (confirm("Xóa dòng nguyên liệu này?")) {
      p.items.splice(+b.dataset.remove, 1);
      dirty = true;
      render();
    }
    return;
  }
  if (b.classList.contains("copy")) {
    try {
      await navigator.clipboard.writeText(b.previousElementSibling.value);
      b.textContent = "Đã sao chép";
    } catch {
      b.previousElementSibling.select();
      b.textContent = "Hãy sao chép phần đã chọn";
    }
    return;
  }
  switch (b.id) {
    case "guide":
    case "method":
      guide();
      break;
    case "close":
      $("modal").close();
      break;
    case "save":
      if (!validated) return toast("Cần sửa số liệu trước khi lưu.");
      try {
        localStorage.setItem(key, JSON.stringify(p));
        saved = true;
        dirty = false;
        compute();
        toast("Đã lưu kế hoạch trên máy này.");
      } catch {
        toast("Không thể lưu. Kiểm tra quyền lưu trữ.");
      }
      break;
    case "reset":
      if (confirm("Xóa cả bản lưu và khôi phục tất cả số liệu mẫu?")) {
        try {
          localStorage.removeItem(key);
        } catch {
          toast("Không thể xóa bản lưu.");
        }
        p = initial();
        dirty = saved = false;
        render();
      }
      break;
    case "add":
      if (!validated) return toast("Sửa dữ liệu trước khi thêm.");
      if (p.items.length >= 12) return toast("Tối đa 12 dòng để so giỏ.");
      p.items.push(item("Nguyên liệu mới", "g", 1000, 0, 1));
      dirty = true;
      render();
      const last = $("editor").querySelector(
        "section:last-child details:last-of-type",
      );
      last.open = true;
      last.querySelector("input").select();
      toast("Nhớ thay giá 0 bằng giá thực.");
      break;
    case "basket":
      navigate("buy");
      break;
    case "quote":
      quote();
      break;
  }
});
new IntersectionObserver((entries) =>
  document
    .querySelector(".mobile")
    .classList.toggle(
      "hide",
      entries[0].isIntersecting || entries[0].boundingClientRect.top < 0,
    ),
).observe($("answer"));
render();
