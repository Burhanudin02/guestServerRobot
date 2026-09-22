import requests
import sys
from openai import OpenAI
import yaml
import json
# import random
# import pyttsx3
import subprocess
from pathlib import Path
import time
from gptdemo import send_nav_to_pose
import os

your_api_key = os.environ["OPENAI_API_KEY"]

speech_file_path = Path(__file__).parent.parent / "media" / "sounds" / "speech.mp3"
# speech_file_path = "/home/yans/display-gsr/recorded.wav"

def transcribe_audio(path):
    print("Transcribing...")
    with open(path, "rb") as audio_file:
        result = openai_client.audio.translations.create(
            model="whisper-1",
            file=audio_file
        )
    return result.text

def invoke_gpt4(prompt):
    print("Calling GPT...")
    url = "http://127.0.0.1:8080/agent/"
    payload = {"text": prompt}
    response = requests.post(url, json=payload)
    response_json = response.json()
    try:
        is_nav = response_json["generated"]["command"]["isNav"]
    except:
        is_nav = False
    final_response = response_json["generated"]
    return final_response, is_nav

# def demo_gpt4(prompt):
#     is_nav = True
#     response = openai_client.chat.completions.create(
#         model="gpt-4o",
#         messages=[
#             {
#             "role": "system",
#             "content": [
#                 {
#                 "type": "text",
#                 "text": """You are a natural language command processor for an indoor robot navigation system. 
#                         Your task is to extract the **exact room name** from the user's request. 
#                         Only return a room name **if it exactly matches one of the predefined options** below. 
#                         Ignore all other words, synonyms, or vague matches. Do not guess or infer. 
#                         If multiple valid room names are mentioned, choose the most clearly indicated one. 
                        
#                         Examples:
#                         - "Where is the bathroom?" → "north_bathroom"
#                         - "Can you guide me to front office?" → "front_office"
#                         - "Take me to the board of directors room" → "board_of_directors_room"
#                         - "I want to go to the alumni room" → "alumni_room"
#                         - "Is anyone in the teleconference room?" → "teleconference_room"
#                         - "Start at the robot position" → "robot_start"
#                         - "Go to honeywell now" → "honeywell"
#                 """
#                 # "Kamu adalah sistem pemroses perintah bahasa alami untuk robot navigasi di dalam gedung. Tugasmu adalah mengekstrak semua nama ruangan dari permintaan pengguna. Abaikan kata-kata selain nama ruangan. "
#                 }
#             ]
#             },
#             {
#                 "role": "user",
#                 "content": prompt  # Replace this with your input text (like "Take me to the alumni room")
#             }
#         ],
#         response_format={
#             "type": "json_schema",
#             "json_schema": {
#             "name": "roomselection",
#             "strict": True,
#             "schema": {
#                 "type": "object",
#                 "properties": {
#                 "room_name": {
#                     "type": "string",
#                     "description": "The name of the room selected from the defined options.",
#                     "enum": [
#                            "transit_room_teacher",
#                             "teleconference_room",
#                             "meeting_room",
#                             "board_of_directors_room",
#                             "alumni_room",
#                             "robot_start",
#                             "doctoral_residency",
#                             "transmission_and_distribution_lab",
#                             "high_voltage_lab",
#                             "installation_lab",
#                             "south_bathroom",
#                             "human_source_and_finance",
#                             "honeywell",
#                             "front_office"
#                     ],
#                     "default": "robot_start"
#                 }
#                 },
#                 "required": [
#                 "room_name"
#                 ],
#                 "additionalProperties": False
#             }
#             }
#         },
#         temperature=0.5,
#         max_completion_tokens=128,
#         top_p=1,
#         frequency_penalty=0,
#         presence_penalty=0
#         )
    
#     response_text = response.choices[0].message.content
#     print(response_text, type(response_text))
#     response_text = json.loads(response_text)
#     return response_text, is_nav

### Step 1: def demo gpt 4 new

ASSISTANT_MAP = {
    1: "asst_Piss7Viv9D7KZnTyViMcydcb",
    2: "asst_wNeU3wkwQgbpqDvPPVplULlO",
    3: "asst_z1411JEyzSPtf9ptRaQfHuoi",
}

def assistant_respond(text: str,idassist: int) -> str:
    # 1. Create thread (hidden)
    thread = openai_client.beta.threads.create()

    # 2. Insert user text
    openai_client.beta.threads.messages.create(
        thread_id=thread.id,
        role="user",
        content=text
    )

    # 3. Run assistant
    run = openai_client.beta.threads.runs.create(
        thread_id=thread.id,
        assistant_id=ASSISTANT_MAP[idassist]
    )

    # 4. Wait for completion
    while True:
        run = openai_client.beta.threads.runs.retrieve(
            thread_id=thread.id,
            run_id=run.id
        )

        if run.status == "completed":
            break
        elif run.status in ("failed", "cancelled", "expired"):
            raise RuntimeError(f"Assistant run failed: {run.status}")

        time.sleep(0.3)

    # 5. Read latest assistant message
    messages = openai_client.beta.threads.messages.list(thread_id=thread.id)

    for msg in messages.data:
        if msg.role == "assistant":
            return msg.content[0].text.value

    raise RuntimeError("No assistant response found")


 


def speak_response(response_text):
    print("Speaking response slowly...")

    try:
        with openai_client.audio.speech.with_streaming_response.create(
            model="gpt-4o-mini-tts",
            voice="coral",
            input=response_text,
            # instructions="Speak in a cheerful and positive tone.",
        ) as response:
            response.stream_to_file(speech_file_path)
        print(f"Speech saved to {speech_file_path}")
        subprocess.run(["ffplay", "-nodisp", "-autoexit", "-af", "atempo=0.8", str(speech_file_path)])
    except Exception as e:
        print(f"Error while speaking: {e}")


# def speak_response(response_text):
#     print("Speaking response slowly...")
#     try:
#         subprocess.run(['espeak', '-s', '100', '-v', 'en+f3', response_text], check=True)
#     except subprocess.CalledProcessError as e:
#         print(f"Error while speaking: {e}")
        
        
if __name__ == '__main__':
    if len(sys.argv) > 1 and sys.argv[1] == '--speak_response':
        message = sys.argv[2] if len(sys.argv) > 2 else "No Message provided."                                                                                                                                                                                                                                                                                                                                                                                                                  
        speak_response(message)
    path = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '..', 'media', 'sounds', 'recorded.wav')
    text = transcribe_audio(path)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   
    print(text)
    # text = "go to front office and find a person"
    reply = assistant_respond(f"{text}",1)
    jsonreply = json.loads(reply)
    print(type(jsonreply))
    reply2 = []

    for item in jsonreply["plan"]:
        response = assistant_respond(item["step_text"], 2)
        reply2.append(response)
    # print("Transcription:", reply)
    print(reply2)
    reply3 = assistant_respond(f"natural command:{text}, input_raw:{reply2}",3)
    print(reply3)
    # # response, is_nav = invoke_gpt4(text)
    # # print(type(text))
    # # response, is_nav = demo_gpt4(text)
    # # print("GPT Response:", reply)
    # # print("Final GPT Response: ASD", reply3,"ASD")
    tes = json.loads(reply3)    
    # tes = {"refined_plan":[{"item":"move","objective":"nearest lab"},{"item":"vision","objective":"person","hold_pair_exist":False}]}
        
    print("Final GPT Response: ASD", json.dumps(tes),"ASD")
    # if not is_nav:
    #     speak_response(str(response))
    # else:
    #     speak_response(f"Going to {response['room_name']} now.")
    #     print("Final GPT Response: ASD", response,"ASD")

