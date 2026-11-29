#!/usr/bin/env python3
"""Gera latest.json para o updater do Tauri a partir do build NSIS assinado.

Uso: python3 scripts/make-latest-json.py "Notas da versão"
Lê a versão de src-tauri/tauri.conf.json e a assinatura do arquivo .exe.sig.
"""
import json, sys, pathlib, datetime

root = pathlib.Path(__file__).resolve().parent.parent
version = json.loads((root / "src-tauri/tauri.conf.json").read_text())["version"]
nsis = root / "src-tauri/target/x86_64-pc-windows-msvc/release/bundle/nsis"
exe = nsis / f"ACAMP_{version}_x64-setup.exe"
sig = pathlib.Path(str(exe) + ".sig")
if not exe.exists() or not sig.exists():
    sys.exit(f"Faltam {exe.name} ou {sig.name} em {nsis}")
url = f"https://github.com/daniloxn/Acamp-app/releases/download/v{version}/{exe.name}"
out = {"version": version, "notes": sys.argv[1] if len(sys.argv) > 1 else "",
       "pub_date": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
       "platforms": {"windows-x86_64": {"signature": sig.read_text().strip(), "url": url}}}
(nsis / "latest.json").write_text(json.dumps(out, indent=2, ensure_ascii=False))
print(f"Gerado {nsis / 'latest.json'}")
