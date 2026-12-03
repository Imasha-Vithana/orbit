
from pymongo import ASCENDING, DESCENDING
from database import db, client


# ORBIT database collections
COLLECTIONS = [
    "users",
    "conversations",
    "messages",
    "memories",
    "ideas",
    "goals"
]


def initialize_database():

    print("\nInitializing ORBIT database...\n")

    # Get existing collections
    existing_collections = set(db.list_collection_names())

    # Create missing collections
    for collection_name in COLLECTIONS:

        if collection_name not in existing_collections:
            db.create_collection(collection_name)
            print(f"[CREATED] {collection_name}")

        else:
            print(f"[EXISTS] {collection_name}")

    # Create indexes for faster data retrieval

    db.users.create_index(
        [("email", ASCENDING)],
        unique=True,
        partialFilterExpression={
            "email": {"$type": "string"}
        }
    )

    db.conversations.create_index(
        [
            ("user_id", ASCENDING),
            ("updated_at", DESCENDING)
        ]
    )

    db.messages.create_index(
        [
            ("conversation_id", ASCENDING),
            ("created_at", ASCENDING)
        ]
    )

    db.memories.create_index(
        [
            ("user_id", ASCENDING),
            ("created_at", DESCENDING)
        ]
    )

    db.ideas.create_index(
        [
            ("user_id", ASCENDING),
            ("updated_at", DESCENDING)
        ]
    )

    db.goals.create_index(
        [
            ("user_id", ASCENDING),
            ("status", ASCENDING)
        ]
    )

    print("\nORBIT database initialized successfully!")
    print("All collections and indexes are ready.")


if __name__ == "__main__":

    try:
        initialize_database()

    except Exception as error:
        print(f"\nDatabase initialization failed: {error}")

    finally:
        client.close()
