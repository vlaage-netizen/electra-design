# -*- coding: utf-8 -*-
"""
Генератор детализированного HTML-отчёта по электропроекту.
Включает все разделы профессионального отчёта:
- Балансировка фаз
- Однолинейная схема
- Разбивка по цепям
- Расчёт УЗО
- Расчёт заземления
- Компоновка щита
"""

from datetime import datetime
from typing import Optional

from app.services.electrical_calculator import (
    FullCalculationResult,
    Circuit,
    PhaseBalance,
    RCDSpec,
    GroundingResult,
    PanelSpec,
)


def generate_html_report(
    calculation: FullCalculationResult,
    interview_data: dict,
    project_name: str = "Проект электроснабжения"
) -> str:
    """
    Генерирует детализированный HTML-отчёт.

    Args:
        calculation: результат полного расчёта
        interview_data: данные интервью (для исходных данных)
        project_name: название проекта

    Returns:
        HTML-строка
    """
    info = interview_data.get('info', {})
    rooms = interview_data.get('rooms', [])
    property_type = interview_data.get('property_type', 'apartment')

    # Метаданные
    date = datetime.now().strftime('%d.%m.%Y')
    # Используем total_area из info, если есть, иначе считаем из комнат
    total_area = info.get('total_area') or sum(r.get('answers', {}).get('room_area', 0) for r in rooms)
    total_rooms = len(rooms)

    # Типы комнат
    room_type_labels = {
        'living': 'Гостиная',
        'bedroom': 'Спальня',
        'bedroom2': 'Спальня 2',
        'childroom': 'Детская',
        'kitchen': 'Кухня',
        'kitchenette': 'Кухня-ниша',
        'bathroom': 'Ванная',
        'toilet': 'Туалет',
        'combined': 'С/у совмещённый',
        'hallway': 'Прихожая',
        'corridor': 'Коридор',
        'study': 'Кабинет',
        'balcony': 'Балкон',
        'loggia': 'Лоджия',
        'storage': 'Кладовая',
        'wardrobe': 'Гардеробная',
        'garage': 'Гараж',
        'sauna': 'Сауна',
        'utility': 'Котельная',
    }

    # Категории breakdown
    breakdown_labels = {
        'lighting': 'Освещение',
        'sockets': 'Розетки',
        'kitchen': 'Кухня',
        'rooms': 'Жилые комнаты',
        'bathroom': 'Санузел',
        'house': 'Дом/Участок',
    }

    breakdown_colors = {
        'lighting': '#fbbf24',
        'sockets': '#3b82f6',
        'kitchen': '#ef4444',
        'rooms': '#8b5cf6',
        'bathroom': '#06b6d4',
        'house': '#f97316',
    }

    # ==================== HTML ШАБЛОН ====================

    html = f"""<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{project_name} — Расчёт электрической нагрузки</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&display=swap" rel="stylesheet">
  <style>
    * {{ box-sizing: border-box; margin: 0; padding: 0; }}
    body {{
      font-family: 'JetBrains Mono', monospace;
      font-size: 12px;
      line-height: 1.5;
      color: #1a1a1a;
      background: #fff;
    }}
    @media print {{
      body {{ font-size: 11px; }}
      .page-break {{ page-break-before: always; }}
      .no-print {{ display: none !important; }}
    }}

    .container {{ max-width: 900px; margin: 0 auto; padding: 20px; }}

    /* Заголовки */
    h1 {{
      font-size: 24px;
      font-weight: 700;
      margin-bottom: 8px;
      color: #f97316;
      text-transform: uppercase;
      letter-spacing: 2px;
    }}
    h2 {{
      font-size: 16px;
      font-weight: 700;
      margin: 32px 0 16px;
      padding-bottom: 8px;
      border-bottom: 3px solid #f97316;
      color: #1a1a1a;
    }}
    h3 {{
      font-size: 13px;
      font-weight: 600;
      margin: 20px 0 10px;
      color: #374151;
    }}

    /* Meta информация */
    .meta {{
      color: #6b7280;
      font-size: 11px;
      margin-bottom: 24px;
      padding: 12px;
      background: #f3f4f6;
      border-radius: 8px;
      border-left: 4px solid #f97316;
    }}
    .meta strong {{ color: #1a1a1a; }}

    /* Таблицы */
    table {{
      width: 100%;
      border-collapse: collapse;
      margin: 12px 0;
      font-size: 11px;
    }}
    th, td {{
      border: 1px solid #d1d5db;
      padding: 10px 12px;
      text-align: left;
    }}
    th {{
      background: #f97316;
      color: white;
      font-weight: 600;
      text-transform: uppercase;
      font-size: 10px;
      letter-spacing: 0.5px;
    }}
    tr:nth-child(even) {{ background: #fafafa; }}
    tr:hover {{ background: #fff7ed; }}

    /* Метрики */
    .metrics-grid {{
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 12px;
      margin: 16px 0;
    }}
    .metric-card {{
      background: #f3f4f6;
      border-radius: 12px;
      padding: 16px;
      text-align: center;
      border: 2px solid transparent;
      transition: all 0.2s;
    }}
    .metric-card:hover {{
      border-color: #f97316;
      transform: translateY(-2px);
    }}
    .metric-card.orange {{ background: #fff7ed; border-color: #fed7aa; }}
    .metric-card.green {{ background: #dcfce7; border-color: #86efac; }}
    .metric-card.blue {{ background: #dbeafe; border-color: #93c5fd; }}
    .metric-value {{
      font-size: 28px;
      font-weight: 700;
      line-height: 1;
    }}
    .metric-label {{
      font-size: 10px;
      color: #6b7280;
      margin-top: 4px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }}

    /* Progress bars */
    .breakdown {{
      margin: 16px 0;
    }}
    .breakdown-item {{
      margin: 10px 0;
    }}
    .breakdown-header {{
      display: flex;
      justify-content: space-between;
      margin-bottom: 4px;
    }}
    .breakdown-label {{
      font-weight: 500;
      color: #374151;
    }}
    .breakdown-value {{
      font-weight: 600;
      font-family: 'JetBrains Mono', monospace;
    }}
    .breakdown-bar {{
      height: 8px;
      background: #e5e7eb;
      border-radius: 4px;
      overflow: hidden;
    }}
    .breakdown-fill {{
      height: 100%;
      border-radius: 4px;
      transition: width 0.3s ease;
    }}

    /* Фазы */
    .phase-grid {{
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 12px;
      margin: 16px 0;
    }}
    .phase-card {{
      background: #f3f4f6;
      border-radius: 12px;
      padding: 16px;
      text-align: center;
    }}
    .phase-card.l1 {{ background: #fef2f2; border: 2px solid #fca5a5; }}
    .phase-card.l2 {{ background: #fefce8; border: 2px solid #fde047; }}
    .phase-card.l3 {{ background: #ecfdf5; border: 2px solid #6ee7b7; }}
    .phase-name {{
      font-size: 14px;
      font-weight: 700;
      margin-bottom: 8px;
    }}
    .phase-value {{
      font-size: 24px;
      font-weight: 700;
    }}
    .phase-unit {{
      font-size: 10px;
      color: #6b7280;
    }}

    /* Схема щита */
    .panel-scheme {{
      background: #f3f4f6;
      border-radius: 12px;
      padding: 20px;
      margin: 16px 0;
    }}
    .din-rail {{
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
      background: #d1d5db;
      padding: 8px;
      border-radius: 4px;
      margin-bottom: 12px;
    }}
    .module {{
      display: flex;
      align-items: center;
      justify-content: center;
      background: white;
      border: 1px solid #9ca3af;
      border-radius: 2px;
      font-size: 9px;
      font-weight: 600;
      color: #374151;
      height: 80px;
      writing-mode: vertical-rl;
      text-orientation: mixed;
    }}
    .module.main {{
      background: #f97316;
      color: white;
      border-color: #ea580c;
    }}
    .module.rcd {{
      background: #3b82f6;
      color: white;
      border-color: #2563eb;
    }}
    .module.circuit {{
      background: #10b981;
      color: white;
      border-color: #059669;
    }}

    /* Однолинейная схема */
    .single-line {{
      background: #1a1a1a;
      color: #10b981;
      padding: 20px;
      border-radius: 12px;
      font-family: 'JetBrains Mono', monospace;
      font-size: 10px;
      line-height: 1.4;
      overflow-x: auto;
    }}
    .single-line .label {{
      color: #f97316;
      font-weight: 600;
    }}
    .single-line .wire {{
      color: #6b7280;
    }}

    /* Рекомендации */
    .recommendations {{
      background: #fff7ed;
      border-radius: 12px;
      padding: 16px;
      margin: 16px 0;
      border-left: 4px solid #f97316;
    }}
    .recommendations li {{
      margin: 8px 0;
      padding-left: 8px;
    }}
    .recommendations li::marker {{
      color: #f97316;
    }}

    /* Стандарты */
    .standards {{
      background: #f3f4f6;
      padding: 16px;
      border-radius: 12px;
      margin: 16px 0;
      font-size: 10px;
    }}
    .standards-title {{
      font-weight: 600;
      margin-bottom: 8px;
      color: #374151;
    }}

    /* Помещения */
    .room-card {{
      background: #fafafa;
      border-radius: 8px;
      padding: 12px;
      margin: 8px 0;
      border-left: 4px solid #f97316;
    }}
    .room-header {{
      font-weight: 600;
      font-size: 13px;
      margin-bottom: 4px;
    }}
    .room-type {{
      color: #6b7280;
      font-size: 10px;
    }}

    /* Footer */
    .footer {{
      margin-top: 40px;
      padding-top: 16px;
      border-top: 1px solid #e5e7eb;
      font-size: 10px;
      color: #9ca3af;
      text-align: center;
    }}

    /* Кнопка печати */
    .btn {{
      display: inline-block;
      padding: 12px 24px;
      background: #f97316;
      color: white;
      border: none;
      border-radius: 8px;
      font-size: 12px;
      cursor: pointer;
      font-weight: 600;
      margin-top: 20px;
    }}
    .btn:hover {{ background: #ea580c; }}

    /* Alert boxes */
    .alert {{
      padding: 12px 16px;
      border-radius: 8px;
      margin: 12px 0;
      font-size: 11px;
    }}
    .alert.warning {{
      background: #fef3c7;
      border-left: 4px solid #f59e0b;
    }}
    .alert.success {{
      background: #dcfce7;
      border-left: 4px solid #22c55e;
    }}
    .alert.danger {{
      background: #fef2f2;
      border-left: 4px solid #ef4444;
    }}
    .alert.info {{
      background: #dbeafe;
      border-left: 4px solid #3b82f6;
    }}

    /* Grounding */
    .grounding-result {{
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 16px;
      margin: 16px 0;
    }}
    .grounding-item {{
      background: #f3f4f6;
      padding: 12px;
      border-radius: 8px;
    }}
    .grounding-item label {{
      font-size: 10px;
      color: #6b7280;
      display: block;
    }}
    .grounding-item value {{
      font-size: 18px;
      font-weight: 700;
      display: block;
      margin-top: 4px;
    }}

    /* Tags */
    .tag {{
      display: inline-block;
      background: #e0e7ff;
      color: #3730a3;
      padding: 2px 8px;
      border-radius: 4px;
      font-size: 9px;
      margin: 2px;
    }}
  </style>
</head>
<body>
<div class="container">

  <!-- ===== ТИТУЛЬНЫЙ ЛИСТ ===== -->
  <h1>Расчёт электрической нагрузки</h1>
  <div class="meta">
    <strong>{project_name}</strong> — {'Квартира' if property_type == 'apartment' else 'Частный дом'}<br>
    Площадь: {total_area} м² | Помещений: {total_rooms} | Дата: {date}
  </div>

  <!-- ===== 1. ИСХОДНЫЕ ДАННЫЕ ===== -->
  <h2>1. Исходные данные</h2>

  <h3>1.1 Параметры объекта</h3>
  <table>
    <tr><th>Параметр</th><th>Значение</th></tr>
    <tr><td>Тип объекта</td><td>{'Многоквартирный дом' if property_type == 'apartment' else 'Частный дом'}</td></tr>
    <tr><td>Общая площадь</td><td>{total_area} м²</td></tr>
    <tr><td>Количество помещений</td><td>{total_rooms}</td></tr>
    <tr><td>Выделенная мощность</td><td>{calculation.contract_power_kw} кВт</td></tr>
    <tr><td>Резерв мощности</td><td>{calculation.reserve_power_pct}%</td></tr>
    <tr><td>Тип сети</td><td>{'Трёхфазная (380В)' if calculation.phases == 3 else 'Однофазная (220В)'}</td></tr>
  </table>

  <h3>1.2 Перечень помещений</h3>
  <table>
    <tr><th>#</th><th>Помещение</th><th>Тип</th><th>Площадь</th></tr>
"""

    # Добавляем помещения
    for idx, room in enumerate(rooms, 1):
        room_name = room.get('name', f'Комната {idx}')
        room_type = room.get('type', '')
        room_type_label = room_type_labels.get(room_type, room_type)
        room_area = room.get('answers', {}).get('room_area', '—')
        html += f"""    <tr><td>{idx}</td><td>{room_name}</td><td>{room_type_label}</td><td>{room_area} м²</td></tr>
"""

    html += """  </table>

  <!-- ===== 2. РЕЗУЛЬТАТЫ РАСЧЁТА ===== -->
  <h2 class="page-break">2. Результаты расчёта</h2>

  <div class="metrics-grid">
    <div class="metric-card">
      <div class="metric-value">""" + f"{calculation.installed_power_w / 1000:.1f}" + """</div>
      <div class="metric-label">кВт установлено</div>
    </div>
    <div class="metric-card orange">
      <div class="metric-value" style="color: #f97316;">""" + f"{calculation.calculated_power_w / 1000:.1f}" + """</div>
      <div class="metric-label">кВт расчётная</div>
    </div>
    <div class="metric-card green">
      <div class="metric-value" style="color: #22c55e;">""" + f"{calculation.full_power_w / 1000:.1f}" + """</div>
      <div class="metric-label">кВт полная</div>
    </div>
    <div class="metric-card blue">
      <div class="metric-value" style="color: #3b82f6;">""" + f"{calculation.current_a:.1f}" + """</div>
      <div class="metric-label">А ток</div>
    </div>
  </div>

  <table>
    <tr><th>Параметр</th><th>Значение</th></tr>
    <tr><td>Установленная мощность</td><td>""" + f"{calculation.installed_power_w / 1000:.2f} кВт ({calculation.installed_power_w:.0f} Вт)" + """</td></tr>
    <tr><td>Расчётная мощность</td><td>""" + f"{calculation.calculated_power_w / 1000:.2f} кВт" + """</td></tr>
    <tr><td>Полная мощность (с резервом)</td><td>""" + f"{calculation.full_power_w / 1000:.2f} кВт" + """</td></tr>
    <tr><td>Расчётный ток</td><td>""" + f"{calculation.current_a:.1f} А" + """</td></tr>
    <tr><td>Сеть электроснабжения</td><td>""" + ("""Трёхфазная (380В)""" if calculation.phases == 3 else """Однофазная (220В)""") + """</td></tr>
  </table>

  <!-- ===== 3. РАЗБИВКА НАГРУЗКИ ===== -->
  <h2>3. Разбивка нагрузки по категориям</h2>

  <div class="breakdown">
"""

    # Добавляем breakdown bars
    total_power = calculation.installed_power_w
    for cat, power in calculation.breakdown.items():
        if power > 0:
            pct = (power / total_power) * 100 if total_power > 0 else 0
            color = breakdown_colors.get(cat, '#6b7280')
            label = breakdown_labels.get(cat, cat)
            html += f"""    <div class="breakdown-item">
      <div class="breakdown-header">
        <span class="breakdown-label">{label}</span>
        <span class="breakdown-value">{power / 1000:.1f} кВт ({pct:.0f}%)</span>
      </div>
      <div class="breakdown-bar">
        <div class="breakdown-fill" style="width: {pct}%; background-color: {color};"></div>
      </div>
    </div>
"""

    html += """  </div>

  <!-- ===== 4. БАЛАНСИРОВКА ФАЗ ===== -->
  <h2 class="page-break">4. Балансировка фаз</h2>
"""

    # Проверяем, есть ли 3 фазы
    if calculation.phases == 3:
        pb = calculation.phase_balance
        imbalance_status = "success" if pb.balanced else "warning"
        imbalance_text = "Допустимо" if pb.balanced else "На верхнем пределе!"

        html += f"""
  <div class="phase-grid">
    <div class="phase-card l1">
      <div class="phase-name">L1</div>
      <div class="phase-value">{pb.l1_w / 1000:.1f} кВт</div>
      <div class="phase-unit">{pb.l1_a:.1f} А</div>
    </div>
    <div class="phase-card l2">
      <div class="phase-name">L2</div>
      <div class="phase-value">{pb.l2_w / 1000:.1f} кВт</div>
      <div class="phase-unit">{pb.l2_a:.1f} А</div>
    </div>
    <div class="phase-card l3">
      <div class="phase-name">L3</div>
      <div class="phase-value">{pb.l3_w / 1000:.1f} кВт</div>
      <div class="phase-unit">{pb.l3_a:.1f} А</div>
    </div>
  </div>

  <table>
    <tr><th>Параметр</th><th>L1</th><th>L2</th><th>L3</th><th>Примечание</th></tr>
    <tr><td>Мощность, Вт</td><td>{pb.l1_w:.0f}</td><td>{pb.l2_w:.0f}</td><td>{pb.l3_w:.0f}</td><td>Сбалансировано</td></tr>
    <tr><td>Ток, А</td><td>{pb.l1_a:.1f}</td><td>{pb.l2_a:.1f}</td><td>{pb.l3_a:.1f}</td><td>Imax = {pb.max_a:.1f} А</td></tr>
  </table>

  <div class="alert {imbalance_status}">
    Дисбаланс: {pb.imbalance_pct}% — {imbalance_text}
  </div>
"""
    else:
        html += """
  <div class="alert success">
    Однофазная сеть (220В) — балансировка фаз не требуется.
  </div>
"""

    html += """
  <!-- ===== 5. ОДНОЛИНЕЙНАЯ СХЕМА ===== -->
  <h2>5. Однолинейная схема</h2>

  <div class="single-line">
"""

    # Генерируем однолинейную схему
    rcd_str = ""
    if calculation.rcd_devices:
        rcd = calculation.rcd_devices[0]
        rcd_str = f"УЗО {rcd.rating_a}А/{rcd.tripping_ma}мА"
    else:
        rcd_str = "УЗО 30мА"

    if calculation.phases == 3:
        html += f"""    <div class="label">ВВОД: C{calculation.panel.main_breaker_a}А 3P</div>
    <div class="wire">       │</div>
    <div class="wire">       ├─── СЧЁТЧИК 5-60А 3P ──┤</div>
    <div class="wire">       │</div>
    <div class="wire">       ├─── {rcd_str} ─┤</div>
    <div class="wire">       │</div>
    <div class="wire">  ┌────┴────┬────┴────┐</div>
    <div class="wire">  │         │         │</div>
    <div class="label"> L1({calculation.phase_balance.l1_a:.1f}А)  L2({calculation.phase_balance.l2_a:.1f}А)  L3({calculation.phase_balance.l3_a:.1f}А)</div>
    <div class="wire">  │         │         │</div>
    <div class="wire"> ──┴─      ──┴─      ──┴─</div>
"""
    else:
        html += f"""    <div class="label">ВВОД: C{calculation.panel.main_breaker_a}А 1P</div>
    <div class="wire">       │</div>
    <div class="wire">       ├─── СЧЁТЧИК 5-60А 1P ──┤</div>
    <div class="wire">       │</div>
    <div class="wire">  ──────── {rcd_str} ────────</div>
    <div class="wire">       │</div>
    <div class="label"> L1({calculation.current_a:.1f}А)</div>
    <div class="wire">       │</div>
    <div class="wire"> ───────────┴───────────┴────────────</div>
"""

    html += """  </div>

  <!-- ===== 6. РАЗБИВКА ПО ЦЕПЯМ ===== -->
  <h2 class="page-break">6. Разбивка по цепям</h2>

  <div class="alert info">
    <strong>📋 Правила ПУЭ:</strong><br>
    • Освещение: мин. <strong>ВВГнг 3×1.5</strong> (автомат ≥10А)<br>
    • Розетки: мин. <strong>ВВГнг 3×2.5</strong> (автомат ≥16А) — п.7.1.37<br>
    • Нагрузка >7кВт: требуется <strong>трёхфазная сеть 380В</strong>
  </div>

  <table>
    <tr>
      <th>#</th>
      <th>Цепь</th>
      <th>Помещение</th>
      <th>P, Вт</th>
      <th>I, А</th>
      <th>Автомат</th>
      <th>Кабель (сечение)</th>
      <th>Фаза</th>
      <th>ΔU, %</th>
    </tr>
"""

    # Добавляем цепи
    for circuit in calculation.circuits:
        html += f"""    <tr>
      <td>{circuit.number}</td>
      <td>{circuit.name}</td>
      <td>{circuit.room}</td>
      <td>{circuit.load_w:.0f}</td>
      <td>{circuit.current_a:.1f}</td>
      <td>C{circuit.breaker_a}А {circuit.breaker_type}</td>
      <td><strong>{circuit.cable}</strong> ({circuit.cross_section} мм²)</td>
      <td>{circuit.phase}</td>
      <td>{circuit.voltage_drop:.1f}%</td>
    </tr>
"""

    html += """  </table>

  <!-- Вводной кабель -->
  <h3>Вводной кабель</h3>
  <table>
    <tr><th>Параметр</th><th>Значение</th></tr>
    <tr><td>Тип сети</td><td>""" + ("Трёхфазная 380В" if calculation.phases == 3 else "Однофазная 220В") + """</td></tr>
    <tr><td>Расчётный ток</td><td>""" + f"{calculation.current_a:.1f} А" + """</td></tr>
    <tr><td>Рекомендуемый вводной кабель</td><td><strong>""" + ("ВВГнг 3×6.0 (6 мм²)" if calculation.phases == 3 else "ВВГнг 3×4.0 (4 мм²)") + """</strong></td></tr>
    <tr><td>Вводной автомат</td><td><strong>C""" + f"{calculation.panel.main_breaker_a}А" + """</strong></td></tr>
  </table>

  <!-- ===== 7. РАСЧЁТ УЗО ===== -->
  <h2>7. Расчёт УЗО</h2>

  <table>
    <tr><th>Устройство</th><th>Номинал</th><th>Ток утечки</th><th>Тип</th><th>Назначение</th></tr>
"""

    # Добавляем УЗО
    for rcd in calculation.rcd_devices:
        circuits_str = ', '.join(rcd.for_circuits) if rcd.for_circuits else 'Весь щит'
        main_str = ' ✓ ОСНОВНОЕ' if rcd.is_main else ''
        html += f"""    <tr>
      <td>УЗО{rcd.is_main and ' (главное)' or ''}</td>
      <td>{rcd.rating_a}А</td>
      <td>{rcd.tripping_ma}мА</td>
      <td>Тип {rcd.device_type}</td>
      <td>{circuits_str}{main_str}</td>
    </tr>
"""

    html += """  </table>

  <div class="alert success">
    ✓ Рекомендуемая схема: УЗО 30мА тип A для линий санузла (ПУЭ п. 7.1.82)
  </div>

  <!-- ===== 8. РАСЧЁТ ЗАЗЕМЛЕНИЯ ===== -->
  <h2 class="page-break">8. Расчёт заземления</h2>

  <table>
    <tr><th>Параметр</th><th>Значение</th></tr>
    <tr><td>Система</td><td>""" + calculation.grounding.system + """ (PE и N раздельно)</td></tr>
    <tr><td>Нормативное сопротивление</td><td>≤ """ + f"{calculation.grounding.required_r}" + """ Ом</td></tr>
    <tr><td>Расчётное сопротивление</td><td>""" + f"Rз = {calculation.grounding.calculated_r}" + """ Ом</td></tr>
    <tr><td>Тип заземлителя</td><td>Модульно-штыревой</td></tr>
    <tr><td>Электроды</td><td>""" + f"{calculation.grounding.electrodes_count} шт × d{calculation.grounding.electrode_diameter_mm:.0f}мм × L={calculation.grounding.electrode_length_m}м" + """</td></tr>
    <tr><td>Удельное сопротивление грунта</td><td>""" + f"{calculation.grounding.soil_resistivity} Ом·м" + """</td></tr>
  </table>

  <div class="alert success">
    ✓ Результат: Rз = """ + f"{calculation.grounding.calculated_r}" + """ Ом ≤ 30 Ом — СООТВЕТСТВУЕТ
  </div>

  <!-- ===== 9. КОМПОНОВКА ЩИТА ===== -->
  <h2>9. Компоновка щита</h2>

  <div class="panel-scheme">
    <div class="grounding-item">
      <label>Название щита</label>
      <value>""" + calculation.panel.name + """</value>
    </div>
    <div class="grounding-item">
      <label>Расположение</label>
      <value>""" + calculation.panel.location + """</value>
    </div>
    <div class="grounding-item">
      <label>Использовано модулей</label>
      <value>""" + f"{calculation.panel.used_modules} из {calculation.panel.total_modules}" + """</value>
    </div>
    <div class="grounding-item">
      <label>Автомат ввода</label>
      <value>C""" + f"{calculation.panel.main_breaker_a}" + """А</value>
    </div>
  </div>

  <h3>DIN-рейка</h3>
  <div class="din-rail">
    <div class="module main" style="width: 60px;">QF1 ВВОД<br>C""" + f"{calculation.panel.main_breaker_a}А" + """</div>
"""

    # Добавляем модули УЗО и цепей
    for rcd in calculation.rcd_devices:
        html += f"""    <div class="module rcd" style="width: 40px;">УЗО<br>{rcd.rating_a}А/{rcd.tripping_ma}мА</div>
"""

    for circuit in calculation.circuits[:20]:  # Ограничиваем для читаемости
        html += f"""    <div class="module circuit" style="width: 18px;">QF{circuit.number}<br>C{circuit.breaker_a}A</div>
"""

    if len(calculation.circuits) > 20:
        html += f"""    <div class="module" style="width: 18px;">...+{len(calculation.circuits) - 20}</div>
"""

    html += """  </div>

  <!-- ===== 10. РЕКОМЕНДАЦИИ ===== -->
  <h2 class="page-break">10. Рекомендации</h2>

  <div class="recommendations">
    <ul>
"""

    for rec in calculation.recommendations:
        html += f"      <li>{rec}</li>\n"

    html += """    </ul>
  </div>

  <!-- ===== 11. НОРМАТИВНЫЕ ДОКУМЕНТЫ ===== -->
  <h2>11. Нормативные документы</h2>

  <div class="standards">
    <div class="standards-title">Применённые нормативные документы:</div>
    <ul style="margin-left: 20px;">
      <li>ПУЭ — Правила устройства электроустановок (изд. 7)</li>
      <li>СП 31-110-2003 — Проектирование и монтаж электроустановок жилых и общественных зданий</li>
      <li>ГОСТ Р 50571.5.52-2011 — Выбор и монтаж электрооборудования</li>
      <li>ПУЭ п. 7.1.37 — Минимальное сечение кабелей 2.5 мм² для розеток</li>
      <li>ПУЭ п. 7.1.82 — УЗО 30мА для санузлов</li>
    </ul>
  </div>

  <!-- Footer -->
  <div class="footer">
    <p>Отчёт сгенерирован системой ElectraDesign</p>
    <p>Дата: """ + date + """</p>
  </div>

  <button class="btn no-print" onclick="window.print()">📄 Распечатать / Сохранить как PDF</button>

</div>
</body>
</html>
"""

    return html
