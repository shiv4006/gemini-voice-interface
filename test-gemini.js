const WebSocket = require('ws');
require('dotenv').config();

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
    console.error('Error: GEMINI_API_KEY is not set in your .env file.');
    process.exit(1);
}

// Use the correct model that supports the "bidiGenerateContent" (Live) service
const modelName = 'gemini-2.0-flash-live-001';
const geminiWsUrl = `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${apiKey}`;

console.log(`Attempting to connect with the correct model: ${modelName}...`);

const ws = new WebSocket(geminiWsUrl);

ws.on('open', () => {
    console.log('✅ Connection opened! Sending setup and prompt...');

    const setupMessage = {
        setup: {
            model: `models/${modelName}`,
            systemInstruction: {
                parts: [{ text: 'You are a helpful assistant.' }]
            }
        }
    };
    ws.send(JSON.stringify(setupMessage));

    const promptMessage = {
        realtimeInput: {
            text: "Hello, what is the capital of France?"
        }
    };
    ws.send(JSON.stringify(promptMessage));
});

ws.on('message', (data) => {
    const response = JSON.parse(data.toString());
    
    console.log('✅ Received response from Gemini:');
    console.log(JSON.stringify(response, null, 2));

    if (response?.serverContent?.content?.parts[0]?.text) {
        ws.close();
    }
});

ws.on('error', (error) => {
    console.error('❌ WebSocket Error:', error.message);
});

ws.on('close', (code, reason) => {
    console.log(`\nConnection closed. Code: ${code}, Reason: ${reason.toString()}`);
});