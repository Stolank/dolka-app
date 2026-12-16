"use strict";

const CalorieReply = (() => {
  const questions = [
    "сколько калорий я сегодня съел и сколько осталось до суточной нормы",
    "сколько калорий я сегодня съела",
    "сколько я съел сегодня",
    "сколько я сегодня съела",
    "сколько съедено за день",
    "сколько всего калорий",
    "сколько сегодня калорий",
    "сколько калорий осталось",
    "сколько килокалорий осталось на сегодня",
    "сколько еще можно съесть",
    "сколько ещё можно съесть",
    "сколько я ещё могу съесть",
    "сколько ещё осталось",
    "сколько калорий ещё можно съесть",
    "сколько мне осталось до нормы",
    "сколько у меня осталось до лимита",
    "сколько осталось до суточного лимита",
    "до моей суточной нормы",
    "до дневного лимита",
    "до дневной нормы",
    "сколько осталось до конца дня",
    "какой остаток калорий",
    "какой итог за сегодня",
    "итоги дня",
    "мой баланс калорий",
    "я превысил норму",
    "я превысила лимит",
    "на сколько превышена норма",
    "скажи пожалуйста",
    "подскажи",
    "покажи",
    "уже",
    "можно мне",
    "ли",
  ];
  const questionWords = new Set(questions.flatMap((phrase) => phrase.replaceAll("ё", "е").split(" ")));
  function questionKind(text) {
    const words =
      text
        .toLowerCase()
        .replaceAll("ё", "е")
        .match(/[а-я0-9]+/g) || [];
    const has = (...terms) => terms.some((term) => words.includes(term));
    if (
      !has(
        "сколько",
        "остаток",
        "итог",
        "итоги",
        "баланс",
        "осталось",
        "превысил",
        "превысила",
        "превышена",
        "съедено",
        "какой",
      )
    )
      return null;
    // Не записывать еду из вопроса и не выдавать сегодняшний итог за другую дату.
    if (words.some((word) => word !== "unk" && !questionWords.has(word))) return "clarify";
    return has(
      "калорий",
      "килокалорий",
      "осталось",
      "остаток",
      "итог",
      "итоги",
      "баланс",
      "съел",
      "съела",
      "съедено",
      "съесть",
      "нормы",
      "норму",
      "норма",
      "лимит",
      "лимита",
    )
      ? "today"
      : "clarify";
  }
  // Начало и длина фрагментов в отсчётах исходной дорожки reply.mp3 (22 050 Гц).
  const clips = {
    ноль: [3310, 10831],
    одна: [16346, 11256],
    две: [29807, 11083],
    три: [43095, 8231],
    четыре: [53531, 13614],
    пять: [69350, 6931],
    шесть: [78486, 11072],
    семь: [91763, 9488],
    восемь: [103456, 10811],
    девять: [116472, 8987],
    десять: [127664, 10941],
    одиннадцать: [140810, 15014],
    двенадцать: [158029, 13154],
    тринадцать: [173388, 12599],
    четырнадцать: [188192, 17090],
    пятнадцать: [207487, 12848],
    шестнадцать: [222540, 15139],
    семнадцать: [239884, 13825],
    восемнадцать: [255914, 13215],
    девятнадцать: [271334, 16307],
    двадцать: [289846, 10041],
    тридцать: [302092, 10927],
    сорок: [315224, 10837],
    пятьдесят: [328266, 12035],
    шестьдесят: [342506, 14098],
    семьдесят: [358809, 13450],
    восемьдесят: [374464, 14880],
    девяносто: [391549, 14343],
    сто: [408097, 11126],
    двести: [421428, 12279],
    триста: [435912, 11359],
    четыреста: [449476, 15318],
    пятьсот: [466999, 11125],
    шестьсот: [480329, 15137],
    семьсот: [497671, 11813],
    восемьсот: [511689, 13469],
    девятьсот: [527363, 12077],
    одну: [541645, 11234],
    один: [555084, 11039],
    два: [568328, 9528],
    тысяча: [580061, 13489],
    тысячи: [595755, 13492],
    тысяч: [611452, 10942],
    тысячу: [624599, 13362],
    миллион: [640166, 14269],
    миллиона: [656640, 12251],
    миллионов: [671096, 12846],
    миллиард: [686147, 9697],
    миллиарда: [698049, 13703],
    миллиардов: [713957, 13501],
    килокалория: [729663, 18237],
    килокалории: [750105, 17248],
    килокалорий: [769558, 17542],
    килокалорию: [789305, 18497],
    "меньше одной килокалории": [810007, 27994],
    "Дневная норма достигнута": [840206, 29989],
    "Внимание! Дневная норма превышена меньше чем на одну килокалорию": [872400, 83447],
    "В этой порции": [958052, 20074],
    "Всего за день": [980331, 17708],
    "До нормы осталось": [1000244, 22469],
    "До нормы осталась": [1024918, 20799],
    "Внимание! Дневная норма превышена на": [1047922, 56421],
  };
  const small =
    "ноль одна две три четыре пять шесть семь восемь девять десять одиннадцать двенадцать тринадцать четырнадцать пятнадцать шестнадцать семнадцать восемнадцать девятнадцать".split(
      " ",
    );
  const tens = "двадцать тридцать сорок пятьдесят шестьдесят семьдесят восемьдесят девяносто".split(" ");
  const hundreds = "сто двести триста четыреста пятьсот шестьсот семьсот восемьсот девятьсот".split(" ");
  const plural = new Intl.PluralRules("ru");

  function number(n, accusative) {
    if (!n) return ["ноль"];
    const result = [];
    const groups = [
      [1e9, "миллиард", "миллиарда", "миллиардов"],
      [1e6, "миллион", "миллиона", "миллионов"],
      [1000, accusative ? "тысячу" : "тысяча", "тысячи", "тысяч"],
      [1],
    ];
    for (const [scale, one, few, many] of groups) {
      const group = Math.floor(n / scale) % 1000;
      if (!group) continue;
      if (group >= 100) result.push(hundreds[Math.floor(group / 100) - 1]);
      let end = group % 100;
      if (end >= 20) {
        result.push(tens[Math.floor(end / 10) - 2]);
        end %= 10;
      }
      if (end && !(scale === 1000 && group === 1)) {
        let word = small[end];
        if (scale >= 1e6 && end <= 2) word = end === 1 ? "один" : "два";
        else if (accusative && end === 1) word = "одну";
        result.push(word);
      }
      if (one) result.push({ one, few, many }[plural.select(group)]);
    }
    return result;
  }

  function energy(value, accusative = false) {
    if (value > 0 && value < 1) return ["меньше одной килокалории"];
    const n = Math.round(value);
    const unit = { one: accusative ? "килокалорию" : "килокалория", few: "килокалории", many: "килокалорий" };
    return [...number(n, accusative), unit[plural.select(n)]];
  }

  // Решение о превышении берём из точного баланса. Округление нужно только для речи.
  function sentences(added, { eaten, rest, over }) {
    const lines = [];
    if (added != null && added !== eaten) lines.push(["В этой порции", ...energy(added)]);
    lines.push(["Всего за день", ...energy(eaten)]);
    if (over) {
      lines.push(
        -rest < 1
          ? ["Внимание! Дневная норма превышена меньше чем на одну килокалорию"]
          : ["Внимание! Дневная норма превышена на", ...energy(-rest, true)],
      );
    } else if (!rest) {
      lines.push(["Дневная норма достигнута"]);
    } else {
      const singular = rest >= 1 && plural.select(Math.round(rest)) === "one";
      lines.push([singular ? "До нормы осталась" : "До нормы осталось", ...energy(rest)]);
    }
    return lines;
  }

  let encoded;
  async function assemble(context, lines) {
    if (!encoded) {
      const response = await fetch("reply.mp3");
      if (!response.ok) throw Error("Нет файла озвучки");
      encoded = await response.arrayBuffer();
    }
    const audio = await context.decodeAudioData(encoded.slice(0));
    const samples = audio.getChannelData(0);
    const parts = [];
    let length = 0;
    for (const line of lines) {
      for (const key of line) {
        const [start, size] = clips[key];
        const begin = Math.round((start / 22050) * audio.sampleRate);
        const end = begin + Math.round((size / 22050) * audio.sampleRate);
        if (end > samples.length) throw Error("Неполный файл озвучки");
        parts.push([samples.subarray(begin, end), length]);
        length += end - begin + Math.round(audio.sampleRate * 0.018);
      }
      length += Math.round(audio.sampleRate * 0.23);
    }
    const result = context.createBuffer(1, length, audio.sampleRate);
    for (const [part, offset] of parts) result.copyToChannel(part, 0, offset);
    return result;
  }
  return { questions, questionKind, sentences, assemble };
})();
if (typeof module !== "undefined") module.exports = CalorieReply;
