"""Install Starward's pinned Kokoro files in a chosen ComfyUI models directory."""
import argparse
import hashlib
from pathlib import Path
import shutil
from tempfile import TemporaryDirectory
from urllib.request import urlopen

REMOTE = 'https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main/'
HASHES = {
    "onnx/model_quantized.onnx": "fbae9257e1e05ffc727e951ef9b9c98418e6d79f1c9b6b13bd59f5c9028a1478",
    "tokenizer.json": "77a02c8e164413299b4b4c403b14f8e0e1c1b727db4d46a09d6327b861060a34",
    "voices/af_bella.bin": "f69d836209b78eb8c66e75e3cda491e26ea838a3674257e9d4e5703cbaf55c8b",
    "voices/af_heart.bin": "d583ccff3cdca2f7fae535cb998ac07e9fcb90f09737b9a41fa2734ec44a8f0b",
    "voices/am_fenrir.bin": "c27989f741f7ee34d273a39d8a595cc0837d35f5ced9a29b7cc162614616df43",
    "voices/am_michael.bin": "1d1f21dd8da39c30705cd4c75d039d265e9bc4a2a93ed09bc9e1b1225eb95ba1",
    "voices/bf_emma.bin": "669fe0647f9dd04fcab92f1439a40eeb4c8b4ab1f82e4996fe3d918ce4a63b73"
}


def verify(path, expected):
    with path.open('rb') as stream:
        if hashlib.file_digest(stream, 'sha256').hexdigest() != expected:
            raise ValueError(f'Unexpected SHA-256 for {path}')


def install(root, source):
    for name, digest in HASHES.items():
        target = root / name.removeprefix('onnx/')
        if target.exists():
            verify(target, digest)
            continue
        target.parent.mkdir(parents=True, exist_ok=True)
        with TemporaryDirectory(dir=target.parent) as folder:
            path = Path(folder)/target.name
            if source:
                shutil.copyfile(source/target.name, path)
            else:
                with urlopen(REMOTE+name, timeout=180) as response, path.open('wb') as stream:
                    shutil.copyfileobj(response, stream)
            verify(path, digest)
            path.rename(target)
    print(f'Verified Kokoro and five English voices in {root}')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('model_dir', type=Path, help='Destination, usually ComfyUI/models/kokoro')
    parser.add_argument('--from-dir', type=Path, help='Use files from a local Downloads folder')
    args = parser.parse_args()
    install(args.model_dir, args.from_dir)
