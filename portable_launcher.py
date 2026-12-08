"""Standalone Windows application with persistent data next to the executable."""
import hashlib
import json
import os
from pathlib import Path
import socket
import sys
import threading
import time
import urllib.request
import webbrowser

import uvicorn
from backend.app import create_app

ROOT = Path(__file__).resolve().parent
PROGRAM_DIR = Path(sys.executable).parent if getattr(sys, "frozen", False) else ROOT
VERSION = (ROOT / "VERSION").read_text().strip()
DATABASE = Path(os.environ.get("TSV_DATABASE", PROGRAM_DIR / "data" / "projects.sqlite3")).resolve()
PORT = int(os.environ.get("TSV_PORT", "8774"))
URL = f"http://127.0.0.1:{PORT}"
IDENTITY = hashlib.sha256(str(DATABASE).casefold().encode()).hexdigest()[:16]


def health():
    try:
        with urllib.request.urlopen(URL + "/api/health", timeout=1) as r:
            return json.load(r)
    except Exception:
        return {}


def main():
    DATABASE.parent.mkdir(parents=True, exist_ok=True)
    # Windowed executables have no stdout/stderr. Keep a readable local log.
    if sys.stdout is None or sys.stderr is None:
        log = (DATABASE.parent / "server.log").open("a", encoding="utf-8", buffering=1)
        sys.stdout = sys.stderr = log
    found = health()
    if found.get("application_version") == VERSION and found.get("instance") == IDENTITY:
        if "--no-browser" not in sys.argv: webbrowser.open(URL)
        return
    sock = socket.socket()
    try:
        # Reserve the exact loopback port before creating/opening any database.
        sock.bind(("127.0.0.1", PORT))
        sock.listen(128)
    except OSError:
        sock.close()
        raise RuntimeError(f"Port {PORT} används redan. Stäng den andra programversionens kontrollfönster och starta igen.")
    app = create_app(DATABASE)
    config = uvicorn.Config(app, host="127.0.0.1", port=PORT, log_config=None, access_log=False, lifespan="off")
    server = uvicorn.Server(config)
    if "--headless" in sys.argv:
        try: server.run(sockets=[sock])
        finally: sock.close()
        return
    import tkinter as tk
    from tkinter import messagebox, ttk
    root = tk.Tk()
    root.title(f"Tillskottsvattenvärdering {VERSION}")
    root.geometry("620x300")
    root.minsize(560, 280)
    frame = ttk.Frame(root, padding=24)
    frame.pack(fill="both", expand=True)
    ttk.Label(frame, text=f"Tillskottsvattenvärdering {VERSION}", font=("Segoe UI", 17, "bold")).pack(anchor="w")
    status = tk.StringVar(value="Startar programmet…")
    ttk.Label(frame, textvariable=status, font=("Segoe UI", 11), wraplength=560).pack(anchor="w", pady=(16, 10))
    ttk.Label(frame, text="Projekt sparas lokalt i:\n" + str(DATABASE), wraplength=560).pack(anchor="w")
    ttk.Label(frame, text="Spara en analysfil i webbläsaren för en flyttbar kopia.\nLåt detta fönster vara öppet medan du arbetar.", wraplength=560).pack(anchor="w", pady=12)
    buttons = ttk.Frame(frame)
    buttons.pack(anchor="w", pady=8)
    open_button = ttk.Button(buttons, text="Öppna programmet", command=lambda: webbrowser.open(URL), state="disabled")
    open_button.pack(side="left", padx=(0, 10))
    ttk.Button(buttons, text="Visa datamappen", command=lambda: os.startfile(DATABASE.parent)).pack(side="left", padx=(0, 10))
    closing = False
    def close():
        nonlocal closing
        if closing: return
        if not messagebox.askokcancel("Avsluta programmet?", "Spara ditt arbete i webbläsaren först.\n\nSparade projekt och analyser finns kvar nästa gång.\n\nVill du avsluta nu?", parent=root): return
        closing = True
        server.should_exit = True
        status.set("Avslutar när pågående beräkning är klar…")
        def finish():
            if worker.is_alive(): root.after(100, finish)
            else: root.destroy()
        finish()
    ttk.Button(buttons, text="Avsluta", command=close).pack(side="left")
    root.protocol("WM_DELETE_WINDOW", close)
    worker = threading.Thread(target=lambda: server.run(sockets=[sock]), daemon=True)
    worker.start()
    started = time.monotonic()
    def ready():
        if server.started:
            status.set("Programmet körs lokalt. Öppna det i webbläsaren.")
            open_button.configure(state="normal")
            if "--no-browser" not in sys.argv: webbrowser.open(URL)
        elif not worker.is_alive() or time.monotonic() - started > 60:
            status.set("Programmet kunde inte starta. Se server.log i datamappen.")
        else: root.after(150, ready)
    root.after(150, ready)
    try: root.mainloop()
    finally: server.should_exit = True; sock.close()


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        if "--headless" in sys.argv: raise
        import tkinter as tk
        from tkinter import messagebox
        root = tk.Tk(); root.withdraw()
        messagebox.showerror("Kunde inte starta", str(error), parent=root)
        root.destroy()
        sys.exit(1)
