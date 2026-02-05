import pvporcupine
import pyaudio
import struct

def main():
    porcupine = pvporcupine.create(
        access_key="DyS9t2uAlNK/nGNdZ4CJojFPE3JxOP9+7cwdDBpg/OvH5YyEzqhN0Q==", 
        keywords=['alexa']
    )
    pa = pyaudio.PyAudio()

    stream = pa.open(
        rate=porcupine.sample_rate,
        channels=1,
        format=pyaudio.paInt16,
        input=True,
        frames_per_buffer=porcupine.frame_length
    )

    try:
        while True:
            pcm = stream.read(porcupine.frame_length, exception_on_overflow=False)
            pcm = struct.unpack_from("h" * porcupine.frame_length, pcm)
            result = porcupine.process(pcm)

            if result >= 0:
                print("wakeword_detected", flush=True)

    except KeyboardInterrupt:
        pass
    finally:
        stream.stop_stream()
        stream.close()
        pa.terminate()
        porcupine.delete()

if __name__ == "__main__":
    main()
