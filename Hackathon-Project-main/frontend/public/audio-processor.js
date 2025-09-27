class AudioProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.bufferSize = 242;
    this.buffer = new Float32Array(this.bufferSize);
    this.bufferIndex = 0;
    this.port.onmessage = (event) => {
      if (event.data.bufferSize) {
        this.bufferSize = event.data.bufferSize;
        this.buffer = new Float32Array(this.bufferSize);
        this.bufferIndex = 0;
      }
    };
  }

  process(inputs, outputs, parameters) {
    const input = inputs[0];
    if (!input || !input[0]) return true;

    const inputData = input[0];

    // Fill the buffer with new audio data
    for (
      let i = 0;
      i < inputData.length && this.bufferIndex < this.bufferSize;
      i++
    ) {
      this.buffer[this.bufferIndex++] = inputData[i];
    }

    // When buffer is full, send it to the main thread
    if (this.bufferIndex >= this.bufferSize) {
      this.port.postMessage(this.buffer.slice());
      this.bufferIndex = 0;
    }

    // Copy input to output
    const output = outputs[0];
    if (output && output[0]) {
      output[0].set(inputData);
    }

    return true;
  }
}

registerProcessor("audio-processor", AudioProcessor);
