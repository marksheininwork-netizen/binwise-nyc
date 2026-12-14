# BinWise NYC ♻️

**Which bin does it go in? Ask before you toss.**

👉 **Live app: https://marksheininwork-netizen.github.io/binwise-nyc/**

New Yorkers sort trash into four streams now: blue for metal, glass, plastic and cartons, green for paper and cardboard, brown for food scraps and yard waste, and trash. Composting became required for every household in the city in 2024. The rules are reasonable, but nobody remembers them in the 3 seconds they spend standing over the bin. Is a juice box paper? (No, it's a carton, so blue.) Do plastic bags go in recycling? (Never. They jam the sorting machines.) Can chicken bones go in compost? (Yes, in NYC they can.)

BinWise answers in one search, from any phone, with no account.

| Find | Sort it! | My week |
| --- | --- | --- |
| ![Search](docs/screens/find.png) | ![Game](docs/screens/game.png) | ![Tracker](docs/screens/week.png) |

<sub>The My week screenshot uses sample data.</sub>

## What it does

- **Find:** type any item and get the right bin, a short prep tip ("rinse it", "take the liner out") and why. It understands other names (*styrofoam*, *k-cup*, *amazon box*), plurals and typos (*piza box*, *cardbord*). When a word is vague, like "box", it lists every kind of box instead of guessing.
- **Sort it!:** a 10-item game that teaches the bins. Every round mixes all five places, explains each answer, and ends with a review of what you missed.
- **My week:** tap **I sorted it** after a lookup and BinWise tracks your items, your **diversion rate** (the share kept out of landfill, the same measure NYC uses), an estimated weight, and a daily streak. It's stored only on your device.
- **Bin guide:** all 130+ items, grouped by bin, each one linkable and shareable.
- **Works offline** after the first visit, installs to a phone home screen, and supports dark mode, keyboard use and screen readers.

## The problem, in numbers

- In fiscal year 2025, DSNY collected about **3.6 million tons** from curbside and containerized pickup. Only **18.5%** of it was recycled or composted; the other 2.96 million tons were disposed of. ([DSNY collection and diversion data, FY2025](https://www.nyc.gov/assets/dsny/downloads/resources/statistics/total-annual-collection-diversion/dsny-non-dsny-collections-fy2025.pdf))
- Contamination (the wrong things in the bins) makes recycling more expensive and can send whole loads to landfill. Plastic bags and cords tangle sorting machines.
- Since 2024, separating food scraps and yard waste is required citywide, and building owners can be fined for unsorted waste.

## How we'd measure if it works

1. **Sorting accuracy:** the Sort it! score before and after a week of use. The game stores your best score.
2. **Diversion rate:** the My week tracker computes the share of a household's items that went to blue, green, brown or a drop-off instead of trash.
3. **Searches that fail:** words BinWise doesn't know show a helpful fallback. In a real launch, counting those (anonymously) would show which items to add next.

## How it works

It's a plain static website: HTML, CSS and JavaScript modules, with no framework, no build step, no server and no API keys.

```
index.html          the page
css/style.css       all styles (light and dark)
js/items.js         the item database: name, bin, other names, tip, weight
js/bins.js          the five destinations and their colors
js/search.js        forgiving search (plurals, typos, other names, ranking)
js/quiz.js          the Sort it! game logic
js/tracker.js       weekly stats: diversion rate, streak, per-day chart
js/app.js           the interface
sw.js               offline support
test/               automated tests (Node's built-in test runner)
```

The search scores every item: whole-word matches beat prefixes, prefixes beat typos, and the last word of a name counts most ("box" means a box, not a box spring). Typos are measured with Damerau-Levenshtein edit distance, so a swapped pair of letters counts as one mistake.

## Run it yourself

You need nothing but a browser. To run it locally:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

To run the tests (needs Node.js 18 or newer):

```bash
npm test
```

## Sources

Sorting rules come from the NYC Department of Sanitation (DSNY) recycling and curbside composting guidance and NYC 311 articles, checked in December 2026. Rules change, so the app always points people to [DSNY](https://www.nyc.gov/site/dsny/index.page) and [311](https://portal.311.nyc.gov/) when in doubt. BinWise is a student project and isn't affiliated with the City of New York.

## Built with AI

This project was built with Claude (by Anthropic), an AI assistant, which wrote most of the code and text. All emoji are standard Unicode characters. No other outside code, libraries or images are used.

## License

[MIT](LICENSE)
