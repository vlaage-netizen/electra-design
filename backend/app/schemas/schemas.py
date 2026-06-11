from datetime import datetime
from decimal import Decimal
from typing import Optional
from uuid import UUID
from pydantic import BaseModel, ConfigDict, Field


# ============== PROJECT SCHEMAS ==============

class ProjectBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = None


class ProjectCreate(ProjectBase):
    pass


class ProjectUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=255)
    description: Optional[str] = None


class ProjectResponse(ProjectBase):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    created_at: datetime
    updated_at: datetime
    has_interview: bool = False  # computed field
    property_type: Optional[str] = None
    property_info: dict = {}


class ProjectListItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    description: Optional[str]
    buildings_count: int = 0
    created_at: datetime
    has_interview: bool = False


# ============== BUILDING SCHEMAS ==============

class BuildingBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    address: Optional[str] = Field(None, max_length=500)
    floors_count: int = Field(default=1, ge=1)


class BuildingCreate(BuildingBase):
    pass


class BuildingUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=255)
    address: Optional[str] = None
    floors_count: Optional[int] = Field(None, ge=1)


class BuildingResponse(BuildingBase):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    project_id: UUID
    created_at: datetime


# ============== FLOOR SCHEMAS ==============

class FloorBase(BaseModel):
    floor_number: int
    name: Optional[str] = None


class FloorCreate(FloorBase):
    pass


class FloorUpdate(BaseModel):
    floor_number: Optional[int] = None
    name: Optional[str] = None


class FloorResponse(FloorBase):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    building_id: UUID
    plan_image_url: Optional[str] = None
    plan_image_width: Optional[int] = None
    plan_image_height: Optional[int] = None
    canvas_data: dict = {}
    created_at: datetime


class FloorWithRooms(FloorResponse):
    rooms: list["RoomResponse"] = []


# ============== ROOM SCHEMAS ==============

class RoomBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    room_number: Optional[str] = Field(None, max_length=50)
    room_type: Optional[str] = None
    area_sq_m: Optional[Decimal] = Field(None, ge=0)
    ceiling_height: Optional[Decimal] = Field(None, ge=0)
    sort_order: int = 0


class RoomCreate(RoomBase):
    pass


class RoomBulkCreate(BaseModel):
    rooms: list[RoomBase]


class RoomUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=255)
    room_number: Optional[str] = None
    room_type: Optional[str] = None
    area_sq_m: Optional[Decimal] = Field(None, ge=0)
    ceiling_height: Optional[Decimal] = Field(None, ge=0)
    sort_order: Optional[int] = None


class RoomGeometryUpdate(BaseModel):
    polygons: list[dict] = []
    labels: list[dict] = []
    canvasSettings: dict = {}


class RoomResponse(RoomBase):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    floor_id: UUID
    geometry: dict = {}
    created_at: datetime


class RoomWithEquipment(RoomResponse):
    equipment_points: list["RoomEquipmentResponse"] = []


# ============== EQUIPMENT CATALOG SCHEMAS ==============

class EquipmentBase(BaseModel):
    category: str
    subcategory: Optional[str] = None
    name: str = Field(..., min_length=1, max_length=255)
    brand: Optional[str] = None
    model: Optional[str] = None
    power_watts: Decimal = Field(..., ge=0)
    voltage_v: int = 220
    current_a: Optional[Decimal] = None
    notes: Optional[str] = None


class EquipmentCreate(EquipmentBase):
    pass


class EquipmentUpdate(BaseModel):
    category: Optional[str] = None
    subcategory: Optional[str] = None
    name: Optional[str] = Field(None, min_length=1, max_length=255)
    brand: Optional[str] = None
    model: Optional[str] = None
    power_watts: Optional[Decimal] = Field(None, ge=0)
    voltage_v: Optional[int] = None
    current_a: Optional[Decimal] = None
    notes: Optional[str] = None


class EquipmentResponse(EquipmentBase):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    is_default: bool
    is_active: bool
    created_at: datetime


class EquipmentCategoryInfo(BaseModel):
    id: str
    name: str
    icon: str


# ============== ROOM EQUIPMENT SCHEMAS ==============

class RoomEquipmentBase(BaseModel):
    quantity: int = Field(default=1, ge=1)
    group_name: Optional[str] = None
    notes: Optional[str] = None
    is_three_phase: bool = False


class RoomEquipmentCreate(RoomEquipmentBase):
    equipment_id: Optional[UUID] = None
    equipment_name: Optional[str] = None
    equipment_power: Optional[Decimal] = None


class RoomEquipmentUpdate(BaseModel):
    quantity: Optional[int] = Field(None, ge=1)
    group_name: Optional[str] = None
    notes: Optional[str] = None
    is_three_phase: Optional[bool] = None


class RoomEquipmentBulkCreate(BaseModel):
    items: list[dict]


class RoomEquipmentResponse(RoomEquipmentBase):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    room_id: UUID
    equipment_id: Optional[UUID] = None
    equipment_name: Optional[str] = None
    equipment_power: Optional[Decimal] = None
    created_at: datetime


class EquipmentSummary(BaseModel):
    total_power: Decimal = Decimal("0")
    lighting_power: Decimal = Decimal("0")
    socket_power: Decimal = Decimal("0")
    appliance_power: Decimal = Decimal("0")
    heating_power: Decimal = Decimal("0")


# ============== CALCULATION SCHEMAS ==============

class CalculateRequest(BaseModel):
    voltage_v: int = Field(default=220)
    phases: int = Field(default=1, ge=1, le=3)
    max_cable_length_m: Decimal = Field(default=Decimal("50"), ge=0)
    power_factor: Decimal = Field(default=Decimal("0.9"), ge=0.5, le=1.0)


class CalculationResultBase(BaseModel):
    voltage_v: int = 220
    phases: int = 1
    power_factor: Decimal = Decimal("0.9")
    max_cable_length_m: Decimal = Decimal("50")


class CalculationResultResponse(CalculationResultBase):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    project_id: UUID
    calculated_at: datetime
    total_power_w: Decimal
    total_power_kw: Decimal
    apparent_power: Decimal
    recommended_breaker_rating: Optional[int] = None


class CableSpecResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    circuit_name: str
    circuit_number: Optional[int] = None
    load_watts: Decimal
    current_a: Decimal
    cable_type: str
    cores: int
    cross_section_mm2: Decimal
    length_m: Decimal
    installation_method: str
    voltage_drop_percent: Decimal
    notes: Optional[str] = None


class ProtectionDeviceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    device_type: str
    rating_a: int
    tripping_curve: Optional[str] = None
    poles: int
    breaking_capacity_ka: Optional[int] = None
    brand: Optional[str] = None
    model: Optional[str] = None
    for_circuit: Optional[str] = None
    quantity: int
    notes: Optional[str] = None


class PanelLayoutResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    panel_name: str
    panel_type: Optional[str] = None
    modules_count: int
    width_mm: Optional[int] = None
    height_mm: Optional[int] = None
    layout_json: dict = []
    is_balanced: bool
    notes: Optional[str] = None


class CalculationDetailResponse(CalculationResultResponse):
    cable_specs: list[CableSpecResponse] = []
    protection_devices: list[ProtectionDeviceResponse] = []
    panel_layout: Optional[PanelLayoutResponse] = None


# ============== PAGINATION ==============

class PaginatedResponse(BaseModel):
    items: list
    total: int
    limit: int
    offset: int
    has_more: bool


# ============== ERROR ==============

class ErrorResponse(BaseModel):
    error: dict


# ============== INTERVIEW SCHEMAS ==============

class InterviewAnswer(BaseModel):
    questionId: str
    value: Optional[str | int | float | bool] = None


class InterviewResult(BaseModel):
    installedPower: float = 0
    calculatedPower: float = 0
    fullPower: float = 0
    current: float = 0
    phases: int = 1
    breakdown: dict = {}


class InterviewRoomData(BaseModel):
    """Данные одного помещения."""
    id: Optional[str] = None
    name: str = ""
    type: str = ""
    answers: dict = {}


class ProjectInterviewUpdate(BaseModel):
    """Save interview data for a project."""
    property_type: Optional[str] = None  # 'apartment' or 'house'
    info: dict = {}  # general answers
    rooms: list[InterviewRoomData] = []  # Плоский список помещений
    global_equipment: dict = {}  # {equipment_id: {placed: bool, roomId?: string}}
    result: Optional[InterviewResult] = None


class PropertyTypeUpdate(BaseModel):
    """Save property type and basic info (first step)."""
    property_type: str  # 'apartment' or 'house'
    info: dict = {}  # {total_area, residents, contract_power, house_floors, etc.}


class ProjectInterviewResponse(BaseModel):
    """Get interview data for a project."""
    property_type: Optional[str] = None
    info: dict = {}
    rooms: list[InterviewRoomData] = []  # Плоский список помещений
    global_equipment: dict = {}
    result: Optional[InterviewResult] = None
    has_interview: bool = False


# Forward references
FloorWithRooms.model_rebuild()
RoomWithEquipment.model_rebuild()