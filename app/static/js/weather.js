// static/js/weather.js

class WeatherModule {
    constructor() {
        this.hourlyChart = null;
        this.weatherCache = new Map();
        this.CACHE_DURATION = 1000 * 60 * 15; // 15 minutes
    }

    displayWeatherInfo(weather) {
        const weatherCard = document.getElementById('weather-card');
        const weatherDiv = document.getElementById('weather-info');
        
        if (!weather || !weather.start || !weather.destination) {
            weatherCard.classList.add('hidden');
            return;
        }

        weatherCard.classList.remove('hidden');
        
        const startIconUrl = `http://openweathermap.org/img/wn/${weather.start.icon}@2x.png`;
        const endIconUrl = `http://openweathermap.org/img/wn/${weather.destination.icon}@2x.png`;
        
        weatherDiv.innerHTML = `
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                <!-- Start Location Weather -->
                <div class="bg-blue-50 rounded-lg p-3">
                    <h3 class="font-medium text-blue-800 mb-2">Start Location Weather</h3>
                    <div class="flex items-center">
                        <img src="${startIconUrl}" alt="${weather.start.conditions}" class="w-16 h-16">
                        <div class="ml-2">
                            <div class="text-2xl font-bold">${weather.start.temperature}°C</div>
                            <div class="text-sm text-gray-600">${weather.start.description}</div>
                        </div>
                    </div>
                    <div class="grid grid-cols-2 gap-2 mt-2 text-sm">
                        <div class="text-gray-600">Feels like: ${weather.start.feels_like}°C</div>
                        <div class="text-gray-600">Humidity: ${weather.start.humidity}%</div>
                        <div class="text-gray-600">Visibility: ${weather.start.visibility}km</div>
                        <div class="text-gray-600">Wind: ${weather.start.wind_speed}m/s</div>
                    </div>
                </div>

                <!-- Destination Weather -->
                <div class="bg-blue-50 rounded-lg p-3">
                    <h3 class="font-medium text-blue-800 mb-2">Destination Weather</h3>
                    <div class="flex items-center">
                        <img src="${endIconUrl}" alt="${weather.destination.conditions}" class="w-16 h-16">
                        <div class="ml-2">
                            <div class="text-2xl font-bold">${weather.destination.temperature}°C</div>
                            <div class="text-sm text-gray-600">${weather.destination.description}</div>
                        </div>
                    </div>
                    <div class="grid grid-cols-2 gap-2 mt-2 text-sm">
                        <div class="text-gray-600">Feels like: ${weather.destination.feels_like}°C</div>
                        <div class="text-gray-600">Humidity: ${weather.destination.humidity}%</div>
                        <div class="text-gray-600">Visibility: ${weather.destination.visibility}km</div>
                        <div class="text-gray-600">Wind: ${weather.destination.wind_speed}m/s</div>
                    </div>
                </div>
            </div>

            <!-- Weather Alerts -->
            ${this.createWeatherAlerts(weather)}

            <!-- Air Quality -->
            ${weather.airQuality ? this.createAirQualityInfo(weather.airQuality) : ''}

            <!-- Weather Impact Assessment -->
            ${weather.summary?.weather_impact ? `
                <div class="mt-4 ${this.getWeatherImpactClass(weather.summary.weather_impact.level)} p-3 rounded-lg">
                    <h3 class="font-medium mb-2">Travel Conditions</h3>
                    <div class="text-sm">
                        <div class="font-medium">Impact Level: ${weather.summary.weather_impact.level}</div>
                        <div class="mt-1">${weather.summary.weather_impact.advice}</div>
                    </div>
                </div>
            ` : ''}
        `;

        // Display hourly forecast if available
        if (weather.hourly) {
            this.displayHourlyForecast(weather.hourly);
        }
    }

    createWeatherAlerts(weather) {
        if (!weather.alerts || weather.alerts.length === 0) return '';

        return `
            <div class="mt-4 bg-red-50 rounded-lg p-3">
                <h3 class="font-medium text-red-800 mb-2">Weather Alerts</h3>
                <div class="space-y-2">
                    ${weather.alerts.map(alert => `
                        <div class="text-sm text-red-700">
                            <div class="font-medium">${alert.event}</div>
                            <div class="text-xs">${alert.description}</div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    }

    createAirQualityInfo(airQuality) {
        const aqiLevels = {
            1: { text: 'Good', class: 'text-green-600' },
            2: { text: 'Fair', class: 'text-yellow-600' },
            3: { text: 'Moderate', class: 'text-orange-600' },
            4: { text: 'Poor', class: 'text-red-600' },
            5: { text: 'Very Poor', class: 'text-purple-600' }
        };

        const aqiInfo = aqiLevels[airQuality.aqi] || { text: 'Unknown', class: 'text-gray-600' };

        return `
            <div class="mt-4 bg-gray-50 rounded-lg p-3">
                <h3 class="font-medium text-gray-800 mb-2">Air Quality</h3>
                <div class="grid grid-cols-2 gap-4">
                    <div>
                        <div class="text-sm text-gray-600">AQI Level</div>
                        <div class="font-medium ${aqiInfo.class}">${aqiInfo.text}</div>
                    </div>
                    <div>
                        <div class="text-sm text-gray-600">Main Pollutant</div>
                        <div class="font-medium">${airQuality.mainPollutant}</div>
                    </div>
                </div>
            </div>
        `;
    }

    displayHourlyForecast(hourlyData) {
        const ctx = document.getElementById('hourlyForecastChart');
        if (!ctx) return;

        // Destroy existing chart if it exists
        if (this.hourlyChart) {
            this.hourlyChart.destroy();
        }

        const hours = hourlyData.map(item => item.time);
        const temperatures = hourlyData.map(item => item.temperature);
        const precipitation = hourlyData.map(item => item.precipitation);

        this.hourlyChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: hours,
                datasets: [
                    {
                        label: 'Temperature (°C)',
                        data: temperatures,
                        borderColor: '#FF6384',
                        backgroundColor: 'rgba(255, 99, 132, 0.1)',
                        fill: true,
                        tension: 0.4,
                        yAxisID: 'y'
                    },
                    {
                        label: 'Precipitation (mm)',
                        data: precipitation,
                        borderColor: '#36A2EB',
                        backgroundColor: 'rgba(54, 162, 235, 0.1)',
                        fill: true,
                        tension: 0.4,
                        yAxisID: 'y1'
                    }
                ]
            },
            options: {
                responsive: true,
                interaction: {
                    mode: 'index',
                    intersect: false
                },
                plugins: {
                    title: {
                        display: true,
                        text: 'Hourly Weather Forecast'
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                const label = context.dataset.label || '';
                                const value = context.parsed.y;
                                return `${label}: ${value.toFixed(1)}`;
                            }
                        }
                    }
                },
                scales: {
                    y: {
                        type: 'linear',
                        display: true,
                        position: 'left',
                        title: {
                            display: true,
                            text: 'Temperature (°C)'
                        }
                    },
                    y1: {
                        type: 'linear',
                        display: true,
                        position: 'right',
                        title: {
                            display: true,
                            text: 'Precipitation (mm)'
                        },
                        grid: {
                            drawOnChartArea: false
                        }
                    }
                }
            }
        });
    }

    getWeatherImpactClass(level) {
        const classes = {
            'LOW': 'bg-green-50 text-green-800',
            'MODERATE': 'bg-yellow-50 text-yellow-800',
            'HIGH': 'bg-red-50 text-red-800',
            'SEVERE': 'bg-purple-50 text-purple-800'
        };
        return classes[level] || 'bg-gray-50 text-gray-800';
    }

    getWeatherAdvice(conditions) {
        const advice = {
            'Clear': 'Ideal driving conditions. Enjoy your journey!',
            'Clouds': 'Good driving conditions. Normal precautions apply.',
            'Rain': 'Reduce speed and increase following distance.',
            'Snow': 'Consider postponing non-essential travel. Use winter tires.',
            'Thunderstorm': 'Seek shelter if conditions worsen. Avoid open areas.',
            'Fog': 'Use fog lights and reduce speed significantly.',
            'Mist': 'Reduce speed and use appropriate lighting.'
        };
        return advice[conditions] || 'Drive according to conditions.';
    }
}

// Create and export module instance
const weatherModule = new WeatherModule();
window.weatherModule = weatherModule;