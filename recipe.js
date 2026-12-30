/*
  Recipes: the switch "Odškrtávat" for ticking off ingredients and the buttons "Vytisknout" and "Poslat".
  Nothing is stored: the switch is off again on the next page.
*/

// The ingredients are a plain list. The switch next to their heading adds a checkbox to each of them.
{
  const heading = document.querySelector(".ingredients h2");
  const items = document.querySelectorAll(".ingredients li");
  const row = document.createElement("div");
  const button = document.createElement("button");
  row.className = "ingredients-heading";
  button.type = "button";
  button.className = "tick-off";
  button.textContent = "Odškrtávat";
  button.setAttribute("aria-pressed", "false");
  heading.before(row);
  row.append(heading, button);

  // The text moves into a label with the checkbox. An open explanation (glossary.js) stays outside of it.
  const addCheckbox = item => {
    const label = document.createElement("label");
    const checkbox = document.createElement("input");
    const text = document.createElement("span");
    checkbox.type = "checkbox";
    text.append(...[...item.childNodes].filter(node => !node.matches?.(".term-note")));
    label.append(checkbox, text);
    item.prepend(label);
  };

  const removeCheckbox = item => {
    const label = item.querySelector("label");
    label.replaceWith(...label.querySelector("span").childNodes);
  };

  button.addEventListener("click", () => {
    const on = button.getAttribute("aria-pressed") !== "true";
    button.setAttribute("aria-pressed", on);
    items.forEach(on ? addCheckbox : removeCheckbox);
  });
}

document.querySelector(".print").addEventListener("click", () => window.print());

// Phones and most computers open their own menu for sharing. Elsewhere, such as in Firefox on a computer, the button copies the link.
{
  const button = document.querySelector(".share");
  const text = button.querySelector("span");
  const url = location.origin + location.pathname;

  if (!navigator.share) {
    text.textContent = "Kopírovat odkaz";
    text.setAttribute("aria-live", "polite");
  }

  button.addEventListener("click", async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: document.querySelector("h1").textContent, url });
      } else {
        await navigator.clipboard.writeText(url);
        text.textContent = "Odkaz zkopírován";
        setTimeout(() => { text.textContent = "Kopírovat odkaz"; }, 3000);
      }
    } catch {
      // The reader closed the menu, or the browser refused
    }
  });
}
