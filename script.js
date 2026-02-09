const noteElement = document.getElementById("note");
const tuningIndicator = document.getElementById("tuning-indicator");
const startButton = document.getElementById("start-tuning");

const noteStrings = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

function getNoteDetails(frequency) {
    const noteNum = 12 * (Math.log(frequency / 440) / Math.log(2));
    const roundedNoteNum = Math.round(noteNum) + 69;
    const octave = Math.floor(roundedNoteNum / 12) -1;
    const noteName = noteStrings[roundedNoteNum % 12] + octave;
    const targetFrequency = 440 * Math.pow(2, (roundedNoteNum - 69) / 12);
    const deviation = frequency - targetFrequency;
    return { noteName, targetFrequency, deviation };
}


startButton.addEventListener("click", () => {
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const analyser = audioContext.createAnalyser();
    analyser.fftSize = 2048;

    navigator.mediaDevices.getUserMedia({ audio: true })
        .then(stream => {
            const source = audioContext.createMediaStreamSource(stream);
            source.connect(analyser);
            detectPitch();
        })
        .catch(err => {
            console.error("Error accessing microphone:", err);
            noteElement.textContent = "Could not access microphone.";
        });

    function detectPitch() {
        const bufferLength = analyser.fftSize;
        const buffer = new Float32Array(bufferLength);
        analyser.getFloatTimeDomainData(buffer);

        // Basic autocorrelation
        let best_offset = -1;
        let best_correlation = 0;
        let rms = 0;

        for (let i = 0; i < bufferLength; i++) {
            const val = buffer[i];
            rms += val * val;
        }
        rms = Math.sqrt(rms / bufferLength);
        if (rms < 0.01) { // not enough signal
            noteElement.textContent = '...';
        } else {
            // Find the best correlation
            for (let offset = 80; offset < 1000; offset++) {
                let correlation = 0;
                for (let i = 0; i < bufferLength - offset; i++) {
                    correlation += buffer[i] * buffer[i + offset];
                }
                correlation /= (bufferLength - offset);
                if (correlation > best_correlation) {
                    best_correlation = correlation;
                    best_offset = offset;
                }
            }
            if (best_correlation > 0.9) {
                const frequency = audioContext.sampleRate / best_offset;
                const noteDetails = getNoteDetails(frequency);
                noteElement.textContent = noteDetails.noteName;
                const deviation = noteDetails.deviation;
                const indicatorPosition = 50 + (deviation * 2); // scaling factor
                tuningIndicator.style.left = `${Math.max(0, Math.min(100, indicatorPosition))}%`;

                if (Math.abs(deviation) < 0.5) {
                    tuningIndicator.className = "in-tune";
                } else if (deviation > 0) {
                    tuningIndicator.className = "sharp";
                } else {
                    tuningIndicator.className = "flat";
                }

            } else {
                noteElement.textContent = '...';
            }
        }
        requestAnimationFrame(detectPitch);
    }
});

