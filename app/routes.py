# app/routes.py
from flask import Blueprint, render_template, request, jsonify, current_app
from app.pathfinder import PathFinder

main = Blueprint('main', __name__)
path_finder = None

def init_path_finder():
    global path_finder
    if path_finder is None:
        path_finder = PathFinder(current_app.config['GOOGLE_MAPS_API_KEY'])

@main.before_request
def before_request():
    init_path_finder()

@main.route('/')
def index():
    return render_template('index.html', 
                         api_key=current_app.config['GOOGLE_MAPS_API_KEY'])

@main.route('/calculate_route', methods=['POST'])
def calculate_route():
    try:
        data = request.get_json()
        print("Received route request:", data)  # Debug print
        
        start = (float(data['start']['lat']), float(data['start']['lng']))
        end = (float(data['end']['lat']), float(data['end']['lng']))
        route_preference = data.get('preference', 'fastest')

        # Calculate route
        result = path_finder.find_optimal_path(start, end, route_preference)
        print("Route calculation result:", result)  # Debug print
        
        return jsonify(result)
            
    except Exception as e:
        print(f"Error in calculate_route: {str(e)}")
        return jsonify({
            'status': 'error',
            'message': str(e)
        })