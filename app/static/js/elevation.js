// static/js/elevation.js

class ElevationModule {
    constructor() {
        this.elevationChart = null;
    }

    displayElevationProfile(elevationData) {
        const ctx = document.getElementById('elevationChart').getContext('2d');
        
        // Destroy existing chart if it exists
        if (this.elevationChart) {
            this.elevationChart.destroy();
        }

        const distances = this.calculateDistances(elevationData);
        const elevations = elevationData.map(point => point.elevation);

        this.elevationChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: distances.map(d => `${d.toFixed(1)} km`),
                datasets: [{
                    label: 'Elevation (m)',
                    data: elevations,
                    borderColor: 'rgb(75, 192, 192)',
                    backgroundColor: 'rgba(75, 192, 192, 0.2)',
                    fill: true,
                    tension: 0.3
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    title: {
                        display: true,
                        text: 'Route Elevation Profile'
                    },
                    tooltip: {
                        callbacks: {
                            label: (context) => {
                                return `Elevation: ${context.parsed.y}m`;
                            }
                        }
                    }
                },
                scales: {
                    y: {
                        title: {
                            display: true,
                            text: 'Elevation (meters)'
                        },
                        beginAtZero: false
                    },
                    x: {
                        title: {
                            display: true,
                            text: 'Distance (km)'
                        }
                    }
                }
            }
        });

        this.addElevationSummary(elevationData);
    }

    calculateDistances(elevationData) {
        const distances = [0];
        let totalDistance = 0;

        for (let i = 1; i < elevationData.length; i++) {
            const prevPoint = elevationData[i - 1];
            const currentPoint = elevationData[i];
            
            const distance = this.calculateDistance(
                prevPoint.lat, prevPoint.lng,
                currentPoint.lat, currentPoint.lng
            );
            
            totalDistance += distance;
            distances.push(totalDistance);
        }

        return distances;
    }

    calculateDistance(lat1, lon1, lat2, lon2) {
        const R = 6371; // Earth's radius in km
        const dLat = this.deg2rad(lat2 - lat1);
        const dLon = this.deg2rad(lon2 - lon1);
        const a = 
            Math.sin(dLat/2) * Math.sin(dLat/2) +
            Math.cos(this.deg2rad(lat1)) * Math.cos(this.deg2rad(lat2)) * 
            Math.sin(dLon/2) * Math.sin(dLon/2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
        return R * c;
    }

    deg2rad(deg) {
        return deg * (Math.PI/180);
    }

    addElevationSummary(elevationData) {
        const elevations = elevationData.map(point => point.elevation);
        const maxElevation = Math.max(...elevations);
        const minElevation = Math.min(...elevations);
        const totalAscent = this.calculateTotalAscent(elevations);
        const totalDescent = this.calculateTotalDescent(elevations);

        const summaryDiv = document.createElement('div');
        summaryDiv.className = 'grid grid-cols-2 md:grid-cols-4 gap-4 mt-4 text-sm';
        summaryDiv.innerHTML = `
            <div class="text-center p-2 bg-gray-50 rounded">
                <div class="text-gray-600">Max Elevation</div>
                <div class="font-bold">${maxElevation.toFixed(0)}m</div>
            </div>
            <div class="text-center p-2 bg-gray-50 rounded">
                <div class="text-gray-600">Min Elevation</div>
                <div class="font-bold">${minElevation.toFixed(0)}m</div>
            </div>
            <div class="text-center p-2 bg-gray-50 rounded">
                <div class="text-gray-600">Total Ascent</div>
                <div class="font-bold">${totalAscent.toFixed(0)}m</div>
            </div>
            <div class="text-center p-2 bg-gray-50 rounded">
                <div class="text-gray-600">Total Descent</div>
                <div class="font-bold">${totalDescent.toFixed(0)}m</div>
            </div>
        `;

        document.getElementById('elevation-profile').appendChild(summaryDiv);
    }

    calculateTotalAscent(elevations) {
        let totalAscent = 0;
        for (let i = 1; i < elevations.length; i++) {
            const elevation_difference = elevations[i] - elevations[i-1];
            if (elevation_difference > 0) {
                totalAscent += elevation_difference;
            }
        }
        return totalAscent;
    }

    calculateTotalDescent(elevations) {
        let totalDescent = 0;
        for (let i = 1; i < elevations.length; i++) {
            const elevation_difference = elevations[i-1] - elevations[i];
            if (elevation_difference > 0) {
                totalDescent += elevation_difference;
            }
        }
        return totalDescent;
    }
}

const elevationModule = new ElevationModule();
window.elevationModule = elevationModule;