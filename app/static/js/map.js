// static/js/map.js

let map;
let directionsService;
let directionsRenderer;
let startAutocomplete;
let endAutocomplete;
let currentRoute;
let currentMarkers = [];
let allRoutePolylines = [];

// Initialize map
function initMap() {
    // Center on Pakistan
    const pakistan = { lat: 30.3753, lng: 69.3451 };
    
    // Create map
    map = new google.maps.Map(document.getElementById("map"), {
        zoom: 5,
        center: pakistan,
        mapTypeControl: true,
        streetViewControl: false,
        mapTypeId: 'terrain',
        styles: [
            {
                featureType: 'administrative.country',
                elementType: 'geometry.stroke',
                stylers: [{ color: '#000000' }, { weight: 1 }]
            }
        ]
    });

    // Initialize directions service
    directionsService = new google.maps.DirectionsService();
    directionsRenderer = new google.maps.DirectionsService();

    // Set up Pakistan boundaries
    setupPakistanBoundaries();
    
    // Initialize autocomplete
    setupAutocomplete();

    // Add event listener for route calculation
    const calculateButton = document.getElementById('calculate-route');
    if (calculateButton) {
        calculateButton.addEventListener('click', calculateRoute);
        console.log('Route calculation button listener added');
    }
}

function setupPakistanBoundaries() {
    // Pakistan polygon coordinates
    const pakistanCoords = [
        { lat: 37.097, lng: 74.557 },
        { lat: 35.494, lng: 77.829 },
        { lat: 23.702, lng: 68.859 },
        { lat: 23.799, lng: 61.497 },
        { lat: 37.097, lng: 74.557 }
    ];

    // Create and add polygon
    const pakistanPolygon = new google.maps.Polygon({
        paths: pakistanCoords,
        strokeColor: '#4CAF50',
        strokeOpacity: 0.8,
        strokeWeight: 2,
        fillColor: '#4CAF50',
        fillOpacity: 0.1
    });

    pakistanPolygon.setMap(map);
}

function setupAutocomplete() {
    // Set up autocomplete for start and end locations
    const startInput = document.getElementById('start-location');
    const endInput = document.getElementById('end-location');

    if (startInput && endInput) {
        const options = {
            componentRestrictions: { country: 'pk' },
            strictBounds: true,
            fields: ['geometry', 'formatted_address']
        };

        startAutocomplete = new google.maps.places.Autocomplete(startInput, options);
        endAutocomplete = new google.maps.places.Autocomplete(endInput, options);

        console.log('Autocomplete initialized');
    }
}

async function calculateRoute() {
    console.log('Calculate route function called');

    // Get places from autocomplete
    const startPlace = startAutocomplete.getPlace();
    const endPlace = endAutocomplete.getPlace();

    if (!startPlace || !startPlace.geometry || !endPlace || !endPlace.geometry) {
        alert("Please select valid locations from the dropdown suggestions");
        return;
    }

    // Show loading indicator
    showLoading(true);

    const routeData = {
        start: {
            lat: startPlace.geometry.location.lat(),
            lng: startPlace.geometry.location.lng()
        },
        end: {
            lat: endPlace.geometry.location.lat(),
            lng: endPlace.geometry.location.lng()
        },
        preference: document.getElementById('route-preference').value
    };

    try {
        const response = await fetch('/calculate_route', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(routeData)
        });

        const data = await response.json();
        console.log('Route data received:', data);

        if (data.status === 'success') {
            // Clear previous routes
            clearMap();
            
            // Display the route
            displayRoute(data.route, data.summary);
            
            // Show weather and summary information
            if (data.weather) displayWeatherInfo(data.weather);
            if (data.summary) displayRouteSummary(data.summary);
        } else {
            alert(data.message || 'Could not calculate route');
        }
    } catch (error) {
        console.error('Error calculating route:', error);
        alert('Error calculating route. Please try again.');
    } finally {
        showLoading(false);
    }
}

function displayRoute(routePoints, summary) {
    console.log('Displaying route:', routePoints);

    // Convert points to LatLng
    const path = routePoints.map(point => ({
        lat: point[0],
        lng: point[1]
    }));

    // Create polyline for route
    const routePolyline = new google.maps.Polyline({
        path: path,
        geodesic: true,
        strokeColor: '#4285F4',
        strokeOpacity: 1.0,
        strokeWeight: 4,
        icons: [{
            icon: {
                path: google.maps.SymbolPath.FORWARD_CLOSED_ARROW
            },
            offset: '100%',
            repeat: '100px'
        }]
    });

    // Add the route to the map
    routePolyline.setMap(map);
    currentRoute = routePolyline;

    // Add markers
    addRouteMarkers(path[0], path[path.length - 1]);

    // Fit map to show route
    const bounds = new google.maps.LatLngBounds();
    path.forEach(point => bounds.extend(point));
    map.fitBounds(bounds);

    // Add route click listener
    routePolyline.addListener('click', (e) => {
        showRouteInfo(e.latLng, summary);
    });
}

function addRouteMarkers(start, end) {
    // Create markers
    const startMarker = new google.maps.Marker({
        position: start,
        map: map,
        icon: {
            path: google.maps.SymbolPath.CIRCLE,
            scale: 8,
            fillColor: '#4CAF50',
            fillOpacity: 1,
            strokeWeight: 2,
            strokeColor: '#FFFFFF'
        },
        title: 'Start'
    });

    const endMarker = new google.maps.Marker({
        position: end,
        map: map,
        icon: {
            path: google.maps.SymbolPath.CIRCLE,
            scale: 8,
            fillColor: '#F44336',
            fillOpacity: 1,
            strokeWeight: 2,
            strokeColor: '#FFFFFF'
        },
        title: 'Destination'
    });

    currentMarkers.push(startMarker, endMarker);
}

function showRouteInfo(position, summary) {
    const infoWindow = new google.maps.InfoWindow({
        content: `
            <div class="p-3">
                <h3 class="font-bold mb-2">Route Information</h3>
                <div class="text-sm">
                    <p>Distance: ${summary.total_distance_km.toFixed(1)} km</p>
                    <p>Est. Time: ${(summary.estimated_time_hours * 60).toFixed(0)} min</p>
                    <p>Weather: ${summary.weather_impact.level}</p>
                </div>
            </div>
        `
    });

    infoWindow.setPosition(position);
    infoWindow.open(map);
}

function displayWeatherInfo(weather) {
    const weatherCard = document.getElementById('weather-card');
    const weatherInfo = document.getElementById('weather-info');
    
    if (!weatherCard || !weatherInfo || !weather) return;
    
    weatherCard.classList.remove('hidden');
    const content = `
        <div class="grid grid-cols-2 gap-4">
            <div class="p-3 bg-blue-50 rounded-lg">
                <h3 class="font-medium text-blue-800">Start Location</h3>
                <div>Temperature: ${weather.start.temperature}°C</div>
                <div>Conditions: ${weather.start.description}</div>
            </div>
            <div class="p-3 bg-blue-50 rounded-lg">
                <h3 class="font-medium text-blue-800">Destination</h3>
                <div>Temperature: ${weather.destination.temperature}°C</div>
                <div>Conditions: ${weather.destination.description}</div>
            </div>
        </div>
    `;
    weatherInfo.innerHTML = content;
}

function displayRouteSummary(summary) {
    const summaryDiv = document.getElementById('route-summary');
    if (!summaryDiv || !summary) return;

    summaryDiv.classList.remove('hidden');
    const content = `
        <div class="grid grid-cols-2 gap-4">
            <div class="p-3 bg-gray-50 rounded-lg">
                <div class="font-medium">Distance</div>
                <div class="text-lg">${summary.total_distance_km.toFixed(1)} km</div>
            </div>
            <div class="p-3 bg-gray-50 rounded-lg">
                <div class="font-medium">Estimated Time</div>
                <div class="text-lg">${(summary.estimated_time_hours * 60).toFixed(0)} min</div>
            </div>
        </div>
        <div class="mt-4 p-3 bg-blue-50 rounded-lg">
            <div class="font-medium">Weather Impact</div>
            <div>${summary.weather_impact.advice}</div>
        </div>
    `;
    summaryDiv.innerHTML = content;
}

function clearMap() {
    // Clear current route
    if (currentRoute) {
        currentRoute.setMap(null);
    }

    // Clear markers
    currentMarkers.forEach(marker => marker.setMap(null));
    currentMarkers = [];

    // Clear alternative routes
    allRoutePolylines.forEach(polyline => polyline.setMap(null));
    allRoutePolylines = [];
}

function showLoading(show) {
    const loading = document.getElementById('loading');
    if (loading) {
        loading.style.display = show ? 'flex' : 'none';
    }
}

// Initialize map when the page loads
window.addEventListener('load', () => {
    console.log('Page loaded, initializing map');
    initMap();
});

// Make functions available globally
window.initMap = initMap;