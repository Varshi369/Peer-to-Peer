document.addEventListener('DOMContentLoaded', () => {
    const $ = (id) => document.getElementById(id);

    const state = {
        token: null,
        currentRoute: 'home',
        history: [],
        profile: readJson('voltshareProfile', {
            name: 'Demo User',
            email: '',
            vehicle: ''
        }),
        settings: readJson('voltshareSettings', {
            defaultRadius: 5000,
            useWalletDefault: false,
            useEmergencyDefault: false
        }),
        chargerFilters: {
            minPrice: '',
            maxPrice: '',
            minVoltage: '',
            sortBy: 'createdAt_desc'
        }
    };

    const routeLoaders = {
        chargers: loadChargers,
        bookings: loadBookings,
        wallet: loadWallet
    };

    bindNavigation();
    bindForms();
    hydrateSavedForms();
    initialize();

    async function initialize() {
        await getAuthToken();
        await loadChargers();
        showRoute('home', false);
    }

    function bindNavigation() {
        document.querySelectorAll('[data-route]').forEach((button) => {
            button.addEventListener('click', () => showRoute(button.dataset.route));
        });

        $('backBtn')?.addEventListener('click', () => {
            const previous = state.history.pop() || 'home';
            showRoute(previous, false);
        });

        $('refreshBtn')?.addEventListener('click', refreshCurrentPage);
    }

    function bindForms() {
        $('registerForm')?.addEventListener('submit', registerCharger);
        $('searchForm')?.addEventListener('submit', searchChargers);
        $('filterForm')?.addEventListener('submit', applyFilters);
        $('bookingForm')?.addEventListener('submit', createBooking);
        $('loadBookingsBtn')?.addEventListener('click', loadBookings);
        $('bookingStatus')?.addEventListener('change', loadBookings);
        $('walletForm')?.addEventListener('submit', loadWallet);
        $('walletActionForm')?.addEventListener('submit', updateWallet);
        $('profileForm')?.addEventListener('submit', saveProfile);
        $('settingsForm')?.addEventListener('submit', saveSettings);
        $('closeBookingBtn')?.addEventListener('click', () => $('bookingDialog')?.close());

        document.addEventListener('click', (event) => {
            const bookButton = event.target.closest('[data-book-charger]');
            if (bookButton) openBookingDialog(bookButton.dataset.bookCharger);

            const cancelButton = event.target.closest('[data-cancel-booking]');
            if (cancelButton) cancelBooking(cancelButton.dataset.cancelBooking);
        });
    }

    function showRoute(route, pushHistory = true) {
        const page = $(`${route}Page`);
        if (!page) return;

        if (pushHistory && state.currentRoute !== route) {
            state.history.push(state.currentRoute);
        }

        state.currentRoute = route;
        document.querySelectorAll('.page').forEach((section) => {
            section.classList.toggle('active', section === page);
        });

        $('pageTitle').textContent = page.dataset.title || 'VoltShare';
        $('pageSubtitle').textContent = page.dataset.subtitle || '';
        $('backBtn').disabled = state.currentRoute === 'home' && state.history.length === 0;

        document.querySelectorAll('.nav-btn').forEach((button) => {
            button.classList.toggle('active', button.dataset.route === route);
        });

        if (routeLoaders[route]) routeLoaders[route]();
    }

    function refreshCurrentPage() {
        const loader = routeLoaders[state.currentRoute] || loadChargers;
        loader();
    }

    async function getAuthToken() {
        try {
            const res = await fetch('/api/auth/token');
            const data = await res.json();
            if (!res.ok || !data.token) throw new Error(data.error || 'Token unavailable');
            state.token = data.token;
            setStatus('Session ready', 'success');
        } catch (error) {
            setStatus('Session failed', 'error');
            showMessage('regMsg', 'Auth setup failed. Protected actions may not work.', 'error');
        }
    }

    async function registerCharger(event) {
        event.preventDefault();
        showMessage('regMsg', 'Registering...');

        const payload = {
            owner_name: $('regOwner').value.trim(),
            latitude: Number($('regLat').value),
            longitude: Number($('regLng').value),
            voltage: Number($('regVolt').value),
            current: Number($('regCurr').value),
            price_per_unit: Number($('regPrice').value)
        };

        try {
            const data = await api('/api/chargers', {
                method: 'POST',
                headers: withAuthHeaders(),
                body: JSON.stringify(payload)
            });
            showMessage('regMsg', `${data.owner_name}'s charger registered.`, 'success');
            event.target.reset();
            await loadChargers();
        } catch (error) {
            showMessage('regMsg', error.message, 'error');
        }
    }

    async function applyFilters(event) {
        event.preventDefault();
        state.chargerFilters = {
            minPrice: $('minPrice').value,
            maxPrice: $('maxPrice').value,
            minVoltage: $('minVoltage').value,
            sortBy: $('sortBy').value
        };
        await loadChargers();
    }

    async function loadChargers() {
        const list = $('chargersList');
        if (!list) return;
        list.innerHTML = '<p class="empty-state">Loading chargers...</p>';

        try {
            const params = new URLSearchParams({
                page: '1',
                limit: '50',
                sortBy: state.chargerFilters.sortBy
            });
            if (state.chargerFilters.minPrice) params.set('minPrice', state.chargerFilters.minPrice);
            if (state.chargerFilters.maxPrice) params.set('maxPrice', state.chargerFilters.maxPrice);
            if (state.chargerFilters.minVoltage) params.set('minVoltage', state.chargerFilters.minVoltage);

            const data = await api(`/api/chargers?${params.toString()}`);
            renderChargers(list, data.chargers || [], false);
        } catch (error) {
            list.innerHTML = `<p class="empty-state error-text">${escapeHtml(error.message)}</p>`;
        }
    }

    async function searchChargers(event) {
        event.preventDefault();
        const list = $('searchResults');
        list.innerHTML = '<p class="empty-state">Searching...</p>';

        try {
            const params = new URLSearchParams({
                lat: $('searchLat').value,
                lng: $('searchLng').value,
                radius: $('searchRadius').value || state.settings.defaultRadius
            });
            const chargers = await api(`/api/chargers/search?${params.toString()}`);
            renderChargers(list, chargers, true);
        } catch (error) {
            list.innerHTML = `<p class="empty-state error-text">${escapeHtml(error.message)}</p>`;
        }
    }

    function renderChargers(container, chargers, showDistance) {
        if (!chargers || chargers.length === 0) {
            container.innerHTML = '<p class="empty-state">No chargers found.</p>';
            return;
        }

        container.innerHTML = chargers.map((charger) => {
            const distance = typeof charger.distance === 'number'
                ? `<p>${charger.distance.toFixed(2)} km away</p>`
                : '';
            const location = charger.latitude && charger.longitude
                ? `<p>${charger.latitude}, ${charger.longitude}</p>`
                : '';

            return `
                <article class="charger-item">
                    <div class="charger-info">
                        <h3>${escapeHtml(charger.owner_name)}'s Charger</h3>
                        <p>${charger.voltage}V / ${charger.current}A</p>
                        ${showDistance ? distance : location}
                    </div>
                    <div class="book-action">
                        <div class="price-tag">$${charger.price_per_unit}/kWh</div>
                        <button type="button" class="btn secondary-btn btn-small" data-book-charger="${charger._id}">Book</button>
                    </div>
                </article>
            `;
        }).join('');
    }

    function openBookingDialog(chargerId) {
        $('bookingChargerId').value = chargerId;
        $('bookingUser').value = state.profile.name || '';
        $('bookingUseWallet').checked = Boolean(state.settings.useWalletDefault);
        $('bookingUseEmergency').checked = Boolean(state.settings.useEmergencyDefault);
        showMessage('bookingMsg', '');

        const start = new Date(Date.now() + 60 * 60 * 1000);
        const end = new Date(Date.now() + 2 * 60 * 60 * 1000);
        $('bookingStart').value = toDateTimeLocal(start);
        $('bookingEnd').value = toDateTimeLocal(end);
        $('bookingDialog')?.showModal();
    }

    async function createBooking(event) {
        event.preventDefault();
        showMessage('bookingMsg', 'Creating booking...');

        const payload = {
            charger_id: $('bookingChargerId').value,
            user_name: $('bookingUser').value.trim(),
            start_time: new Date($('bookingStart').value).toISOString(),
            end_time: new Date($('bookingEnd').value).toISOString(),
            use_wallet: $('bookingUseWallet').checked,
            use_emergency_fund: $('bookingUseEmergency').checked
        };

        try {
            await api('/api/bookings', {
                method: 'POST',
                headers: withAuthHeaders(),
                body: JSON.stringify(payload)
            });
            state.profile.name = payload.user_name;
            saveJson('voltshareProfile', state.profile);
            $('bookingDialog')?.close();
            showRoute('bookings');
            await loadBookings();
        } catch (error) {
            showMessage('bookingMsg', error.message, 'error');
        }
    }

    async function loadBookings() {
        const list = $('bookingsList');
        if (!list) return;
        list.innerHTML = '<p class="empty-state">Loading bookings...</p>';

        try {
            const status = $('bookingStatus')?.value || 'upcoming';
            const bookings = await api(`/api/bookings?status=${encodeURIComponent(status)}`, {
                headers: withAuthHeaders(false)
            });
            renderBookings(bookings);
        } catch (error) {
            list.innerHTML = `<p class="empty-state error-text">${escapeHtml(error.message)}</p>`;
        }
    }

    function renderBookings(bookings) {
        const list = $('bookingsList');
        if (!bookings || bookings.length === 0) {
            list.innerHTML = '<p class="empty-state">No bookings found.</p>';
            return;
        }

        list.innerHTML = bookings.map((booking) => {
            const chargerName = booking.charger_id?.owner_name || 'Unknown';
            const starts = new Date(booking.start_time);
            const canCancel = starts > new Date();
            return `
                <article class="charger-item">
                    <div class="charger-info">
                        <h3>${escapeHtml(chargerName)} charger</h3>
                        <p>${escapeHtml(booking.user_name)} - ${starts.toLocaleString()}</p>
                        <p>Ends ${new Date(booking.end_time).toLocaleString()}</p>
                        <p>Payment: ${escapeHtml(booking.payment_source || 'direct')}</p>
                    </div>
                    <div class="book-action">
                        <div class="price-tag">$${Number(booking.total_price || 0).toFixed(2)}</div>
                        ${canCancel ? `<button type="button" class="btn secondary-btn btn-small" data-cancel-booking="${booking._id}">Cancel</button>` : ''}
                    </div>
                </article>
            `;
        }).join('');
    }

    async function cancelBooking(bookingId) {
        try {
            await api(`/api/bookings/${bookingId}`, {
                method: 'DELETE',
                headers: withAuthHeaders(false)
            });
            await loadBookings();
        } catch (error) {
            $('bookingsList').insertAdjacentHTML('afterbegin', `<p class="error-text">${escapeHtml(error.message)}</p>`);
        }
    }

    async function loadWallet(event) {
        if (event) event.preventDefault();
        const inputName = $('walletUserName')?.value.trim();
        const userName = inputName || state.profile.name;
        if (!userName || !$('walletSummary')) return;

        $('walletUserName').value = userName;
        try {
            const wallet = await api(`/api/wallets/${encodeURIComponent(userName)}`, {
                headers: withAuthHeaders(false)
            });
            renderWallet(wallet);
        } catch (error) {
            $('walletSummary').innerHTML = `<span class="error-text">${escapeHtml(error.message)}</span>`;
        }
    }

    async function updateWallet(event) {
        event.preventDefault();
        const userName = $('walletUserName').value.trim() || state.profile.name;
        const amount = Number($('walletAmount').value);
        const action = $('walletAction').value;
        const endpoint = action === 'topup' ? '/api/wallets/topup' : `/api/wallets/${action}`;

        try {
            const wallet = await api(endpoint, {
                method: 'POST',
                headers: withAuthHeaders(),
                body: JSON.stringify({ user_name: userName, amount })
            });
            renderWallet(wallet);
            showMessage('walletMsg', 'Wallet updated.', 'success');
            $('walletAmount').value = '';
        } catch (error) {
            showMessage('walletMsg', error.message, 'error');
        }
    }

    function renderWallet(wallet) {
        $('walletSummary').innerHTML = `
            <strong>${escapeHtml(wallet.user_name)}</strong>
            <span>Balance: $${Number(wallet.balance || 0).toFixed(2)}</span>
            <span>Emergency: $${Number(wallet.emergency_reserve || 0).toFixed(2)}</span>
            <span>Transactions: ${(wallet.transactions || []).length}</span>
        `;
    }

    function saveProfile(event) {
        event.preventDefault();
        state.profile = {
            name: $('profileName').value.trim(),
            email: $('profileEmail').value.trim(),
            vehicle: $('profileVehicle').value.trim()
        };
        saveJson('voltshareProfile', state.profile);
        $('walletUserName').value = state.profile.name;
        showMessage('profileMsg', 'Profile saved.', 'success');
    }

    function saveSettings(event) {
        event.preventDefault();
        state.settings = {
            defaultRadius: Number($('defaultRadius').value) || 5000,
            useWalletDefault: $('useWalletDefault').checked,
            useEmergencyDefault: $('useEmergencyDefault').checked
        };
        saveJson('voltshareSettings', state.settings);
        $('searchRadius').value = state.settings.defaultRadius;
        showMessage('settingsMsg', 'Settings saved.', 'success');
    }

    function hydrateSavedForms() {
        $('profileName').value = state.profile.name || '';
        $('profileEmail').value = state.profile.email || '';
        $('profileVehicle').value = state.profile.vehicle || '';
        $('walletUserName').value = state.profile.name || '';
        $('defaultRadius').value = state.settings.defaultRadius || 5000;
        $('searchRadius').value = state.settings.defaultRadius || 5000;
        $('useWalletDefault').checked = Boolean(state.settings.useWalletDefault);
        $('useEmergencyDefault').checked = Boolean(state.settings.useEmergencyDefault);
    }

    async function api(url, options = {}) {
        const res = await fetch(url, options);
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || data.message || 'Request failed');
        return data;
    }

    function withAuthHeaders(includeContentType = true) {
        const headers = {};
        if (includeContentType) headers['Content-Type'] = 'application/json';
        if (state.token) headers.Authorization = `Bearer ${state.token}`;
        return headers;
    }

    function setStatus(text, type) {
        const status = $('authStatus');
        if (!status) return;
        status.textContent = text;
        status.className = `status-pill ${type || ''}`;
    }

    function showMessage(id, message, type) {
        const element = $(id);
        if (!element) return;
        element.textContent = message;
        element.className = `msg ${type || ''}`;
    }

    function readJson(key, fallback) {
        try {
            return JSON.parse(localStorage.getItem(key)) || fallback;
        } catch {
            return fallback;
        }
    }

    function saveJson(key, value) {
        localStorage.setItem(key, JSON.stringify(value));
    }

    function toDateTimeLocal(date) {
        const offsetDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
        return offsetDate.toISOString().slice(0, 16);
    }

    function escapeHtml(value) {
        return String(value ?? '').replace(/[&<>"']/g, (char) => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#039;'
        }[char]));
    }
});
