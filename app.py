import os
import re
import html
import json
import time
import requests
import xml.etree.ElementTree as ET
from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
CACHE_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data_cache.json")
CACHE_DURATION_SECONDS = 3600  # 1 hour cache

def strip_html_tags(html_str):
    if not html_str:
        return ""
    # Remove HTML tags
    clean = re.sub(r'<[^>]+>', '', html_str)
    # Decode HTML entities (e.g. &amp; -> &, &lt; -> <)
    clean = html.unescape(clean)
    # Replace multiple whitespaces/newlines with a single space
    clean = re.sub(r'\s+', ' ', clean)
    return clean.strip()

def parse_content_to_updates(content_html):
    if not content_html:
        return []
    
    # Split content by <h3> tags
    # The format is usually: <h3>Category</h3><p>Description</p>
    matches = list(re.finditer(r'<h3>(.*?)</h3>', content_html, re.IGNORECASE))
    
    if not matches:
        # Fallback if no <h3> tags are found
        return [{
            "type": "Update",
            "html": content_html,
            "text": strip_html_tags(content_html)
        }]
    
    updates = []
    for i, match in enumerate(matches):
        update_type = match.group(1).strip()
        start_idx = match.end()
        end_idx = matches[i+1].start() if i + 1 < len(matches) else len(content_html)
        update_html = content_html[start_idx:end_idx].strip()
        updates.append({
            "type": update_type,
            "html": update_html,
            "text": strip_html_tags(update_html)
        })
    return updates

def fetch_and_parse_feed():
    try:
        response = requests.get(FEED_URL, timeout=15)
        response.raise_for_status()
        
        # Parse XML
        root = ET.fromstring(response.content)
        ns = {"atom": "http://www.w3.org/2005/Atom"}
        entries = root.findall("atom:entry", ns)
        
        parsed_updates = []
        for entry in entries:
            title = entry.find("atom:title", ns)
            date_str = title.text if title is not None else "Unknown Date"
            
            updated = entry.find("atom:updated", ns)
            updated_str = updated.text if updated is not None else ""
            
            links = entry.findall("atom:link", ns)
            link = ""
            for l in links:
                if l.attrib.get("rel") == "alternate":
                    link = l.attrib.get("href")
                    break
            if not link and links:
                link = links[0].attrib.get("href")
                
            content = entry.find("atom:content", ns)
            content_html = content.text if content is not None else ""
            
            entry_updates = parse_content_to_updates(content_html)
            for idx, update in enumerate(entry_updates):
                # Unique ID for UI selection
                unique_id = f"{date_str.replace(' ', '_').replace(',', '')}_u{idx}"
                parsed_updates.append({
                    "id": unique_id,
                    "date": date_str,
                    "updated": updated_str,
                    "link": link,
                    "type": update["type"],
                    "html": update["html"],
                    "text": update["text"]
                })
                
        return {
            "success": True,
            "updates": parsed_updates,
            "timestamp": time.time(),
            "source": "network"
        }
    except Exception as e:
        return {
            "success": False,
            "error": str(e),
            "updates": [],
            "timestamp": 0,
            "source": "network"
        }

def get_release_notes(force_refresh=False):
    # Check if cache exists and is valid
    cache_exists = os.path.exists(CACHE_FILE)
    if cache_exists and not force_refresh:
        try:
            with open(CACHE_FILE, "r", encoding="utf-8") as f:
                cached_data = json.load(f)
            # Check if cache is still fresh
            if time.time() - cached_data.get("timestamp", 0) < CACHE_DURATION_SECONDS:
                cached_data["source"] = "cache"
                return cached_data
        except Exception:
            # If reading cache fails, proceed to fetch
            pass

    # Fetch fresh data
    result = fetch_and_parse_feed()
    
    if result["success"]:
        # Save to cache
        try:
            with open(CACHE_FILE, "w", encoding="utf-8") as f:
                json.dump(result, f, indent=2, ensure_ascii=False)
        except Exception as e:
            print(f"Error writing to cache: {e}")
        return result
    else:
        # If fetch fails, try to return cached data even if it's expired
        if cache_exists:
            try:
                with open(CACHE_FILE, "r", encoding="utf-8") as f:
                    cached_data = json.load(f)
                cached_data["source"] = "expired_cache_fallback"
                cached_data["warning"] = f"Failed to sync with Google. Displaying cached data from {time.ctime(cached_data['timestamp'])}."
                return cached_data
            except Exception:
                pass
        return result

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/api/releases")
def api_releases():
    force_refresh = request.args.get("force_refresh", "false").lower() == "true"
    result = get_release_notes(force_refresh=force_refresh)
    
    if result["success"] or result.get("source") == "expired_cache_fallback":
        return jsonify(result)
    else:
        return jsonify({
            "success": False,
            "error": result.get("error", "Failed to load release notes.")
        }), 500

if __name__ == "__main__":
    app.run(debug=True, host="127.0.0.1", port=5000)
