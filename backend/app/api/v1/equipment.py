from uuid import UUID
from typing import Annotated
from decimal import Decimal
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.database import get_db
from app.models.models import EquipmentCatalog, RoomEquipment, Room
from app.schemas.schemas import (
    EquipmentCreate, EquipmentUpdate, EquipmentResponse,
    EquipmentCategoryInfo, RoomEquipmentCreate, RoomEquipmentUpdate, RoomEquipmentResponse,
    RoomEquipmentBulkCreate, EquipmentSummary
)

router = APIRouter(prefix="/equipment", tags=["equipment"])

DbSession = Annotated[AsyncSession, Depends(get_db)]


# ============== EQUIPMENT CATALOG ==============

EQUIPMENT_CATEGORIES = [
    {"id": "lighting", "name": "Освещение", "icon": "lightbulb"},
    {"id": "sockets", "name": "Розетки", "icon": "plug"},
    {"id": "appliances", "name": "Бытовая техника", "icon": "appliance"},
    {"id": "heating", "name": "Отопление", "icon": "flame"},
    {"id": "hvac", "name": "Климат", "icon": "wind"},
    {"id": "ev_charger", "name": "Зарядка EV", "icon": "ev"},
    {"id": "water_heater", "name": "Водонагрев", "icon": "droplet"},
    {"id": "custom", "name": "Другое", "icon": "plus"},
]


@router.get("/categories", response_model=list[EquipmentCategoryInfo])
async def get_categories():
    """Get equipment categories."""
    return [EquipmentCategoryInfo(**cat) for cat in EQUIPMENT_CATEGORIES]


@router.get("", response_model=dict)
async def list_equipment(
    db: DbSession,
    category: str = Query(default=None),
    search: str = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
):
    """List equipment catalog."""
    stmt = select(EquipmentCatalog).where(EquipmentCatalog.is_active == True)

    if category:
        stmt = stmt.where(EquipmentCatalog.category == category)

    if search:
        stmt = stmt.where(EquipmentCatalog.name.ilike(f"%{search}%"))

    total = await db.scalar(
        select(func.count(EquipmentCatalog.id)).where(EquipmentCatalog.is_active == True)
    )

    stmt = stmt.order_by(EquipmentCatalog.category, EquipmentCatalog.name)
    stmt = stmt.limit(limit).offset(offset)
    result = await db.execute(stmt)
    items = result.scalars().all()

    return {
        "items": [EquipmentResponse.model_validate(e) for e in items],
        "total": total or 0
    }


@router.post("", response_model=EquipmentResponse, status_code=201)
async def create_equipment(data: EquipmentCreate, db: DbSession):
    """Create custom equipment (user-added)."""
    equipment = EquipmentCatalog(
        category=data.category,
        subcategory=data.subcategory,
        name=data.name,
        brand=data.brand,
        model=data.model,
        power_watts=data.power_watts,
        voltage_v=data.voltage_v,
        current_a=data.current_a,
        is_default=False,
        is_active=True
    )
    db.add(equipment)
    await db.commit()
    await db.refresh(equipment)
    return equipment


@router.patch("/{equipment_id}", response_model=EquipmentResponse)
async def update_equipment(equipment_id: UUID, data: EquipmentUpdate, db: DbSession):
    """Update equipment."""
    equipment = await db.get(EquipmentCatalog, equipment_id)
    if not equipment:
        raise HTTPException(status_code=404, detail="Equipment not found")

    update_data = data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(equipment, key, value)

    await db.commit()
    await db.refresh(equipment)
    return equipment


@router.delete("/{equipment_id}", status_code=204)
async def delete_equipment(equipment_id: UUID, db: DbSession):
    """Soft delete equipment."""
    equipment = await db.get(EquipmentCatalog, equipment_id)
    if not equipment:
        raise HTTPException(status_code=404, detail="Equipment not found")

    equipment.is_active = False
    await db.commit()


# ============== ROOM EQUIPMENT ==============

@router.post("/rooms/{room_id}/equipment", response_model=RoomEquipmentResponse, status_code=201)
async def add_room_equipment(room_id: UUID, data: RoomEquipmentCreate, db: DbSession):
    """Add equipment to a room."""
    room = await db.get(Room, room_id)
    if not room:
        raise HTTPException(status_code=404, detail="Room not found")

    equipment_point = RoomEquipment(
        room_id=room_id,
        equipment_id=data.equipment_id,
        equipment_name=data.equipment_name,
        equipment_power=data.equipment_power,
        quantity=data.quantity,
        notes=data.notes,
        group_name=data.group_name,
        is_three_phase=data.is_three_phase
    )
    db.add(equipment_point)
    await db.commit()
    await db.refresh(equipment_point)
    return equipment_point


@router.get("/rooms/{room_id}/equipment", response_model=dict)
async def list_room_equipment(room_id: UUID, db: DbSession):
    """List all equipment in a room."""
    room = await db.get(Room, room_id)
    if not room:
        raise HTTPException(status_code=404, detail="Room not found")

    stmt = select(RoomEquipment).where(RoomEquipment.room_id == room_id)
    result = await db.execute(stmt)
    items = result.scalars().all()

    # Calculate summary
    summary = EquipmentSummary()
    for item in items:
        power = (item.equipment_power or 0) * item.quantity
        summary.total_power += power

        # Categorize by equipment type
        if item.equipment:
            cat = item.equipment.category
            if cat == "lighting":
                summary.lighting_power += power
            elif cat == "sockets":
                summary.socket_power += power
            elif cat == "appliances":
                summary.appliance_power += power
            elif cat in ("heating", "hvac", "water_heater"):
                summary.heating_power += power

    return {
        "items": [RoomEquipmentResponse.model_validate(e) for e in items],
        "summary": summary
    }


@router.post("/rooms/{room_id}/equipment/bulk", response_model=list[RoomEquipmentResponse], status_code=201)
async def bulk_add_room_equipment(room_id: UUID, data: RoomEquipmentBulkCreate, db: DbSession):
    """Bulk add equipment to a room."""
    room = await db.get(Room, room_id)
    if not room:
        raise HTTPException(status_code=404, detail="Room not found")

    items = []
    for item_data in data.items:
        eq_point = RoomEquipment(
            room_id=room_id,
            equipment_id=item_data.get("equipment_id"),
            equipment_name=item_data.get("equipment_name"),
            equipment_power=item_data.get("equipment_power"),
            quantity=item_data.get("quantity", 1),
            notes=item_data.get("notes"),
            group_name=item_data.get("group_name")
        )
        db.add(eq_point)
        items.append(eq_point)

    await db.commit()
    for item in items:
        await db.refresh(item)

    return items


@router.patch("/room-equipment/{point_id}", response_model=RoomEquipmentResponse)
async def update_room_equipment(point_id: UUID, data: RoomEquipmentUpdate, db: DbSession):
    """Update room equipment point."""
    point = await db.get(RoomEquipment, point_id)
    if not point:
        raise HTTPException(status_code=404, detail="Equipment point not found")

    update_data = data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(point, key, value)

    await db.commit()
    await db.refresh(point)
    return point


@router.delete("/room-equipment/{point_id}", status_code=204)
async def delete_room_equipment(point_id: UUID, db: DbSession):
    """Delete room equipment point."""
    point = await db.get(RoomEquipment, point_id)
    if not point:
        raise HTTPException(status_code=404, detail="Equipment point not found")

    await db.delete(point)
    await db.commit()