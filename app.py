import urllib.request
import xml.etree.ElementTree as ET
import re
from flask import Flask, jsonify, send_from_directory

app = Flask(__name__, static_folder='static', static_url_path='')

@app.route('/')
def index():
    return send_from_directory(app.static_folder, 'index.html')

@app.route('/api/release-notes')
def get_release_notes():
    url = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
    try:
        # Fetch the RSS feed
        req = urllib.request.Request(
            url, 
            headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'}
        )
        with urllib.request.urlopen(req, timeout=10) as response:
            xml_data = response.read()
            
        # Parse XML
        root = ET.fromstring(xml_data)
        
        # Atom feed namespace
        namespaces = {'atom': 'http://www.w3.org/2005/Atom'}
        
        entries = []
        for entry in root.findall('atom:entry', namespaces):
            title = entry.find('atom:title', namespaces)
            date_str = title.text if title is not None else ""
            
            updated = entry.find('atom:updated', namespaces)
            updated_str = updated.text if updated is not None else ""
            
            link = entry.find('atom:link', namespaces)
            link_url = ""
            if link is not None:
                link_url = link.attrib.get('href', '')
                
            content_elem = entry.find('atom:content', namespaces)
            content_html = content_elem.text if content_elem is not None else ""
            
            # Now parse individual update items within this entry
            # BigQuery release notes format has <h3>Type</h3> followed by content
            matches = list(re.finditer(r'<h3>(.*?)</h3>', content_html, re.IGNORECASE))
            
            if not matches:
                # Fallback if there are no <h3> tags
                entries.append({
                    'date': date_str,
                    'updated': updated_str,
                    'link': link_url,
                    'type': 'Update',
                    'description': content_html.strip()
                })
            else:
                for i in range(len(matches)):
                    start_pos = matches[i].end()
                    end_pos = matches[i+1].start() if i + 1 < len(matches) else len(content_html)
                    
                    note_type = matches[i].group(1).strip()
                    note_html = content_html[start_pos:end_pos].strip()
                    
                    entries.append({
                        'date': date_str,
                        'updated': updated_str,
                        'link': link_url,
                        'type': note_type,
                        'description': note_html
                    })
                    
        return jsonify({
            'status': 'success',
            'feed_title': root.find('atom:title', namespaces).text if root.find('atom:title', namespaces) is not None else "BigQuery Release Notes",
            'notes': entries
        })
        
    except Exception as e:
        return jsonify({
            'status': 'error',
            'message': str(e)
        }), 500

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)
