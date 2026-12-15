"use strict";

const DATA_URL = "data/college_town_home_sales.csv";
const MIN_VALID_PRICE = 10000;
const MAX_VALID_PRICE = 5000000;
const SVG_NS = "http://www.w3.org/2000/svg";
const THEME_STORAGE_KEY = "college-town-index-theme";
const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];
const MARKET_EXPLORER_PARAM_KEYS = [
  "me-campus",
  "me-year",
  "me-bedrooms",
  "me-min-price",
  "me-max-price",
  "me-min-distance",
  "me-max-distance",
  "me-garage",
  "me-compare-a",
  "me-compare-b"
];

function initializeThemeToggle() {
  const toggle = document.querySelector("#theme-toggle");
  const status = document.querySelector("#theme-status");
  let savedTheme = null;
  try {
    savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
  } catch (error) {
    console.error("Could not read the saved color theme.", error);
    status.textContent = "Saved theme preference could not be read; using light mode.";
  }

  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    toggle.setAttribute("aria-pressed", String(theme === "dark"));
    toggle.setAttribute(
      "aria-label",
      theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
    );
  }

  applyTheme(savedTheme === "dark" ? "dark" : "light");
  toggle.addEventListener("click", () => {
    const theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    applyTheme(theme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
      status.textContent = "";
    } catch (error) {
      console.error("Could not save the color theme preference.", error);
      status.textContent = "Theme changed, but the preference could not be saved.";
    }
  });
}

function parseCSV(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (character === '"') {
      if (quoted && text[index + 1] === '"') {
        field += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (character === "," && !quoted) {
      row.push(field);
      field = "";
    } else if ((character === "\n" || character === "\r") && !quoted) {
      if (character === "\r" && text[index + 1] === "\n") index += 1;
      row.push(field);
      if (row.some((value) => value !== "")) rows.push(row);
      row = [];
      field = "";
    } else {
      field += character;
    }
  }

  if (quoted) throw new Error("The CSV contains an unfinished quoted field.");
  if (field !== "" || row.length) {
    row.push(field);
    if (row.some((value) => value !== "")) rows.push(row);
  }
  if (rows.length < 2) throw new Error("The CSV has no sales rows.");

  const headers = rows.shift();
  headers[0] = headers[0].replace(/^\uFEFF/, "");
  return rows.map((values) => Object.fromEntries(
    headers.map((header, index) => [header, values[index] ?? ""])
  ));
}

function median(values) {
  if (values.length === 0) throw new Error("Cannot calculate a median without observations.");
  const ordered = [...values].sort((a, b) => a - b);
  const middle = Math.floor(ordered.length / 2);
  return ordered.length % 2
    ? ordered[middle]
    : (ordered[middle - 1] + ordered[middle]) / 2;
}

function createGroup(name, details = {}) {
  return { name, rows: [], ...details };
}

function groupBy(rows, keyFor) {
  const groups = new Map();
  for (const row of rows) {
    const key = keyFor(row);
    if (!groups.has(key)) groups.set(key, createGroup(key));
    groups.get(key).rows.push(row);
  }
  return [...groups.values()];
}

function cityKey(row) {
  return `${row.city.trim()}\u001f${row.state.trim()}`;
}

function cityLabel(row) {
  return `${row.city.trim()}, ${row.state.trim()}`;
}

function salePrice(row) {
  const price = Number(row.sale_price);
  if (!Number.isFinite(price)) throw new Error(`Invalid sale price on listing ${row.listing_id}.`);
  return price;
}

function isValidPrice(price) {
  return price >= MIN_VALID_PRICE && price <= MAX_VALID_PRICE;
}

function isSameMetric(left, right) {
  return Math.abs(left - right) <= 1e-12 * Math.max(1, Math.abs(left), Math.abs(right));
}

function summarizePrices(rows) {
  const prices = rows.map(salePrice);
  const total = prices.reduce((sum, price) => sum + price, 0);
  return {
    count: prices.length,
    sum: total,
    mean: total / prices.length,
    median: median(prices)
  };
}

function summarize(rows) {
  const cityRows = groupBy(rows, cityKey);
  const cities = cityRows.map((group) => {
    const first = group.rows[0];
    const validRows = group.rows.filter((row) => isValidPrice(salePrice(row)));
    return {
      key: group.name,
      city: first.city.trim(),
      state: first.state.trim(),
      label: cityLabel(first),
      all: summarizePrices(group.rows),
      valid: summarizePrices(validRows),
      highPriceCount: group.rows.reduce(
        (count, row) => count + Number(salePrice(row) > MAX_VALID_PRICE),
        0
      ),
      maximumPrice: Math.max(...group.rows.map(salePrice))
    };
  });

  const campusGroups = groupBy(rows, (row) => row.university.trim());
  const campuses = campusGroups.map((group) => {
    const validRows = group.rows.filter((row) => isValidPrice(salePrice(row)));
    const yearlyPrices = new Map([[2024, []], [2025, []]]);
    const daysOnMarket = [];
    const taxRows = [];

    for (const row of group.rows) {
      const price = salePrice(row);
      if (!isValidPrice(price)) continue;

      if (row.sale_date) {
        const saleYear = Number(row.sale_date.slice(0, 4));
        if (yearlyPrices.has(saleYear)) yearlyPrices.get(saleYear).push(price);
      }

      if (row.list_date && row.contract_date) {
        const start = Date.parse(`${row.list_date}T00:00:00Z`);
        const end = Date.parse(`${row.contract_date}T00:00:00Z`);
        if (!Number.isFinite(start) || !Number.isFinite(end)) {
          throw new Error(`Invalid listing or contract date on listing ${row.listing_id}.`);
        }
        daysOnMarket.push((end - start) / 86400000);
      }

      const tax = Number(row.tax_annual_amount);
      if (row.tax_annual_amount !== "" && Number.isFinite(tax) && tax > 0 && tax < price * 0.1) {
        taxRows.push({ tax, price });
      }
    }

    const prices2024 = yearlyPrices.get(2024);
    const prices2025 = yearlyPrices.get(2025);
    const median2024 = prices2024.length ? median(prices2024) : null;
    const median2025 = prices2025.length ? median(prices2025) : null;
    const taxTotal = taxRows.reduce((sum, item) => sum + item.tax, 0);
    const eligiblePriceTotal = taxRows.reduce((sum, item) => sum + item.price, 0);

    return {
      name: group.name,
      change2024to2025: median2024 === null || median2025 === null
        ? null
        : ((median2025 - median2024) / median2024) * 100,
      median2024,
      median2025,
      count2024: prices2024.length,
      count2025: prices2025.length,
      daysMedian: daysOnMarket.length ? median(daysOnMarket) : null,
      daysCount: daysOnMarket.length,
      taxBurden: taxRows.length ? (100 * taxTotal) / eligiblePriceTotal : null,
      taxCount: taxRows.length
    };
  });

  const validCount = rows.reduce((count, row) => count + Number(isValidPrice(salePrice(row))), 0);
  return { cities, campuses, totalRows: rows.length, validCount };
}

function rankCities(cities, priceSet) {
  const compareMean = (left, right) => {
    const leftTotal = BigInt(Math.round(left.sum));
    const rightTotal = BigInt(Math.round(right.sum));
    const leftCross = leftTotal * BigInt(right.count);
    const rightCross = rightTotal * BigInt(left.count);
    return leftCross === rightCross ? 0 : leftCross > rightCross ? 1 : -1;
  };
  const ordered = [...cities].sort((left, right) => {
    return compareMean(right[priceSet], left[priceSet]) || left.label.localeCompare(right.label);
  });
  let currentRank = 0;
  let previousStat = null;
  return ordered.map((city, index) => {
    const stat = city[priceSet];
    if (previousStat === null || compareMean(stat, previousStat) !== 0) currentRank = index + 1;
    previousStat = stat;
    return { ...city, rank: currentRank };
  });
}

function formatCurrency(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0
  }).format(value);
}

function formatDecimal(value) {
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1
  }).format(value);
}

function formatPercent(value, signed = false) {
  const prefix = signed && value > 0 ? "+" : "";
  return `${prefix}${formatDecimal(value)}%`;
}

function formatCompactCurrency(value) {
  if (value === 0) return "$0";
  if (value >= 1000000) {
    return `$${formatDecimal(value / 1000000)}M`;
  }
  return `$${Math.round(value / 1000)}k`;
}

function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function initializeChartTooltips() {
  const tooltip = makeElement("div", "chart-tooltip");
  tooltip.id = "chart-tooltip";
  tooltip.setAttribute("role", "tooltip");
  tooltip.hidden = true;
  document.body.append(tooltip);
  let activeTarget = null;

  function hideTooltip() {
    tooltip.hidden = true;
    activeTarget = null;
  }

  function showTooltip(target, pointerEvent = null) {
    activeTarget = target;
    tooltip.textContent = target.dataset.chartTooltip;
    tooltip.hidden = false;
    const bounds = target.getBoundingClientRect();
    const anchorX = pointerEvent && Number.isFinite(pointerEvent.clientX)
      ? pointerEvent.clientX
      : bounds.left + bounds.width / 2;
    const anchorY = pointerEvent && Number.isFinite(pointerEvent.clientY)
      ? pointerEvent.clientY
      : bounds.top;
    const tooltipWidth = tooltip.offsetWidth;
    const tooltipHeight = tooltip.offsetHeight;
    const left = Math.max(8, Math.min(anchorX + 12, window.innerWidth - tooltipWidth - 8));
    const above = anchorY - tooltipHeight - 10;
    const top = above >= 8
      ? above
      : Math.min(anchorY + 12, window.innerHeight - tooltipHeight - 8);
    tooltip.style.left = `${left}px`;
    tooltip.style.top = `${Math.max(8, top)}px`;
  }

  function findTarget(element) {
    return element instanceof Element ? element.closest("[data-chart-tooltip]") : null;
  }

  document.addEventListener("pointerover", (event) => {
    if (event.pointerType !== "mouse") return;
    const target = findTarget(event.target);
    if (target) showTooltip(target, event);
  });
  document.addEventListener("pointerout", (event) => {
    const target = findTarget(event.target);
    if (target && target === activeTarget && !target.contains(event.relatedTarget)) hideTooltip();
  });
  document.addEventListener("focusin", (event) => {
    const target = findTarget(event.target);
    if (target) showTooltip(target);
  });
  document.addEventListener("focusout", (event) => {
    const target = findTarget(event.target);
    if (target && target === activeTarget) hideTooltip();
  });
  window.addEventListener("scroll", hideTooltip, true);
  window.addEventListener("resize", hideTooltip);
}

function appendChartHeading(target, title, subtitle) {
  target.replaceChildren();
  target.append(makeElement("h3", "chart-title", title));
  if (subtitle) target.append(makeElement("p", "chart-subtitle", subtitle));
}

function makeLegend(items) {
  const legend = makeElement("div", "bar-legend");
  for (const item of items) {
    const entry = makeElement("span", "legend-item");
    entry.append(makeElement("span", `legend-swatch ${item.className || ""}`.trim()));
    entry.append(document.createTextNode(item.label));
    legend.append(entry);
  }
  return legend;
}

function makeAxis(container, values, formatValue) {
  const row = makeElement("div", "chart-axis-row");
  row.append(document.createElement("span"));
  const track = makeElement("div", "axis-track");
  values.forEach((value, index) => {
    const tick = makeElement("span", "axis-tick", formatValue(value));
    tick.style.left = `${values.length === 1 ? 0 : (index / (values.length - 1)) * 100}%`;
    track.append(tick);
  });
  row.append(track, document.createElement("span"));
  container.append(row);
}

function renderBars(target, options) {
  const { title, subtitle, axisTitle, rows, maxValue, series, formatAxis, legendItems = series } = options;
  const axis = makeNiceAxis(maxValue);
  appendChartHeading(target, title, subtitle);
  target.append(makeElement("p", "axis-title", axisTitle));
  if (series.length > 1) target.append(makeLegend(legendItems));

  const chart = makeElement("div", `bar-chart${series.length > 1 ? " multi-series" : ""}`);
  makeAxis(chart, axis.tickValues, formatAxis);
  const rowList = makeElement("div", "bar-rows");

  for (const item of rows) {
    const row = makeElement("div", `bar-row ${item.highlight || ""}`.trim());
    row.append(makeElement("span", "bar-label", item.label));
    const plot = makeElement("div", "bar-plot");
    const values = makeElement("div", "bar-values");

    for (const metric of series) {
      const value = item[metric.key];
      const line = makeElement("div", "bar-series");
      const track = makeElement("span", "series-track");
      const fill = makeElement("span", `series-fill ${metric.className || ""}`.trim());
      fill.style.width = `${Math.max(0, Math.min(100, (value / axis.maximum) * 100))}%`;
      fill.setAttribute("aria-hidden", "true");
      track.append(fill);
      line.append(track);
      const sampleSize = item.count === undefined
        ? ""
        : `; n = ${item.count.toLocaleString("en-US")}`;
      const tooltip = `${item.label}: ${metric.label}: ${metric.format(value)}${sampleSize}`;
      line.setAttribute("role", "img");
      line.setAttribute("tabindex", "0");
      line.setAttribute("aria-label", tooltip);
      line.dataset.chartTooltip = tooltip;
      plot.append(line);
      const valueLine = makeElement("span", "");
      if (series.length > 1) {
        valueLine.append(document.createTextNode(`${metric.label}: `));
      }
      valueLine.append(makeElement("strong", "", metric.format(value)));
      values.append(valueLine);
    }
    if (item.count !== undefined) {
      values.append(makeElement("span", "observation-count", `n = ${item.count.toLocaleString("en-US")}`));
    }

    row.append(plot, values);
    rowList.append(row);
  }

  chart.append(rowList);
  target.append(chart);
}

function makeDivergingAxis(container, maxAbs) {
  const row = makeElement("div", "diverging-axis-row");
  row.append(document.createElement("span"));
  const track = makeElement("div", "axis-track");
  [-maxAbs, -maxAbs / 2, 0, maxAbs / 2, maxAbs].forEach((value, index) => {
    const label = value > 0 ? `+${formatDecimal(value)}%` : `${formatDecimal(value)}%`;
    const tick = makeElement("span", "axis-tick", label);
    tick.style.left = `${index * 25}%`;
    track.append(tick);
  });
  row.append(track, document.createElement("span"));
  container.append(row);
}

function renderDivergingChart(target, rows, maxAbs) {
  appendChartHeading(
    target,
    "Median sale-price change by campus area",
    "2024 to 2025 · valid prices · year assigned from sale date · tied largest increases highlighted in teal"
  );
  target.append(makeElement("p", "axis-title", "Percentage change in median sale price"));
  const chart = makeElement("div", "diverging-chart");
  makeDivergingAxis(chart, maxAbs);
  const rowList = makeElement("div", "diverging-rows");

  for (const item of rows) {
    const row = makeElement("div", `diverging-row ${item.highlight || ""}`.trim());
    row.append(makeElement("span", "bar-label", item.name));
    const track = makeElement("div", "diverging-track");
    const width = Math.abs(item.change2024to2025) / maxAbs * 50;
    const bar = makeElement("span", "diverging-bar");
    bar.style.width = `${width}%`;
    bar.style.left = item.change2024to2025 < 0 ? `${50 - width}%` : "50%";
    if (item.change2024to2025 < 0) bar.classList.add("negative");
    if (item.highlight) bar.classList.add("highlight");
    track.append(bar);
    const value = makeElement("div", "bar-values diverging-values");
    value.append(makeElement("strong", "", formatPercent(item.change2024to2025, true)));
    value.append(makeElement(
      "span",
      "observation-count",
      `n = ${item.count2024.toLocaleString("en-US")} / ${item.count2025.toLocaleString("en-US")} (2024 / 2025)`
    ));
    const tooltip = `${item.name}: ${formatPercent(item.change2024to2025, true)}; 2024 n = ${item.count2024.toLocaleString("en-US")}; 2025 n = ${item.count2025.toLocaleString("en-US")}`;
    bar.setAttribute("role", "img");
    bar.setAttribute("tabindex", "0");
    bar.setAttribute("aria-label", tooltip);
    bar.dataset.chartTooltip = tooltip;
    row.append(track, value);
    rowList.append(row);
  }

  chart.append(rowList);
  target.append(chart);
}

function svgElement(tag, attributes = {}, text = "") {
  const element = document.createElementNS(SVG_NS, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, String(value));
  if (text) element.textContent = text;
  return element;
}

function renderSlopeChart(target, allRanks, validRanks) {
  appendChartHeading(
    target,
    "Mean sale-price rank: unrestricted and valid prices",
    "Rank 1 is the highest mean. Gold lines mark cities whose rank changes."
  );
  target.append(makeElement("p", "axis-title", "City rank (1 = highest mean sale price)"));

  const height = 72 + allRanks.length * 31;
  const svg = svgElement("svg", {
    class: "slope-chart",
    viewBox: `0 0 1000 ${height}`,
    role: "img",
    "aria-labelledby": "q3-svg-title q3-svg-description"
  });
  svg.append(svgElement("title", { id: "q3-svg-title" }, "City ranking by mean sale price under two price rules"));
  svg.append(svgElement("desc", { id: "q3-svg-description" }, "A slope chart compares every city rank using all prices and using only valid prices. Gold lines indicate changed ranks."));

  const rankAll = new Map(allRanks.map((city) => [city.key, city]));
  const rankValid = new Map(validRanks.map((city) => [city.key, city]));
  const startX = 330;
  const endX = 670;
  const top = 48;
  const step = 31;
  const yAt = (rank) => top + (rank - 1) * step;
  svg.append(svgElement("text", { x: startX, y: 22, "text-anchor": "middle", class: "slope-column-title" }, "All prices"));
  svg.append(svgElement("text", { x: endX, y: 22, "text-anchor": "middle", class: "slope-column-title" }, "Valid prices"));

  for (const city of allRanks) {
    const valid = rankValid.get(city.key);
    const changed = city.rank !== valid.rank;
    const y1 = yAt(city.rank);
    const y2 = yAt(valid.rank);
    const lineClass = changed ? "slope-line changed" : "slope-line";
    const textClass = changed ? "slope-city changed" : "slope-city";
    svg.append(svgElement("line", { x1: startX, y1, x2: endX, y2, class: lineClass }));
    svg.append(svgElement("circle", { cx: startX, cy: y1, r: 3, class: changed ? "slope-point changed" : "slope-point" }));
    svg.append(svgElement("circle", { cx: endX, cy: y2, r: 3, class: changed ? "slope-point changed" : "slope-point" }));
    svg.append(svgElement("text", { x: startX - 10, y: y1 + 4, "text-anchor": "end", class: textClass }, `${city.rank}. ${city.label}`));
    svg.append(svgElement("text", { x: endX + 10, y: y2 + 4, "text-anchor": "start", class: textClass }, `${valid.rank}. ${valid.label}`));
  }

  const scroll = makeElement("div", "slope-scroll");
  scroll.append(svg);
  target.append(scroll);
  target.append(makeElement("p", "chart-footnote", "Rank ties, if any, share the same position; the next rank is skipped."));
}

function renderQ1(cities) {
  const rows = [...cities].sort((a, b) => b.valid.median - a.valid.median || a.label.localeCompare(b.label));
  const leaders = rows.filter((city) => isSameMetric(city.valid.median, rows[0].valid.median));
  const leaderKeys = new Set(leaders.map((city) => city.key));
  document.querySelector("#q1-answer").textContent = leaders.length === 1
    ? `${leaders[0].label} leads with a median sale price of ${formatCurrency(leaders[0].valid.median)}, using ${leaders[0].valid.count.toLocaleString("en-US")} valid-price sales.`
    : `The highest median is tied at ${formatCurrency(rows[0].valid.median)} by ${leaders.map((city) => city.label).join(", ")}.`;

  const maxValue = Math.ceil(rows[0].valid.median / 250000) * 250000;
  renderBars(document.querySelector("#q1-chart"), {
    title: "Median sale price by city",
    subtitle: "Sorted highest to lowest · valid prices only · leading city or cities highlighted in teal",
    axisTitle: "Median sale price (USD)",
    rows: rows.map((city) => ({
      label: city.label,
      median: city.valid.median,
      count: city.valid.count,
      highlight: leaderKeys.has(city.key) ? "winner" : ""
    })),
    maxValue,
    formatAxis: formatCompactCurrency,
    series: [{ key: "median", label: "Median", format: formatCurrency }]
  });
}

function renderQ2(cities) {
  const rows = cities.map((city) => ({
    ...city,
    gapPercent: ((city.all.mean - city.all.median) / city.all.median) * 100
  })).sort((a, b) => b.gapPercent - a.gapPercent || a.label.localeCompare(b.label));
  const leaders = rows.filter((city) => isSameMetric(city.gapPercent, rows[0].gapPercent));
  const leaderKeys = new Set(leaders.map((city) => city.key));
  const lead = rows[0];
  document.querySelector("#q2-answer").textContent = leaders.length === 1
    ? `${lead.label} has the largest mean-to-median gap: ${formatPercent(lead.gapPercent)}. Its mean is ${formatCurrency(lead.all.mean)} and its median is ${formatCurrency(lead.all.median)} across ${lead.all.count.toLocaleString("en-US")} sales.`
    : `The largest gap is ${formatPercent(lead.gapPercent)}, tied by ${leaders.map((city) => city.label).join(", ")}.`;

  document.querySelector("#q2-explanation").textContent =
    `${lead.label}'s mean is pulled upward by the high-price tail: ${lead.highPriceCount} sales exceed $5,000,000, including the dataset's ${formatCurrency(lead.maximumPrice)} sale. The median is less affected by a small number of extreme observations.`;

  const maxValue = Math.ceil(Math.max(...rows.map((city) => city.all.mean)) / 250000) * 250000;
  renderBars(document.querySelector("#q2-chart"), {
    title: "Mean and median sale price by city",
    subtitle: "Sorted by percentage gap, largest first · all rows · leading cities highlighted in teal",
    axisTitle: "Sale price (USD)",
    rows: rows.map((city) => ({
      label: city.label,
      mean: city.all.mean,
      median: city.all.median,
      count: city.all.count,
      highlight: leaderKeys.has(city.key) ? "highlight" : ""
    })),
    maxValue,
    formatAxis: formatCompactCurrency,
    series: [
      { key: "mean", label: "Mean", format: formatCurrency },
      { key: "median", label: "Median", className: "median", format: formatCurrency }
    ],
    legendItems: [
      { label: "Mean", className: "" },
      { label: "Median", className: "median" },
      { label: "Winning city: mean", className: "winner-mean" },
      { label: "Winning city: median", className: "winner-median" }
    ]
  });
}

function renderQ3(cities) {
  const allRanks = rankCities(cities, "all");
  const validRanks = rankCities(cities, "valid");
  const validByKey = new Map(validRanks.map((city) => [city.key, city]));
  const changes = allRanks.map((city) => ({
    label: city.label,
    from: city.rank,
    to: validByKey.get(city.key).rank,
    movement: city.rank - validByKey.get(city.key).rank
  })).filter((city) => city.from !== city.to);
  changes.sort((a, b) => a.from - b.from);

  document.querySelector("#q3-answer").textContent = changes.length
    ? `${changes.length.toLocaleString("en-US")} cities change rank: ${changes.map((city) => `${city.label} moves from #${city.from} to #${city.to} (${city.movement > 0 ? "up" : "down"} ${Math.abs(city.movement)} ${Math.abs(city.movement) === 1 ? "place" : "places"})`).join("; ")}. All other cities keep their rank.`
    : "No city changes rank when the valid-price rule is applied.";
  renderSlopeChart(document.querySelector("#q3-chart"), allRanks, validRanks);
}

function renderQ4(campuses) {
  const rows = campuses.filter((campus) => campus.change2024to2025 !== null)
    .sort((a, b) => b.change2024to2025 - a.change2024to2025);
  const largest = rows[0];
  const increases = rows.filter((campus) => isSameMetric(campus.change2024to2025, largest.change2024to2025));
  const decreases = rows.filter((campus) => campus.change2024to2025 < 0);
  const increaseText = increases.map((campus) => `${campus.name} (${formatPercent(campus.change2024to2025, true)})`).join(", ");
  const decreaseText = decreases.map((campus) => `${campus.name} (${formatPercent(campus.change2024to2025, true)})`).join("; ");
  document.querySelector("#q4-answer").textContent =
    `The largest increase is ${increaseText}. ${decreases.length ? `Median prices decreased in ${decreaseText}.` : "No campus area recorded a decrease."}`;

  const maxAbs = Math.max(5, Math.ceil(Math.max(...rows.map((campus) => Math.abs(campus.change2024to2025))) / 5) * 5);
  renderDivergingChart(document.querySelector("#q4-chart"), rows.map((campus) => ({
    ...campus,
    highlight: isSameMetric(campus.change2024to2025, largest.change2024to2025) ? "highlight" : ""
  })), maxAbs);
  document.querySelector("#q4-chart").append(makeElement(
    "p",
    "chart-footnote",
    "Counts beside each campus area are valid-price sales in 2024 / 2025."
  ));
}

function renderQ5(campuses) {
  const rows = campuses.filter((campus) => campus.daysMedian !== null)
    .sort((a, b) => a.daysMedian - b.daysMedian || a.name.localeCompare(b.name));
  const fastest = rows.filter((campus) => isSameMetric(campus.daysMedian, rows[0].daysMedian));
  const slowestValue = rows[rows.length - 1].daysMedian;
  const slowest = rows.filter((campus) => isSameMetric(campus.daysMedian, slowestValue));
  document.querySelector("#q5-answer").textContent =
    `The slowest median is ${formatDecimal(slowestValue)} days at ${slowest.map((campus) => campus.name).join(", ")}. The fastest is ${formatDecimal(rows[0].daysMedian)} days, tied by ${fastest.map((campus) => campus.name).join(", ")}.`;

  const maxValue = Math.ceil(rows[rows.length - 1].daysMedian / 5) * 5;
  renderBars(document.querySelector("#q5-chart"), {
    title: "Median days on market by campus area",
    subtitle: "Sorted fastest to slowest · valid prices · fastest and slowest campuses highlighted in teal",
    axisTitle: "Median days from listing to contract",
    rows: rows.map((campus) => ({
      label: campus.name,
      median: campus.daysMedian,
      count: campus.daysCount,
      highlight: isSameMetric(campus.daysMedian, slowestValue)
        ? "slowest"
        : isSameMetric(campus.daysMedian, rows[0].daysMedian) ? "fastest" : ""
    })),
    maxValue,
    formatAxis: (value) => `${formatDecimal(value)}d`,
    series: [{ key: "median", label: "Median", format: (value) => `${formatDecimal(value)} days` }]
  });
  document.querySelector("#q5-chart").append(makeElement(
    "p",
    "chart-footnote",
    "Observation counts beside each value are sales with a valid price and both required dates."
  ));
}

function renderQ6(campuses) {
  const rows = campuses.filter((campus) => campus.taxBurden !== null)
    .sort((a, b) => b.taxBurden - a.taxBurden || a.name.localeCompare(b.name));
  const highestValue = rows[0].taxBurden;
  const lowestValue = rows[rows.length - 1].taxBurden;
  const highest = rows.filter((campus) => isSameMetric(campus.taxBurden, highestValue));
  const lowest = rows.filter((campus) => isSameMetric(campus.taxBurden, lowestValue));
  document.querySelector("#q6-answer").textContent =
    `The highest tax burden is ${formatPercent(highestValue)} at ${highest.map((campus) => campus.name).join(", ")}, using ${highest[0].taxCount.toLocaleString("en-US")} eligible sales. The lowest is ${formatPercent(lowestValue)} at ${lowest.map((campus) => campus.name).join(", ")}, using ${lowest[0].taxCount.toLocaleString("en-US")} eligible sales.`;

  const maxValue = Math.ceil(highestValue / 0.5) * 0.5;
  renderBars(document.querySelector("#q6-chart"), {
    title: "Tax burden by campus area",
    subtitle: "Sorted highest to lowest · highest and lowest campuses highlighted in teal",
    axisTitle: "Annual tax total ÷ sale-price total (%)",
    rows: rows.map((campus) => ({
      label: campus.name,
      burden: campus.taxBurden,
      count: campus.taxCount,
      highlight: isSameMetric(campus.taxBurden, highestValue)
        ? "highest"
        : isSameMetric(campus.taxBurden, lowestValue) ? "lowest" : ""
    })),
    maxValue,
    formatAxis: (value) => `${formatDecimal(value)}%`,
    series: [{ key: "burden", label: "Burden", format: formatPercent }]
  });
  document.querySelector("#q6-chart").append(makeElement(
    "p",
    "chart-footnote",
    "Observation counts are eligible sales with a valid price and annual tax greater than zero and less than 10% of that sale's price."
  ));
}

function getBedroomCount(row) {
  const raw = row.beds?.trim() ?? "";
  if (!raw) return null;
  const value = Number(raw);
  return Number.isInteger(value) ? value : null;
}

function renderQ7Chart(target, bedroomCount, rows, noDataCities, winners, hasAnySales) {
  const highestMedian = rows.length ? Math.max(...rows.map((city) => city.median)) : 0;
  const maxValue = highestMedian > 0
    ? Math.ceil(highestMedian / 250000) * 250000
    : 0;

  renderBars(target, {
    title: `Median sale price for exactly ${bedroomCount} ${bedroomCount === 1 ? "bedroom" : "bedrooms"}`,
    subtitle: hasAnySales
      ? "Sorted lowest to highest · valid prices only · all lowest-median cities highlighted in teal"
      : "No qualifying sales for this bedroom count",
    axisTitle: "Median sale price (USD)",
    rows: rows.map((city) => ({
      label: city.label,
      median: city.median,
      count: city.count,
      highlight: winners.has(city.key) ? "winner" : ""
    })),
    maxValue,
    formatAxis: formatCompactCurrency,
    series: [{ key: "median", label: "Median", format: formatCurrency }]
  });

  const rowList = target.querySelector(".bar-rows");
  for (const city of noDataCities) {
    const row = makeElement("div", "bar-row no-data");
    row.append(makeElement("span", "bar-label", city.label));
    row.append(makeElement("div", "bar-plot"));
    const values = makeElement("div", "bar-values");
    values.append(makeElement("span", "", "No data"));
    values.append(makeElement("span", "observation-count", "n = 0"));
    row.append(values);
    rowList.append(row);
  }

  if (rows.some((city) => city.count < 10)) {
    target.append(makeElement(
      "p",
      "chart-footnote",
      "Small samples with fewer than 10 qualifying sales are shown, but their medians should be interpreted with caution."
    ));
  }
}

function initializeQ7(rows, cities) {
  const select = document.querySelector("#bedroom-count");
  const counts = [...new Set(rows.map(getBedroomCount).filter((value) => value !== null))]
    .sort((a, b) => a - b);
  if (!counts.includes(3)) {
    throw new Error("The dataset has no rows reporting exactly 3 bedrooms.");
  }

  for (const count of counts) {
    const option = makeElement(
      "option",
      "",
      `${count} ${count === 1 ? "bedroom" : "bedrooms"}`
    );
    option.value = String(count);
    select.append(option);
  }
  select.value = "3";

  const update = () => {
    const selectedCount = Number(select.value);
    const pricesByCity = new Map(cities.map((city) => [city.key, []]));
    for (const sale of rows) {
      if (getBedroomCount(sale) !== selectedCount) continue;
      const price = salePrice(sale);
      if (!isValidPrice(price)) continue;
      const key = cityKey(sale);
      const prices = pricesByCity.get(key);
      if (!prices) throw new Error(`Unknown city grouping for listing ${sale.listing_id}.`);
      prices.push(price);
    }

    const cityResults = cities.map((city) => {
      const prices = pricesByCity.get(city.key);
      return {
        key: city.key,
        label: city.label,
        count: prices.length,
        median: prices.length ? median(prices) : null
      };
    });
    const withData = cityResults
      .filter((city) => city.median !== null)
      .sort((a, b) => a.median - b.median || a.label.localeCompare(b.label));
    const noDataCities = cityResults
      .filter((city) => city.median === null)
      .sort((a, b) => a.label.localeCompare(b.label));

    if (withData.length === 0) {
      document.querySelector("#q7-answer").textContent =
        `No sales with exactly ${selectedCount} ${selectedCount === 1 ? "bedroom" : "bedrooms"} meet the valid price rule ($10,000–$5,000,000). Try another bedroom count.`;
    } else {
      const lowestMedian = withData[0].median;
      const winners = withData.filter((city) => isSameMetric(city.median, lowestMedian));
      const winnerKeys = new Set(winners.map((city) => city.key));
      const winnerText = winners
        .map((city) => `${city.label} (${city.count.toLocaleString("en-US")} qualifying ${city.count === 1 ? "sale" : "sales"})`)
        .join("; ");
      document.querySelector("#q7-answer").textContent =
        `For exactly ${selectedCount} ${selectedCount === 1 ? "bedroom" : "bedrooms"}, ${winnerText} ${winners.length === 1 ? "has" : "are tied for"} the lowest median sale price of ${formatCurrency(lowestMedian)}.`;
      renderQ7Chart(
        document.querySelector("#q7-chart"),
        selectedCount,
        withData,
        noDataCities,
        winnerKeys,
        true
      );
      return;
    }

    renderQ7Chart(
      document.querySelector("#q7-chart"),
      selectedCount,
      [],
      noDataCities,
      new Set(),
      false
    );
  };

  select.addEventListener("change", update);
  update();
}

function parseUTCDate(value, row, field) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) throw new Error(`Invalid ${field} on listing ${row.listing_id}.`);
  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const timestamp = Date.UTC(year, month - 1, day);
  const parsed = new Date(timestamp);
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    throw new Error(`Invalid ${field} on listing ${row.listing_id}.`);
  }
  return timestamp;
}

function daysOnMarket(row) {
  const listDate = String(row.list_date ?? "").trim();
  const contractDate = String(row.contract_date ?? "").trim();
  if (!listDate || !contractDate) return null;
  const start = parseUTCDate(listDate, row, "list_date");
  const end = parseUTCDate(contractDate, row, "contract_date");
  return (end - start) / 86400000;
}

function marketExplorerDistance(row) {
  const rawDistance = String(row.miles_to_campus ?? "").trim();
  if (!rawDistance) return null;
  const distance = Number(rawDistance);
  return Number.isFinite(distance) ? distance : null;
}

function marketExplorerSaleYear(row) {
  const saleDate = String(row.sale_date ?? "").trim();
  const yearText = saleDate.slice(0, 4);
  return /^\d{4}$/.test(yearText) ? Number(yearText) : null;
}

function marketExplorerGarageStatus(row) {
  const value = String(row.has_garage ?? "").trim();
  if (value === "1") return "yes";
  if (value === "0") return "no";
  return "unknown";
}

function calculateMarketExplorerLocations(rows, campusNames) {
  const coordinatesByCampus = new Map(
    campusNames.map((name) => [name, { latitudes: [], longitudes: [] }])
  );
  for (const row of rows) {
    const rawLatitude = String(row.latitude ?? "").trim();
    const rawLongitude = String(row.longitude ?? "").trim();
    if (!rawLatitude || !rawLongitude) continue;
    const latitude = Number(rawLatitude);
    const longitude = Number(rawLongitude);
    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) continue;

    const coordinates = coordinatesByCampus.get(row.university.trim());
    if (!coordinates) continue;
    coordinates.latitudes.push(latitude);
    coordinates.longitudes.push(longitude);
  }

  return campusNames.map((name) => {
    const coordinates = coordinatesByCampus.get(name);
    return {
      name,
      latitude: coordinates.latitudes.length ? median(coordinates.latitudes) : null,
      longitude: coordinates.longitudes.length ? median(coordinates.longitudes) : null,
      count: coordinates.latitudes.length
    };
  });
}

function filterMarketExplorerRows(rows, filters) {
  const distanceFilterIsActive =
    filters.minDistance > filters.distanceBounds.min ||
    filters.maxDistance < filters.distanceBounds.max;

  return rows.filter((row) => {
    const price = salePrice(row);
    if (!isValidPrice(price)) return false;
    if (filters.campusArea !== null && row.university.trim() !== filters.campusArea) return false;
    if (filters.saleYear !== null && marketExplorerSaleYear(row) !== filters.saleYear) return false;
    if (
      filters.bedroomCount !== null &&
      (!String(row.beds ?? "").trim() || Number(row.beds) !== filters.bedroomCount)
    ) return false;
    if (price < filters.minSalePrice || price > filters.maxSalePrice) return false;
    if (filters.garage !== "any" && marketExplorerGarageStatus(row) !== filters.garage) return false;

    if (distanceFilterIsActive) {
      const distance = marketExplorerDistance(row);
      if (distance === null || distance < filters.minDistance || distance > filters.maxDistance) {
        return false;
      }
    }
    return true;
  });
}

function linearQuantile(sortedValues, probability) {
  if (sortedValues.length === 0) {
    throw new Error("Cannot calculate a quantile without observations.");
  }
  if (sortedValues.length === 1) return sortedValues[0];
  const position = (sortedValues.length - 1) * probability;
  const lowerIndex = Math.floor(position);
  const upperIndex = Math.ceil(position);
  const fraction = position - lowerIndex;
  return sortedValues[lowerIndex] +
    (sortedValues[upperIndex] - sortedValues[lowerIndex]) * fraction;
}

function summarizeDaysOnMarket(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const q1 = linearQuantile(sorted, 0.25);
  const medianValue = median(sorted);
  const q3 = linearQuantile(sorted, 0.75);
  const iqr = q3 - q1;
  const lowerFence = q1 - 1.5 * iqr;
  const upperFence = q3 + 1.5 * iqr;
  const inlierValues = sorted.filter((value) => value >= lowerFence && value <= upperFence);
  return {
    count: sorted.length,
    values: sorted,
    q1,
    median: medianValue,
    q3,
    whiskerLow: inlierValues[0],
    whiskerHigh: inlierValues[inlierValues.length - 1],
    outliers: sorted.filter((value) => value < lowerFence || value > upperFence)
  };
}

function calculateQ8(rows, cities, minimum, maximum) {
  if (!Number.isFinite(minimum) || !Number.isFinite(maximum)) {
    return { error: "Enter a numeric minimum and maximum price." };
  }
  if (minimum > maximum) {
    return { error: "The minimum price must be less than or equal to the maximum price." };
  }

  const effectiveMinimum = Math.max(minimum, MIN_VALID_PRICE);
  const effectiveMaximum = Math.min(maximum, MAX_VALID_PRICE);
  const noOverlap = effectiveMinimum > effectiveMaximum;
  const daysByCity = new Map(cities.map((city) => [city.key, []]));
  let priceSalesCount = 0;

  if (!noOverlap) {
    for (const sale of rows) {
      const price = salePrice(sale);
      if (
        !isValidPrice(price) ||
        price < effectiveMinimum ||
        price > effectiveMaximum
      ) continue;

      priceSalesCount += 1;
      const days = daysOnMarket(sale);
      if (days === null) continue;
      const cityDays = daysByCity.get(cityKey(sale));
      if (!cityDays) throw new Error(`Unknown city grouping for listing ${sale.listing_id}.`);
      cityDays.push(days);
    }
  }

  const cityResults = cities.map((city) => {
    const values = daysByCity.get(city.key);
    return {
      key: city.key,
      label: city.label,
      ...(values.length ? summarizeDaysOnMarket(values) : { count: 0, median: null })
    };
  });
  const withData = cityResults
    .filter((city) => city.median !== null)
    .sort((a, b) => a.median - b.median || a.label.localeCompare(b.label));
  const noData = cityResults
    .filter((city) => city.median === null)
    .sort((a, b) => a.label.localeCompare(b.label));
  const winners = withData.length
    ? withData.filter((city) => isSameMetric(city.median, withData[0].median))
    : [];

  return {
    cities: [...withData, ...noData],
    winners: new Set(winners.map((city) => city.key)),
    shortestMedian: winners.length ? winners[0].median : null,
    totalCount: withData.reduce((sum, city) => sum + city.count, 0),
    priceSalesCount,
    noOverlap
  };
}

function formatInputCurrency(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  }).format(value);
}

function niceAxisStep(maximum, intervalCount = 5) {
  if (maximum <= 0) return 1;
  const roughStep = maximum / intervalCount;
  const magnitude = 10 ** Math.floor(Math.log10(roughStep));
  const fraction = roughStep / magnitude;
  const niceFraction = [1, 2, 2.5, 5, 10].find((value) => fraction <= value) || 10;
  return niceFraction * magnitude;
}

function makeNiceAxis(maximum) {
  if (maximum <= 0) return { maximum: 1, tickValues: [0] };
  const step = niceAxisStep(maximum);
  const axisMaximum = Math.ceil(maximum / step) * step;
  const tickCount = Math.round(axisMaximum / step);
  return {
    maximum: axisMaximum,
    tickValues: Array.from({ length: tickCount + 1 }, (_, index) => {
      return Number((index * step).toPrecision(12));
    })
  };
}

function renderQ8Scatter(target, result, minimum, maximum) {
  appendChartHeading(
    target,
    "Market speed and qualifying sales by city",
    `Selected sale-price range ${formatInputCurrency(minimum)}–${formatInputCurrency(maximum)} inclusive · valid prices and both dates required`
  );
  target.append(makeElement(
    "p",
    "axis-title",
    "Each point represents a city. Cities farther left have shorter median days on market."
  ));

  const citiesWithData = result.cities.filter((city) => city.median !== null);
  if (result.totalCount === 0) {
    const message = result.noOverlap
      ? "This selected range does not overlap the valid sale-price limits of $10,000–$5,000,000."
      : result.priceSalesCount === 0
        ? "No valid-price sales fall within this selected range."
        : "Sales fall within this price range, but none have both a list date and a contract date.";
    target.append(makeElement("p", "q8-empty-note", message));
  } else if (result.cities.some((city) => city.count === 0)) {
    target.append(makeElement(
      "p",
      "chart-footnote",
      "Cities without qualifying dated sales have no point and are listed as N/A with zero sales in the table below."
    ));
  }
  if (!citiesWithData.length) return;

  target.append(makeLegend([
    { label: "Shortest median", className: "highlight" },
    { label: "Other cities", className: "q8-other" }
  ]));

  const viewportWidth = document.documentElement.clientWidth || window.innerWidth;
  const compact = viewportWidth <= 500;
  const medium = viewportWidth <= 900;
  const width = compact ? 420 : medium ? 650 : 920;
  const height = compact ? 380 : medium ? 420 : 440;
  const plotLeft = compact ? 56 : medium ? 66 : 78;
  const plotRight = compact ? width - 100 : medium ? width - 120 : 770;
  const plotTop = 42;
  const plotBottom = height - (compact ? 62 : 70);
  const plotWidth = plotRight - plotLeft;
  const plotHeight = plotBottom - plotTop;
  const maximumMedian = citiesWithData.length
    ? Math.max(...citiesWithData.map((city) => city.median))
    : 0;
  const minimumMedian = citiesWithData.length
    ? Math.min(...citiesWithData.map((city) => city.median))
    : 0;
  const xStep = niceAxisStep(Math.max(Math.abs(minimumMedian), Math.abs(maximumMedian)));
  const xMinimum = Math.min(0, Math.floor(minimumMedian / xStep) * xStep);
  const xMaximum = Math.max(xStep, Math.ceil(maximumMedian / xStep) * xStep);
  const maximumCount = citiesWithData.length
    ? Math.max(...citiesWithData.map((city) => city.count))
    : 0;
  const yStep = niceAxisStep(maximumCount);
  const yMaximum = Math.max(yStep, Math.ceil(maximumCount / yStep) * yStep);
  const xFor = (value) => plotLeft + ((value - xMinimum) / (xMaximum - xMinimum)) * plotWidth;
  const yFor = (value) => plotBottom - (value / yMaximum) * plotHeight;
  const svg = svgElement("svg", {
    class: "q8-scatter",
    viewBox: `0 0 ${width} ${height}`,
    role: "group",
    "aria-labelledby": "q8-svg-title q8-svg-description"
  });
  svg.append(svgElement("title", { id: "q8-svg-title" }, "Median days on market compared with qualifying sales by city"));
  svg.append(svgElement(
    "desc",
    { id: "q8-svg-description" },
    "Each city with qualifying sales is one equally sized point. Horizontal position is median days on market and vertical position is the number of sales. Teal points and labels identify all cities tied for the shortest median."
  ));

  const xTickCount = Math.round((xMaximum - xMinimum) / xStep);
  for (let index = 0; index <= xTickCount; index += 1) {
    const tick = xMinimum + index * xStep;
    const x = xFor(tick);
    svg.append(svgElement("line", {
      x1: x,
      y1: plotTop,
      x2: x,
      y2: plotBottom,
      class: "q8-scatter-grid"
    }));
    svg.append(svgElement("text", {
      x,
      y: plotBottom + 22,
      "text-anchor": "middle",
      class: "q8-scatter-tick"
    }, formatDecimal(tick)));
  }

  const yTickCount = Math.round(yMaximum / yStep);
  for (let index = 0; index <= yTickCount; index += 1) {
    const tick = index * yStep;
    const y = yFor(tick);
    svg.append(svgElement("line", {
      x1: plotLeft,
      y1: y,
      x2: plotRight,
      y2: y,
      class: "q8-scatter-grid"
    }));
    svg.append(svgElement("text", {
      x: plotLeft - 10,
      y: y + 4,
      "text-anchor": "end",
      class: "q8-scatter-tick"
    }, tick.toLocaleString("en-US")));
  }

  svg.append(svgElement("line", {
    x1: plotLeft,
    y1: plotBottom,
    x2: plotRight,
    y2: plotBottom,
    class: "q8-scatter-axis"
  }));
  svg.append(svgElement("line", {
    x1: plotLeft,
    y1: plotTop,
    x2: plotLeft,
    y2: plotBottom,
    class: "q8-scatter-axis"
  }));
  svg.append(svgElement("text", {
    x: plotLeft,
    y: height - 14,
    "text-anchor": "start",
    class: "q8-scatter-axis-label"
  }, "Median days on market"));
  const yLabelY = plotTop + plotHeight / 2;
  svg.append(svgElement("text", {
    x: 18,
    y: yLabelY,
    transform: `rotate(-90 18 ${yLabelY})`,
    "text-anchor": "middle",
    class: "q8-scatter-axis-label"
  }, "Qualifying sales"));

  for (const city of citiesWithData) {
    const x = xFor(city.median);
    const y = yFor(city.count);
    const isWinner = result.winners.has(city.key);
    const tooltip = `${city.label}: Median days on market ${formatDecimal(city.median)}; ${city.count.toLocaleString("en-US")} qualifying sales`;
    const point = svgElement("circle", {
      cx: x,
      cy: y,
      r: 5,
      class: `q8-scatter-point${isWinner ? " winner" : ""}`,
      role: "img",
      "aria-label": tooltip,
      "data-chart-tooltip": tooltip,
      tabindex: 0
    });
    svg.append(point);

    if (isWinner) {
      const labelOnRight = x < plotRight - 125;
      const labelY = y < plotTop + 18 ? y + 16 : y - 8;
      svg.append(svgElement("text", {
        x: x + (labelOnRight ? 9 : -9),
        y: labelY,
        "text-anchor": labelOnRight ? "start" : "end",
        class: "q8-scatter-winner-label"
      }, city.label));
    }
  }

  const scroll = makeElement("div", "q8-scatter-scroll");
  scroll.append(svg);
  target.append(scroll);
}

function renderQ8Table(table, result, sortState) {
  const cities = [...result.cities];
  const direction = sortState.direction === "asc" ? 1 : -1;
  cities.sort((left, right) => {
    if (sortState.key === "median") {
      const leftMissing = left.median === null;
      const rightMissing = right.median === null;
      if (leftMissing !== rightMissing) return leftMissing ? 1 : -1;
      if (!leftMissing && left.median !== right.median) {
        return (left.median - right.median) * direction;
      }
    } else if (sortState.key === "count" && left.count !== right.count) {
      return (left.count - right.count) * direction;
    } else if (sortState.key === "label") {
      const labelOrder = left.label.localeCompare(right.label) * direction;
      if (labelOrder) return labelOrder;
    }
    return left.label.localeCompare(right.label);
  });

  const tableBody = table.querySelector("tbody");
  tableBody.replaceChildren();
  for (const city of cities) {
    const row = makeElement(
      "tr",
      `${result.winners.has(city.key) ? "q8-table-winner " : ""}${city.count === 0 ? "q8-table-no-data" : ""}`.trim()
    );
    const cityCell = makeElement("th", "", city.label);
    cityCell.scope = "row";
    row.append(cityCell);
    row.append(makeElement("td", "", city.median === null ? "N/A" : formatDecimal(city.median)));
    row.append(makeElement("td", "", city.count.toLocaleString("en-US")));
    tableBody.append(row);
  }

  for (const header of table.querySelectorAll("thead th[data-sort-key]")) {
    const isSorted = header.dataset.sortKey === sortState.key;
    header.setAttribute(
      "aria-sort",
      isSorted ? (sortState.direction === "asc" ? "ascending" : "descending") : "none"
    );
  }
}

function initializeQ8(rows, cities) {
  const minimumInput = document.querySelector("#q8-min-price");
  const maximumInput = document.querySelector("#q8-max-price");
  const minimumSlider = document.querySelector("#q8-min-slider");
  const maximumSlider = document.querySelector("#q8-max-slider");
  const sliderSelection = document.querySelector(".q8-slider-selection");
  const sliderSummary = document.querySelector("#q8-slider-summary");
  const answer = document.querySelector("#q8-answer");
  const chart = document.querySelector("#q8-chart");
  const table = document.querySelector("#q8-table");
  const sortState = { key: "median", direction: "asc" };
  const emptyTableResult = {
    cities: cities.map((city) => ({
      key: city.key,
      label: city.label,
      count: 0,
      median: null
    })),
    winners: new Set()
  };
  let currentResult = emptyTableResult;
  let currentRange = null;
  let resizeFrame = 0;
  const clampToSlider = (value) => Math.min(MAX_VALID_PRICE, Math.max(MIN_VALID_PRICE, value));

  const updateSliderFromInputs = () => {
    const minimum = minimumInput.valueAsNumber;
    const maximum = maximumInput.valueAsNumber;
    const completeRange = Number.isFinite(minimum) && Number.isFinite(maximum);
    const validOrder = completeRange && minimum <= maximum;
    minimumSlider.disabled = !validOrder;
    maximumSlider.disabled = !validOrder;

    if (completeRange) {
      const clampedMinimum = clampToSlider(minimum);
      const clampedMaximum = clampToSlider(maximum);
      const left = Math.min(clampedMinimum, clampedMaximum);
      const right = Math.max(clampedMinimum, clampedMaximum);
      minimumSlider.value = String(left);
      maximumSlider.value = String(right);
      const range = MAX_VALID_PRICE - MIN_VALID_PRICE;
      const startPercent = ((left - MIN_VALID_PRICE) / range) * 100;
      const widthPercent = ((right - left) / range) * 100;
      sliderSelection.style.left = `${startPercent}%`;
      sliderSelection.style.width = `${widthPercent}%`;
      sliderSummary.textContent =
        `${formatInputCurrency(minimum)}–${formatInputCurrency(maximum)}`;
      minimumSlider.setAttribute("aria-valuetext", formatInputCurrency(minimum));
      maximumSlider.setAttribute("aria-valuetext", formatInputCurrency(maximum));
    } else {
      sliderSelection.style.width = "0";
      sliderSummary.textContent = "Enter both prices";
    }
  };

  const renderInvalidRange = (message) => {
    answer.textContent = message;
    appendChartHeading(chart, "Price range not applied", "Correct the price inputs to calculate Q8.");
    chart.append(makeElement("p", "q8-empty-note", message));
    currentResult = emptyTableResult;
    currentRange = null;
    renderQ8Table(table, emptyTableResult, sortState);
  };

  const update = () => {
    updateSliderFromInputs();
    const minimum = minimumInput.valueAsNumber;
    const maximum = maximumInput.valueAsNumber;
    if (!Number.isFinite(minimum) || !Number.isFinite(maximum)) {
      renderInvalidRange("Enter a numeric minimum and maximum price.");
      return;
    }
    if (minimum > maximum) {
      renderInvalidRange("Invalid price range: the minimum price must be less than or equal to the maximum price.");
      return;
    }

    const result = calculateQ8(rows, cities, minimum, maximum);
    if (result.error) {
      renderInvalidRange(result.error);
      return;
    }
    currentResult = result;
    currentRange = { minimum, maximum };
    if (result.totalCount === 0) {
      const emptyMessage = result.noOverlap
        ? `No sales can match ${formatInputCurrency(minimum)}–${formatInputCurrency(maximum)} while also meeting the valid-price rule of $10,000–$5,000,000.`
        : result.priceSalesCount === 0
          ? `No sales with valid prices fall within ${formatInputCurrency(minimum)}–${formatInputCurrency(maximum)}.`
          : `No sales in ${formatInputCurrency(minimum)}–${formatInputCurrency(maximum)} have both required dates.`;
      answer.textContent = emptyMessage;
    } else {
      const winners = result.cities.filter((city) => result.winners.has(city.key));
      const winnerText = winners
        .map((city) => `${city.label} (${city.count.toLocaleString("en-US")} ${city.count === 1 ? "sale" : "sales"})`)
        .join("; ");
      answer.textContent =
        `${winnerText} ${winners.length === 1 ? "has" : "are tied for"} the shortest median days on market: ${formatDecimal(result.shortestMedian)} days.`;
    }
    renderQ8Scatter(chart, result, minimum, maximum);
    renderQ8Table(table, result, sortState);
  };

  const updateFromSlider = (changedSlider) => {
    if (minimumSlider.disabled || maximumSlider.disabled) return;
    let minimum = Number(minimumSlider.value);
    let maximum = Number(maximumSlider.value);
    if (minimum > maximum) {
      if (changedSlider === minimumSlider) minimum = maximum;
      else maximum = minimum;
    }
    minimumSlider.value = String(minimum);
    maximumSlider.value = String(maximum);
    minimumInput.value = String(minimum);
    maximumInput.value = String(maximum);
    update();
  };

  minimumInput.addEventListener("input", update);
  maximumInput.addEventListener("input", update);
  minimumSlider.addEventListener("input", () => updateFromSlider(minimumSlider));
  maximumSlider.addEventListener("input", () => updateFromSlider(maximumSlider));
  table.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-sort-key]");
    if (!button) return;
    const key = button.dataset.sortKey;
    if (sortState.key === key) {
      sortState.direction = sortState.direction === "asc" ? "desc" : "asc";
    } else {
      sortState.key = key;
      sortState.direction = "asc";
    }
    renderQ8Table(table, currentResult, sortState);
  });
  window.addEventListener("resize", () => {
    if (resizeFrame) cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(() => {
      if (currentRange) {
        renderQ8Scatter(chart, currentResult, currentRange.minimum, currentRange.maximum);
      }
    });
  });
  update();
}

function saleDateParts(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value ?? "").trim());
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) return null;

  return { year, month };
}

function calculateQ9(datedSales, selectedCityKey, selectedYear) {
  const monthlyCounts = Array(MONTH_NAMES.length).fill(0);
  for (const sale of datedSales) {
    if (sale.cityKey === selectedCityKey && sale.year === selectedYear) {
      monthlyCounts[sale.month - 1] += 1;
    }
  }

  const totalSales = monthlyCounts.reduce((sum, count) => sum + count, 0);
  const peakCount = Math.max(...monthlyCounts);
  const peakMonths = totalSales
    ? monthlyCounts.flatMap((count, index) => count === peakCount ? [index] : [])
    : [];
  return { monthlyCounts, totalSales, peakCount, peakMonths };
}

function renderQ9Chart(target, city, year, result) {
  appendChartHeading(
    target,
    "Monthly recorded sales",
    `${city.label} · ${year} · valid sale dates only; all sale prices included`
  );
  if (result.totalSales === 0) {
    target.append(makeElement(
      "p",
      "q9-empty-note",
      `No sales with a recorded sale date were found for ${city.label} in ${year}.`
    ));
  }

  const width = 420;
  const height = 340;
  const plotLeft = 58;
  const plotRight = 410;
  const plotTop = 30;
  const plotBottom = 252;
  const maxCount = Math.max(...result.monthlyCounts);
  const yStep = niceAxisStep(maxCount);
  const yMaximum = Math.max(yStep, Math.ceil(maxCount / yStep) * yStep);
  const xFor = (index) => plotLeft + (index / (MONTH_NAMES.length - 1)) * (plotRight - plotLeft);
  const yFor = (value) => plotBottom - (value / yMaximum) * (plotBottom - plotTop);
  const svg = svgElement("svg", {
    class: "q9-chart-svg",
    viewBox: `0 0 ${width} ${height}`,
    role: "group",
    "aria-labelledby": "q9-svg-title q9-svg-description"
  });
  svg.append(svgElement(
    "title",
    { id: "q9-svg-title" },
    `Monthly recorded sales in ${city.label}, ${year}`
  ));
  svg.append(svgElement(
    "desc",
    { id: "q9-svg-description" },
    `A line chart shows sales for January through December. Each point has an exact monthly sales count. Teal points mark every month tied for the highest count.`
  ));

  const tickCount = Math.round(yMaximum / yStep);
  for (let index = 0; index <= tickCount; index += 1) {
    const value = index * yStep;
    const y = yFor(value);
    svg.append(svgElement("line", {
      x1: plotLeft,
      y1: y,
      x2: plotRight,
      y2: y,
      class: "q9-grid"
    }));
    svg.append(svgElement("text", {
      x: plotLeft - 8,
      y: y + 4,
      "text-anchor": "end",
      class: "q9-tick"
    }, value.toLocaleString("en-US")));
  }

  svg.append(svgElement("line", {
    x1: plotLeft,
    y1: plotBottom,
    x2: plotRight,
    y2: plotBottom,
    class: "q9-axis"
  }));
  svg.append(svgElement("line", {
    x1: plotLeft,
    y1: plotTop,
    x2: plotLeft,
    y2: plotBottom,
    class: "q9-axis"
  }));

  const coordinates = result.monthlyCounts.map((count, index) => `${xFor(index)},${yFor(count)}`);
  svg.append(svgElement("polyline", {
    points: coordinates.join(" "),
    class: "q9-line"
  }));

  for (let index = 0; index < MONTH_NAMES.length; index += 1) {
    const count = result.monthlyCounts[index];
    const x = xFor(index);
    const y = yFor(count);
    const isPeak = result.peakMonths.includes(index);
    const tooltip = `${MONTH_NAMES[index]} ${year}: ${count.toLocaleString("en-US")} sales`;
    const point = svgElement("circle", {
      cx: x,
      cy: y,
      r: isPeak ? 5 : 3.5,
      class: `q9-point${isPeak ? " peak" : ""}`,
      role: "img",
      "aria-label": tooltip,
      "data-chart-tooltip": tooltip,
      tabindex: 0
    });
    svg.append(point);

    if (isPeak) {
      svg.append(svgElement("text", {
        x,
        y: Math.max(plotTop + 13, y - 10),
        "text-anchor": "middle",
        class: "q9-peak-label"
      }, count.toLocaleString("en-US")));
    }

    const monthLabel = svgElement("text", {
      x,
      y: plotBottom + 18,
      "text-anchor": "middle",
      class: "q9-month",
      "aria-label": MONTH_NAMES[index],
      "data-chart-tooltip": MONTH_NAMES[index],
      tabindex: 0
    }, MONTH_NAMES[index].slice(0, 3));
    svg.append(monthLabel);
  }

  svg.append(svgElement("text", {
    x: (plotLeft + plotRight) / 2,
    y: height - 7,
    "text-anchor": "middle",
    class: "q9-axis-label"
  }, "Month of sale"));
  svg.append(svgElement("text", {
    x: 14,
    y: (plotTop + plotBottom) / 2,
    transform: `rotate(-90 14 ${(plotTop + plotBottom) / 2})`,
    "text-anchor": "middle",
    class: "q9-axis-label"
  }, "Number of sales"));

  target.append(svg);
}

function initializeQ9(rows, cities) {
  const citySelect = document.querySelector("#q9-city");
  const yearSelect = document.querySelector("#q9-year");
  const datedSales = rows.flatMap((row) => {
    const parts = saleDateParts(row.sale_date);
    return parts
      ? [{ cityKey: cityKey(row), year: parts.year, month: parts.month }]
      : [];
  });
  const years = [...new Set(datedSales.map((sale) => sale.year))].sort((a, b) => a - b);
  const defaultCity = cities.find((city) => city.city === "Champaign" && city.state === "IL");
  if (!defaultCity) throw new Error("The dataset has no Champaign, IL city group for the Q9 default.");
  if (!years.includes(2025)) throw new Error("The dataset has no valid sale dates in 2025 for the Q9 default.");

  for (const city of [...cities].sort((left, right) => left.label.localeCompare(right.label))) {
    const option = makeElement("option", "", city.label);
    option.value = city.key;
    citySelect.append(option);
  }
  for (const year of years) {
    const option = makeElement("option", "", String(year));
    option.value = String(year);
    yearSelect.append(option);
  }
  citySelect.value = defaultCity.key;
  yearSelect.value = "2025";

  const update = () => {
    const city = cities.find((item) => item.key === citySelect.value);
    const yearValue = yearSelect.value;
    const year = Number(yearValue);
    if (!city || !/^\d{4}$/.test(yearValue) || !Number.isInteger(year)) {
      throw new Error("The selected Q9 city or year is invalid.");
    }

    const result = calculateQ9(datedSales, city.key, year);
    if (result.totalSales === 0) {
      document.querySelector("#q9-answer").textContent =
        `No sales with a recorded sale date were found for ${city.label} in ${year}.`;
    } else {
      const peakNames = result.peakMonths.map((month) => MONTH_NAMES[month]);
      const peakText = peakNames.length === 1
        ? peakNames[0]
        : `${peakNames.slice(0, -1).join(", ")}${peakNames.length > 2 ? "," : ""} and ${peakNames[peakNames.length - 1]}`;
      const verb = peakNames.length === 1 ? "had" : "were tied for";
      document.querySelector("#q9-answer").textContent =
        `${city.label} recorded ${result.totalSales.toLocaleString("en-US")} sales in ${year}. ${peakText} ${verb} the most, with ${result.peakCount.toLocaleString("en-US")} sales.`;
    }
    renderQ9Chart(document.querySelector("#q9-chart"), city, year, result);
  };

  citySelect.addEventListener("change", update);
  yearSelect.addEventListener("change", update);
  update();
}

function calculateQ10(rows, selectedCampus, maximumBudget, minimumBedrooms) {
  if (!Number.isFinite(maximumBudget)) {
    throw new Error("The Q10 maximum budget must be a finite number.");
  }
  if (!Number.isInteger(minimumBedrooms)) {
    throw new Error("The Q10 minimum bedroom count must be an integer.");
  }

  const distances = [];
  let qualifyingSales = 0;
  for (const row of rows) {
    if (row.university.trim() !== selectedCampus) continue;
    const price = salePrice(row);
    if (!isValidPrice(price) || price > maximumBudget) continue;
    const bedrooms = getBedroomCount(row);
    if (bedrooms === null || bedrooms < minimumBedrooms) continue;
    qualifyingSales += 1;

    const rawDistance = String(row.miles_to_campus ?? "").trim();
    if (!rawDistance) continue;
    const distance = Number(rawDistance);
    if (!Number.isFinite(distance) || distance < 0) {
      throw new Error(`Invalid campus distance on listing ${row.listing_id}.`);
    }
    distances.push(distance);
  }

  const sortedDistances = [...distances].sort((left, right) => left - right);
  const distribution = [];
  let cumulativeCount = 0;
  for (const distance of sortedDistances) {
    cumulativeCount += 1;
    const last = distribution[distribution.length - 1];
    if (last && last.distance === distance) {
      last.cumulativeCount = cumulativeCount;
      last.percentage = (cumulativeCount / sortedDistances.length) * 100;
    } else {
      distribution.push({
        distance,
        cumulativeCount,
        percentage: (cumulativeCount / sortedDistances.length) * 100
      });
    }
  }

  return {
    qualifyingSales,
    distanceCount: sortedDistances.length,
    medianDistance: sortedDistances.length ? median(sortedDistances) : null,
    distribution
  };
}

function renderQ10Metrics(result) {
  document.querySelector("#q10-median-metric").textContent =
    result.medianDistance === null ? "N/A" : `${formatDecimal(result.medianDistance)} mi`;
  document.querySelector("#q10-sales-metric").textContent =
    result.qualifyingSales.toLocaleString("en-US");
  document.querySelector("#q10-distance-count").textContent =
    `${result.distanceCount.toLocaleString("en-US")} with valid distance`;
}

function formatQ10Budget(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 20
  }).format(value);
}

function renderQ10Chart(target, campus, budget, minimumBedrooms, result) {
  appendChartHeading(
    target,
    "Cumulative distribution of distance to campus",
    `${campus} · maximum budget ${formatQ10Budget(budget)} · at least ${minimumBedrooms} ${minimumBedrooms === 1 ? "bedroom" : "bedrooms"}`
  );
  if (result.distanceCount === 0) {
    target.append(makeElement(
      "p",
      "q10-empty-note",
      result.qualifyingSales === 0
        ? "No sales meet these conditions. Try a higher budget or fewer minimum bedrooms."
        : `${result.qualifyingSales.toLocaleString("en-US")} qualifying ${result.qualifyingSales === 1 ? "sale meets" : "sales meet"} these conditions, but no valid campus distances are available for the median or ECDF.`
    ));
    return;
  }

  const width = 760;
  const height = 430;
  const plotLeft = 68;
  const plotRight = 742;
  const plotTop = 42;
  const plotBottom = 352;
  const maximumDistance = result.distribution[result.distribution.length - 1].distance;
  const xMaximum = Math.max(1, Math.ceil(maximumDistance));
  const xFor = (value) => plotLeft + (value / xMaximum) * (plotRight - plotLeft);
  const yFor = (value) => plotBottom - (value / 100) * (plotBottom - plotTop);
  const svg = svgElement("svg", {
    class: "q10-chart-svg",
    viewBox: `0 0 ${width} ${height}`,
    role: "img",
    "aria-labelledby": "q10-svg-title q10-svg-description"
  });
  svg.append(svgElement(
    "title",
    { id: "q10-svg-title" },
    `Cumulative distribution of distance to ${campus}`
  ));
  svg.append(svgElement(
    "desc",
    { id: "q10-svg-description" },
    `An empirical cumulative distribution for ${result.distanceCount.toLocaleString("en-US")} sales with valid distances. The median is ${formatDecimal(result.medianDistance)} miles.`
  ));

  for (let index = 0; index <= 4; index += 1) {
    const percentage = index * 25;
    const y = yFor(percentage);
    svg.append(svgElement("line", {
      x1: plotLeft,
      y1: y,
      x2: plotRight,
      y2: y,
      class: "q10-grid"
    }));
    svg.append(svgElement("text", {
      x: plotLeft - 9,
      y: y + 4,
      "text-anchor": "end",
      class: "q10-tick"
    }, `${percentage}%`));
  }

  const xTickCount = 4;
  for (let index = 0; index <= xTickCount; index += 1) {
    const distance = (xMaximum * index) / xTickCount;
    const x = xFor(distance);
    svg.append(svgElement("line", {
      x1: x,
      y1: plotTop,
      x2: x,
      y2: plotBottom,
      class: "q10-grid"
    }));
    svg.append(svgElement("text", {
      x,
      y: plotBottom + 18,
      "text-anchor": "middle",
      class: "q10-tick"
    }, formatDecimal(distance)));
  }

  svg.append(svgElement("line", {
    x1: plotLeft,
    y1: plotBottom,
    x2: plotRight,
    y2: plotBottom,
    class: "q10-axis"
  }));
  svg.append(svgElement("line", {
    x1: plotLeft,
    y1: plotTop,
    x2: plotLeft,
    y2: plotBottom,
    class: "q10-axis"
  }));

  const areaPath = [`M ${plotLeft} ${plotBottom}`];
  const linePath = [`M ${plotLeft} ${plotBottom}`];
  let previousY = plotBottom;
  for (const point of result.distribution) {
    const x = xFor(point.distance);
    const y = yFor(point.percentage);
    areaPath.push(`L ${x} ${previousY}`, `L ${x} ${y}`);
    linePath.push(`L ${x} ${previousY}`, `L ${x} ${y}`);
    previousY = y;
  }
  areaPath.push(`L ${plotRight} ${previousY}`, `L ${plotRight} ${plotBottom}`, "Z");
  linePath.push(`L ${plotRight} ${previousY}`);
  svg.append(svgElement("path", {
    d: areaPath.join(" "),
    class: "q10-area"
  }));
  svg.append(svgElement("path", {
    d: linePath.join(" "),
    class: "q10-ecdf"
  }));

  const medianX = xFor(result.medianDistance);
  svg.append(svgElement("line", {
    x1: medianX,
    y1: plotTop,
    x2: medianX,
    y2: plotBottom,
    class: "q10-reference"
  }));
  svg.append(svgElement("line", {
    x1: plotLeft,
    y1: yFor(50),
    x2: plotRight,
    y2: yFor(50),
    class: "q10-reference"
  }));
  svg.append(svgElement("text", {
    x: Math.min(plotRight - 4, medianX + 6),
    y: plotTop + 14,
    "text-anchor": medianX > plotRight - 120 ? "end" : "start",
    class: "q10-median-label"
  }, `Median ${formatDecimal(result.medianDistance)} mi`));

  for (const point of result.distribution) {
    const tooltip = `${formatDecimal(point.distance)} miles · ${point.cumulativeCount.toLocaleString("en-US")} of ${result.distanceCount.toLocaleString("en-US")} sales · ${formatDecimal(point.percentage)}% cumulative`;
    const circle = svgElement("circle", {
      cx: xFor(point.distance),
      cy: yFor(point.percentage),
      r: 2.6,
      class: "q10-point",
      "aria-label": tooltip,
      "data-chart-tooltip": tooltip
    });
    svg.append(circle);
  }

  svg.append(svgElement("text", {
    x: (plotLeft + plotRight) / 2,
    y: height - 7,
    "text-anchor": "middle",
    class: "q10-axis-label"
  }, "Distance to campus (miles)"));
  svg.append(svgElement("text", {
    x: 15,
    y: (plotTop + plotBottom) / 2,
    transform: `rotate(-90 15 ${(plotTop + plotBottom) / 2})`,
    "text-anchor": "middle",
    class: "q10-axis-label"
  }, "Cumulative qualifying sales (%)"));
  target.append(svg);
  target.append(makeElement(
    "p",
    "chart-footnote",
    "The median is the midpoint of qualifying sales with valid distances. The step line shows the cumulative share at or below each distance; gold dashed lines mark the median and 50% level. Hover over a point for cumulative counts."
  ));
}

function initializeQ10(rows, campuses) {
  const campusSelect = document.querySelector("#q10-campus");
  const budgetInput = document.querySelector("#q10-budget");
  const bedroomSelect = document.querySelector("#q10-bedrooms");
  const sortedCampuses = [...campuses].sort((left, right) => left.name.localeCompare(right.name));
  const bedroomCounts = [...new Set(rows.map(getBedroomCount).filter((value) => value !== null))]
    .sort((left, right) => left - right);

  for (const campus of sortedCampuses) {
    const option = makeElement("option", "", campus.name);
    option.value = campus.name;
    campusSelect.append(option);
  }
  for (const count of bedroomCounts) {
    const option = makeElement(
      "option",
      "",
      `${count} ${count === 1 ? "bedroom" : "bedrooms"}`
    );
    option.value = String(count);
    bedroomSelect.append(option);
  }

  const defaultCampus = "University of Illinois Urbana-Champaign";
  if (!sortedCampuses.some((campus) => campus.name === defaultCampus)) {
    throw new Error("The dataset has no University of Illinois Urbana-Champaign campus for the Q10 default.");
  }
  if (!bedroomCounts.includes(3)) {
    throw new Error("The dataset has no rows reporting at least 3 bedrooms for the Q10 default.");
  }
  campusSelect.value = defaultCampus;
  bedroomSelect.value = "3";

  const update = () => {
    const campus = campusSelect.value;
    const budgetText = budgetInput.value.trim();
    const budget = Number(budgetText);
    const minimumBedrooms = Number(bedroomSelect.value);
    if (!campus || !sortedCampuses.some((item) => item.name === campus)) {
      throw new Error("The selected Q10 campus area is invalid.");
    }
    if (!budgetText || !Number.isFinite(budget)) {
      const message = "Enter a valid maximum budget to calculate Q10.";
      document.querySelector("#q10-answer").textContent = message;
      document.querySelector("#q10-median-metric").textContent = "N/A";
      document.querySelector("#q10-sales-metric").textContent = "N/A";
      document.querySelector("#q10-distance-count").textContent = "";
      appendChartHeading(document.querySelector("#q10-chart"), "Cumulative distribution of distance to campus");
      document.querySelector("#q10-chart").append(makeElement("p", "q10-empty-note", message));
      return;
    }
    if (!bedroomCounts.includes(minimumBedrooms)) {
      throw new Error("The selected Q10 minimum bedroom count is invalid.");
    }

    const result = calculateQ10(rows, campus, budget, minimumBedrooms);
    renderQ10Metrics(result);
    if (result.qualifyingSales === 0) {
      document.querySelector("#q10-answer").textContent =
        `No sales in ${campus} meet the maximum budget of ${formatQ10Budget(budget)} and at least ${minimumBedrooms} ${minimumBedrooms === 1 ? "bedroom" : "bedrooms"} using valid prices.`;
    } else if (result.distanceCount === 0) {
      document.querySelector("#q10-answer").textContent =
        `${result.qualifyingSales.toLocaleString("en-US")} qualifying ${result.qualifyingSales === 1 ? "sale" : "sales"} in ${campus} meet the selected budget and bedroom conditions, but 0 valid distances were available, so the median is unavailable.`;
    } else {
      const distanceCountText = result.distanceCount === result.qualifyingSales
        ? ""
        : ` ${result.distanceCount.toLocaleString("en-US")} valid distances were used for the median.`;
      document.querySelector("#q10-answer").textContent =
        `At a maximum budget of ${formatQ10Budget(budget)} and at least ${minimumBedrooms} ${minimumBedrooms === 1 ? "bedroom" : "bedrooms"}, the median distance in ${campus} is ${formatDecimal(result.medianDistance)} miles across ${result.qualifyingSales.toLocaleString("en-US")} qualifying ${result.qualifyingSales === 1 ? "sale" : "sales"}.${distanceCountText}`;
    }
    renderQ10Chart(document.querySelector("#q10-chart"), campus, budget, minimumBedrooms, result);
  };

  campusSelect.addEventListener("change", update);
  budgetInput.addEventListener("input", update);
  bedroomSelect.addEventListener("change", update);
  update();
}

function assignP1Ranks(rows, metricKey, rankKey) {
  const ordered = [...rows].sort((left, right) => (
    left[metricKey] - right[metricKey] || left.name.localeCompare(right.name)
  ));
  let rank = 0;
  let previousMetric = null;
  for (const [index, row] of ordered.entries()) {
    if (previousMetric === null || !isSameMetric(row[metricKey], previousMetric)) {
      rank = index + 1;
    }
    row[rankKey] = rank;
    previousMetric = row[metricKey];
  }
}

function calculateP1(rows, q5Campuses) {
  const byCampus = new Map(q5Campuses.map((campus) => [
    campus.name,
    { totalSales: 0, days: [] }
  ]));

  for (const sale of rows) {
    const price = salePrice(sale);
    if (!isValidPrice(price)) continue;
    const campus = sale.university.trim();
    const summary = byCampus.get(campus);
    if (!summary) {
      throw new Error(`Unknown campus area on listing ${sale.listing_id}.`);
    }
    summary.totalSales += 1;
    const days = daysOnMarket(sale);
    if (days !== null) summary.days.push(days);
  }

  const summaries = q5Campuses.map((campus) => {
    const sample = byCampus.get(campus.name);
    if (!sample || sample.totalSales === 0 || sample.days.length === 0) {
      throw new Error(`The P1 comparison has no computable days on market for ${campus.name}.`);
    }
    const missingCount = sample.totalSales - sample.days.length;
    const correctMedian = median(sample.days);
    if (
      campus.daysCount !== sample.days.length ||
      campus.daysMedian === null ||
      !isSameMetric(correctMedian, campus.daysMedian)
    ) {
      throw new Error(`The P1 correct median does not match Q5 for ${campus.name}.`);
    }
    const incorrectMedian = median([
      ...sample.days,
      ...Array(missingCount).fill(0)
    ]);
    const reductionDays = correctMedian - incorrectMedian;
    return {
      name: campus.name,
      totalSales: sample.totalSales,
      computedCount: sample.days.length,
      missingCount,
      missingPercentage: (missingCount / sample.totalSales) * 100,
      genuineZeroCount: sample.days.filter((days) => days === 0).length,
      correctMedian,
      incorrectMedian,
      reductionDays,
      reductionPercentage: correctMedian > 0
        ? (reductionDays / correctMedian) * 100
        : null
    };
  });

  assignP1Ranks(summaries, "correctMedian", "correctRank");
  assignP1Ranks(summaries, "incorrectMedian", "incorrectRank");
  return summaries;
}

function buildP1Discussion(rows) {
  const iowa = rows.find((row) => row.name === "The University of Iowa");
  if (!iowa) {
    throw new Error("The P1 discussion requires University of Iowa results.");
  }
  const numberWords = [
    "zero", "one", "two", "three", "four", "five",
    "six", "seven", "eight", "nine", "ten", "eleven"
  ];
  const ordinalWords = [
    "", "first", "second", "third", "fourth", "fifth",
    "sixth", "seventh", "eighth", "ninth", "tenth", "eleventh"
  ];
  const slowestPosition = rows.length - iowa.correctRank + 1;
  const slowestOrdinal = ordinalWords[slowestPosition] ?? `${slowestPosition}th`;
  const campusCount = numberWords[rows.length] ?? rows.length.toLocaleString("en-US");
  const correctTieCount = rows.filter(
    (row) => isSameMetric(row.correctMedian, iowa.correctMedian)
  ).length;
  const incorrectTieCount = rows.filter(
    (row) => isSameMetric(row.incorrectMedian, iowa.incorrectMedian)
  ).length;
  const slowestDescription = correctTieCount > 1
    ? `tied for the ${slowestOrdinal} slowest`
    : `the ${slowestOrdinal} slowest`;
  const fastestDescription = incorrectTieCount > 1
    ? "a tie for the fastest"
    : "the fastest";
  const formatDiscussionDays = (days) => formatDecimal(days).replace(/\.0$/, "");

  return [
    "When comparing housing markets, knowing how quickly homes sell can be just as useful as knowing how much they cost. A buyer looking at a market where homes typically sell within a week might feel more pressure to make an offer than someone looking in a market where homes take nearly a month to sell. However, these comparisons depend on how much we actually know about each sale.",
    `The University of Iowa is a particularly interesting example. About ${formatPercent(iowa.missingPercentage)} of its recorded sales are missing the information needed to calculate days on market. If we were to treat these missing values as zero, the median would fall from ${formatDiscussionDays(iowa.correctMedian)} days to just ${formatDiscussionDays(iowa.incorrectMedian)} days. Iowa would go from having ${slowestDescription} housing market among the ${campusCount} campus areas to having ${fastestDescription}. Nothing about the housing market itself has changed, but a buyer looking at these numbers could come away with a completely different impression of how competitive it is.`,
    "Throughout this website, I have excluded sales with missing dates when calculating days on market, while retaining properties that genuinely went under contract on the day they were listed. There is still a limitation to this approach. The dataset documentation notes that properties without listing records are more likely to include new construction and off-market sales. This means that the homes we exclude may be quite different from those we retain. While excluding missing values avoids making assumptions about how quickly these properties sold, the resulting median should be understood as a measure of market activity among homes with recorded listing histories, rather than the entire housing market."
  ];
}

function renderP1Table(table, rows, sortState, largestReduction) {
  const ordered = [...rows].sort((left, right) => {
    let comparison;
    if (sortState.key === "campus") {
      comparison = left.name.localeCompare(right.name);
    } else {
      comparison = left[sortState.key] - right[sortState.key];
    }
    return comparison
      ? comparison * (sortState.direction === "asc" ? 1 : -1)
      : left.name.localeCompare(right.name);
  });

  const body = table.querySelector("tbody");
  body.replaceChildren();
  for (const summary of ordered) {
    const row = makeElement("tr", "");
    if (isSameMetric(summary.reductionDays, largestReduction)) {
      row.classList.add("p1-table-winner");
    }
    const campusCell = makeElement("th", "", summary.name);
    campusCell.scope = "row";
    row.append(campusCell);
    row.append(makeElement("td", "", summary.totalSales.toLocaleString("en-US")));

    const missingCell = makeElement("td");
    missingCell.append(
      makeElement("span", "p1-cell-primary", formatPercent(summary.missingPercentage)),
      makeElement(
        "span",
        "p1-cell-secondary",
        `${summary.missingCount.toLocaleString("en-US")} missing`
      )
    );
    row.append(missingCell);

    for (const approach of [
      { median: summary.correctMedian, count: summary.computedCount, rank: summary.correctRank, label: "with DOM" },
      { median: summary.incorrectMedian, count: summary.totalSales, rank: summary.incorrectRank, label: "in sample" }
    ]) {
      const medianCell = makeElement("td");
      medianCell.append(
        makeElement("span", "p1-cell-primary", `${formatDecimal(approach.median)} days`),
        makeElement(
          "span",
          "p1-cell-secondary",
          `n = ${approach.count.toLocaleString("en-US")} · Rank ${approach.rank}`
        )
      );
      row.append(medianCell);
    }
    const reductionCell = makeElement("td");
    reductionCell.append(
      makeElement("span", "p1-cell-primary", `${formatDecimal(summary.reductionDays)} days`),
      makeElement(
        "span",
        "p1-cell-secondary",
        summary.reductionPercentage === null
          ? "N/A"
          : `${formatPercent(summary.reductionPercentage)} ${summary.reductionDays < 0 ? "increase" : "reduction"}`
      )
    );
    row.append(reductionCell);
    body.append(row);
  }

  for (const header of table.querySelectorAll("thead th[data-sort-key]")) {
    const isSorted = header.dataset.sortKey === sortState.key;
    header.setAttribute(
      "aria-sort",
      isSorted ? (sortState.direction === "asc" ? "ascending" : "descending") : "none"
    );
  }
}

function initializeP1(rows, q5Campuses) {
  const summaries = calculateP1(rows, q5Campuses);
  const largestReduction = Math.max(...summaries.map((summary) => summary.reductionDays));
  const discussion = document.querySelector("#p1-discussion");
  discussion.replaceChildren(
    ...buildP1Discussion(summaries).map((text) => makeElement("p", "", text))
  );

  const table = document.querySelector("#p1-table");
  const sortState = { key: "reductionDays", direction: "desc" };
  const render = () => renderP1Table(table, summaries, sortState, largestReduction);
  table.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-sort-key]");
    if (!button) return;
    const key = button.dataset.sortKey;
    if (sortState.key === key) {
      sortState.direction = sortState.direction === "asc" ? "desc" : "asc";
    } else {
      sortState.key = key;
      sortState.direction = "asc";
    }
    render();
  });
  render();
}

function summarizeMarketExplorerCampuses(rows, campusNames) {
  const rowsByCampus = new Map(campusNames.map((name) => [name, []]));
  for (const row of rows) {
    rowsByCampus.get(row.university.trim()).push(row);
  }

  return campusNames.map((name) => {
    const campusRows = rowsByCampus.get(name);
    const prices = campusRows.map(salePrice);
    const days = campusRows
      .map(daysOnMarket)
      .filter((value) => value !== null);
    const distances = campusRows
      .map(marketExplorerDistance)
      .filter((value) => value !== null);
    return {
      name,
      sales: campusRows.length,
      medianSalePrice: prices.length ? median(prices) : null,
      medianDaysOnMarket: days.length ? median(days) : null,
      medianDistanceToCampus: distances.length ? median(distances) : null,
      daysCount: days.length,
      distanceCount: distances.length
    };
  });
}

function renderMarketExplorerChart(target, summaries) {
  const chartRows = summaries
    .filter((summary) => summary.medianSalePrice !== null)
    .sort((left, right) => left.medianSalePrice - right.medianSalePrice || left.name.localeCompare(right.name));
  if (chartRows.length === 0) {
    appendChartHeading(target, "Median sale price by campus area", "Current filtered sample");
    target.append(makeElement("p", "market-chart-empty", "No campus areas have sales to chart for these filters."));
    return;
  }

  const maxValue = Math.max(...chartRows.map((summary) => summary.medianSalePrice));
  renderBars(target, {
    title: "Median sale price by campus area",
    subtitle: "Hover or focus a bar to see its median and sales count.",
    axisTitle: "Median sale price (USD)",
    rows: chartRows.map((summary) => ({
      label: summary.name,
      medianSalePrice: summary.medianSalePrice,
      count: summary.sales
    })),
    maxValue,
    series: [{
      key: "medianSalePrice",
      label: "Median sale price",
      format: formatCurrency
    }],
    formatAxis: formatCompactCurrency
  });
}

function renderMarketExplorerTable(table, summaries, sortState) {
  const ordered = [...summaries].sort((left, right) => {
    const leftValue = left[sortState.key];
    const rightValue = right[sortState.key];
    if (leftValue === null && rightValue !== null) return 1;
    if (rightValue === null && leftValue !== null) return -1;
    if (leftValue === null && rightValue === null) return left.name.localeCompare(right.name);
    const comparison = sortState.key === "name"
      ? leftValue.localeCompare(rightValue)
      : leftValue - rightValue;
    return comparison
      ? comparison * (sortState.direction === "asc" ? 1 : -1)
      : left.name.localeCompare(right.name);
  });

  const body = table.querySelector("tbody");
  body.replaceChildren();
  for (const summary of ordered) {
    const row = makeElement("tr", "");
    const campusCell = makeElement("th", "", summary.name);
    campusCell.scope = "row";
    row.append(campusCell);
    const salesCell = makeElement("td", "market-cell-primary", summary.sales.toLocaleString("en-US"));
    salesCell.dataset.label = "Sales";
    row.append(salesCell);
    const priceCell = makeElement(
      "td",
      "market-cell-primary",
      summary.medianSalePrice === null ? "N/A" : formatCurrency(summary.medianSalePrice)
    );
    priceCell.dataset.label = "Median sale price";
    row.append(priceCell);

    const daysCell = makeElement("td");
    daysCell.dataset.label = "Median days on market";
    daysCell.append(makeElement(
      "span",
      "market-cell-primary",
      summary.medianDaysOnMarket === null ? "N/A" : `${formatDecimal(summary.medianDaysOnMarket)} days`
    ));
    if (summary.medianDaysOnMarket !== null) {
      daysCell.append(makeElement(
        "span",
        "market-cell-secondary",
        `n = ${summary.daysCount.toLocaleString("en-US")}`
      ));
    }
    row.append(daysCell);

    const distanceCell = makeElement("td");
    distanceCell.dataset.label = "Median distance to campus";
    distanceCell.append(makeElement(
      "span",
      "market-cell-primary",
      summary.medianDistanceToCampus === null
        ? "N/A"
        : `${formatDecimal(summary.medianDistanceToCampus)} mi`
    ));
    if (summary.medianDistanceToCampus !== null) {
      distanceCell.append(makeElement(
        "span",
        "market-cell-secondary",
        `n = ${summary.distanceCount.toLocaleString("en-US")}`
      ));
    }
    row.append(distanceCell);
    body.append(row);
  }

  for (const header of table.querySelectorAll("thead th[data-sort-key]")) {
    const sorted = header.dataset.sortKey === sortState.key;
    header.setAttribute(
      "aria-sort",
      sorted ? (sortState.direction === "asc" ? "ascending" : "descending") : "none"
    );
  }
}

function renderMarketExplorerComparison(target, summaries, firstCampus, secondCampus) {
  const summariesByCampus = new Map(
    summaries.map((campusSummary) => [campusSummary.name, campusSummary])
  );
  const campuses = [firstCampus, secondCampus].map((name) => summariesByCampus.get(name));
  const metrics = [
    { key: "medianSalePrice", label: "Median sale price", format: formatCurrency },
    {
      key: "sales",
      label: "Sales",
      format: (value) => value.toLocaleString("en-US")
    },
    {
      key: "medianDaysOnMarket",
      label: "Median days on market",
      format: (value) => `${formatDecimal(value)} days`
    },
    {
      key: "medianDistanceToCampus",
      label: "Median distance to campus",
      format: (value) => `${formatDecimal(value)} mi`
    }
  ];

  target.replaceChildren();
  for (const metric of metrics) {
    const values = campuses.map((campusSummary) => campusSummary[metric.key]);
    const scaleMin = Math.min(0, ...values.filter((value) => value !== null));
    const scaleMax = Math.max(0, ...values.filter((value) => value !== null));
    const scaleSpan = scaleMax - scaleMin;
    const zeroPosition = scaleSpan === 0 ? 0 : (-scaleMin / scaleSpan) * 100;
    const card = makeElement("article", "market-comparison-metric");
    card.append(makeElement("h4", "", metric.label));

    campuses.forEach((campusSummary, index) => {
      const value = values[index];
      const series = makeElement(
        "div",
        `market-comparison-series ${index === 0 ? "market-comparison-first" : "market-comparison-second"}`
      );
      const heading = makeElement("div", "market-comparison-series-heading");
      heading.append(makeElement("span", "", index === 0 ? "First campus" : "Second campus"));
      heading.append(makeElement(
        "strong",
        "",
        value === null ? "N/A" : metric.format(value)
      ));
      series.append(heading);

      const track = makeElement("div", "market-comparison-track");
      track.setAttribute("aria-hidden", "true");
      track.style.setProperty("--market-comparison-zero", `${zeroPosition}%`);
      const fill = makeElement("span", "market-comparison-fill");
      const barStart = value === null || scaleSpan === 0
        ? zeroPosition
        : ((Math.min(value, 0) - scaleMin) / scaleSpan) * 100;
      const barWidth = value === null || scaleSpan === 0
        ? 0
        : (Math.abs(value) / scaleSpan) * 100;
      fill.style.left = `${barStart}%`;
      fill.style.width = `${barWidth}%`;
      track.append(fill);
      series.append(track);
      card.append(series);
    });

    target.append(card);
  }
}

function initializeMarketExplorer(rows) {
  const validPriceRows = rows.filter((row) => isValidPrice(salePrice(row)));
  const campusNames = [...new Set(rows.map((row) => row.university.trim()))]
    .sort((left, right) => left.localeCompare(right));
  const saleYears = [...new Set(rows.map(marketExplorerSaleYear).filter((year) => year !== null))]
    .sort((left, right) => left - right);
  const bedroomCounts = [...new Set(rows
    .map((row) => String(row.beds ?? "").trim())
    .filter((value) => value !== "")
    .map(Number)
    .filter(Number.isInteger))]
    .sort((left, right) => left - right);
  const distances = validPriceRows
    .map(marketExplorerDistance)
    .filter((distance) => distance !== null);
  const distanceBounds = distances.length
    ? { min: Math.min(...distances), max: Math.max(...distances) }
    : { min: 0, max: 0 };
  const filterState = {
    campusArea: null,
    saleYear: null,
    bedroomCount: null,
    minSalePrice: MIN_VALID_PRICE,
    maxSalePrice: MAX_VALID_PRICE,
    minDistance: distanceBounds.min,
    maxDistance: distanceBounds.max,
    distanceBounds,
    garage: "any"
  };
  const comparisonDefaults = {
    firstCampus: "University of Illinois Urbana-Champaign",
    secondCampus: "University of Michigan"
  };
  const comparisonState = { ...comparisonDefaults };

  const campusSelect = document.querySelector("#market-campus");
  const comparisonASelect = document.querySelector("#market-comparison-a");
  const comparisonBSelect = document.querySelector("#market-comparison-b");
  const comparisonResults = document.querySelector("#market-comparison-results");
  const yearSelect = document.querySelector("#market-year");
  const bedroomSelect = document.querySelector("#market-bedroom");
  const garageSelect = document.querySelector("#market-garage");
  const minPriceInput = document.querySelector("#market-min-price");
  const maxPriceInput = document.querySelector("#market-max-price");
  const minDistanceInput = document.querySelector("#market-min-distance");
  const maxDistanceInput = document.querySelector("#market-max-distance");
  const minDistanceSlider = document.querySelector("#market-min-distance-slider");
  const maxDistanceSlider = document.querySelector("#market-max-distance-slider");
  const distanceSelection = document.querySelector("#market-distance-selection");
  const distanceLimits = document.querySelector("#market-distance-limits");
  const filterError = document.querySelector("#market-filter-error");
  const emptyState = document.querySelector("#market-empty-state");
  const summary = document.querySelector("#market-summary");
  const chart = document.querySelector("#market-chart");
  const table = document.querySelector("#market-results-table");
  const mapContainer = document.querySelector("#market-map");
  const mapSelection = document.querySelector("#market-map-selection");
  const mapStatus = document.querySelector("#market-map-status");
  const linkStatus = document.querySelector("#market-link-status");
  const sortState = { key: "name", direction: "asc" };
  let currentCampusSummaries = [];
  let displayedCampusSummaries = [];
  let marketMap = null;
  let mapInitialized = false;
  const markersByCampus = new Map();
  const locations = calculateMarketExplorerLocations(rows, campusNames);

  for (const campus of campusNames) {
    const option = makeElement("option", "", campus);
    option.value = campus;
    campusSelect.append(option);
    for (const select of [comparisonASelect, comparisonBSelect]) {
      const comparisonOption = makeElement("option", "", campus);
      comparisonOption.value = campus;
      select.append(comparisonOption);
    }
  }
  for (const year of saleYears) {
    const option = makeElement("option", "", String(year));
    option.value = String(year);
    yearSelect.append(option);
  }
  for (const bedroomCount of bedroomCounts) {
    const option = makeElement("option", "", String(bedroomCount));
    option.value = String(bedroomCount);
    bedroomSelect.append(option);
  }

  minPriceInput.value = String(MIN_VALID_PRICE);
  maxPriceInput.value = String(MAX_VALID_PRICE);
  for (const input of [minDistanceInput, minDistanceSlider]) {
    input.min = String(distanceBounds.min);
    input.max = String(distanceBounds.max);
  }
  for (const input of [maxDistanceInput, maxDistanceSlider]) {
    input.min = String(distanceBounds.min);
    input.max = String(distanceBounds.max);
  }
  minDistanceInput.value = formatDecimal(distanceBounds.min);
  maxDistanceInput.value = formatDecimal(distanceBounds.max);
  minDistanceSlider.value = String(distanceBounds.min);
  maxDistanceSlider.value = String(distanceBounds.max);
  minDistanceSlider.disabled = distances.length === 0;
  maxDistanceSlider.disabled = distances.length === 0;
  minDistanceInput.disabled = distances.length === 0;
  maxDistanceInput.disabled = distances.length === 0;
  distanceLimits.textContent = distances.length
    ? `Available range: ${formatDecimal(distanceBounds.min)}–${formatDecimal(distanceBounds.max)} miles; slider steps are 0.1 mile.`
    : "No valid campus distances are available in the valid-price sample.";

  function readFiniteQueryNumber(parameters, key, defaultValue) {
    const raw = parameters.get(key);
    if (raw === null || raw.trim() === "") return defaultValue;
    const value = Number(raw);
    return Number.isFinite(value) ? value : defaultValue;
  }

  function isValidDistanceParameter(value) {
    return Number.isFinite(value) &&
      value >= distanceBounds.min &&
      value <= distanceBounds.max &&
      Math.abs((value * 10) - Math.round(value * 10)) < 1e-8;
  }

  function restoreFiltersFromUrl() {
    const parameters = new URLSearchParams(window.location.search);
    const campus = parameters.get("me-campus");
    const year = Number(parameters.get("me-year"));
    const bedrooms = Number(parameters.get("me-bedrooms"));
    const garage = parameters.get("me-garage");
    const comparisonA = parameters.get("me-compare-a");
    const comparisonB = parameters.get("me-compare-b");
    filterState.campusArea = campusNames.includes(campus) ? campus : null;
    filterState.saleYear = saleYears.includes(year) ? year : null;
    filterState.bedroomCount = bedroomCounts.includes(bedrooms) ? bedrooms : null;
    filterState.garage = ["any", "yes", "no", "unknown"].includes(garage) ? garage : "any";
    comparisonState.firstCampus = campusNames.includes(comparisonA)
      ? comparisonA
      : comparisonDefaults.firstCampus;
    comparisonState.secondCampus = campusNames.includes(comparisonB)
      ? comparisonB
      : comparisonDefaults.secondCampus;

    filterState.minSalePrice = readFiniteQueryNumber(
      parameters,
      "me-min-price",
      MIN_VALID_PRICE
    );
    filterState.maxSalePrice = readFiniteQueryNumber(
      parameters,
      "me-max-price",
      MAX_VALID_PRICE
    );
    if (filterState.minSalePrice > filterState.maxSalePrice) {
      filterState.minSalePrice = MIN_VALID_PRICE;
      filterState.maxSalePrice = MAX_VALID_PRICE;
    }

    const minDistance = readFiniteQueryNumber(
      parameters,
      "me-min-distance",
      distanceBounds.min
    );
    const maxDistance = readFiniteQueryNumber(
      parameters,
      "me-max-distance",
      distanceBounds.max
    );
    filterState.minDistance = isValidDistanceParameter(minDistance)
      ? minDistance
      : distanceBounds.min;
    filterState.maxDistance = isValidDistanceParameter(maxDistance)
      ? maxDistance
      : distanceBounds.max;
    if (filterState.minDistance > filterState.maxDistance) {
      filterState.minDistance = distanceBounds.min;
      filterState.maxDistance = distanceBounds.max;
    }

    campusSelect.value = filterState.campusArea ?? "all";
    comparisonASelect.value = comparisonState.firstCampus;
    comparisonBSelect.value = comparisonState.secondCampus;
    yearSelect.value = filterState.saleYear === null ? "all" : String(filterState.saleYear);
    bedroomSelect.value = filterState.bedroomCount === null
      ? "any"
      : String(filterState.bedroomCount);
    garageSelect.value = filterState.garage;
    minPriceInput.value = String(filterState.minSalePrice);
    maxPriceInput.value = String(filterState.maxSalePrice);
    minDistanceInput.value = formatDecimal(filterState.minDistance);
    maxDistanceInput.value = formatDecimal(filterState.maxDistance);
    minDistanceSlider.value = String(filterState.minDistance);
    maxDistanceSlider.value = String(filterState.maxDistance);
  }

  restoreFiltersFromUrl();

  function updateDistanceSelection() {
    const range = distanceBounds.max - distanceBounds.min;
    const left = range === 0 ? 0 : ((filterState.minDistance - distanceBounds.min) / range) * 100;
    const right = range === 0 ? 100 : ((filterState.maxDistance - distanceBounds.min) / range) * 100;
    distanceSelection.style.left = `${left}%`;
    distanceSelection.style.width = `${Math.max(0, right - left)}%`;
  }

  function showFilterError(message) {
    filterError.textContent = message;
    filterError.hidden = !message;
  }

  function readPriceInputs() {
    const minText = minPriceInput.value.trim();
    const maxText = maxPriceInput.value.trim();
    const min = Number(minText);
    const max = Number(maxText);
    if (!minText || !maxText || !Number.isFinite(min) || !Number.isFinite(max)) {
      showFilterError("Enter numeric minimum and maximum sale prices.");
      return false;
    }
    if (min > max) {
      showFilterError("Minimum sale price must not exceed maximum sale price.");
      return false;
    }
    filterState.minSalePrice = min;
    filterState.maxSalePrice = max;
    return true;
  }

  function readDistanceInputs() {
    const minText = minDistanceInput.value.trim();
    const maxText = maxDistanceInput.value.trim();
    const min = Number(minText);
    const max = Number(maxText);
    if (!minText || !maxText || !Number.isFinite(min) || !Number.isFinite(max)) {
      showFilterError("Enter numeric minimum and maximum campus distances.");
      return false;
    }
    if (minDistanceInput.validity.stepMismatch || maxDistanceInput.validity.stepMismatch) {
      showFilterError("Campus distance values must use 0.1-mile increments.");
      return false;
    }
    if (min < distanceBounds.min || max > distanceBounds.max || min > max) {
      showFilterError(`Choose a distance range from ${formatDecimal(distanceBounds.min)} to ${formatDecimal(distanceBounds.max)} miles with the minimum no greater than the maximum.`);
      return false;
    }
    filterState.minDistance = min;
    filterState.maxDistance = max;
    minDistanceSlider.value = String(min);
    maxDistanceSlider.value = String(max);
    updateDistanceSelection();
    return true;
  }

  function readSelects() {
    filterState.campusArea = campusSelect.value === "all" ? null : campusSelect.value;
    filterState.saleYear = yearSelect.value === "all" ? null : Number(yearSelect.value);
    filterState.bedroomCount = bedroomSelect.value === "any" ? null : Number(bedroomSelect.value);
    filterState.garage = garageSelect.value;
  }

  function updateMarketExplorerUrl() {
    const url = new URL(window.location.href);
    for (const key of MARKET_EXPLORER_PARAM_KEYS) url.searchParams.delete(key);
    if (filterState.campusArea !== null) url.searchParams.set("me-campus", filterState.campusArea);
    if (filterState.saleYear !== null) url.searchParams.set("me-year", String(filterState.saleYear));
    if (filterState.bedroomCount !== null) {
      url.searchParams.set("me-bedrooms", String(filterState.bedroomCount));
    }
    if (filterState.minSalePrice !== MIN_VALID_PRICE) {
      url.searchParams.set("me-min-price", String(filterState.minSalePrice));
    }
    if (filterState.maxSalePrice !== MAX_VALID_PRICE) {
      url.searchParams.set("me-max-price", String(filterState.maxSalePrice));
    }
    if (filterState.minDistance !== distanceBounds.min) {
      url.searchParams.set("me-min-distance", String(Number(filterState.minDistance.toFixed(1))));
    }
    if (filterState.maxDistance !== distanceBounds.max) {
      url.searchParams.set("me-max-distance", String(Number(filterState.maxDistance.toFixed(1))));
    }
    if (filterState.garage !== "any") url.searchParams.set("me-garage", filterState.garage);
    if (comparisonState.firstCampus !== comparisonDefaults.firstCampus) {
      url.searchParams.set("me-compare-a", comparisonState.firstCampus);
    }
    if (comparisonState.secondCampus !== comparisonDefaults.secondCampus) {
      url.searchParams.set("me-compare-b", comparisonState.secondCampus);
    }
    window.history.replaceState(
      window.history.state,
      "",
      `${url.pathname}${url.search}${url.hash}`
    );
  }

  function makeMarketTooltip(summaryForCampus) {
    const tooltip = makeElement("div", "market-map-tooltip");
    tooltip.append(makeElement("strong", "", summaryForCampus.name));
    tooltip.append(makeElement(
      "span",
      "",
      `Matching sales: ${summaryForCampus.sales.toLocaleString("en-US")}`
    ));
    tooltip.append(makeElement(
      "span",
      "",
      `Median sale price: ${summaryForCampus.medianSalePrice === null
        ? "N/A"
        : formatCurrency(summaryForCampus.medianSalePrice)}`
    ));
    return tooltip;
  }

  function updateMarketMap() {
    if (!marketMap) return;
    const summariesByCampus = new Map(
      currentCampusSummaries.map((summaryForCampus) => [summaryForCampus.name, summaryForCampus])
    );
    for (const [name, marker] of markersByCampus) {
      const summaryForCampus = summariesByCampus.get(name) || {
        name,
        sales: 0,
        medianSalePrice: null
      };
      marker.setTooltipContent(makeMarketTooltip(summaryForCampus));
      const selected = filterState.campusArea === name;
      marker.setStyle({
        radius: selected ? 9 : 7,
        fillOpacity: 0.92,
        weight: selected ? 3 : 2
      });

      const element = marker.getElement();
      if (element) {
        element.classList.toggle("market-marker-selected", selected);
        const label = `${name}: ${summaryForCampus.sales.toLocaleString("en-US")} matching sales; median price ${
          summaryForCampus.medianSalePrice === null
            ? "not available"
            : formatCurrency(summaryForCampus.medianSalePrice)
        }.`;
        element.dataset.campus = name;
        element.setAttribute("role", "button");
        element.setAttribute("aria-label", label);
      }
    }
    if (filterState.campusArea === null) {
      mapSelection.hidden = true;
      mapSelection.textContent = "";
      return;
    }
    const summaryForCampus = summariesByCampus.get(filterState.campusArea) || {
      name: filterState.campusArea,
      sales: 0,
      medianSalePrice: null
    };
    mapSelection.textContent =
      `${summaryForCampus.name} · ${summaryForCampus.sales.toLocaleString("en-US")} matching sales · Median price ${
        summaryForCampus.medianSalePrice === null
          ? "N/A"
          : formatCurrency(summaryForCampus.medianSalePrice)
      }`;
    mapSelection.hidden = false;
  }

  function selectCampusFromMap(name) {
    campusSelect.value = name;
    refreshFromControls();
  }

  function initializeMarketMap() {
    if (mapInitialized) return;
    mapInitialized = true;
    const leaflet = globalThis.L;
    if (!leaflet) {
      mapContainer.classList.add("market-map-unavailable");
      mapContainer.textContent = "The interactive map is unavailable.";
      mapStatus.textContent = "Map library could not be loaded. Use the campus dropdown; other filters still work.";
      mapStatus.hidden = false;
      return;
    }

    try {
      marketMap = leaflet.map(mapContainer, {
        scrollWheelZoom: false,
        doubleClickZoom: false,
        minZoom: 3,
        maxZoom: 18
      });
      marketMap.setView([39.5, -98.35], 4);
      const tiles = leaflet.tileLayer(
        "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
        {
          maxZoom: 19,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        }
      );
      tiles.on("tileerror", () => {
        mapStatus.textContent = "Some map tiles could not be loaded; campus markers and filters remain available.";
        mapStatus.hidden = false;
      });
      tiles.addTo(marketMap);

      const bounds = [];
      for (const location of locations) {
        if (location.latitude === null || location.longitude === null) continue;
        const marker = leaflet.circleMarker(
          [location.latitude, location.longitude],
          { radius: 7, fillOpacity: 0.92, weight: 2 }
        );
        marker.bindTooltip(makeMarketTooltip({
          name: location.name,
          sales: 0,
          medianSalePrice: null
        }), { direction: "top", offset: [0, -8], opacity: 0.98 });
        marker.on("add", () => {
          const element = marker.getElement();
          if (!element) return;
          element.setAttribute("tabindex", "0");
          element.addEventListener("keydown", (event) => {
            if (event.key !== "Enter" && event.key !== " ") return;
            event.preventDefault();
            selectCampusFromMap(location.name);
            marker.openTooltip();
          });
        });
        marker.on("click", () => selectCampusFromMap(location.name));
        markersByCampus.set(location.name, marker);
        marker.addTo(marketMap);
        bounds.push([location.latitude, location.longitude]);
      }

      if (bounds.length) {
        marketMap.fitBounds(bounds, { padding: [24, 24], maxZoom: 5 });
      }
      const missingLocations = locations
        .filter((location) => location.latitude === null || location.longitude === null)
        .map((location) => location.name);
      if (missingLocations.length) {
        mapStatus.textContent = `No valid coordinates are available for: ${missingLocations.join(", ")}.`;
        mapStatus.hidden = false;
      }
      updateMarketMap();
    } catch (error) {
      console.error("Could not initialize the Market Explorer map.", error);
      marketMap = null;
      mapContainer.classList.add("market-map-unavailable");
      mapContainer.textContent = "The interactive map is unavailable.";
      mapStatus.textContent = "Map could not be initialized. Use the campus dropdown; other filters still work.";
      mapStatus.hidden = false;
    }
  }

  function render() {
    const selectedRows = filterMarketExplorerRows(rows, filterState);
    const comparisonRows = filterMarketExplorerRows(rows, {
      ...filterState,
      campusArea: null
    });
    const prices = selectedRows.map(salePrice);
    const days = selectedRows
      .map(daysOnMarket)
      .filter((value) => value !== null);
    const selectedDistances = selectedRows
      .map(marketExplorerDistance)
      .filter((value) => value !== null);
    currentCampusSummaries = summarizeMarketExplorerCampuses(selectedRows, campusNames);
    renderMarketExplorerComparison(
      comparisonResults,
      summarizeMarketExplorerCampuses(comparisonRows, campusNames),
      comparisonState.firstCampus,
      comparisonState.secondCampus
    );

    summary.querySelector("#market-median-price").textContent =
      prices.length ? formatCurrency(median(prices)) : "N/A";
    summary.querySelector("#market-sales-count").textContent =
      selectedRows.length.toLocaleString("en-US");
    summary.querySelector("#market-median-dom").textContent =
      days.length ? `${formatDecimal(median(days))} days` : "N/A";
    summary.querySelector("#market-dom-count").textContent =
      `${days.length.toLocaleString("en-US")} sales with both dates`;
    summary.querySelector("#market-median-distance").textContent =
      selectedDistances.length ? `${formatDecimal(median(selectedDistances))} mi` : "N/A";
    summary.querySelector("#market-distance-count").textContent =
      `${selectedDistances.length.toLocaleString("en-US")} sales with valid distances`;

    emptyState.hidden = selectedRows.length > 0;
    displayedCampusSummaries = filterState.campusArea === null
      ? currentCampusSummaries
      : currentCampusSummaries.filter(
        (campusSummary) => campusSummary.name === filterState.campusArea
      );
    renderMarketExplorerChart(chart, displayedCampusSummaries);
    renderMarketExplorerTable(table, displayedCampusSummaries, sortState);
    updateMarketMap();
    updateMarketExplorerUrl();
    linkStatus.textContent = "";
    linkStatus.hidden = true;
  }

  function refreshFromControls() {
    if (!readPriceInputs() || !readDistanceInputs()) return;
    readSelects();
    showFilterError("");
    render();
  }

  for (const select of [campusSelect, yearSelect, bedroomSelect, garageSelect]) {
    select.addEventListener("change", refreshFromControls);
  }
  comparisonASelect.addEventListener("change", () => {
    comparisonState.firstCampus = comparisonASelect.value;
    render();
  });
  comparisonBSelect.addEventListener("change", () => {
    comparisonState.secondCampus = comparisonBSelect.value;
    render();
  });
  for (const input of [minPriceInput, maxPriceInput]) {
    input.addEventListener("input", refreshFromControls);
  }
  for (const input of [minDistanceInput, maxDistanceInput]) {
    input.addEventListener("input", refreshFromControls);
  }

  function updateFromDistanceSlider(changedSlider) {
    let min = Number(minDistanceSlider.value);
    let max = Number(maxDistanceSlider.value);
    if (min > max) {
      if (changedSlider === minDistanceSlider) {
        max = min;
        maxDistanceSlider.value = String(max);
      } else {
        min = max;
        minDistanceSlider.value = String(min);
      }
    }
    minDistanceInput.value = formatDecimal(min);
    maxDistanceInput.value = formatDecimal(max);
    refreshFromControls();
  }
  minDistanceSlider.addEventListener("input", () => updateFromDistanceSlider(minDistanceSlider));
  maxDistanceSlider.addEventListener("input", () => updateFromDistanceSlider(maxDistanceSlider));

  document.querySelector("#market-reset").addEventListener("click", () => {
    campusSelect.value = "all";
    comparisonState.firstCampus = comparisonDefaults.firstCampus;
    comparisonState.secondCampus = comparisonDefaults.secondCampus;
    comparisonASelect.value = comparisonState.firstCampus;
    comparisonBSelect.value = comparisonState.secondCampus;
    yearSelect.value = "all";
    bedroomSelect.value = "any";
    garageSelect.value = "any";
    minPriceInput.value = String(MIN_VALID_PRICE);
    maxPriceInput.value = String(MAX_VALID_PRICE);
    minDistanceInput.value = formatDecimal(distanceBounds.min);
    maxDistanceInput.value = formatDecimal(distanceBounds.max);
    minDistanceSlider.value = String(distanceBounds.min);
    maxDistanceSlider.value = String(distanceBounds.max);
    filterState.campusArea = null;
    filterState.saleYear = null;
    filterState.bedroomCount = null;
    filterState.minSalePrice = MIN_VALID_PRICE;
    filterState.maxSalePrice = MAX_VALID_PRICE;
    filterState.minDistance = distanceBounds.min;
    filterState.maxDistance = distanceBounds.max;
    filterState.garage = "any";
    showFilterError("");
    updateDistanceSelection();
    render();
  });

  document.querySelector("#market-copy-link").addEventListener("click", async () => {
    if (!navigator.clipboard || typeof navigator.clipboard.writeText !== "function") {
      linkStatus.textContent = "Clipboard access is unavailable in this browser context.";
      linkStatus.hidden = false;
      return;
    }
    try {
      await navigator.clipboard.writeText(window.location.href);
      linkStatus.textContent = "Shareable link copied to clipboard.";
      linkStatus.hidden = false;
    } catch (error) {
      console.error("Could not copy the Market Explorer link.", error);
      linkStatus.textContent = "Could not copy the link. Check clipboard permissions and try again.";
      linkStatus.hidden = false;
    }
  });

  table.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-sort-key]");
    if (!button) return;
    const key = button.dataset.sortKey;
    if (sortState.key === key) {
      sortState.direction = sortState.direction === "asc" ? "desc" : "asc";
    } else {
      sortState.key = key;
      sortState.direction = "asc";
    }
    renderMarketExplorerTable(table, displayedCampusSummaries, sortState);
  });

  updateDistanceSelection();
  render();
  return () => {
    initializeMarketMap();
    if (marketMap) marketMap.invalidateSize({ pan: false });
    updateMarketMap();
  };
}

async function loadReport() {
  const status = document.querySelector("#status");
  const error = document.querySelector("#error");
  const report = document.querySelector("#report");

  try {
    const response = await fetch(DATA_URL);
    if (!response.ok) throw new Error(`Dataset request failed with HTTP ${response.status}.`);
    const rows = parseCSV(await response.text());
    const result = summarize(rows);
    if (result.cities.length !== 18 || result.campuses.length !== 11) {
      throw new Error(`Expected 18 cities and 11 campus areas; found ${result.cities.length} and ${result.campuses.length}.`);
    }
    const validPriceMedian = median(
      rows
        .filter((row) => isValidPrice(salePrice(row)))
        .map((row) => salePrice(row))
    );

    renderQ1(result.cities);
    renderQ2(result.cities);
    renderQ3(result.cities);
    renderQ4(result.campuses);
    renderQ5(result.campuses);
    renderQ6(result.campuses);
    initializeQ7(rows, result.cities);
    initializeQ8(rows, result.cities);
    initializeQ9(rows, result.cities);
    initializeQ10(rows, result.campuses);
    initializeP1(rows, result.campuses);
    const prepareMarketMap = initializeMarketExplorer(rows);

    document.querySelector("#summary-recorded-sales").textContent =
      result.totalRows.toLocaleString("en-US");
    document.querySelector("#summary-city-count").textContent =
      result.cities.length.toLocaleString("en-US");
    document.querySelector("#summary-campus-count").textContent =
      result.campuses.length.toLocaleString("en-US");
    document.querySelector("#summary-median-price").textContent =
      formatCurrency(validPriceMedian);

    status.className = "status status-ready";
    status.setAttribute("aria-busy", "false");
    status.querySelector(".status-indicator").setAttribute("aria-hidden", "true");
    status.hidden = true;
    report.hidden = false;
    window.requestAnimationFrame(prepareMarketMap);
  } catch (caught) {
    console.error("Could not load or analyze the home-sales dataset.", caught);
    status.className = "status status-error";
    status.setAttribute("aria-busy", "false");
    status.lastChild.textContent = " The report could not be calculated.";
    error.textContent = `The complete report is unavailable: ${caught instanceof Error ? caught.message : String(caught)} Check the dataset file and reload the page.`;
    error.hidden = false;
  }
}

initializeThemeToggle();
initializeChartTooltips();
loadReport();
