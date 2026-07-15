# LensText - AI OCR Tool

LensText is a powerful web-based OCR application that extracts text from photos using Google's Gemini AI. It features a technical, high-contrast UI with professional tools like image cropping and zoom.

## Features

- **AI Text Extraction**: Powered by Gemini 1.5 Flash for fast and accurate OCR.
- **Video OCR**: Capture any frame from a video file and extract text instantly.
- **Multi-Language Support**: Optimized for Khmer (default), English, Spanish, Chinese, and more.
- **Precision Cropping**: Focus on specific areas of an image or captured frame before extraction.
- **Interactive Zoom**: High-precision selection for complex documents.
- **Developer Tools**: Includes a ready-to-use Python script for integrating OCR (including video frame extraction) into your own projects.
- **Dark/Light Mode**: Brutalist design that adapts to your preference.

## Setup Instructions

If you've exported this from Google AI Studio, follow these steps:

### Prerequisites

- [Node.js](https://nodejs.org/) (v18 or higher)
- [npm](https://www.npmjs.com/)
- A Google Gemini API Key

### Installation

1. Clone the repository to your local machine.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Create a `.env` file in the root directory and add your API key:
   ```env
   GEMINI_API_KEY=your_actual_api_key_here
   ```

### Running the App

Start the development server:
```bash
npm run dev
```

The app will be available at `http://localhost:3000`.

## Built With

- React 19
- Vite
- Tailwind CSS
- Google Gemini AI SDK
- Framer Motion
- Lucide React
