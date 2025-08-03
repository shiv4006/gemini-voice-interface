# API Reference

## WebSocket Messages

### Client to Server Messages

#### Start Session
```json
{
  "type": "start_session"
}
```

Initiates a new Gemini Live API session.

#### Audio Data
```json
{
  "type": "audio_data",
  "audio": "base64_encoded_audio_data"
}
```

Sends audio data to the Gemini API. Audio should be:
- Format: 16-bit PCM
- Sample rate: 16kHz
- Channels: Mono
- Encoding: Base64

#### End Session
```json
{
  "type": "end_session"
}
```

Terminates the current session.

### Server to Client Messages

#### Session Started
```json
{
  "type": "session_started"
}
```

Confirms that the Gemini session has been established.

#### Audio Response
```json
{
  "type": "audio_response",
  "audio": "base64_encoded_audio_data"
}
```

Audio response from Gemini API:
- Format: WAV
- Sample rate: 24kHz
- Channels: Mono
- Encoding: Base64

#### Transcript
```json
{
  "type": "transcript",
  "text": "AI response text"
}
```

Text transcript of AI response (when available).

#### Error
```json
{
  "type": "error",
  "message": "Error description"
}
```

Error message from server or Gemini API.

#### Session Ended
```json
{
  "type": "session_ended"
}
```

Indicates that the session has been terminated.

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `GEMINI_API_KEY` | Gemini API key from Google AI Studio | Required |
| `PORT` | Server port | 3000 |
| `GEMINI_MODEL` | Gemini model to use | `gemini-2.5-flash-preview-native-audio-dialog` |
| `SYSTEM_INSTRUCTION` | System prompt for AI | Default assistant prompt |

## Gemini Models

### Native Audio Models
- `gemini-2.5-flash-preview-native-audio-dialog`
- `gemini-2.5-flash-exp-native-audio-thinking-dialog`

Features:
- Natural voice synthesis
- Emotion-aware responses
- Better multilingual support
- Lower rate limits

### Half-Cascade Models
- `gemini-live-2.5-flash-preview`
- `gemini-2.0-flash-live-001`

Features:
- Text-to-speech output
- Better reliability
- Higher rate limits
- Tool use support

## Audio Specifications

### Input Audio
- **Format**: 16-bit PCM
- **Sample Rate**: 16kHz
- **Channels**: Mono
- **Encoding**: Base64 for WebSocket transmission
- **Chunk Size**: ~100ms recommended

### Output Audio
- **Format**: WAV/PCM
- **Sample Rate**: 24kHz
- **Channels**: Mono
- **Encoding**: Base64 for WebSocket transmission

## Error Codes

| Code | Description | Solution |
|------|-------------|----------|
| `INVALID_API_KEY` | Invalid Gemini API key | Check API key in .env |
| `RATE_LIMIT_EXCEEDED` | API rate limit hit | Switch to development model |
| `AUDIO_FORMAT_ERROR` | Invalid audio format | Check audio encoding |
| `SESSION_TIMEOUT` | Session timed out | Restart session |
| `WEBSOCKET_ERROR` | WebSocket connection issue | Check network connection |
