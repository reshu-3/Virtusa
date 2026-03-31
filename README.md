# CodePerfect Auditor — Agentic AI Medical Coding Auditor

CodePerfect Auditor is a full-stack, AI-powered system designed to analyze clinical documentation and validate medical billing codes (ICD-10-CM and CPT). By comparing codes submitted by human coders against an AI-generated baseline, it automatically flags discrepancies, identifies missed revenue opportunities, and ensures compliance with clinical documentation.

## Features

- **Clinical Note Processing**: Parse and understand complex medical documentation, extracting relevant diagnoses and procedures.
- **AI-Driven Coding**: Automatically suggest correct ICD-10 and CPT codes based on clinical evidence.
- **Auditor Agent**: Compares human-submitted codes to AI-generated codes to detect:
  - **MISSING**: Codes that should have been billed (e.g., missed comorbidities).
  - **UPCODED**: Codes submitted at a higher specificity/severity than documented.
  - **INCORRECT**: Wrong codes submitted entirely.
  - **EXTRA**: Codes lacking clinical validation.
- **Revenue & Compliance Impact**: Automatically estimates the financial and compliance impact of identified coding discrepancies.
- **Optical Character Recognition (OCR)**: Ability to extract text from scanned medical records and PDFs using PyTorch and EasyOCR.
- **Modern Tech Stack**: Fast and responsive backend powered by FastAPI, with a clean and modern React/Vite frontend using Tailwind CSS v4.

## Project Structure

This is a monorepo setup containing both the frontend and backend applications.

```
medical_coding/
├── backend/                  # Python FastAPI application
│   ├── agents/               # AI logic and prompts (Auditor, Clinical Reader, etc.)
│   ├── routers/              # API endpoints
│   ├── services/             # External service clients (Database, LLM API)
│   ├── main.py               # Main application entry point
│   ├── requirements.txt      # Python dependencies
│   └── .env                  # Backend environment variables
│
├── frontend/                 # React frontend application
│   ├── src/                  # React components and application logic
│   ├── package.json          # Node dependencies (managed by Bun)
│   ├── tailwind.css          # Tailwind CSS configurations
│   └── vite.config.ts        # Vite build configurations
```

## Tech Stack

### Backend
- **Framework**: FastAPI, Python 3.10+
- **Database**: SQLite (built-in)
- **AI Integration**: OpenRouter API (LLM Routing)
- **Document Processing**: EasyOCR, PyMuPDF, OpenCV, PyTorch

### Frontend
- **Framework**: React 19, Vite
- **Styling**: Tailwind CSS v4, Radix UI, Lucide React
- **Package Manager**: Bun
- **Authentication/Backend-as-a-Service**: Firebase SDK

## Setup Instructions

### 1. Backend Setup

Navigate to the `backend/` directory:
```bash
cd backend
```

Create a virtual environment and install the dependencies:
```bash
python -m venv venv
source venv/bin/activate  # On Windows use: venv\Scripts\activate
pip install -r requirements.txt
```

Set up your environment variables. Create a `.env` file in the `backend/` directory with the following variables:
```env
OPENROUTER_API_KEY=your_openrouter_api_key_here
```

Run the backend server:
```bash
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```
*The API will be available at `http://localhost:8000`*

### 2. Frontend Setup

Navigate to the `frontend/` directory:
```bash
cd frontend
```

Install dependencies using Bun (or npm/yarn if preferred):
```bash
bun install
```

Set up the Firebase and environment configuration by creating a `.env.development` or `.env` file:
```env
VITE_FIREBASE_API_KEY=your_firebase_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project_id
```

Run the development server:
```bash
bun run dev
```
*The frontend will be accessible at `http://localhost:5173`*

## How It Works

1. **Ingestion**: A clinical note is uploaded via the frontend (with optional OCR processing for PDFs/Images).
2. **Analysis**: The `ClinicalReader` agent extracts entities, and the model determines the correct ICD/CPT codes.
3. **Auditing**: The `Auditor` agent takes the human's proposed codes and the AI's generated codes, finds discrepancies, and directly quotes the clinical note as evidence.
4. **Reporting**: The final audit payload is displayed on the frontend, breaking down overall accuracy, revenue impact, and actionable discrepancies.
