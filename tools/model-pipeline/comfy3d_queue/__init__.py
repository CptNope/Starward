"""comfy3d_queue: runs comfy3d.py's folder queue inside ComfyUI, so an assistant that can write
files on this PC (but can't reach ComfyUI's port) can make 3D models without a terminal.

Install: copy this whole folder into the custom_nodes folder your ComfyUI actually loads (on
ComfyUI Desktop: ...\\ComfyUI-Installs\\ComfyUI\\ComfyUI\\custom_nodes) and restart ComfyUI.

Queue folder: <ComfyUI user folder>/comfy3d/queue (Documents\\ComfyUI\\comfy3d\\queue on ComfyUI
Desktop), or COMFY3D_QUEUE. Drop <name>.job.json files there:
    {"cmd": "concept", "prompt": "...", "name": "ship", "out": "concepts", "count": 2}
    {"cmd": "model", "image": "concepts/ship_1_1.png", "name": "ship", "out": "raw3d"}
Paths are relative to the comfy3d folder. Results: <name>.done / .failed and <name>.result.json.
It adds no nodes and runs nothing but the two commands above.
"""
import os, threading, time, argparse

NODE_CLASS_MAPPINGS, NODE_DISPLAY_NAME_MAPPINGS = {}, {}


def _start():
    if any(t.name == 'comfy3d_queue' and t.is_alive() for t in threading.enumerate()):
        return  # already running (module imported twice)
    try:
        import folder_paths
        from comfy.cli_args import args as cli
        from . import comfy3d
    except Exception as e:  # noqa: BLE001
        print(f'[comfy3d_queue] not started: {e}'); return
    queue = os.environ.get('COMFY3D_QUEUE') or os.path.join(folder_paths.base_path, 'comfy3d', 'queue')
    host = cli.listen if cli.listen not in ('0.0.0.0', '::', None, '') else '127.0.0.1'
    url = f'http://{host.split(",")[0]}:{cli.port}'

    def loop():
        time.sleep(8)  # let the server come up
        while True:
            try:
                comfy3d.cmd_watch(argparse.Namespace(url=url, queue=queue, once=False), log=lambda s: print(f'[comfy3d_queue] {s}'))
            except Exception as e:  # noqa: BLE001
                print(f'[comfy3d_queue] watcher stopped ({e}); restarting in 10 s'); time.sleep(10)
    threading.Thread(target=loop, name='comfy3d_queue', daemon=True).start()
    print(f'[comfy3d_queue] watching {queue}')


_start()
