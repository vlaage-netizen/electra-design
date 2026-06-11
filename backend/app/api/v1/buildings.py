from uuid import UUID
from typing import Annotated
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.db.database import get_db
from app.models.models import Building, Floor, Project
from app.schemas.schemas import (
    BuildingCreate, BuildingUpdate, BuildingResponse, PaginatedResponse
)

router = APIRouter(prefix="/projects/{project_id}/buildings", tags=["buildings"])

DbSession = Annotated[AsyncSession, Depends(get_db)]


async def get_project_or_404(db: AsyncSession, project_id: UUID) -> Project:
    project = await db.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    return project


@router.post("", response_model=BuildingResponse, status_code=201)
async def create_building(project_id: UUID, data: BuildingCreate, db: DbSession):
    """Create a new building in a project."""
    await get_project_or_404(db, project_id)

    building = Building(
        project_id=project_id,
        name=data.name,
        address=data.address,
        floors_count=data.floors_count
    )
    db.add(building)
    await db.commit()
    await db.refresh(building)
    return building


@router.get("", response_model=PaginatedResponse)
async def list_buildings(
    project_id: UUID,
    db: DbSession,
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
):
    """List all buildings in a project."""
    await get_project_or_404(db, project_id)

    total = await db.scalar(
        select(func.count(Building.id)).where(Building.project_id == project_id)
    )

    stmt = (
        select(Building)
        .where(Building.project_id == project_id)
        .order_by(Building.created_at.desc())
        .limit(limit)
        .offset(offset)
    )
    result = await db.execute(stmt)
    buildings = result.scalars().all()

    return PaginatedResponse(
        items=[BuildingResponse.model_validate(b) for b in buildings],
        total=total or 0,
        limit=limit,
        offset=offset,
        has_more=(offset + limit) < (total or 0)
    )


@router.get("/{building_id}", response_model=BuildingResponse)
async def get_building(building_id: UUID, db: DbSession):
    """Get building by ID."""
    building = await db.get(Building, building_id)
    if not building:
        raise HTTPException(status_code=404, detail="Building not found")
    return building


@router.patch("/{building_id}", response_model=BuildingResponse)
async def update_building(building_id: UUID, data: BuildingUpdate, db: DbSession):
    """Update building."""
    building = await db.get(Building, building_id)
    if not building:
        raise HTTPException(status_code=404, detail="Building not found")

    update_data = data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(building, key, value)

    await db.commit()
    await db.refresh(building)
    return building


@router.delete("/{building_id}", status_code=204)
async def delete_building(building_id: UUID, db: DbSession):
    """Delete building."""
    building = await db.get(Building, building_id)
    if not building:
        raise HTTPException(status_code=404, detail="Building not found")

    await db.delete(building)
    await db.commit()


@router.get("/{building_id}/floors-with-rooms")
async def get_floors_with_rooms(building_id: UUID, db: DbSession):
    """
    Получить все этажи здания с помещениями из геометрии планов.
    Для интервью - загружаем комнаты с планов этажей.
    """
    building = await db.get(Building, building_id)
    if not building:
        raise HTTPException(status_code=404, detail="Building not found")

    # Получаем все этажи здания
    stmt = select(Floor).where(Floor.building_id == building_id).order_by(Floor.floor_number)
    result = await db.execute(stmt)
    floors = result.scalars().all()

    result_data = []
    for floor in floors:
        geometry = floor.canvas_data or {}
        polygons = geometry.get('polygons', [])

        rooms = []
        for idx, polygon in enumerate(polygons):
            rooms.append({
                'id': polygon.get('id', f'room_{floor.id}_{idx}'),
                'name': polygon.get('label') or polygon.get('interviewRoomName') or f'Помещение {idx + 1}',
                'index': idx,
                'interviewRoomId': polygon.get('interviewRoomId'),
            })

        result_data.append({
            'floor_id': str(floor.id),
            'floor_number': floor.floor_number,
            'rooms_count': len(rooms),
            'rooms': rooms,
        })

    return {
        'building_id': str(building_id),
        'building_name': building.name,
        'floors_count': len(floors),
        'total_rooms': sum(len(f['rooms']) for f in result_data),
        'floors': result_data,
    }