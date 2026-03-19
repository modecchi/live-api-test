class MicProcessor extends AudioWorkletProcessor {
    constructor() {
        super();
        this.buffer = new Float32Array(4096);
        this.pos = 0;
    }

    process(inputs) {
        const input = inputs[0];
        if (input.length > 0 && input[0].length > 0) {
            const samples = input[0];
            for (let i = 0; i < samples.length; i++) {
                this.buffer[this.pos++] = samples[i];
                if (this.pos >= 4096) {
                    const int16 = new Int16Array(4096);
                    for (let j = 0; j < 4096; j++) {
                        const s = Math.max(-1, Math.min(1, this.buffer[j]));
                        int16[j] = s < 0 ? s * 0x8000 : s * 0x7FFF;
                    }
                    this.port.postMessage(int16.buffer, [int16.buffer]);
                    this.pos = 0;
                }
            }
        }
        return true;
    }
}

registerProcessor('mic-processor', MicProcessor);
