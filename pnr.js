const pnrForm = document.querySelector("#pnr-form");
const pnrInput = document.querySelector("#pnr-number");
const pnrResult = document.querySelector("#pnr-result");
const pnrDisplay = document.querySelector("#pnr-display");
const toast = document.querySelector("#toast");
let toastTimer;

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("visible"), 2800);
}

pnrInput.addEventListener("input", () => {
  pnrInput.value = pnrInput.value.replace(/\D/g, "").slice(0, 10);
  pnrInput.setCustomValidity("");
});

pnrForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const pnr = pnrInput.value.trim();
  if (!/^\d{10}$/.test(pnr)) {
    pnrInput.setCustomValidity("Enter exactly 10 digits.");
    pnrInput.reportValidity();
    pnrResult.hidden = true;
    return;
  }
  pnrInput.setCustomValidity("");
  pnrDisplay.textContent = pnr;
  pnrResult.hidden = false;
  showToast("PNR prepared. Open the official enquiry to check its status.");
});

document.querySelector("#copy-pnr").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(pnrDisplay.textContent);
    showToast("PNR copied to the clipboard.");
  } catch (error) {
    showToast("Could not access the clipboard. Select the PNR and copy it manually.");
  }
});
