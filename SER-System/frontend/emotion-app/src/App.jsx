import React, { useState, useEffect } from "react";
import {
  Card,
  Button,
  Badge,
  InputGroup,
  FormControl,
  Spinner,
} from "react-bootstrap";
import "bootstrap/dist/css/bootstrap.min.css";

const emotions = {
  happy: { color: "success", emoji: "😊" },
  sad: { color: "primary", emoji: "😢" },
  angry: { color: "danger", emoji: "😠" },
  neutral: { color: "secondary", emoji: "😐" },
  fear: { color: "warning", emoji: "😨" },
  disgust: { color: "dark", emoji: "🤢" },
};

const App = () => {
  const [recording, setRecording] = useState(false);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState("");
  const [currentEmotion, setCurrentEmotion] = useState("neutral");
  const [moodHistory, setMoodHistory] = useState([]);
  const [loadingResponse, setLoadingResponse] = useState(false);

  const startRecording = () => {
    setRecording(true);
    console.log("Recording started...");
    // Your recording logic here
  };

  const stopRecording = () => {
    setRecording(false);
    console.log("Recording stopped.");
    // Dummy detected emotion for demonstration
    const detectedEmotion = "happy";
    setCurrentEmotion(detectedEmotion);
    setMoodHistory((prev) => [
      ...prev,
      { emotion: detectedEmotion, time: new Date().toLocaleTimeString() },
    ]);
    handleBotResponse(detectedEmotion);
  };

  const handleSendMessage = () => {
    if (!inputText) return;
    setMessages((prev) => [...prev, { sender: "user", text: inputText }]);
    setInputText("");
    setLoadingResponse(true);

    // Simulate bot thinking and reply
    setTimeout(() => {
      const botReply = `You seem ${currentEmotion} today! How can I assist you?`;
      setMessages((prev) => [...prev, { sender: "bot", text: botReply }]);
      setLoadingResponse(false);
    }, 1000);
  };

  const handleBotResponse = (emotion) => {
    setLoadingResponse(true);
    const botReply = `I detected you're feeling ${emotion}. How can I help?`;
    setMessages((prev) => [...prev, { sender: "bot", text: botReply }]);
    setLoadingResponse(false);
  };

  return (
    <div className="container py-4">
      {/* Welcome Screen */}
      {messages.length === 0 && !recording && (
        <Card className="text-center mb-4 p-4 shadow rounded">
          <h1 className="mb-3">AI Customer Care</h1>
          <p className="text-muted">
            Your smart assistant for instant help and mood-based support.
          </p>
          <Button variant="primary" size="lg" onClick={startRecording}>
            Start Conversation
          </Button>
        </Card>
      )}

      {/* Chat Interface */}
      <div className="mb-3">
        {messages.map((msg, idx) => (
          <div
            key={idx}
            className={`d-flex ${
              msg.sender === "user"
                ? "justify-content-end"
                : "justify-content-start"
            } mb-2`}
          >
            <Card
              bg={msg.sender === "user" ? "primary" : "light"}
              text={msg.sender === "user" ? "white" : "dark"}
              style={{ maxWidth: "75%" }}
              className="p-2 shadow-sm"
            >
              <Card.Text>{msg.text}</Card.Text>
            </Card>
          </div>
        ))}

        {loadingResponse && (
          <div className="d-flex justify-content-start mb-2">
            <Card
              bg="light"
              text="dark"
              style={{ maxWidth: "75%" }}
              className="p-2 shadow-sm"
            >
              <Card.Text>
                <Spinner animation="border" size="sm" /> Typing...
              </Card.Text>
            </Card>
          </div>
        )}
      </div>

      {/* Input controls */}
      <InputGroup className="mb-3">
        <FormControl
          placeholder="Type your message..."
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
        />
        <Button variant="success" onClick={handleSendMessage}>
          Send
        </Button>
        <Button
          variant={recording ? "danger" : "primary"}
          onClick={recording ? stopRecording : startRecording}
        >
          {recording ? "Stop Recording" : "Record"}
        </Button>
      </InputGroup>

      {/* Emotion Feedback */}
      <Card className="mb-3 p-3 shadow rounded">
        <h5>Detected Emotion</h5>
        <Badge bg={emotions[currentEmotion].color} className="p-2 fs-5">
          {emotions[currentEmotion].emoji} {currentEmotion.toUpperCase()}
        </Badge>
      </Card>

      {/* Mood History */}
      <Card className="p-3 shadow rounded">
        <h5>Mood History</h5>
        <ul className="list-group list-group-flush">
          {moodHistory.length === 0 && (
            <li className="list-group-item">No history yet.</li>
          )}
          {moodHistory.map((item, idx) => (
            <li key={idx} className="list-group-item">
              <Badge bg={emotions[item.emotion].color} className="me-2">
                {emotions[item.emotion].emoji}
              </Badge>
              {item.emotion.toUpperCase()} at {item.time}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
};

export default App;
