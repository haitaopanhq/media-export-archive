"""Copy one staged publication into the creator archive and verify its contents."""

import argparse
from datetime import date
from hashlib import sha256
import json
from pathlib import Path
import re
import shutil
import tempfile



def digest(path):
    checksum = sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            checksum.update(chunk)
    return checksum.hexdigest()


def existing_digest(path):
    if path.is_symlink() or (path.exists() and not path.is_file()):
        raise ValueError(f"目标不是普通文件 {path}")
    return digest(path) if path.exists() else None


def copy_verified(source, target, expected):
    target.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=target.parent, prefix=".media-export-", delete=False) as stream:
        temporary = Path(stream.name)
    try:
        shutil.copyfile(source, temporary)
        if digest(temporary) != expected:
            raise ValueError(f"源文件发生变化 {source}")
        if target.exists() or target.is_symlink():
            raise ValueError(f"目标在复制期间已出现 {target}")
        temporary.rename(target)
        if digest(target) != expected:
            raise ValueError(f"落盘校验失败 {target}")
    finally:
        temporary.unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--category", required=True)
    parser.add_argument("--title", required=True)
    parser.add_argument("--date", required=True, type=date.fromisoformat)
    parser.add_argument("--source", required=True, type=Path)
    parser.add_argument("--destination", type=Path, required=True)
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    category = re.sub(r'[\\/:\x00-\x1f]', "-", args.category).strip(" .-")
    title = re.sub(r'[\\/:\x00-\x1f]', "-", args.title).strip(" .-")
    if not category or not title:
        parser.error("类别和标题不可为空")
    source = args.source.resolve(strict=True)
    root = args.destination.resolve(strict=True)
    if not source.is_dir() or not root.is_dir():
        parser.error("源路径和归档根路径都必须是目录")
    folder = root / f"{category}-{title}-{args.date}"
    if source.is_relative_to(folder) or folder.is_relative_to(source):
        parser.error("源和归档目录不能互相包含")
    entries = sorted(source.rglob("*"))
    if any(path.is_symlink() for path in entries):
        parser.error("暂存目录含有符号链接")
    files = [path for path in entries if path.is_file() and path.name != ".DS_Store"]
    if not files:
        parser.error("没有可归档的文件")

    receipt = []
    for path in files:
        expected = digest(path)
        target = folder / path.relative_to(source)
        if not target.parent.resolve().is_relative_to(root):
            raise ValueError(f"目标路径越界 {target}")
        old = existing_digest(target)
        if old and old != expected:
            target = target.with_stem(f"{target.stem}-{expected[:16]}")
            old = existing_digest(target)
        if old and old != expected:
            raise ValueError(f"版本名称冲突 {target}")
        if not old and not args.dry_run:
            copy_verified(path, target, expected)
        receipt.append({
            "path": str(target), "sha256": expected,
            "status": "已有" if old else "待复制" if args.dry_run else "已校验",
        })
    print(json.dumps({"folder": str(folder), "files": receipt}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
