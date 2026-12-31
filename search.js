/*
  Search across all recipes and articles.

  Searches while you type, ignoring diacritics and letter case.
  Finds only articles that really contain the word, in any inflected form
  (řepa, řepy, řepou), or a word with the same meaning (brambory, erteple).
  Fixes typos only when the typed word is nowhere on the site.
  Related dishes (palačinky, omelety) are offered separately below the results.

  Above the results is a choice of everything, recipes or articles, each with a count.
  Next to it are the categories of what is selected: first those of recipes, then those of articles.
  The selection is in the page address, for example #rubrika-recepty or #rubrika-polevky,
  so the Back button works too. Everything in the address stays in Czech.

  The list of articles and their words is in search-data.json.
*/


// Words that mean the same. Each line is one group, just add more.
// All of them are searched at once, so words that are merely similar don't belong here.
const SYNONYMS = [
  'slinivka pankreas',
  'cukrovka diabetes',
  'játra jaterní',
  'brambory erteple zemáky',
  'rajče rajčata rajský paradajky',
  'mrkev mrkvový karotka',
  'lilek baklažán',
  'jáhly jahelný',
  'oves ovesný',
  'kukuřice kukuřičný',
  'jablko jablečný',
  'vejce vajec vajíčko vaječný',
  'oříšky ořechy',
  'chléb chlebík',
  'rohlík rohlíček',
  'polévka polívka',
  'mléko mlíko mléčný',
  'droždí kvasnice',
  'kvásek kváskový',
];

// Related dishes. They are not searched, only offered below the results.
const RELATED_DISHES = [
  'palačinky omelety placky lívance',
  'buchta koláč moučník bábovka dort zákusky řezy',
  'cukroví sušenky perníčky',
  'dezert puding',
  'chléb rohlíky housky',
  'kuře drůbež',
  'pomazánka paštika',
  'polévka vývar',
  'nápoj čaj koktejl limonáda',
  'zmrzlina nanuk',
  'těstoviny špagety nudle kolínka',
  'fazole fazolky',
  'jáhly proso',
  'jogurt kefír',
  'kaše müsli snídaně',
  'slinivka pankreatitida',
  'celiakie bezlepkový',
];

// Words that would be confused with others once the ending is cut off (kůra and kuře, syrový and sýr).
// The whole line counts as one word.
const EXCEPTIONS = [
  'prosím',
  'želé',
  'ovšem',
  'musela muselo museli musely',
  'porce porci porcí porcím porcích',
  'žito žita žitu žitem',
  'táč táče táči táčem táčů',
  'miso misa misem',
  'cukroví cukrovím',
  'zelný zelná zelné zelného zelnou zelném zelným',
  'režim režimu režimy režimem režimů',
  'kůra kůry kůru kůrou',
  'kuře kuřete kuřeti kuřetem kuřata kuřat kuřecí kuřecího kuřecímu kuřecím kuřecích kuřecími',
  'syrový syrová syrové syrového syrovému syrovou syrovém syrovým syrových syrovými',
];

// Words that carry no meaning in a search
const STOP_WORDS = 'a i o u v ve z ze s se k ke na do od po pro při za bez jak co je to nebo i si mi recept recepty';

// Categories of articles, all the others are categories of recipes
const ARTICLE_CATEGORIES = ['Slinivka', 'Návody', 'Suroviny', 'Pro zdraví'];

const RESULTS_PER_PAGE = 30;


/* ---------- Normalizing words ---------- */

// "Řepy" -> "repi": no diacritics, y becomes i, w becomes v
function simplify(text) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/y/g, 'i')
    .replace(/w/g, 'v')
    .replace(/mne/g, 'me');
}

function toWords(text) {
  return simplify(text).match(/[a-z]+/g) || [];
}

const ENDINGS = [
  'ovimi', 'atech', 'etem',
  'emi', 'ami', 'imi', 'ima', 'ich', 'iho', 'eho', 'emu', 'imu', 'ovi', 'ove', 'ova', 'ovi', 'ach', 'ech', 'ata',
  'em', 'im', 'om', 'am', 'um', 'ou', 'es', 'ej',
  'a', 'e', 'i', 'o', 'u',
];

const exceptions = new Map(EXCEPTIONS.flatMap(row => toWords(row).map((word, _, [first]) => [word, first])));

// "repi", "repou", "repa" -> "rep"
function stem(word) {
  if (exceptions.has(word)) return exceptions.get(word);
  for (const ending of ENDINGS) {
    if (word.endsWith(ending) && word.length - ending.length >= 3) {
      word = word.slice(0, -ending.length);
      break;
    }
  }
  return word
    .replace(/c$/, 'k')                               // polévce -> polévk
    .replace(/([^aeiou])e([kcnlr])$/, '$1$2');        // polévek -> polévk
}


/* ---------- Typos ---------- */

// Letters that are often mixed up count as half an error
const SIMILAR_LETTERS = new Set(['sz', 'zs', 'dt', 'td', 'bp', 'pb', 'vf', 'fv', 'gk', 'kg', 'hg', 'gh', 'ie', 'ei', 'uo', 'ou', 'ck', 'kc']);

// How many errors separate two words (a missing, extra, replaced or swapped letter)
function countErrors(a, b, maxErrors) {
  if (Math.abs(a.length - b.length) > maxErrors) return Infinity;
  let beforePrevious = [];
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);

  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const substitution = a[i - 1] === b[j - 1] ? 0 : SIMILAR_LETTERS.has(a[i - 1] + b[j - 1]) ? 0.5 : 1;
      row[j] = Math.min(previous[j] + 1, row[j - 1] + 1, previous[j - 1] + substitution);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        row[j] = Math.min(row[j], beforePrevious[j - 2] + 1);
      }
    }
    if (Math.min(...row) > maxErrors) return Infinity;
    beforePrevious = previous;
    previous = row;
  }
  return previous[b.length];
}


/* ---------- Searching ---------- */

const stopWords = new Set(toWords(STOP_WORDS));
const synonymGroups = SYNONYMS.map(row => new Set(toWords(row).map(stem)));
const dishGroups = RELATED_DISHES.map(row => row.split(' '));

// Dishes related to one word: "palačinka" -> omelety, placky, lívance
function relatedDishes(word) {
  const targetStem = stem(word);
  return dishGroups
    .filter(group => group.some(dish => stem(toWords(dish)[0]) === targetStem))
    .flat()
    .filter(dish => stem(toWords(dish)[0]) !== targetStem);
}

// Finds articles with one word. Returns a map: article number -> score.
function findWord(word, wordIndex) {
  const scores = new Map();
  const targetStem = stem(word);
  const isOnSite = wordStem => Object.hasOwn(wordIndex, wordStem);

  const add = (found, base) => {
    if (!isOnSite(found)) return;
    for (const entry of wordIndex[found]) {
      const index = Math.floor(entry / 4);            // article number
      const place = entry % 4;                        // 0 in the text, 1 in the ingredients, 2 in the title
      const total = base * [1, 3, 8][place];
      if (total > (scores.get(index) || 0)) scores.set(index, total);
    }
  };

  // The word in any form, its adjective (mák, makový) and words with the same meaning
  const addWord = (wordStem, base) => {
    const synonyms = synonymGroups.filter(group => group.has(wordStem)).flatMap(group => [...group]);
    for (const other of new Set([wordStem, ...synonyms])) {
      add(other, other === wordStem ? base : base * 0.8);
      add(other + 'ov', base * 0.5);
    }
  };

  // 1. the whole word
  addWord(targetStem, 10);

  // 2. the beginning of a word, to find results while typing. Short words only when there are few results, otherwise sýr would also find sirup.
  const incomplete = scores.size === 0 || (word.length < 5 && scores.size < 10);
  if (incomplete && word.length >= 2) {
    for (const other in wordIndex) {
      if (other.startsWith(word) || (targetStem.length > 3 && other.startsWith(targetStem))) add(other, 1);
    }
  }
  if (scores.size > 0 || targetStem.length < 3 || relatedDishes(word).length > 0) return scores;

  // 3. typos
  const maxErrors = targetStem.length < 4 ? 0.5 : targetStem.length < 8 ? 1 : 2;
  const closeWords = [];
  for (const other of new Set([...Object.keys(wordIndex), ...synonymGroups.flatMap(group => [...group])])) {
    const errors = Math.min(countErrors(targetStem, other, maxErrors), countErrors(word, other, maxErrors));
    if (errors <= maxErrors) closeWords.push([errors, other]);
  }
  const fewest = Math.min(...closeWords.map(([errors]) => errors));
  for (const [errors, other] of closeWords) if (errors === fewest) addWord(other, 2 - errors / 2);
  return scores;
}

// Finds articles that contain all the words and have all the switched-on labels
function search(query, labels, data) {
  labels = new Set(labels);

  // "bez lepku" and "bez laktózy" typed into the search box work like a label
  const text = simplify(query)
    .replace(/\bbez ?lepk[a-z]*/g, () => { labels.add('bez-lepku'); return ' '; })
    .replace(/\bbez ?lakto[a-z]*/g, () => { labels.add('bez-laktozy'); return ' '; });

  const words = toWords(text).filter(word => !stopWords.has(word));
  const hits = words.map(word => findWord(word, data.words));

  return data.articles
    .map((article, index) => ({ article, scores: hits.map(hit => hit.get(index) || 0) }))
    .filter(({ article, scores }) => scores.every(b => b > 0) && [...labels].every(s => article.labels.includes(s)))
    .map(({ article, scores }) => ({ article, total: scores.reduce((a, b) => a + b, 0) }))
    .sort((a, b) => b.total - a.total)
    .map(({ article }) => article);
}


// Related searches: in "buchta s mákem" it replaces buchta with koláč, bábovka and others.
// Returns pairs [dish, new query].
function relatedSearches(query) {
  return query.split(/\s+/).flatMap((part, position, parts) => {
    const word = toWords(part)[0];
    return word ? relatedDishes(word).map(dish => [dish, parts.map((original, i) => i === position ? dish : original).join(' ')]) : [];
  });
}


/* ---------- Categories ---------- */

// "Dezerty a pudingy" -> "dezerty-a-pudingy", for the page address
function toSlug(category) {
  return category.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]+/g, '-');
}

// Recipes and articles are the two sections of the site: "Polévky" -> "recepty"
const toSection = category => ARTICLE_CATEGORIES.includes(category) ? 'clanky' : 'recepty';

// Categories of the found articles with counts: first the one being typed, then by count, Ostatní last
function countCategories(articles, query) {
  const counts = new Map();
  for (const { category } of articles) counts.set(category, (counts.get(category) || 0) + 1);

  const typedWords = toWords(query).filter(word => word.length > 2);
  const isTyped = category => toWords(category).some(name => name.length > 2 && typedWords.some(word => name.startsWith(word) || stem(name) === stem(word)));

  return [...counts].sort(([a, countA], [b, countB]) =>
    isTyped(b) - isTyped(a) || (a === 'Ostatní') - (b === 'Ostatní') || countB - countA);
}


/* ---------- Page ---------- */

function setUpPage() {
  const root = new URL('.', document.currentScript.src);
  const form = document.querySelector('.search');
  const input = form.querySelector('input[type="search"]');
  const checkboxes = [...form.querySelectorAll('input[type="checkbox"]')];
  const results = document.querySelector('#results');
  const content = document.querySelector('main');

  let data;
  let siteCategories = new Map();   // "polevky" -> "Polévky"
  let visibleCount = RESULTS_PER_PAGE;

  const loadData = () => data ??= fetch(new URL('search-data.json', root))
    .then(response => response.json())
    .then(loaded => {
      siteCategories = new Map(loaded.articles.map(({ category }) => [toSlug(category), category]));
      return loaded;
    });

  const createElement = (tag, text, className) => {
    const element = document.createElement(tag);
    if (text) element.textContent = text;
    if (className) element.className = className;
    return element;
  };

  const createImage = (file, className) => {
    const element = createElement('img', '', className);
    element.src = new URL(file, root);
    element.alt = '';
    element.loading = 'lazy';
    return element;
  };

  // The selection in the page address: a category ("polevky"), a section ("recepty", "clanky"),
  // "vse" for all recipes and articles, or nothing
  const selectedCategory = () => location.hash.match(/^#rubrika-([a-z-]+)$/)?.[1];

  const selectCategory = category => {
    history.replaceState(history.state, '', location.pathname + location.search + (category ? '#rubrika-' + category : ''));
    refresh();
  };

  // One row of buttons above the results. Each button is [name, count, what it selects, is it selected].
  function choiceBar(className, label, choices) {
    const bar = createElement('div', '', className);
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', label);

    for (const [name, count, value, active] of choices) {
      const button = createElement('button', name + ' ');
      button.type = 'button';
      button.value = value;
      button.setAttribute('aria-pressed', active);
      button.append(String(count));
      button.addEventListener('click', async () => {
        // Another click on a selected category returns to its whole section
        const newValue = active && value === selectedCategory() && siteCategories.has(value) ? toSection(siteCategories.get(value)) : value;
        selectCategory(newValue);
        await render();
        results.querySelector(`[role="group"] button[value="${newValue}"]`)?.focus({ preventScroll: true });
      });
      bar.append(button);
    }
    return bar;
  }

  // Everything, recipes or articles
  function sectionBar(found, section, isSearching) {
    const countIn = name => found.filter(article => toSection(article.category) === name).length;
    return choiceBar('result-sections', 'Recepty a články', [
      ['Vše', found.length, isSearching ? '' : 'vse', !section],
      ['Recepty', countIn('recepty'), 'recepty', section === 'recepty'],
      ['Články', countIn('clanky'), 'clanky', section === 'clanky'],
    ]);
  }

  // Categories of one section
  function categoryBar(found, query, section, selected) {
    const categories = countCategories(found.filter(article => toSection(article.category) === section), query);
    // The selected category stays visible even when it has no results
    const selectedName = siteCategories.get(selected);
    if (selectedName && toSection(selectedName) === section && !categories.some(([name]) => name === selectedName)) categories.unshift([selectedName, 0]);
    return choiceBar('result-categories', section === 'recepty' ? 'Rubriky receptů' : 'Rubriky článků', categories.map(([name, count]) => [name, count, toSlug(name), name === selectedName]));
  }

  // All in one row above the results
  function filterBar(found, query, section, selected, isSearching) {
    const bar = createElement('div', '', 'result-filters');
    bar.tabIndex = -1;  // Firefox would stop at the scrolling bar itself with Tab, before the buttons in it
    bar.dataset.start = section === 'clanky' ? 'clanky' : 'recepty';   // which categories come first
    const categories = (section ? [section] : ['recepty', 'clanky']).map(name => categoryBar(found, query, name, selected));
    bar.append(sectionBar(found, section, isSearching), ...categories.filter(group => group.children.length > 0));
    return bar;
  }

  // The row with an arrow at each end that has more to scroll to. The arrows are only for a mouse:
  // a keyboard moves through the buttons themselves, and styles.css hides the arrows on touch screens.
  function withArrows(bar) {
    const wrapper = createElement('div', '', 'result-scroller');
    const arrow = direction => {
      const button = createElement('button', '', 'result-arrow');
      button.type = 'button';
      button.tabIndex = -1;
      button.setAttribute('aria-hidden', 'true');
      button.addEventListener('click', () => bar.scrollBy({
        left: direction * bar.clientWidth * 0.7,
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      }));
      return button;
    };
    const back = arrow(-1);
    const forward = arrow(1);
    const update = () => {
      back.hidden = bar.scrollLeft < 2;
      forward.hidden = bar.scrollLeft + bar.clientWidth > bar.scrollWidth - 2;
    };
    bar.addEventListener('scroll', update, { passive: true });
    new ResizeObserver(update).observe(bar);    // also runs once the row is on the page
    wrapper.append(bar, back, forward);
    return wrapper;
  }

  // Links to related dishes with counts, or nothing
  function relatedBar(query, labels, fromCategory, loaded) {
    const suggestions = relatedSearches(query)
      .map(([dish, newQuery]) => [dish, newQuery, fromCategory(search(newQuery, labels, loaded)).length])
      .filter(([, , count]) => count > 0);
    if (suggestions.length === 0) return [];

    const bar = createElement('p', 'Podobné:', 'related-searches');
    for (const [dish, newQuery, count] of suggestions) {
      const button = createElement('button', dish + ' ');
      button.type = 'button';
      button.append(String(count));
      button.addEventListener('click', () => {
        input.value = newQuery;
        refreshAndScroll();
      });
      bar.append(button);
    }
    return [bar];
  }

  // One result: small photo, title and facts (servings, time, oven temperature)
  function row(article) {
    const item = createElement('li');
    const text = createElement('div');
    const link = createElement('a', article.title);
    link.href = article.url.startsWith('http') ? article.url : new URL(article.url, root);
    text.append(link);

    if (article.facts) {
      const facts = createElement('ul', '', 'facts');
      for (const [icon, description] of article.facts) {
        const fact = createElement('li');
        fact.append(createImage(`images/icons/${icon}.svg`), description);
        facts.append(fact);
      }
      text.append(facts);
    } else {
      text.append(createElement('p', article.category));
    }

    // Without a photo, show the site symbol
    item.append(article.photo ? createImage(article.photo) : createImage('images/symbol.svg', 'no-photo'), text);
    return item;
  }

  async function render() {
    const query = input.value.trim();
    const labels = checkboxes.filter(p => p.checked).map(p => p.value);
    const selected = selectedCategory();
    const isSearching = query.length > 1 || labels.length > 0;
    const showResults = isSearching || Boolean(selected);

    results.hidden = !showResults;
    content.hidden = showResults;
    if (!showResults) return;

    let loaded, everywhere;
    try {
      loaded = await loadData();
      everywhere = search(query.length > 1 ? query : '', labels, loaded);
    } catch {
      data = undefined;
      results.replaceChildren(createElement('p', 'Vyhledávání se nepodařilo načíst. Zkuste to prosím znovu.'));
      return;
    }
    if (query !== input.value.trim() || selected !== selectedCategory()) return;       // the user has typed more in the meantime

    const inCategory = siteCategories.has(selected);
    const section = inCategory ? toSection(siteCategories.get(selected)) : ['recepty', 'clanky'].find(name => name === selected);
    const fromCategory = articles => articles.filter(({ category }) =>
      inCategory ? toSlug(category) === selected : !section || toSection(category) === section);
    const found = fromCategory(everywhere);
    if (selected && query.length < 2) found.sort((a, b) => a.title.localeCompare(b.title, 'cs'));

    const count = found.length;
    const heading = count === 0 ? 'Nic jsme nenašli' : count === 1 ? 'Nalezen 1 výsledek' : count < 5 ? `Nalezeny ${count} výsledky` : `Nalezeno ${count} výsledků`;
    const list = createElement('ul', '', 'listing');
    list.append(...found.slice(0, visibleCount).map(row));
    const previousBar = results.querySelector('.result-filters');
    const previousScroll = previousBar?.scrollLeft;
    const bar = everywhere.length || section ? filterBar(everywhere, query, section, selected, isSearching) : null;
    results.replaceChildren(...(bar ? [withArrows(bar)] : []), createElement('h2', heading), list);

    // The row keeps its scroll position and the selected category is always visible
    if (bar && previousBar?.dataset.start === bar.dataset.start) bar.scrollLeft = previousScroll;
    const active = bar?.querySelector('.result-categories [aria-pressed="true"]');
    if (active) {
      const bounds = bar.getBoundingClientRect();
      const { left, right } = active.getBoundingClientRect();
      const edge = parseFloat(getComputedStyle(bar).paddingLeft);   // where the arrows are
      if (left < bounds.left + edge || right > bounds.right - edge) bar.scrollLeft += left - bounds.left - edge;
    }

    const related = query.length > 1 ? relatedBar(query, labels, fromCategory, loaded) : [];
    if (count === 0 && section && everywhere.length > 0) {
      const allButton = createElement('button', `Zobrazit všechny výsledky (${everywhere.length})`);
      allButton.type = 'button';
      allButton.addEventListener('click', () => selectCategory(''));
      results.append(createElement('p', inCategory ? 'V této rubrice nic takového není.' : section === 'recepty' ? 'Mezi recepty nic takového není.' : 'Mezi články nic takového není.'), allButton);
    } else if (count === 0 && related.length === 0) {
      results.append(createElement('p', 'Zkuste jiné slovo nebo vypněte některý štítek.'));
    }
    if (count > visibleCount) {
      const moreButton = createElement('button', 'Zobrazit další');
      moreButton.type = 'button';
      moreButton.addEventListener('click', () => { visibleCount += RESULTS_PER_PAGE; render(); });
      results.append(moreButton);
    }
    results.append(...related);
  }

  const refresh = () => { visibleCount = RESULTS_PER_PAGE; return render(); };

  // For links that start a search. The page is too short to scroll all the way to the search bar until the results are in it.
  const refreshAndScroll = async () => {
    await refresh();
    form.scrollIntoView({ behavior: 'instant' });  // the page has changed, so there is nothing to glide over
  };

  input.addEventListener('focus', () => loadData().catch(() => { data = undefined; }));
  form.addEventListener('input', refresh);
  form.addEventListener('submit', event => { event.preventDefault(); input.blur(); });

  // Remembers the search so it stays the same after coming back from a recipe with the Back button
  const rememberSearch = () => history.replaceState({ query: input.value, labels: checkboxes.filter(p => p.checked).map(p => p.value) }, '');
  results.addEventListener('click', rememberSearch);

  // A link with a label, for example /#bez-lepku, or a return to the remembered search
  const applyAddress = () => {
    if (history.state?.labels) {
      input.value = history.state.query;
      checkboxes.forEach(p => { p.checked = history.state.labels.includes(p.value); });
    }
    const checkbox = checkboxes.find(p => '#' + p.value === location.hash);
    if (checkbox) checkbox.checked = true;
    refresh();
  };
  window.addEventListener('hashchange', applyAddress);
  window.addEventListener('pageshow', applyAddress);

  // Category links on the page open directly in search. Without JavaScript or in a new tab they lead to their own page.
  document.querySelectorAll('.categories a[href*="category/recepty/"]').forEach(link => link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    rememberSearch();
    location.hash = 'rubrika-' + toSlug(link.textContent);
    refreshAndScroll();
  }));

  // Links on the page that search right away: data-label switches a label on, data-search fills in a word
  document.addEventListener('click', event => {
    const link = event.target.closest('[data-label], [data-search]');
    if (!link) return;
    event.preventDefault();
    const { label, search } = link.dataset;
    if (label) checkboxes.find(p => p.value === label).checked = true;
    if (search) input.value = search;
    refreshAndScroll();
  });
}

// Links within a page glide to their place. It always takes the same short time, because scroll-behavior: smooth
// in CSS is too slow on long pages and its speed can't be changed.
const GLIDE_TIME = 400;  // ms

function glideToTarget(event) {
  const link = event.target.closest('a[href^="#"]');
  const target = link && document.getElementById(link.hash.slice(1));
  if (!target || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  event.preventDefault();
  if (location.hash !== link.hash) history.pushState(null, '', link.href);   // now, so that Back returns to this place

  const from = scrollY;
  const start = performance.now();
  const space = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
  const stopped = new AbortController();  // the reader starts scrolling or clicks elsewhere
  for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
    addEventListener(type, () => stopped.abort(), { signal: stopped.signal, passive: true });
  }

  const step = now => {
    if (stopped.signal.aborted) return;
    const time = Math.min(Math.max(now - start, 0) / GLIDE_TIME, 1);
    if (time === 1) {
      stopped.abort();
      location.replace(link.href);   // the browser finishes the job: exact place, :target and focus
      return;
    }
    const eased = time < 0.5 ? 4 * time ** 3 : 1 - (2 - 2 * time) ** 3 / 2;
    // Measured again every time, because photos can load on the way
    const to = Math.min(target.getBoundingClientRect().top + scrollY - space, document.documentElement.scrollHeight - innerHeight);
    scrollTo(0, from + (to - from) * eased);
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

if (typeof document !== 'undefined') {
  setUpPage();
  document.addEventListener('click', glideToTarget);
  // Safari on iPhone and iPad shows :active (a pressed button) only on pages that listen to touches
  document.addEventListener('touchstart', () => {}, { passive: true });
}
