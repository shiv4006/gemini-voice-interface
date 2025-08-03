# Gemini Live API Voice Interface

A real-time voice interface using the Gemini Live API that replicates the functionality of Revolt Motors chatbot.

## Features

- Real-time voice conversations with low latency (1-2 seconds)
- Natural interruption handling
- Server-to-server architecture using Node.js/Express
- WebSocket-based communication
- Clean, functional UI

## Setup Instructions

1. Clone the repository
2. Install dependencies: `npm install`
3. Create a `.env` file with your Gemini API key
4. Start the server: `npm start`
5. Open `http://localhost:3000` in your browser

## API Key Setup

1. Visit https://aistudio.google.com
2. Create a free API key
3. Add it to your `.env` file as `GEMINI_API_KEY=your_key_here`

## Model Configuration

- Production: `gemini-2.5-flash-preview-native-audio-dialog`
- Development/Testing: `gemini-2.0-flash-live-001` or `gemini-live-2.5-flash-preview`

## Architecture

- **Frontend**: HTML/CSS/JavaScript with WebSocket client
- **Backend**: Node.js/Express server with WebSocket support
- **Communication**: Server-to-server WebSocket connection to Gemini Live API
