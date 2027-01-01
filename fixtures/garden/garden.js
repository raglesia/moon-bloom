const notes = [
  "Thank you for saving me the last strawberry.",
  "Thank you for walking at my pace.",
  "Thank you for making quiet days glow.",
  "If I could plant one thing in every tomorrow, it would be another morning with you.",
];
document.querySelectorAll("button").forEach(
  (button, i) =>
    (button.onclick = () => {
      document.querySelector("p").textContent = notes[i];
      if (i === 3) button.textContent = "♡ With love";
    }),
);
