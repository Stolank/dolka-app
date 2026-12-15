"use strict";

const Catalogue = (() => {
  const normalize = (text) =>
    text
      .toLowerCase()
      .replaceAll("ё", "е")
      .replace(/(\d),(?=\d)/g, "$1.")
      .replace(/%/g, "")
      .replace(/[-‐‑–—«»"]/g, " ")
      .trim()
      .replace(/\s+/g, " ");
  const ordered = (text) => text.split(" ").sort().join(" ");

  // Allow one typo in suggestions only. A fuzzy match must never decide the calorie rate.
  function near(word, token) {
    if (word.length < 4 || Math.abs(word.length - token.length) > 1) return false;
    let i = 0;
    while (i < word.length && word[i] === token[i]) i++;
    if (word.length !== token.length)
      return word.length > token.length
        ? word.slice(i + 1) === token.slice(i)
        : word.slice(i) === token.slice(i + 1);
    return (
      word.slice(i + 1) === token.slice(i + 1) ||
      (word[i] === token[i + 1] && word[i + 1] === token[i] && word.slice(i + 2) === token.slice(i + 2))
    );
  }

  function create(groups, entries) {
    const byName = new Map();
    for (const [group, rows] of Object.entries(groups)) {
      for (const [name, rate, aliases = ""] of rows) {
        byName.set(normalize(name), { name, rate, group, aliases });
      }
    }
    // Keep the user's exact names and rates, including products from earlier versions.
    for (const { name, rate } of entries) {
      const key = normalize(name);
      byName.set(key, { ...byName.get(key), name, rate, personal: true });
    }
    const items = [...byName.values()];
    const byPhrase = new Map();
    for (const item of items) {
      item.labels = [normalize(item.name), ...(item.aliases ? item.aliases.split("|").map(normalize) : [])];
      item.tokens = [...new Set(item.labels.flatMap((label) => label.split(" ")))];
      for (const label of item.labels) {
        const key = ordered(label);
        if (!byPhrase.has(key)) byPhrase.set(key, item);
        else if (byPhrase.get(key) !== item) byPhrase.set(key, null);
      }
    }
    function exact(query) {
      const key = normalize(query);
      return key ? byName.get(key) || byPhrase.get(ordered(key)) : undefined;
    }
    function search(query, group = "") {
      const key = normalize(query);
      const target = exact(key);
      const words = key.split(" ");
      const matches = [];
      for (const item of items) {
        if (group && (group === "personal" ? !item.personal : group !== item.group)) continue;
        let rank;
        if (!key || item === target) rank = 0;
        else if (item.labels[0].startsWith(key)) rank = 1;
        else if (item.labels.some((label) => label.startsWith(key))) rank = 2;
        else if (words.every((w) => item.tokens.some((t) => t.startsWith(w)))) rank = 3;
        else if (words.every((w) => item.tokens.some((t) => t.startsWith(w) || near(w, t)))) rank = 4;
        else continue;
        matches.push({ item, rank });
      }
      return matches.sort((a, b) => a.rank - b.rank).map((row) => row.item);
    }
    return { items, exact, search };
  }
  return { create, normalize };
})();
if (typeof module !== "undefined") module.exports = Catalogue;
