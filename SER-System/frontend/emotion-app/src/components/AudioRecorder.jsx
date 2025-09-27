import React, { useEffect, useRef, useState } from "react";
import Meyda from "meyda";

const AudioRecorder = ({ onFeaturesExtracted }) => {
  const [recording, setRecording] = useState(false);
  const [framesCollected, setFramesCollected] = useState(0);
  const audioContextRef = useRef(null);
  const sourceNodeRef = useRef(null);
  const analyzerRef = useRef(null);
  const mfccBufferRef = useRef([]);

  const bufferSize = 512;
  const mfccCoefficients = 40;
  const targetFrames = 242;

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      console.log("✅ Mic access granted");

      const audioContext = new AudioContext();
      const sourceNode = audioContext.createMediaStreamSource(stream);

      audioContextRef.current = audioContext;
      sourceNodeRef.current = sourceNode;

      analyzerRef.current = Meyda.createMeydaAnalyzer({
        audioContext,
        source: sourceNode,
        bufferSize: bufferSize,
        featureExtractors: ["mfcc"],
        windowingFunction: "hanning",
        numberOfMFCCCoefficients: mfccCoefficients,
        callback: (features) => {
          const mfcc = features.mfcc;

          if (mfcc) {
            mfccBufferRef.current.push(mfcc);
            setFramesCollected(mfccBufferRef.current.length);

            console.log(
              `🎙️ Collected frame: ${mfccBufferRef.current.length}/${targetFrames}`
            );

            if (mfccBufferRef.current.length === targetFrames) {
              stopRecording();
              const mfccMatrix = mfccBufferRef.current;

              console.log(
                "📏 Final MFCC Matrix Shape:",
                mfccMatrix.length,
                mfccMatrix[0].length
              );

              onFeaturesExtracted(mfccMatrix);
              mfccBufferRef.current = [];
              setFramesCollected(0);
            }
          }
        },
      });

      analyzerRef.current.start();
      setRecording(true);
    } catch (error) {
      console.error("❌ Error starting recording:", error);
      alert("Microphone access denied. Please allow access and try again.");
    }
  };

  const stopRecording = () => {
    if (analyzerRef.current) analyzerRef.current.stop();
    if (audioContextRef.current) audioContextRef.current.close();

    setRecording(false);
    console.log("🛑 Recording stopped");
  };

  useEffect(() => {
    return () => {
      stopRecording();
    };
  }, []);

  return (
    <div style={styles.container}>
      <button
        style={styles.button}
        onClick={recording ? stopRecording : startRecording}
      >
        {recording ? "🛑 Stop Recording" : "🎙️ Start Recording"}
      </button>
      {recording && (
        <p>
          Frames Collected: {framesCollected} / {targetFrames}
        </p>
      )}
    </div>
  );
};

const styles = {
  container: {
    margin: "20px",
  },
  button: {
    padding: "10px 20px",
    fontSize: "16px",
    cursor: "pointer",
  },
};

export default AudioRecorder;
