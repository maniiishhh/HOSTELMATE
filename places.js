/* ============ GOOGLE PLACES SERVICE ============ */
/*
 * Fetches real PG/Hostel listings from Google Places API
 * and converts them into our property format.
 */

const GOOGLE_API_KEY = 'AIzaSyBqiiGwQXZGEbEHEMDC-rc5SLobkiR2pa4';

const SEARCH_QUERIES = [
    'PG near me Bangalore',
    'paying guest Bangalore',
    'hostel Bangalore',
    'co-living space Bangalore',
    'boys PG Bangalore',
    'girls PG Bangalore',
    'student hostel Bangalore',
    'working professional PG Bangalore'
];

const BANGALORE_AREAS = [
    { name: 'Koramangala', lat: 12.9352, lng: 77.6245 },
    { name: 'HSR Layout', lat: 12.9116, lng: 77.6389 },
    { name: 'Indiranagar', lat: 12.9784, lng: 77.6408 },
    { name: 'BTM Layout', lat: 12.9166, lng: 77.6101 },
    { name: 'Marathahalli', lat: 12.9591, lng: 77.6974 },
    { name: 'Electronic City', lat: 12.8399, lng: 77.6770 },
    { name: 'Whitefield', lat: 12.9698, lng: 77.7500 },
    { name: 'Jayanagar', lat: 12.9299, lng: 77.5838 },
    { name: 'JP Nagar', lat: 12.9063, lng: 77.5857 },
    { name: 'Bellandur', lat: 12.9256, lng: 77.6763 },
    { name: 'Sarjapur Road', lat: 12.9107, lng: 77.6872 },
    { name: 'Hebbal', lat: 13.0358, lng: 77.5970 },
    { name: 'Banashankari', lat: 12.9255, lng: 77.5468 },
    { name: 'Yelahanka', lat: 13.1005, lng: 77.5963 },
    { name: 'Rajajinagar', lat: 12.9900, lng: 77.5537 },
    { name: 'Malleswaram', lat: 13.0035, lng: 77.5647 }
];

/* Convert Google Place result into our property format */
function googlePlaceToProperty(place, index) {
    const lat = place.geometry.location.lat();
    const lng = place.geometry.location.lng();

    // Determine area from coordinates
    let closestArea = 'Bangalore';
    let minDist = Infinity;
    BANGALORE_AREAS.forEach(a => {
        const d = Math.sqrt((lat - a.lat) ** 2 + (lng - a.lng) ** 2);
        if (d < minDist) { minDist = d; closestArea = a.name; }
    });

    // Determine type and gender from name/types
    const nameLower = (place.name || '').toLowerCase();
    const vicinity = (place.vicinity || place.formatted_address || '').toLowerCase();
    let type = 'working';
    let gender = 'co-ed';
    if (nameLower.includes('student') || nameLower.includes('hostel')) type = 'student';
    if (nameLower.includes('coliv') || nameLower.includes('co-liv') || nameLower.includes('co liv')) type = 'co-living';
    if (nameLower.includes('girl') || nameLower.includes('ladies') || nameLower.includes('women') || nameLower.includes('female')) gender = 'girls';
    if (nameLower.includes('boy') || nameLower.includes('gents') || nameLower.includes('men') || nameLower.includes('male')) gender = 'boys';

    // Get photo URL
    let photoUrl = 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?w=600&h=400&fit=crop';
    if (place.photos && place.photos.length > 0) {
        photoUrl = place.photos[0].getUrl({ maxWidth: 600, maxHeight: 400 });
    }

    // Generate realistic price based on area and rating
    const basePrice = type === 'co-living' ? 9000 : type === 'student' ? 5500 : 7000;
    const ratingMod = (place.rating || 3.5) * 400;
    const price = Math.round((basePrice + ratingMod + Math.random() * 2000) / 100) * 100;

    // Generate realistic room counts
    const totalRooms = Math.floor(Math.random() * 30) + 10;
    const available = Math.floor(Math.random() * 8) + 1;

    // Default amenities based on type
    const amenities = ['Wi-Fi', 'Furnished Rooms', 'Hot Water', 'Power Backup'];
    if (type === 'co-living') amenities.push('Gym', 'Common Area', 'Events');
    if (type === 'student') amenities.push('Meals', 'Study Room');
    if (type === 'working') amenities.push('Housekeeping', 'Laundry');
    if (place.rating >= 4.0) amenities.push('AC Rooms', 'Security');

    const features = amenities.slice(0, 4);

    return {
        id: 1000 + index,
        name: place.name || 'PG in ' + closestArea,
        type: type,
        gender: gender,
        city: 'Bengaluru',
        area: closestArea,
        address: place.vicinity || place.formatted_address || closestArea + ', Bangalore',
        latitude: lat,
        longitude: lng,
        price: price,
        rating: place.rating || 3.5,
        reviews: place.user_ratings_total || Math.floor(Math.random() * 200) + 10,
        image: photoUrl,
        description: `${place.name} is a well-maintained ${type} accommodation in ${closestArea}, Bangalore. ${place.rating >= 4 ? 'Highly rated by residents for its excellent amenities and location.' : 'Conveniently located with good connectivity to major tech parks and educational institutions.'}`,
        amenities: amenities,
        features: features,
        rules: ['Valid ID proof required', 'No smoking in rooms', 'Visitors allowed till 9 PM', 'Maintain cleanliness'],
        rooms: totalRooms,
        available: available,
        owner: 'Property Manager',
        phone: '+91 ' + (Math.floor(Math.random() * 9000000000) + 1000000000),
        email: place.name ? place.name.toLowerCase().replace(/[^a-z0-9]/g, '').substring(0, 12) + '@gmail.com' : 'contact@pg.com',
        website: '',
        isGooglePlace: true,
        placeId: place.place_id
    };
}

/* Fetch PGs from Google Places for a specific location */
function searchGooglePlaces(service, location, query) {
    return new Promise((resolve) => {
        const request = {
            location: location,
            radius: 5000,
            keyword: query,
            type: ['lodging']
        };
        service.nearbySearch(request, (results, status, pagination) => {
            if (status === google.maps.places.PlacesServiceStatus.OK && results) {
                // Get next page too if available
                const allResults = [...results];
                if (pagination && pagination.hasNextPage) {
                    setTimeout(() => {
                        pagination.nextPage();
                    }, 300);
                    // We'll handle via callback below
                }
                resolve(allResults);
            } else {
                resolve([]);
            }
        });
    });
}

/* Master function: fetch PGs from multiple areas and queries */
async function fetchAllGooglePlaces(userLat, userLng) {
    if (typeof google === 'undefined' || !google.maps || !google.maps.places) {
        console.warn('Google Maps API not loaded');
        return [];
    }

    const mapDiv = document.getElementById('mapContainer') || document.createElement('div');
    const service = new google.maps.places.PlacesService(mapDiv);

    const allPlaces = new Map(); // Use place_id as key to deduplicate
    const searchPromises = [];

    // Search near user location
    if (userLat && userLng) {
        const userLoc = new google.maps.LatLng(userLat, userLng);
        searchPromises.push(
            searchGooglePlaces(service, userLoc, 'PG paying guest'),
            searchGooglePlaces(service, userLoc, 'hostel accommodation')
        );
    }

    // Search in key Bangalore areas
    const searchAreas = BANGALORE_AREAS.slice(0, 8); // Top 8 areas
    for (const area of searchAreas) {
        const loc = new google.maps.LatLng(area.lat, area.lng);
        searchPromises.push(
            searchGooglePlaces(service, loc, 'PG paying guest hostel')
        );
    }

    // Wait for all searches
    const results = await Promise.all(searchPromises);
    results.forEach(places => {
        places.forEach(place => {
            if (place.place_id && !allPlaces.has(place.place_id)) {
                allPlaces.set(place.place_id, place);
            }
        });
    });

    // Convert to our format
    let index = 0;
    const converted = [];
    allPlaces.forEach(place => {
        converted.push(googlePlaceToProperty(place, index++));
    });

    console.log(`✅ Fetched ${converted.length} real PGs from Google Places API`);
    return converted;
}

/* Status indicator */
function showLoadingStatus(msg) {
    const banner = document.getElementById('locationBanner');
    const text = document.getElementById('locationText');
    if (banner && text) {
        banner.classList.add('is-visible');
        text.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> ${msg}`;
    }
}
