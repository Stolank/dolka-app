"use strict";
const $ = (id) => document.getElementById(id);
const { KEY, MEALS, dayKey, shiftDay, total, balance, measuredPortion } = Diary;
const inputNumber = (n) => String(n ?? "").replace(".", ",");
function amountText(amount) {
  return { 0.25: "¼", 0.5: "½", 0.75: "¾" }[amount] ?? format(amount);
}
function measureText(item) {
  if (!item.unit) return format(item.grams) + " г";
  const ml = item.unitMl ?? Measures.vesselMl[item.unit];
  const note = Measures.description(item.name, item.unit, item.unitGrams, ml);
  const amount = amountText(item.amount) + " " + Measures.unitLabel(item.unit, item.amount, item.unitSize);
  const size = ml
    ? (item.amount < 1 ? " (" + format(item.amount * ml) + " из " : item.amount === 1 ? " (" : " (по ") +
      format(ml) +
      " мл)"
    : "";
  return amount + size + " ≈ " + format(item.grams) + " г" + (note ? " · " + note : "");
}
const format = (n) =>
  n > 0 && n < 0.01 ? "< 0,01" : n.toLocaleString("ru-RU", { maximumFractionDigits: 2 });
const quickFoods = [
  ["Яблоко", "apple", "Яблоко"],
  ["Банан", "banana", "Банан"],
  ["Яйцо варёное", "egg", "Яйцо"],
  ["Гречка варёная", "grain", "Гречка"],
  ["Куриная грудка варёная", "chicken", "Курица"],
  ["Творог 5%", "curd", "Творог"],
];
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
for (const [unit, [label]] of Object.entries(Measures.units)) $("unit").add(new Option(label, unit));

let data = Diary.read(null);
let catalogue = Catalogue.create(foodGroups, []);
let today = dayKey(),
  selected = today;
let editing = null,
  formDay,
  matched = null;
let phrase = null;
let batch = [];
let formSizes = Measures.sizesFor(data);
let chosenSize = "medium";
function load() {
  try {
    data = Diary.read(localStorage.getItem(KEY));
    catalogue = Catalogue.create(foodGroups, data.entries);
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
    catalogue = Catalogue.create(foodGroups, data.entries);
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
  $("voiceReceipt").hidden = true;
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
      btn.innerHTML = "<span></span><b>" + format(total([item])) + " ккал</b>" + icon("edit");
      btn.firstChild.textContent = item.name;
      const serving = document.createElement("small");
      serving.textContent = measureText(item);
      btn.firstChild.append(serving);
      block.append(btn);
    }
    $("meals").append(block);
  });
  $("favorites").replaceChildren();
  for (const [name, art, label] of quickFoods) {
    const quick = button("quickFood", () => openFood(undefined, catalogue.exact(name)));
    quick.innerHTML = foodArt(art) + "<span>" + label + "</span>" + icon("plus");
    $("favorites").append(quick);
  }
}

function autoMeal() {
  const hour = new Date().getHours();
  return hour < 11 ? 0 : hour < 16 ? 1 : hour < 18 ? 3 : 2;
}
function openFood(meal = autoMeal(), product = null, item = null) {
  editing = item;
  formSizes = Measures.sizesFor(data);
  chosenSize = item?.unitSize ?? "medium";
  if (
    item &&
    Measures.vesselMl[item.unit] &&
    (item.unitMl ?? Measures.vesselMl[item.unit]) !== formSizes[chosenSize][item.unit]
  )
    chosenSize = "original";
  phrase = null;
  batch = [];
  formDay = selected;
  $("foodForm").reset();
  $("voiceReview").hidden = true;
  $("results").replaceChildren();
  $("foodTitle").textContent = item ? "Изменить запись" : "Добавить еду";
  $("forDay").textContent = dateLabel(formDay);
  $("save").textContent = item ? "Сохранить изменения" : "Добавить в дневник";
  $("remove").hidden = !item;
  $("meal").value = meal;
  $("unit").value = item?.unit ?? "g";
  $("grams").value = inputNumber(item?.amount ?? item?.grams);
  const initial = item ? { ...item, personal: true } : product;
  $("name").value = initial?.name || "";
  setMatch(initial, item?.unitGrams);
  $("editor").showModal();
  $("editor").scrollTop = 0;
  const target = matched ? $("grams") : $("name");
  target.focus();
  target.select();
}
function productButtons(container, list, choose) {
  container.replaceChildren();
  const fragment = document.createDocumentFragment();
  for (const p of list) {
    const btn = button("product", () => choose(p));
    btn.innerHTML = "<span></span><b>" + format(p.rate) + " ккал</b>";
    btn.firstChild.textContent = p.name;
    fragment.append(btn);
  }
  container.append(fragment);
  container.scrollTop = 0;
}
function currentName() {
  return matched?.name ?? phrase?.name ?? $("name").value.trim();
}
function portionMl(unit) {
  if (chosenSize === "original" && editing?.unit === unit) return editing.unitMl ?? Measures.vesselMl[unit];
  return (formSizes[chosenSize] ?? formSizes.medium)[unit];
}
function sizeTitle(size, unit) {
  const word = Measures.sizeLabel(size, unit);
  return word[0].toUpperCase() + word.slice(1);
}
function sizedPhrase(part, size) {
  const amount = Number(inputNumber(part.amount).replace(",", "."));
  return inputNumber(part.amount) + " " + Measures.unitLabel(part.unit, amount, size) + " " + part.name;
}
function renderSizePicker(unit) {
  const picker = $("sizePicker");
  picker.hidden = !Measures.vesselMl[unit];
  picker.replaceChildren();
  if (picker.hidden) return;
  const originalMl = editing?.unit === unit ? (editing.unitMl ?? Measures.vesselMl[unit]) : undefined;
  const options = [...Measures.sizes];
  if (originalMl && originalMl !== formSizes[editing.unitSize ?? "medium"][unit]) options.push("original");
  for (const size of options) {
    const original = size === "original";
    const ml = original ? originalMl : formSizes[size][unit];
    const btn = button("sizeChoice", () => {
      if (chosenSize === size) return;
      chosenSize = size;
      if (phrase && !original) {
        phrase.size = size;
        $("name").value = sizedPhrase(phrase, size);
      } else if (phrase) detachPhrase();
      updateUnit(original ? editing.unitGrams : undefined);
      picker.querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
    });
    btn.dataset.size = size;
    btn.setAttribute("aria-pressed", String(size === chosenSize));
    btn.textContent = original ? "Как в записи" : sizeTitle(size, unit);
    const volume = document.createElement("b");
    volume.textContent = format(ml) + " мл";
    btn.append(volume);
    picker.append(btn);
  }
}
function groupUnits() {
  const select = $("unit");
  const selectedUnit = select.value;
  const manual = document.createElement("optgroup");
  manual.label = "Укажите вес одной меры";
  const ready = document.createDocumentFragment();
  for (const [unit, [label]] of Object.entries(Measures.units)) {
    const automatic = !matched || Measures.weight(matched.name, unit, data.entries, portionMl(unit));
    (automatic ? ready : manual).append(new Option(label, unit));
  }
  select.replaceChildren(ready);
  if (manual.children.length) select.append(manual);
  select.value = selectedUnit;
}
function updateUnit(savedWeight) {
  const unit = $("unit").value;
  const grams = unit === "g";
  $("fractionPicker").hidden = grams;
  $("grams").placeholder = grams ? "100" : "1";
  $("weightField").hidden = grams;
  const name = currentName();
  const volume = portionMl(unit);
  renderSizePicker(unit);
  $("weightLabel").textContent = volume
    ? "Вес 1 " + Measures.units[unit][2] + " без посуды, г"
    : "Вес 1 " + Measures.units[unit][1] + ", г";
  const weight = savedWeight ?? Measures.weight(name, unit, data.entries, volume);
  const note = Measures.description(name, unit, weight, volume);
  $("unitGrams").value = inputNumber(weight);
  $("hint").textContent = !matched
    ? currentName()
      ? "Выберите продукт из подсказок или укажите ккал на 100 г."
      : ""
    : !grams
      ? weight
        ? (note ? (unit === "piece" ? "1 шт. — " : "Для расчёта используется ") + note + ". " : "") +
          "Вес примерный, его можно изменить."
        : "Укажите вес одной меры. Дневник запомнит его для этого продукта."
      : matched.personal
        ? "Значение из вашего дневника."
        : "Примерная калорийность. Зависит от состава и приготовления.";
  if (matched && volume && weight) {
    const standard = Measures.vesselWeight(name, volume) === weight;
    $("hint").textContent = standard
      ? "Примерный вес на " + volume + " мл" + (note ? " (" + note + ")" : "") + ". Его можно изменить."
      : "Вес по вашим записям на " + volume + " мл. Его можно изменить.";
  }
  preview();
}
function setMatch(p, savedWeight) {
  matched = p;
  $("batch").hidden = !batch.length;
  $("amountFields").hidden = $("details").hidden = !!batch.length;
  $("results").replaceChildren();
  if (batch.length) {
    $("sizePicker").hidden = true;
    $("fractionPicker").hidden = true;
    $("matchInfo").hidden = true;
    $("hint").textContent = "Примерный вес. После сохранения каждую запись можно изменить отдельно.";
    preview();
    return;
  }
  $("rate").value = p ? String(p.rate).replace(".", ",") : "";
  $("rateField").hidden = !!p || !$("name").value.trim();
  $("matchInfo").hidden = !p;
  $("matchName").textContent = p?.name || "";
  $("per100").textContent = p ? format(p.rate) + " ккал на 100 г" : "";
  groupUnits();
  updateUnit(savedWeight);
}
function chooseProduct(p) {
  phrase = null;
  $("name").value = p.name;
  setMatch(p);
  $("grams").focus();
}
function suggest() {
  const text = $("name").value.trim();
  const parts = Measures.split(text);
  batch = parts.length > 1 ? parts : [];
  const previous = phrase;
  phrase = batch.length ? null : Measures.parse(text);
  if (phrase) {
    if (phrase.size || previous?.size || previous?.unit !== phrase.unit) chosenSize = phrase.size ?? "medium";
    $("unit").value = phrase.unit;
    $("grams").value = phrase.amount;
  } else if (previous) {
    chosenSize = "medium";
    $("unit").value = "g";
    $("grams").value = "";
  }
  if (batch.length) return setMatch(null);
  const query = phrase?.name ?? text;
  setMatch(Measures.resolve(catalogue, query, $("unit").value));
  if (!query || matched) return;
  const options = catalogue.search(query).slice(0, 6);
  productButtons($("results"), options, chooseProduct);
  if (!options.length) $("hint").textContent = "Нет в справочнике. Укажите калорийность с упаковки один раз.";
}
$("adjust").onclick = () => {
  $("matchInfo").hidden = true;
  $("rateField").hidden = false;
  $("hint").textContent = "Укажите калорийность на 100 г. Это значение сохранится для следующих порций.";
  $("rate").focus();
  $("rate").select();
};
function currentAmount() {
  return Measures.normalizeAmount($("grams").value);
}
for (const btn of $("fractionPicker").children) {
  btn.onclick = () => {
    $("grams").value = inputNumber(btn.value);
    if (phrase) {
      phrase.amount = $("grams").value;
      $("name").value = sizedPhrase(phrase, phrase.size);
    }
    preview();
  };
}
function currentPortions() {
  const meal = Number($("meal").value);
  if (batch.length) {
    if (editing) throw Error("При редактировании укажите один продукт.");
    return batch.map((text) => {
      const part = Measures.parse(text);
      const food = part && Measures.resolve(catalogue, part.name, part.unit);
      if (!food) throw Error("Уточните название в «" + text + "» или добавьте этот продукт отдельно.");
      const size = Measures.vesselMl[part.unit] ? (part.size ?? "medium") : undefined;
      const volume = size && formSizes[size][part.unit];
      const weight = Measures.weight(food.name, part.unit, data.entries, volume);
      if (!weight) throw Error("Для «" + food.name + "» укажите вес меры в отдельной записи.");
      return measuredPortion(food.name, part.amount, part.unit, weight, food.rate, meal, volume, size);
    });
  }
  const ml = portionMl($("unit").value);
  return [
    measuredPortion(
      currentName(),
      currentAmount(),
      $("unit").value,
      $("unitGrams").value,
      $("rate").value,
      meal,
      ml,
      ml ? (chosenSize === "original" ? editing.unitSize : chosenSize) : undefined,
    ),
  ];
}
function batchSizeChoice(item, index) {
  const select = document.createElement("select");
  select.setAttribute("aria-label", "Размер посуды — " + item.name);
  for (const size of Measures.sizes) {
    const label = sizeTitle(size, item.unit) + " · " + format(formSizes[size][item.unit]) + " мл";
    select.add(new Option(label, size));
  }
  select.value = item.unitSize;
  select.onchange = () => {
    const part = Measures.parse(batch[index]);
    batch[index] = sizedPhrase(part, select.value);
    $("name").value = batch.join(", ");
    preview();
    $("batch").children[index]?.querySelector("select")?.focus({ preventScroll: true });
  };
  return select;
}
function preview() {
  showError($("foodError"));
  if (!$("fractionPicker").hidden) {
    const amount = Diary.decimal(currentAmount(), 0.01, 50000);
    for (const btn of $("fractionPicker").children)
      btn.setAttribute("aria-pressed", String(Number(btn.value) === amount));
  }
  $("batch").replaceChildren();
  try {
    const items = currentPortions();
    if (batch.length) {
      for (const [index, item] of items.entries()) {
        const row = document.createElement("div");
        const name = document.createElement("span");
        name.textContent = item.name;
        const serving = document.createElement("small");
        serving.textContent = item.unitSize
          ? amountText(item.amount) +
            " " +
            Measures.unitLabel(item.unit, item.amount) +
            " ≈ " +
            format(item.grams) +
            " г"
          : measureText(item);
        name.append(serving);
        const energy = document.createElement("b");
        energy.textContent = format(total([item])) + " ккал";
        row.append(name, energy);
        if (item.unitSize) row.append(batchSizeChoice(item, index));
        $("batch").append(row);
      }
    }
    const volumeText =
      items[0].unitMl && items[0].amount < 1 ? format(items[0].unitMl * items[0].amount) + " мл · " : "";
    const prefix = batch.length
      ? "Всего "
      : items[0].unit
        ? volumeText + "≈ " + format(items[0].grams) + " г · "
        : "В порции ";
    $("preview").textContent = prefix + format(total(items)) + " ккал";
  } catch (err) {
    $("preview").textContent = "";
    if (batch.length) $("batch").textContent = err.message;
  }
}
$("name").oninput = suggest;
$("name").onkeydown = (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    if (batch.length) return $("save").focus();
    const options = $("results").querySelectorAll("button");
    if (options.length === 1) options[0].click();
    else if (options.length > 1) options[0].focus();
    else $("grams").focus();
  }
};
function detachPhrase() {
  if (!phrase) return;
  $("name").value = currentName();
  phrase = null;
}
$("grams").oninput = () => {
  detachPhrase();
  preview();
};
$("unit").onchange = () => {
  detachPhrase();
  chosenSize = "medium";
  if (!matched && !$("rate").value) {
    const food = Measures.resolve(catalogue, currentName(), $("unit").value);
    if (food) return setMatch(food);
  }
  updateUnit();
};
$("unitGrams").oninput = preview;
$("rate").oninput = preview;
for (const id of ["grams", "unit", "unitGrams", "rate", "meal"])
  $(id).onfocus = () => $("results").replaceChildren();

function commitEntry(items) {
  const additions = (items || []).map((item) => ({
    ...item,
    id: editing?.id || Date.now() + "-" + Math.random().toString(36).slice(2),
    day: formDay,
  }));
  const saved = save((current) => {
    const entries = [...current.entries];
    if (editing) {
      const index = entries.findIndex((e) => e.id === editing.id);
      if (JSON.stringify(entries[index]) !== JSON.stringify(editing)) {
        return showError($("foodError"), "Запись уже изменена. Закройте форму и откройте запись заново.");
      }
      if (items) entries[index] = additions[0];
      else entries.splice(index, 1);
    } else entries.push(...additions);
    return { ...current, entries };
  }, $("foodError"));
  if (saved) {
    $("editor").close();
    changeDay(formDay);
    window.scrollTo(0, 0);
    return additions;
  }
}
$("foodForm").onsubmit = (e) => {
  e.preventDefault();
  if (!$("editor").open) return;
  let items;
  try {
    items = currentPortions();
  } catch (err) {
    return showError($("foodError"), err.message);
  }
  const added = commitEntry(items);
  if (added && !$("voiceReview").hidden) Voice.announce(added);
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
    '<label for="lookup">Поиск по названию</label><input id="lookup" type="search" placeholder="Продукт или блюдо"><select id="group" aria-label="Категория"></select><button class="link" id="custom">+ Свой продукт</button><p id="found" role="status"></p><div id="products"></div>',
  );
  $("group").add(new Option("Все категории", ""));
  $("group").add(new Option("Из дневника", "personal"));
  for (const group of Object.keys(foodGroups)) $("group").add(new Option(group, group));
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
  $("group").onchange = $("lookup").oninput = () => {
    const list = catalogue.search($("lookup").value, $("group").value);
    $("found").textContent = list.length
      ? "Найдено " + list.length + " · ккал на 100 г"
      : "Нет совпадений в этой категории.";
    productButtons($("products"), list, pick);
  };
  $("lookup").oninput();
};
$("settings").onclick = () => {
  const volumes = Measures.sizesFor(data);
  const originalLimit = data.limit;
  const labels = { plate: "Тарелка", mug: "Кружка", ladle: "Половник" };
  const shapes = {
    plate: "M2 10h20c-1 5-5 8-10 8S3 15 2 10ZM8 20h8M8 6c-1-1 1-2 0-3m5 3c-1-1 1-2 0-3",
    mug: "M3 7h14v8a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5ZM17 9h2a3 3 0 0 1 0 6h-2M7 4V2m5 2V2",
    ladle: "M2 14h12a6 6 0 1 1-12 0ZM14 14l5-11a1.7 1.7 0 0 1 3 1.5L21 7",
  };
  const fieldId = (unit, size) => unit + "Ml" + (size === "medium" ? "" : "-" + size);
  const rows = Object.keys(labels)
    .map((unit) => {
      const fields = Measures.sizes
        .map((size) => {
          const title = sizeTitle(size, unit);
          return `<label>${title}
        <input id="${fieldId(unit, size)}" inputmode="numeric" autocomplete="off"
          aria-label="${title} ${Measures.units[unit][1]}, мл" value="${volumes[size][unit]}">
      </label>`;
        })
        .join("");
      return `<div class="vessel">
      <strong><svg viewBox="0 0 24 24" class="icon" aria-hidden="true"><path d="${shapes[unit]}"/></svg>
        ${labels[unit]}, мл</strong>${fields}
    </div>`;
    })
    .join("");
  panel(
    "Настройки",
    `<form id="preferences">
       <label for="goal">Дневной лимит, ккал</label><input id="goal" inputmode="numeric" maxlength="5">
       <p>Применяется ко всем дням. По умолчанию 1 600 ккал.</p>
       <fieldset id="vessels">
         <legend>Моя посуда</legend>
         <p>Если размер не указан, дневник выберет средний. Прошлые записи не изменятся.</p>
         ${rows}
       </fieldset>
       <p id="settingsError" class="error" role="alert" hidden></p>
       <button class="primary">Сохранить</button>
     </form>
     <h3>Хранение данных</h3><p>Дневник доступен только на этом устройстве. При очистке данных сайта записи удалятся.</p>
     <button class="link" id="showInstall">Установка и работа без сети</button>`,
  );
  $("showInstall").onclick = () => {
    $("panel").close();
    $("installInfo").click();
  };
  $("goal").value = originalLimit;
  $("preferences").onsubmit = (e) => {
    e.preventDefault();
    const limit = Number($("goal").value);
    if (!/^\d{1,5}$/.test($("goal").value) || !limit)
      return showError($("settingsError"), "Введите целое число от 1 до 99 999.");
    const values = { small: {}, medium: {}, large: {} };
    for (const unit of Object.keys(labels)) {
      let last = 0;
      for (const size of Measures.sizes) {
        const field = $(fieldId(unit, size));
        const value = field.value.trim();
        if (!/^\d+$/.test(value) || !Diary.validMl(Number(value))) {
          field.focus();
          return showError(
            $("settingsError"),
            sizeTitle(size, unit) +
              " " +
              Measures.units[unit][1] +
              " — введите от 1 до 10 000 мл целым числом.",
          );
        }
        if (Number(value) < last) {
          field.focus();
          return showError(
            $("settingsError"),
            labels[unit] + " — проверьте объёмы от маленького к большому.",
          );
        }
        last = values[size][unit] = Number(value);
      }
    }
    if (
      save((current) => {
        const latest = Measures.sizesFor(current);
        if (
          current.limit !== originalLimit ||
          Measures.sizes.some((size) =>
            Object.keys(labels).some((key) => latest[size][key] !== volumes[size][key]),
          )
        )
          return showError($("settingsError"), "Настройки изменились в другой вкладке. Откройте их заново.");
        return {
          ...current,
          limit,
          vesselMl: values.medium,
          vesselSizes: { small: values.small, large: values.large },
        };
      }, $("settingsError"))
    ) {
      $("panel").close();
      render();
    }
  };
};

function refresh() {
  const now = dayKey();
  if (today !== now) $("voiceReceipt").hidden = true;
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
