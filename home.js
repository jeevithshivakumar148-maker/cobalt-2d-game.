(() => {
  const start = document.querySelector("#campaign-start");
  const progressionKeys = [
    "belowground.level2Unlocked",
    "belowground.level3Unlocked",
    "belowground.level4Unlocked",
    "belowground.level5Unlocked",
    "belowground.level6Unlocked",
    "belowground.level7Unlocked",
    "belowground.gameComplete"
  ];

  start.addEventListener("click", (event) => {
    event.preventDefault();
    progressionKeys.forEach((key) => localStorage.removeItem(key));
    window.location.assign(start.href);
  });
})();
