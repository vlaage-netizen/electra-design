from uuid import UUID
from typing import Annotated
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.database import get_db
from app.models.models import Project, Building, Floor
from app.schemas.schemas import (
    ProjectCreate, ProjectUpdate, ProjectResponse, ProjectListItem, PaginatedResponse,
    ProjectInterviewUpdate, ProjectInterviewResponse, PropertyTypeUpdate, InterviewRoomData
)

router = APIRouter(prefix="/projects", tags=["projects"])

DbSession = Annotated[AsyncSession, Depends(get_db)]


@router.post("", response_model=ProjectResponse, status_code=201)
async def create_project(data: ProjectCreate, db: DbSession):
    """Create a new project."""
    project = Project(name=data.name, description=data.description)
    db.add(project)
    await db.commit()
    await db.refresh(project)
    return project


@router.get("", response_model=PaginatedResponse)
async def list_projects(
    db: DbSession,
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
):
    """List all projects."""
    total = await db.scalar(select(func.count(Project.id)))

    stmt = select(Project).order_by(Project.created_at.desc()).limit(limit).offset(offset)
    result = await db.execute(stmt)
    projects = result.scalars().all()

    # Get buildings count for each project
    items = []
    for p in projects:
        buildings_count = await db.scalar(
            select(func.count(Building.id)).where(Building.project_id == p.id)
        )
        has_interview = bool(p.extra_data.get("interview"))
        items.append(ProjectListItem(
            id=p.id,
            name=p.name,
            description=p.description,
            buildings_count=buildings_count or 0,
            created_at=p.created_at,
            has_interview=has_interview
        ))

    return PaginatedResponse(
        items=items,
        total=total or 0,
        limit=limit,
        offset=offset,
        has_more=(offset + limit) < (total or 0)
    )


@router.get("/{project_id}", response_model=ProjectResponse)
async def get_project(project_id: UUID, db: DbSession):
    """Get project by ID."""
    project = await db.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    has_interview = bool(project.extra_data.get("interview"))
    # Get property info from extra_data
    property_data = project.extra_data.get("property", {}) if project.extra_data else {}
    return ProjectResponse(
        id=project.id,
        name=project.name,
        description=project.description,
        created_at=project.created_at,
        updated_at=project.updated_at,
        has_interview=has_interview,
        property_type=property_data.get("property_type"),
        property_info=property_data.get("info", {})
    )


@router.patch("/{project_id}", response_model=ProjectResponse)
async def update_project(project_id: UUID, data: ProjectUpdate, db: DbSession):
    """Update project."""
    project = await db.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    update_data = data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(project, key, value)

    await db.commit()
    await db.refresh(project)
    has_interview = bool(project.extra_data.get("interview"))
    property_data = project.extra_data.get("property", {}) if project.extra_data else {}
    return ProjectResponse(
        id=project.id,
        name=project.name,
        description=project.description,
        created_at=project.created_at,
        updated_at=project.updated_at,
        has_interview=has_interview,
        property_type=property_data.get("property_type"),
        property_info=property_data.get("info", {})
    )


@router.delete("/{project_id}", status_code=204)
async def delete_project(project_id: UUID, db: DbSession):
    """Delete project and all related data."""
    project = await db.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    await db.delete(project)
    await db.commit()


# ============== PROPERTY TYPE ENDPOINT ==============

@router.put("/{project_id}/property-type", response_model=ProjectResponse)
async def save_property_type(project_id: UUID, data: PropertyTypeUpdate, db: DbSession):
    """
    Сохранить тип недвижимости и характеристики объекта.
    Первый шаг - выполняется ДО рисования плана этажа.
    """
    project = await db.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    # Сохраняем в отдельную секцию extra_data
    current_extra = dict(project.extra_data) if project.extra_data else {}
    current_extra["property"] = {
        "property_type": data.property_type,
        "info": data.info,
    }
    project.extra_data = current_extra

    await db.commit()
    await db.refresh(project)
    has_interview = bool(project.extra_data.get("interview"))

    return ProjectResponse(
        id=project.id,
        name=project.name,
        description=project.description,
        created_at=project.created_at,
        updated_at=project.updated_at,
        has_interview=has_interview,
        property_type=data.property_type,
        property_info=data.info
    )


# ============== INTERVIEW ENDPOINTS ==============

@router.get("/{project_id}/interview", response_model=ProjectInterviewResponse)
async def get_project_interview(project_id: UUID, db: DbSession):
    """Get interview data for a project."""
    import logging
    logger = logging.getLogger(__name__)

    project = await db.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    interview_data = project.extra_data.get("interview", {})
    has_interview = bool(interview_data)

    # Поддержка старого формата: floors -> rooms
    rooms_data = interview_data.get("rooms", []) if interview_data else []
    if not rooms_data and interview_data.get("floors"):
        # Конвертируем из старого формата floors в rooms
        rooms_data = []
        for floor_data in interview_data["floors"]:
            if isinstance(floor_data, dict) and "rooms" in floor_data:
                rooms_data.extend(floor_data["rooms"])

    logger.info(f"[GET_INTERVIEW] Returning {len(rooms_data)} rooms")

    response = ProjectInterviewResponse(
        property_type=interview_data.get("property_type"),
        info=interview_data.get("info", {}),
        rooms=rooms_data,
        global_equipment=interview_data.get("global_equipment", {}),
        result=interview_data.get("result"),
        has_interview=has_interview
    )

    logger.info(f"[GET_INTERVIEW] Response rooms field: {response.rooms}")
    return response


@router.put("/{project_id}/interview", response_model=ProjectInterviewResponse)
async def save_project_interview(project_id: UUID, data: ProjectInterviewUpdate, db: DbSession):
    """Save interview data for a project."""
    import logging
    logger = logging.getLogger(__name__)
    logger.warning(f"[SAVE_INTERVIEW] project_id={project_id}, rooms count={len(data.rooms) if data.rooms else 0}")

    project = await db.get(Project, project_id)
    if not project:
        logger.warning(f"[SAVE_INTERVIEW] Project not found: {project_id}")
        raise HTTPException(status_code=404, detail="Project not found")

    # Обрабатываем данные: поддерживаем оба формата (rooms или floors)
    # floors: [{name: "...", rooms: [{id, name, type, answers}]}] - старый формат
    # rooms: [{id, name, type, answers}] - новый формат

    if data.rooms and len(data.rooms) > 0:
        # Новый формат: rooms - плоский список
        rooms_data = [r.model_dump() for r in data.rooms]
    else:
        # Старый формат: floors - нужно извлечь rooms
        # floors может быть передан как dict (pydantic issue) или как list
        rooms_data = []

    logger.warning(f"[SAVE_INTERVIEW] Saving {len(rooms_data)} rooms")

    # Save interview data to extra_data
    interview_data = {
        "property_type": data.property_type,
        "info": data.info,
        "rooms": rooms_data,  # Плоский список помещений
        "global_equipment": data.global_equipment,
        "result": data.result.model_dump() if data.result else None
    }

    # Merge with existing extra_data
    current_extra = dict(project.extra_data) if project.extra_data else {}
    current_extra["interview"] = interview_data
    project.extra_data = current_extra

    await db.commit()
    await db.refresh(project)

    # Создаём response с обработанными данными
    response_rooms = [InterviewRoomData(**r) for r in rooms_data] if rooms_data else []
    logger.warning(f"[SAVE_INTERVIEW] Response rooms: {len(response_rooms)}")

    return ProjectInterviewResponse(
        property_type=data.property_type,
        info=data.info,
        rooms=response_rooms,
        global_equipment=data.global_equipment,
        result=data.result,
        has_interview=True
    )


@router.get("/{project_id}/interview-context")
async def get_interview_context(project_id: UUID, db: DbSession):
    """
    Получить контекст для интервью: помещения с планов этажей.
    Используется при старте интервью чтобы знать структуру объекта.
    """
    project = await db.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    # Получаем здания проекта
    stmt = select(Building).where(Building.project_id == project_id).order_by(Building.created_at)
    result = await db.execute(stmt)
    buildings = result.scalars().all()

    all_rooms = []  # Все помещения проекта
    floors_data = []  # Этажи для дома (многоэтажного)

    for building in buildings:
        # Получаем этажи здания
        floors_stmt = select(Floor).where(Floor.building_id == building.id).order_by(Floor.floor_number)
        floors_result = await db.execute(floors_stmt)
        floors = floors_result.scalars().all()

        for floor in floors:
            geometry = floor.canvas_data or {}
            polygons = geometry.get('polygons', [])

            floor_rooms = []
            for idx, polygon in enumerate(polygons):
                room_data = {
                    'id': polygon.get('id', f'room_{idx}'),
                    'name': polygon.get('label') or polygon.get('interviewRoomName') or f'Помещение {idx + 1}',
                    'floor_id': str(floor.id),
                    'floor_number': floor.floor_number,
                    'building_id': str(building.id),
                }
                all_rooms.append(room_data)
                floor_rooms.append(room_data)

            floors_data.append({
                'floor_id': str(floor.id),
                'floor_number': floor.floor_number,
                'rooms_count': len(floor_rooms),
                'rooms': floor_rooms,
            })

    # Get interview data from extra_data (saved under "interview" key)
    interview_data = project.extra_data.get("interview", {}) if project.extra_data else {}

    return {
        'project_id': str(project_id),
        'project_name': project.name,
        'property_type': interview_data.get("property_type"),
        'property_info': interview_data.get("info", {}),
        'total_rooms': len(all_rooms),
        'total_floors': len(floors_data),
        'rooms': all_rooms,
        'floors': floors_data,
        'has_geometry': len(all_rooms) > 0,
    }