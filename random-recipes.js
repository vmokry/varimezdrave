/*
  Shows 3 random recipes from the list right above this script, each time the page opens.
  Used for Oblíbené recepty (homepage and recepty/) and for Podobné recepty below each recipe.

  The whole list is in the HTML of the page. styles.css shows only the first 3 items,
  so this just moves 3 random ones to the top. It runs before the page is drawn.
*/

{
  const list = document.currentScript.previousElementSibling;
  const remaining = [...list.children];
  const chosen = Array.from({ length: 3 }, () =>
    remaining.splice(Math.floor(Math.random() * remaining.length), 1)[0]);
  list.prepend(...chosen);
}
