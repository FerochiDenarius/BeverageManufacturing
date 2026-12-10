# -*- mode: python ; coding: utf-8 -*-
from PyInstaller.utils.hooks import collect_submodules
from pathlib import Path

root = Path(SPECPATH)
a = Analysis(
    [str(root / 'host_entry.py')],
    pathex=[str(root)],
    binaries=[],
    datas=[(str(root / 'migrations'), 'migrations')],
    hiddenimports=collect_submodules('uvicorn') + collect_submodules('sqlalchemy.dialects.sqlite') + ['supervisor.worker'],
    hookspath=[], runtime_hooks=[], excludes=[], noarchive=False,
)
pyz = PYZ(a.pure)
exe = EXE(pyz, a.scripts, a.binaries, a.datas, [], name='runtime',
          debug=False, strip=False, upx=False, console=True)
