// Removes only this app's own entries.
document.getElementById('erase').addEventListener('click', () => {
  for (const key of Object.keys(localStorage)) if (key.startsWith('ew.')) localStorage.removeItem(key);
  document.getElementById('erased').textContent = 'Deleted. The app will start fresh next time you open it.';
});
