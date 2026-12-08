# Build a complete local application. No projects or user data are bundled.
from pathlib import Path
from PyInstaller.utils.hooks import copy_metadata, collect_data_files
from PyInstaller.utils.hooks.tcl_tk import tcltk_info

root = Path(SPECPATH)
if not tcltk_info.available:
    raise RuntimeError("Byggmiljön saknar Tcl/Tk för programmets kontrollfönster.")
datas = [(str(root / "frontend/dist"), "frontend/dist"),
         (str(root / "backend/arv_reference.json"), "backend"),
         (str(root / "backend/asek_8_1.json"), "backend"),
         (str(root / "VERSION"), ".")]
datas += collect_data_files("tzdata")
for name in ("numpy", "scipy", "fastapi", "starlette", "uvicorn", "pydantic", "anyio", "reportlab", "openpyxl"):
    datas += copy_metadata(name)
a = Analysis([str(root / "portable_launcher.py")], pathex=[str(root)], binaries=[], datas=datas,
             hiddenimports=["uvicorn.loops.asyncio", "uvicorn.protocols.http.h11_impl", "uvicorn.lifespan.off", "reportlab.graphics.renderPDF"],
             excludes=["pytest", "httpx", "IPython", "matplotlib", "pandas"], noarchive=False)
pyz = PYZ(a.pure)
exe = EXE(pyz, a.scripts, [], exclude_binaries=True, name="Tillskottsvattenvardering",
          debug=False, strip=False, upx=False, console=False)
coll = COLLECT(exe, a.binaries, a.datas, strip=False, upx=False, name="Tillskottsvattenvardering")
