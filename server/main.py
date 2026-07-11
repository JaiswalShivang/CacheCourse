from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.database import connect_db, close_db, get_users_collection, get_documents_collection, is_db_connected
from app.routers import auth, documents


@asynccontextmanager
async def lifespan(app: FastAPI):
    await connect_db()
    if is_db_connected():
        users_col = get_users_collection()
        docs_col = get_documents_collection()
        try:
            await users_col.create_index("email", unique=True)
            await docs_col.create_index("user_id")
        except Exception as e:
            print(f"Failed to create database indexes: {e}")
    else:
        print("Skipping database index creation since database is not connected.")
    yield
    await close_db()


app = FastAPI(title="CacheCourse API", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(documents.router)


@app.get("/health")
async def health():
    return {"status": "ok"}
