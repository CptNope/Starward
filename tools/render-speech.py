"""Run the Starward speech node in a local ComfyUI PromptExecutor.
Usage from repository root: python tools/render-speech.py COMFY_ROOT STAGE [actors...]
Set STARWARD_KOKORO to the directory containing model_quantized.onnx.
"""
import argparse
import asyncio
import json
from pathlib import Path
import sys
import uuid

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('core', type=Path)
parser.add_argument('stage', type=Path)
parser.add_argument('actors', nargs='*')
parser.add_argument('--only', nargs='+', help='Render specific line keys into a fresh output directory')
args = parser.parse_args()
core, stage = args.core.resolve(), args.stage.resolve()
config = json.loads(Path('tools/voices.json').read_text(encoding='utf8'))
actors = args.actors or list(config['voices'])
sys.path.insert(0, str(core))
sys.argv = [sys.argv[0], '--cpu']
stage.mkdir(exist_ok=True, parents=True)
import folder_paths
folder_paths.set_output_directory(str(stage))
folder_paths.set_input_directory(str(stage))
folder_paths.set_temp_directory(str(stage/'temp'))
folder_paths.set_user_directory(str(stage/'user'))
import nodes
import execution
import server


class Local:
    client_id = None
    last_node_id = None
    sockets_metadata = {}

    def send_sync(self, *args):
        pass

    def queue_updated(self):
        pass

    def send_progress_text(self, msg, *args, **kwargs):
        print(msg)


server.PromptServer.instance = Local()
if not asyncio.run(nodes.load_custom_node(str(core/'comfy_extras/nodes_audio.py'), module_parent='comfy_extras')):
    raise RuntimeError('ComfyUI audio output nodes unavailable')
if not asyncio.run(nodes.load_custom_node(str(Path(__file__).with_name('starward_speech').resolve()))):
    raise RuntimeError('Starward speech node failed to register')
executor = execution.PromptExecutor(Local(), cache_args={'ram':4,'ram_inactive':4,'lru':0})


def run(graph):
    pid = str(uuid.uuid4())
    ok, err, targets, failures = asyncio.run(execution.validate_prompt(pid, graph, None))
    if not ok or failures:
        raise RuntimeError((err, failures))
    executor.execute(graph, pid, {}, targets)
    if not executor.success:
        raise RuntimeError(str(executor.status_messages[-1])[:800])


def delivery(key):
    return next((name for name, keys in config['delivery'].items()
                 if key in keys or key.rstrip('0123456789') in keys), 'neutral')


for actor in actors:
    for group, entries in config['lines'].items():
        if (actor == 'computer') != (group == 'computer'):
            continue
        for key, text in entries.items():
            if args.only and key not in args.only:
                continue
            name = actor+'-'+key
            if any(stage.glob(name+'_*.flac')):
                continue
            inputs = dict(voice=config['voices'][actor], text=text, delivery=delivery(key), speed=1.)
            run({'speech': {'class_type':'StarwardSpeech', 'inputs':inputs},
                 'save': {'class_type':'SaveAudioAdvanced', 'inputs':{'audio':['speech',0], 'filename_prefix':name, 'format':'flac'}}})
            print(name, flush=True)
