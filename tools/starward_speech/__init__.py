"""Local ComfyUI speech node for the ONNX Community export of Kokoro 82M."""
import ctypes as ct
import json
import os
import re
import threading
from functools import lru_cache
from pathlib import Path

import numpy as np

VOICES = ['am_fenrir', 'af_heart', 'am_michael', 'af_bella', 'bf_emma']
# Pacing and stress change with the performance. The primary speaker stays fixed.
DELIVERY = {
    'neutral': (1., 0.), 'bright': (1.07, .14), 'urgent': (1.12, .18),
    'guarded': (.94, .09), 'warm': (.97, .12), 'dry': (.96, .08),
    'weary': (.90, .13), 'command': (1.03, .11),
}
lock = threading.Lock()


def model_dir():
    if 'STARWARD_KOKORO' in os.environ:
        return Path(os.environ['STARWARD_KOKORO'])
    import folder_paths
    return Path(folder_paths.models_dir)/'kokoro'


@lru_cache(maxsize=1)
def engine():
    import espeakng_loader as ng
    import onnxruntime as ort
    lib = ct.CDLL(ng.get_library_path())
    lib.espeak_Initialize.argtypes = [ct.c_int, ct.c_int, ct.c_char_p, ct.c_int]
    lib.espeak_SetVoiceByName.argtypes = [ct.c_char_p]
    lib.espeak_TextToPhonemes.argtypes = [ct.POINTER(ct.c_void_p), ct.c_int, ct.c_int]
    lib.espeak_TextToPhonemes.restype = ct.c_char_p
    if lib.espeak_Initialize(2, 0, os.fsencode(ng.get_data_path()), 0x8000) < 0:
        raise RuntimeError('Cannot initialize eSpeak NG')
    root = model_dir()
    vocab = json.loads((root/'tokenizer.json').read_text(encoding='utf8'))['model']['vocab']
    opts = ort.SessionOptions()
    opts.intra_op_num_threads = int(os.getenv('STARWARD_THREADS', '4'))
    session = ort.InferenceSession(str(root/'model_quantized.onnx'), opts, providers=['CPUExecutionProvider'])
    return lib, vocab, session


def pronunciation(lib, text, british):
    # eSpeak's language is process-wide. Serialize voice selection and conversion.
    text = text.replace('’', "'").replace('...', '…').replace('—', ',')
    # Stop initial stutters being spelled as letters.
    text = text.replace('F-fine', 'Fine').replace('I-I can', 'I… I can')
    phones = []
    with lock:
        if lib.espeak_SetVoiceByName(b'en' if british else b'en-us'):
            raise RuntimeError('English voice data unavailable')
        for part in re.split(r'([,;:.!?…])', text):
            if not part.strip():
                continue
            if part in ',;:.!?…':
                phones.append(part+' ')
                continue
            raw = ct.create_string_buffer(part.strip().encode('utf8'))
            ptr = ct.cast(raw, ct.c_void_p)
            while ptr.value:
                result = lib.espeak_TextToPhonemes(ct.byref(ptr), 1, 2)
                if result is None:
                    raise ValueError('Cannot phonemize input')
                phones.append(result.decode('utf8').strip())
    ipa = ''.join(phones).strip()
    for source, target in [('tʃ','ʧ'), ('dʒ','ʤ'), ('aɪ','I'), ('aʊ','W'), ('eɪ','A'),
                           ('oʊ','O'), ('əʊ','Q'), ('ɔɪ','Y'), ('ɚ','əɹ'), ('ɝ','ɜɹ'),
                           ('ɾ','T'), ('g','ɡ'), ('r','ɹ'), ('ʔ','t')]:
        ipa = ipa.replace(source, target)
    if not british:
        ipa = ipa.replace('ɜːɹ','ɜɹ').replace('ɜː','ɜɹ').replace('ː','')
    return ipa


@lru_cache(maxsize=8)
def embedding(name):
    if name not in VOICES:
        raise ValueError('Unknown voice')
    data = np.fromfile(model_dir()/'voices'/(name+'.bin'), dtype='<f4').reshape(510,256)
    if not np.isfinite(data).all():
        raise ValueError('Bad style vector')
    return data


def prepare(text, voice, delivery, speed):
    lib, vocab, _ = engine()
    ipa = pronunciation(lib, text, voice.startswith('b'))
    phones = ''.join(c for c in ipa if c in vocab and c!='$')
    ids = [vocab[c] for c in phones]
    if not 1 <= len(ids) <= 510:
        raise ValueError('Provide one utterance of 1 to 510 phonemes')
    pace, amount = DELIVERY[delivery]
    style = embedding(voice)[len(ids)-1].copy()
    # Only interpolate the prosody half. Preserve speaker timbre.
    if amount and voice!='bf_emma':
        bright = delivery in ('bright','urgent','warm')
        donor = ('af_heart' if bright else 'af_bella') if voice.startswith('af') else (
            'am_fenrir' if bright else 'am_michael')
        style[128:] += amount*(embedding(donor)[len(ids)-1,128:]-style[128:])
    inputs = {'input_ids':np.array([[0,*ids,0]],dtype=np.int64),
              'style':style[None], 'speed':np.array([pace*speed],dtype=np.float32)}
    return phones, inputs


def synthesize(text, voice, delivery, speed):
    _, inputs = prepare(text, voice, delivery, speed)
    wave = engine()[2].run(None, inputs)[0].reshape(-1)
    if not np.isfinite(wave).all() or np.max(np.abs(wave)) < .001:
        raise ValueError('Empty or invalid Kokoro output')
    return wave


class StarwardSpeech:
    @classmethod
    def INPUT_TYPES(cls):
        return {'required': {
            'text': ('STRING', {'multiline':True, 'default':'Welcome aboard, Captain.'}),
            'voice': (VOICES,), 'delivery': (list(DELIVERY),),
            'speed': ('FLOAT', {'default':1., 'min':.8, 'max':1.2, 'step':.01})}}

    CATEGORY = 'Starward/Audio'
    RETURN_TYPES = ('AUDIO',)
    FUNCTION = 'render'

    def render(self, text, voice, delivery, speed):
        import torch
        wave = synthesize(text, voice, delivery, speed)
        return ({'waveform':torch.from_numpy(wave).reshape(1,1,-1), 'sample_rate':24000},)


NODE_CLASS_MAPPINGS = {'StarwardSpeech':StarwardSpeech}
NODE_DISPLAY_NAME_MAPPINGS = {'StarwardSpeech':'Starward • Kokoro Speech'}
