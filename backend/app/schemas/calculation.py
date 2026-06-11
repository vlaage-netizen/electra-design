from datetime import datetime
from decimal import Decimal
from typing import Optional
from uuid import UUID
from pydantic import BaseModel, ConfigDict, Field


# ============== CALCULATION RESULT SCHEMAS ==============

class CalculationResultBase(BaseModel):
    total_power_w: float = Field(default=0, ge=0)
    total_power_kw: float = Field(default=0, ge=0)
    power_factor: float = Field(default=0.9, ge=0, le=1)
    apparent_power: float = Field(default=0, ge=0)
    recommended_breaker_rating: Optional[int] = None
    voltage_v: int = Field(default=220, ge=100, le=400)
    phases: int = Field(default=1, ge=1, le=3)
    max_cable_length_m: float = Field(default=50, ge=0)
    notes: Optional[str] = None


class CalculationResultCreate(CalculationResultBase):
    pass


class CableSpecSchema(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    circuit_name: str
    circuit_number: Optional[int] = None
    load_watts: float
    current_a: float
    cable_type: str = "ВВГнг"
    cores: int = 2
    cross_section_mm2: float = 1.5
    length_m: float = 10
    installation_method: str = "в стене"
    voltage_drop_percent: float = 0
    notes: Optional[str] = None


class ProtectionDeviceSchema(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    device_type: str  # circuit_breaker, rcd, rcbo, spd
    rating_a: int
    poles: int = 2
    breaking_capacity_ka: float = 4.5
    circuit_name: Optional[str] = None
    notes: Optional[str] = None


class PanelLayoutSchema(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    panel_name: str = "Щит"
    panel_location: str = "прихожая"
    total_circuits: int = 0
    main_breaker_rating: Optional[int] = None
    reserved_spaces: int = 2


class CalculationResultResponse(CalculationResultBase):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    project_id: UUID
    calculated_at: datetime
    calculation_version: str = "v1.0"
    cable_specs: list[CableSpecSchema] = []
    protection_devices: list[ProtectionDeviceSchema] = []
    panel_layout: Optional[PanelLayoutSchema] = None


class CalculationResultListItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    project_id: UUID
    calculated_at: datetime
    total_power_kw: float
    recommended_breaker_rating: Optional[int] = None
    phases: int


class CalculationHistoryResponse(BaseModel):
    calculations: list[CalculationResultListItem]
    total: int


# ============== INTERVIEW RESULT SCHEMA (for frontend) ==============

class InterviewResultSchema(BaseModel):
    """Simplified result schema matching frontend calculation output."""
    totalPowerW: float
    totalPowerKw: float
    powerFactor: float = 0.9
    apparentPower: float
    recommendedBreakerRating: Optional[int] = None
    phases: int = 1
    voltageDrop: float = 0
    cableSpecs: list[dict] = []
    protectionDevices: list[dict] = []
    panelLayout: Optional[dict] = None


class InterviewCalculationSaveRequest(BaseModel):
    """Request to save interview calculation results."""
    result: InterviewResultSchema
    interview_data: dict
