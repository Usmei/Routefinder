// static/js/prayerTimes.js

class PrayerTimesModule {
    constructor() {
        this.prayerTimesCache = new Map();
    }

    async displayPrayerTimes(lat, lng) {
        const prayerTimesDiv = document.getElementById('prayer-times');
        const contentDiv = document.getElementById('prayer-times-content');

        try {
            const times = await this.getPrayerTimes(lat, lng);
            prayerTimesDiv.classList.remove('hidden');

            const currentTime = new Date();
            const nextPrayer = this.getNextPrayer(times, currentTime);

            contentDiv.innerHTML = `
                <div class="space-y-3">
                    ${this.createPrayerTimeDisplay('Fajr', times.Fajr, nextPrayer === 'Fajr')}
                    ${this.createPrayerTimeDisplay('Sunrise', times.Sunrise, nextPrayer === 'Sunrise')}
                    ${this.createPrayerTimeDisplay('Dhuhr', times.Dhuhr, nextPrayer === 'Dhuhr')}
                    ${this.createPrayerTimeDisplay('Asr', times.Asr, nextPrayer === 'Asr')}
                    ${this.createPrayerTimeDisplay('Maghrib', times.Maghrib, nextPrayer === 'Maghrib')}
                    ${this.createPrayerTimeDisplay('Isha', times.Isha, nextPrayer === 'Isha')}
                </div>
                ${this.createQiblaDirection(lat, lng)}
            `;
        } catch (error) {
            console.error('Error fetching prayer times:', error);
            prayerTimesDiv.classList.add('hidden');
        }
    }

    async getPrayerTimes(lat, lng) {
        const cacheKey = `${lat},${lng}`;
        const cachedTimes = this.prayerTimesCache.get(cacheKey);
        
        if (cachedTimes && this.isCacheValid(cachedTimes.timestamp)) {
            return cachedTimes.data;
        }

        const date = new Date();
        const formattedDate = `${date.getFullYear()}/${date.getMonth() + 1}/${date.getDate()}`;
        
        const url = `http://api.aladhan.com/v1/timings/${formattedDate}?latitude=${lat}&longitude=${lng}&method=2`;
        
        const response = await fetch(url);
        const data = await response.json();
        
        const times = data.data.timings;
        
        this.prayerTimesCache.set(cacheKey, {
            data: times,
            timestamp: Date.now()
        });

        return times;
    }

    createPrayerTimeDisplay(prayerName, time, isNext) {
        const colorClass = isNext ? 'bg-green-50 border-green-500' : 'bg-gray-50';
        const textColorClass = isNext ? 'text-green-800' : 'text-gray-800';
        
        return `
            <div class="flex justify-between items-center p-2 ${colorClass} rounded-lg border ${isNext ? 'border-2' : 'border'}">
                <span class="font-medium ${textColorClass}">${prayerName}</span>
                <span class="${textColorClass}">${time}</span>
                ${isNext ? '<span class="text-xs text-green-600">Next Prayer</span>' : ''}
            </div>
        `;
    }

    createQiblaDirection(lat, lng) {
        // Calculate Qibla direction
        const kaabaLat = 21.4225;
        const kaabaLng = 39.8262;
        const qiblaDirection = this.calculateQiblaDirection(lat, lng, kaabaLat, kaabaLng);

        return `
            <div class="mt-4 p-3 bg-blue-50 rounded-lg">
                <h3 class="font-medium text-blue-800 mb-2">Qibla Direction</h3>
                <div class="flex items-center justify-between">
                    <span class="text-blue-600">${qiblaDirection.toFixed(1)}°</span>
                    <div class="relative w-8 h-8">
                        <svg class="w-8 h-8" viewBox="0 0 24 24" style="transform: rotate(${qiblaDirection}deg)">
                            <path fill="currentColor" d="M12 2L4 22h16L12 2z"/>
                        </svg>
                    </div>
                </div>
            </div>
        `;
    }

    calculateQiblaDirection(lat, lng, kaabaLat, kaabaLng) {
        const latRad = this.deg2rad(lat);
        const lngRad = this.deg2rad(lng);
        const kaabaLatRad = this.deg2rad(kaabaLat);
        const kaabaLngRad = this.deg2rad(kaabaLng);

        const y = Math.sin(kaabaLngRad - lngRad);
        const x = Math.cos(latRad) * Math.tan(kaabaLatRad) -
                 Math.sin(latRad) * Math.cos(kaabaLngRad - lngRad);

        let qibla = this.rad2deg(Math.atan2(y, x));
        if (qibla < 0) qibla += 360;

        return qibla;
    }

    deg2rad(deg) {
        return deg * (Math.PI/180);
    }

    rad2deg(rad) {
        return rad * (180/Math.PI);
    }

    getNextPrayer(times, currentTime) {
        const prayers = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
        const currentHour = currentTime.getHours();
        const currentMinute = currentTime.getMinutes();

        for (const prayer of prayers) {
            const [prayerHour, prayerMinute] = times[prayer].split(':').map(Number);
            if (prayerHour > currentHour || 
                (prayerHour === currentHour && prayerMinute > currentMinute)) {
                return prayer;
            }
        }

        return 'Fajr'; // Return Fajr if all prayers for today have passed
    }

    isCacheValid(timestamp) {
        const cacheAge = Date.now() - timestamp;
        const maxAge = 1000 * 60 * 60; // 1 hour
        return cacheAge < maxAge;
    }
}

const prayerTimesModule = new PrayerTimesModule();
window.prayerTimesModule = prayerTimesModule;