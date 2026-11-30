# BOLO (बोलो)

### India's Multilingual, Voice-First Government Scheme Assistant

**Speak naturally. Discover benefits. Take action.**

BOLO is a voice-first civic AI assistant designed to help people
discover relevant Central and State government welfare schemes through
natural conversations in Hindi, Hinglish, and supported Indian
languages.

Instead of navigating complex portals or filling out lengthy forms,
citizens can explain their circumstances in their own words. BOLO
gathers relevant information one question at a time, matches the profile
against its curated scheme catalogue, explains potential eligibility,
and provides practical next steps.

> **Important:** BOLO provides preliminary scheme discovery and
> guidance. It does not guarantee eligibility, sanction, or approval.
> Final decisions are made by the relevant government department.

## Table of Contents

-   [Why BOLO?](#why-bolo)
-   [Key Features](#key-features)
-   [How It Works](#how-it-works)
-   [Technology and Architecture](#technology-and-architecture)
-   [Fallback and Reliability](#fallback-and-reliability)
-   [Privacy and Safety](#privacy-and-safety)
-   [Getting Started](#getting-started)
-   [Configuration](#configuration)
-   [Project Status](#project-status)
-   [Roadmap](#roadmap)
-   [Contributing](#contributing)
-   [Disclaimer](#disclaimer)

## Why BOLO?

Government welfare information can be difficult to access because: -
Scheme information is spread across multiple Central and State
portals. - Many portals are text-heavy and use bureaucratic
terminology. - Language and typing barriers make online discovery
difficult. - Citizens may not know which schemes match their
circumstances.

BOLO aims to bridge this last-mile discovery gap with a simple
voice-first experience.

## Key Features

-   **Voice-first interaction:** Citizens can speak naturally instead of
    navigating lengthy forms.
-   **Multilingual experience:** Designed for Hindi, Hinglish, Tamil,
    Telugu, Bengali, Marathi, and other supported languages. Actual
    language availability depends on configured speech services and the
    browser.
-   **One question at a time:** Collects relevant details
    conversationally, such as state, occupation, landholding, age,
    income, and needs.
-   **Scheme discovery:** Matches citizen information against a curated
    catalogue of 29 Central and State schemes.
-   **Clear eligibility indicators:** Distinguishes **Likely Eligible**
    from **Verify Documents** rather than presenting preliminary
    matching as official approval.
-   **Actionable guidance:** Provides scheme explanations, document
    checklists, application instructions, official links, and CSC
    guidance where available.
-   **Speech and text options:** Includes browser-based speech support
    and a text input fallback.
-   **Saved schemes with consent:** Users can save recommendations after
    explicitly granting consent and manage their saved information.
-   **Privacy controls:** Includes a delete-all-data option and avoids
    requesting Aadhaar numbers or bank passwords.

## How It Works

1.  **Welcome:** The user opens BOLO and begins a voice conversation.
2.  **Understand:** BOLO gathers relevant profile details through short
    follow-up questions.
3.  **Discover:** The scheme engine checks the collected information
    against curated Central and State schemes.
4.  **Explain:** BOLO displays relevant scheme cards and explains why a
    scheme may fit.
5.  **Guide:** The user receives application steps, required documents,
    official links, and CSC guidance where available.
6.  **Save and review:** With explicit consent, the user can save
    recommendations and revisit them later.

## Technology and Architecture

  -----------------------------------------------------------------------
  Layer                               Technology / approach
  ----------------------------------- -----------------------------------
  Frontend                            React + TypeScript

  Backend                             Express

  Voice input                         Groq Whisper
                                      (`whisper-large-v3-turbo`) when
                                      configured; browser Web Speech API
                                      fallback

  Conversation AI                     Groq AI (`openai/gpt-oss-120b`)
                                      when configured

  Conversation fallback               Built-in deterministic multilingual
                                      NLU extractor and rule-based
                                      dialogue engine

  Scheme matching                     Local TypeScript eligibility rules
                                      and curated scheme data

  Voice output                        Native Web Speech Synthesis API

  Deployment                          Docker Compose
  -----------------------------------------------------------------------

### Grounded scheme matching

The scheme eligibility engine is independent of external LLM calls. The
conversation model helps with natural interaction, while eligibility
scoring and official scheme links are handled by the local scheme
engine. This separation is intended to reduce unsupported or
hallucinated scheme recommendations.

## Fallback and Reliability

BOLO is designed to retain core functionality when optional AI services
are unavailable: - If Groq speech recognition is unavailable or not
configured, browser speech and text input fallbacks can be used. - If
Groq conversational AI is unavailable, the built-in deterministic
multilingual NLU and rule-based dialogue engine can continue the core
conversation flow. - Scheme eligibility scoring and curated official
portal links do not depend on an external LLM. - Voice output uses the
device or browser's native speech synthesis.

The baseline prototype is designed to start without paid API keys.
Configuring `GROQ_API_KEY` enables the corresponding Groq-powered
capabilities.

## Privacy and Safety

-   Ask for explicit consent before saving recommendations or profile
    information.
-   Provide a way for users to delete saved data.
-   Do not ask users for Aadhaar numbers or bank passwords.
-   Clearly distinguish likely eligibility from official verification.
-   Direct users to official government sources for authoritative
    information.

Do not enter sensitive credentials or unnecessary personal information
into the application.

## Getting Started

### Prerequisites

-   Docker
-   Docker Compose (the `docker compose` command)

### Run with Docker

Clone the repository and enter its directory:

``` bash
git clone <YOUR_REPOSITORY_URL>
cd <YOUR_REPOSITORY_DIRECTORY>
```

Build and start the application:

``` bash
docker compose up --build
```

The pitch prototype is configured to launch the full-stack application
on **port 3000**.

Open:

``` text
http://localhost:3000
```

To stop the running containers, press `Ctrl+C`. If containers were
started in detached mode, use:

``` bash
docker compose down
```

> If your checkout uses a different Compose configuration or port
> mapping, follow the values in its `docker-compose.yml`.

## Configuration

The baseline prototype is designed to run without an `.env` file or
secret API keys.

To enable Groq-powered speech recognition and conversational AI,
configure:

``` env
GROQ_API_KEY=your_groq_api_key
```

Keep API keys private. Do not commit `.env` files or secrets to version
control.

The exact environment variables and optional services may vary with the
repository version. Check the project's Compose file and backend
configuration before adding additional settings.

## Project Status

The pitch deck describes the following as built and verified: -
One-command Docker setup. - React + TypeScript frontend and Express +
hybrid AI backend. - More than 4,600 lines of original code. - 29
curated Central and State schemes. - Baseline operation without paid API
keys. - Automated tests reported as passing: 7/7, covering language
detection, Hinglish extraction, scheme matching, and consent
enforcement.

These figures reflect the prototype status described in the project
pitch deck and may change as the codebase evolves.

## Roadmap

Planned future improvements described in the pitch deck: - Expand
coverage from 29 to 200+ Central and State schemes. - Integrate Bhashini
ULCA and additional voice adapters for broader language and dialect
support. - Explore self-hosted speech recognition to reduce external
service dependence. - Add offline-first PWA capabilities. - Add
printable and WhatsApp-shareable application checklists. - Expand
assisted-service workflows for CSCs, NGOs, and community organisations.

Roadmap items should not be interpreted as currently available features.

## Contributing

Contributions that improve accessibility, language support, scheme
accuracy, reliability, and usability are welcome.

When contributing scheme information: 1. Prefer official government
sources such as `.gov.in` and `.nic.in`. 2. Include the source URL and
the date it was checked. 3. Keep eligibility rules explicit and
reviewable. 4. Do not represent preliminary matching as a government
decision. 5. Add or update tests for changes to scheme matching and
consent behaviour.

For code contributions, open an issue or pull request describing the
problem, proposed change, and how it was tested.

## Disclaimer

BOLO is an informational scheme-discovery assistant and prototype.
Scheme rules, eligibility requirements, benefits, deadlines, and
application processes can change. Users should verify current details
with the relevant official government portal, department, or authorised
service centre.

BOLO does not submit applications, guarantee benefits, or replace
official government verification unless a specific integration is
implemented and clearly identified.

------------------------------------------------------------------------

**BOLO (बोलो) --- Your Voice. Your Rights. Your Benefits.**
