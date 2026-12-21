"""Create bundled synthetic Hindi prompts with the Kokoro 82M hf_alpha voice."""
from pathlib import Path
import soundfile as sf
from kokoro_onnx import Kokoro
import onnxruntime as ort
options=ort.SessionOptions()
options.intra_op_num_threads=2
options.inter_op_num_threads=1
session=ort.InferenceSession(".kokoro/model.onnx",sess_options=options,providers=["CPUExecutionProvider"])
model=Kokoro.from_session(session,".kokoro/voices.bin")
parts={
    "clarify":"मैंने दो अलग रकम सुनीं। कृपया अपना सही बजट चुनें।",
    "verify":"कृपया सही बजट बोलकर या बटन दबाकर पुष्टि करें।",
    "confirm":"बजट, साइज़ और रंग एक बार जाँच लें। फिर अपनी पसंद का विकल्प चुनें।",
    "no_match":"इन शर्तों में कोई विकल्प नहीं मिला। मैंने कार्ट में कुछ नहीं डाला।",
    "walk_open":"पंद्रह सौ रुपये तक के रनिंग जूते, साइज़ आठ, सफ़ेद नहीं।",
    "walk_conflict":"बजट पंद्रह सौ है या पंद्रह हज़ार? सही रकम चुने बिना कार्ट नहीं बनेगी।"
}
for name,line in parts.items():
    if Path('.kokoro/'+name+'.wav').exists(): continue
    audio,rate=model.create(line,voice="hf_alpha",speed=.99,lang="hi")
    sf.write(".kokoro/"+name+".wav",audio,rate)
    print(name,round(len(audio)/rate,2),flush=True)
