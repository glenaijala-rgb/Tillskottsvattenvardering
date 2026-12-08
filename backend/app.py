from pathlib import Path
from urllib.parse import urlsplit
import os, json, sqlite3, threading, uuid, hashlib
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse, Response
from fastapi.staticfiles import StaticFiles
from starlette.middleware.trustedhost import TrustedHostMiddleware
from .catalog import BASE, ALT, CATEGORIES, EXAMPLES, blank_project, example_project
from .engine import calculate, validate, finite, InputError, VERSION
from .helpers import calculate_helper
from .storage import Store, Conflict
from .carbon import ASEK
from .benefits import allocation, distribution, DEFAULT_SHARES, DESCRIPTIONS
from .storage import dumps, now
from .project_files import export_project, import_project, validate_draft, MAX_BYTES
from .sensitivity import scenario, defaults

ROOT = Path(__file__).resolve().parent.parent
APP_VERSION = (ROOT / "VERSION").read_text(encoding="utf-8").strip()


def create_app(database=None):
    app = FastAPI(title="Tillskottsvattenvärdering", version=VERSION)
    store = Store(
        database or os.environ.get("TSV_DATABASE", ROOT / "data" / "projects.sqlite3")
    )
    app.state.store = store
    lock = threading.Lock()
    app.add_middleware(
        TrustedHostMiddleware, allowed_hosts=["127.0.0.1", "localhost", "testserver"]
    )

    @app.middleware("http")
    async def local_only(request, call_next):
        if request.method not in ("GET", "HEAD", "OPTIONS"):
            origin = request.headers.get("origin")
            if origin and (
                urlsplit(origin).netloc != request.headers.get("host")
                or urlsplit(origin).scheme != "http"
            ):
                return JSONResponse(
                    {"detail": "Endast anrop från programmets eget fönster tillåts."},
                    403,
                )
            if (
                request.headers.get("content-type", "").split(";")[0]
                != "application/json"
            ):
                return JSONResponse({"detail": "JSON krävs."}, 415)
            total = 0
            chunks = []
            async for chunk in request.stream():
                total += len(chunk)
                if total > MAX_BYTES:
                    return JSONResponse({"detail": "Filen är för stor (högst 30 MB)."}, 413)
                chunks.append(chunk)
            request._body = b"".join(chunks)
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Content-Security-Policy"] = (
            "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'self'"
        )
        return response

    @app.exception_handler(InputError)
    async def invalid(request, e):
        return JSONResponse({"detail": e.errors, "fields": e.fields}, 422)

    @app.exception_handler(KeyError)
    async def missing(request, e):
        return JSONResponse({"detail": "Projektet eller körningen finns inte."}, 404)

    @app.exception_handler(Conflict)
    async def conflict(request, e):
        return JSONResponse({"detail": str(e)}, 409)

    def draft(data):
        validate_draft(data)
        if (
            not isinstance(data, dict)
            or not isinstance(data.get("name"), str)
            or not data["name"].strip()
        ):
            raise InputError(["Ange projektnamn."], [{"path": "name", "message": "Ange projektnamn."}])
        if len(json.dumps(data)) > 2_000_000:
            raise InputError(["Projektet är för stort."])
        if (
            not isinstance(data.get("baseline"), dict)
            or not isinstance(data.get("alternatives"), list)
            or not isinstance(data.get("analysis"), dict)
        ):
            raise InputError(["Projektets struktur är ogiltig."])
        try:
            json.dumps(data, allow_nan=False)
        except ValueError:
            raise InputError(["Ogiltigt numeriskt värde."])
        return data

    @app.get("/api/health")
    def health():
        return {
            "application": "tillskottsvattenvardering",
            "version": VERSION,
            "application_version": APP_VERSION,
            "database": "SQLite",
            "instance": hashlib.sha256(str(store.path.resolve()).casefold().encode()).hexdigest()[:16],
            "method": "lokal-1",
            "excel_verified": False,
        }

    @app.get("/api/catalog")
    def catalog():
        return {
            "baseline": BASE,
            "alternative": ALT,
            "categories": CATEGORIES,
            "examples": EXAMPLES,
            "asek": ASEK,
            "actor_shares": DEFAULT_SHARES,
            "category_descriptions": DESCRIPTIONS,
        }

    @app.get("/api/template")
    def template(example: bool = False):
        return example_project() if example else blank_project()

    @app.post("/api/validate")
    def review(data: dict):
        # Reuse calculation validation without saving a revision or starting a run.
        try:
            validate(data)
        except InputError as error:
            return {"valid": False, "errors": error.errors, "fields": error.fields}
        return {"valid": True, "errors": [], "fields": []}

    @app.get("/api/projects")
    def projects():
        return store.list()

    @app.post("/api/projects")
    def create(data: dict):
        return store.create(draft(data))

    @app.get("/api/projects/{id}")
    def get(id: str):
        return store.get(id)

    @app.get("/api/projects/{id}/file")
    def project_file(id: str):
        document = export_project(store, id)
        return Response(dumps(document).encode("utf-8"), media_type="application/json", headers={
            "Content-Disposition": f'attachment; filename="Analys-v{APP_VERSION}.tsvanalys"', "Cache-Control": "no-store"})

    @app.post("/api/import")
    def import_file(body: dict):
        return import_project(store, body)

    def state_for(id):
        with store.connect() as c:
            row = c.execute("SELECT payload FROM sensitivity_states WHERE base_run_id=?", (id,)).fetchone()
        return json.loads(row[0]) if row else {}

    def read_run(id):
        r = store.run(id)
        state = state_for(id)
        if state.get("allocation"):
            r["presentation_allocation"] = state["allocation"]
        return r

    @app.get("/api/runs/{id}/sensitivity")
    def sensitivity_history(id: str):
        original = store.run(id)
        with store.connect() as c:
            entries = [{**dict(row), **json.loads(row["payload"])} for row in c.execute("SELECT * FROM sensitivity_runs WHERE base_run_id=? ORDER BY created DESC", (id,))]
        for entry in entries: entry.pop("payload", None)
        return {"entries": entries, "state": state_for(id),
                "defaults": {a["id"]: defaults(original["input"], a["id"]) for a in original["input"]["alternatives"] if a["active"]}}

    @app.put("/api/runs/{id}/sensitivity-state")
    def save_sensitivity_state(id: str, body: dict):
        original = store.run(id)
        if set(body) - {"config", "selected_id", "allocation"}:
            raise InputError(["Okända inställningar."])
        if "allocation" in body:
            try: body["allocation"] = allocation(body["allocation"])
            except ValueError as error: raise InputError([str(error)])
        if "config" in body:
            cfg = body["config"]
            if not isinstance(cfg, dict) or set(cfg) != set(defaults(original["input"], cfg.get("alternative_id"))):
                raise InputError(["Ogiltiga känslighetsinställningar."])
            if any(not finite(value) for key, value in cfg.items() if key != "alternative_id"):
                raise InputError(["Ogiltigt reglagevärde."])
        if "selected_id" in body and body["selected_id"] is not None:
            with store.connect() as c:
                if not c.execute("SELECT 1 FROM sensitivity_runs WHERE id=? AND base_run_id=?", (body["selected_id"], id)).fetchone():
                    raise InputError(["Känslighetsanalysen hör inte till grundberäkningen."])
        with store.connect() as c:
            c.execute("BEGIN IMMEDIATE")
            row = c.execute("SELECT payload FROM sensitivity_states WHERE base_run_id=?", (id,)).fetchone()
            state = {**(json.loads(row[0]) if row else {}), **body}
            c.execute("INSERT OR REPLACE INTO sensitivity_states VALUES(?,?)", (id, dumps(state)))
        return state

    @app.post("/api/runs/{id}/sensitivity")
    def calculate_sensitivity(id: str, body: dict):
        if not lock.acquire(blocking=False): raise HTTPException(409, "En beräkning pågår. Försök igen om en stund.")
        try:
            result = scenario(store.run(id), body)
            new_id, created = str(uuid.uuid4()), now()
            with store.connect() as c:
                c.execute("INSERT INTO sensitivity_runs VALUES(?,?,?,?)", (new_id, id, created, dumps(result)))
            return {"id": new_id, "base_run_id": id, "created": created, **result}
        finally:
            lock.release()

    @app.get("/api/sensitivities/{id}/export/pdf")
    def sensitivity_pdf(id: str):
        with store.connect() as c:
            row = c.execute("SELECT * FROM sensitivity_runs WHERE id=?", (id,)).fetchone()
        if not row: raise KeyError(id)
        entry = json.loads(row["payload"])
        base = read_run(row["base_run_id"])
        from .exports import pdf_report
        report = {**base, "id": id, "created": row["created"], "input": entry["input"], "result": entry["result"],
                  "sensitivity": {"base": base, "parameters": entry["parameters"], "config": entry["config"]}}
        return Response(pdf_report(report), media_type="application/pdf", headers={"Content-Disposition": f'attachment; filename="Kanslighetsanalys-v{APP_VERSION}.pdf"', "Cache-Control": "no-store"})

    @app.put("/api/projects/{id}")
    def save(id: str, body: dict):
        return store.save(id, draft(body.get("data")), body.get("revision"))

    @app.post("/api/projects/{id}/copy")
    def copy(id: str):
        data = store.get(id)["data"]
        data["name"] += " – kopia"
        return store.create(data)

    @app.post("/api/projects/{id}/archive")
    def archive(id: str, body: dict):
        store.archive(id, body.get("archived") is True)
        return {"ok": True}

    @app.post("/api/projects/{id}/calculate")
    def run(id: str, body: dict):
        if not lock.acquire(blocking=False):
            raise HTTPException(409, "En beräkning pågår. Vänta tills den är klar.")
        run_id = None
        try:
            project = store.get(id)
            if body.get("revision") != project["revision"]:
                raise Conflict("Projektet ändrades före beräkningen. Öppna det igen.")
            validate(project["data"])
            run_id = store.begin_run(id, project["revision"], VERSION)
            result = calculate(project["data"])
            store.finish_run(run_id, result)
            return store.run(run_id)
        except Exception as e:
            if run_id:
                store.finish_run(run_id, error=str(e))
            raise
        finally:
            lock.release()

    @app.get("/api/projects/{id}/runs")
    def runs(id: str):
        return store.runs(id)

    @app.get("/api/runs/{id}")
    def get_run(id: str):
        return read_run(id)

    @app.get("/api/runs/{id}/export/{format}")
    def export_run(id: str, format: str):
        if format not in ("pdf", "xlsx"):
            raise HTTPException(400, "Välj PDF eller Excel.")
        saved_run = read_run(id)
        if saved_run["status"] != "complete" or not saved_run["result"]:
            raise HTTPException(409, "Beräkna ett färdigt resultat före export.")
        from .exports import pdf_report, excel_report
        content = pdf_report(saved_run) if format == "pdf" else excel_report(saved_run)
        media = "application/pdf" if format == "pdf" else "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        return Response(content, media_type=media, headers={
            "Content-Disposition": f'attachment; filename="Tillskottsvatten-rapport-revision-{saved_run["revision"]}.{format}"',
            "Cache-Control": "no-store",
        })

    @app.post("/api/helpers/{kind}")
    def helper(kind: str, body: dict):
        return calculate_helper(kind, body.get("values", {}), body.get("settings", {}))

    @app.post("/api/backup")
    def backup():
        path = store.backup(store.path.parent.parent / "backups")
        return {"file": path.name}

    @app.get("/api/backups")
    def backups():
        return [
            p.name
            for p in sorted(
                (store.path.parent.parent / "backups").glob("*.sqlite3"), reverse=True
            )
        ]

    @app.post("/api/restore")
    def restore(body: dict):
        name = body.get("file", "")
        if (
            not isinstance(name, str)
            or Path(name).name != name
            or not name.endswith(".sqlite3")
        ):
            raise InputError(["Ogiltigt namn på säkerhetskopia."])
        path = store.path.parent.parent / "backups" / name
        if not path.is_file():
            raise HTTPException(404, "Säkerhetskopian finns inte.")
        # Import into independent projects; never replace current projects or history.
        source = sqlite3.connect(f"{path.as_uri()}?mode=ro", uri=True)
        source.row_factory = sqlite3.Row
        try:
            if source.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
                raise InputError(["Säkerhetskopian är skadad."])
            backup_version = source.execute("PRAGMA user_version").fetchone()[0]
            if backup_version not in (1, 2):
                raise InputError(["Fel databasversion."])
            rows = source.execute("SELECT * FROM projects").fetchall()
            # Preflight every snapshot before mutation, then import everything transactionally.
            for row in source.execute("SELECT payload FROM project_revisions"):
                draft(json.loads(row["payload"]))
            import uuid

            with store.connect() as dest:
                for row in rows:
                    id = str(uuid.uuid4())
                    run_map = {}
                    dest.execute(
                        "INSERT INTO projects VALUES(?,?,?,?,?,?)",
                        (
                            id,
                            row["name"] + " – återställd",
                            row["area"],
                            row["updated"],
                            row["archived"],
                            row["revision"] + 1,
                        ),
                    )
                    for rev in source.execute(
                        "SELECT * FROM project_revisions WHERE project_id=?",
                        (row["id"],),
                    ):
                        dest.execute(
                            "INSERT INTO project_revisions VALUES(?,?,?,?,?)",
                            (
                                id,
                                rev["revision"],
                                rev["created"],
                                rev["schema_version"],
                                rev["payload"],
                            ),
                        )
                    latest = json.loads(
                        source.execute(
                            "SELECT payload FROM project_revisions WHERE project_id=? AND revision=?",
                            (row["id"], row["revision"]),
                        ).fetchone()["payload"]
                    )
                    latest["name"] += " – återställd"
                    dest.execute(
                        "INSERT INTO project_revisions VALUES(?,?,?,?,?)",
                        (
                            id,
                            row["revision"] + 1,
                            row["updated"],
                            1,
                            json.dumps(latest, ensure_ascii=False),
                        ),
                    )
                    for run in source.execute(
                        "SELECT * FROM calculation_runs WHERE project_id=?",
                        (row["id"],),
                    ):
                        mapped_run = str(uuid.uuid4())
                        run_map[run["id"]] = mapped_run
                        dest.execute(
                            "INSERT INTO calculation_runs VALUES(?,?,?,?,?,?,?,?)",
                            (
                                mapped_run,
                                id,
                                run["revision"],
                                run["created"],
                                run["status"],
                                run["engine_version"],
                                run["result"],
                                run["error"],
                            ),
                        )
                    if backup_version == 2:
                        scenario_map = {}
                        for old_run, new_run in run_map.items():
                            for s in source.execute("SELECT * FROM sensitivity_runs WHERE base_run_id=?", (old_run,)):
                                new_scenario = str(uuid.uuid4())
                                scenario_map[s["id"]] = new_scenario
                                dest.execute("INSERT INTO sensitivity_runs VALUES(?,?,?,?)", (new_scenario, new_run, s["created"], s["payload"]))
                            state = source.execute("SELECT payload FROM sensitivity_states WHERE base_run_id=?", (old_run,)).fetchone()
                            if state:
                                value = json.loads(state[0])
                                if value.get("selected_id") in scenario_map: value["selected_id"] = scenario_map[value["selected_id"]]
                                dest.execute("INSERT INTO sensitivity_states VALUES(?,?)", (new_run, dumps(value)))
                        metadata = source.execute("SELECT payload FROM file_metadata WHERE project_id=?", (row["id"],)).fetchone()
                        if metadata: dest.execute("INSERT INTO file_metadata VALUES(?,?)", (id, metadata[0]))
            return {"restored": len(rows)}
        except sqlite3.DatabaseError:
            raise InputError(["Filen är inte en giltig säkerhetskopia för programmet."])
        finally:
            source.close()

    dist = ROOT / "frontend" / "dist"
    if dist.exists():
        app.mount("/assets", StaticFiles(directory=dist / "assets"), name="assets")

        @app.get("/")
        def index():
            return FileResponse(dist / "index.html")

    return app
