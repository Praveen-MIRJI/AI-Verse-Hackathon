import { firebaseService } from "./FirebaseService";
import { EmotionModelService } from "./EmotionModelService";

export class AudioService {
  private mediaStream: MediaStream | null = null;
  private audioContext: AudioContext | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private isRecording = false;
  private onEmotionUpdate: ((data: any) => void) | null = null;
  private recordedChunks: Blob[] = [];
  private startTime: number = 0;
  private emotionHistory: any[] = [];
  private emotionModel: EmotionModelService;
  private audioBuffer: Float32Array = new Float32Array(242); // Buffer for audio processing
  private bufferIndex = 0;
  private workletNode: AudioWorkletNode | null = null;

  constructor() {
    this.emotionModel = new EmotionModelService();
  }

  private async setupAudioWorklet() {
    if (!this.audioContext) return;

    try {
      // Load and register the audio worklet
      await this.audioContext.audioWorklet.addModule("/audio-processor.js");

      // Create the worklet node
      this.workletNode = new AudioWorkletNode(
        this.audioContext,
        "audio-processor",
        {
          numberOfInputs: 1,
          numberOfOutputs: 1,
          outputChannelCount: [1],
          processorOptions: {
            bufferSize: 242,
          },
        }
      );

      // Handle messages from the worklet
      this.workletNode.port.onmessage = async (event) => {
        if (!this.isRecording || !this.emotionModel.isReady()) return;

        const audioData = event.data;
        try {
          const prediction = await this.emotionModel.predict(audioData);
          console.log("Emotion prediction:", prediction);

          if (this.onEmotionUpdate) {
            this.onEmotionUpdate(prediction);
            this.emotionHistory.push(prediction);
          }
        } catch (error) {
          console.error("Error processing audio:", error);
        }
      };

      return this.workletNode;
    } catch (error) {
      console.error("Error setting up audio worklet:", error);
      return null;
    }
  }

  public async startRecording(
    onEmotionUpdate: (data: any) => void
  ): Promise<void> {
    try {
      console.log("Starting recording...");
      this.onEmotionUpdate = onEmotionUpdate;
      this.recordedChunks = [];
      this.emotionHistory = [];
      this.startTime = Date.now();
      this.bufferIndex = 0;

      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      console.log("Media stream obtained");

      this.audioContext = new AudioContext();
      const source = this.audioContext.createMediaStreamSource(
        this.mediaStream
      );

      // Create an analyzer node for real-time audio processing
      const analyzer = this.audioContext.createAnalyser();
      analyzer.fftSize = 512;
      source.connect(analyzer);

      // Set up the audio worklet
      this.workletNode = await this.setupAudioWorklet();
      if (this.workletNode) {
        analyzer.connect(this.workletNode);
        this.workletNode.connect(this.audioContext.destination);
      } else {
        console.warn(
          "Audio worklet setup failed, falling back to script processor"
        );
        // Fallback to script processor if worklet fails
        const processor = this.audioContext.createScriptProcessor(1024, 1, 1);
        analyzer.connect(processor);
        processor.connect(this.audioContext.destination);

        processor.onaudioprocess = async (e) => {
          if (!this.isRecording || !this.emotionModel.isReady()) return;

          const inputData = e.inputBuffer.getChannelData(0);

          // Fill the buffer with new audio data
          for (let i = 0; i < inputData.length && this.bufferIndex < 242; i++) {
            this.audioBuffer[this.bufferIndex++] = inputData[i];
          }

          // When buffer is full, make prediction
          if (this.bufferIndex >= 242) {
            try {
              const prediction = await this.emotionModel.predict(
                this.audioBuffer
              );
              console.log("Emotion prediction:", prediction);

              if (this.onEmotionUpdate) {
                this.onEmotionUpdate(prediction);
                this.emotionHistory.push(prediction);
              }
            } catch (error) {
              console.error("Error processing audio:", error);
            }

            // Reset buffer
            this.bufferIndex = 0;
          }
        };
      }

      this.mediaRecorder = new MediaRecorder(this.mediaStream, {
        mimeType: "audio/webm",
      });

      this.mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          this.recordedChunks.push(event.data);
        }
      };

      this.mediaRecorder.start(1000);
      this.isRecording = true;
      console.log("Recording started successfully");
    } catch (error: any) {
      console.error("Error starting recording:", error);
      throw error;
    }
  }

  public async stopRecording(): Promise<void> {
    if (this.mediaRecorder && this.isRecording) {
      this.mediaRecorder.stop();
      this.isRecording = false;

      // Save the recording if user is authenticated
      try {
        const user = firebaseService.getCurrentUser();
        if (user) {
          const endTime = Date.now();
          const audioBlob = new Blob(this.recordedChunks, {
            type: "audio/webm",
          });

          await firebaseService.saveCallRecording(user.uid, {
            audioBlob,
            emotions: this.emotionHistory,
            metadata: {
              startTime: this.startTime,
              endTime,
              duration: endTime - this.startTime,
            },
          });
        }
      } catch (error) {
        console.error("Error saving recording:", error);
      }
    }

    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((track) => track.stop());
      this.mediaStream = null;
    }

    if (this.audioContext) {
      await this.audioContext.close();
      this.audioContext = null;
    }

    if (this.workletNode) {
      this.workletNode.disconnect();
      this.workletNode = null;
    }

    this.onEmotionUpdate = null;
    this.recordedChunks = [];
    this.emotionHistory = [];
  }

  public isActive(): boolean {
    return this.isRecording;
  }

  public getMediaStream(): MediaStream | null {
    return this.mediaStream;
  }

  public cleanup(): void {
    this.stopRecording();
  }
}
