# Arcanus

This project was inspired by some work I saw done this summer involving scrubbing sensitive health data. The way we did this was by sending the images directly to an (Anthropic) model which scrubbed patient data out of the images. I thought I would attempt a different approach at a smaller scale by utilizing a local model running in the client's *browser* to scrape *sensitive* (obviously mock) data from a plain text file. 

This is a prototype of what is possible for simpler tasks to avoid this extra step of API billing and utilize the client's compute. The main ideas will be the same, just one level of abstraction below what it would look like in practice.

## problem

A healthcare worker at a small clinic who has to explain paperwork (discharge instructions or a visit summary) to a patient who is not going to read three pages of medical language.

The easy way to simplify a document is to paste it into a third-party AI tool, but that means handing said third party the patient's sensitive information. Most small clinics don't have a good answer for that, so the document just goes unexplained (or poorly brushed over).

Solution: The identifying details are found and replaced with placeholders in the browser (client-side), the user checks the result, and only the scrubbed text is sent to the server (which hosts what would be equivalent to our "inference model"). This will just be a small language model on a private server which will rewrite it into sections a patient can use. The placeholders are swapped back on the user's own device.

## example

The user pastes this (Mock Data):

```
Nicholas Dalsass, DOB 10/20/2005, MRN 123123. Discharged 12/05/26.
Take tylenol 650 mg once daily. Follow up with Dr. Chen in two weeks.
Return to the ED for chest pain or shortness of breath.
```

The browser scrubs it and the user sees the highlighted spans, fixes anything missed, and clicks Generate. The server sends the scrubbed text to vLLM, which returns a sheet with headings (meds, follow-up, etc.), finally, the browser puts the real values back, the user reads it over, and saves it.

## cloud resources

EC2 instance: Runs the app, database, and vLLM together. The model would run on whatever laptop the user has, and there would be no shared accounts.
Private network / security groups: Keeps the database and vLLM off the public internet. Prevents public from querying the model or the data directly.
Database volume: Saved results survive restarts preventing results from vanishing with the process, or living on one person's machine.
vLLM server: Serves the HuggingFaceTB / SmolLM2-135M-Instruct model for our mock "inference" work, which will just be condensing the patient diagnosis or form.

## architecture

```
 Browser (user's device)
 ┌───────────────────────────────┐
 │ React app                     │
 │  - regex + scrubber mode      │   raw text never leaves here
 │  - review screen              │
 └──────────────┬────────────────┘
                │ HTTPS POST with the scrubbed text only
                ▼
 ┌──────────────────────────────────────────────┐
 │ EC2's in a VPC (docker compose)              │
 │                                              │
 │  app  (FastAPI) <-- the only public service  │
 │   │  auth, sessions, ownership checks        │
 │   ├──► mySQL db    (private network)         │
 │   └──► vllm  (private network)               │
 │         SmolLM2-135M-Instruct                │
 └──────────────────────────────────────────────┘
```

## stack

Backend: Python, FastAPI, SQLAlchemy, argon2 for password hashing
Frontend: React + TypeScript (Vite), built and served as static files by FastAPI
Database: MySQL
Model: `HuggingFaceTB/SmolLM2-135M-Instruct` served with vLLM
Browser scrubber: regex rules plus a small NER model

## browser-side model

The identifier scrubber runs in the browser: `OpenMed/OpenMed-PII-ClinicalE5-Small-33M-v1-onnx-android` (ONNX, 33M parameters) via Transformers.js, as a token classifier, with a regex layer alongside it. The server-side model is separate `HuggingFaceTB/SmolLM2-135M-Instruct` on vLLM and only ever sees scrubbed text.

Weights download once per browser and stay in the browser cache; later visits load from cache (no download) but still will take a few seconds to start in memory. A fresh download happens on a new device or browser, after clearing site data, in a private window, or if the browser evicts the cache (hard refsh).

The model will load in a Web Worker right after login (users must complete auth to use service) so it is ready when the user pastes text. The Scrub button stays disabled until then, and a clear message shows if the browser cannot run it.

Scrubbing cost lands on the user's device, not the EC2 instance, so it does not compete with vLLM for memory. trade-off --> slower first visit and no scrubber on devices that cannot run it.

## setup

### configure

Set up .env and fill in your own values. Nothing secret is committed.

### start dockerized services 

```
docker compose up -d --build
```

The first start downloads the model weights, so give it a few minutes. I will use a large enough instance so we can avoid setting up swaps, lest we hit our cap.

### create an admin account for my dev work

```
docker compose exec app python -m app.create_admin
```

### Use it

1. Sign in as the admin and create a regular user.
2. In a separate browser session, sign in as that user.
3. Paste or drop a `.txt` file, review the redactions, generate, save.
4. Sign out and back in to see the saved result.

There is no self-registration. Only the admin can create or delete accounts, and the server enforces that.

### shut it down

```
docker compose down            # stops containers, keeps data volume
docker compose down -v         # stop and also delete db volume
```
## design decision

**scrubbing happens in the browser, not on the server.**

The server only ever receives placeholders, so a database leak or a compromised log file does not expose the original identifiers. The cost is that the server cannot verify that a client actually scrubbed anything. A modified client could send raw text, so the scrubber protects honest users and is not an access-control boundary. As a second layer the server rejects input that matches obvious SSN or phone patterns. I'll have to think more about this.

**If many requests arrived at once:** I'll likely just have vLLM limit throughput first, since it's CPU-bound on a small instance and handles one batch of generation at a time while the app and database wait.

## limitations

A 135M-parameter model is small. It follows a fixed format reasonably well but can drop or invent details, so the output is a draft that a person has to read before relying on it.
Regex and NER miss things, especially unusual names and loosely formatted dates. That is why there is a review step.
Where the placeholder mapping is kept (browser only, so it does not follow the user to another device) is a deliberate trade-off. **TODO:** adjust if you did it differently.

