# BigQuery Release Pulse 📊🐦

A premium, real-time release-intelligence dashboard built with Python Flask and vanilla HTML5, JavaScript, and CSS. The application fetches the official Google BigQuery release notes RSS feed, parses dates containing multiple entries into individual selectable cards, and provides a custom composer to edit and publish updates to X (Twitter).

---

## 🚀 Key Features

* **Granular Feed Parser**: Breaks down XML feed items by `<h3>` header elements into separate categorizable update cards (Features, Announcements, Issues, Changes, Deprecations, Resolves).
* **Smart Local Cache**: Implements an in-memory/file caching mechanism (`data_cache.json`) that stores data for 1 hour to ensure fast loads, with automatic offline fallback to expired cache on network errors.
* **Ambient Glow Interface**: Designed with a premium dark-mode dashboard look, including CSS glassmorphism, shimmery skeleton loaders, active state animations, and response indicator badges.
* **X-Compliant Tweet Composer**:
  * Simulated Tweet editor UI complete with character counters and progress circles.
  * **Link-aware length counter**: Counts all links as exactly 23 characters matching X/Twitter’s actual URL shortening algorithm.
  * **Smart Auto-Shortener**: Trims description details dynamically to fit the 280-character boundary while preserving links and active hashtags.
  * **Hashtag Pill Toggles**: Quick buttons to add/remove `#BigQuery`, `#GoogleCloud`, `#GCP`, etc.

---

## 🛠️ Technology Stack

* **Backend**: Python 3.11, Flask 3.1, Requests (HTTP library)
* **Frontend**: Vanilla HTML5, Vanilla JS (ES6+), Vanilla CSS3 (Custom styling system)
* **Icons & Fonts**: FontAwesome (Icons), Google Fonts (Outfit & Plus Jakarta Sans)

---

## 📁 Project Structure

```
bq-releases-notes/
├── app.py                  # Core Flask server (parsing, caching, API endpoints)
├── data_cache.json         # Local JSON caching file (auto-generated)
├── .gitignore              # Git ignore rules
├── README.md               # Project documentation
├── static/
│   ├── css/
│   │   └── style.css       # Premium custom stylesheet
│   └── js/
│       └── app.js          # Core frontend logic, search, filter, tweet modal
└── templates/
    └── index.html          # Main HTML structure
```

---

## ⚙️ Setup & Installation

### 1. Prerequisites
Ensure you have **Python 3.8+** installed on your system.

### 2. Install Dependencies
Install the required packages using pip:
```bash
pip install flask requests
```

### 3. Run the App
Start the Flask development server:
```bash
python app.py
```
By default, the server will launch locally at:
👉 **[http://127.0.0.1:5000](http://127.0.0.1:5000)**

---

## 📖 How it Works

### Request-Response Life Cycle

1. **Client Request**: The client requests release notes by hitting `/api/releases`. 
2. **Server Check**: The server looks at `data_cache.json`. If it's younger than 1 hour, it reads it and returns it. If older or `force_refresh=true` is sent, a fresh fetch is initiated.
3. **Feed Parsing**: Python's `ElementTree` parses the Atom feed, splits HTML descriptions by `<h3>` tags, strips tags to produce tweetable plain text, and compiles them with unique identifiers.
4. **UI Render**: The client removes the loading skeletons, updates stats widgets, filters cards based on search keywords or category pill clicks, and renders them.
5. **Tweet Compilation**: Checkboxes track selected cards. Clicking the tweet button opens a modal composer, letting you trim/add hashtags, and opens the X Web Intent link to publish.

---

## 📝 License
This project is open-source and available under the MIT License.
