# KYLIDESCOPE v1

Prototype IDE-like UI + backend demonstrating a Split-Node Inference pipeline.

Overview
- Frontend: small browser UI showing an IDE/rack-style layout and JSON pipeline editor.
- Backend: `/api/infer` endpoint which accepts `{ input, pipeline }` and runs a simulated split-node inference orchestration (control vs compute nodes) and returns output plus routing trace.

Quick start

1. Install dependencies

```bash
cd "KYLIDESCOPE_v1"
npm install
```

2. Start server (dev watch)

```bash
npm run dev
```

3. Open http://localhost:3000 in your browser and experiment with the pipeline JSON and input.

Notes
- This is a minimal prototype meant to show how a client-side IDE can define a rack/pipeline and how a backend can "factor in" a split-node orchestration. You can later replace the simulated compute nodes with real hardware or remote services.
