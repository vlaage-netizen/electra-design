import uuid
from datetime import datetime
from decimal import Decimal
from typing import Optional
from sqlalchemy import (
    String, Text, Integer, Boolean, DECIMAL, TIMESTAMP,
    ForeignKey, Enum as SQLEnum, JSON, UniqueConstraint, Index
)
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.sql import func
import enum

from app.db.database import Base


# ============== ENUMS ==============

class RoomType(str, enum.Enum):
    LIVING = "living"
    BEDROOM = "bedroom"
    KITCHEN = "kitchen"
    BATHROOM = "bathroom"
    TOILET = "toilet"
    HALLWAY = "hallway"
    STUDY = "study"
    CHILDREN = "children"
    WARDROBE = "wardrobe"
    BALCONY = "balcony"
    STORAGE = "storage"
    GARAGE = "garage"
    UTILITY = "utility"
    OTHER = "other"


class EquipmentCategory(str, enum.Enum):
    LIGHTING = "lighting"
    SOCKETS = "sockets"
    APPLIANCES = "appliances"
    HEATING = "heating"
    HVAC = "hvac"
    EV_CHARGER = "ev_charger"
    WATER_HEATER = "water_heater"
    CUSTOM = "custom"


class ProtectionType(str, enum.Enum):
    CIRCUIT_BREAKER = "circuit_breaker"
    RCD = "rcd"
    RCBO = "rcbo"
    SPD = "spd"


# ============== MODELS ==============

class Project(Base):
    __tablename__ = "projects"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(TIMESTAMP, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(TIMESTAMP, server_default=func.now(), onupdate=func.now())
    extra_data: Mapped[dict] = mapped_column(JSONB, default=dict)

    # Relationships
    buildings: Mapped[list["Building"]] = relationship("Building", back_populates="project", cascade="all, delete-orphan")
    calculation_results: Mapped[list["CalculationResult"]] = relationship("CalculationResult", back_populates="project", cascade="all, delete-orphan")

    __table_args__ = (
        Index("idx_projects_created", "created_at"),
    )


class Building(Base):
    __tablename__ = "buildings"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    project_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    address: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    floors_count: Mapped[int] = mapped_column(Integer, default=1)
    created_at: Mapped[datetime] = mapped_column(TIMESTAMP, server_default=func.now())
    extra_data: Mapped[dict] = mapped_column(JSONB, default=dict)

    # Relationships
    project: Mapped["Project"] = relationship("Project", back_populates="buildings")
    floors: Mapped[list["Floor"]] = relationship("Floor", back_populates="building", cascade="all, delete-orphan")

    __table_args__ = (
        Index("idx_buildings_project", "project_id"),
    )


class Floor(Base):
    __tablename__ = "floors"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    building_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("buildings.id", ondelete="CASCADE"), nullable=False)
    floor_number: Mapped[int] = mapped_column(Integer, nullable=False)
    name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    plan_image_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    plan_image_width: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    plan_image_height: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    canvas_data: Mapped[dict] = mapped_column(JSONB, default=dict)
    created_at: Mapped[datetime] = mapped_column(TIMESTAMP, server_default=func.now())
    extra_data: Mapped[dict] = mapped_column(JSONB, default=dict)

    # Relationships
    building: Mapped["Building"] = relationship("Building", back_populates="floors")
    rooms: Mapped[list["Room"]] = relationship("Room", back_populates="floor", cascade="all, delete-orphan")

    __table_args__ = (
        Index("idx_floors_building", "building_id"),
        Index("idx_floor_image", "plan_image_url"),
    )


class Room(Base):
    __tablename__ = "rooms"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    floor_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("floors.id", ondelete="CASCADE"), nullable=False)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    room_number: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    room_type: Mapped[str] = mapped_column(String(100), nullable=True)
    area_sq_m: Mapped[Optional[Decimal]] = mapped_column(DECIMAL(10, 2), nullable=True)
    ceiling_height: Mapped[Optional[Decimal]] = mapped_column(DECIMAL(5, 2), nullable=True)
    geometry: Mapped[dict] = mapped_column(JSONB, default=dict)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(TIMESTAMP, server_default=func.now())
    extra_data: Mapped[dict] = mapped_column(JSONB, default=dict)

    # Relationships
    floor: Mapped["Floor"] = relationship("Floor", back_populates="rooms")
    equipment_points: Mapped[list["RoomEquipment"]] = relationship("RoomEquipment", back_populates="room", cascade="all, delete-orphan")

    __table_args__ = (
        Index("idx_rooms_floor", "floor_id"),
        Index("idx_rooms_number", "room_number"),
    )


class EquipmentCatalog(Base):
    __tablename__ = "equipment_catalog"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    category: Mapped[str] = mapped_column(String(100), nullable=False)
    subcategory: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    brand: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    model: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    power_watts: Mapped[Decimal] = mapped_column(DECIMAL(10, 2), nullable=False)
    voltage_v: Mapped[int] = mapped_column(Integer, default=220)
    current_a: Mapped[Optional[Decimal]] = mapped_column(DECIMAL(6, 2), nullable=True)
    is_default: Mapped[bool] = mapped_column(Boolean, default=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_by: Mapped[Optional[uuid.UUID]] = mapped_column(UUID(as_uuid=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(TIMESTAMP, server_default=func.now())
    extra_data: Mapped[dict] = mapped_column(JSONB, default=dict)

    # Relationships
    room_equipment: Mapped[list["RoomEquipment"]] = relationship("RoomEquipment", back_populates="equipment")

    __table_args__ = (
        Index("idx_equipment_category", "category"),
        Index("idx_equipment_power", "power_watts"),
        Index("idx_equipment_active", "is_active"),
    )


class RoomEquipment(Base):
    __tablename__ = "room_equipment"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    room_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("rooms.id", ondelete="CASCADE"), nullable=False)
    equipment_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUID(as_uuid=True), ForeignKey("equipment_catalog.id"), nullable=True)
    equipment_name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    equipment_power: Mapped[Optional[Decimal]] = mapped_column(DECIMAL(10, 2), nullable=True)
    quantity: Mapped[int] = mapped_column(Integer, default=1)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    group_name: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    circuit_number: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    is_three_phase: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(TIMESTAMP, server_default=func.now())

    # Relationships
    room: Mapped["Room"] = relationship("Room", back_populates="equipment_points")
    equipment: Mapped[Optional["EquipmentCatalog"]] = relationship("EquipmentCatalog", back_populates="room_equipment")

    __table_args__ = (
        Index("idx_room_equipment_room", "room_id"),
    )


class CalculationResult(Base):
    __tablename__ = "calculation_results"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    project_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False)
    calculated_at: Mapped[datetime] = mapped_column(TIMESTAMP, server_default=func.now())
    total_power_w: Mapped[Decimal] = mapped_column(DECIMAL(12, 2), default=Decimal("0"))
    total_power_kw: Mapped[Decimal] = mapped_column(DECIMAL(12, 2), default=Decimal("0"))
    power_factor: Mapped[Decimal] = mapped_column(DECIMAL(4, 3), default=Decimal("0.9"))
    apparent_power: Mapped[Decimal] = mapped_column(DECIMAL(12, 2), default=Decimal("0"))
    recommended_breaker_rating: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    voltage_v: Mapped[int] = mapped_column(Integer, default=220)
    phases: Mapped[int] = mapped_column(Integer, default=1)
    max_cable_length_m: Mapped[Decimal] = mapped_column(DECIMAL(8, 2), default=Decimal("50"))
    calculation_version: Mapped[str] = mapped_column(String(50), default="v1.0")
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    extra_data: Mapped[dict] = mapped_column(JSONB, default=dict)

    # Relationships
    project: Mapped["Project"] = relationship("Project", back_populates="calculation_results")
    cable_specs: Mapped[list["CableSpec"]] = relationship("CableSpec", back_populates="calculation", cascade="all, delete-orphan")
    protection_devices: Mapped[list["ProtectionDevice"]] = relationship("ProtectionDevice", back_populates="calculation", cascade="all, delete-orphan")
    panel_layout: Mapped[Optional["PanelLayout"]] = relationship("PanelLayout", back_populates="calculation", uselist=False, cascade="all, delete-orphan")

    __table_args__ = (
        Index("idx_calc_project", "project_id"),
    )


class CableSpec(Base):
    __tablename__ = "cable_specs"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    calculation_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("calculation_results.id", ondelete="CASCADE"), nullable=False)
    circuit_name: Mapped[str] = mapped_column(String(255), nullable=False)
    circuit_number: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    load_watts: Mapped[Decimal] = mapped_column(DECIMAL(10, 2), default=Decimal("0"))
    current_a: Mapped[Decimal] = mapped_column(DECIMAL(8, 2), default=Decimal("0"))
    cable_type: Mapped[str] = mapped_column(String(50), default="ВВГнг")
    cores: Mapped[int] = mapped_column(Integer, default=2)
    cross_section_mm2: Mapped[Decimal] = mapped_column(DECIMAL(5, 2), default=Decimal("1.5"))
    length_m: Mapped[Decimal] = mapped_column(DECIMAL(8, 2), default=Decimal("10"))
    installation_method: Mapped[str] = mapped_column(String(100), default="в стене")
    voltage_drop_percent: Mapped[Decimal] = mapped_column(DECIMAL(4, 2), default=Decimal("0"))
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    # Relationships
    calculation: Mapped["CalculationResult"] = relationship("CalculationResult", back_populates="cable_specs")


class ProtectionDevice(Base):
    __tablename__ = "protection_devices"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    calculation_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("calculation_results.id", ondelete="CASCADE"), nullable=False)
    device_type: Mapped[str] = mapped_column(String(50), nullable=False)
    rating_a: Mapped[int] = mapped_column(Integer, nullable=False)
    tripping_curve: Mapped[Optional[str]] = mapped_column(String(10), nullable=True)
    poles: Mapped[int] = mapped_column(Integer, default=1)
    breaking_capacity_ka: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    brand: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    model: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    for_circuit: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    quantity: Mapped[int] = mapped_column(Integer, default=1)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    # Relationships
    calculation: Mapped["CalculationResult"] = relationship("CalculationResult", back_populates="protection_devices")


class PanelLayout(Base):
    __tablename__ = "panel_layouts"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    calculation_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("calculation_results.id", ondelete="CASCADE"), nullable=False, unique=True)
    panel_name: Mapped[str] = mapped_column(String(255), default="Щиток квартирный")
    panel_type: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    modules_count: Mapped[int] = mapped_column(Integer, default=24)
    width_mm: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    height_mm: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    layout_json: Mapped[dict] = mapped_column(JSONB, default=list)
    is_balanced: Mapped[bool] = mapped_column(Boolean, default=False)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    # Relationships
    calculation: Mapped["CalculationResult"] = relationship("CalculationResult", back_populates="panel_layout")