from process_audio import assistant_respond
from openai import OpenAI
import os

openai_client = OpenAI(api_key=os.environ["OPENAI_API_KEY"])

ASSISTANT_MAP = {
    1: "asst_Piss7Viv9D7KZnTyViMcydcb",
    2: "asst_wNeU3wkwQgbpqDvPPVplULlO",
    3: "asst_z1411JEyzSPtf9ptRaQfHuoi",
}
 

if __name__ == '__main__':
    tes = assistant_respond()
    tes = {"refined_plan":[{"item":"move","objective":"front office"},{"item":"vision","objective":"person","hold_pair_exist":False}]}
        
    print("Final GPT Response: ASD", json.dumps(tes),"ASD")

