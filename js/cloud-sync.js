(() => {
  const read = (key, fallback = null) => {
    try { return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback; } catch { return fallback; }
  };
  const stable = value => {
    const canonical = item => {
      if (Array.isArray(item)) return item.map(canonical);
      if (item && typeof item === 'object') return Object.keys(item).sort().reduce((result, key) => { result[key] = canonical(item[key]); return result; }, {});
      return item;
    };
    return JSON.stringify(canonical(value));
  };
  const jobKey = item => String(item?.jobKey || item?.id || `${item?.title || ''}|${item?.company || ''}`).trim();
  const content = item => {
    const copy = { ...(item || {}) };
    delete copy.serverId;
    return copy;
  };
  const unique = (items, key = item => stable(content(item))) => {
    const seen = new Set();
    return (items || []).filter(item => {
      const value = key(item);
      if (!value || seen.has(value)) return false;
      seen.add(value);
      return true;
    });
  };
  const mergeKeyed = (local, cloud, preferLocal) => {
    const merged = new Map();
    const first = preferLocal ? cloud : local;
    const second = preferLocal ? local : cloud;
    [...first, ...second].forEach(item => merged.set(jobKey(item), item));
    return [...merged.values()];
  };
  const mergeObject = (local, cloud, preferLocal) => {
    const first = preferLocal ? cloud : local;
    const second = preferLocal ? local : cloud;
    const result = { ...(first || {}) };
    Object.entries(second || {}).forEach(([key, value]) => {
      if (value !== '' && value !== null && value !== undefined && (!Array.isArray(value) || value.length)) result[key] = value;
    });
    return result;
  };
  const request = async (path, options) => {
    const response = await window.ElevateAuth.request(path, options);
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `Cloud sync failed (${response.status}).`);
    return data;
  };
  const localSnapshot = () => {
    const current = read('elevate_resume_data');
    return {
      profile: read('elevate_profile_cache', {}),
      resumes: unique([...(read('elevate_saved_resumes', []) || []), ...(current ? [current] : [])]),
      jobs: read('elevateSavedJobs', []),
      applications: read('elevateApplications', []),
      career: read('elevateCareerResult'),
      letters: read('elevateLetters', [])
    };
  };
  const cloudSnapshot = async () => {
    const [profile, resumes, jobs, applications, career, letters] = await Promise.all([
      request('/profile'), request('/resumes'), request('/jobs'), request('/applications'), request('/career'), request('/letters')
    ]);
    return {
      profile: profile.profile || {},
      resumes: (resumes.resumes || []).map(item => ({ ...item.data, serverId: item.id })),
      jobs: (jobs.jobs || []).map(item => ({ ...item.data, jobKey: item.jobKey })),
      applications: (applications.applications || []).map(item => ({ ...item.data, jobKey: item.jobKey, serverId: item.id })),
      career: career.career,
      letters: (letters.letters || []).map(item => ({ ...item.data, name: item.name, serverId: item.id }))
    };
  };
  const counts = snapshot => ({
    profile: Object.values(snapshot.profile || {}).some(Boolean) ? 1 : 0,
    resumes: snapshot.resumes.length,
    jobs: snapshot.jobs.length,
    applications: snapshot.applications.length,
    career: snapshot.career ? 1 : 0,
    letters: snapshot.letters.length
  });
  const total = values => Object.values(values).reduce((sum, value) => sum + value, 0);
  const reviewKey = () => {
    const user = window.ElevateAuth?.user?.();
    return `elevate_sync_reviewed_${user?.id || user?.email || 'account'}`;
  };
  const writeLocal = snapshot => {
    localStorage.setItem('elevate_profile_cache', JSON.stringify(snapshot.profile || {}));
    localStorage.setItem('elevate_saved_resumes', JSON.stringify(snapshot.resumes || []));
    if (snapshot.resumes[0]) localStorage.setItem('elevate_resume_data', JSON.stringify(snapshot.resumes[0]));
    localStorage.setItem('elevateSavedJobs', JSON.stringify(snapshot.jobs || []));
    localStorage.setItem('elevateApplications', JSON.stringify(snapshot.applications || []));
    if (snapshot.career) localStorage.setItem('elevateCareerResult', JSON.stringify(snapshot.career));
    localStorage.setItem('elevateLetters', JSON.stringify(snapshot.letters || []));
  };
  const pushMissing = async (local, cloud, preferLocal) => {
    const cloudResumeData = new Set(cloud.resumes.map(item => stable(content(item))));
    const cloudLetterData = new Set(cloud.letters.map(item => stable(content(item))));
    for (const item of local.resumes) if (!cloudResumeData.has(stable(content(item)))) {
      await request('/resumes', { method: 'POST', body: JSON.stringify({ name: item.fullName || item.jobTitle || 'Imported resume', data: content(item) }) });
    }
    for (const item of local.letters) if (!cloudLetterData.has(stable(content(item)))) {
      await request('/letters', { method: 'POST', body: JSON.stringify({ name: item.name || 'Imported letter', data: content(item) }) });
    }
    for (const item of local.jobs) {
      const key = jobKey(item); if (!key) continue;
      if (preferLocal || !cloud.jobs.some(existing => jobKey(existing) === key)) await request('/jobs', { method: 'POST', body: JSON.stringify({ jobKey: key, data: content(item) }) });
    }
    for (const item of local.applications) {
      const key = jobKey(item); if (!key) continue;
      if (preferLocal || !cloud.applications.some(existing => jobKey(existing) === key)) await request('/applications', { method: 'POST', body: JSON.stringify({ jobKey: key, data: content(item) }) });
    }
    const mergedProfile = mergeObject(local.profile, cloud.profile, preferLocal);
    if (Object.values(mergedProfile).some(Boolean)) await request('/profile', { method: 'PUT', body: JSON.stringify(mergedProfile) });
    const selectedCareer = preferLocal ? (local.career || cloud.career) : (cloud.career || local.career);
    if (selectedCareer && (!cloud.career || preferLocal)) await request('/career', { method: 'POST', body: JSON.stringify({ data: selectedCareer }) });
  };
  const merge = async (local, cloud, preferLocal) => {
    await pushMissing(local, cloud, preferLocal);
    const refreshed = await cloudSnapshot();
    const merged = {
      profile: mergeObject(local.profile, refreshed.profile, preferLocal),
      resumes: unique([...refreshed.resumes, ...local.resumes]),
      jobs: mergeKeyed(local.jobs, refreshed.jobs, preferLocal),
      applications: mergeKeyed(local.applications, refreshed.applications, preferLocal),
      career: preferLocal ? (local.career || refreshed.career) : (refreshed.career || local.career),
      letters: unique([...refreshed.letters, ...local.letters])
    };
    writeLocal(merged);
    return merged;
  };
  const review = async () => {
    if (!window.ElevateAuth?.token() || localStorage.getItem('elevate_sync_review_pending') !== 'true') return false;
    const local = localSnapshot();
    const cloud = await cloudSnapshot();
    const localCounts = counts(local), cloudCounts = counts(cloud);
    if (!total(localCounts)) {
      writeLocal(cloud);
      localStorage.setItem(reviewKey(), 'true');
      localStorage.removeItem('elevate_sync_review_pending');
      location.reload();
      return true;
    }
    const rows = Object.keys(localCounts).map(key => `<tr><th class="text-capitalize">${key}</th><td>${localCounts[key]}</td><td>${cloudCounts[key]}</td></tr>`).join('');
    const wrapper = document.createElement('div');
    wrapper.innerHTML = `<div class="modal fade" id="syncReview" data-bs-backdrop="static" tabindex="-1" aria-labelledby="syncReviewTitle" aria-describedby="syncReviewDescription"><div class="modal-dialog modal-dialog-centered"><div class="modal-content"><div class="modal-header"><h2 class="modal-title fs-5" id="syncReviewTitle">Review your career data</h2></div><div class="modal-body"><p id="syncReviewDescription">Elevate found browser data from before you signed in. Unique items and non-empty profile fields are kept from both. Choose which version should win when the same job, application, or career result differs.</p><div class="table-responsive"><table class="table table-sm"><caption class="visually-hidden">Item counts in this browser and in your cloud account</caption><thead><tr><th scope="col">Area</th><th scope="col">This browser</th><th scope="col">Cloud</th></tr></thead><tbody>${rows}</tbody></table></div><div id="syncError" class="alert alert-danger d-none" role="alert"></div></div><div class="modal-footer"><button class="btn btn-link" data-sync-later>Not now</button><button class="btn btn-outline-primary" data-sync-cloud>Merge, prefer cloud</button><button class="btn btn-primary" data-sync-local>Merge, prefer this browser</button></div></div></div></div>`;
    document.body.appendChild(wrapper.firstElementChild);
    const element = document.getElementById('syncReview');
    const modal = bootstrap.Modal.getOrCreateInstance(element);
    const finish = () => { localStorage.setItem(reviewKey(), 'true'); localStorage.removeItem('elevate_sync_review_pending'); modal.hide(); setTimeout(() => location.reload(), 200); };
    element.querySelector('[data-sync-later]').addEventListener('click', () => modal.hide());
    for (const [selector, preferLocal] of [['[data-sync-cloud]', false], ['[data-sync-local]', true]]) element.querySelector(selector).addEventListener('click', async event => {
      const buttons = element.querySelectorAll('button'); buttons.forEach(button => { button.disabled = true; });
      event.currentTarget.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span> Merging';
      try { await merge(local, cloud, preferLocal); finish(); }
      catch (error) { const alert = element.querySelector('#syncError'); alert.textContent = error.message; alert.classList.remove('d-none'); buttons.forEach(button => { button.disabled = false; }); event.currentTarget.textContent = preferLocal ? 'Merge, prefer this browser' : 'Merge, prefer cloud'; }
    });
    modal.show();
    return true;
  };
  window.ElevateCloudSync = { localSnapshot, counts, mergeKeyed, mergeObject, review, writeLocal };
})();
