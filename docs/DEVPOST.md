# Arbiter Hacks V1: submission kit for BinWise NYC

Everything to paste into Devpost. Deadline: **Sun Dec 20, 2026, 9:00 PM PST (midnight ET)**.

## Track
**Theme Track: Rethinking Waste**

## Project name
BinWise NYC

## Tagline (one line)
Which NYC bin does it go in? Type anything and get the right answer in one second.

## Links
- Live app: https://marksheininwork-netizen.github.io/binwise-nyc/
- Code: https://github.com/marksheininwork-netizen/binwise-nyc
- Demo video: (YouTube link, see below)

## Theme paragraph (required for the Theme Track)
In fiscal year 2025, New York City's Department of Sanitation collected about 3.6 million tons from curbside pickup and only 18.5% of it was recycled or composted. A big reason is that people don't know which of the city's four streams an item belongs in at the moment they throw it away, so recyclables and food scraps end up in the trash and the wrong items, like plastic bags and cords, contaminate recycling. BinWise targets that moment: one search tells you the right bin and how to prep the item. We would measure whether it works in two ways the app already tracks: a user's Sort it! quiz score before and after a week of use (sorting accuracy), and their household diversion rate in My week, the share of items sent to blue, green, brown or a drop-off instead of trash. That is the same diversion rate NYC uses to track its own zero waste goal.

## Inspiration
NYC made composting mandatory for every household in 2024, so there are now four bins to get right. We kept seeing people stand over the bins and guess. Is a juice box paper? Do plastic bags go in recycling? Can chicken bones go in compost? The city's rules answer all of these, but they're spread across long web pages. We wanted the answer in one search.

## What it does
- **Find:** type any item and see the right bin, a prep tip and why. It handles other names, plurals and typos, and when a word is vague, like "box", it shows every kind of box instead of guessing.
- **Sort it!:** a 10-item game that teaches the bins and reviews what you missed.
- **My week:** log what you sorted and see your diversion rate, estimated kilograms kept out of landfill, a 7-day chart and a streak. It's private and stays on your device.
- **Bin guide:** all 120+ items grouped by bin, each with a shareable link.
- It works offline, installs on a phone, and supports dark mode, keyboard use and screen readers.

## How we built it
A static website in plain HTML, CSS and JavaScript modules, hosted free on GitHub Pages. There's no framework, no server and no API keys. The item database has 120+ items with the rules from DSNY and NYC 311. The search ranks every item by whole-word matches, prefixes, other names and typo distance (Damerau-Levenshtein), and gives extra weight to the last word of a name, since that's usually what the thing is. A service worker caches the app for offline use. The logic is covered by automated tests that run with Node's built-in test runner.

## Challenges we ran into
- Vague searches. "Box" could mean a cardboard box, a juice box (blue bin) or a pizza box. We added a confidence check: if no answer clearly wins, the app shows the choices instead of guessing wrong.
- NYC's rules have surprises: cartons go with plastic, not paper; meat and bones are allowed in compost; drinking glasses are trash. We had to check each item against DSNY's guidance.

## Accomplishments we're proud of
It answers instantly, works without signal in a building basement, and doesn't collect any data.

## What we learned
How New York's recycling streams are sorted, why contamination matters, and how to build search that forgives typos.

## What's next
- Collection-day reminders for your address.
- Spanish, Chinese and other languages spoken across NYC.
- Anonymous counts of failed searches, to know which items to add next.

## Built with
html, css, javascript, github-pages, service-worker

## AI disclosure
This project was built with Claude (by Anthropic), an AI assistant, which wrote most of the code and text. (Maria: add one sentence here on what you did yourself, such as choosing the idea, testing items and checking answers.)

---

## Demo video plan (2 to 3 minutes, no face, no voice needed)
A screen recording with captions on screen.
1. (0:00) Title card: "BinWise NYC: Which bin does it go in?" and the problem stat: 18.5% diverted.
2. (0:15) Search "juice box", then "plastic bag", then "piza box" (a typo) to show it works.
3. (0:50) Search "box" to show the "pick one" list.
4. (1:05) Tap "I sorted it", then open My week to show the diversion rate and chart.
5. (1:30) Play a few rounds of Sort it!, including one wrong answer and its explanation.
6. (2:10) Bin guide, dark mode on a phone, and offline mode.
7. (2:30) Closing card: how we'd measure impact, links.

## Three questions judges might ask
1. **Where do the rules come from, and what if they change?** From DSNY's recycling and composting guidance and NYC 311, checked December 2026. All rules live in one file (`js/items.js`), so updating an item is a one-line change, and the app links to DSNY for anything it doesn't know.
2. **How does the search handle typos?** It compares each word you type to each word in every item's names and counts the edits needed (Damerau-Levenshtein distance). Short words allow one typo, longer words two, and the first letter has to match so "foil" doesn't match "oil".
3. **How would you know it reduces waste?** By the two numbers the app already tracks: Sort it! accuracy before and after a week, and the household diversion rate in My week, which is the same measure NYC uses.
