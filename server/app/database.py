import logging
from motor.motor_asyncio import AsyncIOMotorClient
from app.config import get_settings

logger = logging.getLogger(__name__)
_client: AsyncIOMotorClient | None = None
_is_connected = False


async def connect_db():
    global _client, _is_connected
    _is_connected = False
    settings = get_settings()
    try:
        print(f"Connecting to MongoDB (Database: {settings.db_name})...")
        _client = AsyncIOMotorClient(settings.mongodb_uri, serverSelectionTimeoutMS=5000)
        # Send a ping to confirm a successful connection
        await _client.admin.command('ping')
        print("Database connection status: CONNECTED successfully.")
        logger.info("Database connected successfully.")
        _is_connected = True
    except Exception as e:
        print(f"Database connection status: FAILED. Error: {e}")
        logger.error(f"Database connection failed: {e}")


def is_db_connected() -> bool:
    return _is_connected


async def close_db():
    global _client
    if _client:
        _client.close()
        _client = None
        print("Database connection status: CLOSED.")
        logger.info("Database connection closed.")


def get_db():
    settings = get_settings()
    return _client[settings.db_name]


def get_users_collection():
    return get_db()["users"]


def get_documents_collection():
    return get_db()["documents"]
