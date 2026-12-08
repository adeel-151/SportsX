from fastapi import FastAPI

app = FastAPI(title="SportX AI Service", version="1.0.0")


@app.get("/health")
def health():
    return {"service": "sportx-ai", "status": "ok"}
