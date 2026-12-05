from fastapi import FastAPI

app = FastAPI(title="Arcanus")


@app.get("/health")
def health():
    return {"status": "ok"}
