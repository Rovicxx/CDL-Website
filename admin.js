// Admin page (admin.html). Uses SUPABASE_URL, SUPABASE_KEY, escapeHtml and safeImageUrl from scripts.js.
// This page only hides the tools from the public site; the database's Row Level Security
// policies (supabase/security.sql) are what actually restrict who can publish.
// By design there is no delete feature: published activities and photos are never removed from here.

const ADMIN_SESSION_KEY = 'cdl_admin_session';
const IMAGE_BUCKET = 'activity-images';
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_PHOTOS = 10;
const IMAGE_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

// Client-side cooldown for the sign-in form. This only slows down the form;
// the server-side limit is Supabase Auth's own rate limiting.
const LOGIN_COOLDOWN_KEY = 'cdl_admin_login_attempts';
const LOGIN_COOLDOWN_MINUTES = [0, 0, 1, 3, 5, 15, 30]; // after the 1st..7th+ failure

function readLoginAttempts() {
    try {
        const data = JSON.parse(localStorage.getItem(LOGIN_COOLDOWN_KEY));
        if (data && typeof data.failures === 'number') return data;
    } catch (err) { /* storage unavailable */ }
    return { failures: 0, lockedUntil: 0 };
}

function writeLoginAttempts(data) {
    try {
        if (data.failures === 0) localStorage.removeItem(LOGIN_COOLDOWN_KEY);
        else localStorage.setItem(LOGIN_COOLDOWN_KEY, JSON.stringify(data));
    } catch (err) { /* storage unavailable */ }
}

function recordLoginFailure() {
    const data = readLoginAttempts();
    data.failures += 1;
    const index = Math.min(data.failures, LOGIN_COOLDOWN_MINUTES.length) - 1;
    data.lockedUntil = Date.now() + LOGIN_COOLDOWN_MINUTES[index] * 60 * 1000;
    writeLoginAttempts(data);
}

// Session is kept in sessionStorage, so it ends when the tab is closed.
function loadSession() {
    try { return JSON.parse(sessionStorage.getItem(ADMIN_SESSION_KEY)); } catch (err) { return null; }
}

function saveSession(session) {
    try {
        if (session) sessionStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(session));
        else sessionStorage.removeItem(ADMIN_SESSION_KEY);
    } catch (err) { /* storage unavailable */ }
}

function sessionFromAuth(authData) {
    return {
        access_token: authData.access_token,
        refresh_token: authData.refresh_token,
        expires_at: Date.now() + (authData.expires_in || 3600) * 1000,
        user_id: authData.user && authData.user.id,
        email: authData.user && authData.user.email
    };
}

document.addEventListener('DOMContentLoaded', function () {
    const statusBox = document.getElementById('admin-status');
    const loginView = document.getElementById('login-view');
    const dashboardView = document.getElementById('dashboard-view');
    const loginForm = document.getElementById('login-form');
    const loginSubmit = document.getElementById('login-submit');
    const signOutBtn = document.getElementById('sign-out-btn');
    const userEmail = document.getElementById('admin-user-email');
    const activityForm = document.getElementById('activity-form');
    const activitySubmit = document.getElementById('activity-submit');
    const photoInput = document.getElementById('activity-photo');
    const photoPreview = document.getElementById('activity-photo-preview');
    const photoCountLabel = document.getElementById('activity-photo-count');
    const activityList = document.getElementById('activity-list');
    const refreshBtn = document.getElementById('refresh-btn');

    let session = loadSession();
    // If photos uploaded but saving the activity failed, reuse them on retry instead of uploading again.
    let uploadedPhotos = new Map(); // File -> public URL

    function showStatus(message, kind) {
        const styles = {
            error: 'border-red-200 bg-red-50 text-red-800',
            success: 'border-green-200 bg-green-50 text-green-800',
            info: 'border-gray-200 bg-white text-gray-700'
        };
        statusBox.className = `mb-6 rounded-xl border px-4 py-3 text-sm ${styles[kind] || styles.info}`;
        statusBox.textContent = message;
    }

    function clearStatus() {
        statusBox.className = 'hidden';
        statusBox.textContent = '';
    }

    function showLogin() {
        dashboardView.classList.add('hidden');
        loginView.classList.remove('hidden');
        signOutBtn.classList.add('hidden');
        userEmail.textContent = '';
    }

    function showDashboard() {
        loginView.classList.add('hidden');
        dashboardView.classList.remove('hidden');
        signOutBtn.classList.remove('hidden');
        userEmail.textContent = session.email || '';
        loadActivities();
    }

    async function refreshSession() {
        const response = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
            method: 'POST',
            headers: { 'apikey': SUPABASE_KEY, 'Content-Type': 'application/json' },
            body: JSON.stringify({ refresh_token: session.refresh_token })
        });
        if (!response.ok) throw new Error('expired');
        session = sessionFromAuth(await response.json());
        saveSession(session);
    }

    // Returns a valid access token, refreshing it when it is about to expire.
    async function getAccessToken() {
        if (!session) throw new Error('expired');
        if (session.expires_at - Date.now() < 60 * 1000) await refreshSession();
        return session.access_token;
    }

    function endSession(message) {
        session = null;
        saveSession(null);
        showLogin();
        if (message) showStatus(message, 'info');
    }

    async function authHeaders(extra) {
        const token = await getAccessToken();
        return Object.assign({ 'apikey': SUPABASE_KEY, 'Authorization': `Bearer ${token}` }, extra || {});
    }

    // Checks the staff allowlist via the is_admin() database function from supabase/security.sql.
    // Returns null when the function is not installed yet (Row Level Security still applies).
    async function checkIsAdmin() {
        const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/is_admin`, {
            method: 'POST',
            headers: await authHeaders({ 'Content-Type': 'application/json' }),
            body: '{}'
        });
        if (!response.ok) return null;
        return (await response.json()) === true;
    }

    // ---- Sign in / out ----

    loginForm.addEventListener('submit', async function (event) {
        event.preventDefault();
        clearStatus();

        const attempts = readLoginAttempts();
        if (attempts.lockedUntil > Date.now()) {
            const minutes = Math.ceil((attempts.lockedUntil - Date.now()) / 60000);
            showStatus(`Too many failed sign-in attempts. Please wait ${minutes} minute${minutes === 1 ? '' : 's'} and try again.`, 'error');
            return;
        }

        const email = document.getElementById('login-email').value.trim().toLowerCase();
        const password = document.getElementById('login-password').value;
        loginSubmit.disabled = true;

        try {
            const response = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
                method: 'POST',
                headers: { 'apikey': SUPABASE_KEY, 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password })
            });
            if (response.status === 429) {
                showStatus('Too many sign-in attempts. Please try again later.', 'error');
                return;
            }
            if (!response.ok) {
                recordLoginFailure();
                showStatus('Sign-in failed. Please check your email and password.', 'error');
                return;
            }
            writeLoginAttempts({ failures: 0, lockedUntil: 0 });
            session = sessionFromAuth(await response.json());
            saveSession(session);

            if (await checkIsAdmin() === false) {
                await signOut();
                showStatus('This account does not have admin access.', 'error');
                return;
            }
            loginForm.reset();
            showDashboard();
        } catch (err) {
            console.error('Sign-in error:', err.message);
            showStatus('Could not reach the server. Please check your connection.', 'error');
        } finally {
            loginSubmit.disabled = false;
        }
    });

    async function signOut() {
        const token = session && session.access_token;
        endSession();
        if (token) {
            fetch(`${SUPABASE_URL}/auth/v1/logout`, {
                method: 'POST',
                headers: { 'apikey': SUPABASE_KEY, 'Authorization': `Bearer ${token}` }
            }).catch(() => {});
        }
    }

    signOutBtn.addEventListener('click', function () {
        clearStatus();
        signOut();
    });

    // ---- Published activities (read-only) ----

    function renderActivities(activities) {
        activityList.replaceChildren();
        if (!activities.length) {
            const empty = document.createElement('li');
            empty.className = 'px-6 py-8 text-sm text-gray-500 text-center';
            empty.textContent = 'No activities published yet.';
            activityList.appendChild(empty);
            return;
        }
        activities.forEach(activity => {
            const item = document.createElement('li');
            item.className = 'px-6 py-4 flex items-center gap-4';

            const image = document.createElement('img');
            image.src = safeImageUrl(activity.image_url, 'images/OIP-17.png');
            image.alt = '';
            image.loading = 'lazy';
            image.className = 'w-16 h-16 rounded-lg object-cover border border-gray-200 bg-gray-50 flex-shrink-0';

            const text = document.createElement('div');
            text.className = 'min-w-0';
            const title = document.createElement('p');
            title.className = 'text-sm font-semibold text-deepCharcoal truncate';
            title.textContent = activity.title || 'Untitled activity';
            const meta = document.createElement('p');
            meta.className = 'text-xs text-gray-500 mt-0.5';
            const date = activity.date ? new Date(activity.date).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : '';
            const photoCount = Array.isArray(activity.image_urls) ? activity.image_urls.length : 0;
            meta.textContent = [date, activity.location, photoCount > 1 ? `${photoCount} photos` : ''].filter(Boolean).join(' · ');
            text.append(title, meta);

            item.append(image, text);
            activityList.appendChild(item);
        });
    }

    async function loadActivities() {
        try {
            const response = await fetch(`${SUPABASE_URL}/rest/v1/project_activities?select=*&order=date.desc&limit=100`, {
                headers: { 'apikey': SUPABASE_KEY, 'Authorization': `Bearer ${SUPABASE_KEY}` }
            });
            if (!response.ok) throw new Error(`status ${response.status}`);
            renderActivities(await response.json());
        } catch (err) {
            console.error('Could not load activities:', err.message);
            activityList.innerHTML = '<li class="px-6 py-8 text-sm text-gray-500 text-center">Could not load activities.</li>';
        }
    }

    refreshBtn.addEventListener('click', loadActivities);

    // ---- Photo selection ----

    function validatePhoto(file) {
        if (!IMAGE_TYPES[file.type]) return 'Photo must be a JPG, PNG or WebP image.';
        const extension = (file.name.split('.').pop() || '').toLowerCase();
        if (!['jpg', 'jpeg', 'png', 'webp'].includes(extension)) return 'Photo must have a .jpg, .png or .webp file name.';
        if (file.size > MAX_IMAGE_BYTES) return 'Photo must be 5 MB or smaller.';
        return null;
    }

    // Returns an error message for the first problem in the selection, or null.
    function validatePhotos(files) {
        if (files.length > MAX_PHOTOS) return `Please choose at most ${MAX_PHOTOS} photos.`;
        for (const file of files) {
            const problem = validatePhoto(file);
            if (problem) return `${file.name}: ${problem}`;
        }
        return null;
    }

    // The photos chosen for the report being drafted. Each pick of the file input adds to this list
    // (up to MAX_PHOTOS); the ✕ on a thumbnail takes a photo back out of the draft before publishing.
    // Removing here never touches anything already uploaded or published.
    let selectedPhotos = []; // [{ file, url }] in display order; the first one is the cover

    function clearPreview() {
        selectedPhotos.forEach(photo => URL.revokeObjectURL(photo.url));
        selectedPhotos = [];
        renderSelectedPhotos();
    }

    function removeSelectedPhoto(index) {
        const [removed] = selectedPhotos.splice(index, 1);
        if (removed) URL.revokeObjectURL(removed.url);
        clearStatus();
        renderSelectedPhotos();
    }

    function renderSelectedPhotos() {
        photoPreview.replaceChildren();
        photoCountLabel.textContent = `${selectedPhotos.length} of ${MAX_PHOTOS} photos selected`;
        photoInput.disabled = selectedPhotos.length >= MAX_PHOTOS;
        if (!selectedPhotos.length) {
            photoPreview.classList.add('hidden');
            return;
        }
        selectedPhotos.forEach((photo, index) => {
            const figure = document.createElement('div');
            figure.className = 'relative';
            const image = document.createElement('img');
            image.src = photo.url;
            image.alt = `Selected photo ${index + 1}: ${photo.file.name}`;
            image.title = photo.file.name;
            image.className = 'w-full h-24 object-cover rounded-lg border border-gray-200';
            figure.appendChild(image);
            if (index === 0) {
                const badge = document.createElement('span');
                badge.className = 'absolute top-1 left-1 bg-caritasCrimson text-white text-[10px] font-semibold px-1.5 py-0.5 rounded';
                badge.textContent = 'Cover';
                figure.appendChild(badge);
            }
            const remove = document.createElement('button');
            remove.type = 'button';
            remove.className = 'absolute top-1 right-1 w-6 h-6 flex items-center justify-center rounded-full bg-gray-900/80 hover:bg-caritasCrimson text-white text-xs leading-none';
            remove.textContent = '✕';
            remove.title = 'Remove this photo';
            remove.setAttribute('aria-label', `Remove photo ${index + 1} (${photo.file.name})`);
            remove.addEventListener('click', () => removeSelectedPhoto(index));
            figure.appendChild(remove);
            photoPreview.appendChild(figure);
        });
        photoPreview.classList.remove('hidden');
    }

    photoInput.addEventListener('change', function () {
        const files = Array.from(photoInput.files);
        // Clear the input so the same file can be picked again after removing it.
        photoInput.value = '';
        if (!files.length) return;

        const problems = [];
        for (const file of files) {
            const problem = validatePhoto(file);
            if (problem) { problems.push(`${file.name}: ${problem}`); continue; }
            if (selectedPhotos.length >= MAX_PHOTOS) {
                problems.push(`Only ${MAX_PHOTOS} photos can be added to one report; the rest were not added.`);
                break;
            }
            selectedPhotos.push({ file, url: URL.createObjectURL(file) });
        }
        if (problems.length) showStatus(problems.join(' '), 'error');
        else clearStatus();
        renderSelectedPhotos();
    });

    activityForm.addEventListener('reset', function () {
        clearPreview();
        uploadedPhotos = new Map();
    });

    // Uploads to the public activity-images bucket under a generated name; returns the public URL.
    // Names are unique and never overwritten (x-upsert false), so browsers and the Supabase CDN can cache them for a year.
    async function uploadPhoto(file) {
        if (uploadedPhotos.has(file)) return uploadedPhotos.get(file);

        const path = `${new Date().getFullYear()}/${crypto.randomUUID()}.${IMAGE_TYPES[file.type]}`;
        const response = await fetch(`${SUPABASE_URL}/storage/v1/object/${IMAGE_BUCKET}/${path}`, {
            method: 'POST',
            headers: await authHeaders({ 'Content-Type': file.type, 'Cache-Control': '31536000', 'x-upsert': 'false' }),
            body: file
        });
        if (!response.ok) {
            console.error('Photo upload failed with status', response.status);
            throw new Error(response.status === 401 || response.status === 403
                ? 'This account is not allowed to upload photos.'
                : `The photo "${file.name}" could not be uploaded. Please try again.`);
        }
        const url = `${SUPABASE_URL}/storage/v1/object/public/${IMAGE_BUCKET}/${path}`;
        uploadedPhotos.set(file, url);
        return url;
    }

    // ---- Preview ----
    // Shows the draft the way the home page renders it (card + "View Full Report" modal),
    // using the selected photos locally. Nothing is uploaded or saved until Publish.

    const previewModal = document.getElementById('preview-modal');
    const previewBtn = document.getElementById('activity-preview-btn');
    const PREVIEW_FALLBACK_IMAGE = 'https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?auto=format&fit=crop&w=1200&q=80';

    // Like safeImageUrl, but also allows the blob: URLs of photos selected on this page.
    function previewImageUrl(value) {
        if (typeof value === 'string' && value.startsWith('blob:')) return value;
        return safeImageUrl(value, PREVIEW_FALLBACK_IMAGE);
    }

    function formatActivityDate(value) {
        if (!value) return 'No date set';
        // Parse yyyy-mm-dd as a local date so the day does not shift by time zone.
        const [year, month, day] = value.split('-').map(Number);
        return new Date(year, month - 1, day).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    }

    function readDraft() {
        const imageLink = document.getElementById('activity-image-url').value.trim();
        return {
            title: document.getElementById('activity-title').value.trim(),
            description: document.getElementById('activity-description').value.trim(),
            location: document.getElementById('activity-location').value.trim(),
            date: document.getElementById('activity-date').value,
            photos: selectedPhotos.length ? selectedPhotos.map(photo => photo.url) : (imageLink ? [imageLink] : [])
        };
    }

    function renderPreview(draft) {
        const title = draft.title || 'Untitled Activity';
        const location = draft.location || 'Location Unknown';
        const date = formatActivityDate(draft.date);
        const description = draft.description || 'No description provided.';
        const altText = escapeHtml(`Caritas Libmanan Field Update: ${title} at ${location}`);
        const cover = escapeHtml(previewImageUrl(draft.photos[0]));
        const shortDescription = escapeHtml(description.length > 100 ? description.substring(0, 100) + '...' : description);
        const photoCountBadge = draft.photos.length > 1
            ? `<div class="absolute top-3 right-3 bg-gray-900/80 text-white text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-md border border-white/10">${draft.photos.length} photos</div>`
            : '';

        // Same markup as createActivityCard in scripts.js.
        document.getElementById('preview-card').innerHTML = `
            <div class="bg-white border border-gray-200/80 rounded-2xl overflow-hidden shadow-sm flex flex-col">
              <div class="relative h-48 overflow-hidden bg-gray-100">
                <img src="${cover}" alt="${altText}" class="w-full h-full object-cover">
                ${photoCountBadge}
                <div class="absolute bottom-3 left-3 bg-gray-900/80 text-white text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-md border border-white/10 flex items-center space-x-1">
                  <svg class="w-3 h-3 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"></path><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>
                  <span>${escapeHtml(location)}</span>
                </div>
              </div>
              <div class="p-6 flex-grow flex flex-col justify-between space-y-4">
                <div class="space-y-2">
                  <span class="text-xs font-semibold text-caritasCrimson tracking-wide uppercase block">${escapeHtml(date)}</span>
                  <h3 class="font-heading font-extrabold text-xl text-deepCharcoal tracking-tight break-words">${escapeHtml(title)}</h3>
                  <p class="text-sm text-gray-600 font-normal leading-relaxed break-words">${shortDescription}</p>
                </div>
                <div class="pt-4 border-t border-gray-100 flex items-center justify-between mt-auto">
                  <span class="text-[11px] font-bold text-gray-400 tracking-widest uppercase">Field Dispatch</span>
                  <span class="text-xs font-bold text-caritasCrimson">View Full Report →</span>
                </div>
              </div>
            </div>`;

        // Same content as the "View Full Report" modal in scripts.js.
        document.getElementById('preview-detail-title').textContent = draft.title || 'Activity Details';
        document.getElementById('preview-detail-date').textContent = date;
        document.getElementById('preview-detail-location').textContent = location;
        document.getElementById('preview-detail-description').innerHTML = escapeHtml(description).replace(/\n/g, '<br>');
        const images = document.getElementById('preview-detail-images');
        if (draft.photos.length > 1) {
            images.innerHTML = `<div class="grid grid-cols-1 sm:grid-cols-2 gap-2 p-2">${draft.photos.map((src, index) => `
                <img src="${escapeHtml(previewImageUrl(src))}" alt="${altText} (photo ${index + 1})" class="w-full h-auto object-contain max-h-[50vh] rounded-xl bg-white" />`).join('')}
            </div>`;
        } else {
            images.innerHTML = `<img src="${cover}" alt="${altText}" class="w-full h-auto object-contain max-h-[50vh]" />`;
        }
    }

    function openPreview() {
        // Use the form's own required-field checks so the preview matches what can be published.
        if (!activityForm.reportValidity()) return;
        clearStatus();
        renderPreview(readDraft());
        previewModal.classList.remove('hidden');
        previewModal.classList.add('flex');
        document.getElementById('preview-close').focus();
    }

    function closePreview() {
        previewModal.classList.add('hidden');
        previewModal.classList.remove('flex');
    }

    previewBtn.addEventListener('click', openPreview);
    document.getElementById('preview-close').addEventListener('click', closePreview);
    document.getElementById('preview-edit').addEventListener('click', closePreview);
    document.getElementById('preview-publish').addEventListener('click', function () {
        closePreview();
        activityForm.requestSubmit();
    });
    previewModal.addEventListener('click', function (event) {
        if (event.target === previewModal) closePreview();
    });
    document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape' && !previewModal.classList.contains('hidden')) closePreview();
    });

    // ---- Publish ----

    activityForm.addEventListener('submit', async function (event) {
        event.preventDefault();
        clearStatus();

        const files = selectedPhotos.map(photo => photo.file);
        const imageLink = document.getElementById('activity-image-url').value.trim();
        if (files.length) {
            const problem = validatePhotos(files);
            if (problem) { showStatus(problem, 'error'); return; }
        } else if (imageLink && !/^https?:\/\//i.test(imageLink)) {
            showStatus('Image link must start with https:// or http://', 'error');
            return;
        }

        activitySubmit.disabled = true;
        try {
            // Upload one at a time so the photos keep the order they were selected in.
            const imageUrls = [];
            if (files.length) {
                for (let i = 0; i < files.length; i++) {
                    showStatus(`Uploading photo ${i + 1} of ${files.length}…`, 'info');
                    imageUrls.push(await uploadPhoto(files[i]));
                }
            } else if (imageLink) {
                imageUrls.push(imageLink);
            }
            const activity = {
                title: document.getElementById('activity-title').value.trim(),
                description: document.getElementById('activity-description').value.trim(),
                location: document.getElementById('activity-location').value.trim(),
                date: document.getElementById('activity-date').value,
                image_url: imageUrls[0] || '',
                user_id: session.user_id
            };
            // image_urls needs the column from supabase/multiple-images.sql; only sent when there are photos.
            if (imageUrls.length) activity.image_urls = imageUrls;

            const response = await fetch(`${SUPABASE_URL}/rest/v1/project_activities`, {
                method: 'POST',
                headers: await authHeaders({ 'Content-Type': 'application/json', 'Prefer': 'return=minimal' }),
                body: JSON.stringify(activity)
            });
            if (!response.ok) {
                console.error('Insert failed with status', response.status);
                const details = await response.json().catch(() => ({}));
                if (details.code === 'PGRST204') {
                    throw new Error('The database is not set up for multiple photos yet. Run supabase/multiple-images.sql in the Supabase SQL Editor, then publish again.');
                }
                throw new Error(response.status === 401 || response.status === 403
                    ? 'This account is not allowed to add activities.'
                    : 'The activity could not be saved. Please try again.');
            }
            activityForm.reset();
            showStatus('Activity published.', 'success');
            loadActivities();
        } catch (err) {
            if (err.message === 'expired') {
                endSession('Your session has expired. Please sign in again.');
            } else {
                showStatus(err instanceof TypeError ? 'Could not reach the server. Please check your connection.' : err.message, 'error');
            }
        } finally {
            activitySubmit.disabled = false;
        }
    });

    // ---- Start ----

    if (session && session.access_token) {
        getAccessToken().then(showDashboard).catch(() => endSession());
    } else {
        showLogin();
    }
});
