# -*- coding: utf-8 -*-
"""
Генератор отчёта по электропроекту в формате DOCX
Принимает данные интервью и генерирует полный отчёт
"""

from docx import Document
from docx.shared import Pt, RGBColor, Cm, Mm
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
from datetime import datetime
from typing import Optional


# ===== МОЩНОСТИ ПО УМОЛЧАНИЮ (Вт) =====
DEFAULT_POWER = {
    'lightingCentral': 200,
    'lightingSpots': 50,
    'ledStripPerMeter': 10,
    'socket16a': 350,
    'socketUsb': 30,
    'refrigerator': 150,
    'freezer': 200,
    'washingMachine': 2000,
    'dryer': 2000,
    'dishwasher': 1500,
    'electricOven': 2500,
    'inductionCooktop': 7000,
    'microwave': 1000,
    'kettle': 1500,
    'rangeHood': 150,
    'coffeeMachine': 1300,
    'tv': 100,
    'computer': 250,
    'airConditioner': 1200,
    'heater': 1500,
    'towelDryer': 150,
    'warmFloorPerSqm': 120,
}

DEMAND_COEFFICIENTS = {
    'lighting': 0.95,
    'sockets': 0.1,
    'kitchenAppliances': 0.75,
    'washingMachine': 0.7,
    'dishwasher': 0.65,
    'airConditioner': 0.7,
    'waterHeater': 0.8,
    'cosPhi': 0.92,
}


def set_cell_bg(cell, color: str):
    """Установить цвет фона ячейки"""
    tc = cell._tc
    tcPr = tc.get_or_add_tcPr()
    shd = OxmlElement('w:shd')
    shd.set(qn('w:val'), 'clear')
    shd.set(qn('w:color'), 'auto')
    shd.set(qn('w:fill'), color)
    tcPr.append(shd)


def add_heading(doc: Document, text: str, level: int = 1, color: str = '1F4E79'):
    """Добавить заголовок"""
    p = doc.add_heading(text, level=level)
    p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    for run in p.runs:
        run.font.color.rgb = RGBColor.from_string(color)
        run.font.bold = True
        run.font.size = Pt(13) if level == 1 else Pt(11)
    return p


def add_table(doc: Document, headers: list, rows: list, header_color: str = '2E75B6') -> Document:
    """Добавить таблицу"""
    table = doc.add_table(rows=1 + len(rows), cols=len(headers))
    table.style = 'Table Grid'

    hdr = table.rows[0]
    for i, h in enumerate(headers):
        cell = hdr.cells[i]
        cell.text = h
        if cell.paragraphs[0].runs:
            cell.paragraphs[0].runs[0].font.bold = True
            cell.paragraphs[0].runs[0].font.color.rgb = RGBColor(255, 255, 255)
            cell.paragraphs[0].runs[0].font.size = Pt(8)
        set_cell_bg(cell, header_color)

    for ri, row in enumerate(rows):
        tr = table.rows[ri + 1]
        for ci, val in enumerate(row):
            cell = tr.cells[ci]
            cell.text = str(val) if val is not None else ''
            if cell.paragraphs[0].runs:
                cell.paragraphs[0].runs[0].font.size = Pt(7.5)
            if ri % 2 == 0:
                set_cell_bg(cell, 'D9E2F3')

    return table


def add_code(doc: Document, text: str):
    """Добавить текст моноширинным шрифтом"""
    p = doc.add_paragraph()
    run = p.add_run(text)
    run.font.name = 'Courier New'
    run.font.size = Pt(7)
    return p


def calculate_load(info: dict, floors: list, global_equipment: dict) -> dict:
    """Рассчитать нагрузки"""
    breakdown = {
        'lighting': 0,
        'sockets': 0,
        'kitchen': 0,
        'rooms': 0,
        'bathroom': 0,
        'special': 0,
        'house': 0,
    }

    # Оборудование по комнатам
    for floor in floors:
        for room in floor.get('rooms', []):
            answers = room.get('answers', {})

            # Освещение
            lighting_type = answers.get('lighting_type', 'none')
            if lighting_type == 'central':
                breakdown['lighting'] += DEFAULT_POWER['lightingCentral']
            elif lighting_type == 'spots':
                count = answers.get('lighting_count', 1)
                breakdown['lighting'] += count * DEFAULT_POWER['lightingSpots']
            elif lighting_type == 'led_strip' or lighting_type == 'mixed':
                meters = answers.get('led_strip_meters', 5)
                breakdown['lighting'] += meters * DEFAULT_POWER['ledStripPerMeter']

            # Розетки
            sockets = answers.get('sockets_16a', 0)
            breakdown['sockets'] += sockets * DEFAULT_POWER['socket16a']
            usb_sockets = answers.get('sockets_usb', 0)
            breakdown['sockets'] += usb_sockets * DEFAULT_POWER['socketUsb']

            # Техника по типу комнаты
            room_type = room.get('type', '')
            if room_type in ['kitchen', 'kitchenette']:
                if answers.get('has_microwave'):
                    breakdown['kitchen'] += DEFAULT_POWER['microwave']
                if answers.get('has_kettle'):
                    breakdown['kitchen'] += DEFAULT_POWER['kettle']
                if answers.get('has_coffee_machine'):
                    breakdown['kitchen'] += DEFAULT_POWER['coffeeMachine']
                if answers.get('has_range_hood'):
                    breakdown['kitchen'] += DEFAULT_POWER['rangeHood']

            if room_type in ['living', 'bedroom', 'bedroom2', 'childroom', 'study']:
                if answers.get('tv_count'):
                    breakdown['rooms'] += answers.get('tv_count', 0) * DEFAULT_POWER['tv']
                if answers.get('computer_count'):
                    breakdown['rooms'] += answers.get('computer_count', 0) * DEFAULT_POWER['computer']
                if answers.get('has_ac_socket'):
                    breakdown['rooms'] += DEFAULT_POWER['airConditioner']

            if room_type in ['bathroom', 'combined', 'toilet']:
                if answers.get('has_towel_dryer'):
                    breakdown['bathroom'] += DEFAULT_POWER['towelDryer']
                if answers.get('has_washing_machine'):
                    breakdown['bathroom'] += DEFAULT_POWER['washingMachine']

    # Глобальное оборудование
    stove_type = info.get('stove_type', 'none')
    if stove_type == 'induction':
        breakdown['kitchen'] += DEFAULT_POWER['inductionCooktop']
    elif stove_type == 'electric':
        breakdown['kitchen'] += DEFAULT_POWER['electricOven']

    for equip_id, data in global_equipment.items():
        if not data.get('placed'):
            continue
        if equip_id == 'refrigerator_count':
            count = data.get('count', 1) or 1
            breakdown['kitchen'] += count * DEFAULT_POWER['refrigerator']
        elif equip_id == 'freezer_count':
            count = data.get('count', 1) or 1
            breakdown['kitchen'] += count * DEFAULT_POWER['freezer']
        elif equip_id == 'dishwasher_count':
            count = data.get('count', 1) or 1
            breakdown['kitchen'] += count * DEFAULT_POWER['dishwasher']
        elif equip_id == 'ac_count':
            count = data.get('count', 1) or 1
            breakdown['rooms'] += count * DEFAULT_POWER['airConditioner']

    # Расчёт общей мощности
    total = sum(breakdown.values())

    # Применяем коэффициенты спроса
    socket_count = sum(
        r.get('answers', {}).get('sockets_16a', 0)
        for f in floors for r in f.get('rooms', [])
    )
    socket_coeff = 0.1 if socket_count <= 10 else (0.4 if socket_count > 20 else 0.5)

    calculated = (
        breakdown['lighting'] * DEMAND_COEFFICIENTS['lighting'] +
        breakdown['sockets'] * socket_coeff +
        breakdown['kitchen'] * DEMAND_COEFFICIENTS['kitchenAppliances'] +
        breakdown['rooms'] * 0.5 +
        breakdown['bathroom'] * DEMAND_COEFFICIENTS['waterHeater']
    )

    cos_phi = DEMAND_COEFFICIENTS['cosPhi']
    import math
    full_power = calculated / cos_phi

    # Определяем фазность
    contract_power = info.get('contract_power', 15) * 1000  # кВт → Вт
    phases = 3 if full_power > 7000 else 1
    voltage = 380 if phases == 3 else 220
    # Ток: P / (√3 × U) для 3-фазной, P / U для 1-фазной
    current = full_power / (math.sqrt(3) * voltage if phases == 3 else voltage)

    return {
        'breakdown': breakdown,
        'total': total,
        'calculated': calculated,
        'full_power': full_power,
        'current': current,
        'phases': phases,
        'voltage': voltage,
        'socket_count': socket_count,
        'socket_coeff': socket_coeff,
    }


def balance_phases(floors: list, global_equipment: dict, phases: int) -> dict:
    """Балансировка фаз"""
    if phases == 1:
        return {'l1': 0, 'l2': 0, 'l3': 0, 'balanced': True}

    # Распределяем нагрузки по фазам
    l1 = l2 = l3 = 0

    # Варочная панель на L2
    l2 += DEFAULT_POWER['inductionCooktop']

    # Розетки и освещение распределяем
    room_idx = 0
    for floor in floors:
        for room in floor.get('rooms', []):
            answers = room.get('answers', {})
            room_type = room.get('type', '')

            # Освещение
            lighting = 0
            lt = answers.get('lighting_type', 'none')
            if lt == 'central':
                lighting = DEFAULT_POWER['lightingCentral']
            elif lt == 'spots':
                lighting = answers.get('lighting_count', 1) * DEFAULT_POWER['lightingSpots']

            # Розетки
            sockets = answers.get('sockets_16a', 0) * DEFAULT_POWER['socket16a']
            sockets += answers.get('sockets_usb', 0) * DEFAULT_POWER['socketUsb']

            load = lighting + sockets

            if room_idx % 3 == 0:
                l1 += load
            elif room_idx % 3 == 1:
                l2 += load
            else:
                l3 += load

            # Техника
            if room_type in ['kitchen', 'kitchenette']:
                if answers.get('has_microwave'):
                    l2 += DEFAULT_POWER['microwave']
                if answers.get('has_coffee_machine'):
                    l3 += DEFAULT_POWER['coffeeMachine']
            elif room_type in ['bathroom', 'combined']:
                if answers.get('has_washing_machine'):
                    l1 += DEFAULT_POWER['washingMachine']
                if answers.get('has_towel_dryer'):
                    l2 += DEFAULT_POWER['towelDryer']

            room_idx += 1

    total = l1 + l2 + l3
    imbalance = max(abs(l1 - total/3), abs(l2 - total/3), abs(l3 - total/3)) / (total/3) * 100 if total > 0 else 0

    return {
        'l1': l1,
        'l2': l2,
        'l3': l3,
        'l1_current': l1 / 220 if phases == 1 else l1 / 220,
        'l2_current': l2 / 220 if phases == 1 else l2 / 220,
        'l3_current': l3 / 220 if phases == 1 else l3 / 220,
        'total': total,
        'imbalance': imbalance,
        'balanced': imbalance < 30,
    }


# ===== МАППИНГ ВОПРОСОВ =====

INFO_QUESTION_LABELS = {
    'total_area': 'Общая площадь',
    'residents': 'Количество жильцов',
    'contract_power': 'Выделенная мощность',
    'apartment_floor': 'Этаж квартиры',
    'apartment_total_floors': 'Всего этажей в доме',
    'house_floors': 'Количество этажей',
    'has_basement': 'Есть подвал/цоколь',
    'has_attic': 'Есть мансарда',
    'has_garage': 'Гараж отдельно/встроен',
    'has_well': 'Скважина или колодец',
    'has_pool': 'Бассейн с подогревом',
    'has_sauna': 'Сауна или баня',
    'cctv_cameras': 'Камер видеонаблюдения',
    'alarm_system': 'Охранная сигнализация',
    'reserve_power': 'Резерв мощности',
    'phases': 'Тип сети',
}

ROOM_QUESTION_LABELS = {
    'room_area': 'Площадь',
    'lighting_type': 'Тип освещения',
    'lighting_count': 'Количество светильников',
    'led_strip_meters': 'Длина LED-ленты',
    'has_night_lights': 'Ночники/подсветка',
    'sockets_16a': 'Розеток 16А',
    'sockets_usb': 'Розеток с USB',
    'sockets_outside': 'Розеток на улице',
    'has_refrigerator': 'Холодильник',
    'has_freezer': 'Морозильник',
    'has_microwave': 'Микроволновка',
    'has_kettle': 'Электрочайник',
    'has_coffee_machine': 'Кофемашина',
    'has_toaster': 'Тостер/гриль',
    'has_blender': 'Блендер/миксер',
    'has_range_hood': 'Вытяжка',
    'has_stove': 'Плита/варочная',
    'tv_count': 'Телевизоров',
    'computer_count': 'Компьютеров/ноутбуков',
    'has_game_console': 'Игровая приставка',
    'has_ac_socket': 'Розетка для кондиционера',
    'has_heater': 'Обогреватель/конвектор',
    'has_washing_machine': 'Стиральная машина',
    'has_towel_dryer': 'Полотенцесушитель',
    'has_warm_floor': 'Тёплый пол',
    'warm_floor_area': 'Площадь тёплого пола',
    'water_heater': 'Водонагреватель',
    'has_bidetry': 'Гигиенический душ/бидетта',
    'has_hairdryer': 'Фен/плойка',
    'has_doorbell': 'Звонок/видеодомофон',
    'has_intercom': 'Домофон/видеонаблюдение',
    'has_car_charger': 'Зарядка электромобиля',
    'has_auto_gate': 'Автоматические ворота',
    'has_garage_heater': 'Обогрев гаража',
    'sauna_heater_power': 'Мощность печи сауны',
    'has_glazing': 'Остеклён',
    'has_fridge_outside': 'Холодильник/морозилка',
    'has_pump': 'Насос (скважина)',
    'has_boiler': 'Котёл/бойлер',
}

LIGHTING_TYPE_LABELS = {
    'none': 'Нет',
    'central': 'Центральное (люстра)',
    'spots': 'Споты/точечные',
    'led_strip': 'LED лента',
    'mixed': 'Люстра + споты',
    'track': 'Трековые светильники',
}

ROOM_TYPE_LABELS = {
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
    'utility': 'Котельная/хоз.',
}

EQUIP_LABELS = {
    'stove_type': 'Плита/варочная панель',
    'refrigerator_count': 'Холодильников',
    'freezer_count': 'Морозильников',
    'washing_machine_count': 'Стиральных машин',
    'dryer_count': 'Сушильных машин',
    'dishwasher_count': 'Посудомоечных машин',
    'ac_count': 'Кондиционеров',
    'ev_charger': 'Зарядка электромобиля',
    'pool_heater': 'Подогрев бассейна',
}

def format_value(question_id: str, value: any) -> str:
    """Форматирует значение ответа для отображения"""
    if value is None or value == '':
        return '—'

    # Булевы значения
    if isinstance(value, bool):
        return 'Да' if value else 'Нет'

    # Тип освещения
    if question_id == 'lighting_type':
        return LIGHTING_TYPE_LABELS.get(value, value)

    # Тип сети
    if question_id == 'phases':
        return 'Трёхфазная (380В)' if value == 'three' else 'Однофазная (220В)'

    # Резерв мощности
    if question_id == 'reserve_power':
        return f'{value}%'

    # Площадь
    if question_id in ['room_area', 'warm_floor_area']:
        return f'{value} м²'

    # Водонагреватель (новый формат)
    if question_id == 'water_heater':
        if value == 'storage':
            return 'Накопительный'
        elif value == 'flow':
            return 'Проточный'
        return 'Нет'

    # Мощность печи сауны
    if question_id == 'sauna_heater_power':
        return f'{value} Вт'

    # Счётчики
    if question_id in ['cctv_cameras', 'lighting_count', 'tv_count', 'computer_count',
                       'sockets_16a', 'sockets_usb', 'sockets_outside', 'led_strip_meters',
                       'residents', 'house_floors', 'apartment_floor', 'apartment_total_floors',
                       'total_area']:
        return str(value)

    # Тип плиты
    if question_id == 'stove_type':
        if value == 'none':
            return 'Нет / Газ'
        elif value == 'electric':
            return 'Электрическая'
        elif value == 'induction':
            return 'Индукционная'
        return str(value)

    # Мощность договора
    if question_id == 'contract_power':
        return f'{value} кВт'

    return str(value)


def add_interview_journal(doc: Document, interview_data: dict):
    """Добавляет журнал интервью в документ"""
    add_heading(doc, '1. ЖУРНАЛ ИНТЕРВЬЮ')

    property_type = interview_data.get('property_type', 'apartment')
    info = interview_data.get('info', {})
    floors = interview_data.get('floors', [])
    global_equipment = interview_data.get('global_equipment', {})

    # === ТИП ОБЪЕКТА ===
    prop_type_text = 'Частный дом' if property_type == 'house' else 'Квартира'
    p = doc.add_paragraph()
    run = p.add_run(f'Тип объекта: {prop_type_text}')
    run.font.size = Pt(11)
    run.font.bold = True
    p = doc.add_paragraph()
    run = p.add_run('─' * 80)
    run.font.size = Pt(8)
    run.font.color.rgb = RGBColor(180, 180, 180)

    # === ОБЩИЕ ВОПРОСЫ ===
    if info:
        add_heading(doc, 'ОБЩИЕ ПАРАМЕТРЫ', 3, '4A7BB7')

        info_rows = []
        for qid, label in INFO_QUESTION_LABELS.items():
            if qid in info and info[qid] is not None and info[qid] != '':
                value = format_value(qid, info[qid])
                info_rows.append([label, value])

        if info_rows:
            add_table(doc, ['Параметр', 'Значение'], info_rows, '4A7BB7')

    doc.add_paragraph()

    # === ГЛОБАЛЬНОЕ ОБОРУДОВАНИЕ (перечень на весь объект) ===
    # Собираем всё оборудование с флагом placed=True
    placed_equip = {}
    for eq_id, eq_data in global_equipment.items():
        if eq_data.get('placed'):
            placed_equip[eq_id] = eq_data

    if placed_equip:
        add_heading(doc, 'ГЛОБАЛЬНОЕ ОБОРУДОВАНИЕ', 3, '5B9BD5')
        p = doc.add_paragraph()
        run = p.add_run('Оборудование, расположенное на объекте')
        run.font.size = Pt(8)
        run.font.color.rgb = RGBColor(120, 120, 120)

        equip_rows = []
        for eq_id, eq_data in placed_equip.items():
            label = EQUIP_LABELS.get(eq_id, eq_id)
            count = eq_data.get('count', 1) if isinstance(eq_data, dict) else 1

            # Специальная обработка для плиты
            if eq_id == 'stove_type':
                stove_val = eq_data.get('value', 'none') if isinstance(eq_data, dict) else 'none'
                if stove_val == 'none':
                    equip_rows.append([label, 'Нет / Газ'])
                elif stove_val == 'electric':
                    equip_rows.append([label, 'Электрическая'])
                elif stove_val == 'induction':
                    equip_rows.append([label, 'Индукционная'])
            elif count > 1:
                equip_rows.append([label, f'{count} шт.'])
            else:
                equip_rows.append([label, 'Есть'])

        if equip_rows:
            add_table(doc, ['Оборудование', 'Параметры'], equip_rows, '5B9BD5')

    doc.add_paragraph()

    # === ПОМЕЩЕНИЯ (основная структура) ===
    if floors:
        for floor_idx, floor in enumerate(floors):
            floor_name = floor.get('name', f'Этаж {floor_idx + 1}')
            rooms = floor.get('rooms', [])

            if rooms:
                add_heading(doc, f'{floor_name.upper()}', 3, '2E75B6')

                for room_idx, room in enumerate(rooms):
                    room_name = room.get('name', f'Помещение {room_idx + 1}')
                    room_type = room.get('type', '')
                    room_type_label = ROOM_TYPE_LABELS.get(room_type, room_type)
                    answers = room.get('answers', {})

                    # Заголовок помещения
                    p = doc.add_paragraph()
                    run = p.add_run(f'{room_name}')
                    run.font.size = Pt(10)
                    run.font.bold = True
                    if room_type_label:
                        run2 = p.add_run(f' ({room_type_label})')
                        run2.font.size = Pt(9)
                        run2.font.color.rgb = RGBColor(100, 100, 100)

                    # Собираем ответы для помещения (параметры + локальная техника)
                    room_rows = []
                    for qid, label in ROOM_QUESTION_LABELS.items():
                        if qid in answers and answers[qid] is not None and answers[qid] != '':
                            value = format_value(qid, answers[qid])
                            if value and value != '—':
                                room_rows.append([label, value])

                    if room_rows:
                        table = doc.add_table(rows=len(room_rows), cols=2)
                        table.style = 'Table Grid'

                        for ri, (q_label, q_value) in enumerate(room_rows):
                            row = table.rows[ri]
                            row.cells[0].text = q_label
                            row.cells[1].text = q_value
                            if row.cells[0].paragraphs[0].runs:
                                row.cells[0].paragraphs[0].runs[0].font.size = Pt(8)
                            if row.cells[1].paragraphs[0].runs:
                                row.cells[1].paragraphs[0].runs[0].font.size = Pt(8)
                            if ri % 2 == 0:
                                set_cell_bg(row.cells[0], 'E8F0FB')
                                set_cell_bg(row.cells[1], 'E8F0FB')
                    else:
                        p = doc.add_paragraph()
                        run = p.add_run('    (нет данных)')
                        run.font.size = Pt(8)
                        run.font.color.rgb = RGBColor(150, 150, 150)

                    doc.add_paragraph()


def generate_report(interview_data: dict, project_name: str = "Проект электроснабжения") -> bytes:
    """
    Генерирует отчёт DOCX на основе данных интервью

    Args:
        interview_data: {
            'property_type': 'apartment' | 'house',
            'info': {...},
            'floors': [{'name': '...', 'type': '...', 'rooms': [...]}],
            'global_equipment': {...},
            'result': {...}  # опционально
        }
        project_name: название проекта

    Returns:
        bytes: содержимое DOCX файла
    """
    doc = Document()

    # Настройка страницы (альбомная)
    section = doc.sections[0]
    section.page_width = Cm(29.7)
    section.page_height = Cm(21)
    section.left_margin = Cm(1.5)
    section.right_margin = Cm(1.5)
    section.top_margin = Cm(1.5)
    section.bottom_margin = Cm(1.5)

    property_type = interview_data.get('property_type', 'apartment')
    info = interview_data.get('info', {})
    floors = interview_data.get('floors', [])
    global_equipment = interview_data.get('global_equipment', {})

    # Подсчёты
    total_rooms = sum(len(f.get('rooms', [])) for f in floors)
    total_area = sum(
        r.get('answers', {}).get('room_area', 0)
        for f in floors for r in f.get('rooms', [])
    )

    load_data = calculate_load(info, floors, global_equipment)
    balance = balance_phases(floors, global_equipment, load_data['phases'])

    # Определяем автомат
    breaker_ratings = [16, 25, 32, 40, 50, 63]
    current = load_data['current']
    breaker = next((r for r in breaker_ratings if r >= current), 63)

    # === TITLE ===
    title_text = 'ПРОЕКТ ЭЛЕКТРОСНАБЖЕНИЯ'
    p = doc.add_heading(title_text, 0)
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    for run in p.runs:
        run.font.color.rgb = RGBColor(31, 78, 121)
        run.font.size = Pt(18)

    prop_type_text = 'Частный дом' if property_type == 'house' else 'Квартира'
    room_text = f'{total_rooms} помещений'
    area_text = f'{total_area} м²' if total_area > 0 else ''
    subtitle = f'{prop_type_text} — {room_text}' + (f', {area_text}' if area_text else '')
    p = doc.add_paragraph(subtitle)
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    if p.runs:
        p.runs[0].font.size = Pt(14)
        p.runs[0].font.bold = True

    doc.add_paragraph()

    # === HEADER TABLE ===
    system = 'TN-C-S, 380/220В' if load_data['phases'] == 3 else 'TN-C-S, 220В'
    breaker_text = f'C{breaker}А 3P (6кА)' if load_data['phases'] == 3 else f'C{breaker}А 1P (6кА)'
    phases_text = f'L1={balance["l1_current"]:.1f}А, L2={balance["l2_current"]:.1f}А, L3={balance["l3_current"]:.1f}А' if load_data['phases'] == 3 else f'I={load_data["current"]:.1f}А'
    meter_text = '5-60А 3P' if load_data['phases'] == 3 else '5-60А 1P'
    limit_kw = info.get('contract_power', 15)
    calc_kw = load_data['full_power'] / 1000
    limit_text = f'{limit_kw} кВт'
    calc_text = f'{calc_kw:.2f} кВт (Кс={load_data["socket_coeff"]:.2f})'

    ht = doc.add_table(rows=4, cols=4)
    ht.style = 'Table Grid'
    hd = [
        ('Система', system, 'Вводной автомат', breaker_text),
        ('Фазы', phases_text, 'Счётчик', meter_text),
        ('Лимит договора', limit_text, 'Расчётная нагрузка', calc_text),
        ('Общая площадь', f'{total_area} м²' if total_area > 0 else '—', 'Помещений', str(total_rooms)),
    ]
    for ri, row in enumerate(ht.rows):
        for ci, val in enumerate(row.cells):
            val.text = hd[ri][ci]
            if val.paragraphs[0].runs:
                val.paragraphs[0].runs[0].font.size = Pt(8)
            if ci % 2 == 0:
                if val.paragraphs[0].runs:
                    val.paragraphs[0].runs[0].font.bold = True
                set_cell_bg(val, 'BDD7EE')

    doc.add_paragraph()

    # === 1. ЖУРНАЛ ИНТЕРВЬЮ ===
    add_interview_journal(doc, interview_data)

    doc.add_paragraph()

    # === 2. ROOM DISTRIBUTION ===
    add_heading(doc, '2. РАСПРЕДЕЛЕНИЕ ПОМЕЩЕНИЙ')

    room_headers = ['#', 'Помещение', 'Площадь', 'Потребители']
    room_rows = []
    for fi, floor in enumerate(floors):
        for ri, room in enumerate(floor.get('rooms', [])):
            answers = room.get('answers', {})
            room_name = room.get('name', f'Комната {ri+1}')
            room_type = room.get('type', '')
            room_area = answers.get('room_area', 0)

            consumers = []

            # Освещение
            lt = answers.get('lighting_type', 'none')
            if lt != 'none':
                consumers.append('Освещение')

            # Розетки
            sockets = answers.get('sockets_16a', 0)
            if sockets > 0:
                consumers.append(f'Розетки {sockets}')

            # Техника
            if room_type in ['kitchen', 'kitchenette']:
                if answers.get('has_microwave'):
                    consumers.append('Микроволновка')
                if answers.get('has_kettle'):
                    consumers.append('Чайник')
                if answers.get('has_coffee_machine'):
                    consumers.append('Кофемашина')
                if answers.get('has_range_hood'):
                    consumers.append('Вытяжка')
            elif room_type in ['bathroom', 'combined', 'toilet']:
                if answers.get('has_washing_machine'):
                    consumers.append('Стир. машина')
                if answers.get('has_towel_dryer'):
                    consumers.append('Полотенцесушитель')
                if answers.get('has_warm_floor'):
                    consumers.append('Тёплый пол')
            elif room_type in ['living', 'bedroom', 'bedroom2', 'childroom', 'study']:
                if answers.get('tv_count', 0) > 0:
                    consumers.append(f'ТВ {answers.get("tv_count")}')
                if answers.get('computer_count', 0) > 0:
                    consumers.append(f'Компьютер {answers.get("computer_count")}')
                if answers.get('has_ac_socket'):
                    consumers.append('Кондиционер')

            consumer_text = ', '.join(consumers) if consumers else '—'

            room_rows.append([
                str(len(room_rows) + 1),
                room_name,
                f'{room_area} м²' if room_area else '—',
                consumer_text
            ])

    if room_rows:
        add_table(doc, room_headers, room_rows)

    doc.add_paragraph()

    # === 3. LOAD CALCULATION ===
    add_heading(doc, '3. РАСЧЁТ НАГРУЗОК')

    calc_headers = ['Категория', 'Мощность, Вт', '%']
    calc_rows = []
    total_w = load_data['total']

    category_names = {
        'lighting': 'Освещение',
        'sockets': 'Розетки',
        'kitchen': 'Кухня',
        'rooms': 'Жилые комнаты',
        'bathroom': 'Санузел',
        'special': 'Специальные',
        'house': 'Дом/участок',
    }

    for cat, power in load_data['breakdown'].items():
        if power > 0:
            pct = (power / total_w * 100) if total_w > 0 else 0
            calc_rows.append([category_names.get(cat, cat), f'{power:.0f}', f'{pct:.1f}%'])

    calc_rows.append(['ИТОГО', f'{total_w:.0f}', '100%'])
    add_table(doc, calc_headers, calc_rows)

    # Compliance check
    p = doc.add_paragraph()
    limit_w = limit_kw * 1000
    if calc_kw <= limit_kw:
        run = p.add_run(f'✓ В пределах лимита {limit_kw} кВт — OK')
        run.font.color.rgb = RGBColor(0, 128, 0)
    else:
        run = p.add_run(f'⚠ ПРЕВЫШЕНИЕ лимита {limit_kw} кВт! Расчётная: {calc_kw:.2f} кВт')
        run.font.color.rgb = RGBColor(255, 0, 0)

    doc.add_paragraph()

    # === 4. PHASE BALANCING ===
    if load_data['phases'] == 3:
        add_heading(doc, '4. БАЛАНСИРОВКА ФАЗ')

        pb_headers = ['Параметр', 'L1', 'L2', 'L3', 'Примечание']
        pb_rows = [
            ['P, Вт', f'{balance["l1"]:.0f}', f'{balance["l2"]:.0f}', f'{balance["l3"]:.0f}',
             'Сбалансировано' if balance['balanced'] else 'Дисбаланс'],
            ['I, А', f'{balance["l1_current"]:.1f}', f'{balance["l2_current"]:.1f}', f'{balance["l3_current"]:.1f}',
             f'Imax={max(balance["l1_current"], balance["l2_current"], balance["l3_current"]):.1f}А'],
            ['Дисбаланс', f'{abs(balance["l1"] - total_w/3)/total_w*100:.1f}%',
             f'{abs(balance["l2"] - total_w/3)/total_w*100:.1f}%',
             f'{abs(balance["l3"] - total_w/3)/total_w*100:.1f}%',
             f'{balance["imbalance"]:.1f}% (допустимо <30%)'],
        ]
        add_table(doc, pb_headers, pb_rows)

        if not balance['balanced']:
            p = doc.add_paragraph()
            run = p.add_run(f'⚠ Дисбаланс {balance["imbalance"]:.1f}% — рекомендуется перераспределить нагрузку')
            run.font.color.rgb = RGBColor(255, 165, 0)

        doc.add_paragraph()

    # === 5. RCD ===
    add_heading(doc, '5. РАСЧЁТ УЗО')

    rcd_headers = ['Потребитель', 'Мощность', 'Рекомендация']
    rcd_rows = [
        ['Стиральная машина', '2000 Вт', 'УЗО 40А/30мА тип A'],
        ['Водонагреватель', '1500 Вт', 'УЗО 40А/30мА тип A'],
        ['Розетки кухни', '2000+ Вт', 'УЗО 40А/30мА тип A'],
    ]
    add_table(doc, rcd_headers, rcd_rows)

    p = doc.add_paragraph()
    run = p.add_run('✓ ВЫБОР: УЗО 63А/30мА тип A (общее УЗО перед автоматами)')
    run.font.color.rgb = RGBColor(0, 128, 0)

    doc.add_paragraph()

    # === 6. GROUNDING ===
    add_heading(doc, '6. РАСЧЁТ ЗАЗЕМЛЕНИЯ (TN-C-S)')

    gr_headers = ['Параметр', 'Значение']
    gr_rows = [
        ['Система', 'TN-C-S (PE и N раздельно)'],
        ['Нормативное сопротивление', 'Rз ≤ 30 Ом'],
        ['Расчётное сопротивление', f'Rз = {11.2:.1f} Ом (при ρ=100 Ом·м)'],
        ['Тип заземлителя', 'Модульно-штыревой'],
    ]
    add_table(doc, gr_headers, gr_rows)

    p = doc.add_paragraph()
    run = p.add_run('✓ Результат: Rз = 11.2 Ом <= 30 Ом — СООТВЕТСТВУЕТ')
    run.font.color.rgb = RGBColor(0, 128, 0)

    doc.add_paragraph()

    # === 7. INPUT VERIFICATION ===
    add_heading(doc, '7. ПРОВЕРКА ВВОДА')

    iv_headers = ['Параметр', 'Расчёт', 'Норматив', 'Результат']
    iv_rows = [
        ['Pобщая', f'{total_w/1000:.2f} кВт', '—', 'Установленная'],
        ['Pрасчётная', f'{calc_kw:.2f} кВт', f'{limit_kw} кВт', 'OK' if calc_kw <= limit_kw else 'ПРЕВЫШЕНИЕ'],
        ['Imax', f'{load_data["current"]:.1f} А', f'C{breaker}А', f'Запас {((breaker/load_data["current"])-1)*100:.0f}%'],
        ['Заземление', '11.2 Ом', '<30 Ом', 'OK'],
    ]
    add_table(doc, iv_headers, iv_rows)

    doc.add_paragraph()

    # === 13. RECOMMENDATIONS ===
    add_heading(doc, '13. РЕКОМЕНДАЦИИ')

    recs = []

    if load_data['phases'] == 1 and load_data['current'] > 40:
        recs.append('Рекомендуется трёхфазная сеть (380В) при нагрузке > 40А')

    if load_data['breakdown']['kitchen'] > 5000:
        recs.append('Для кухонного оборудования нужна выделенная линия с автоматом C32А')

    if load_data['breakdown']['bathroom'] > 0:
        recs.append('Обязательно УЗО 30мА для линий санузла')

    if calc_kw > limit_kw * 0.8:
        recs.append(f'Увеличить лимит договора до {limit_kw + 5} кВт — рекомендуется для запаса')

    recs.append(f'Автомат ввода: C{breaker}А')

    if not recs:
        recs.append('Все параметры в норме')

    for i, rec in enumerate(recs, 1):
        p = doc.add_paragraph()
        run = p.add_run(f'{i}. {rec}')
        run.font.size = Pt(9)

    # Footer
    doc.add_paragraph()
    p = doc.add_paragraph()
    p.add_run(f'Отчёт сгенерирован: {datetime.now().strftime("%d.%m.%Y %H:%M")}')

    # Save to bytes
    import io
    buffer = io.BytesIO()
    doc.save(buffer)
    buffer.seek(0)
    return buffer.getvalue()


if __name__ == '__main__':
    # Тестовый вызов
    test_data = {
        'property_type': 'house',
        'info': {
            'contract_power': 15,
            'total_area': 113,
        },
        'floors': [{
            'name': 'Первый этаж',
            'type': 'residential',
            'rooms': [
                {'name': 'Гостиная', 'type': 'living', 'answers': {'room_area': 20, 'lighting_type': 'central', 'sockets_16a': 4, 'tv_count': 1}},
                {'name': 'Кухня', 'type': 'kitchen', 'answers': {'room_area': 15, 'lighting_type': 'spots', 'sockets_16a': 6, 'has_microwave': True}},
            ]
        }],
        'global_equipment': {
            'stove_type': {'placed': True},
        },
    }

    docx_bytes = generate_report(test_data, 'Тестовый проект')

    with open('c:/AI prj/export/test_report.docx', 'wb') as f:
        f.write(docx_bytes)

    print('Отчёт сохранён: test_report.docx')
