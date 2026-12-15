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

## 2026-12-15: Added interactive Q8 days-on-market analysis

- **Asked:** "Continue building The College Town Index by implementing Q8 only. Preserve all existing functionality and calculations for Q1–Q7. Q8: For a selected price range, which city has the shortest median days on market? Show every city's median days on market and the number of sales used."
- **Agent produced:** Added editable minimum and maximum price inputs with a synchronized dual-handle slider, defaulting to $200,000–$500,000. Q8 filters valid-price sales inclusively, requires both listing and contract dates, includes zero-day sales, and computes each city's median, linearly interpolated quartiles, 1.5 × IQR whiskers, and outlier points. All 18 cities are shown, including no-data cities; winners and ties are highlighted and invalid/empty ranges are explained. Updated the page methodology and README.
- **Checked or changed:** Independently computed all-city references from the original CSV in Python for all four required ranges. JavaScript and Python SHA-256 checksums matched for every city’s count, median, quartiles, whiskers, and outlier values in every range:
  - $100,000–$300,000: 8,802 valid-price sales, 6,568 with both dates, 16 cities with data; Savoy, IL (n=21) and West Lafayette, IN (n=307) tied at 5.0 days. 2,234 selected-price sales lacked one or both dates; 96 zero-day sales were retained. Checksum: `be07e61953b03807471be477a83e89fca0dfa009c404bbb3f33bbcea291d0595`.
  - $200,000–$500,000: 19,764 valid-price sales, 15,898 with both dates, 17 cities with data; Champaign, IL (n=1,051) and Madison, WI (n=2,863) tied at 6.0 days. 3,866 lacked dates; 160 zero-day sales were retained. Checksum: `1c70ba283f757bb4f4ef0538a8517707d47309d914d272acfec3e1746417ae3c`.
  - $500,000–$1,000,000: 10,161 valid-price sales, 8,359 with both dates, all 18 cities with data; Ann Arbor, MI (n=1,313) and Carrboro, NC (n=93) tied at 6.0 days. 1,802 lacked dates; 125 zero-day sales were retained. Checksum: `07aaa23e131d772b4ba4a6a21208141cd152c7f4394d248d7787041c153ad963`.
  - $10,000–$5,000,000: 35,371 valid-price sales, 28,028 with both dates, all 18 cities with data; Ann Arbor, MI (n=2,448), Carrboro, NC (n=149), Champaign, IL (n=1,784), Charlottesville, VA (n=2,049), and Madison, WI (n=4,068) tied at 7.0 days. 7,343 lacked dates; 383 zero-day sales were retained. Checksum: `1d1e829ef793cd142cc971f6764d1ade73f85a2b9cd702cbe075a9a9ea2b9fe9`.
  - Browser tests confirmed inclusive $10,000 and selected-range endpoints, inclusion of the $5,000,000 global maximum and exclusion of $5,000,001, equal min/max ranges, omission of rows missing either date, genuine zero-day values, ties, valid-range and non-overlap empty results, and invalid min-greater-than-max handling. A one-sale city retained a zero-day median/quartiles/whiskers; a synthetic outlier remained in its count and median while appearing beyond the whiskers. Changing either slider or editable fields refreshed the answer and chart, including decimal-dollar input; Q1–Q7 answer text stayed unchanged. The browser reported no page errors, represented all 18 cities, and had no document overflow at 390px (the chart scrolls within its panel). `git diff --check` passed. `node --check` was unavailable because Node.js is not installed; successful browser loading exercised the updated script. The original dataset files and Pages workflow were not changed, and no commit or push was made.

## 2026-12-15: Replaced the Q8 box plot with a scatter plot

- **Asked:** "Replace the Q8 box-and-whisker chart with a scatter plot comparing market speed and sales activity." The user also requested a sortable 18-city results table and $5,000 slider increments while preserving exact manual price inputs.
- **Agent produced:** Replaced Q8's box-and-whisker presentation with an SVG scatter plot using median days on market on the x-axis and qualifying sales on the y-axis. Cities use equal-sized muted-green points; all shortest-median ties use gold points and direct labels. Added city/state, median and count tooltips, a sortable table with N/A/zero no-data rows, and changed both sliders to $5,000 steps. Q8 filtering and summary calculations were left unchanged.
- **Checked or changed:** Browser-tested the default $200,000–$500,000 range, all 18 table rows, 17 plotted cities (one city has no qualifying dated sales), the two gold winners (Champaign and Madison, 6.0 days), chart tooltips, and default median-ascending sort. Tested count sorting, all four previously Python-verified price ranges, N/A/zero rows, slider-driven updates, exact decimal manual input, and that Q1–Q7 answer text remains unchanged. At 390px the page has no horizontal overflow; the scatter plot and table scroll within their own panels. Browser reload produced no page errors. `git diff --check` passed; original datasets and the Pages workflow remain unchanged. No commit or push was made.

## 2026-12-15: Refined the Q8 responsive layout

- **Asked:**
  ```text
  Keep the Q8 scatter plot and sortable table, but fix the following presentation issues:

  - Ensure the entire scatter plot fits within its container at all screen sizes. The x-axis must accommodate the highest median, including Newberry's 90-day median at the default price range.
  - Make all three table columns visible on mobile: City, Median days, and Sales.
  - Use shorter column headings, compact padding and responsive column widths. Do not require horizontal scrolling or truncate numeric values.
  - Replace text-based sorting arrows with proper sorting icons.
  - Reduce excessive whitespace around the scatter plot.
  - Remove the long uppercase explanation and replace it with: "Each point represents a city. Cities farther left have shorter median days on market."
  - Preserve the dynamic highlighting of all tied winning cities.
  - Test the layout at viewport widths of 375px, 390px, 768px and 1440px.
  Do not change the calculations, selected default price range, or other questions. Do not commit yet.
  ```
- **Agent produced:** Made the Q8 scatter plot use responsive SVG sizing and compact chart spacing, keeping the full x-axis (including Newberry's 90.5-day median) within the chart. Kept the table's three compact columns visible without horizontal scrolling, replaced text arrows with SVG sort icons, and updated the explanation to the requested sentence. Calculations, default prices and other questions were unchanged.
- **Checked or changed:** Browser-tested at 375px, 390px, 768px and 1440px. At every width the document, chart and table fit without horizontal overflow; all 18 rows and the City, Median days and Sales headers were visible. At 375px, all numeric cells fit without overflow. The x-axis ended at 100.0 and contained Newberry's point at 90.5 days. Confirmed the default $200,000–$500,000 range, median-ascending default sort, functioning sort icons/directions, and two tied gold winners (Champaign and Madison at 6.0 days). Q1–Q7 answer text remained unchanged. `git diff --check` passed. No commit or push was made.

## 2026-12-15: Verified and prepared the Q8 implementation

- **Asked:**
  ```text
  I independently verified Q8 using Python directly on the original CSV for the $200,000–$500,000 price range.

  Key verified results:

  - Champaign, IL: 6.0 days, 1,051 sales.
  - Madison, WI: 6.0 days, 2,863 sales.
  - Both cities tie for the shortest median.
  - Savoy, IL: 8.5 days, 174 sales.
  - Newberry, FL: 90.5 days, 120 sales.
  - Pittsboro, NC: N/A, zero qualifying sales.
  Confirm that the JavaScript calculations match the independent results, including all 18 cities, and document the verification in AGENT_LOG.md.

  Confirm that the scatter plot, sortable table, written answer, price controls and dynamic highlighting work correctly, including on mobile.

  Ensure the original dataset files remain unchanged.

  Commit the Q8 implementation with the commit message "Add interactive market speed and sales activity analysis for Q8" and push to main.

  Do not implement Q9 or Q10 yet.
  ```
- **Agent produced:** Independently recalculated Q8 medians and dated-sale counts from the original CSV for all 18 city/state pairs at the default range. The JavaScript table and written answer agree with all 18 Python results, including the Champaign–Madison tie and Pittsboro's N/A/zero row. Also corrected a CSS text-transform rule that had displayed the requested Q8 explanation in uppercase.
- **Checked or changed:** The Python and browser results match for all 18 cities, including Champaign (6.0, 1,051), Madison (6.0, 2,863), Savoy (8.5, 174), Newberry (90.5, 120) and Pittsboro (N/A, 0). Browser checks confirmed 17 plotted cities and both gold winners, the written tie answer, all 18 sortable table rows, sorting by sales, editable inputs synchronized with sliders, slider changes updating results and winner highlighting, and restoration of the default range. At 375px and 390px, the chart/table fit without horizontal overflow and all three table columns remain visible; the corrected explanation is sentence case. Q1–Q7 output was unchanged. All five tracked original dataset files have no working-tree diff from HEAD. No Q9 or Q10 code was added.

## 2026-12-15: Added interactive monthly sales analysis for Q9

- **Asked:**
  ```text
  Implement Q9 only for The College Town Index. Preserve all existing Q1–Q8 functionality.

  **Q9: For a selected city and year, how many sales were recorded in each month? Use all rows with a sale date. Identify the month with the most sales.**

  **Calculation requirements**

  - Use all rows with a valid `sale_date`.
  - Do not apply the $10,000–$5,000,000 sale-price restriction to Q9. The assignment explicitly exempts Q9 from this rule.
  - Identify cities using city and state together.
  - Extract the year and month from `sale_date`.
  - Count sales for each month for the selected city and year.
  - Include all 12 months in chronological order, even when a month has zero sales.
  - Identify the month with the highest sales count and report all ties.
  - Handle selections with no recorded sales appropriately.
  - Do not deduplicate sales by street address.

  **Interactive controls**

  - Provide a city dropdown containing all 18 cities.
  - Provide a year dropdown dynamically populated from all valid sale dates in the original dataset.
  - Use Champaign, IL and 2025 as the default selections.
  - Update the written answer and chart whenever either selection changes.

  **Chart and presentation**

  - Use a line chart with January through December on the horizontal axis and number of sales on the vertical axis.
  - Use the existing muted green color for the line.
  - Include visible data points for each month.
  - Highlight the peak month or months in gold.
  - Label the peak sales count directly on the chart.
  - Provide tooltips showing each month's exact sales count.
  - Use subtle gridlines and readable axis labels.
  - Ensure all 12 months remain accessible on mobile without horizontal scrolling.
  - Keep the explanation concise and consistent with the existing website.

  **Verification**

  - Independently verify the monthly counts using Python or SQL for at least four different city-year combinations.
  - Test months with zero sales, tied peak months and selections with no sales.
  - Confirm that sales outside the standard price restriction are still counted.
  - Confirm that changing Q9's controls does not affect Q1–Q8.
  - Document implementation and verification in `AGENT_LOG.md`.
  Do not modify the original datasets, implement Q10, or commit and push until I have reviewed the results.
  ```
- **Agent produced:** Added a Q9 section with dynamically populated city and sale-year dropdowns, defaulting to Champaign, IL and 2025. It counts every row with a valid sale date without filtering sale price or deduplicating addresses, and renders all 12 months in a responsive SVG line chart with exact-count tooltips, gold peak points/labels and a no-sales state. Updated the site scope, methodology and README to include Q9.
- **Checked or changed:** Independently counted all valid-date rows in Python (35,436 rows; years 2023–2026) and compared all 12 JavaScript monthly counts against Python for five city-year selections; every month matched:
  - Champaign, IL, 2025: 717 sales; June peak, 86.
  - Madison, WI, 2025: 1,769 sales; May peak, 194.
  - Carrboro, NC, 2024: 56 sales; March and May tied at 7.
  - Ann Arbor, MI, 2024: 909 sales; August peak, 109. This count includes two out-of-range prices ($3,800 and $7,200,000).
  - Pittsboro, NC, 2025: 31 sales; March has zero; February, April, September and December tie at 4.
  Browser checks verified 18 city options, four dynamically populated year options, the default selection, all 12 point tooltips, tied peak highlighting, and a temporary no-sales year selection with a friendly answer and 12 zero points. At 375px, 390px, 768px and 1440px the chart and all month labels fit without horizontal overflow. Q1–Q8 answer text remained unchanged, and the fresh browser run reported no page errors. The five original dataset files have no diff from HEAD. `git diff --check` passed; Q10 was not implemented, and no commit or push was made.

## 2026-12-15: Recorded independent Q9 verification

- **Asked:**
  ```text
  I independently verified Q9 using Python directly on the original CSV.

  For Champaign, IL in 2025, the verified monthly sales counts from January through December are:

  32, 45, 47, 54, 74, 86, 76, 77, 61, 70, 46, 49.

  Total sales: 717.
  Peak month: June, with 86 sales.

  Confirm that all 12 JavaScript values match these independent results and document the verification in AGENT_LOG.md.

  The line chart and overall Q9 presentation have been reviewed and approved. No further design changes are needed at this stage.

  Confirm that the original datasets remain unchanged.

  Commit with the message "Add interactive monthly sales activity analysis for Q9" and push to main.

  Confirm that the GitHub Pages deployment succeeds. Do not implement Q10 yet.
  ```
- **Agent produced:** Compared the browser-rendered Q9 monthly series for the default Champaign, IL / 2025 selection against the independent Python values; all 12 values match. Recorded the complete verified sequence, total, and peak below.
- **Checked or changed:** JavaScript values, January–December: 32, 45, 47, 54, 74, 86, 76, 77, 61, 70, 46, 49; total 717; June peak 86. The browser's written answer also reports the same total and peak. Confirmed no original dataset file differs from HEAD. No Q10 was implemented.

## 2026-12-15: Added interactive Q10 campus-distance analysis

- **Asked:** Implement Q10 only: dynamically filter by campus, maximum budget and minimum bedrooms; report the qualifying-sales count and median campus distance; visualize the ECDF; preserve Q1–Q9 and do not modify datasets or commit/push.
- **Agent produced:** Added a Q10 section with dataset-derived options for all 11 campus areas and all 19 observed bedroom counts, defaulting to University of Illinois Urbana-Champaign, $400,000 and at least 3 bedrooms. The exact budget input updates independently; valid prices, the inclusive budget ceiling and the minimum-bedroom threshold determine qualifying sales. The answer and summary distinguish qualifying sales from rows with valid distances. Added a responsive SVG ECDF with cumulative steps for tied distances, subtle shading, median and 50% references, labels and point tooltips. Updated the methods text and README.
- **Checked or changed:** Independently calculated five campus/budget/bedroom cases in Python; JavaScript matched every sales count, valid-distance count and median, and each ECDF reached 100%:
  - University of Illinois Urbana-Champaign, $400,000, at least 3 bedrooms: 2,601 qualifying sales, 2,601 distances, 2.8 miles.
  - University of Michigan, $600,000, at least 4 bedrooms: 528, 528, 2.8 miles.
  - University of Florida, $300,000, at least 2 bedrooms: 2,044, 2,044, 3.2 miles.
  - Purdue University, $500,000, at least 4 bedrooms: 1,196, 1,196, 4.0 miles.
  - University of Wisconsin-Madison, $1,000,000, at least 5 bedrooms: 306, 306, 4.8 miles.
  - Verified inclusive price boundaries independently and in the browser: University of Florida at a $10,000 budget and at least 3 bedrooms includes 2 sales (median 4.8 miles), while $9,999 includes none; University of Virginia at a $5,000,000 budget and at least 6 bedrooms includes 80 sales versus 79 at $4,999,999. A $10,000,000 budget gives the same University of Illinois results as $5,000,000 because the valid-price ceiling remains enforced.
  - Verified the unusual 30-, 31- and 34-bedroom observations in Python and JavaScript: University of Michigan (1 sale, 3.1 miles), Penn State (1, 0.5 miles), and UC Davis (1, 2.5 miles), respectively.
  - Test-only synthetic rows verified inclusive $10,000 and $5,000,000 sale-price endpoints; exclusion of $9,999 and $5,000,001; the inclusive bedroom threshold; tied distances; and missing-distance handling. With 2 qualifying rows and 1 valid distance, the median uses that one distance; with no valid distances the median is unavailable. The original dataset has no missing `miles_to_campus` values, so these missing-distance cases used synthetic rows only.
  - Browser checks confirmed the 11 campus options, all 19 numerically ordered bedroom options, 3-bedroom default, live answer/chart/metric updates, exact decimal budget display, invalid-budget and empty-result messages, Q1–Q9 answers unchanged, median/ECDF tooltips and references, and the single-sale rare-bedroom cases. At 375px, 390px, 768px and 1440px, the page had no horizontal overflow and the chart fit its panel. No browser errors occurred. `git diff --check` passed; the original dataset files remain unchanged. No commit or push was made.

## 2026-12-15: Recorded independent Q10 ECDF verification

- **Asked:** Confirm the independent Q10 calculation for University of Illinois Urbana-Champaign at a $400,000 maximum budget and at least 3 bedrooms, ensure the ECDF preserves tied-distance percentages instead of forcing the median to 50%, document the verification, and confirm Q1–Q9 and the original datasets remain unchanged.
- **Agent produced:** Recalculated the default Q10 result in JavaScript and checked its cumulative counts and percentages at the seven distances supplied by the user.
- **Checked or changed:** JavaScript matches the independent totals: 2,601 qualifying sales, 2,601 valid distances, 0 missing distances, and a 2.8-mile median. Cumulative values match at 1 mile (126; 4.84%), 2 miles (708; 27.22%), 2.8 miles (1,394; 53.59%), 3 miles (1,583; 60.86%), 4 miles (2,287; 87.93%), 5 miles (2,564; 98.58%), and 9 miles (2,601; 100.00%). There are 118 sales exactly at 2.8 miles; the ECDF retains the observed jump from 1,276 sales at or below 2.7 miles to 1,394 at or below 2.8 miles. Thus the median reference is at 2.8 miles, while the empirical cumulative percentage there remains 53.59%, not artificially set to 50%. The JavaScript and independent Python tie counts agree. Q1–Q9 code and answers remain unchanged; no original dataset file was modified.

## 2026-12-15: Added P1 missing-data comparison insight

- **Asked:** Add an Insights section after Q10 to compare correct days-on-market (DOM) medians with a hypothetical zero-filled calculation, quantify missing-date coverage, show both ranking methods, and explain the limitations without changing Q1–Q10 or the original datasets.
- **Agent produced:** Added the P1 discussion and a six-column sortable comparison table. The table shows total valid-price sales, missing DOM share and count, correct and hypothetical medians with observation counts and competition ranks, and both the reduction in days and percentage reduction. The largest-reduction campus is highlighted. The 269-word discussion distinguishes the bias caused by assumed zeros from remaining selection bias when rows without computable DOM are excluded; it does not claim the correct median represents every completed sale or infer the direction of remaining bias. README overview now mentions Insights/P1.
- **Checked or changed:** Independently recalculated the analysis directly from the original CSV in Python, using sale prices from $10,000 through $5,000,000 inclusive and grouping by campus area. Of 35,371 valid-price sales, DOM was computable for 28,028 and missing for 7,343 (20.8%). There were 383 genuine zero-day sales and no nonblank malformed dates. The Python results are:

  | Campus area | Valid sales | DOM usable | Missing DOM | Correct median | Zero-filled median | Reduction | Reduction % | Rank correct → zero-filled |
  | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
  | Purdue University | 4,612 | 3,896 | 15.5% | 10.0 | 5.0 | 5.0 | 50.0% | 6 → 3 |
  | The Pennsylvania State University | 1,348 | 908 | 32.6% | 8.0 | 4.0 | 4.0 | 50.0% | 5 → 2 |
  | The University of Iowa | 1,909 | 1,248 | 34.6% | 23.5 | 3.0 | 20.5 | 87.2% | 9 → 1 |
  | The University of North Carolina at Chapel Hill | 3,002 | 2,408 | 19.8% | 10.0 | 6.0 | 4.0 | 40.0% | 6 → 7 |
  | University of California, Davis | 941 | 792 | 15.8% | 11.0 | 8.0 | 3.0 | 27.3% | 8 → 9 |
  | University of Florida | 5,619 | 4,505 | 19.8% | 25.0 | 14.0 | 11.0 | 44.0% | 10 → 10 |
  | University of Georgia | 2,805 | 2,278 | 18.8% | 27.0 | 17.0 | 10.0 | 37.0% | 11 → 11 |
  | University of Illinois Urbana-Champaign | 3,663 | 2,868 | 21.7% | 7.0 | 5.0 | 2.0 | 28.6% | 1 → 3 |
  | University of Michigan | 3,007 | 2,448 | 18.6% | 7.0 | 5.0 | 2.0 | 28.6% | 1 → 3 |
  | University of Virginia | 2,759 | 2,049 | 25.7% | 7.0 | 5.0 | 2.0 | 28.6% | 1 → 3 |
  | University of Wisconsin-Madison | 5,706 | 4,628 | 18.9% | 7.0 | 6.0 | 1.0 | 14.3% | 1 → 7 |

  The correct fastest tie is Illinois, Michigan, Virginia and Wisconsin-Madison at 7.0 days; zero-filling makes Iowa fastest at 3.0 days and changes ranks for 9 of 11 campus areas. Iowa has the largest reduction (20.5 days, 87.2%) and the highest missing share; Purdue has the lowest missing share (15.5%). JavaScript matched the independent Python counts, percentages, medians, reductions and ranks for all 11 campus areas, and its Approach A medians and sample counts match Q5.

  Browser checks confirmed all 11 table rows, all six sort controls and sorting in both directions, the Iowa highlight remaining in place after sorting, reduction percentages for every campus, and the 269-word discussion. Q1–Q10 answer text remained unchanged during P1 table interactions. At 375px, 390px, 768px and 1440px, the document width matched the viewport; the table uses its own horizontal scroll at narrow widths instead of overflowing the page. No browser errors occurred. `git diff --check` passed, and `git diff` confirmed all five original dataset files are unchanged. No commit or push was made.

  **Follow-up wording update:** Replaced the discussion with the requested three-paragraph prose, while interpolating the University of Iowa's missing share, medians, ranking position and campus count from the calculated results. Renamed the two median headers as requested. Browser verification confirmed the displayed paragraphs match the data-derived text, the headings are exact, and no content overflows the page at 375px, 390px, 768px or 1440px. The table scrolls internally at narrower widths.

## 2026-12-15: Added P2 coding agent reflection

- **Asked:** Add the supplied reflection verbatim as P2, titled “Working with a coding agent,” within Insights; preserve its four paragraph breaks and keep it visually consistent with P1. Confirm Q1–Q10 and the original datasets remain unchanged.
- **Agent produced:** Added P2 after P1 using the existing Insights heading and discussion styles. Updated the README overview to mention both insights.
- **Checked or changed:** Compared the browser-rendered P2 paragraphs to the supplied text; all four paragraphs match verbatim. Browser checks confirmed P1 and P2 headings and copy use matching font, size and color, all Q1–Q10 sections remain present, and the page has no horizontal overflow at 375px, 390px, 768px or 1440px. No Q1–Q10 calculation code or original dataset file was changed. `git diff --check` passed.

## 2026-12-15: Added the first Market Explorer stage

- **Asked:** Add Market Explorer before Q1 with shared AND-based filters, four summary metrics, campus median-price bars and a sortable campus table. Keep Q1–Q10 and Insights independent; do not add the map, URL sharing, comparison, dark mode, or modify datasets.
- **Agent produced:** Added responsive campus, year, exact-bedroom, inclusive price, distance and garage controls; dual synchronized distance sliders; Reset Filters; a shared filter-state object and reusable valid-price filter; live median price, sales, days-on-market and distance cards; a filtered median-price bar chart with sales-count tooltips; and an 11-campus sortable summary table with N/A values and sample counts. Garage codes map `1` to Yes and `0` to No; missing or other values map to Unknown. Added a concise Market Explorer description to README.
- **Checked or changed:** Independently recalculated the default and three combined filter samples from the original CSV in Python. The default valid-price sample has 35,371 sales, a $410,000 median price, 28,028 computable DOM values with an 11.0-day median, and 35,371 distances with a 3.4-mile median. Combined results matched the browser:
  - University of Illinois Urbana-Champaign, 2025, 3 bedrooms, garage Yes, $200,000–$500,000, 1–5 miles: 291 sales, $279,900 median price, 255 DOM values with an 8.0-day median, and 291 distances with a 3.0-mile median.
  - The University of Iowa, 2024, 2 bedrooms, garage No, $100,000–$300,000, full distance range: 29 sales, $215,000 median price, 13 DOM values with a 21.0-day median, and 29 distances with a 1.4-mile median.
  - University of Wisconsin-Madison, 2025, 4 bedrooms, garage Yes, $400,000–$800,000, 0.2–3 miles: 45 sales, $665,000 median price, 41 DOM values with a 7.0-day median, and 45 distances with a 2.4-mile median.

  Browser checks verified all 11 campus options, years 2023–2026, 19 numerically sorted bedroom options, slider-to-input and input-to-slider synchronization, exact decimal price input, reversed-price validation, empty results and reset, sorting in both directions, and mobile sort-header visibility. Synthetic rows verified inclusive $10,000 and $5,000,000 price boundaries, exclusion outside the valid-price limits, all garage mappings, and that missing distances remain included for the inactive full range but are excluded for an active distance range. The original CSV has no missing campus distances; DOM values are independently omitted when either date is unavailable. At 375px, 390px, 768px and 1440px, document width matched viewport width; the responsive chart, controls, summary cards and table fit without page-level horizontal scrolling. All ten Q answers and their Q8–Q10 controls were unchanged after changing Explorer filters. `git diff --check` passed; the five original dataset files were not modified. No commit or push was made.

  **Follow-up independent verification:** The user reviewed the first Market Explorer stage and independently confirmed that Python results exactly match the displayed default metrics and the University of Illinois Urbana-Champaign combined-filter results. This corroborates the default 35,371-sale summary and the 291-sale Illinois sample documented above.

## 2026-12-15: Added Market Explorer map and shareable URLs

- **Asked:** Add a responsive Leaflet/OpenStreetMap map with fixed data-derived campus-area locations, synchronized campus filtering and shareable URLs for every Market Explorer filter. Preserve Q1–Q10 and P1–P2; do not add comparison or dark mode.
- **Agent produced:** Added Leaflet 1.9.4 map assets, 11 fixed campus markers positioned using the median valid latitude and longitude for each campus area from the full dataset, selected-campus styling, live sales/median-price tooltips and a selected-campus summary. Marker selection updates the existing shared filter state without changing the other filters. Tooltips replace persistent popups so they do not block nearby markers. Added URL parameter restoration and serialization with `URLSearchParams`, safe defaults for invalid values, default-parameter omission, `history.replaceState`, a Copy link action and a status message. Updated README to document the map, URL sharing and Leaflet.
- **Checked or changed:** The full dataset supplied 35,442 valid coordinate rows; independent Python and JavaScript campus-coordinate medians agreed for all 11 marker locations. Browser checks clicked every marker with 2025, 3 bedrooms, $200,000–$500,000, 1–5 miles and garage Yes active. Each marker selected its matching dropdown campus and its summary/table sales count agreed; the Illinois sample showed 291 sales and a $279,900 median, and Georgia showed 146 sales and a $330,000 median. Dropdown selection applied the gold marker style; clearing the campus selection retained the other active filters.

  A copied filtered link restored the same selections and 291-sale result in a new tab. Reset restored all defaults, removed every `me-*` parameter and preserved an unrelated query parameter. Invalid campus, year, bedroom, price, distance and garage parameters safely restored defaults and the 35,371-sale valid-price sample. Simulating the GitHub Pages project subpath in browser history confirmed filter updates and Reset preserve the subpath. An empty-result sample returned zero sales and N/A metrics while retaining all 11 map markers. Simulated OpenStreetMap tile failures displayed the map warning while leaving all markers and the 35,371-sale dashboard available.

  At 375px, 390px, 768px and 1440px, document width equaled viewport width. Browser comparisons confirmed Q1–Q10 and Insights text did not change after map selection and clearing the campus filter. `git diff --check` passed, and none of the five original dataset files were modified. No commit or push was made.

## 2026-12-15: Limited Explorer summaries to the selected campus

- **Asked:** When a campus is selected, show only that campus in the Market Explorer chart and table; show all 11 when All campus areas is selected. Keep zero-sale/N/A rows for included campuses, retain all map markers, and preserve filtering, URLs and sorting.
- **Agent produced:** Kept the complete campus summary set for map marker statistics and created a separate displayed-summary list for the chart and table. The list contains only the selected campus when one is selected, otherwise all campuses; table sorting now uses the displayed list.
- **Checked or changed:** Reviewed the rendering and sort call sites to confirm map summaries remain complete and chart/table filtering follows the campus selection. A focused browser check showed one campus row and one bar when University of Florida was selected, all 11 rows and bars with All campus areas, and all 11 zero/N/A rows for an empty sample; all 11 map markers remained visible. `git diff --check` passed. No dataset or unrelated design changes were made.

## 2026-12-15: Added side-by-side campus comparison

- **Asked:** Add independent campus selectors and a side-by-side comparison below the Explorer table, defaulting to Illinois and Michigan. Compare median sale price, sales, median days on market and median campus distance with paired bars. Apply all other Explorer filters, exclude the main campus selection, include both comparison selections in shareable URLs and Reset, and preserve existing behavior.
- **Agent produced:** Added two 11-campus selectors and four responsive comparison cards with paired, per-measure bars. The comparison reuses the shared filtering and campus summary functions with only `campusArea` cleared, so year, bedroom, price, distance, garage and valid-price rules remain active. Missing medians show N/A; zero-sales campuses show zero. Non-default comparison selections are stored in `me-compare-a` and `me-compare-b`; Reset restores the Illinois/Michigan defaults.
- **Checked or changed:** A focused check on the existing browser page confirmed Illinois/Michigan defaults, four metrics with paired bars, and unchanged comparison values when the main campus selection changed to Florida. Selecting Georgia for the first comparison updated the URL; Reset restored both defaults and removed comparison parameters. No additional browser session or extensive test run was used. No dataset files were changed, and no commit or push was made.

## 2026-12-15: Added dark mode and updated Data and Methods

- **Asked:** Add a persistent light/dark toggle, address obvious responsive layout issues, and replace the Data and Methods content with the supplied wording, including a link to the data description sheet. Preserve existing analysis and datasets; do not commit or push.
- **Agent produced:** Added an accessible header toggle that defaults to light mode and stores the preference in `localStorage`. CSS variables now theme the report, charts, controls, tables, comparison panels, map surfaces, markers, tooltips and OSM tiles. Adjusted mobile header wrapping and made the Q8 table horizontally scroll within its container instead of forcing page overflow. Replaced the Data and Methods copy with the supplied wording and linked the dataset citation to `docs/data_description_sheet.md`. Updated README to document the theme.
- **Checked or changed:** Reviewed the supplied copy in `index.html`, the theme initialization and responsive CSS, and confirmed `git diff --check` passes. No browser session or extensive automated tests were run, as requested. The original dataset files were not modified; changes remain uncommitted and unpushed.

## 2026-12-15: Design Round 1 - Visual identity, color palette and typography

- **Asked:** Apply the specified sophisticated pink editorial palette in light and dark themes, use Bodoni Moda for headings and DM Sans for interface and data text, use tabular numerals, and avoid changing layout, content, calculations or behavior.
- **Agent produced:** Replaced the existing green/cream and gold theme tokens with the requested pink palettes, including accessible darker text and control colors, muted chart bars, accent highlights, and matching map markers. Reduced the map tooltip shadow, retained the existing square-edged panel treatment, switched the heading font to Bodoni Moda, and loaded it alongside DM Sans from Google Fonts. Applied tabular numerals throughout the report and styled chart titles with the editorial heading font. No JavaScript changes were needed because chart and map colors already use theme classes and CSS variables.
- **Checked or changed:** Source review confirmed the existing theme toggle continues to select the matching token set and no chart calculations, written analysis, or layout structures were changed. No browser, server or extensive automated tests were run, as requested. Changes are uncommitted and unpushed.

## 2026-12-15: Design Round 2 - Page layout, navigation and visual hierarchy

- **Asked:** Remove the Part 2 header note and hero metadata, add section navigation and hero links, show an editorial dataset statistics strip, remove the broad filter-scope banner, refine spacing and mobile layouts, and replace the Market Explorer description and filter note. Preserve all ten questions and their analysis.
- **Agent produced:** Added navigation links for Market Analysis, Market Explorer, Insights and Data & Methods; hero links to the Explorer and analysis; and a responsive, four-item statistics strip. The strip's total sales, city count, campus count and valid-price median are populated from the loaded dataset. Removed the old scope banner and added a short Q7–Q10 filter-independence note within the question analysis. Updated the two requested Market Explorer sentences, reduced hero and title sizing, unified section spacing, and made navigation/statistics responsive.
- **Checked or changed:** Independently calculated the strip statistics from the original CSV: 35,442 rows, 35,371 valid-price sales, 18 city/state pairs, 11 campuses and a $410,000 valid-price median. Existing question content, charts and controls were preserved. `git diff --check` passes; no browser, server or extensive automated tests were run. The dataset was read only, and changes remain uncommitted and unpushed.

## 2026-12-15: Design Round 3 - Chart readability and interface refinement

- **Asked:** Clarify chart winners and values, tighten bar spacing, use rounded axes, theme tooltips and controls, distinguish the two comparison markets, update the map caption, and use teal winner highlights while keeping ordinary chart data pink and all other pink styling unchanged.
- **Agent produced:** Updated Q2 and Q4 to highlight all tied leaders, while retaining tie-aware highlights in the other applicable charts. Added a shared rounded axis scale, reduced bar-row spacing, and removed repetitive metric labels from single-measure bar charts while keeping exact values and sample sizes. Added theme-aware chart tooltips with visible keyboard focus for accessible chart marks, and themed Q10 point hover details. Added teal winner tokens (#176B65 light, #70D6C1 dark) across applicable chart marks and winner labels while preserving pink ordinary data. Q2 winning-city mean and median bars use distinct teal shades, documented in its legend. Refined comparison colors, map controls, and form focus styling. Replaced the map caption with the exact requested sentence.
- **Checked or changed:** Reviewed chart renderer call sites, tie handling, tooltip wiring, theme tokens, and the map caption. The teal adjustment changes only chart styling and related chart labels/legend copy plus this log entry; calculations and datasets are unchanged. `git diff --check` passes. A JavaScript syntax check could not run because Node.js is unavailable in the environment; no browser, server, or extensive automated tests were used. Changes remain uncommitted and unpushed.
