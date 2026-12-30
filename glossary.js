/*
  Explanations of unusual ingredients: a green link with a chevron opens a box right below, another click closes it.

  The texts are only in one place, on the page slovnicek/index.html. This script takes them from there.
  Without JavaScript the link simply leads to that page.
*/

{
  const page = new URL("slovnicek/", document.currentScript.src);

  // Loaded in advance so that the box opens right away
  const glossary = fetch(page, { priority: "low" })
    .then(response => response.ok ? response.text() : Promise.reject(response.status))
    .then(html => new DOMParser().parseFromString(html, "text/html"));
  glossary.catch(() => {});

  const createLink = (text, href) => {
    const link = document.createElement("a");
    link.textContent = text;
    link.href = href;
    return link;
  };

  const createNote = async (link, id) => {
    const term = (await glossary).getElementById(id);
    const word = term.querySelector("[data-search]").dataset.search;
    const search = createLink("Recepty: " + word, "#hledat");
    search.dataset.search = word;          // search.js takes care of the click
    const links = document.createElement("p");
    links.append(search, " · ", createLink("Slovníček", link.href));

    const note = document.createElement("div");
    note.className = "term-note";
    note.id = "term-" + id;
    note.hidden = true;
    note.append(...term.querySelectorAll("p:not(.source)"), links);

    const block = link.closest("li, p");
    if (block.matches("li")) block.append(note);
    else block.after(note);
    link.setAttribute("aria-controls", note.id);
    return note;
  };

  for (const link of document.querySelectorAll("a.term")) {
    let note;
    link.setAttribute("role", "button");
    link.setAttribute("aria-expanded", "false");

    link.addEventListener("click", async event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey) return;
      event.preventDefault();
      try {
        note ??= createNote(link, link.hash.slice(1));
        const box = await note;
        box.hidden = !box.hidden;
        link.setAttribute("aria-expanded", !box.hidden);
      } catch {
        location.href = link.href;
      }
    });

    // Buttons also react to the space bar
    link.addEventListener("keydown", event => {
      if (event.key !== " ") return;
      event.preventDefault();
      link.click();
    });
  }
}
