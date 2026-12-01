# ✨ Living ASCII Portrait

An interactive, animated ASCII portrait built using HTML, CSS, and JavaScript by **Shivang Chaubey** ([@shivangdidthat](https://github.com/shivangdidthat)). It transforms a portrait into a living digital artwork using ASCII characters, cinematic animations, and interactive visual effects.

## 🌌 Features

- **ASCII Portrait Rendering** – Converts a portrait into an interactive high-detail ASCII character composition.
- **Cinematic Reveal** – Characters gradually materialize from top to bottom to reveal the complete portrait.
- **Animated Hair & Breathing** – Flowing hair strands and subtle breathing motion give the portrait a living appearance.
- **Interactive Cursor Expansion** – Moving the cursor locally expands the portrait like a smooth magnifying lens and springs back into place when the cursor moves away.
- **Click Ripples** – Clicking anywhere sends subtle concentric shimmer waves across the characters.
- **In-Browser Image Uploader** – Drag & drop or upload any photo directly in the browser to preview, tune, and export a new `portrait-data.js`.
- **Glow & Shimmer** – Delicate highlight bloom adds depth to the ASCII artwork.
- **Responsive Design** – Canvas adjusts cleanly to different screen sizes.

## 🛠️ Tech Stack

- HTML5 & HTML Canvas API
- CSS3
- JavaScript (Vanilla ES6+)
- Node.js (optional, for CLI portrait data generation)

## 📁 Project Structure

```text
Living-ASCII-Portrait/
│
├── index.html
├── styles.css
├── portrait-data.js
├── wallpaper.js
├── uploader.js
├── tools/
│   ├── convert_image.js
│   └── build_user_portrait.js
├── LICENSE
└── README.md
```

### File Description

| File | Description |
|---|---|
| `index.html` | Main HTML structure and canvas element |
| `styles.css` | Full-screen layout and uploader modal styling |
| `portrait-data.js` | Generated ASCII portrait data |
| `wallpaper.js` | Animation engine, rendering, and cursor expansion physics |
| `uploader.js` | Interactive browser image uploader & live converter |
| `tools/convert_image.js` | CLI tool for generating portrait data from any image |

## 🚀 Getting Started

### 1. Clone the Repository

```bash
git clone https://github.com/shivangdidthat/Living-ASCII-Portrait.git
cd Living-ASCII-Portrait
```

### 2. Run the Project

- Open `index.html` directly in your browser, or right-click inside VS Code and select **Open with Live Server**.

## 📸 Uploading Your Own Image

### 1. Directly in the Browser (Live & Interactive)
- Open `index.html` in your browser.
- **Drag and drop** any image file directly onto the browser window, or click the **Upload Image** button in the bottom-right corner.
- Adjust contrast, brightness, or drag the **Face Focus** reticle.
- Click **Apply & Play Animation** to preview immediately, or **Save portrait-data.js** to download and replace `portrait-data.js`.

### 2. Using the CLI Converter Tool
```bash
node tools/convert_image.js /path/to/your-photo.jpg
```

## 👤 Author

**Shivang Chaubey**
- GitHub: [https://github.com/shivangdidthat](https://github.com/shivangdidthat)

## 📜 License

This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.
