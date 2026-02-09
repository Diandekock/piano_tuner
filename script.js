const noteElement = document.getElementById("note");
const needle = document.getElementById("needle");
const startButton = document.getElementById("start-tuning");
const keyboard = document.getElementById("keyboard");

const noteStrings = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

function getNoteDetails(frequency) {
    const noteNum = 12 * (Math.log(frequency / 440) / Math.log(2));
    const roundedNoteNum = Math.round(noteNum) + 69;
    const octave = Math.floor(roundedNoteNum / 12) -1;
    const noteName = noteStrings[roundedNoteNum % 12];
    const targetFrequency = 440 * Math.pow(2, (roundedNoteNum - 69) / 12);
    const deviation = frequency - targetFrequency;
    return { noteName, targetFrequency, deviation, roundedNoteNum, octave };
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

    let lastNote = null;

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
            if (lastNote) {
                const lastKey = document.querySelector(`[data-note="${lastNote}"]`);
                if (lastKey) {
                    lastKey.classList.remove("key-active");
                }
                lastNote = null;
            }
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
                noteElement.textContent = noteDetails.noteName + noteDetails.octave;
                const deviation = noteDetails.deviation;
                
                // Rotation logic for the needle
                const maxDeviation = 10; // Cents
                const deviationInCents = 1200 * Math.log2(frequency / noteDetails.targetFrequency);
                const rotation = Math.max(-90, Math.min(90, (deviationInCents / maxDeviation) * 90));
                needle.style.transform = `translateX(-50%) rotate(${rotation}deg)`;

                if (Math.abs(deviationInCents) < 5) {
                    needle.style.backgroundColor = "green";
                } else if (deviationInCents > 0) {
                    needle.style.backgroundColor = "orange";
                } else {
                    needle.style.backgroundColor = "orange";
                }

                if (noteDetails.noteName !== lastNote) {
                    if (lastNote) {
                        const lastKey = document.querySelector(`[data-note="${lastNote}"]`);
                        if (lastKey) {
                            lastKey.classList.remove("key-active");
                        }
                    }
                    const currentKey = document.querySelector(`[data-note="${noteDetails.noteName}"]`);
                    if (currentKey) {
                        currentKey.classList.add("key-active");
                    }
                    lastNote = noteDetails.noteName;
                }

            } else {
                noteElement.textContent = '...';
                 if (lastNote) {
                    const lastKey = document.querySelector(`[data-note="${lastNote}"]`);
                    if (lastKey) {
                        lastKey.classList.remove("key-active");
                    }
                    lastNote = null;
                }
            }
        }
        requestAnimationFrame(detectPitch);
    }
});

