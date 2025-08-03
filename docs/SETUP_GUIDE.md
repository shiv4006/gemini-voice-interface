# Setup Guide

## Prerequisites

1. Node.js (v14 or higher)
2. npm or yarn
3. Gemini API key from Google AI Studio

## Installation Steps

### 1. Clone or Download the Project

```bash
git clone <repository-url>
cd gemini-voice-interface
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Environment Configuration

1. Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```

2. Get your Gemini API key:
   - Visit https://aistudio.google.com
   - Sign in with your Google account
   - Create a new API key
   - Copy the key

3. Edit `.env` file:
```env
GEMINI_API_KEY=your_actual_api_key_here
PORT=3000
GEMINI_MODEL=gemini-2.5-flash-preview-native-audio-dialog
SYSTEM_INSTRUCTION=You are Rev, an AI assistant for Revolt Motors...
```

### 4. Start the Application

For development:
```bash
npm run dev
```

For production:
```bash
npm start
```

### 5. Access the Application

Open your browser and navigate to `http://localhost:3000`

## Model Selection

### Production Model (Recommended)
- `gemini-2.5-flash-preview-native-audio-dialog`
- Best quality, natural voice
- Limited rate limits on free tier

### Development Models
- `gemini-2.0-flash-live-001`
- `gemini-live-2.5-flash-preview`
- Higher rate limits for testing

## Troubleshooting

### Common Issues

1. **Microphone not working**
   - Ensure browser has microphone permissions
   - Check if HTTPS is enabled for production

2. **WebSocket connection fails**
   - Check if port 3000 is available
   - Verify firewall settings

3. **API rate limits**
   - Switch to development models for testing
   - Monitor usage in Google AI Studio

4. **Audio quality issues**
   - Ensure stable internet connection
   - Check microphone quality

### Browser Compatibility

- Chrome (recommended)
- Firefox
- Safari (limited WebRTC support)
- Edge

## Deployment

### Local Development
Use `npm run dev` with nodemon for auto-restart

### Production Deployment
1. Set environment variables
2. Use `npm start`
3. Consider using PM2 for process management
4. Enable HTTPS for production use
