from __future__ import annotations

from sqlalchemy import select

from app.core.security import get_password_hash
from app.db.session import SessionLocal
from app.models.entities import User


def main() -> None:
    db = SessionLocal()
    try:
        existing = db.scalar(select(User).where(User.email == "demo@example.com"))
        if existing:
            print("Demo user already exists: demo@example.com / DemoPass123")
            return
        user = User(name="Demo User", email="demo@example.com", password_hash=get_password_hash("DemoPass123"))
        db.add(user)
        db.commit()
        print("Created demo user: demo@example.com / DemoPass123")
    finally:
        db.close()


if __name__ == "__main__":
    main()
