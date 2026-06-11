from uuid import UUID
from typing import Annotated
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
import os
import aiofiles

from app.db.database import get_db
from app.core.config import settings
from app.models.models import Floor, Room, Building, Project
from app.schemas.schemas import (
    FloorCreate, FloorUpdate, FloorResponse, RoomCreate, RoomBulkCreate, RoomResponse
)

router = APIRouter(tags=["floors"])

DbSession = Annotated[AsyncSession, Depends(get_db)]


async def get_building_or_404(db: AsyncSession, building_id: UUID) -> Building:
    building = await db.get(Building, building_id)
    if not building:
        raise HTTPException(status_code=404, detail="Building not found")
    return building


# ============== FLOORS ==============

@router.post("/buildings/{building_id}/floors", response_model=FloorResponse, status_code=201)
async def create_floor(building_id: UUID, data: FloorCreate, db: DbSession):
    """Create a new floor."""
    await get_building_or_404(db, building_id)

    floor = Floor(
        building_id=building_id,
        floor_number=data.floor_number,
        name=data.name
    )
    db.add(floor)
    await db.commit()
    await db.refresh(floor)
    return floor


@router.get("/buildings/{building_id}/floors", response_model=list[FloorResponse])
async def list_floors(building_id: UUID, db: DbSession):
    """List all floors in a building."""
    await get_building_or_404(db, building_id)

    stmt = select(Floor).where(Floor.building_id == building_id).order_by(Floor.floor_number)
    result = await db.execute(stmt)
    floors = result.scalars().all()
    return floors


@router.get("/floors/{floor_id}", response_model=FloorResponse)
async def get_floor(floor_id: UUID, db: DbSession):
    """Get floor by ID."""
    floor = await db.get(Floor, floor_id)
    if not floor:
        raise HTTPException(status_code=404, detail="Floor not found")
    return floor


@router.patch("/floors/{floor_id}", response_model=FloorResponse)
async def update_floor(floor_id: UUID, data: FloorUpdate, db: DbSession):
    """Update floor."""
    floor = await db.get(Floor, floor_id)
    if not floor:
        raise HTTPException(status_code=404, detail="Floor not found")

    update_data = data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(floor, key, value)

    await db.commit()
    await db.refresh(floor)
    return floor


@router.post("/floors/{floor_id}/image", status_code=201)
async def upload_floor_image(floor_id: UUID, db: DbSession, file: UploadFile = File(...)):
    """Upload floor plan image."""
    floor = await db.get(Floor, floor_id)
    if not floor:
        raise HTTPException(status_code=404, detail="Floor not found")

    # Validate file type
    allowed_types = ["image/png", "image/jpeg", "image/jpg", "image/webp"]
    if file.content_type not in allowed_types:
        raise HTTPException(status_code=400, detail="Only PNG, JPEG, and WebP images are allowed")

    # Create upload directory
    upload_path = os.path.join(settings.upload_dir, "floors", str(floor_id))
    os.makedirs(upload_path, exist_ok=True)

    # Save file
    file_path = os.path.join(upload_path, file.filename)
    async with aiofiles.open(file_path, "wb") as f:
        content = await file.read()
        await f.write(content)

    # Update floor record
    floor.plan_image_url = f"/uploads/floors/{floor_id}/{file.filename}"
    await db.commit()

    return {"plan_image_url": floor.plan_image_url}


@router.put("/floors/{floor_id}/geometry", response_model=FloorResponse)
async def update_floor_geometry(floor_id: UUID, geometry: dict, db: DbSession):
    """Update floor canvas geometry."""
    floor = await db.get(Floor, floor_id)
    if not floor:
        raise HTTPException(status_code=404, detail="Floor not found")

    floor.canvas_data = geometry
    await db.commit()
    await db.refresh(floor)
    return floor


@router.get("/floors/{floor_id}/geometry")
async def get_floor_geometry(floor_id: UUID, db: DbSession):
    """Get floor canvas geometry."""
    floor = await db.get(Floor, floor_id)
    if not floor:
        raise HTTPException(status_code=404, detail="Floor not found")
    return floor.canvas_data or {}


@router.get("/floors/{floor_id}/rooms/from-geometry")
async def get_rooms_from_geometry(floor_id: UUID, db: DbSession):
    """
    Получить список помещений из геометрии плана этажа.
    Каждый полигон = помещение.
    """
    floor = await db.get(Floor, floor_id)
    if not floor:
        raise HTTPException(status_code=404, detail="Floor not found")

    geometry = floor.canvas_data or {}
    polygons = geometry.get('polygons', [])

    rooms = []
    for idx, polygon in enumerate(polygons):
        rooms.append({
            'id': polygon.get('id', f'room_{idx}'),
            'name': polygon.get('label', f'Помещение {idx + 1}'),
            'type': '',  # Тип определяется в интервью
            'index': idx,  # Порядковый номер
            'interviewRoomId': polygon.get('interviewRoomId'),
            'interviewRoomName': polygon.get('interviewRoomName'),
        })

    return {
        'floor_id': str(floor_id),
        'floor_number': floor.floor_number,
        'rooms_count': len(rooms),
        'rooms': rooms
    }


@router.delete("/floors/{floor_id}/image", status_code=204)
async def delete_floor_image(floor_id: UUID, db: DbSession):
    """Delete floor plan image."""
    floor = await db.get(Floor, floor_id)
    if not floor:
        raise HTTPException(status_code=404, detail="Floor not found")

    floor.plan_image_url = None
    floor.plan_image_width = None
    floor.plan_image_height = None
    await db.commit()


# ============== ROOMS ==============

@router.post("/floors/{floor_id}/rooms", response_model=RoomResponse, status_code=201)
async def create_room(floor_id: UUID, data: RoomCreate, db: DbSession):
    """Create a new room."""
    floor = await db.get(Floor, floor_id)
    if not floor:
        raise HTTPException(status_code=404, detail="Floor not found")

    room = Room(
        floor_id=floor_id,
        name=data.name,
        room_number=data.room_number,
        room_type=data.room_type,
        area_sq_m=data.area_sq_m,
        ceiling_height=data.ceiling_height,
        sort_order=data.sort_order
    )
    db.add(room)
    await db.commit()
    await db.refresh(room)
    return room


@router.get("/floors/{floor_id}/rooms", response_model=list[RoomResponse])
async def list_rooms(floor_id: UUID, db: DbSession):
    """List all rooms on a floor."""
    floor = await db.get(Floor, floor_id)
    if not floor:
        raise HTTPException(status_code=404, detail="Floor not found")

    stmt = select(Room).where(Room.floor_id == floor_id).order_by(Room.sort_order, Room.name)
    result = await db.execute(stmt)
    rooms = result.scalars().all()
    return rooms


@router.post("/floors/{floor_id}/rooms/bulk", response_model=list[RoomResponse], status_code=201)
async def bulk_create_rooms(floor_id: UUID, data: RoomBulkCreate, db: DbSession):
    """Bulk create rooms."""
    floor = await db.get(Floor, floor_id)
    if not floor:
        raise HTTPException(status_code=404, detail="Floor not found")

    rooms = []
    for i, room_data in enumerate(data.rooms):
        room = Room(
            floor_id=floor_id,
            name=room_data.name,
            room_number=room_data.room_number,
            room_type=room_data.room_type,
            area_sq_m=room_data.area_sq_m,
            ceiling_height=room_data.ceiling_height,
            sort_order=i
        )
        db.add(room)
        rooms.append(room)

    await db.commit()
    for room in rooms:
        await db.refresh(room)

    return rooms


@router.get("/rooms/{room_id}", response_model=RoomResponse)
async def get_room(room_id: UUID, db: DbSession):
    """Get room by ID."""
    room = await db.get(Room, room_id)
    if not room:
        raise HTTPException(status_code=404, detail="Room not found")
    return room


@router.patch("/rooms/{room_id}", response_model=RoomResponse)
async def update_room(room_id: UUID, data: RoomCreate, db: DbSession):
    """Update room."""
    room = await db.get(Room, room_id)
    if not room:
        raise HTTPException(status_code=404, detail="Room not found")

    update_data = data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(room, key, value)

    await db.commit()
    await db.refresh(room)
    return room


@router.delete("/rooms/{room_id}", status_code=204)
async def delete_room(room_id: UUID, db: DbSession):
    """Delete room."""
    room = await db.get(Room, room_id)
    if not room:
        raise HTTPException(status_code=404, detail="Room not found")

    await db.delete(room)
    await db.commit()


@router.put("/rooms/{room_id}/geometry", response_model=RoomResponse)
async def update_room_geometry(room_id: UUID, geometry: dict, db: DbSession):
    """Update room geometry (canvas data)."""
    room = await db.get(Room, room_id)
    if not room:
        raise HTTPException(status_code=404, detail="Room not found")

    room.geometry = geometry
    await db.commit()
    await db.refresh(room)
    return room


# ============== INTERVIEW ==============

@router.put("/floors/{floor_id}/interview")
async def save_interview_data(floor_id: UUID, data: dict, db: DbSession):
    """Save interview answers and calculation results for a floor."""
    floor = await db.get(Floor, floor_id)
    if not floor:
        raise HTTPException(status_code=404, detail="Floor not found")

    # Extract answers and result from request
    answers = data.get("answers", {})
    result = data.get("result", {})

    # Store in extra_data
    if floor.extra_data is None:
        floor.extra_data = {}

    floor.extra_data["interview"] = {
        "answers": answers,
        "result": result,
        "updated_at": str(datetime.now())
    }

    await db.commit()
    await db.refresh(floor)

    return {
        "status": "success",
        "floor_id": str(floor_id),
        "interview_saved": True
    }


@router.get("/floors/{floor_id}/interview")
async def get_interview_data(floor_id: UUID, db: DbSession):
    """Get interview answers and calculation results for a floor."""
    floor = await db.get(Floor, floor_id)
    if not floor:
        raise HTTPException(status_code=404, detail="Floor not found")

    interview_data = floor.extra_data.get("interview", {}) if floor.extra_data else {}

    return interview_data


@router.get("/floors/{floor_id}/project-context")
async def get_project_context_by_floor(floor_id: UUID, db: DbSession):
    """
    Получить контекст проекта по floor_id.
    Используется InterviewPage для передачи projectId в InterviewBot.
    """
    floor = await db.get(Floor, floor_id)
    if not floor:
        raise HTTPException(status_code=404, detail="Floor not found")

    building = await db.get(Building, floor.building_id)
    if not building:
        raise HTTPException(status_code=404, detail="Building not found")

    # Получаем проект
    project = await db.get(Project, building.project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    # Проверяем есть ли сохраненное интервью в проекте
    interview_data = project.extra_data.get("interview", {}) if project.extra_data else {}
    has_interview = bool(interview_data)

    # Получаем комнаты с плана этажа
    geometry = floor.canvas_data or {}
    polygons = geometry.get('polygons', [])
    rooms = []
    for idx, polygon in enumerate(polygons):
        rooms.append({
            'id': polygon.get('id', f'room_{idx}'),
            'name': polygon.get('label') or polygon.get('interviewRoomName') or f'{idx + 1}',
            'index': idx,
        })

    # Получаем property_type и info из interview данных (не property!)
    return {
        "project_id": str(project.id),
        "project_name": project.name,
        "building_id": str(building.id),
        "building_name": building.name,
        "floor_id": str(floor_id),
        "floor_number": floor.floor_number,
        "has_interview": has_interview,
        # Читаем из interview данных
        "property_type": interview_data.get("property_type"),
        "property_info": interview_data.get("info", {}),
        "has_geometry": len(rooms) > 0,
        "rooms": rooms,
    }