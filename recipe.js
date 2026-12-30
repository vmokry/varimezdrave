/*
  Recipes: ingredients that can be ticked off and the buttons "Vytisknout" and "Poslat".
  Nothing is stored: ticked ingredients are clear again after a reload.
*/

// The text of each ingredient moves into a label with a checkbox
for (const item of document.querySelectorAll(".ingredients li")) {
  const label = document.createElement("label");
  const checkbox = document.createElement("input");
  const text = document.createElement("span");
  checkbox.type = "checkbox";
  text.append(...item.childNodes);
  label.append(checkbox, text);
  item.append(label);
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
