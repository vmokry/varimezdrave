/*
  Oblíbené recepty: shows 3 random recipes from the list each time the page opens.

  The whole list is written in index.html and recepty/index.html, to swap a recipe change it in both.
  styles.css shows only the first 3 items, so this just moves 3 random ones to the top.
  The script tag sits right below the list, so the change happens before the page is drawn.
*/

{
  const list = document.querySelector('.favorites');
  const remaining = [...list.children];
  const chosen = Array.from({ length: 3 }, () =>
    remaining.splice(Math.floor(Math.random() * remaining.length), 1)[0]);
  list.prepend(...chosen);
}
