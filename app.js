"use strict";

const DATA_URL = "data/college_town_home_sales.csv";
const MIN_VALID_PRICE = 10000;
const MAX_VALID_PRICE = 5000000;
const SVG_NS = "http://www.w3.org/2000/svg";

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
  const { title, subtitle, axisTitle, rows, maxValue, series, tickValues, formatAxis } = options;
  appendChartHeading(target, title, subtitle);
  target.append(makeElement("p", "axis-title", axisTitle));
  if (series.length > 1) target.append(makeLegend(series));

  const chart = makeElement("div", `bar-chart${series.length > 1 ? " multi-series" : ""}`);
  makeAxis(chart, tickValues, formatAxis);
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
      fill.style.width = `${Math.max(0, Math.min(100, (value / maxValue) * 100))}%`;
      fill.setAttribute("aria-hidden", "true");
      track.append(fill);
      line.append(track);
      line.setAttribute("aria-label", `${metric.label}: ${metric.format(value)}`);
      plot.append(line);
      const valueLine = makeElement("span", "");
      valueLine.append(document.createTextNode(`${metric.label}: `));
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
    "2024 to 2025 · valid prices · year assigned from sale date"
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
    subtitle: "Sorted highest to lowest · valid prices only · highlighted city is the leader",
    axisTitle: "Median sale price (USD)",
    rows: rows.map((city) => ({
      label: city.label,
      median: city.valid.median,
      count: city.valid.count,
      highlight: leaderKeys.has(city.key) ? "winner" : ""
    })),
    maxValue,
    tickValues: [0, maxValue / 4, maxValue / 2, maxValue * 0.75, maxValue],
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
  const lead = rows[0];
  document.querySelector("#q2-answer").textContent = leaders.length === 1
    ? `${lead.label} has the largest mean-to-median gap: ${formatPercent(lead.gapPercent)}. Its mean is ${formatCurrency(lead.all.mean)} and its median is ${formatCurrency(lead.all.median)} across ${lead.all.count.toLocaleString("en-US")} sales.`
    : `The largest gap is ${formatPercent(lead.gapPercent)}, tied by ${leaders.map((city) => city.label).join(", ")}.`;

  document.querySelector("#q2-explanation").textContent =
    `${lead.label}'s mean is pulled upward by the high-price tail: ${lead.highPriceCount} sales exceed $5,000,000, including the dataset's ${formatCurrency(lead.maximumPrice)} sale. The median is less affected by a small number of extreme observations.`;

  const maxValue = Math.ceil(Math.max(...rows.map((city) => city.all.mean)) / 250000) * 250000;
  renderBars(document.querySelector("#q2-chart"), {
    title: "Mean and median sale price by city",
    subtitle: "Sorted by percentage gap, largest first · all rows, with no price restrictions",
    axisTitle: "Sale price (USD)",
    rows: rows.map((city, index) => ({
      label: city.label,
      mean: city.all.mean,
      median: city.all.median,
      count: city.all.count,
      highlight: index === 0 ? "highlight" : ""
    })),
    maxValue,
    tickValues: [0, maxValue / 4, maxValue / 2, maxValue * 0.75, maxValue],
    formatAxis: formatCompactCurrency,
    series: [
      { key: "mean", label: "Mean", format: formatCurrency },
      { key: "median", label: "Median", className: "median", format: formatCurrency }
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
  renderDivergingChart(document.querySelector("#q4-chart"), rows.map((campus, index) => ({
    ...campus,
    highlight: index === 0 ? "highlight" : ""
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
    subtitle: "Sorted fastest to slowest · valid prices · rows with both list and contract dates",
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
    tickValues: [0, maxValue / 4, maxValue / 2, maxValue * 0.75, maxValue],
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
    subtitle: "Sorted highest to lowest · ratio of eligible tax total to eligible sale-price total",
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
    tickValues: [0, maxValue / 4, maxValue / 2, maxValue * 0.75, maxValue],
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
  const axisMaximum = maxValue || 1;
  const tickValues = maxValue
    ? [0, maxValue / 4, maxValue / 2, maxValue * 0.75, maxValue]
    : [0];

  renderBars(target, {
    title: `Median sale price for exactly ${bedroomCount} ${bedroomCount === 1 ? "bedroom" : "bedrooms"}`,
    subtitle: hasAnySales
      ? "Sorted lowest to highest · valid prices only · lowest median highlighted"
      : "No qualifying sales for this bedroom count",
    axisTitle: "Median sale price (USD)",
    rows: rows.map((city) => ({
      label: city.label,
      median: city.median,
      count: city.count,
      highlight: winners.has(city.key) ? "winner" : ""
    })),
    maxValue: axisMaximum,
    tickValues,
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

    renderQ1(result.cities);
    renderQ2(result.cities);
    renderQ3(result.cities);
    renderQ4(result.campuses);
    renderQ5(result.campuses);
    renderQ6(result.campuses);
    initializeQ7(rows, result.cities);

    status.className = "status status-ready";
    status.setAttribute("aria-busy", "false");
    status.querySelector(".status-indicator").setAttribute("aria-hidden", "true");
    status.lastChild.textContent = ` Analysis complete: ${result.totalRows.toLocaleString("en-US")} sales, ${result.validCount.toLocaleString("en-US")} valid-price sales, ${result.cities.length} cities and ${result.campuses.length} campus areas.`;
    report.hidden = false;
  } catch (caught) {
    console.error("Could not load or analyze the home-sales dataset.", caught);
    status.className = "status status-error";
    status.setAttribute("aria-busy", "false");
    status.lastChild.textContent = " The report could not be calculated.";
    error.textContent = `The complete report is unavailable: ${caught instanceof Error ? caught.message : String(caught)} Check the dataset file and reload the page.`;
    error.hidden = false;
  }
}

loadReport();
