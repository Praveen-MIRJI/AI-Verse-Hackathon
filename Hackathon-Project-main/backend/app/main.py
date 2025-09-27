from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from typing import Dict
import json
from app.services.emotion_detection import EmotionDetectionService
import asyncio

app = FastAPI(title="EmpathicCall API")

# Enable CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, replace with your frontend URL
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize services
emotion_service = EmotionDetectionService()

# Store active WebSocket connections
class ConnectionManager:
    def __init__(self):
        self.active_connections: Dict[str, WebSocket] = {}
        self.connection_times: Dict[str, float] = {}
        self.last_ping: Dict[str, float] = {}

    async def connect(self, websocket: WebSocket, client_id: str):
        # If there's an existing connection for this client, close it first
        if client_id in self.active_connections:
            try:
                await self.active_connections[client_id].close()
            except:
                pass
            self.disconnect(client_id)

        await websocket.accept()
        self.active_connections[client_id] = websocket
        self.connection_times[client_id] = asyncio.get_event_loop().time()
        self.last_ping[client_id] = asyncio.get_event_loop().time()
        print(f"Client {client_id} connected. Total connections: {len(self.active_connections)}")

    def disconnect(self, client_id: str):
        if client_id in self.active_connections:
            self.active_connections.pop(client_id)
            self.connection_times.pop(client_id, None)
            self.last_ping.pop(client_id, None)
            print(f"Client {client_id} disconnected. Total connections: {len(self.active_connections)}")

    async def send_emotion(self, client_id: str, data: dict):
        if client_id in self.active_connections:
            try:
                await self.active_connections[client_id].send_json(data)
            except Exception as e:
                print(f"Error sending data to client {client_id}: {str(e)}")
                self.disconnect(client_id)

    async def send_ping(self, client_id: str):
        if client_id in self.active_connections:
            try:
                await self.active_connections[client_id].send_json({"type": "ping"})
                self.last_ping[client_id] = asyncio.get_event_loop().time()
            except Exception as e:
                print(f"Error sending ping to client {client_id}: {str(e)}")
                self.disconnect(client_id)

    def is_connection_active(self, client_id: str) -> bool:
        if client_id not in self.active_connections:
            return False
        
        current_time = asyncio.get_event_loop().time()
        last_ping_time = self.last_ping.get(client_id, 0)
        return (current_time - last_ping_time) < 60  # Consider connection dead after 60 seconds without ping

manager = ConnectionManager()

@app.websocket("/ws/{client_id}")
async def websocket_endpoint(websocket: WebSocket, client_id: str):
    await manager.connect(websocket, client_id)
    try:
        while True:
            try:
                # Receive audio data with timeout
                audio_data = await asyncio.wait_for(websocket.receive_bytes(), timeout=30.0)
                
                # Process audio and detect emotion
                emotion_result = await emotion_service.process_audio(audio_data)
                
                # Get suggestions based on detected emotion
                suggestions = emotion_service.get_emotion_suggestions(emotion_result["emotion"])
                
                # Combine results
                response = {
                    **emotion_result,
                    "suggestions": suggestions
                }
                
                # Send results back to client
                await manager.send_emotion(client_id, response)
                
            except asyncio.TimeoutError:
                print(f"Timeout waiting for data from client {client_id}")
                # Send a ping to check if client is still alive
                await manager.send_ping(client_id)
                
                # Check if connection is still active
                if not manager.is_connection_active(client_id):
                    print(f"Client {client_id} connection appears to be dead")
                    break
                    
            except Exception as e:
                print(f"Error processing client {client_id} data: {str(e)}")
                break
                
    except WebSocketDisconnect:
        manager.disconnect(client_id)
    except Exception as e:
        print(f"Unexpected error for client {client_id}: {str(e)}")
        manager.disconnect(client_id)

@app.get("/")
async def root():
    return {
        "message": "Welcome to EmpathicCall API",
        "version": "0.1.0",
        "status": "running"
    }

# Health check endpoint
@app.get("/health")
async def health_check():
    return {
        "status": "healthy",
        "services": {
            "emotion_detection": "operational"
        }
    } 