/* ============ STATE ============ */
const state = {
    filter: 'all',
    area: '',
    gender: '',
    city: 'Bengaluru',
    type: '',
    selectedProperty: null,
    userLat: null,
    userLng: null,
    userArea: '',
    locationGranted: false,
    map: null,
    markers: [],
    userMarker: null,
    googlePlacesLoaded: false,
    allProperties: [],
    mapEngine: 'none' // 'google' or 'leaflet'
};

/* ============ DOM REFS ============ */
const propertyGrid = document.getElementById('propertyGrid');
const navLinks = document.getElementById('navLinks');
const hamburger = document.getElementById('hamburger');
const modal = document.getElementById('propertyModal');
const modalClose = document.getElementById('modalClose');
const modalBookBtn = document.getElementById('modalBookBtn');
const modalCallBtn = document.getElementById('modalCallBtn');
const bookingForm = document.getElementById('bookingForm');
const cancelBookingBtn = document.getElementById('cancelBookingBtn');
const searchButton = document.getElementById('searchButton');
const typeSearch = document.getElementById('typeSearch');
const locationBanner = document.getElementById('locationBanner');
const locationText = document.getElementById('locationText');
const locationBtn = document.getElementById('enableLocationBtn');
const nearMeBtn = document.getElementById('nearMeBtn');
const chatbotShell = document.getElementById('chatbotShell');
const chatbotLauncher = document.getElementById('chatbotLauncher');
const chatbotPanel = document.getElementById('chatbotPanel');
const chatbotClose = document.getElementById('chatbotClose');
const chatbotMessages = document.getElementById('chatbotMessages');
const chatbotForm = document.getElementById('chatbotForm');
const chatbotInput = document.getElementById('chatbotInput');

const GROQ_API_KEY = window.HOSTELMATE_CONFIG?.groqApiKey || document.querySelector('meta[name="groq-api-key"]')?.content || '';
const GROQ_MODEL = 'llama-3.1-8b-instant';
const chatbotState = {
    history: JSON.parse(localStorage.getItem('hostelmateChatHistory') || '[]')
};

/* ============ UTILITIES ============ */
const money = v => `₹${Number(v).toLocaleString('en-IN')}`;

function haversine(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat/2)**2 + Math.cos(lat1*Math.PI/180)*Math.cos(lat2*Math.PI/180)*Math.sin(dLon/2)**2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}
function getDistanceText(prop) {
    if (!state.userLat) return '';
    const d = haversine(state.userLat, state.userLng, prop.latitude, prop.longitude);
    return d < 1 ? `${Math.round(d*1000)}m away` : `${d.toFixed(1)} km away`;
}
function getDistanceKm(prop) {
    if (!state.userLat) return 999;
    return haversine(state.userLat, state.userLng, prop.latitude, prop.longitude);
}
function getAllProperties() {
    return state.allProperties.length > 0 ? state.allProperties : properties;
}

function saveChatHistory() {
    localStorage.setItem('hostelmateChatHistory', JSON.stringify(chatbotState.history.slice(-20)));
}

function appendChatMessage(role, text, persist = true) {
    if (!chatbotMessages) return;
    const item = document.createElement('div');
    item.className = `chatbot-message ${role}`;
    item.textContent = text;
    chatbotMessages.appendChild(item);
    chatbotMessages.scrollTop = chatbotMessages.scrollHeight;
    if (persist) {
        chatbotState.history.push({ role, content: text, timestamp: Date.now() });
        saveChatHistory();
    }
}

function restoreChatHistory() {
    if (!chatbotMessages || chatbotState.history.length === 0) return;
    chatbotMessages.innerHTML = '';
    chatbotState.history.forEach(msg => appendChatMessage(msg.role, msg.content, false));
}

function openChatbot() {
    if (!chatbotPanel) return;
    chatbotPanel.classList.add('is-open');
    chatbotPanel.setAttribute('aria-hidden', 'false');
    chatbotInput?.focus();
}

function closeChatbot() {
    if (!chatbotPanel) return;
    chatbotPanel.classList.remove('is-open');
    chatbotPanel.setAttribute('aria-hidden', 'true');
}

function mentionSearchHints() {
    const topAreas = getAllProperties().slice(0, 5).map(p => p.area);
    return `Available areas include ${[...new Set(topAreas)].join(', ')}. You can also ask about booking, roommate matching, complaints, payments, or auto-escalation.`;
}

function normalizeChatInput(text) {
    return text.trim().toLowerCase();
}

function handleChatShortcut(action) {
    switch (action) {
        case 'nearMe':
            requestLocation();
            document.querySelector('#explore')?.scrollIntoView({ behavior: 'smooth' });
            appendChatMessage('bot', 'I enabled location search and opened the listings section.');
            return true;
        case 'explore':
            document.querySelector('#explore')?.scrollIntoView({ behavior: 'smooth' });
            appendChatMessage('bot', 'I opened the listings section. Use filters to narrow the PGs.');
            return true;
        case 'booking':
            document.querySelector('[data-feature="booking"]')?.click();
            appendChatMessage('bot', 'I opened the Room Booking tools.');
            return true;
        case 'complaint':
            document.querySelector('[data-feature="complaint"]')?.click();
            appendChatMessage('bot', 'I opened the Complaint System.');
            return true;
        default:
            return false;
    }
}

function handleNavigationIntent(text) {
    const query = normalizeChatInput(text);
    if (!query) return false;

    if (query.includes('near me') || query.includes('location') || query.includes('nearest')) {
        handleChatShortcut('nearMe');
        return true;
    }
    if (query.includes('explore') || query.includes('listings') || query.includes('properties')) {
        handleChatShortcut('explore');
        return true;
    }
    if (query.includes('book') || query.includes('room booking')) {
        handleChatShortcut('booking');
        return true;
    }
    if (query.includes('roommate')) {
        document.querySelector('[data-feature="roommate"]')?.click();
        appendChatMessage('bot', 'I opened roommate matching. You can filter by area, type, and gender.');
        return true;
    }
    if (query.includes('complaint') || query.includes('issue')) {
        handleChatShortcut('complaint');
        return true;
    }
    if (query.includes('payment') || query.includes('rent') || query.includes('due')) {
        document.querySelector('[data-feature="payments"]')?.click();
        appendChatMessage('bot', 'I opened payment tracking for you.');
        return true;
    }
    if (query.includes('admin') || query.includes('dashboard')) {
        window.location.href = 'admin.html';
        return true;
    }
    if (query.includes('contact') || query.includes('help')) {
        document.querySelector('#contact')?.scrollIntoView({ behavior: 'smooth' });
        appendChatMessage('bot', 'I opened the contact section.');
        return true;
    }
    return false;
}

async function sendChatToGroq(userText) {
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${GROQ_API_KEY}`
        },
        body: JSON.stringify({
            model: GROQ_MODEL,
            temperature: 0.3,
            max_tokens: 220,
            messages: [
                {
                    role: 'system',
                    content: [
                        'You are HostelMate Assistant, a helpful navigation bot for a hostel and PG website.',
                        'Keep answers short, practical, and action-oriented.',
                        'Help users find listings, use filters, start booking, roommate matching, complaint filing, payment tracking, and auto-escalation.',
                        'If the user asks to navigate the site, tell them exactly what to click or where to go.',
                        mentionSearchHints()
                    ].join(' ')
                },
                ...chatbotState.history.slice(-8).map(msg => ({ role: msg.role, content: msg.content })),
                { role: 'user', content: userText }
            ]
        })
    });

    if (!response.ok) {
        const errText = await response.text();
        throw new Error(errText || `Chat API request failed with ${response.status}`);
    }

    const data = await response.json();
    return data?.choices?.[0]?.message?.content?.trim() || 'I could not generate a reply right now.';
}

async function handleChatSubmit(text) {
    const userText = text.trim();
    if (!userText) return;
    appendChatMessage('user', userText);
    chatbotInput.value = '';

    if (handleNavigationIntent(userText)) return;

    const thinkingMessage = document.createElement('div');
    thinkingMessage.className = 'chatbot-message bot';
    thinkingMessage.textContent = 'Thinking...';
    chatbotMessages?.appendChild(thinkingMessage);
    if (chatbotMessages) chatbotMessages.scrollTop = chatbotMessages.scrollHeight;
    try {
        if (!GROQ_API_KEY) throw new Error('Missing Groq API key');
        const reply = await sendChatToGroq(userText);
        if (thinkingMessage) thinkingMessage.remove();
        appendChatMessage('bot', reply);
    } catch (error) {
        if (thinkingMessage) thinkingMessage.remove();
        appendChatMessage('bot', 'I could not reach the assistant right now. Try a navigation command like “find PGs near me”, “book a room”, or “open complaint system”.');
        console.warn('Chatbot request failed:', error);
    }
}

/* ============ LOCATION ============ */
function requestLocation() {
    if (!navigator.geolocation) { updateLocationBanner('Geolocation not supported', false); return; }
    updateLocationBanner('Detecting your location...', false);
    navigator.geolocation.getCurrentPosition(
        pos => {
            state.userLat = pos.coords.latitude;
            state.userLng = pos.coords.longitude;
            state.locationGranted = true;
            reverseGeocode(state.userLat, state.userLng);
            renderProperties();
            updateMapUserMarker();
            fitMapToMarkers();
            if (!state.googlePlacesLoaded) loadGooglePlaces();
        },
        () => {
            updateLocationBanner('Location denied — showing all Bangalore PGs', false);
            if (!state.googlePlacesLoaded) loadGooglePlaces();
            renderProperties();
        },
        { enableHighAccuracy: true, timeout: 10000 }
    );
}
function reverseGeocode(lat, lng) {
    fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`)
        .then(r => r.json())
        .then(data => {
            const suburb = data.address?.suburb || data.address?.neighbourhood || data.address?.city_district || 'Bengaluru';
            state.userArea = suburb;
            updateLocationBanner(`📍 You're near <strong>${suburb}</strong> — showing nearest PGs first`, true);
        })
        .catch(() => updateLocationBanner('📍 Location detected — showing nearest PGs first', true));
}
function updateLocationBanner(html, isSuccess) {
    if (!locationBanner) return;
    locationBanner.classList.add('is-visible');
    if (locationText) locationText.innerHTML = html;
    if (locationBtn) locationBtn.style.display = isSuccess ? 'none' : (state.locationGranted ? 'none' : 'inline-flex');
    locationBanner.className = 'location-banner is-visible' + (isSuccess ? ' is-success' : '');
}

/* ============ GOOGLE PLACES LOADER ============ */
async function loadGooglePlaces() {
    state.googlePlacesLoaded = true;
    try {
        if (typeof fetchAllGooglePlaces !== 'function') return;
        showLoadingStatus('Fetching real PGs from Google Maps...');
        const googlePGs = await fetchAllGooglePlaces(state.userLat || 12.9716, state.userLng || 77.5946);
        if (googlePGs.length > 0) {
            state.allProperties = [...properties];
            googlePGs.forEach(gp => {
                const isDuplicate = properties.some(p =>
                    p.name.toLowerCase().includes(gp.name.toLowerCase().substring(0, 10)) ||
                    gp.name.toLowerCase().includes(p.name.toLowerCase().substring(0, 10))
                );
                if (!isDuplicate) state.allProperties.push(gp);
            });
            const statCount = document.getElementById('statCount');
            if (statCount) statCount.textContent = state.allProperties.length * 3;
            const badge = document.querySelector('.hero-pills span:first-child');
            if (badge) badge.innerHTML = `<i class="fa-solid fa-circle-check"></i> ${state.allProperties.length}+ Verified PGs`;
            updateLocationBanner(`📍 Found <strong>${state.allProperties.length} PGs</strong> near you — sorted by distance`, true);
            renderProperties();
            fitMapToMarkers();
        }
    } catch (err) { console.warn('Google Places fetch failed:', err); }
}

/* ============ FILTERING ============ */
function getFilteredProperties() {
    let list = getAllProperties().filter(p => {
        const typeOk = state.filter === 'all' || p.type === state.filter;
        const areaOk = !state.area || p.area === state.area;
        const genderOk = !state.gender || p.gender === state.gender;
        const searchType = !state.type || p.type === state.type;
        return typeOk && areaOk && genderOk && searchType;
    });
    if (state.userLat) list.sort((a, b) => getDistanceKm(a) - getDistanceKm(b));
    return list;
}

/* ============ RENDER CARDS ============ */
function renderProperties() {
    if (!propertyGrid) return;
    const filtered = getFilteredProperties();
    const count = document.getElementById('resultCount');
    if (count) count.textContent = `${filtered.length} PGs found`;

    propertyGrid.innerHTML = filtered.length === 0
        ? '<div class="no-results"><i class="fa-solid fa-search"></i><h3>No PGs found</h3><p>Try changing your filters</p></div>'
        : filtered.map(p => {
        const dist = getDistanceText(p);
        const genderIcon = p.gender === 'girls' ? 'fa-venus' : p.gender === 'boys' ? 'fa-mars' : 'fa-venus-mars';
        const genderLabel = p.gender === 'girls' ? 'Girls Only' : p.gender === 'boys' ? 'Boys Only' : 'Co-ed';
        const srcBadge = p.isGooglePlace ? '<span class="google-badge"><i class="fa-brands fa-google"></i> Google</span>' : '';
        return `
        <article class="property-card reveal is-visible" data-type="${p.type}">
            <div class="property-media">
                <img src="${p.image}" alt="${p.name}" loading="lazy" onerror="this.src='https://images.unsplash.com/photo-1555854877-bab0e564b8d5?w=600&h=400&fit=crop'">
                <span class="property-badge">${p.type.replace('-',' ')}</span>
                <span class="rating-badge"><i class="fa-solid fa-star"></i> ${p.rating}</span>
                ${dist ? `<span class="distance-badge"><i class="fa-solid fa-location-crosshairs"></i> ${dist}</span>` : ''}
                <span class="gender-badge gender-${p.gender}"><i class="fa-solid ${genderIcon}"></i> ${genderLabel}</span>
                ${srcBadge}
            </div>
            <div class="property-body">
                <div class="property-top">
                    <div>
                        <h3>${p.name}</h3>
                        <div class="property-meta">
                            <span><i class="fa-solid fa-location-dot"></i> ${p.area}</span>
                            <span><i class="fa-solid fa-door-open"></i> ${p.available} available</span>
                        </div>
                    </div>
                    <strong>${money(p.price)}<small>/mo</small></strong>
                </div>
                <div class="property-desc">${(p.description||'').substring(0, 90)}...</div>
                <div class="property-tags">${(p.features||p.amenities||[]).slice(0,4).map(f => `<span class="tag">${f}</span>`).join('')}</div>
                <div class="property-actions">
                    <button class="btn btn-primary" data-book="${p.id}">Book now</button>
                    <button class="btn btn-secondary" data-view="${p.id}">Details</button>
                </div>
            </div>
        </article>`;
    }).join('');
    bindPropertyButtons();
    updateMapMarkers();
}
function bindPropertyButtons() {
    const all = getAllProperties();
    document.querySelectorAll('[data-book],[data-view]').forEach(btn => {
        btn.addEventListener('click', () => {
            const id = btn.dataset.book || btn.dataset.view;
            const p = all.find(x => String(x.id) === id);
            if (p) openPropertyModal(p);
        });
    });
}

/* ============ MODAL ============ */
function openPropertyModal(p) {
    state.selectedProperty = p;
    const dist = getDistanceText(p);
    document.getElementById('modalMedia').style.backgroundImage = `url('${p.image}')`;
    document.getElementById('modalTitle').textContent = p.name;
    document.getElementById('modalCity').textContent = p.area + ', Bengaluru';
    document.getElementById('modalRating').textContent = p.rating;
    document.getElementById('modalReviews').textContent = `(${p.reviews} reviews)`;
    document.getElementById('modalPrice').innerHTML = `${money(p.price)}<small>/month</small>`;
    document.getElementById('modalAddress').textContent = p.address;
    document.getElementById('modalPhone').innerHTML = `<a href="tel:${p.phone}">${p.phone}</a>`;
    document.getElementById('modalEmail').innerHTML = `<a href="mailto:${p.email}">${p.email}</a>`;
    document.getElementById('modalWebsite').innerHTML = p.website ? `<a href="http://${p.website}" target="_blank">${p.website}</a>` : 'N/A';
    document.getElementById('modalOwner').textContent = p.owner;
    document.getElementById('modalRooms').textContent = p.rooms;
    document.getElementById('modalAvailable').textContent = p.available;
    document.getElementById('modalType').textContent = `${p.type.toUpperCase()} • ${p.gender === 'girls' ? 'GIRLS ONLY' : p.gender === 'boys' ? 'BOYS ONLY' : 'CO-ED'}`;
    document.getElementById('modalDescription').textContent = p.description;
    const distEl = document.getElementById('modalDistance');
    if (distEl) distEl.textContent = dist || 'Enable location to see distance';
    document.getElementById('modalAmenities').innerHTML = (p.amenities||[]).map(a =>
        `<div class="amenity-badge"><i class="fa-solid fa-check-circle"></i> ${a}</div>`).join('');
    document.getElementById('modalRules').innerHTML = (p.rules||[]).map(r =>
        `<div class="rule-item"><i class="fa-solid fa-shield-halved"></i> <span>${r}</span></div>`).join('');
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    if (bookingForm) { bookingForm.classList.remove('is-open'); bookingForm.reset(); }
    if (modalBookBtn) modalBookBtn.style.display = 'inline-block';
    if (modalCallBtn) modalCallBtn.style.display = 'inline-block';
}
function closeModal() {
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
}

/* ============ FEATURE MODAL (Booking, Roommate, Complaint, Payments, Escalation) ============ */
const featureModal = document.getElementById('featureModal');
const featureModalClose = document.getElementById('featureModalClose');
const featureModalBody = document.getElementById('featureModalBody');

function closeFeatureModal() {
    if (!featureModal) return;
    featureModal.classList.remove('is-open');
    featureModal.setAttribute('aria-hidden', 'true');
    featureModalBody.innerHTML = '';
}

function openFeatureModal(feature) {
    if (!featureModal) return;
    const title = document.getElementById('featureModalTitle');
    featureModal.classList.add('is-open');
    featureModal.setAttribute('aria-hidden', 'false');
    featureModalBody.innerHTML = '';
    switch (feature) {
        case 'booking':
            title.textContent = 'Room Booking';
            featureModalBody.innerHTML = `
                <p>Search listings and quickly book a room. You can open the explore view or book the first available listing.</p>
                <div style="display:flex;gap:8px;margin-top:12px">
                    <button class="btn btn-primary" id="fmOpenExplore">Open Explore</button>
                    <button class="btn btn-secondary" id="fmBookFirst">Book First Available</button>
                </div>
            `;
            featureModalBody.querySelector('#fmOpenExplore')?.addEventListener('click', () => { document.querySelector('#explore')?.scrollIntoView({ behavior: 'smooth' }); });
            featureModalBody.querySelector('#fmBookFirst')?.addEventListener('click', () => { document.querySelector('[data-book]')?.click(); });
            break;
        case 'roommate':
            title.textContent = 'Roommate Matching';
            featureModalBody.innerHTML = `
                <p>Find potential roommates by preferences. Matches are calculated from available listings.</p>
                <form id="rmForm">
                    <label>Preferred Gender<select name="gender"><option value="">Any</option><option value="girls">Girls</option><option value="boys">Boys</option><option value="co-ed">Co-ed</option></select></label>
                    <label>Area<select name="area"><option value="">Any</option>${getAllProperties().map(p=>`<option value="${p.area}">${p.area}</option>`).filter((v,i,self)=>self.indexOf(v)===i).join('')}</select></label>
                    <label>Type<select name="type"><option value="">Any</option><option value="student">Student</option><option value="working">Working</option><option value="co-living">Co-living</option></select></label>
                    <button class="btn btn-primary" type="submit">Find matches</button>
                </form>
                <div id="rmResults" style="margin-top:12px"></div>
            `;
            featureModalBody.querySelector('#rmForm')?.addEventListener('submit', (e) => {
                e.preventDefault();
                const fd = new FormData(e.target);
                const g = fd.get('gender'); const a = fd.get('area'); const t = fd.get('type');
                const matches = getAllProperties().filter(p => {
                    return ( !g || p.gender === g ) && ( !a || p.area === a ) && ( !t || p.type === t );
                }).slice(0,10);
                const out = matches.length === 0 ? '<p>No matches found.</p>' : matches.map(m => `
                    <div class="match-item">
                        <strong>${m.name}</strong> — ${m.area} • ${money(m.price)}/mo<br>
                        <button class="btn btn-secondary" data-view-id="${m.id}">View Details</button>
                    </div>
                `).join('');
                featureModalBody.querySelector('#rmResults').innerHTML = out;
                featureModalBody.querySelectorAll('[data-view-id]').forEach(b => b.addEventListener('click', (ev) => {
                    const id = ev.currentTarget.dataset.viewId; document.querySelector(`[data-view="${id}"]`)?.click(); closeFeatureModal();
                }));
            });
            break;
        case 'complaint':
            title.textContent = 'Complaint System';
            featureModalBody.innerHTML = `
                <p>File a complaint. Attach a photo (optional) and we'll store it locally for demo purposes. Management auto-escalation can be toggled separately.</p>
                <form id="complaintForm">
                    <label>Property<select name="property"><option value="">Select (optional)</option>${getAllProperties().map(p=>`<option value="${p.id}">${p.name} — ${p.area}</option>`).join('')}</select></label>
                    <label>Description<textarea name="desc" required></textarea></label>
                    <label>Photo<input type="file" name="photo" accept="image/*"></label>
                    <button class="btn btn-primary" type="submit">Submit Complaint</button>
                </form>
                <div id="complaintStatus" style="margin-top:10px"></div>
            `;
            featureModalBody.querySelector('#complaintForm')?.addEventListener('submit', async (e) => {
                e.preventDefault();
                const fd = new FormData(e.target);
                const prop = fd.get('property'); const desc = fd.get('desc'); const file = fd.get('photo');
                let photoData = '';
                if (file && file.size) {
                    photoData = await new Promise(res => { const reader = new FileReader(); reader.onload = () => res(reader.result); reader.readAsDataURL(file); });
                }
                const complaints = JSON.parse(localStorage.getItem('hostelmateComplaints') || '[]');
                const c = { id: Date.now(), property: prop || null, description: desc, photo: photoData, status: 'open', timestamp: new Date().toISOString() };
                complaints.push(c); localStorage.setItem('hostelmateComplaints', JSON.stringify(complaints));
                featureModalBody.querySelector('#complaintStatus').innerHTML = '<div class="notice">✅ Complaint submitted. It will appear in management queue.</div>';
                e.target.reset();
            });
            break;
        case 'payments':
            title.textContent = 'Payment Tracking';
            featureModalBody.innerHTML = `
                <p>Log a payment or view payment history for a property.</p>
                <form id="paymentForm">
                    <label>Property<select name="property" required><option value="">Select property</option>${getAllProperties().map(p=>`<option value="${p.id}">${p.name} — ${p.area}</option>`).join('')}</select></label>
                    <label>Amount<input type="number" name="amount" required></label>
                    <label>Date<input type="date" name="date" required></label>
                    <label>Status<select name="status"><option value="paid">Paid</option><option value="pending">Pending</option></select></label>
                    <button class="btn btn-primary" type="submit">Log Payment</button>
                </form>
                <div id="paymentsList" style="margin-top:12px"></div>
            `;
            const renderPayments = () => {
                const ps = JSON.parse(localStorage.getItem('hostelmatePayments') || '[]');
                featureModalBody.querySelector('#paymentsList').innerHTML = ps.length ? ps.map(p => `<div>${p.propertyName} — ₹${p.amount} — ${p.date} — <strong>${p.status}</strong></div>`).join('') : '<div>No payments logged yet.</div>';
            };
            featureModalBody.querySelector('#paymentForm')?.addEventListener('submit', (e) => {
                e.preventDefault();
                const fd = new FormData(e.target); const propId = fd.get('property'); const amount = fd.get('amount'); const date = fd.get('date'); const status = fd.get('status');
                const propName = getAllProperties().find(x=>String(x.id)===propId)?.name || 'Unknown';
                const ps = JSON.parse(localStorage.getItem('hostelmatePayments') || '[]');
                ps.push({ id: Date.now(), propertyId: propId, propertyName: propName, amount: Number(amount), date, status });
                localStorage.setItem('hostelmatePayments', JSON.stringify(ps));
                renderPayments(); e.target.reset();
            });
            renderPayments();
            break;
        case 'escalation':
            title.textContent = 'Auto-Escalation Settings';
            const cfg = JSON.parse(localStorage.getItem('hostelmateSettings') || '{}');
            const enabled = cfg.autoEscalate || false; const days = cfg.escalateAfterDays || 72;
            featureModalBody.innerHTML = `
                <p>Configure automatic escalation for unresolved complaints.</p>
                <label><input type="checkbox" id="esEnable" ${enabled? 'checked' : ''}> Enable Auto-Escalation</label>
                <label>Escalate after (hours)<input type="number" id="esDays" value="${days}" min="1"></label>
                <div style="margin-top:8px"><button class="btn btn-primary" id="esSave">Save</button></div>
            `;
            featureModalBody.querySelector('#esSave')?.addEventListener('click', () => {
                const en = !!featureModalBody.querySelector('#esEnable')?.checked; const d = Number(featureModalBody.querySelector('#esDays')?.value || 72);
                localStorage.setItem('hostelmateSettings', JSON.stringify({ autoEscalate: en, escalateAfterDays: d }));
                featureModalBody.insertAdjacentHTML('beforeend', '<div class="notice">✅ Settings saved.</div>');
            });
            break;
        default:
            title.textContent = 'Feature';
            featureModalBody.innerHTML = '<p>Coming soon.</p>';
    }
}

// wire up hero feature buttons — navigate to dashboard tabs with login check
document.querySelectorAll('.feature-btn').forEach(b => b.addEventListener('click', (e) => {
    const f = e.currentTarget.dataset.feature;
    if (f === 'booking') {
        // Room Booking just scrolls to explore section
        document.querySelector('#explore')?.scrollIntoView({ behavior: 'smooth' });
        return;
    }
    // All other features require login and navigate to user dashboard
    const user = JSON.parse(localStorage.getItem('hostelmate_user') || 'null');
    const tabMap = { roommate: 'roommate', complaint: 'complaints', payments: 'payments', escalation: 'complaints' };
    const targetTab = tabMap[f] || f;
    if (!user) {
        // Save intended destination and redirect to login
        localStorage.setItem('hostelmate_redirect', 'user.html#' + targetTab);
        alert('Please login first to access this feature');
        window.location.href = 'login.html';
        return;
    }
    window.location.href = 'user.html#' + targetTab;
}));

featureModalClose?.addEventListener('click', closeFeatureModal);
featureModal?.addEventListener('click', (e) => { if (e.target === featureModal) closeFeatureModal(); });

/* ============ MAP — DUAL ENGINE (Google / Leaflet) ============ */
function initMap() {
    const mapEl = document.getElementById('mapContainer');
    if (!mapEl) return;

    // Use Leaflet directly — fast, reliable, no billing required
    // Google Maps requires billing to be enabled; Leaflet is the primary engine
    if (typeof L !== 'undefined') {
        initLeafletMap(mapEl);
        return;
    }

    // If Leaflet isn't loaded yet, try Google Maps as fallback
    if (typeof google !== 'undefined' && google.maps && google.maps.Map) {
        try {
            state.map = new google.maps.Map(mapEl, {
                center: { lat: 12.9716, lng: 77.5946 },
                zoom: 12,
                mapTypeControl: false,
                streetViewControl: false,
                fullscreenControl: true,
                styles: [
                    { elementType: 'geometry', stylers: [{ color: '#1d2c4d' }] },
                    { elementType: 'labels.text.fill', stylers: [{ color: '#8ec3b9' }] },
                    { elementType: 'labels.text.stroke', stylers: [{ color: '#1a3646' }] },
                    { featureType: 'poi', stylers: [{ visibility: 'off' }] },
                    { featureType: 'transit', stylers: [{ visibility: 'off' }] },
                    { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0e1626' }] },
                    { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#304a7d' }] }
                ]
            });
            state.mapEngine = 'google';
            updateMapMarkers();
            return;
        } catch (e) {
            console.warn('Google Maps init failed:', e);
        }
    }

    // Show fallback message
    mapEl.innerHTML = '<div style="display:grid;place-items:center;height:100%;color:rgba(255,255,255,.5)"><div style="text-align:center"><i class="fa-solid fa-map-location-dot" style="font-size:2.5rem;margin-bottom:12px;display:block;color:#818cf8"></i><strong style="color:#fff">Map unavailable</strong><br>Please check your internet connection</div></div>';
}

function initLeafletMap(mapEl) {
    if (typeof L === 'undefined') {
        console.error('Leaflet library not loaded');
        mapEl.innerHTML = '<div style="display:grid;place-items:center;height:100%;color:rgba(255,255,255,.5);font-size:1rem"><div style="text-align:center"><i class="fa-solid fa-map-location-dot" style="font-size:2.5rem;margin-bottom:12px;display:block;color:#818cf8"></i><strong style="color:#fff">Map loading...</strong><br>Please check your internet connection</div></div>';
        return;
    }
    mapEl.innerHTML = ''; // Clear any previous content
    // Ensure container has explicit dimensions before initializing
    if (mapEl.offsetHeight === 0) {
        mapEl.style.minHeight = '450px';
    }
    state.mapEngine = 'leaflet';
    state.map = L.map(mapEl, {
        center: [12.9716, 77.5946],
        zoom: 12,
        scrollWheelZoom: true,
        zoomControl: true,
        attributionControl: true
    });
    // Dark-themed tile layer
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; OpenStreetMap &copy; CARTO',
        maxZoom: 19,
        subdomains: 'abcd'
    }).addTo(state.map);
    // Fix sizing after render — multiple attempts to handle various load timings
    const fixSize = () => { if (state.map) state.map.invalidateSize(); };
    setTimeout(fixSize, 100);
    setTimeout(fixSize, 300);
    setTimeout(fixSize, 600);
    setTimeout(fixSize, 1200);
    // Use ResizeObserver for reliable resize handling
    if (typeof ResizeObserver !== 'undefined') {
        const ro = new ResizeObserver(() => fixSize());
        ro.observe(mapEl);
    }
    updateMapMarkers();
}

function updateMapMarkers() {
    if (!state.map) return;
    if (state.mapEngine === 'google') updateGoogleMarkers();
    else if (state.mapEngine === 'leaflet') updateLeafletMarkers();
}
function updateMapUserMarker() {
    if (!state.map || !state.userLat) return;
    if (state.mapEngine === 'google') updateGoogleUserMarker();
    else if (state.mapEngine === 'leaflet') updateLeafletUserMarker();
}
function fitMapToMarkers() {
    if (!state.map || state.markers.length === 0) return;
    if (state.mapEngine === 'google') fitGoogleMarkers();
    else if (state.mapEngine === 'leaflet') fitLeafletMarkers();
}

/* --- GOOGLE MAP METHODS --- */
function updateGoogleMarkers() {
    state.markers.forEach(m => m.setMap(null));
    state.markers = [];
    const filtered = getFilteredProperties();
    const iw = new google.maps.InfoWindow();
    filtered.forEach(p => {
        const color = p.type === 'student' ? '#365ea9' : p.type === 'working' ? '#213f7d' : '#c5b08b';
        const m = new google.maps.Marker({
            position: { lat: p.latitude, lng: p.longitude },
            map: state.map, title: p.name,
            icon: { path: google.maps.SymbolPath.CIRCLE, scale: 10, fillColor: color, fillOpacity: .9, strokeColor: '#fff', strokeWeight: 2.5 }
        });
        m.addListener('click', () => {
            const gc = p.gender === 'girls' ? '#db2777' : p.gender === 'boys' ? '#365ea9' : '#8b5cf6';
            iw.setContent(`<div style="font-family:'Plus Jakarta Sans',sans-serif;min-width:200px;padding:4px">
                <div style="font-weight:800;font-size:1rem;margin-bottom:4px">${p.name}</div>
                <div style="color:#6e7584;font-size:.85rem;margin-bottom:6px">${p.area} • <span style="color:${gc};font-weight:700">${p.gender}</span></div>
                <div style="display:flex;justify-content:space-between;margin-bottom:8px">
                    <strong style="color:#213f7d">${money(p.price)}/mo</strong><span style="color:#c08a2d">⭐ ${p.rating}</span>
                </div>
                ${p.isGooglePlace ? '<div style="font-size:.72rem;color:#34a853;font-weight:700;margin-bottom:6px">📍 Via Google Maps</div>' : ''}
                <button onclick="document.querySelector('[data-view=\\'${p.id}\\']')?.click()" style="width:100%;padding:8px;border:0;border-radius:8px;background:#213f7d;color:#fff;font-weight:700;cursor:pointer">View Details</button>
            </div>`);
            iw.open(state.map, m);
        });
        state.markers.push(m);
    });
}
function updateGoogleUserMarker() {
    if (state.userMarker) state.userMarker.setMap(null);
    state.userMarker = new google.maps.Marker({
        position: { lat: state.userLat, lng: state.userLng }, map: state.map, title: 'You',
        icon: { path: google.maps.SymbolPath.CIRCLE, scale: 8, fillColor: '#4285f4', fillOpacity: 1, strokeColor: '#fff', strokeWeight: 3 }, zIndex: 999
    });
    new google.maps.Circle({ map: state.map, center: { lat: state.userLat, lng: state.userLng }, radius: 200, fillColor: '#4285f4', fillOpacity: .1, strokeColor: '#4285f4', strokeOpacity: .3, strokeWeight: 1 });
}
function fitGoogleMarkers() {
    const bounds = new google.maps.LatLngBounds();
    state.markers.forEach(m => bounds.extend(m.getPosition()));
    if (state.userMarker) bounds.extend(state.userMarker.getPosition());
    state.map.fitBounds(bounds);
    const l = google.maps.event.addListener(state.map, 'idle', () => { if (state.map.getZoom() > 15) state.map.setZoom(15); google.maps.event.removeListener(l); });
}

/* --- LEAFLET MAP METHODS --- */
function updateLeafletMarkers() {
    state.markers.forEach(m => state.map.removeLayer(m));
    state.markers = [];
    const filtered = getFilteredProperties();
    filtered.forEach(p => {
        const color = p.type === 'student' ? '#365ea9' : p.type === 'working' ? '#213f7d' : '#c5b08b';
        const icon = L.divIcon({
            className: 'custom-map-marker',
            html: `<div class="marker-dot" style="background:${color}"><i class="fa-solid fa-building" style="color:#fff;font-size:10px"></i></div>`,
            iconSize: [28, 28], iconAnchor: [14, 14]
        });
        const marker = L.marker([p.latitude, p.longitude], { icon })
            .addTo(state.map)
            .bindPopup(`<div class="map-popup-content">
                <strong>${p.name}</strong><p>${p.area} • ${p.gender}</p>
                <p class="popup-price">${money(p.price)}/month • ⭐ ${p.rating}</p>
                ${p.isGooglePlace ? '<p style="color:#34a853;font-weight:700;font-size:.72rem">📍 Via Google Maps</p>' : ''}
                <button onclick="document.querySelector('[data-view=\\'${p.id}\\']')?.click()" class="popup-btn">View Details</button>
            </div>`);
        state.markers.push(marker);
    });
}
function updateLeafletUserMarker() {
    if (state.userMarker) state.map.removeLayer(state.userMarker);
    const icon = L.divIcon({ className: 'user-location-marker', html: '<div class="user-dot"><div class="user-dot-pulse"></div></div>', iconSize: [20, 20], iconAnchor: [10, 10] });
    state.userMarker = L.marker([state.userLat, state.userLng], { icon }).addTo(state.map).bindPopup('<strong>📍 You are here</strong>');
}
function fitLeafletMarkers() {
    const group = L.featureGroup(state.markers);
    if (state.userMarker) group.addLayer(state.userMarker);
    state.map.fitBounds(group.getBounds().pad(0.1));
}

/* ============ EVENT HANDLERS ============ */
hamburger?.addEventListener('click', () => navLinks.classList.toggle('is-open'));
document.querySelectorAll('.chip[data-filter]').forEach(chip => {
    chip.addEventListener('click', () => {
        document.querySelectorAll('.chip[data-filter]').forEach(c => c.classList.remove('is-active'));
        chip.classList.add('is-active'); state.filter = chip.dataset.filter; renderProperties();
    });
});
document.querySelectorAll('.chip[data-area]').forEach(chip => {
    chip.addEventListener('click', () => {
        document.querySelectorAll('.chip[data-area]').forEach(c => c.classList.remove('is-active'));
        if (state.area === chip.dataset.area) { state.area = ''; } else { chip.classList.add('is-active'); state.area = chip.dataset.area; }
        renderProperties();
    });
});
document.querySelectorAll('.chip[data-gender]').forEach(chip => {
    chip.addEventListener('click', () => {
        document.querySelectorAll('.chip[data-gender]').forEach(c => c.classList.remove('is-active'));
        if (state.gender === chip.dataset.gender) { state.gender = ''; } else { chip.classList.add('is-active'); state.gender = chip.dataset.gender; }
        renderProperties();
    });
});
searchButton?.addEventListener('click', () => {
    state.type = typeSearch?.value || ''; renderProperties();
    document.querySelector('#explore')?.scrollIntoView({ behavior: 'smooth' });
});
nearMeBtn?.addEventListener('click', () => {
    requestLocation(); document.querySelector('#explore')?.scrollIntoView({ behavior: 'smooth' });
});
locationBtn?.addEventListener('click', requestLocation);
document.getElementById('contactForm')?.addEventListener('submit', e => { e.preventDefault(); e.target.reset(); alert('Thanks! Your enquiry has been sent.'); });
modalClose?.addEventListener('click', closeModal);
modal?.addEventListener('click', e => { if (e.target === modal) closeModal(); });
modalBookBtn?.addEventListener('click', () => { bookingForm?.classList.add('is-open'); modalBookBtn.style.display = 'none'; modalCallBtn.style.display = 'none'; });
cancelBookingBtn?.addEventListener('click', () => { bookingForm?.classList.remove('is-open'); bookingForm?.reset(); modalBookBtn.style.display = 'inline-block'; modalCallBtn.style.display = 'inline-block'; });
bookingForm?.addEventListener('submit', e => {
    e.preventDefault();
    const fd = new FormData(bookingForm);
    const booking = { property: state.selectedProperty?.name, name: fd.get('name'), email: fd.get('email'), phone: fd.get('phone'), moveInDate: fd.get('moveInDate'), duration: fd.get('duration'), timestamp: new Date().toLocaleString() };
    const bookings = JSON.parse(localStorage.getItem('hostelmateBookings') || '[]');
    bookings.push(booking); localStorage.setItem('hostelmateBookings', JSON.stringify(bookings));
    alert(`✅ Booking confirmed!\n\nProperty: ${booking.property}\nName: ${booking.name}\nMove-in: ${booking.moveInDate}`);
    bookingForm.reset(); bookingForm.classList.remove('is-open'); modalBookBtn.style.display = 'inline-block'; modalCallBtn.style.display = 'inline-block'; closeModal();
});
modalCallBtn?.addEventListener('click', () => { if (state.selectedProperty?.phone) window.open(`tel:${state.selectedProperty.phone}`); });
document.addEventListener('click', e => {
    if (e.target.closest('#viewMapBtn')) {
        const p = state.selectedProperty;
        if (p) { const url = state.userLat ? `https://www.google.com/maps/dir/${state.userLat},${state.userLng}/${p.latitude},${p.longitude}` : `https://www.google.com/maps?q=${p.latitude},${p.longitude}`; window.open(url, '_blank'); }
    }
    const st = e.target.closest('[data-scroll]')?.dataset.scroll;
    if (st) { e.preventDefault(); document.querySelector(st)?.scrollIntoView({ behavior: 'smooth' }); }
});
chatbotLauncher?.addEventListener('click', () => {
    const isOpen = chatbotPanel?.classList.contains('is-open');
    if (isOpen) closeChatbot(); else openChatbot();
});
chatbotClose?.addEventListener('click', closeChatbot);
chatbotPanel?.addEventListener('click', e => e.stopPropagation());
document.querySelectorAll('.chatbot-chip').forEach(chip => {
    chip.addEventListener('click', () => {
        const action = chip.dataset.chatAction;
        handleChatShortcut(action);
    });
});
chatbotForm?.addEventListener('submit', e => {
    e.preventDefault();
    handleChatSubmit(chatbotInput?.value || '');
});
document.querySelectorAll('.faq-item').forEach(item => {
    const toggle = () => { const open = item.classList.toggle('is-open'); item.setAttribute('aria-expanded', String(open)); };
    item.addEventListener('click', toggle);
    item.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
});

/* ============ OBSERVERS ============ */
const revealObs = new IntersectionObserver(entries => { entries.forEach(e => { if (e.isIntersecting) e.target.classList.add('is-visible'); }); }, { threshold: 0.12 });
document.querySelectorAll('.reveal').forEach(el => revealObs.observe(el));
window.addEventListener('scroll', () => { document.getElementById('navbar')?.classList.toggle('is-scrolled', window.scrollY > 20); });
window.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

/* ============ INIT ============ */
function init() {
    renderProperties();
    setTimeout(initMap, 200);
    setTimeout(requestLocation, 1500);
    const statCount = document.getElementById('statCount');
    if (statCount) statCount.textContent = properties.length * 6;
    initDropdowns();
    checkUserSession();
    restoreChatHistory();
}
function initDropdowns() {
    const trigger = document.getElementById('signupTrigger');
    const dropdown = document.getElementById('signupDropdown');
    if (!trigger || !dropdown) return;
    trigger.addEventListener('click', (e) => { e.stopPropagation(); dropdown.classList.toggle('is-open'); });
    document.addEventListener('click', () => dropdown.classList.remove('is-open'));
}
function checkUserSession() {
    const user = JSON.parse(localStorage.getItem('hostelmate_user') || 'null');
    const dropdown = document.getElementById('signupDropdown');
    if (!dropdown) return;
    if (user) {
        dropdown.innerHTML = `<button class="btn btn-ghost nav-dropdown-trigger" id="userTrigger"><i class="fa-solid fa-circle-user"></i> ${user.name.split(' ')[0]} <i class="fa-solid fa-chevron-down dd-arrow"></i></button>
            <div class="nav-dropdown-menu"><a href="user.html" class="dropdown-item"><i class="fa-solid fa-house-user"></i> My Dashboard</a>
            <a href="user.html#bookings" class="dropdown-item"><i class="fa-solid fa-calendar-check"></i> My Bookings</a>
            <a class="dropdown-item" id="logoutBtn" style="cursor:pointer"><i class="fa-solid fa-right-from-bracket"></i> Logout</a></div>`;
        dropdown.querySelector('#userTrigger')?.addEventListener('click', (e) => { e.stopPropagation(); dropdown.classList.toggle('is-open'); });
        dropdown.querySelector('#logoutBtn')?.addEventListener('click', () => { localStorage.removeItem('hostelmate_user'); location.reload(); });
        document.addEventListener('click', () => dropdown.classList.remove('is-open'));
    }
}
if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', init); } else { init(); }
