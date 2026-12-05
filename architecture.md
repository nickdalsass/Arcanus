# Arcanus architecture

Two EC2 instances in one VPC. The internet gateway only reaches the public edge host; the app stack stays private.

## Machines

| Role | Subnet | Runs |
|------|--------|------|
| **Edge** | public | nginx — serves the React static build and reverse-proxies `/api` |
| **App** | private | FastAPI + MySQL + vLLM (SmolLM2-135M-Instruct) |

Browser-side PII scrubbing (regex + ONNX NER via Transformers.js) runs on the user's device, not on either EC2.

## Request flow

```
Browser
  │  HTTPS
  ▼
┌─────────────────────────────────────┐
│  EC2 (public subnet)                │
│  nginx                              │
│   • /        → static React (dist)  │
│   • /api/*   → proxy to private app │
└──────────────────┬──────────────────┘
                   │  private network only
                   ▼
┌─────────────────────────────────────┐
│  EC2 (private subnet)               │
│  FastAPI  ←── only public-facing    │
│    │         service on this host   │
│    ├── MySQL                        │
│    └── vLLM (SmolLM2)               │
└─────────────────────────────────────┘
```

1. User loads the SPA from nginx (static files on the edge host).
2. After login, the browser loads the NER model in a Web Worker and scrubs text locally.
3. Generate/save calls go to same origin `/api/...`; nginx forwards them to FastAPI on the private host.
4. FastAPI talks to MySQL and vLLM on the private network. Those ports are not exposed to the internet.

## Trust boundaries

- **Public listeners:** nginx HTTPS (and HTTP→HTTPS if used) on the edge EC2 only.
- **Security groups:** allow the world → nginx; allow nginx host → FastAPI only; deny direct access to MySQL and vLLM from outside the private host.
- **Data:** raw patient text never leaves the browser. The server stores and models only scrubbed text (placeholders). Placeholder mapping stays in browser memory.

## Local vs deploy

Local docker compose mirrors the same split: an `nginx` service (static + `/api` proxy), an `app` service (FastAPI), `mysql`, and later `vllm`. Deploy places nginx+static on the public EC2 and app+mysql+vllm on the private EC2.
