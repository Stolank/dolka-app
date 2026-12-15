"use strict";
const $ = (id) => document.getElementById(id);
const { KEY, MEALS, dayKey, shiftDay, total, balance, portion } = Diary;
const format = (n) =>
  n > 0 && n < 0.01 ? "< 0,01" : n.toLocaleString("ru-RU", { maximumFractionDigits: 2 });
const clean = (text) => text.toLowerCase().replaceAll("ё", "е").trim().replace(/\s+/g, " ");
const showError = (el, message = "") => {
  el.textContent = message;
  el.hidden = !message;
};
function button(style, action) {
  const el = document.createElement("button");
  el.type = "button";
  el.className = style;
  el.onclick = action;
  return el;
}
$("defs").innerHTML = drawings.defs;
for (const el of document.querySelectorAll("[data-icon]")) el.outerHTML = icon(el.dataset.icon);
for (const [i, label] of MEALS.entries()) $("meal").add(new Option(label, i));

let data = Diary.read(null);
let today = dayKey(),
  selected = today;
let editing = null,
  formDay,
  matched = null;
function load() {
  try {
    data = Diary.read(localStorage.getItem(KEY));
    showError($("storageError"));
    return true;
  } catch {
    showError(
      $("storageError"),
      "Не удалось прочитать дневник. Проверьте доступ к хранилищу браузера. Запись отключена для защиты данных.",
    );
    return false;
  }
}
function save(change, error) {
  if (!load()) return showError(error, "Дневник недоступен. Запись не сохранена.");
  try {
    const updated = change(data);
    if (!updated) return false;
    localStorage.setItem(KEY, JSON.stringify(updated));
    data = updated;
    return true;
  } catch {
    showError(error, "Не удалось сохранить изменения. Проверьте свободное место и доступ к хранилищу.");
    return false;
  }
}
function dateLabel(day) {
  const label = new Date(day + "T12:00:00").toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
    year: day.slice(0, 4) === today.slice(0, 4) ? undefined : "numeric",
  });
  return (day === today ? "Сегодня, " : day === shiftDay(today, -1) ? "Вчера, " : "") + label;
}
const entriesFor = (day) => data.entries.filter((item) => item.day === day);
function changeDay(day) {
  selected = day;
  render();
}
function render() {
  const items = entriesFor(selected);
  const { eaten, rest, over } = balance(items, data.limit);
  $("dateLabel").textContent = dateLabel(selected);
  $("next").disabled = selected >= today;
  $("prev").disabled = selected <= "1900-01-01";
  $("eaten").textContent = format(eaten);
  $("limit").textContent = format(data.limit);
  $("remaining").textContent = format(Math.abs(rest));
  $("remaining").className = $("remaining").textContent.length > 6 ? "small" : "";
  $("caption").textContent = over ? "ккал сверх лимита" : "ккал осталось";
  $("progress").style.strokeDasharray = Math.min(100, (Math.abs(rest) / data.limit) * 100) + " 100";
  $("progress").style.opacity = rest === 0 ? "0" : "1";
  document.querySelector(".summary").classList.toggle("over", over);
  $("warning").hidden = rest > 0;
  $("warning").textContent = over
    ? "Лимит превышен на " + format(-rest) + " ккал"
    : rest === 0
      ? "Дневной лимит достигнут"
      : "";
  $("meals").replaceChildren();
  MEALS.forEach((name, i) => {
    const group = items.filter((item) => item.meal === i);
    const block = document.createElement("div");
    block.className = "meal";
    const add = button("mealHead", () => openFood(i));
    add.title = "Добавить еду — " + name;
    add.innerHTML =
      '<span class="plate">' +
      foodArt(["toast", "salad", "fish", "apple"][i]) +
      "</span>" +
      "<span>" +
      name +
      "<small>" +
      format(total(group)) +
      ' ккал</small></span><span class="plus">' +
      icon("plus") +
      "</span>";
    block.append(add);
    for (const item of group) {
      const btn = button("entry", () => openFood(i, null, item));
      btn.innerHTML =
        "<span></span><b>" +
        format(item.grams) +
        " г · " +
        format(total([item])) +
        " ккал</b>" +
        icon("edit");
      btn.firstChild.textContent = item.name;
      block.append(btn);
    }
    $("meals").append(block);
  });
  $("favorites").replaceChildren();
  for (const [index, product] of foods.slice(0, 6).entries()) {
    const quick = button("quickFood", () => openFood(undefined, catalogue()[index]));
    const label = ["Яблоко", "Банан", "Яйцо", "Гречка", "Курица", "Творог"][index];
    quick.innerHTML = foodArt(product[2]) + "<span>" + label + "</span>" + icon("plus");
    $("favorites").append(quick);
  }
}

function catalogue() {
  const all = new Map(foods.map((p) => [clean(p[0]), p]));
  for (const item of data.entries) {
    const key = clean(item.name);
    all.set(key, [item.name, item.rate, null, all.get(key)?.[3], true]);
  }
  return [...all.values()];
}
function autoMeal() {
  const hour = new Date().getHours();
  return hour < 11 ? 0 : hour < 16 ? 1 : hour < 18 ? 3 : 2;
}
function openFood(meal = autoMeal(), product = null, item = null) {
  editing = item;
  formDay = selected;
  $("foodForm").reset();
  $("results").replaceChildren();
  $("foodTitle").textContent = item ? "Изменить запись" : "Добавить еду";
  $("forDay").textContent = dateLabel(formDay);
  $("save").textContent = item ? "Сохранить изменения" : "Добавить в дневник";
  $("remove").hidden = !item;
  $("meal").value = meal;
  $("grams").value = item ? String(item.grams).replace(".", ",") : "";
  matched = item ? [item.name, item.rate, null, null, true] : product;
  $("name").value = matched?.[0] || "";
  $("rate").value = matched ? String(matched[1]).replace(".", ",") : "";
  preview();
  $("editor").showModal();
  $("editor").scrollTop = 0;
  const target = matched ? $("grams") : $("name");
  target.focus();
  target.select();
}
function productButtons(container, query, choose, max) {
  container.replaceChildren();
  const words = clean(query).split(" ");
  const list = catalogue().filter((p) => words.every((w) => clean(p[0] + " " + (p[3] || "")).includes(w)));
  for (const p of list.slice(0, max)) {
    const btn = button("product", () => choose(p));
    btn.innerHTML = "<span></span><b>" + format(p[1]) + " ккал</b>";
    btn.firstChild.textContent = p[0];
    container.append(btn);
  }
  if (!list.length) container.textContent = "Нет в списке. Укажите калорийность с упаковки.";
}
function chooseProduct(p) {
  matched = p;
  $("name").value = p[0];
  $("rate").value = String(p[1]).replace(".", ",");
  $("results").replaceChildren();
  $("grams").focus();
  preview();
}
function suggest() {
  const query = clean($("name").value);
  const exact = catalogue().find((p) => clean(p[0]) === query);
  if (exact || matched) $("rate").value = exact ? String(exact[1]).replace(".", ",") : "";
  matched = exact;
  if (!query || exact) $("results").replaceChildren();
  else productButtons($("results"), query, chooseProduct, 5);
  preview();
}
function currentPortion() {
  return portion($("name").value, $("grams").value, $("rate").value, Number($("meal").value));
}
function preview() {
  showError($("foodError"));
  $("hint").textContent = matched
    ? matched[4]
      ? "Калорийность из вашей записи. Можно изменить."
      : "Примерная калорийность. Можно уточнить по упаковке."
    : "Для своего продукта укажите ккал на 100 г.";
  try {
    const item = currentPortion();
    $("preview").textContent = "В порции " + format(total([item])) + " ккал";
  } catch {
    $("preview").textContent = "";
  }
}
$("name").oninput = suggest;
$("name").onkeydown = (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    const first = $("results").querySelector("button");
    if (first) first.click();
    else $("grams").focus();
  }
};
$("grams").oninput = preview;
$("rate").oninput = preview;
for (const id of ["grams", "rate", "meal"]) $(id).onfocus = () => $("results").replaceChildren();

function commitEntry(item) {
  const id = editing?.id || Date.now() + "-" + Math.random().toString(36).slice(2);
  const entry = { ...item, id, day: formDay };
  const saved = save((current) => {
    const entries = [...current.entries];
    if (editing) {
      const index = entries.findIndex((e) => e.id === id);
      if (JSON.stringify(entries[index]) !== JSON.stringify(editing)) {
        return showError($("foodError"), "Запись уже изменена. Закройте форму и откройте запись заново.");
      }
      if (item) entries[index] = entry;
      else entries.splice(index, 1);
    } else entries.push(entry);
    return { ...current, entries };
  }, $("foodError"));
  if (saved) {
    $("editor").close();
    changeDay(formDay);
    window.scrollTo(0, 0);
  }
}
$("foodForm").onsubmit = (e) => {
  e.preventDefault();
  if (!$("editor").open) return;
  let item;
  try {
    item = currentPortion();
  } catch (err) {
    return showError($("foodError"), err.message);
  }
  commitEntry(item);
};
$("remove").onclick = () => {
  if (editing && confirm("Удалить запись «" + editing.name + "»?")) commitEntry(null);
};
$("add").onclick = () => openFood();
$("prev").onclick = () => changeDay(shiftDay(selected, -1));
$("next").onclick = () => changeDay(shiftDay(selected, 1));
$("home").onclick = () => changeDay(today);
for (const close of document.querySelectorAll(".close"))
  close.onclick = () => close.closest("dialog").close();

function panel(title, html) {
  $("panelTitle").textContent = title;
  $("content").innerHTML = html;
  $("panel").showModal();
  $("panel").scrollTop = 0;
}
$("date").onclick = () => {
  panel(
    "Выбрать дату",
    '<label for="pick">День дневника</label><input id="pick" type="date" min="1900-01-01"><button id="go" class="primary">Открыть день</button><button class="link" id="resetDay">Сегодня</button>',
  );
  $("pick").value = selected;
  $("pick").max = today;
  $("pick").required = true;
  $("go").onclick = () => {
    if (!$("pick").reportValidity()) return;
    $("panel").close();
    changeDay($("pick").value);
  };
  $("resetDay").onclick = () => {
    $("panel").close();
    changeDay(today);
  };
};
$("history").onclick = () => {
  panel("История", '<p>Съедено за день</p><div id="days"></div>');
  const totals = new Map();
  for (const item of data.entries) totals.set(item.day, (totals.get(item.day) || 0) + Diary.energy(item));
  if (!totals.size) $("days").textContent = "Здесь появятся дни, в которые вы добавили еду.";
  for (const day of [...totals.keys()].sort().reverse()) {
    const btn = button("product", () => {
      $("panel").close();
      changeDay(day);
    });
    const kcal = totals.get(day) / 1e6;
    btn.innerHTML = "<span>" + dateLabel(day) + "</span><b>" + format(kcal) + " ккал</b>" + icon("next");
    if (kcal > data.limit) btn.classList.add("high");
    $("days").append(btn);
  }
};
$("browse").onclick = () => {
  panel(
    "Все продукты",
    '<label for="lookup">Поиск по названию</label><input id="lookup" type="search" placeholder="Продукт или блюдо"><button class="link" id="custom">+ Свой продукт</button><p>Примерные ккал на 100 г</p><div id="products"></div>',
  );
  const pick = (p) => {
    $("panel").close();
    openFood(undefined, p);
  };
  $("custom").onclick = () => {
    const name = $("lookup").value;
    pick(null);
    $("name").value = name.slice(0, 80);
    suggest();
  };
  $("lookup").oninput = () => productButtons($("products"), $("lookup").value, pick);
  $("lookup").oninput();
};
$("settings").onclick = () => {
  panel(
    "Настройки",
    '<form id="preferences"><label for="goal">Дневной лимит, ккал</label><input id="goal" inputmode="numeric" maxlength="5"><p>Применяется ко всем дням. По умолчанию 1 600 ккал.</p><p id="settingsError" class="error" hidden></p><button class="primary">Сохранить</button></form><h3>Хранение данных</h3><p>Дневник доступен только на этом устройстве. При очистке данных сайта записи удалятся.</p><button class="link" id="showInstall">Установка и работа без сети</button>',
  );
  $("showInstall").onclick = () => {
    $("panel").close();
    $("installInfo").click();
  };
  $("goal").value = data.limit;
  $("preferences").onsubmit = (e) => {
    e.preventDefault();
    const limit = Number($("goal").value);
    if (!/^\d{1,5}$/.test($("goal").value) || !limit)
      return showError($("settingsError"), "Введите целое число от 1 до 99 999.");
    if (save((current) => ({ ...current, limit }), $("settingsError"))) {
      $("panel").close();
      render();
    }
  };
};

function refresh() {
  const now = dayKey();
  if (selected === today || selected > now) selected = now;
  today = now;
  load();
  render();
}
window.addEventListener("storage", refresh);
window.addEventListener("pageshow", refresh);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) refresh();
});
setInterval(() => {
  if (dayKey() !== today) refresh();
}, 1000);
refresh();
