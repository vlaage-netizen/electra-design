"""
API endpoints for calculation results.

Saves calculations to database for persistence and history.
"""
from uuid import UUID
from typing import Annotated
from decimal import Decimal
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select, func, desc
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.database import get_db
from app.models.models import Project, CalculationResult, CableSpec, ProtectionDevice, PanelLayout
from app.schemas.calculation import (
    CalculationResultCreate,
    CalculationResultResponse,
    CalculationResultListItem,
    CalculationHistoryResponse,
    InterviewResultSchema,
    InterviewCalculationSaveRequest,
    CableSpecSchema,
    ProtectionDeviceSchema,
    PanelLayoutSchema,
)

router = APIRouter(prefix="/calculations", tags=["calculations"])

DbSession = Annotated[AsyncSession, Depends(get_db)]


@router.get("/{calculation_id}", response_model=CalculationResultResponse)
async def get_calculation(calculation_id: UUID, db: DbSession):
    """Get calculation result by ID."""
    calc = await db.get(CalculationResult, calculation_id)
    if not calc:
        raise HTTPException(status_code=404, detail="Calculation not found")

    # Load relationships
    cable_specs = []
    if calc.cable_specs:
        for cs in calc.cable_specs:
            cable_specs.append(CableSpecSchema(
                id=cs.id,
                circuit_name=cs.circuit_name,
                circuit_number=cs.circuit_number,
                load_watts=float(cs.load_watts),
                current_a=float(cs.current_a),
                cable_type=cs.cable_type,
                cores=cs.cores,
                cross_section_mm2=float(cs.cross_section_mm2),
                length_m=float(cs.length_m),
                installation_method=cs.installation_method,
                voltage_drop_percent=float(cs.voltage_drop_percent),
                notes=cs.notes,
            ))

    protection_devices = []
    if calc.protection_devices:
        for pd in calc.protection_devices:
            protection_devices.append(ProtectionDeviceSchema(
                id=pd.id,
                device_type=pd.device_type,
                rating_a=pd.rating_a,
                poles=pd.poles,
                breaking_capacity_ka=float(pd.breaking_capacity_ka) if pd.breaking_capacity_ka else 4.5,
                circuit_name=pd.circuit_name,
                notes=pd.notes,
            ))

    panel_layout = None
    if calc.panel_layout:
        panel_layout = PanelLayoutSchema(
            id=calc.panel_layout.id,
            panel_name=calc.panel_layout.panel_name,
            panel_location=calc.panel_layout.panel_location,
            total_circuits=calc.panel_layout.total_circuits,
            main_breaker_rating=calc.panel_layout.main_breaker_rating,
            reserved_spaces=calc.panel_layout.reserved_spaces,
        )

    return CalculationResultResponse(
        id=calc.id,
        project_id=calc.project_id,
        calculated_at=calc.calculated_at,
        total_power_w=float(calc.total_power_w),
        total_power_kw=float(calc.total_power_kw),
        power_factor=float(calc.power_factor),
        apparent_power=float(calc.apparent_power),
        recommended_breaker_rating=calc.recommended_breaker_rating,
        voltage_v=calc.voltage_v,
        phases=calc.phases,
        max_cable_length_m=float(calc.max_cable_length_m),
        calculation_version=calc.calculation_version,
        notes=calc.notes,
        cable_specs=cable_specs,
        protection_devices=protection_devices,
        panel_layout=panel_layout,
    )


@router.get("/project/{project_id}", response_model=CalculationHistoryResponse)
async def get_project_calculations(
    project_id: UUID,
    db: DbSession,
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
):
    """
    Get calculation history for a project.
    Returns calculations sorted by date (newest first).
    """
    # Verify project exists
    project = await db.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    # Get total count
    total = await db.scalar(
        select(func.count(CalculationResult.id)).where(CalculationResult.project_id == project_id)
    )

    # Get calculations
    stmt = (
        select(CalculationResult)
        .where(CalculationResult.project_id == project_id)
        .order_by(desc(CalculationResult.calculated_at))
        .limit(limit)
        .offset(offset)
    )
    result = await db.execute(stmt)
    calculations = result.scalars().all()

    items = [
        CalculationResultListItem(
            id=c.id,
            project_id=c.project_id,
            calculated_at=c.calculated_at,
            total_power_kw=float(c.total_power_kw),
            recommended_breaker_rating=c.recommended_breaker_rating,
            phases=c.phases,
        )
        for c in calculations
    ]

    return CalculationHistoryResponse(
        calculations=items,
        total=total or 0,
    )


@router.post("/project/{project_id}", response_model=CalculationResultResponse, status_code=201)
async def create_calculation(project_id: UUID, data: CalculationResultCreate, db: DbSession):
    """
    Create a new calculation result for a project.
    """
    # Verify project exists
    project = await db.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    # Create calculation result
    calc = CalculationResult(
        project_id=project_id,
        total_power_w=Decimal(str(data.total_power_w)),
        total_power_kw=Decimal(str(data.total_power_kw)),
        power_factor=Decimal(str(data.power_factor)),
        apparent_power=Decimal(str(data.apparent_power)),
        recommended_breaker_rating=data.recommended_breaker_rating,
        voltage_v=data.voltage_v,
        phases=data.phases,
        max_cable_length_m=Decimal(str(data.max_cable_length_m)),
        notes=data.notes,
    )

    db.add(calc)
    await db.commit()
    await db.refresh(calc)

    return CalculationResultResponse(
        id=calc.id,
        project_id=calc.project_id,
        calculated_at=calc.calculated_at,
        total_power_w=float(calc.total_power_w),
        total_power_kw=float(calc.total_power_kw),
        power_factor=float(calc.power_factor),
        apparent_power=float(calc.apparent_power),
        recommended_breaker_rating=calc.recommended_breaker_rating,
        voltage_v=calc.voltage_v,
        phases=calc.phases,
        max_cable_length_m=float(calc.max_cable_length_m),
        calculation_version=calc.calculation_version,
        notes=calc.notes,
        cable_specs=[],
        protection_devices=[],
        panel_layout=None,
    )


@router.delete("/{calculation_id}", status_code=204)
async def delete_calculation(calculation_id: UUID, db: DbSession):
    """Delete a calculation result."""
    calc = await db.get(CalculationResult, calculation_id)
    if not calc:
        raise HTTPException(status_code=404, detail="Calculation not found")

    await db.delete(calc)
    await db.commit()


# ============== INTERVIEW CALCULATION ENDPOINT ==============
# Saves the full interview calculation with cable specs and protection devices

@router.post("/project/{project_id}/interview", response_model=CalculationResultResponse, status_code=201)
async def save_interview_calculation(
    project_id: UUID,
    data: InterviewCalculationSaveRequest,
    db: DbSession,
):
    """
    Save the complete interview calculation including cable specs and protection devices.

    This endpoint receives the calculated result from the frontend and persists it
    to the database along with all related data (cable specs, protection devices).
    """
    # Verify project exists
    project = await db.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    r = data.result

    # Create calculation result
    calc = CalculationResult(
        project_id=project_id,
        total_power_w=Decimal(str(r.totalPowerW)),
        total_power_kw=Decimal(str(r.totalPowerKw)),
        power_factor=Decimal(str(r.powerFactor)),
        apparent_power=Decimal(str(r.apparentPower)),
        recommended_breaker_rating=r.recommendedBreakerRating,
        voltage_v=220,  # Default
        phases=r.phases,
        max_cable_length_m=Decimal("50"),  # Default, could be from data
    )

    db.add(calc)
    await db.flush()  # Get the ID

    # Save cable specs
    for idx, spec in enumerate(r.cableSpecs or []):
        cable_spec = CableSpec(
            calculation_id=calc.id,
            circuit_name=spec.get('circuitName', spec.get('name', f'Цепь {idx + 1}')),
            circuit_number=spec.get('circuitNumber', idx + 1),
            load_watts=Decimal(str(spec.get('loadW', spec.get('loadWatts', 0)))),
            current_a=Decimal(str(spec.get('currentA', 0))),
            cable_type=spec.get('cableType', 'ВВГнг'),
            cores=spec.get('cores', 2),
            cross_section_mm2=Decimal(str(spec.get('crossSection', spec.get('crossSectionMm2', 1.5)))),
            length_m=Decimal(str(spec.get('length', spec.get('lengthM', 10)))),
            installation_method=spec.get('installation', 'в стене'),
            voltage_drop_percent=Decimal(str(spec.get('voltageDrop', spec.get('voltageDropPercent', 0)))),
        )
        db.add(cable_spec)

    # Save protection devices
    for idx, dev in enumerate(r.protectionDevices or []):
        prot_device = ProtectionDevice(
            calculation_id=calc.id,
            device_type=dev.get('type', 'circuit_breaker'),
            rating_a=dev.get('rating', dev.get('ratingA', 16)),
            poles=dev.get('poles', 2),
            breaking_capacity_ka=Decimal(str(dev.get('breakingCapacity', dev.get('breakingCapacityKa', 4.5)))),
            circuit_name=dev.get('circuitName'),
        )
        db.add(prot_device)

    # Save panel layout if provided
    if r.panelLayout:
        layout = r.panelLayout
        panel = PanelLayout(
            calculation_id=calc.id,
            panel_name=layout.get('name', 'Щит'),
            panel_location=layout.get('location', 'прихожая'),
            total_circuits=layout.get('totalCircuits', len(r.cableSpecs or [])),
            main_breaker_rating=layout.get('mainBreaker'),
            reserved_spaces=layout.get('reserved', 2),
        )
        db.add(panel)

    await db.commit()
    await db.refresh(calc)

    # Reload with relationships
    return await get_calculation(calc.id, db)