// server.js

const express = require('express');
const WebSocket = require('ws');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const app = express();
const port = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Serve the main page
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Create HTTP server
const server = require('http').createServer(app);

// WebSocket server for client connections
const wss = new WebSocket.Server({ server });

// Store active connections
const clients = new Map();

wss.on('connection', (ws) => {
    console.log('Client connected');
    const clientId = Date.now().toString();
    
    clients.set(clientId, {
        socket: ws,
        geminiConnection: null,
        isConnected: false
    });

    ws.on('message', async (message) => {
        try {
            const data = JSON.parse(message);
            const client = clients.get(clientId);

            switch (data.type) {
                case 'start_session':
                    await startGeminiSession(client, ws);
                    break;
                case 'audio_data':
                    if (client.geminiConnection && client.isConnected && data.audio) {
                        await sendAudioToGemini(client.geminiConnection, data.audio, ws);
                    }
                    break;
                case 'end_session':
                    await endGeminiSession(client);
                    break;
            }
        } catch (error) {
            console.error('Error handling message:', error);
            ws.send(JSON.stringify({ type: 'error', message: error.message }));
        }
    });

    ws.on('close', () => {
        console.log('Client disconnected');
        const client = clients.get(clientId);
        if (client) {
            endGeminiSession(client);
            clients.delete(clientId);
        }
    });
});
async function startGeminiSession(client, clientWs) {
    try {
        // Get API key from .env file
        const apiKey = process.env.GEMINI_API_KEY;
        if (!apiKey) {
            throw new Error('GEMINI_API_KEY is not set in .env file');
        }
        
        // Ensure API key is properly URL encoded
        const encodedApiKey = encodeURIComponent(apiKey);
        
        // Gemini Live API WebSocket endpoint with API key as query parameter
        const geminiWsUrl = `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${encodedApiKey}`;
        console.log('Connecting to Gemini with URL:', geminiWsUrl);
        
        const geminiWs = new WebSocket(geminiWsUrl);
        
        // Get model name from .env file
        const modelName = 'gemini-2.0-flash-live-001'
        const systemInstruction = process.env.SYSTEM_INSTRUCTION || 'You are Rev, the official voice assistant for Revolt Motors. You help customers with information about Revolt electric motorcycles, specifications, pricing, dealerships, and general inquiries about our electric vehicles. Keep responses concise and helpful.';
        
        // Setup event handlers for Gemini WebSocket
        geminiWs.on('open', () => {
            console.log('Connected to Gemini Live API');
            
            // Send setup message
            const setupMessage = {
                setup: {
                    model: `models/${modelName}`,
                    generationConfig: {
                        temperature: 0.7,
                        maxOutputTokens: 1000,
                        topP: 0.8,
                        topK: 10
                    },
                    systemInstruction: {
                        parts: [{
                            text: systemInstruction
                        }]
                    }
                }
            };
            
            geminiWs.send(JSON.stringify(setupMessage));
            client.isConnected = true;
            clientWs.send(JSON.stringify({ type: 'session_started' }));
        });
        
        geminiWs.on('message', (data) => {
            try {
                console.log('Received message from Gemini:', data.toString().substring(0, 100) + '...');
                 console.log('Full Gemini message:', data.toString());  // <- FULL output
                const response = JSON.parse(data.toString());
                
                // Handle different response types
                if (response.serverContent) {
                    // Handle text content
                    const content = response.serverContent.content;
                    if (content && content.parts) {
                        for (const part of content.parts) {
                            if (part.text) {
                                clientWs.send(JSON.stringify({
                                    type: 'transcript',
                                    text: part.text
                                }));
                            }
                        }
                    }
                    
                    // Handle turn completion
                    if (response.serverContent.turnComplete || response.serverContent.generationComplete) {
                        console.log('Turn complete, notifying client');
                        clientWs.send(JSON.stringify({
                            type: 'turn_complete'
                        }));
                    }
                }
                
                // Handle errors
                if (response.error) {
                    console.error('Gemini API error:', response.error);
                    clientWs.send(JSON.stringify({
                        type: 'error',
                        message: response.error.message || 'Unknown error from Gemini API'
                    }));
                }
            } catch (error) {
                console.error('Error parsing Gemini response:', error);
            }
        });
        
        geminiWs.on('error', (error) => {
            console.error('Gemini WebSocket error:', error);
            clientWs.send(JSON.stringify({
                type: 'error',
                message: 'Gemini connection error: ' + error.message
            }));
        });
        
        geminiWs.on('close', (code, reason) => {
            console.log(`Gemini WebSocket connection closed with code ${code} and reason: ${reason || 'No reason provided'}`);
            client.isConnected = false;
        });
        
        // Store the WebSocket connection
        client.geminiConnection = geminiWs;
        
        // Setup ping interval to keep connection alive and verify it's working
        // const pingInterval = setInterval(() => {
        //     if (geminiWs.readyState === WebSocket.OPEN) {
        //         console.log('Sending ping to Gemini');
        //         try {
        //             // Send a small empty audio packet as a ping
        //             const pingMessage = {
        //                 realtimeInput: {
        //                     audio: {
        //                         data: "",  // Empty data
        //                         mime_type: "audio/pcm;rate=16000"
        //                     }
        //                 }
        //             };
        //             geminiWs.send(JSON.stringify(pingMessage));
        //         } catch (error) {
        //             console.error('Error sending ping:', error);
        //             clearInterval(pingInterval);
        //         }
        //     } else {
        //         console.log('Gemini WebSocket not open, clearing ping interval');
        //         clearInterval(pingInterval);
        //     }
        // }, 5000);  // Every 5 seconds
        
        // Store the interval for cleanup
        // client.pingInterval = pingInterval;
    } catch (error) {
        console.error('Error starting Gemini session:', error);
        clientWs.send(JSON.stringify({ 
            type: 'error', 
            message: 'Failed to start session: ' + error.message 
        }));
    }
}

async function sendAudioToGemini(geminiWs, audioData, clientWs) {
    try {
        // The audioData is already a base64 string from the client
        if (!audioData || audioData.length === 0) {
            console.log('Empty audio data received, skipping...');
            return;
        }

        console.log('Forwarding audio to Gemini, size:', audioData.length);
        const audioMessage = {
            realtimeInput: {
                audio: {
                    // Use the more specific mime_type for 16-bit PCM audio
                    mime_type: "audio/pcm;rate=16000",
                    // Pass the base64 data directly without re-encoding
                    data: audioData,
                }
            }
        };

        if (geminiWs.readyState === WebSocket.OPEN) {
            geminiWs.send(JSON.stringify(audioMessage));
        } else {
            console.error('WebSocket connection to Gemini is not open');
            clientWs.send(JSON.stringify({
                type: 'error',
                message: 'WebSocket connection to Gemini is not open'
            }));
        }
    } catch (error) {
        console.error('Error sending audio to Gemini:', error.message);
        if (clientWs.readyState === WebSocket.OPEN) {
            clientWs.send(JSON.stringify({
                type: 'error',
                message: 'Audio processing failed: ' + error.message
            }));
        }
    }
}

async function endGeminiSession(client) {
    if (client.geminiConnection) {
        try {
            // Close the WebSocket connection
            if (client.geminiConnection.readyState === WebSocket.OPEN) {
                client.geminiConnection.close();
            }
            client.geminiConnection = null;
        } catch (error) {
            console.error('Error ending Gemini session:', error);
        }
    }
    client.isConnected = false;
    
    // Clear ping interval
    // if (client.pingInterval) {
    //     clearInterval(client.pingInterval);
    //     client.pingInterval = null;
    // }
}

server.listen(port, () => {
    console.log(`Server running on http://localhost:${port}`);
    console.log(`Using Gemini model: ${process.env.GEMINI_MODEL || 'gemini-2.0-flash-live-001'}`);
});

// Graceful shutdown
process.on('SIGINT', () => {
    console.log('Shutting down server...');
    clients.forEach(async (client) => {
        await endGeminiSession(client);
        client.socket.close();
    });
    server.close(() => {
        console.log('Server closed');
        process.exit(0);
    });
});
