const $ = (selector) => document.querySelector(selector);
const money = (value) =>
  (value / 100)
    .toLocaleString("ru-RU", { minimumIntegerDigits: 1 })
    .replace(/^(\d)(\d{3})$/, "$1 $2") + " ₽";
const stage = $("#stage");
const steps = [...stage.options].map((option) => option.text);
let order;

// Only the middle snapshot represents the supplied order and invoice.
function snapshot(index) {
  if (index === 0)
    return order.items.map(({ id, clientName, quantity, unit }) => ({
      id,
      clientName,
      quantity,
      unit,
      status: "pending",
    }));
  if (index === 1) return order.items;
  return order.items.map((item) =>
    item.status === "matched"
      ? item
      : {
          ...item,
          status: "matched",
          supplierName: "Тройник ПВХ DN160/110, 45° (пример)",
          supplierSku: "DEMO-010",
          unitPriceKopecks: 115000,
          lineTotalKopecks: item.quantity * 115000,
          shippingEta: "5-7 рабочих дней после оплаты",
        },
  );
}

function render() {
  const index = stage.selectedIndex;
  const items = snapshot(index);
  const ready = items.filter((item) => item.status === "matched");
  const waiting = items.filter((item) => item.status === "pending");
  const total = ready.reduce((sum, item) => sum + item.lineTotalKopecks, 0);
  const messages = [
    "Проверяем список и количество. Затем подберём товары у поставщиков. От вас пока ничего не требуется.",
    "Уточняем цену и срок отгрузки тройника DN160/110. Дождитесь полного предложения.",
    "Сверьте товары и сроки перед согласованием. Десятая позиция и её цена добавлены для демонстрации.",
  ];
  $("#summary").innerHTML = `
    <article><ol>${steps
      .map(
        (
          step,
          i,
        ) => `<li class="${i < index ? "done" : i === index ? "current" : ""}"
      ${i === index ? 'aria-current="step"' : ""}><b>${i < index ? "✓" : i + 1}</b>${step}</li>`,
      )
      .join("")}</ol>
    <h2>${["Заявка получена", "Подобрано " + ready.length + " из " + items.length + " позиций", "Все позиции подобраны"][index]}</h2>
    <p>${messages[index]}</p></article>
    <aside><div class="bar">${["Стоимость", "Предварительный итог", "Итого · пример"][index]}
    <small>${order.paymentStatus === "unpaid" ? "Не оплачено" : "Статус уточняется"}</small></div>
    <strong>${ready.length ? money(total) : "Уточняется"}</strong>
    ${index === 1 ? `<div>За 9 позиций. После подбора 10-й сумма изменится.</div>` : index === 0 ? "Стоимость появится после подбора." : "Полный счёт ещё не выставлен."}
    ${index !== 1 ? "<p>Исходный счёт на 9 позиций · " + money(order.totalKopecks) + "</p>" : ""}
    <a download href="./${order.invoice.filename}"><svg width="19" height="19" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M10 1v12m-5-5 5 5 5-5M2 13v5h16v-5"/></svg>
    Скачать ${index === 1 ? "" : "исходный "}счёт <span>PDF</span></a></aside>`;
  const groups = [
    ["Все", items],
    ["Подобраны", ready],
    ["Ждут подбора", waiting],
  ];
  $("#filters").replaceChildren();
  groups.forEach(([label, rows], i) => {
    const button = document.createElement("button");
    button.textContent = label + " " + rows.length;
    button.disabled = !rows.length;
    button.onclick = () => {
      for (const other of $("#filters").children)
        other.setAttribute("aria-pressed", String(other === button));
      $("tbody").innerHTML = rows.map(row).join("");
    };
    $("#filters").append(button);
    if (!i) button.click();
    else button.setAttribute("aria-pressed", "false");
  });
}

function row(item) {
  const matched = item.status === "matched";
  const eta = item.shippingEta?.replace("-", "–").split(" после ")[0];
  return `<tr><td>${item.id}</td><td>${item.clientName}</td>
    <td>${matched ? item.supplierName + "<sub>" + item.supplierSku + "</sub>" : "<em>Ждёт подбора</em><sub>Пока не входит в итог</sub>"}</td>
    <td>${item.quantity} ${item.unit}</td>
    <td>${matched ? money(item.unitPriceKopecks) : "—"}</td>
    <td>${matched ? money(item.lineTotalKopecks) : "—"}</td>
    <td>${eta ? eta + "<sub>после оплаты</sub>" : "Уточняется"}</td></tr>`;
}

async function start() {
  const response = await fetch("./order.json");
  if (!response.ok) throw Error(response.status);
  order = await response.json();
  document.title =
    ($("#number").textContent = "Заявка №" + order.number) + " · Гектор";
  const payer = order.payer;
  $("#company").textContent = payer.name + "   ›";
  $("#company").onclick = () => $("dialog").showModal();
  $("dl").innerHTML = Object.entries({
    Организация: payer.name,
    ИНН: payer.inn,
    КПП: payer.kpp,
    Адрес: payer.address,
    "Электронная почта": payer.email,
  })
    .map(([key, value]) => `<dt>${key}</dt><dd>${value}</dd>`)
    .join("");
  stage.onchange = render;
  stage.selectedIndex = 1;
  render();
  $("section").hidden = $("#company").disabled = stage.disabled = false;
}
start().catch((error) => {
  console.error(error);
  $("#summary").textContent =
    "Не удалось открыть заявку. Проверьте подключение и обновите страницу.";
});
