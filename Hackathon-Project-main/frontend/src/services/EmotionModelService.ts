import * as tf from "@tensorflow/tfjs";

export class EmotionModelService {
  private model: tf.LayersModel | null = null;
  private isModelLoaded = false;
  private readonly inputShape = [242, 1];
  private readonly sampleRate = 16000; // Standard sample rate for audio
  private readonly emotions = [
    "Happy",
    "Sad",
    "Angry",
    "Neutral",
    "Frustrated",
    "Fear",
  ];

  constructor() {
    this.loadModel();
  }

  private async loadModel() {
    try {
      console.log("Loading TensorFlow.js model...");

      // Load the model
      this.model = await tf.loadLayersModel("/tfjs_model/model.json");

      // Verify the model structure
      if (!this.model) {
        throw new Error("Model failed to load");
      }

      // Print model summary for debugging
      this.model.summary();

      this.isModelLoaded = true;
      console.log("Model loaded successfully");
    } catch (error) {
      console.error("Error loading model:", error);
      // Try to load with explicit input shape
      try {
        console.log("Attempting to load model with explicit input shape...");
        this.model = await tf.loadLayersModel({
          modelTopology: await fetch("/tfjs_model/model.json").then((r) =>
            r.json()
          ),
          weightSpecs: await fetch("/tfjs_model/model.json")
            .then((r) => r.json())
            .then((m) => m.weightsManifest[0].weights),
          weightDataUrls: Array(14)
            .fill(0)
            .map((_, i) => `/tfjs_model/group1-shard${i + 1}of14.bin`),
        });

        this.isModelLoaded = true;
        console.log("Model loaded successfully with explicit input shape");
      } catch (retryError) {
        console.error(
          "Error loading model with explicit input shape:",
          retryError
        );
      }
    }
  }

  public async preprocessAudio(audioData: Float32Array): Promise<tf.Tensor> {
    // Ensure audio data is the correct length (242 samples)
    let processedData = audioData;
    if (audioData.length !== this.inputShape[0]) {
      processedData = this.resizeAudio(audioData);
    }

    // Normalize the audio data
    const normalizedData = this.normalizeAudio(processedData);

    // Reshape to match model input shape [242, 1]
    return tf.tensor2d(normalizedData, [this.inputShape[0], 1]);
  }

  private resizeAudio(audioData: Float32Array): Float32Array {
    if (audioData.length > this.inputShape[0]) {
      // If longer, take first 242 samples
      return audioData.slice(0, this.inputShape[0]);
    } else {
      // If shorter, pad with zeros
      const paddedData = new Float32Array(this.inputShape[0]);
      paddedData.set(audioData);
      return paddedData;
    }
  }

  private normalizeAudio(audioData: Float32Array): Float32Array {
    // Find min and max values
    const min = Math.min(...audioData);
    const max = Math.max(...audioData);

    // Normalize to [-1, 1]
    return audioData.map((x) => ((x - min) / (max - min)) * 2 - 1);
  }

  public async predict(audioData: Float32Array): Promise<{
    emotion: string;
    confidence: number;
    timestamp: number;
  }> {
    if (!this.isModelLoaded || !this.model) {
      throw new Error("Model not loaded");
    }

    try {
      // Preprocess the audio data
      const tensor = await this.preprocessAudio(audioData);

      // Add batch dimension and make prediction
      const batchedTensor = tensor.expandDims(0);
      const prediction = this.model.predict(batchedTensor) as tf.Tensor;

      // Get the predicted class and confidence
      const predictionData = await prediction.data();
      const maxIndex = predictionData.indexOf(Math.max(...predictionData));
      const confidence = predictionData[maxIndex];

      // Clean up tensors
      tensor.dispose();
      batchedTensor.dispose();
      prediction.dispose();

      return {
        emotion: this.emotions[maxIndex],
        confidence: confidence,
        timestamp: Date.now(),
      };
    } catch (error) {
      console.error("Error making prediction:", error);
      throw error;
    }
  }

  public isReady(): boolean {
    return this.isModelLoaded;
  }
}
