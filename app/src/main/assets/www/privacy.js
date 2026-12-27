// Removes only this app's own entries.
document.getElementById('erase').addEventListener('click', () => {
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith('ew.')) localStorage.removeItem(key);
  } catch { /* This browser blocks saved data, so there is nothing to delete. */ }
  document.getElementById('erased').textContent = 'Deleted. The app will start fresh next time you open it.';
});
