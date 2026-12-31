/*
  Recipes: the switch "Odškrtávat" for ticking off ingredients and the buttons "Vytisknout" and "Poslat".
  Nothing is stored: the switch is off again on the next page.
*/

// The ingredients look like a plain list. The switch next to their heading shows a checkbox at each of them.
{
  const panel = document.querySelector(".ingredients");
  const heading = panel.querySelector("h2");
  const checkboxes = [];
  const row = document.createElement("div");
  const button = document.createElement("button");
  row.className = "ingredients-heading";
  button.type = "button";
  button.className = "tick-off";
  button.textContent = "Odškrtávat";
  button.setAttribute("aria-pressed", "false");
  heading.before(row);
  row.append(heading, button);

  // The checkboxes are there from the start, only hidden. The switch changes nothing in the layout, so the text can't move.
  for (const item of panel.querySelectorAll("li")) {
    const label = document.createElement("label");
    const checkbox = document.createElement("input");
    const text = document.createElement("span");
    checkbox.type = "checkbox";
    checkbox.disabled = true;
    text.append(...item.childNodes);
    label.append(checkbox, text);
    item.append(label);
    checkboxes.push(checkbox);
  }

  button.addEventListener("click", () => {
    const on = panel.classList.toggle("ticking");
    button.setAttribute("aria-pressed", on);
    for (const checkbox of checkboxes) {
      checkbox.disabled = !on;
      checkbox.checked = false;
    }
  });
}

document.querySelector(".print").addEventListener("click", () => window.print());

// Phones and most computers open their own menu for sharing. Elsewhere, such as in Firefox on a computer, the button copies the link.
{
  const button = document.querySelector(".share");
  const text = button.querySelector("span");
  const icon = button.querySelector("img");
  const plane = icon.src;
  const url = location.origin + location.pathname;
  let timer;

  const showCopied = copied => {
    button.classList.toggle("copied", copied);
    icon.src = copied ? plane.replace("paper-plane-tilt", "check") : plane;
    text.textContent = copied ? "Odkaz zkopírován" : "Kopírovat odkaz";
  };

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
        showCopied(true);
        clearTimeout(timer);
        timer = setTimeout(showCopied, 3000, false);
      }
    } catch {
      // The reader closed the menu, or the browser refused
    }
  });
}
