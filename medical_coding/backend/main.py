"""
CodePerfect Auditor — FastAPI Entry Point
Serves the REST API and (optionally) the React production build.
"""
import os
from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from fastapi.exceptions import RequestValidationError
from routers.audit import router as audit_router
from services.database import init_db

# Initialize SQLite database on import
init_db()

app = FastAPI(
    title="CodePerfect Auditor",
    description="Agentic AI Medical Coding Auditor — ICD-10 & CPT Code Validation",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Detailed 422 validation errors
@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request, exc):
    return JSONResponse(
        status_code=422,
        content={"detail": exc.errors(), "body": exc.body},
    )

# Mount audit API routes (prefix=/audit defined in router)
app.include_router(audit_router)

@app.get("/health")
async def health():
    return {"status": "ok", "service": "CodePerfect Auditor"}

# Serve React production build if available
DIST_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "frontend_dist"))
if os.path.isdir(DIST_DIR):
    assets_dir = os.path.join(DIST_DIR, "assets")
    if os.path.isdir(assets_dir):
        app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

    @app.get("/", include_in_schema=False)
    async def serve_index():
        return FileResponse(os.path.join(DIST_DIR, "index.html"))

    @app.get("/{full_path:path}", include_in_schema=False)
    async def serve_spa(full_path: str):
        file_path = os.path.join(DIST_DIR, full_path)
        if os.path.isfile(file_path):
            return FileResponse(file_path)
        return FileResponse(os.path.join(DIST_DIR, "index.html"))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
