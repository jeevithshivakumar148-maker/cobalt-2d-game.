(() => {
  if (localStorage.getItem("belowground.level6Unlocked") !== "true") {
    window.location.replace("level5.html");
  }
})();
