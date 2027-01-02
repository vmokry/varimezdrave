# Rules for AI agents

Vaříme zdravě is a Czech healthy cooking site by Alemari. It is plain HTML with one stylesheet and a few small scripts. There is no build step, no framework and no CMS. The `main` branch is the live site: whatever is pushed there gets published.

The [README](README.md) (in Czech) lists what each file does.

## What you can change

The author, Alemari, should be free to change her content without breaking the website.

- **Go ahead when asked:** edit texts and headings, add and edit recipes and articles, replace photos, fix links and typos.
- **Ask the question in section 1 first:** anything that changes how the site looks.
- **Explain what could break, and wait for a clear yes:** changes to the scripts (`.js`), the menu or the page structure, changes across many pages at once, and removing a page.
- **Never:** rename page folders, rewrite the git history or force-push.

Make one commit for each change, so that it is easy to undo.

## 1. Keep the design as it is

This is the most important rule. The design is finished and the same on every page. New content uses the existing look.

Before you change anything visual, stop and ask the person you work for:

> Vzhled webu navrhl Vladimir, který designu rozumí. Opravdu chcete jeho návrh změnit?

Continue only after a clear yes, and then change only what they asked for. The question applies to:

- **Fonts:** Alegreya for H1 and H2, Alegreya Sans for everything else. No other fonts.
- **Colors, font sizes and spacing:** only the variables at the top of `styles.css`.
- **Components:** reuse what other pages have (lists, boxes, buttons, labels). No new kinds.
- **Styles:** everything is in `styles.css`. No `style` attributes, no `<style>` in pages, no CSS frameworks.
- **Icons and logo:** icons come from `images/icons/`, in the same style (Phosphor). Leave the logo alone.
- **Animations:** no new ones.
- **Typography:** the rules in section 3.

Changing texts, headings, recipes or photos doesn't need the question.

### What the colors mean

**Brick red takes you somewhere. Green lets you choose or do something right here.** Readers can tell what a click will do before they click, but only if no page breaks the rule.

| What | Look | Why |
| --- | --- | --- |
| Link in text or a list | brick red, underlined | The underline shows a link even to people who can't tell red from green. |
| Link already opened, in lists | plum, underlined | It shows which recipes you have seen. The plum is dark because a faded link would look disabled. |
| Link as a button (`.button`) | solid brick red | It is still a link, just the main one in its section. |
| Button that scrolls down the page (`.scroll-down`) | beige, brick red text, arrow | It is lighter because you stay on the same page. |
| Category chip | beige, green text, no underline | You are choosing from a set. Chips are the only links that are green without an arrow, so that they look the same on the homepage and above search results. |
| Label or switch, for example "Bez lepku" | green border and a circle | The circle says it can be switched on and off. |
| Anything selected or switched on | solid green, white text | One look for "on" everywhere. Labels and switches also get a check mark, so color is not the only sign. |
| Action, for example "Vytisknout" | green border, no circle | It does something once, so there is nothing to switch on. |
| Explained ingredient (`.term`) | green, small arrow | The explanation opens right in the text and you don't leave the recipe. |

Carrot orange on a border or outline means "the keyboard is here", so don't use it for links or buttons.

## 2. Respect the author's text

- Alemari can change any of her texts. Without her request, keep her wording. Never invent ingredients, amounts, times or experiences.
- Texts for readers are in Czech. Code, file names and comments in code are in English. Page addresses and photo names stay in Czech.
- The site is always written "Vaříme zdravě". Recipes and articles are signed "Alemari" in italics (`<em>`), never bold and without a date.
- Health remarks are the author's own experience, not medical advice. Keep the notices on pages about the pancreas.
- Use the labels "Bez lepku", "Bez laktózy" and "Pro oslabenou slinivku" only when Alemari confirms them. People with health problems rely on them.
- The site takes no new comments. The old ones are an archive, so leave them as they are.
- This repository is public. Never add drafts, passwords, or readers' surnames and e-mails.

## 3. Typography

- Put a non-breaking space after one-letter words (`s`, `v`, `z`, `k`, `o`, `u`, `a`, `i`) and between a number and its unit.
- Write ranges with an en dash and no spaces, `30–40 minut`. An invisible word joiner (U+2060) follows the dash, so copy a range from an existing page.
- Use Czech quotation marks: „takto“. A paragraph or heading that starts with one gets `class="hanging-quote"`.
- Use bold in one or two places per paragraph at most. Use italics only for short phrases, never for whole paragraphs.
- Write real paragraphs, not lines split with `<br>`.

## 4. Adding a recipe

Copy a similar finished recipe, for example `jecna-buchta-s-ovocem/`, and keep its structure. Then go through the whole list:

- [ ] **Folder:** lowercase, no diacritics, hyphens. The folder name is the page address. Never rename an existing one, because old links would break.
- [ ] **Page:** title, ingredients, steps, facts (servings, time, oven) and labels are all replaced. Nothing is left from the copied recipe, including its comments and `data-date-written`.
- [ ] **Head:** `title`, `description`, `canonical`, the `og:` tags and the recipe data for Google (`application/ld+json`) match the new page.
- [ ] **Photos:** the main photo is in `images/photos/`: 1200 × 900 px (or 900 × 1200), close to the food, rather from the side than from above, with the logo in the bottom right corner. A square crop of it, 300 × 300 px and without the logo, is in `images/thumbnails/`. Photos of products stay small (`width="200"`) and have no logo. `width`, `height` and `alt` are right. Full-size photos don't belong in this repository.
- [ ] **Links:** other recipes mentioned in the text are linked. The first mention of a word from `slovnicek/` links there with `class="term"`. "Podobné recepty" has 5 to 15 recipes that really are similar and have all the labels of this one.
- [ ] **Category:** the recipe is in its list in `category/recepty/`, in alphabetical order.
- [ ] **Search:** the recipe is in `search-data.json` (see below).
- [ ] **Counts:** the total and the category count in `index.html` are right. So is the number of recipes for a weak pancreas, in `index.html` and `pri-oslabene-slinivce/`.
- [ ] **Lists of pages:** the page is in `sitemap.xml` and `README.md`.
- [ ] **English:** see section 5.

An **article** works the same way. Copy an existing article, and add it to its category and count in `clanky/index.html` instead of `category/recepty/`. Articles have no ingredients, recipe data or similar recipes. Articles in the category "Slinivka" have the label `pro-oslabenou-slinivku` in `search-data.json`, other articles have no labels.

When you **edit** a page, update every place that repeats the changed text: lists, search, `og:` tags and recipe data.

### Search data

`search-data.json` has two parts, and a new page needs both:

1. `articles`: add the page **at the end**. The other numbers depend on the order, so never insert, sort or remove entries. The label `vareni-do-30-minut` belongs to recipes that cook for 30 minutes or less.
2. `words`: every word of the page, without comments and similar recipes, points to that page. Make the keys with `toWords()` and `stem()` from `search.js`, and skip words shorter than 3 letters. The value to add is `position × 4 + place`, where position is the page's index in `articles` (from 0) and place is 2 for the title, 1 for the ingredients and category, 0 for other text. Use the highest place that fits.

Do this with a short script, not by hand.

## 5. English version

There is no English version yet, so skip this until the folder `en/` exists. From then on, every new or changed recipe and article also needs its English page, with links between the two versions, English links and English search. A page isn't finished until both languages are.

## 6. Before you publish

- Open the changed pages at phone and computer width, in Chrome and Firefox.
- Check that every link and photo works.
- Search for the new recipe by its title and by one ingredient.
- Read the diff. It should contain only what was asked for.
- Tell the person in plain words what you changed and what you weren't sure about.
