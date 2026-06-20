from flask import Flask, render_template, jsonify, request
import requests
import xml.etree.ElementTree as ET
from bs4 import BeautifulSoup
import time
import hashlib
from datetime import datetime

app = Flask(__name__)

# In-memory cache for release notes
# Structure: {'data': [...], 'last_fetched': timestamp}
_feed_cache = {
    'data': None,
    'last_fetched': 0
}
CACHE_DURATION_SECS = 300  # 5 minutes cache

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

def get_stable_id(date_str, type_str, content_str):
    """Generate a stable MD5 hash ID for a specific release note update."""
    hash_input = f"{date_str}_{type_str}_{content_str}"
    return hashlib.md5(hash_input.encode('utf-8')).hexdigest()

def fetch_and_parse_feed(bypass_cache=False):
    global _feed_cache
    now = time.time()
    
    # Return cache if valid and bypass is not requested
    if not bypass_cache and _feed_cache['data'] is not None and (now - _feed_cache['last_fetched']) < CACHE_DURATION_SECS:
        return _feed_cache['data'], False
        
    print(f"Fetching fresh data from BigQuery release notes feed (cache age: {now - _feed_cache['last_fetched']:.1f}s)...")
    
    try:
        resp = requests.get(FEED_URL, timeout=15)
        resp.raise_for_status()
    except Exception as e:
        # Fallback to cache if request fails and cache exists
        if _feed_cache['data'] is not None:
            print(f"Fetch failed: {e}. Falling back to cached data.")
            return _feed_cache['data'], True
        raise e
        
    root = ET.fromstring(resp.content)
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    
    entries = root.findall('atom:entry', ns)
    all_updates = []
    
    for entry in entries:
        title = entry.find('atom:title', ns).text  # e.g., "June 17, 2026"
        updated_raw = entry.find('atom:updated', ns).text  # e.g., "2026-06-17T00:00:00-07:00"
        link_elem = entry.find('atom:link', ns)
        link = link_elem.attrib.get('href', '') if link_elem is not None else ''
        
        # Try to parse date for clean display and sorting
        try:
            # updated_raw is like "2026-06-17T00:00:00-07:00"
            dt = datetime.fromisoformat(updated_raw)
            formatted_date = dt.strftime("%b %d, %Y")
            iso_date = dt.date().isoformat()
        except Exception:
            formatted_date = title
            iso_date = ""
            
        content_elem = entry.find('atom:content', ns)
        content_html = content_elem.text if content_elem is not None else ''
        
        soup = BeautifulSoup(content_html, 'html.parser')
        h3_tags = soup.find_all('h3')
        
        if not h3_tags:
            # Whole content is a single update
            plain_text = soup.get_text(separator=' ').strip()
            # Clean up double whitespace
            plain_text = " ".join(plain_text.split())
            
            stable_id = get_stable_id(title, 'Update', content_html)
            all_updates.append({
                'id': stable_id,
                'date': formatted_date,
                'iso_date': iso_date,
                'timestamp': updated_raw,
                'link': link,
                'type': 'Update',
                'content': content_html,
                'plain_text': plain_text
            })
        else:
            current_type = None
            current_blocks = []
            
            for child in soup.contents:
                if child.name == 'h3':
                    if current_type is not None and current_blocks:
                        html_content = ''.join(str(c) for c in current_blocks).strip()
                        sub_soup = BeautifulSoup(html_content, 'html.parser')
                        plain_text = " ".join(sub_soup.get_text(separator=' ').split())
                        
                        stable_id = get_stable_id(title, current_type, html_content)
                        all_updates.append({
                            'id': stable_id,
                            'date': formatted_date,
                            'iso_date': iso_date,
                            'timestamp': updated_raw,
                            'link': link,
                            'type': current_type,
                            'content': html_content,
                            'plain_text': plain_text
                        })
                        current_blocks = []
                    current_type = child.get_text().strip()
                elif current_type is not None:
                    current_blocks.append(child)
            
            # Append final block
            if current_type is not None and current_blocks:
                html_content = ''.join(str(c) for c in current_blocks).strip()
                sub_soup = BeautifulSoup(html_content, 'html.parser')
                plain_text = " ".join(sub_soup.get_text(separator=' ').split())
                
                stable_id = get_stable_id(title, current_type, html_content)
                all_updates.append({
                    'id': stable_id,
                    'date': formatted_date,
                    'iso_date': iso_date,
                    'timestamp': updated_raw,
                    'link': link,
                    'type': current_type,
                    'content': html_content,
                    'plain_text': plain_text
                })
                
    # Sort updates chronologically by timestamp (newest first)
    all_updates.sort(key=lambda x: x['timestamp'], reverse=True)
    
    _feed_cache['data'] = all_updates
    _feed_cache['last_fetched'] = now
    
    return all_updates, False

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    refresh = request.args.get('refresh', 'false').lower() == 'true'
    try:
        releases, is_fallback = fetch_and_parse_feed(bypass_cache=refresh)
        return jsonify({
            'success': True,
            'releases': releases,
            'is_fallback': is_fallback,
            'last_fetched': datetime.fromtimestamp(_feed_cache['last_fetched']).isoformat()
        })
    except Exception as e:
        print(f"Error serving release notes: {e}")
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)
