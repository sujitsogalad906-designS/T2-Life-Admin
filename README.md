
\# T2 Life Admin



\### AI-Powered Personal Life Administration Platform



T2 Life Admin is an AI-powered personal productivity and life administration platform designed to help users organize everyday responsibilities, manage important documents, track bills and renewals, and automate routine administrative tasks from one place.



The application combines a modern React interface with a Flask backend, PostgreSQL database, cloud document storage, and AI-powered assistance.



\## Features



\- \*\*Dashboard:\*\* Centralized overview of personal administrative activities.

\- \*\*Task Management:\*\* Create, organize, prioritize, and track tasks.

\- \*\*Bill Management:\*\* Record bills, payment dates, categories, and recurring payments.

\- \*\*Renewal Tracking:\*\* Monitor subscriptions, services, renewal dates, and reminders.

\- \*\*Document Management:\*\* Upload, store, view, and extract information from documents.

\- \*\*Approval Management:\*\* Review and manage pending administrative actions.

\- \*\*AI Assistant:\*\* AI-powered assistance for administrative tasks.

\- \*\*AI Planner:\*\* Support for planning and organizing activities.

\- \*\*Activity Tracking:\*\* Maintain a record of application activities.

\- \*\*Authentication:\*\* User registration, login, and protected API endpoints.



\## Technology Stack



| Component | Technology |

|---|---|

| Frontend | React 19, TypeScript |

| Build Tool | Vite |

| Styling | Tailwind CSS |

| UI Animation | Framer Motion |

| Icons | Lucide React |

| Backend | Python, Flask |

| Database | PostgreSQL |

| ORM | Flask-SQLAlchemy |

| Database Migrations | Flask-Migrate |

| Authentication | Flask-JWT-Extended |

| AI Integration | Google Gemini |

| Document Processing | PyMuPDF, Tesseract OCR, Pillow |

| Cloud Database | Supabase |

| Document Storage | Supabase Storage |

| Backend Hosting | Render |

| Frontend Hosting | Vercel |



\## Project Structure



```text

T2-Life-Admin/

│

├── backend/

│   ├── app/

│   │   ├── models/

│   │   ├── routes/

│   │   ├── services/

│   │   ├── config.py

│   │   ├── extensions.py

│   │   └── \_\_init\_\_.py

│   │

│   ├── migrations/

│   ├── uploads/

│   ├── requirements.txt

│   ├── Dockerfile

│   └── run.py

│

├── frontend/

│   ├── src/

│   │   ├── components/

│   │   ├── pages/

│   │   ├── services/

│   │   └── ...

│   │

│   ├── public/

│   ├── package.json

│   └── vercel.json

│

├── render.yaml

├── .gitignore

└── README.md

```



\## Getting Started



\### Prerequisites



Install the following:



\- Python 3.13

\- Node.js and npm

\- Git

\- Supabase account

\- Google Gemini API key (for AI features)



\### 1. Clone the Repository



```bash

git clone YOUR\_GITHUB\_REPOSITORY\_URL

cd T2-Life-Admin

```



\### 2. Backend Setup



```bash

cd backend



python -m venv .venv

```



Activate the virtual environment.



Windows PowerShell:



```powershell

.\\.venv\\Scripts\\Activate.ps1

```



Install dependencies:



```bash

pip install -r requirements.txt

```



Create a `.env` file inside the backend directory.



Configure the following environment variables:



```env

APP\_ENV=development



SECRET\_KEY=your\_secret\_key

JWT\_SECRET\_KEY=your\_jwt\_secret



DATABASE\_URL=your\_database\_url



GEMINI\_API\_KEY=your\_gemini\_api\_key



FRONTEND\_URL=http://localhost:5173



SUPABASE\_URL=your\_supabase\_project\_url

SUPABASE\_SERVICE\_ROLE\_KEY=your\_service\_role\_key

SUPABASE\_BUCKET=life-admin-documents

```



Start the backend:



```bash

python run.py

```



Backend default address:



`http://127.0.0.1:5000`



Health endpoint:



`http://127.0.0.1:5000/api/health`



\### 3. Frontend Setup



Open another terminal:



```bash

cd frontend

npm install

```



Create a `.env.local` file inside the frontend directory:



```env

VITE\_API\_URL=http://127.0.0.1:5000

```



Start the frontend:



```bash

npm run dev

```



Frontend default address:



`http://localhost:5173`



\## Database and Storage



The application uses Supabase PostgreSQL for persistent database storage and Supabase Storage for uploaded documents.



The backend communicates with Supabase using server-side credentials.



Never expose the Supabase service-role key in frontend code or commit it to GitHub.



\## Deployment Architecture



The project is configured for the following deployment architecture:



\- \*\*Frontend:\*\* Vercel

\- \*\*Backend:\*\* Render using Docker

\- \*\*Database:\*\* Supabase PostgreSQL

\- \*\*Document Storage:\*\* Supabase Storage



Required production environment variables must be configured through the respective hosting dashboards.



The free hosting tiers may have usage limitations, including backend inactivity sleep and database or storage quotas.



\## Security



\- JWT-based authentication.

\- Protected backend API endpoints.

\- User-associated records.

\- Server-side handling of sensitive credentials.

\- Private cloud document storage.

\- Environment variables excluded from version control.



Never commit `.env` files, database files, backups, uploaded documents, or secret API keys.



\## Production Build



Frontend:



```bash

cd frontend

npm run build

```



Backend syntax verification:



```bash

python -m compileall -q app

```



\## Project Status



\- React frontend and Flask backend implemented.

\- Authentication and protected routes implemented.

\- Supabase PostgreSQL connected.

\- 107 existing database records migrated and verified.

\- Three existing documents migrated to Supabase Storage.

\- Backend production configuration prepared.

\- Frontend production build verified.

\- Deployment configuration prepared for Render and Vercel.



\## License



This project is developed as a software project. Licensing and reuse terms can be specified by the project owner.



=======
# T2-Life-Admin
# T2 Life Admin

### AI-Powered Personal Life Administration Platform

T2 Life Admin is an AI-powered personal productivity and life administration platform designed to help users organize everyday responsibilities, manage important documents, track bills and renewals, and automate routine administrative tasks from one place.

The application combines a modern React interface with a Flask backend, PostgreSQL database, cloud document storage, and AI-powered assistance.

## Features

- **Dashboard:** Centralized overview of personal administrative activities.
- **Task Management:** Create, organize, prioritize, and track tasks.
- **Bill Management:** Record bills, payment dates, categories, and recurring payments.
- **Renewal Tracking:** Monitor subscriptions, services, renewal dates, and reminders.
- **Document Management:** Upload, store, view, and extract information from documents.
- **Approval Management:** Review and manage pending administrative actions.
- **AI Assistant:** AI-powered assistance for administrative tasks.
- **AI Planner:** Support for planning and organizing activities.
- **Activity Tracking:** Maintain a record of application activities.
- **Authentication:** User registration, login, and protected API endpoints.

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React 19, TypeScript |
| Build Tool | Vite |
| Styling | Tailwind CSS |
| UI Animation | Framer Motion |
| Icons | Lucide React |
| Backend | Python, Flask |
| Database | PostgreSQL |
| ORM | Flask-SQLAlchemy |
| Database Migrations | Flask-Migrate |
| Authentication | Flask-JWT-Extended |
| AI Integration | Google Gemini |
| Document Processing | PyMuPDF, Tesseract OCR, Pillow |
| Cloud Database | Supabase |
| Document Storage | Supabase Storage |
| Backend Hosting | Render |
| Frontend Hosting | Vercel |

## Project Structure

```text
T2-Life-Admin/
│
├── backend/
│   ├── app/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── config.py
│   │   ├── extensions.py
│   │   └── __init__.py
│   │
│   ├── migrations/
│   ├── uploads/
│   ├── requirements.txt
│   ├── Dockerfile
│   └── run.py
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── services/
│   │   └── ...
│   │
│   ├── public/
│   ├── package.json
│   └── vercel.json
│
├── render.yaml
├── .gitignore
└── README.md
```

## Getting Started

### Prerequisites

Install the following:

- Python 3.13
- Node.js and npm
- Git
- Supabase account
- Google Gemini API key (for AI features)

### 1. Clone the Repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd T2-Life-Admin
```

### 2. Backend Setup

```bash
cd backend

python -m venv .venv
```

Activate the virtual environment.

Windows PowerShell:

```powershell
.\.venv\Scripts\Activate.ps1
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Create a `.env` file inside the backend directory.

Configure the following environment variables:

```env
APP_ENV=development

SECRET_KEY=your_secret_key
JWT_SECRET_KEY=your_jwt_secret

DATABASE_URL=your_database_url

GEMINI_API_KEY=your_gemini_api_key

FRONTEND_URL=http://localhost:5173

SUPABASE_URL=your_supabase_project_url
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
SUPABASE_BUCKET=life-admin-documents
```

Start the backend:

```bash
python run.py
```

Backend default address:

`http://127.0.0.1:5000`

Health endpoint:

`http://127.0.0.1:5000/api/health`

### 3. Frontend Setup

Open another terminal:

```bash
cd frontend
npm install
```

Create a `.env.local` file inside the frontend directory:

```env
VITE_API_URL=http://127.0.0.1:5000
```

Start the frontend:

```bash
npm run dev
```

Frontend default address:

`http://localhost:5173`

## Database and Storage

The application uses Supabase PostgreSQL for persistent database storage and Supabase Storage for uploaded documents.

The backend communicates with Supabase using server-side credentials.

Never expose the Supabase service-role key in frontend code or commit it to GitHub.

## Deployment Architecture

The project is configured for the following deployment architecture:

- **Frontend:** Vercel
- **Backend:** Render using Docker
- **Database:** Supabase PostgreSQL
- **Document Storage:** Supabase Storage

Required production environment variables must be configured through the respective hosting dashboards.

The free hosting tiers may have usage limitations, including backend inactivity sleep and database or storage quotas.

## Security

- JWT-based authentication.
- Protected backend API endpoints.
- User-associated records.
- Server-side handling of sensitive credentials.
- Private cloud document storage.
- Environment variables excluded from version control.

Never commit `.env` files, database files, backups, uploaded documents, or secret API keys.

## Production Build

Frontend:

```bash
cd frontend
npm run build
```

Backend syntax verification:

```bash
python -m compileall -q app
```

## Project Status

- React frontend and Flask backend implemented.
- Authentication and protected routes implemented.
- Supabase PostgreSQL connected.
- 107 existing database records migrated and verified.
- Three existing documents migrated to Supabase Storage.
- Backend production configuration prepared.
- Frontend production build verified.
- Deployment configuration prepared for Render and Vercel.

## License

This project is developed as a software project. Licensing and reuse terms can be specified by the project owner.
>>>>>>> origin/main
