(() => {
  if (localStorage.getItem("belowground.level5Unlocked") !== "true") {
    window.location.replace("level4.html");
  }
})();
