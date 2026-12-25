# ORBIT – Personal Knowledge Workspace

A personal knowledge workspace for conversations, memories, ideas and goals, designed to be powered by local AI.

**Live Demo:** [orbit-rust-nu.vercel.app](https://orbit-rust-nu.vercel.app/)

> **Status:** Early development. The UI is a preview with sample data; AI responses and the other sections are not connected yet.

## Screenshots

### Overview
![Overview](docs/screenshots/overview.png)

### Conversations
![Conversations](docs/screenshots/conversations.png)

### Knowledge Map (coming soon)
![Knowledge map](docs/screenshots/knowledge-map.png)

## Tech Stack

- **Frontend:** React, TypeScript, Vite, Lucide React
- **Backend:** FastAPI, PyMongo, MongoDB

## Getting Started

### Frontend
```bash
cd frontend
npm install
npm run dev
```

### Backend
Create `backend/.env`:
```
MONGODB_URI=your-mongodb-connection-string
MONGODB_DATABASE=orbit
```
Then run:
```bash
cd backend
python -m venv venv
venv\Scripts\activate    # macOS/Linux: source venv/bin/activate
pip install -r requirements.txt
python init_db.py
uvicorn main:app --reload
```

## Author
Imasha Vithana
