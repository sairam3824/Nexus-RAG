"""add knowledge bases"""

from __future__ import annotations

import uuid

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "20250402_0002"
down_revision = "20250402_0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "knowledge_bases",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_knowledge_bases_user_id", "knowledge_bases", ["user_id"])

    op.add_column("documents", sa.Column("knowledge_base_id", postgresql.UUID(as_uuid=True), nullable=True))
    op.add_column("conversations", sa.Column("knowledge_base_id", postgresql.UUID(as_uuid=True), nullable=True))
    op.create_index("ix_documents_knowledge_base_id", "documents", ["knowledge_base_id"])
    op.create_index("ix_conversations_knowledge_base_id", "conversations", ["knowledge_base_id"])
    op.create_foreign_key(
        "fk_documents_knowledge_base_id", "documents", "knowledge_bases", ["knowledge_base_id"], ["id"], ondelete="CASCADE"
    )
    op.create_foreign_key(
        "fk_conversations_knowledge_base_id",
        "conversations",
        "knowledge_bases",
        ["knowledge_base_id"],
        ["id"],
        ondelete="CASCADE",
    )

    bind = op.get_bind()
    users = bind.execute(sa.text("SELECT id FROM users")).fetchall()
    for row in users:
        kb_id = uuid.uuid4()
        bind.execute(
            sa.text(
                """
                INSERT INTO knowledge_bases (id, user_id, name, description, created_at, updated_at)
                VALUES (:id, :user_id, :name, :description, now(), now())
                """
            ),
            {
                "id": kb_id,
                "user_id": row.id,
                "name": "Imported Library",
                "description": "Backfilled knowledge base for existing uploads and chats.",
            },
        )
        bind.execute(sa.text("UPDATE documents SET knowledge_base_id = :kb_id WHERE user_id = :user_id"), {"kb_id": kb_id, "user_id": row.id})
        bind.execute(
            sa.text("UPDATE conversations SET knowledge_base_id = :kb_id WHERE user_id = :user_id"),
            {"kb_id": kb_id, "user_id": row.id},
        )

    op.alter_column("documents", "knowledge_base_id", nullable=False)
    op.alter_column("conversations", "knowledge_base_id", nullable=False)


def downgrade() -> None:
    op.drop_constraint("fk_conversations_knowledge_base_id", "conversations", type_="foreignkey")
    op.drop_constraint("fk_documents_knowledge_base_id", "documents", type_="foreignkey")
    op.drop_index("ix_conversations_knowledge_base_id", table_name="conversations")
    op.drop_index("ix_documents_knowledge_base_id", table_name="documents")
    op.drop_column("conversations", "knowledge_base_id")
    op.drop_column("documents", "knowledge_base_id")
    op.drop_index("ix_knowledge_bases_user_id", table_name="knowledge_bases")
    op.drop_table("knowledge_bases")
