import React from "react";

const PredictionResult = ({ prediction, scores }) => (
  <div style={styles.container}>
    {prediction ? (
      <>
        <h2>🎯 Predicted Emotion: {prediction}</h2>
        <h3>Confidence Scores:</h3>
        <ul style={styles.list}>
          {scores.map(({ label, confidence }) => (
            <li key={label}>
              <strong>{label}:</strong> {confidence}%
            </li>
          ))}
        </ul>
      </>
    ) : (
      <p>No prediction yet. Record some audio!</p>
    )}
  </div>
);

const styles = {
  container: {
    marginTop: "20px",
    padding: "15px",
    border: "1px solid #ccc",
    borderRadius: "8px",
    backgroundColor: "#f9f9f9",
    display: "inline-block",
    textAlign: "left",
  },
  list: {
    listStyleType: "none",
    padding: 0,
  },
};

export default PredictionResult;
