#!/usr/bin/env python3
"""comfy3d.py: make game-ready 3D models with a local ComfyUI. Standard library only.

    python comfy3d.py check                                   # is ComfyUI up, are the models there?
    python comfy3d.py download --models-dir PATH [--only concept|3d]
    python comfy3d.py concept --prompt "..." --name ship --out concepts [--count 4] [--seed 1]
    python comfy3d.py model --image concepts/ship_1.png --name ship --out raw3d [--seed 1]
    python comfy3d.py watch --queue PATH                      # run *.job.json files dropped in a folder

Every command takes --url (default http://127.0.0.1:8188, or COMFY_URL).

concept  runs workflows/concept_moss_image_api.json (MOSS-Image): one picture of the subject,
         whole thing in frame on a plain light background, ready for image-to-3D.
model    runs workflows/trellis2_image_to_3d_api.json (TRELLIS.2, native in ComfyUI): background
         removal, shape, texture, ~60k-face GLB with a 4K baked texture. About 3-25 minutes on an
         8 GB GPU. --faces and --texture change the decimation and texture size.
watch    for assistants that can write files on the PC but can't reach ComfyUI's port. Each
         <name>.job.json holds {"cmd": "concept"|"model", ...the same options as the command line}.
         The job becomes <name>.running, then <name>.done or <name>.failed, with <name>.result.json
         (output files, log). Paths in a job are relative to the queue folder's parent and may not
         leave it.
"""
import argparse, json, os, sys, time, uuid, urllib.request, urllib.parse, urllib.error, shutil, traceback

HERE = os.path.dirname(os.path.abspath(__file__))
WF = next((d for d in (os.path.join(HERE, 'workflows'), os.path.join(HERE, '..', 'workflows')) if os.path.isdir(d)), os.path.join(HERE, 'workflows'))
DEFAULT_NEGATIVE = ('text, letters, numbers, watermark, logo, border, frame, scenery, ground, floor, cast shadow, '
                    'multiple objects, duplicate, cropped, cut off, photograph, blurry')


def _req(url, data=None, headers=None, timeout=60):
    r = urllib.request.Request(url, data=data, headers=headers or {})
    with urllib.request.urlopen(r, timeout=timeout) as f:
        return f.read()


def _json(url, payload=None):
    data = json.dumps(payload).encode() if payload is not None else None
    return json.loads(_req(url, data, {'Content-Type': 'application/json'} if data else None))


def upload(url, path):
    name = f'{uuid.uuid4().hex[:8]}_{os.path.basename(path)}'
    b = uuid.uuid4().hex
    body = (f'--{b}\r\nContent-Disposition: form-data; name="image"; filename="{name}"\r\n'
            f'Content-Type: image/png\r\n\r\n').encode() + open(path, 'rb').read() + \
           f'\r\n--{b}\r\nContent-Disposition: form-data; name="overwrite"\r\n\r\ntrue\r\n--{b}--\r\n'.encode()
    res = json.loads(_req(url + '/upload/image', body, {'Content-Type': f'multipart/form-data; boundary={b}'}))
    return res['name'] if not res.get('subfolder') else f"{res['subfolder']}/{res['name']}"


def run(url, wf, timeout=3600, log=print):
    pid = _json(url + '/prompt', {'prompt': wf, 'client_id': uuid.uuid4().hex})['prompt_id']
    log(f'queued {pid}')
    t0 = time.time()
    while time.time() - t0 < timeout:
        h = _json(f'{url}/history/{pid}')
        if pid in h:
            st = h[pid].get('status', {})
            if st.get('status_str') == 'error':
                raise RuntimeError('ComfyUI error: ' + json.dumps(st.get('messages', []))[:2000])
            return h[pid].get('outputs', {})
        time.sleep(2)
    raise TimeoutError(f'no result after {timeout}s')


def fetch_outputs(url, outputs, out_dir, name, log=print):
    """Download every file the run produced (images, GLBs) into out_dir as name_N.ext."""
    os.makedirs(out_dir, exist_ok=True)
    saved, n = [], 0
    for node in outputs.values():
        for items in node.values():
            if not isinstance(items, list):
                continue
            for it in items:
                if not isinstance(it, dict) or 'filename' not in it or it.get('type') == 'temp':
                    continue
                q = urllib.parse.urlencode({'filename': it['filename'], 'subfolder': it.get('subfolder', ''), 'type': it.get('type', 'output')})
                ext = os.path.splitext(it['filename'])[1]
                n += 1
                dst = os.path.join(out_dir, f'{name}_{n}{ext}')
                with open(dst, 'wb') as f:
                    f.write(_req(f'{url}/view?{q}', timeout=600))
                saved.append(dst); log(f'saved {dst}')
    return saved


def _wf(file):
    return json.load(open(os.path.join(WF, file)))


def _by_title(wf, title):
    for k, n in wf.items():
        if n.get('_meta', {}).get('title') == title:
            return n
    raise KeyError(title)


def cmd_concept(a, log=print):
    out = []
    for i in range(a.count):
        wf = _wf('concept_moss_image_api.json')
        _by_title(wf, 'PROMPT')['inputs']['text'] = a.prompt
        _by_title(wf, 'NEGATIVE')['inputs']['text'] = a.negative or DEFAULT_NEGATIVE
        _by_title(wf, 'SEED')['inputs']['seed'] = a.seed + i
        sz = _by_title(wf, 'SIZE_BATCH')['inputs']; sz['width'] = sz['height'] = a.size
        out += fetch_outputs(a.url, run(a.url, wf, log=log), a.out, f'{a.name}_{a.seed + i}', log)
    return out


def cmd_model(a, log=print):
    wf = _wf('trellis2_image_to_3d_api.json')
    _by_title(wf, 'INPUT_IMAGE')['inputs']['image'] = upload(a.url, a.image)
    _by_title(wf, 'SHAPE_SEED')['inputs']['seed'] = a.seed
    _by_title(wf, 'FACES')['inputs']['target_face_count'] = a.faces
    _by_title(wf, 'TEXTURE_SIZE')['inputs']['texture_size'] = a.texture
    return fetch_outputs(a.url, run(a.url, wf, timeout=a.timeout, log=log), a.out, a.name, log)


def cmd_check(a, log=print):
    try:
        stats = _json(a.url + '/system_stats')
    except Exception as e:  # noqa: BLE001
        log(f'ComfyUI is not reachable at {a.url}: {e}'); return 1
    log(f"ComfyUI {stats.get('system', {}).get('comfyui_version', '?')} at {a.url}")
    for d in stats.get('devices', []):
        log(f"  {d.get('name')}: {d.get('vram_total', 0) / 2**30:.1f} GB VRAM")
    missing = 0
    for m in json.load(open(os.path.join(WF, 'models.json'))):
        try:
            have = m['file'] in _json(f"{a.url}/models/{m['dir']}")
        except Exception:  # noqa: BLE001
            have = False
        missing += not have
        log(f"  {'ok     ' if have else 'MISSING'} {m['dir']}/{m['file']}")
    return 1 if missing else 0


def cmd_download(a, log=print):
    for m in json.load(open(os.path.join(WF, 'models.json'))):
        if a.only and m['for'] != a.only:
            continue
        dst = os.path.join(a.models_dir, m['dir'], m['file']); os.makedirs(os.path.dirname(dst), exist_ok=True)
        if os.path.exists(dst) and not os.path.exists(dst + '.part'):
            log(f'have {dst}'); continue
        part = dst + '.part'; have = os.path.getsize(part) if os.path.exists(part) else 0
        log(f"downloading {m['file']} ({m.get('gb', '?')} GB) from {m['url']}")
        r = urllib.request.Request(m['url'], headers={'Range': f'bytes={have}-'} if have else {})
        with urllib.request.urlopen(r, timeout=120) as src, open(part, 'ab' if have else 'wb') as f:
            shutil.copyfileobj(src, f, 1 << 22)
        os.replace(part, dst)
    log('all models present')


def _inside(root, p):
    full = os.path.realpath(os.path.join(root, p))
    if os.path.commonpath([full, os.path.realpath(root)]) != os.path.realpath(root):
        raise ValueError(f'path leaves the work folder: {p}')
    return full


def cmd_watch(a, log=print):
    q = os.path.realpath(a.queue); root = os.path.dirname(q); os.makedirs(q, exist_ok=True)
    log(f'watching {q} (ComfyUI {a.url}); Ctrl+C to stop')
    while True:
        jobs = sorted(f for f in os.listdir(q) if f.endswith('.job.json'))
        for f in jobs:
            name = f[:-9]; src = os.path.join(q, f); running = os.path.join(q, name + '.running')
            try:
                os.replace(src, running)
            except OSError:
                continue
            lines = []
            def jl(s):
                lines.append(str(s)); log(s)
            res = {'job': name, 'started': time.time()}
            try:
                job = json.load(open(running))
                cmd = job.get('cmd')
                ns = argparse.Namespace(url=a.url, seed=int(job.get('seed', 1)), name=str(job.get('name', name)),
                                        out=_inside(root, job.get('out', 'out')))
                if cmd == 'concept':
                    ns.prompt = str(job['prompt']); ns.negative = job.get('negative'); ns.count = int(job.get('count', 1)); ns.size = int(job.get('size', 1024))
                    res['files'] = cmd_concept(ns, jl)
                elif cmd == 'model':
                    ns.image = _inside(root, job['image']); ns.faces = int(job.get('faces', 60000)); ns.texture = int(job.get('texture', 4096)); ns.timeout = int(job.get('timeout', 3600))
                    res['files'] = cmd_model(ns, jl)
                else:
                    raise ValueError(f'unknown cmd {cmd!r} (concept or model)')
                res['ok'] = True; final = '.done'
            except Exception as e:  # noqa: BLE001
                res['ok'] = False; res['error'] = str(e); lines.append(traceback.format_exc()); final = '.failed'
            res['seconds'] = round(time.time() - res['started'], 1); res['log'] = '\n'.join(lines)
            json.dump(res, open(os.path.join(q, name + '.result.json'), 'w'), indent=1)
            os.replace(running, os.path.join(q, name + final))
        with open(os.path.join(q, '_watcher.json'), 'w') as hb:
            json.dump({'alive': time.time(), 'url': a.url, 'pid': os.getpid()}, hb)
        if a.once:
            return 0
        time.sleep(2)


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('--url', default=os.environ.get('COMFY_URL', 'http://127.0.0.1:8188'))
    s = p.add_subparsers(dest='cmd', required=True)
    s.add_parser('check')
    d = s.add_parser('download'); d.add_argument('--models-dir', required=True); d.add_argument('--only', choices=['concept', '3d'])
    c = s.add_parser('concept'); c.add_argument('--prompt', required=True); c.add_argument('--negative'); c.add_argument('--name', default='concept')
    c.add_argument('--out', default='concepts'); c.add_argument('--count', type=int, default=2); c.add_argument('--seed', type=int, default=1); c.add_argument('--size', type=int, default=1024)
    m = s.add_parser('model'); m.add_argument('--image', required=True); m.add_argument('--name', default='model'); m.add_argument('--out', default='raw3d')
    m.add_argument('--seed', type=int, default=1); m.add_argument('--faces', type=int, default=60000); m.add_argument('--texture', type=int, default=4096); m.add_argument('--timeout', type=int, default=3600)
    w = s.add_parser('watch'); w.add_argument('--queue', required=True); w.add_argument('--once', action='store_true')
    a = p.parse_args(argv)
    r = {'check': cmd_check, 'download': cmd_download, 'concept': cmd_concept, 'model': cmd_model, 'watch': cmd_watch}[a.cmd](a)
    return r if isinstance(r, int) else 0


if __name__ == '__main__':
    sys.exit(main())
