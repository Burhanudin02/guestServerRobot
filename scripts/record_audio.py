import sounddevice as sd
import scipy.io.wavfile as wav
import sys
import os

def record_audio(filename, duration, fs=44100):
    print("Recording...")
    audio = sd.rec(int(duration * fs), samplerate=fs, channels=1, dtype='int16')
    sd.wait()
    wav.write(filename, fs, audio)
    print("Recording finished.")

if __name__ == '__main__':
    filename = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '..', 'media', 'sounds', 'recorded.wav')
    duration = float(sys.argv[2]) if len(sys.argv) > 2 else 5
    record_audio(filename, duration)
