import React, { useEffect, useRef, useState } from "react";
import Meyda from "meyda";

const TestRecorder = () => {
  const [recording, setRecording] = useState(false);
  const audioContextRef = useRef(null);
  const sourceNodeRef = useRef(null);
  const analyzerRef = useRef(null);

  const startRecording = async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    console.log("✅ Mic access granted");

    const audioContext = new AudioContext();
    const sourceNode = audioContext.createMediaStreamSource(stream);

    audioContextRef.current = audioContext;
    sourceNodeRef.current = sourceNode;

    analyzerRef.current = Meyda.createMeydaAnalyzer({
      audioContext,
      source: sourceNode,
      bufferSize: 512,
      featureExtractors: ["mfcc"],
      mfcc: 40,
      callback: (features) => {
        console.log("🟢 Features extracted:", features.mfcc);
      },
    });

    analyzerRef.current.start();
    setRecording(true);
  };

  const stopRecording = () => {
    if (analyzerRef.current) analyzerRef.current.stop();
    if (audioContextRef.current) audioContextRef.current.close();

    setRecording(false);
    console.log("🛑 Recording stopped");
  };

  return (
    <div>
      <button onClick={recording ? stopRecording : startRecording}>
        {recording ? "Stop Recording" : "Start Recording"}
      </button>
    </div>
  );
};

export default TestRecorder;
