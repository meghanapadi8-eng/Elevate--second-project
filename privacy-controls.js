(() => {
  const status = document.getElementById('deleteDataStatus');
  const clearButton = document.getElementById('clearBrowserData');
  const accountButton = document.getElementById('deleteAccountData');
  const legacyKeys = new Set(['resumeData']);

  function localKeys() {
    return Object.keys(localStorage).filter(key => key.toLowerCase().startsWith('elevate') || legacyKeys.has(key));
  }

  function clearLocalData() {
    const keys = localKeys();
    keys.forEach(key => localStorage.removeItem(key));
    sessionStorage.clear();
    return keys.length;
  }

  clearButton?.addEventListener('click', () => {
    if (!confirm('Clear all Elevate data stored in this browser? This cannot be undone.')) return;
    const count = clearLocalData();
    status.textContent = count ? 'Elevate data was cleared from this browser.' : 'No Elevate data was stored in this browser.';
    window.ElevateAuth?.updateNav();
  });

  if (!window.ElevateAuth?.token()) {
    accountButton.disabled = true;
    accountButton.title = 'Sign in to delete cloud data';
  }

  accountButton?.addEventListener('click', async () => {
    const phrase = prompt('This permanently deletes your account and cloud data. Type DELETE to continue.');
    if (phrase !== 'DELETE') {
      status.textContent = 'Account deletion cancelled.';
      return;
    }
    accountButton.disabled = true;
    status.textContent = 'Deleting account and cloud data…';
    try {
      const response = await window.ElevateAuth.request('/auth/account', {method: 'DELETE'});
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Account deletion failed.');
      clearLocalData();
      status.textContent = 'Your account, cloud records, and this browser’s Elevate data were deleted.';
      setTimeout(() => location.href = 'index.html', 1200);
    } catch (error) {
      status.textContent = error.message || 'Account deletion failed. Your browser data was not cleared.';
      accountButton.disabled = false;
    }
  });
})();
