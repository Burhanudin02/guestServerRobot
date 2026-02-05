import sys
import requests
import subprocess
import process_audio as pagsr

def invoke_gpt4(prompt):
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

def speak_response(response_text):
    try:
        subprocess.run(['espeak', '-s', '100', '-v', 'en+f3', response_text], check=True)
    except subprocess.CalledProcessError as e:
        print(f"Error while speaking: {e}", file=sys.stderr)

if __name__ == '__main__':
    if len(sys.argv) < 2:
        print("No input text provided", file=sys.stderr)
        sys.exit(1)
    text = sys.argv[1]
    response, is_nav = invoke_gpt4(text)
    # Print response for Electron main process to capture
    print(response)
    if not is_nav:
        pagsr.speak_response(str(response))
        # speak_response(str(response))
