# BigQuery Release Explorer

A modern, high-fidelity web application to browse, search, filter, and share Google BigQuery release notes in real-time. Built using a Python Flask backend and a vanilla HTML, CSS, and JavaScript frontend.

---

## 🌟 Key Features

* **Granular Release Parsing**: Automatically parses nested update tags (e.g., *Feature*, *Announcement*, *Issue*, *Deprecation*, *Change*) from the Google Cloud feed HTML, displaying them as individual filterable cards.
* **Smart In-Memory Caching**: Implements a 5-minute memory cache to minimize downstream network load, complete with a manual "Refresh Feed" bypass option.
* **Modern UI Aesthetics**: Designed with glassmorphic cards, transition animations, vertical timelines, responsive layout grids, and full support for both Dark Space and Light modes.
* **Dynamic Search & Regex Highlights**: Filters release notes instantly as you type, highlighting query matches with high-contrast text tags.
* **Dynamic Character-Counter X Share**: Provides an interactive post composer modal that dynamically limits pre-filled text to fit within X (Twitter)'s 280-character limit before opening the official compose portal.
* **Slide-out Inspector Drawer**: Inspect notes in detail. Slides in a side drawer showing code formatting, Google Cloud anchor links, and data tables correctly.

---

## 🛠️ Project Structure

The project contains the following components:

* 📄 **[app.py](file:///home/richa/agy-cli-projects/app.py)**: Python Flask server, feed parser, cache manager, and JSON endpoint.
* 📁 **[templates/](file:///home/richa/agy-cli-projects/templates/)**
  * 📄 **[templates/index.html](file:///home/richa/agy-cli-projects/templates/index.html)**: Primary HTML structure with modular views (sidebar, main feed, overlays, modals).
* 📁 **[static/](file:///home/richa/agy-cli-projects/static/)**
  * 📁 **[static/css/](file:///home/richa/agy-cli-projects/static/css/)**
    * 📄 **[static/css/style.css](file:///home/richa/agy-cli-projects/static/css/style.css)**: Responsive layout stylesheet supporting light and dark theme configurations.
  * 📁 **[static/js/](file:///home/richa/agy-cli-projects/static/js/)**
    * 📄 **[static/js/app.js](file:///home/richa/agy-cli-projects/static/js/app.js)**: Front-end orchestration for fetching, search highlighting, layout updates, and compose triggers.
* 📄 **[requirements.txt](file:///home/richa/agy-cli-projects/requirements.txt)**: List of Python package dependencies.
* 📄 **[.gitignore](file:///home/richa/agy-cli-projects/.gitignore)**: Configurations to exclude system and temporary files from version control.

---

## 🚀 Getting Started

### Prerequisites

Ensure you have Python 3 installed. You can check your version with:
```bash
python3 --version
```

### Installation

1. **Clone or Navigate to the Directory**:
   ```bash
   cd /home/richa/agy-cli-projects
   ```

2. **Install Dependencies**:
   Install Flask, Requests, and BeautifulSoup4 via pip:
   ```bash
   pip3 install -r requirements.txt --break-system-packages
   ```

3. **Start the Flask Application**:
   Launch the development server:
   ```bash
   python3 app.py
   ```

4. **Access the Site**:
   Open your browser and navigate to:
   ```
   http://localhost:5000
   ```

---

## 📡 API Reference

### Get Release Notes

Fetches and compiles release notes.

* **URL**: `/api/releases`
* **Method**: `GET`
* **Query Parameters**:
  * `refresh` (optional): Set to `true` to force bypass the server-side cache and fetch the feed directly from Google.
* **Response Example (JSON)**:
  ```json
  {
    "success": true,
    "is_fallback": false,
    "last_fetched": "2026-06-20T16:12:43.123456",
    "releases": [
      {
        "id": "e9c12df87bca623c218274a123f8cb20",
        "date": "June 17, 2026",
        "iso_date": "2026-06-17",
        "timestamp": "2026-06-17T00:00:00-07:00",
        "type": "Feature",
        "link": "https://docs.cloud.google.com/bigquery/docs/release-notes#June_17_2026",
        "content": "<h3>Feature</h3><p>You can enable autonomous embedding generation...",
        "plain_text": "Feature You can enable autonomous embedding generation on new..."
      }
    ]
  }
  ```
