"""PathLab R0: health check only."""

from fastapi import FastAPI

app = FastAPI(
    title="PathLab",
    docs_url=None,
    redoc_url=None,
    openapi_url=None,
)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
