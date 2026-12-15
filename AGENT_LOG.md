# Agent log

Add a dated entry each time you work with your AI coding agent, with the newest entry at the bottom. Each entry records what you asked the agent, what it produced, and what you checked or changed. Paste your key prompts in exactly as you typed them. Include at least one time the agent got something wrong, and how you caught it.

Copy this outline for each entry:

```markdown
## YYYY-MM-DD: What you worked on

- **Asked:** "Paste your prompt here."
- **Agent produced:** What it made or changed.
- **Checked or changed:** How you checked it, and what you fixed.
```

## 2026-11-17: Built the median sale-price page

- **Asked:** "READ Agents.md and docs/data_description_sheet.md first. Then replace the placeholder index.html with a page that shows the median sale price for each city, computed from data/college_town_home_sales.csv. Leave out sales under $10,000 and state that rule on the page."
- **Agent produced:** Replaced the placeholder `index.html` with a plain HTML, CSS and JavaScript page. The script loads the CSV, leaves out sales below $10,000, groups the remaining sales by city and state, and renders each city's median and sales count.
- **Checked or changed:** Read `AGENTS.md` and `docs/data_description_sheet.md` before analysis. Confirmed the CSV header and computed reference medians and totals with Python: 35,402 sales were included and 40 were excluded. Also fixed the repository instruction mismatch by locating the actual uppercase `AGENTS.md` file after the lowercase `Agents.md` path was not present.

## 2026-11-17: Added a median-price bar chart

- **Asked:** "Add a bar chart comparing median home sale prices across cities."
- **Agent produced:** Added a responsive horizontal bar chart above the existing city table, using the same browser-computed medians and the same $10,000 exclusion rule.
- **Checked or changed:** Kept the chart data-derived and dependency-free, sorted bars from highest to lowest median, and added compact mobile styling.

## 2026-11-17: Fixed the median-price bar-chart scale

- **Asked:** "Fix the horizontal bar chart for median sale price by city. Make each bar length proportional to its median on a common zero-based scale, keep the cities sorted highest to lowest, retain dollar labels, and add a labeled price axis."
- **Agent produced:** Updated `index.html` so bar tracks and bars use block-level sizing, bars use a shared $0-to-$1 million scale for the current data, and a labeled axis with ticks is rendered above the chart.
- **Checked or changed:** Verified the chart in a browser and checked computed bar widths against the median values, with Davis at 88.9% and Urbana at 22.99% of the common scale.

## 2026-12-15: Built the first Part 2 report

- **Asked:** "Now let's build the first working version of Part 2, focusing on Q1 through Q6."
- **Agent produced:** Replaced the Part 1 page with a responsive "Beyond the Campus" report for Q1–Q6, split into HTML, CSS and JavaScript. Added data-driven charts and written findings for price medians, mean/median gaps, ranking changes, year-over-year median changes, days on market and property tax burden. Updated the README with the site's calculation rules and data limitations.
- **Checked or changed:** Independently calculated the results from all 35,442 CSV rows using Python; 35,371 prices meet the inclusive $10,000–$5,000,000 rule. Compared the browser-side findings with the Python results and checked the report, charts, mobile layout and data-load error state in a browser. A screenshot caught an initial chart styling issue that made all bars appear highlighted; the styling was corrected and rechecked. The original five dataset files and GitHub Pages workflow were not changed.

## 2026-12-15: Renamed the website

- **Asked:** 'Rename the website to "The College Town Index" throughout the website, browser tab title and README. Preserve the existing visual style for now, as we will redesign the website later.'
- **Agent produced:** Updated the visible brand, heading, accessible home label, favicon-adjacent wordmark initial, browser tab title, metadata description, footer and README to "The College Town Index" without changing the existing design.
- **Checked or changed:** Verified the updated title and branding in the page markup and searched for remaining visible occurrences of the previous name. Kept the earlier agent-log entry as a historical record.

## 2026-12-15: Added interactive Q7 bedroom analysis

- **Asked:** "Q7: For a selected number of bedrooms (exactly that number), which city has the lowest median sale price? Show every city's median sale price and number of sales for that bedroom count."
- **Agent produced:** Added a Q7 bedroom-count selector populated from reported dataset values, defaulting to three bedrooms. The Q7 calculation filters to exact bedroom counts and valid prices, displays all 18 cities in a low-to-high chart, highlights all lowest-median ties, and labels cities without qualifying sales as "No data." Updated the README and data notes.
- **Checked or changed:** Independently calculated all city medians and counts in Python for 1–5 bedrooms. Compared SHA-256 checksums of every rendered city, median and count row with the Python output; all five selections matched. Browser tests confirmed the 3-bedroom default, immediate answer/chart updates, unchanged Q1–Q6 output for every selection, three no-data cities for one bedroom, a friendly no-qualifying-sales message, and responsive widths at desktop and mobile sizes. The original dataset files were not changed.

## 2026-12-15: Verified all Q7 bedroom options

- **Asked:** "Please verify that: All 19 bedroom counts appear in the Q7 dropdown, sorted numerically. The dropdown options are generated dynamically from the original dataset rather than hardcoded. Unusual bedroom counts are not arbitrarily excluded."
- **Agent produced:** Added a Q7 chart note explaining that medians based on fewer than 10 qualifying sales remain visible and should be interpreted with caution. No rows were excluded.
- **Checked or changed:** Independently calculated every city's median and qualifying-sale count in Python for all 19 observed bedroom counts (1–16, 30, 31 and 34). SHA-256 checksums of all 18 rendered city rows matched the Python output for all 19 selections; the 3-bedroom default and Q1–Q6 answers remained unchanged. Confirmed no observed bedroom count has zero valid-price sales, so tested the friendly empty-results state using a temporary test-only option; it produced 18 "No data" rows. Verified the one-bedroom selection's three cities without data, the small-sample note, mobile width and numeric dropdown order. Original dataset files were not modified.

## 2026-12-15: Recorded independent Q7 verification

- **Asked:** "I independently verified Q7 using Python directly on the original CSV. For exactly three bedrooms, Champaign, IL has the lowest median sale price of $215,000 across 1,106 qualifying sales. The visible city-level medians and sales counts match the website. Document this independent verification in AGENT_LOG.md."
- **Agent produced:** Recorded the user's independent Python verification of the three-bedroom Q7 result.
- **Checked or changed:** The reported lowest median and qualifying-sale count agree with the previously verified website result. Preserved the scope to the requested Q7 implementation, website rename and this log update; the original dataset files were not changed.
