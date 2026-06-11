from typing import Annotated
from uuid import UUID
from fastapi import APIRouter, HTTPException, Depends
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
import io
from datetime import datetime

from app.db.database import get_db
from app.models.models import Project
from app.export.report_generator import generate_report as generate_docx_report
from app.export.html_report_generator import generate_html_report
from app.services.electrical_calculator import calculate_full

router = APIRouter(prefix="/projects", tags=["export"])

DbSession = Annotated[AsyncSession, Depends(get_db)]


def make_safe_filename(project_name: str, suffix: str) -> str:
    """Create a safe ASCII filename"""
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    # Replace all non-ASCII characters with underscores
    safe_chars = ''.join(c if ord(c) < 128 else '_' for c in project_name)
    safe_name = safe_chars.replace(" ", "_").replace("/", "-").replace("\\", "-").replace("__", "_")[:30]
    if not safe_name:
        safe_name = "project"
    return f"{safe_name}_{suffix}_{timestamp}"


@router.get("/{project_id}/report")
async def generate_project_report(project_id: UUID, db: DbSession):
    """
    Генерирует отчёт DOCX по проекту на основе данных интервью.
    """
    project = await db.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    # Get interview data from extra_data
    extra_data = project.extra_data or {}
    interview_data = extra_data.get("interview", {})

    if not interview_data:
        raise HTTPException(
            status_code=400,
            detail="No interview data found. Please complete the interview first."
        )

    # Generate report
    docx_bytes = generate_docx_report(interview_data, project.name)

    # Create safe filename
    safe_name = make_safe_filename(project.name, "report")

    # Return as streaming response
    return StreamingResponse(
        io.BytesIO(docx_bytes),
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        headers={
            "Content-Disposition": f'attachment; filename="{safe_name}.docx"'
        }
    )


@router.get("/{project_id}/report-html")
async def export_html_report(project_id: UUID, db: DbSession):
    """
    Генерирует детализированный HTML-отчёт по проекту.

    Использует сохранённый результат расчёта (result) для основных метрик,
    и calculate_full() для генерации деталей цепей.

    Возвращает HTML-файл для скачивания.
    """
    project = await db.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    # Get interview data from extra_data
    extra_data = project.extra_data or {}
    interview_data = extra_data.get("interview", {})

    if not interview_data:
        raise HTTPException(
            status_code=400,
            detail="No interview data found. Please complete the interview first."
        )

    # Получаем сохранённый результат
    stored_result = interview_data.get("result", {})

    # Выполняем полный расчёт (для деталей цепей)
    calculation = calculate_full(interview_data)

    # Если есть сохранённый результат, используем его значения для основных метрик
    # чтобы обеспечить консистентность с UI
    if stored_result and stored_result.get("installedPower", 0) > 0:
        # Переопределяем основные метрики из сохранённого результата
        # NOTE: frontend хранит installedPower в кВт, breakdown тоже в кВт
        # Для html_report_generator: total_power должен быть в Вт, breakdown в Вт
        # Поэтому умножаем оба на 1000
        calculation.installed_power_w = stored_result.get("installedPower", 0) * 1000
        calculation.calculated_power_w = stored_result.get("calculatedPower", 0) * 1000
        calculation.full_power_w = stored_result.get("fullPower", 0) * 1000
        calculation.breakdown = {k: v * 1000 for k, v in stored_result.get("breakdown", {}).items()}
        calculation.current_a = stored_result.get("current", 0)
        calculation.phases = stored_result.get("phases", 3)
        calculation.voltage = 380 if calculation.phases == 3 else 220
        calculation.contract_power_kw = int(interview_data.get("info", {}).get("contract_power", 7) or 7)
        calculation.reserve_power_pct = int(interview_data.get("info", {}).get("reserve_power", 15) or 15)

    # Генерируем HTML
    html_content = generate_html_report(
        calculation=calculation,
        interview_data=interview_data,
        project_name=project.name
    )

    # Create safe filename
    safe_name = make_safe_filename(project.name, "report")

    # Return as streaming response
    return StreamingResponse(
        io.BytesIO(html_content.encode('utf-8')),
        media_type="text/html; charset=utf-8",
        headers={
            "Content-Disposition": f'attachment; filename="{safe_name}.html"'
        }
    )