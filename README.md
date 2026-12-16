# The College Town Index

[View the live website](https://diag3.github.io/campustown-home-sales-site/)

The College Town Index is a data-driven report on home sales in 18 college towns and 11 campus areas. Its Market Explorer filters the valid-price sample by campus, year, bedrooms, price, distance and garage status, then summarizes prices, days on market and campus distances. Its comparison tool compares two campuses side by side under shared filters while ignoring the main campus selection. An interactive map uses fixed campus-area coordinate medians from the full dataset, and shareable URLs preserve the Explorer filters. A header toggle switches between light and dark themes and remembers the preference. Its ten questions compare city sale prices, price distributions and rankings, year-over-year median changes, days on market, property tax burden, sale prices by exact bedroom count, selected-price market speed, monthly sales activity, and campus distance under selected budget and bedroom conditions. An Insights section follows the questions with a P1 analysis of how missing dates affect days-on-market comparisons and a P2 reflection on working with a coding agent.

## Site files

- `index.html`, `styles.css`, and `app.js` make up the static website.
- The browser loads `data/college_town_home_sales.csv` and calculates every result from the complete dataset.
- `.github/workflows/pages.yml` publishes the repository root to GitHub Pages as committed; no build step is required.

## Publishing

Set GitHub Pages to use **GitHub Actions** as its source. The existing "Publish site to GitHub Pages" workflow publishes on pushes to `main` and can also be run manually from the Actions tab.

## Data notes

Valid sale prices are $10,000 through $5,000,000, inclusive. Q2 uses all rows without price restrictions, and Q3 compares unrestricted mean-price rankings with rankings using valid prices. Each city is identified by its city and state; campus areas use the `university` column.

Days on market is `contract_date` minus `list_date`, using only rows with both dates; a genuine zero-day sale is included. Year-over-year medians use the year from `sale_date`. Tax burden is calculated as 100 times the sum of eligible annual taxes divided by the sum of the corresponding sale prices; taxes must be greater than zero and strictly less than 10% of sale price. Q7 filters to an exact, reported bedroom count; missing bedroom values are excluded rather than treated as zero. Q8 applies the visitor's inclusive price range within the valid $10,000–$5,000,000 price limits and compares each city's median days on market with its qualifying sales count in a scatter plot and sortable table. The price sliders move in $5,000 steps; manually entered price bounds retain their exact values. Q9 counts every row with a valid `sale_date` for the selected city and year, without a sale-price restriction, and shows all 12 months even when a month has no sales. Its city and year choices are derived from the dataset. Q10 defaults to the University of Illinois Urbana-Champaign, a $400,000 maximum budget, and at least 3 bedrooms. It filters by campus area, inclusive maximum budget, and minimum reported bedrooms; it separately reports qualifying sales and sales with valid `miles_to_campus`, using the latter for the median and ECDF. Budgets above $5,000,000 do not expand the valid-price scope. Q7–Q10 controls update only their own analyses. City medians with fewer than 10 qualifying sales remain included and are flagged for caution. Missing dates are not treated as zero, and sales are never deduplicated by address.

The source contains known data-quality limitations, including impossible prices, unreliable `home_type` values, repeated street addresses, missing dates that are not random, and implausible property attributes. Read [the data description sheet](docs/data_description_sheet.md) for definitions and full details. No original dataset file is changed.

## Tools

The site uses plain HTML, CSS and JavaScript with native SVG/DOM chart rendering. CSS variables drive the light and dark themes; the preference is stored in the browser's local storage. Leaflet 1.9.4 provides the interactive map with OpenStreetMap tiles. DM Sans and Bodoni Moda are loaded from Google Fonts with system-font fallbacks. There is no framework or charting library.

## Citation

College-town home sales dataset, version 1.0 (2026). University of Illinois-Deloitte Foundation Center for Business Emerging Technologies. Data collected March 2026.
