/*
  Shows random recipes from the list right above this script, each time the page opens.
  Used for Oblíbené recepty (5 on the homepage, 3 in 404.html) and for Podobné recepty below each recipe (3).

  The whole list is in the HTML of the page. styles.css shows only the first 3 or 5 items,
  so this just moves 5 random ones to the top. It runs before the page is drawn.
*/

{
  const list = document.currentScript.previousElementSibling;
  const remaining = [...list.children];
  const chosen = Array.from({ length: 5 }, () =>
    remaining.splice(Math.floor(Math.random() * remaining.length), 1)[0]);
  list.prepend(...chosen);
}
