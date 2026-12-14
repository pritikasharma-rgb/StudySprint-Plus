/* Applies the saved theme before first paint. External so the CSP can forbid inline scripts. */
(function () {
  try {
    var saved = localStorage.getItem('studysprint.theme');
    document.documentElement.dataset.theme = ['light', 'dark', 'midnight', 'mocha', 'ocean', 'paper', 'rosewood'].indexOf(saved) >= 0 ? saved : 'light';
  } catch (e) { /* storage blocked: the default theme stays */ }
})();
