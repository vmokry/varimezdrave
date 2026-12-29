/*
  The button "Nezhasínat displej" in recipes: the phone or tablet does not turn its screen off while cooking.

  The button is hidden in the HTML and appears only in browsers that can do this (Screen Wake Lock API).
  Nothing is stored: it is off again on the next page.
*/

if ("wakeLock" in navigator) {
  const button = document.currentScript.previousElementSibling;
  let on = false;
  let lock = null;
  let requesting = false;

  const show = value => {
    on = value;
    button.setAttribute("aria-pressed", on);
  };

  const keepScreenOn = async () => {
    if (!on || lock || requesting || document.visibilityState !== "visible") return;
    requesting = true;
    try {
      const newLock = await navigator.wakeLock.request("screen");
      lock = newLock;
      newLock.addEventListener("release", () => {
        lock = null;
        // Ended by the device itself, for example when the battery is low
        if (document.visibilityState === "visible") show(false);
      });
      if (!on) newLock.release();
    } catch {
      // Refused, for example in a low power mode. If the page was just hidden, try again when it is back.
      if (document.visibilityState === "visible") show(false);
    } finally {
      requesting = false;
    }
  };

  button.addEventListener("click", () => {
    show(!on);
    if (on) keepScreenOn();
    else lock?.release();
  });

  // The browser lets the screen go when the reader switches to another app, so ask again when they return
  document.addEventListener("visibilitychange", keepScreenOn);

  button.hidden = false;
}
