
from contextlib import asynccontextmanager
from datetime import datetime
from typing import Literal

from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from database import get_connection, init_db
from auth import get_current_user


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="TaskFlow API",
    description="Task management API with planned WSO2 authentication",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "DELETE"],
    allow_headers=["Content-Type", "Authorization"],
)


TaskStatus = Literal["pending", "in_progress", "completed"]


class TaskCreate(BaseModel):
    title: str = Field(min_length=1, max_length=150)
    description: str = Field(default="", max_length=1000)


class TaskUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=150)
    description: str | None = Field(default=None, max_length=1000)
    status: TaskStatus | None = None


class TaskResponse(BaseModel):
    id: int
    title: str
    description: str
    status: TaskStatus
    created_at: datetime


@app.get("/")
def root():
    return {"message": "TaskFlow API is running"}


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/tasks", response_model=list[TaskResponse])
def list_tasks(user_id: str = Depends(get_current_user)):
    with get_connection() as connection:
        rows = connection.execute(
            """
            SELECT id, title, description, status, created_at
            FROM tasks
            WHERE user_id = ?
            ORDER BY id DESC
            """,
            (user_id,),
        ).fetchall()

    return [dict(row) for row in rows]


@app.post("/tasks", response_model=TaskResponse, status_code=201)
def create_task(
    task: TaskCreate,
    user_id: str = Depends(get_current_user),
):
    with get_connection() as connection:
        cursor = connection.execute(
            """
            INSERT INTO tasks (user_id, title, description)
            VALUES (?, ?, ?)
            """,
            (user_id, task.title.strip(), task.description.strip()),
        )

        task_id = cursor.lastrowid

        row = connection.execute(
            """
            SELECT id, title, description, status, created_at
            FROM tasks
            WHERE id = ? AND user_id = ?
            """,
            (task_id, user_id),
        ).fetchone()

        connection.commit()

    return dict(row)


@app.patch("/tasks/{task_id}", response_model=TaskResponse)
def update_task(
    task_id: int,
    task: TaskUpdate,
    user_id: str = Depends(get_current_user),
):
    updates = task.model_dump(exclude_unset=True)

    if not updates:
        raise HTTPException(
            status_code=400,
            detail="No fields provided for update",
        )

    if "title" in updates:
        if updates["title"] is None or not updates["title"].strip():
            raise HTTPException(status_code=422, detail="Invalid title")
        updates["title"] = updates["title"].strip()

    if "description" in updates:
        if updates["description"] is None:
            raise HTTPException(status_code=422, detail="Invalid description")
        updates["description"] = updates["description"].strip()

    if "status" in updates and updates["status"] is None:
        raise HTTPException(status_code=422, detail="Invalid status")

    columns = ", ".join(f"{field} = ?" for field in updates)
    values = list(updates.values())

    with get_connection() as connection:
        existing = connection.execute(
            "SELECT id FROM tasks WHERE id = ? AND user_id = ?",
            (task_id, user_id),
        ).fetchone()

        if existing is None:
            raise HTTPException(status_code=404, detail="Task not found")

        connection.execute(
            f"UPDATE tasks SET {columns} WHERE id = ? AND user_id = ?",
            (*values, task_id, user_id),
        )

        row = connection.execute(
            """
            SELECT id, title, description, status, created_at
            FROM tasks
            WHERE id = ? AND user_id = ?
            """,
            (task_id, user_id),
        ).fetchone()

        connection.commit()

    return dict(row)


@app.delete("/tasks/{task_id}", status_code=204)
def delete_task(
    task_id: int,
    user_id: str = Depends(get_current_user),
):
    with get_connection() as connection:
        cursor = connection.execute(
            "DELETE FROM tasks WHERE id = ? AND user_id = ?",
            (task_id, user_id),
        )
        connection.commit()

    if cursor.rowcount == 0:
        raise HTTPException(status_code=404, detail="Task not found")

    return None
