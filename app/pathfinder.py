# app/pathfinder.py
import requests
from typing import Dict, List, Tuple, Optional
from datetime import datetime, timedelta
import polyline
import math
from urllib.parse import urlencode
import json

class PathFinder:
    def __init__(self, google_api_key: str):
        """Initialize PathFinder with necessary API keys"""
        self.google_api_key = google_api_key
        self.weather_api_key = "ca975221b5feabf68d5d11ab2d585537"
        self.weather_cache = {}
        self.traffic_cache = {}
        self.CACHE_DURATION = timedelta(minutes=15)
        self.PAKISTAN_BOUNDS = {
            'south': 23.5,
            'west': 61.0,
            'north': 37.0,
            'east': 77.0
        }

    def find_optimal_path(self, 
                         start_point: Tuple[float, float], 
                         end_point: Tuple[float, float],
                         route_preference: str = 'fastest') -> Optional[Dict]:
        """Find optimal path with considerations for route preference"""
        try:
            # Verify points are within Pakistan
            if not self._is_within_pakistan(start_point) or not self._is_within_pakistan(end_point):
                return {
                    'status': 'error',
                    'message': 'Route must be within Pakistan'
                }

            # Get multiple route alternatives
            alternatives = self.get_route_alternatives(start_point, end_point)
            if not alternatives:
                return {
                    'status': 'error',
                    'message': 'No routes found'
                }

            # Get weather data
            start_weather = self.get_weather_data(start_point[0], start_point[1])
            end_weather = self.get_weather_data(end_point[0], end_point[1])

            # Process each route
            processed_routes = []
            for route in alternatives:
                # Calculate weather and traffic impacts
                weather_factor = self.get_weather_factor(start_weather, end_weather)
                traffic_factor = self.get_traffic_factor(route)
                
                # Update route metrics
                route['adjusted_duration'] = route['duration'] * weather_factor * traffic_factor
                route['weather_factor'] = weather_factor
                route['traffic_factor'] = traffic_factor
                
                processed_routes.append(route)

            # Select best route based on preference
            selected_route = self.select_optimal_route(processed_routes, route_preference)

            # Calculate elevation data for selected route
            elevation_data = self.get_elevation_data(selected_route['points'])

            return {
                'status': 'success',
                'route': selected_route['points'],
                'alternatives': processed_routes,
                'weather': {
                    'start': start_weather,
                    'destination': end_weather
                },
                'elevation': elevation_data,
                'summary': {
                    'total_distance_km': selected_route['distance'],
                    'estimated_time_hours': selected_route['adjusted_duration'],
                    'route_type': route_preference,
                    'traffic_level': self.get_traffic_level(selected_route['traffic_factor']),
                    'weather_impact': self.assess_weather_impact(start_weather, end_weather),
                    'elevation_gain': sum(max(0, elevation_data[i]['elevation'] - elevation_data[i-1]['elevation']) 
                                       for i in range(1, len(elevation_data)))
                }
            }

        except Exception as e:
            print(f"Error finding path: {str(e)}")
            return {
                'status': 'error',
                'message': str(e)
            }

    def get_route_alternatives(self, start: Tuple[float, float], end: Tuple[float, float]) -> List[Dict]:
        """Get alternative routes using Google Directions API"""
        try:
            params = {
                'origin': f"{start[0]},{start[1]}",
                'destination': f"{end[0]},{end[1]}",
                'alternatives': 'true',
                'mode': 'driving',
                'key': self.google_api_key,
                'region': 'pk',
                'language': 'en'
            }

            response = requests.get(
                'https://maps.googleapis.com/maps/api/directions/json',
                params=params,
                timeout=10
            )
            data = response.json()

            if data['status'] != 'OK':
                return []

            routes = []
            for route in data['routes']:
                points = []
                distance = 0
                duration = 0

                for leg in route['legs']:
                    distance += leg['distance']['value']  # meters
                    duration += leg['duration']['value']  # seconds
                    
                    for step in leg['steps']:
                        decoded_points = polyline.decode(step['polyline']['points'])
                        points.extend(decoded_points)

                route_data = {
                    'points': points,
                    'distance': distance / 1000,  # Convert to km
                    'duration': duration / 3600,  # Convert to hours
                    'bounds': route['bounds'],
                    'steps': route['legs'][0]['steps']
                }
                routes.append(route_data)

            return routes

        except Exception as e:
            print(f"Error getting route alternatives: {str(e)}")
            return []

    def select_optimal_route(self, routes: List[Dict], preference: str) -> Dict:
        """Select the best route based on preference"""
        if not routes:
            raise Exception("No routes available")

        if preference == 'fastest':
            return min(routes, key=lambda r: r['adjusted_duration'])
        elif preference == 'shortest':
            return min(routes, key=lambda r: r['distance'])
        else:  # scenic
            # For scenic routes, consider both distance and avoid highways
            return min(routes, key=lambda r: self._calculate_scenic_score(r))

    def get_weather_data(self, lat: float, lng: float) -> Dict:
        """Get weather data from OpenWeatherMap API"""
        cache_key = f"{lat},{lng}"
        if cache_key in self.weather_cache:
            cached_data = self.weather_cache[cache_key]
            if datetime.now() - cached_data['timestamp'] < self.CACHE_DURATION:
                return cached_data['data']

        try:
            url = f"https://api.openweathermap.org/data/2.5/weather"
            params = {
                'lat': lat,
                'lon': lng,
                'appid': self.weather_api_key,
                'units': 'metric'
            }

            response = requests.get(url, params=params, timeout=5)
            data = response.json()

            if response.status_code == 200:
                weather_data = {
                    'temperature': round(data['main']['temp'], 1),
                    'feels_like': round(data['main']['feels_like'], 1),
                    'humidity': data['main']['humidity'],
                    'conditions': data['weather'][0]['main'],
                    'description': data['weather'][0]['description'].capitalize(),
                    'visibility': round(data.get('visibility', 0) / 1000, 1),
                    'wind_speed': round(data['wind']['speed'], 1),
                    'icon': data['weather'][0]['icon'],
                    'timestamp': datetime.now().strftime('%H:%M:%S')
                }

                self.weather_cache[cache_key] = {
                    'timestamp': datetime.now(),
                    'data': weather_data
                }

                return weather_data
            else:
                return self._get_mock_weather()

        except Exception as e:
            print(f"Error getting weather data: {str(e)}")
            return self._get_mock_weather()

    def get_elevation_data(self, points: List[Tuple[float, float]]) -> List[Dict]:
        """Get elevation data for route points using Open-Elevation API"""
        try:
            # Sample points (every 5th point to reduce API calls)
            sampled_points = points[::5]
            locations = [{"latitude": lat, "longitude": lng} for lat, lng in sampled_points]

            response = requests.post(
                "https://api.open-elevation.com/api/v1/lookup",
                json={"locations": locations},
                timeout=10
            )

            if response.status_code == 200:
                data = response.json()
                return [
                    {
                        'elevation': result['elevation'],
                        'lat': result['latitude'],
                        'lng': result['longitude']
                    }
                    for result in data['results']
                ]
            else:
                return []

        except Exception as e:
            print(f"Error getting elevation data: {str(e)}")
            return []

    def get_weather_factor(self, start_weather: Dict, end_weather: Dict) -> float:
        """Calculate weather impact factor"""
        condition_factors = {
            'Clear': 1.0,
            'Clouds': 1.1,
            'Mist': 1.3,
            'Fog': 1.5,
            'Rain': 1.7,
            'Snow': 2.0,
            'Thunderstorm': 2.5
        }

        start_factor = condition_factors.get(start_weather['conditions'], 1.0)
        end_factor = condition_factors.get(end_weather['conditions'], 1.0)
        
        weather_factor = max(start_factor, end_factor)
        
        # Adjust for visibility
        min_visibility = min(start_weather.get('visibility', 10), end_weather.get('visibility', 10))
        if min_visibility < 5:
            weather_factor *= (1 + (5 - min_visibility) / 5)
            
        return weather_factor

    def get_traffic_factor(self, route: Dict) -> float:
        """Get traffic factor using Google Maps Distance Matrix API"""
        try:
            # Sample route points for traffic analysis
            sample_points = route['points'][::len(route['points'])//5]
            total_factor = 0
            count = 0

            for i in range(len(sample_points)-1):
                origin = f"{sample_points[i][0]},{sample_points[i][1]}"
                dest = f"{sample_points[i+1][0]},{sample_points[i+1][1]}"
                
                params = {
                    'origins': origin,
                    'destinations': dest,
                    'departure_time': 'now',
                    'key': self.google_api_key
                }

                response = requests.get(
                    'https://maps.googleapis.com/maps/api/distancematrix/json',
                    params=params,
                    timeout=5
                )
                data = response.json()

                if data['status'] == 'OK':
                    element = data['rows'][0]['elements'][0]
                    if element['status'] == 'OK':
                        duration_in_traffic = element['duration_in_traffic']['value']
                        duration = element['duration']['value']
                        factor = duration_in_traffic / duration
                        total_factor += factor
                        count += 1

            return total_factor / count if count > 0 else 1.0

        except Exception as e:
            print(f"Error getting traffic factor: {str(e)}")
            return 1.0

    def assess_weather_impact(self, start_weather: Dict, end_weather: Dict) -> Dict:
        """Assess weather impact on travel"""
        condition_scores = {
            'Clear': 0,
            'Clouds': 1,
            'Mist': 2,
            'Fog': 3,
            'Rain': 4,
            'Snow': 5,
            'Thunderstorm': 6
        }

        start_score = condition_scores.get(start_weather['conditions'], 0)
        end_score = condition_scores.get(end_weather['conditions'], 0)
        max_score = max(start_score, end_score)

        if max_score <= 1:
            level = 'LOW'
            advice = 'Good weather conditions for travel.'
        elif max_score <= 3:
            level = 'MODERATE'
            advice = 'Moderate weather conditions. Drive with caution.'
        else:
            level = 'HIGH'
            advice = 'Severe weather conditions. Consider postponing travel if possible.'

        return {
            'level': level,
            'advice': advice,
            'details': {
                'start_location': start_weather['description'],
                'end_location': end_weather['description']
            }
        }

    def _calculate_scenic_score(self, route: Dict) -> float:
        """Calculate scenic score for a route"""
        base_score = route['distance']
        
        # Penalize highways
        highway_steps = sum(1 for step in route['steps'] 
                          if 'highway' in step.get('html_instructions', '').lower())
        highway_penalty = 1 + (highway_steps / len(route['steps']))
        
        # Consider elevation changes
        elevation_changes = len(set(point[2] for point in route.get('elevation_data', [])))
        elevation_bonus = max(0.8, min(1.2, elevation_changes / 100))
        
        return base_score * highway_penalty / elevation_bonus

    def _is_within_pakistan(self, point: Tuple[float, float]) -> bool:
        """Check if point is within Pakistan's boundaries"""
        lat, lng = point
        bounds = self.PAKISTAN_BOUNDS
        return (bounds['south'] <= lat <= bounds['north'] and 
                bounds['west'] <= lng <= bounds['east'])

    def _get_mock_weather(self) -> Dict:
        """Return mock weather data"""
        return {
            'temperature': 25.0,
            'feels_like': 26.0,
            'humidity': 60,
            'conditions': 'Clear',
            'description': 'Clear sky',
            'visibility': 10.0,
            'wind_speed': 5.0,
            'icon': '01d',
            'timestamp': datetime.now().strftime('%H:%M:%S')
        }

    @staticmethod
    def get_traffic_level(factor: float) -> str:
        """Convert traffic factor to descriptive level"""
        if factor < 1.2:
            return 'LOW'
        elif factor < 1.5:
            return 'MODERATE'
        else:
            return 'HIGH'