const Diary = (() => {
  const LIMIT = 1600;
  const KEY = "dolka.v1";
  const MEALS = ["Завтрак", "Обед", "Ужин", "Перекус"];

  function dayKey(date = new Date()) {
    return [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0"),
    ].join("-");
  }

  function shiftDay(key, delta) {
    const date = new Date(key + "T12:00:00");
    date.setDate(date.getDate() + delta);
    return dayKey(date);
  }

  function decimal(value, min, max) {
    const text = String(value).trim().replace(",", ".");
    if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
    const n = Number(text);
    return n >= min && n <= max ? n : null;
  }

  function portion(name, grams, rate, meal) {
    if (typeof name !== "string" || !name.trim() || name.length > 80)
      throw Error("Введите название продукта.");
    grams = decimal(grams, 0.01, 50000);
    rate = decimal(rate, 0, 1000);
    if (grams === null) throw Error("Укажите вес от 0,01 до 50 000 г. Допустимо два знака после запятой.");
    if (rate === null) throw Error("Укажите от 0 до 1 000 ккал на 100 г. Допустимо два знака после запятой.");
    if (!Number.isInteger(meal) || !MEALS[meal]) throw Error("Выберите приём пищи.");
    return { name: name.trim(), grams, rate, meal };
  }

  function validMl(value) {
    return Number.isInteger(value) && value >= 1 && value <= 10000;
  }

  function measuredPortion(name, amount, unit, unitGrams, rate, meal, unitMl, unitSize) {
    if (unitSize !== undefined && (!unitMl || !["small", "medium", "large"].includes(unitSize)))
      throw Error("Проверьте размер посуды.");
    if (unitMl !== undefined && (!["plate", "mug", "ladle"].includes(unit) || !validMl(unitMl)))
      throw Error("Проверьте объём посуды.");
    if (unit === "g") return portion(name, amount, rate, meal);
    if (!["piece", "tsp", "tbsp", "glass", "largeGlass", "plate", "mug", "ladle"].includes(unit))
      throw Error("Выберите единицу измерения.");
    amount = decimal(amount, 0.01, 50000);
    unitGrams = decimal(unitGrams, 0.01, 50000);
    if (amount === null) throw Error("Введите положительное количество с точностью до двух знаков.");
    if (unitGrams === null) throw Error("Укажите вес одной меры в граммах.");
    const grams = Math.round((Math.round(amount * 100) * Math.round(unitGrams * 100)) / 100) / 100;
    const result = { ...portion(name, grams, rate, meal), amount, unit, unitGrams };
    if (unitMl !== undefined) result.unitMl = unitMl;
    if (unitSize !== undefined) result.unitSize = unitSize;
    return result;
  }

  // Целые миллионные доли ккал. Округляем только при выводе.
  function energy(item) {
    return Math.round(item.grams * 100) * Math.round(item.rate * 100);
  }

  function total(items) {
    return items.reduce((sum, item) => sum + energy(item), 0) / 1e6;
  }

  function balance(items, limit = LIMIT) {
    const eaten = total(items);
    const rest = (Math.round(limit * 1e6) - Math.round(eaten * 1e6)) / 1e6;
    return { eaten, rest, over: rest < 0 };
  }

  function read(raw) {
    if (raw === null) return { entries: [], limit: LIMIT };
    const data = JSON.parse(raw);
    if (!Number.isInteger(data.limit) || data.limit < 1 || data.limit > 99999 || !Array.isArray(data.entries))
      throw Error("Неверный формат");
    const validVolumes = (values) => ["plate", "mug", "ladle"].every((key) => validMl(values?.[key]));
    if (data.vesselMl !== undefined && !validVolumes(data.vesselMl)) throw Error("Неверный объём посуды");
    if (
      data.vesselSizes !== undefined &&
      (!validVolumes(data.vesselSizes?.small) || !validVolumes(data.vesselSizes?.large))
    )
      throw Error("Неверные размеры посуды");
    const ids = new Set();
    for (const item of data.entries) {
      if (
        !item.id ||
        typeof item.id !== "string" ||
        ids.has(item.id) ||
        !/^\d{4}-\d{2}-\d{2}$/.test(item.day) ||
        shiftDay(item.day, 0) !== item.day
      )
        throw Error("Запись повреждена");
      ids.add(item.id);
      Object.assign(item, portion(item.name, item.grams, item.rate, item.meal));
      if (item.unit != null) {
        const saved = measuredPortion(
          item.name,
          item.amount,
          item.unit,
          item.unitGrams,
          item.rate,
          item.meal,
          item.unitMl,
          item.unitSize,
        );
        if (saved.grams !== item.grams || item.unit === "g") throw Error("Неверный вес порции");
        Object.assign(item, saved);
      }
    }
    return data;
  }

  return {
    LIMIT,
    KEY,
    MEALS,
    dayKey,
    shiftDay,
    decimal,
    validMl,
    portion,
    measuredPortion,
    energy,
    total,
    balance,
    read,
  };
})();
if (typeof module !== "undefined") module.exports = Diary;
