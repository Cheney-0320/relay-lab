"""Validate the release in a clean interpreter, then zip only known public files."""
from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
import subprocess
import sys

ROOT=Path(__file__).resolve().parents[1]
FILES=""".gitattributes .gitignore README.md run.py run.bat
data/shifts.csv docs/.nojekyll docs/index.html
media/demo.mp4 media/preview.png
src/agents.py src/evolution.py src/scenarios.py
web/app.js web/frame.html web/model.js web/qr.js web/scene.js web/ui.css
tests/test_agents.py tests/web.cjs tools/verify.wl tools/export.py""".split()

def main():
    for name in FILES:
        f=ROOT/name
        if not f.is_file() or f.is_symlink() or f.resolve()!=f:
            raise SystemExit("Missing file or unexpected link: "+name)
    for cmd in (["-m","unittest","discover","-s","tests"],["run.py","--check"]):
        subprocess.run([sys.executable,"-B","-S",*cmd],cwd=ROOT,check=True)
    out=ROOT/'out/RelayLab-GitHub.zip'
    with ZipFile(out,"w",ZIP_DEFLATED,compresslevel=7) as z:
        for rel in FILES:
            z.write(ROOT/rel,"relay-lab/"+rel)
    with ZipFile(out) as z:
        if z.testzip() is not None or len(z.namelist())!=len(FILES):
            raise SystemExit("Archive integrity error")
    print("OK |",len(FILES),"files |",out)
if __name__=="__main__":
    main()
