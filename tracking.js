const trackingForm = document.querySelector("#tracking-form");
const trainNumberInput = document.querySelector("#train-number");
const trackingResult = document.querySelector("#tracking-result");
const trackingDisplay = document.querySelector("#tracking-display");
const toast = document.querySelector("#toast");
let toastTimer;

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("visible"), 2800);
}

trainNumberInput.addEventListener("input", () => {
  trainNumberInput.value = trainNumberInput.value.replace(/\D/g, "").slice(0, 5);
  trainNumberInput.setCustomValidity("");
});

trackingForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const trainNumber = trainNumberInput.value.trim();
  if (!/^\d{4,5}$/.test(trainNumber)) {
    trainNumberInput.setCustomValidity("Enter a 4 or 5 digit train number.");
    trainNumberInput.reportValidity();
    trackingResult.hidden = true;
    return;
  }
  trainNumberInput.setCustomValidity("");
  trackingDisplay.textContent = trainNumber;
  trackingResult.hidden = false;
  showToast("Train number prepared. Open NTES to check the official live running status.");
});

document.querySelector("#copy-train").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(trackingDisplay.textContent);
    showToast("Train number copied to the clipboard.");
  } catch (error) {
    showToast("Could not access the clipboard. Select the train number and copy it manually.");
  }
});
