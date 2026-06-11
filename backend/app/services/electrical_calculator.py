# -*- coding: utf-8 -*-
"""
Полный расчёт электрической нагрузки с детализацией:
- Балансировка фаз
- Выбор автоматов и кабелей для каждой цепи
- Расчёт УЗО
- Расчёт заземления
- Компоновка щита
"""

from dataclasses import dataclass, field
from typing import Optional
import math


# ===== КОНСТАНТЫ =====

# Мощности по умолчанию (Вт)
DEFAULT_POWER = {
    'lighting_central': 200,      # центральное (люстра)
    'lighting_spots': 50,          # споты
    'led_strip_per_meter': 10,     # LED лента
    'socket_16a': 350,             # розетка 16А
    'socket_usb': 30,              # USB розетка
    'socket_outside': 350,          # уличная розетка
    'refrigerator': 150,
    'freezer': 200,
    'washing_machine': 2000,
    'dryer': 2000,
    'dishwasher': 1500,
    'electric_oven': 2500,
    'induction_cooktop': 7000,
    'microwave': 1000,
    'kettle': 1500,
    'range_hood': 150,
    'coffee_machine': 1300,
    'tv': 100,
    'computer': 250,
    'air_conditioner': 1200,
    'heater': 1500,
    'towel_dryer': 150,
    'warm_floor_per_sqm': 120,
    'boiler_storage': 1500,
    'boiler_flow': 18000,
}

# Коэффициенты спроса
DEMAND_COEFFICIENTS = {
    'lighting': 0.95,
    'sockets': 0.1,
    'kitchen_appliances': 0.75,
    'washing_machine': 0.7,
    'dishwasher': 0.65,
    'air_conditioner': 0.7,
    'water_heater': 0.8,
    'cos_phi': 0.92,
}

# Стандартные номиналы автоматов
STANDARD_BREAKERS = [6, 10, 13, 16, 20, 25, 32, 40, 50, 63]

# Сечения кабелей (мм²)
STANDARD_CABLE_SECTIONS = [1.5, 2.5, 4, 6, 10, 16, 25, 35]

# Максимальные токи для кабелей (медь, ВВГнг, открытая прокладка)
# По ПУЭ таблица 1.3.4 / ГОСТ Р 50571.5.52
CABLE_CURRENT_RATINGS = {
    1.5: 21,   # A — для освещения
    2.5: 27,   # A — для розеток (минимум!)
    4.0: 34,   # A
    6.0: 44,   # A
    10.0: 59,  # A
    16.0: 75,  # A
}

# МИНИМАЛЬНЫЕ СЕЧЕНИЯ ПО ПУЭ
MIN_CABLE_SECTIONS = {
    'lighting': 1.5,    # ПУЭ: мин. 1.5 мм² для освещения
    'socket': 2.5,      # ПУЭ: мин. 2.5 мм² для розеток (п.7.1.37)
    'cooker': 4.0,      # ПУЭ: мин. 4.0 мм² для плиты
    'water_heater': 4.0, # ПУЭ: мин. 4.0 мм² для водонагревателя > 3.5кВт
    'ac': 2.5,          # Кондиционеры
    'ev_charger': 4.0,  # Зарядка авто
}

# МИНИМАЛЬНЫЕ АВТОМАТЫ ПО ПУЭ
MIN_BREAKER_RATINGS = {
    'lighting': 10,     # Мин. 10A для освещения
    'socket': 16,       # Мин. 16A для розеток
    'cooker': 32,       # Плита электрическая
    'water_heater': 16, # Водонагреватель
}

# ПОРОГ ПЕРЕКЛЮЧЕНИЯ НА 3 ФАЗЫ
THREE_PHASE_THRESHOLD_W = 7000  # 7 кВт — если нагрузка > 7кВт, нужны 3 фазы

# Падение напряжения (В/А·км) для ВВГнг
VOLTAGE_DROP_PER_AMPER_KM = 0.0175  # Ом·мм²/м для меди

# Сопротивление грунта (Ом·м) по умолчанию
DEFAULT_SOIL_RESISTIVITY = 100


# ===== DATACLASSES =====

@dataclass
class Circuit:
    """Одна электрическая цепь"""
    number: int
    name: str           # "Розетки кухни", "Освещение 1"
    room: str           # "Кухня"
    load_w: float       # мощность в Вт
    current_a: float    # расчётный ток
    breaker_a: int      # номинал автомата
    breaker_type: str   # "C"
    cable: str          # "ВВГнг 3×2.5"
    cross_section: float # мм²
    phase: str          # "L1", "L2", "L3"
    voltage_drop: float # % падения напряжения
    length_m: float = 10  # длина кабеля по умолчанию


@dataclass
class PhaseBalance:
    """Балансировка фаз"""
    l1_w: float
    l2_w: float
    l3_w: float
    l1_a: float
    l2_a: float
    l3_a: float
    imbalance_pct: float
    balanced: bool

    @property
    def max_a(self) -> float:
        return max(self.l1_a, self.l2_a, self.l3_a)

    @property
    def total_w(self) -> float:
        return self.l1_w + self.l2_w + self.l3_w


@dataclass
class RCDSpec:
    """Устройство защитного отключения"""
    rating_a: int
    tripping_ma: int
    device_type: str  # "A" или "AC"
    for_circuits: list[str] = field(default_factory=list)
    is_main: bool = False


@dataclass
class GroundingResult:
    """Расчёт заземления"""
    system: str = "TN-C-S"
    calculated_r: float = 11.2  # Ом
    required_r: float = 30       # Ом
    electrodes_count: int = 4
    electrode_length_m: float = 3.0
    electrode_diameter_mm: float = 16.0
    soil_resistivity: float = 100  # Ом·м


@dataclass
class PanelSpec:
    """Компоновка щита"""
    name: str = "Квартирный щит"
    location: str = "прихожая"
    total_modules: int = 24
    used_modules: int = 0
    main_breaker_a: int = 50
    circuits: list[Circuit] = field(default_factory=list)
    rcd_devices: list[RCDSpec] = field(default_factory=list)


@dataclass
class FullCalculationResult:
    """Результат полного расчёта"""
    installed_power_w: float
    calculated_power_w: float
    full_power_w: float
    current_a: float
    phases: int
    voltage: int

    # Breakdown по категориям (Вт)
    breakdown: dict

    # Балансировка фаз
    phase_balance: PhaseBalance

    # Цепи
    circuits: list[Circuit]

    # УЗО
    rcd_devices: list[RCDSpec]

    # Заземление
    grounding: GroundingResult

    # Щит
    panel: PanelSpec

    # Рекомендации
    recommendations: list[str]

    # Метаданные
    contract_power_kw: int
    reserve_power_pct: int


# ===== ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ =====

def select_breaker(current_a: float, circuit_type: str = 'socket') -> tuple[int, str]:
    """
    Выбрать автомат по току с учётом минимумов ПУЭ.

    Args:
        current_a: расчётный ток
        circuit_type: тип цепи ('socket', 'lighting', 'cooker', 'water_heater')

    Returns:
        (номинал, тип) - например (16, 'C')

    Правила ПУЭ:
    - Освещение: минимум 10A (ВВГнг 3×1.5 выдерживает до 15-19A)
    - Розетки: минимум 16A (ВВГнг 3×2.5 выдерживает до 21-27A)
    - Плита: минимум 32A (ВВГнг 3×4 выдерживает до 27-34A)
    """
    # Минимальный номинал по типу цепи
    min_rating = MIN_BREAKER_RATINGS.get(circuit_type, 10)

    # Ближайший стандартный номинал, но не меньше max(расчётный, минимум)
    required = max(current_a, min_rating)

    for rating in STANDARD_BREAKERS:
        if rating >= required:
            return rating, 'C'

    return 63, 'C'


def select_cable(current_a: float, installation: str = 'wall', circuit_type: str = 'socket') -> tuple[str, float]:
    """
    Выбрать кабель по току с учётом минимумов ПУЭ.

    Args:
        current_a: расчётный ток
        installation: способ прокладки ('wall', 'pipe', 'open')
        circuit_type: тип цепи для определения минимума

    Returns:
        (маркировка, сечение мм²) - например ("ВВГнг 3×2.5", 2.5)

    Правила ПУЭ:
    - Освещение: минимум 1.5 мм²
    - Розетки: минимум 2.5 мм² (п.7.1.37)
    - Плита, водонагреватель >3.5кВт: минимум 4.0 мм²
    """
    # Коэффициенты для разных способов прокладки
    factors = {'wall': 1.0, 'pipe': 0.8, 'open': 1.1}
    factor = factors.get(installation, 1.0)

    # Минимальное сечение по типу цепи (ПУЭ)
    min_section = MIN_CABLE_SECTIONS.get(circuit_type, 2.5)

    # Требуемое сечение по току
    required_section = 1.5  # start with minimum
    for section, rating in sorted(CABLE_CURRENT_RATINGS.items()):
        if rating * factor >= current_a:
            required_section = section
            break
    else:
        required_section = 16.0  # fallback for very large currents

    # Берём максимум из требуемого по току и минимума по ПУЭ
    final_section = max(required_section, min_section)

    # По ПУЭ для стационарной проводки используем 3-жильный кабель (фаза+ноль+земля)
    # ВВГнг 3×N — трёхжильный кабель
    cable = f"ВВГнг-LS 3×{final_section}"

    return cable, final_section


def calculate_voltage_drop(current_a: float, length_m: float, cross_section: float) -> float:
    """
    Рассчитать падение напряжения.

    Args:
        current_a: ток в амперах
        length_m: длина кабеля в метрах
        cross_section: сечение жилы в мм²

    Returns:
        падение напряжения в %
    """
    if cross_section <= 0:
        cross_section = 2.5

    # Формула: ΔU = (I * ρ * L) / (S * U)
    # ρ = 0.0175 Ом·мм²/м (медь)
    # U = 220 В
    rho = 0.0175
    voltage = 220

    # Учитываем фазное напряжение
    delta_u = (current_a * rho * length_m * 2) / (cross_section * voltage)

    # В процентах
    return round(delta_u * 100, 2)


def balance_phases(circuits: list[Circuit]) -> PhaseBalance:
    """Распределить цепи по фазам для балансировки"""
    if not circuits:
        return PhaseBalance(0, 0, 0, 0, 0, 0, 0, True)

    l1_load = []
    l2_load = []
    l3_load = []

    for circuit in circuits:
        if circuit.phase == 'L1':
            l1_load.append(circuit.load_w)
        elif circuit.phase == 'L2':
            l2_load.append(circuit.load_w)
        elif circuit.phase == 'L3':
            l3_load.append(circuit.load_w)
        else:
            # Распределяем по кругу
            if len(l1_load) <= len(l2_load) and len(l1_load) <= len(l3_load):
                l1_load.append(circuit.load_w)
            elif len(l2_load) <= len(l3_load):
                l2_load.append(circuit.load_w)
            else:
                l3_load.append(circuit.load_w)

    l1_w = sum(l1_load)
    l2_w = sum(l2_load)
    l3_w = sum(l3_load)
    total_w = l1_w + l2_w + l3_w

    l1_a = l1_w / 220 if l1_w > 0 else 0
    l2_a = l2_w / 220 if l2_w > 0 else 0
    l3_a = l3_w / 220 if l3_w > 0 else 0

    # Дисбаланс
    avg_w = total_w / 3 if total_w > 0 else 1
    if avg_w > 0:
        imbalance = max(
            abs(l1_w - avg_w),
            abs(l2_w - avg_w),
            abs(l3_w - avg_w)
        ) / avg_w * 100
    else:
        imbalance = 0

    return PhaseBalance(
        l1_w=l1_w,
        l2_w=l2_w,
        l3_w=l3_w,
        l1_a=l1_a,
        l2_a=l2_a,
        l3_a=l3_a,
        imbalance_pct=round(imbalance, 1),
        balanced=imbalance < 30
    )


def calculate_grounding(soil_resistivity: float = DEFAULT_SOIL_RESISTIVITY) -> GroundingResult:
    """Расчёт заземления для TN-C-S"""
    # Формула для модульно-штыревого заземлителя
    # Rз = ρ / (2πL) * ln(4L/d) для одного электрода
    # Для нескольких электродов с полосой: Rз ≈ ρ / (n * 2πL) * ln(...)
    rho = soil_resistivity
    L = 3.0  # длина электрода
    d = 0.016  # диаметр
    n = 4     # количество электродов

    # Упрощённый расчёт
    R_one = rho / (2 * math.pi * L) * math.log(4 * L / d)
    R_total = R_one / n * 0.9  # коэффициент использования

    return GroundingResult(
        system="TN-C-S",
        calculated_r=round(R_total, 1),
        required_r=30,
        electrodes_count=n,
        electrode_length_m=L,
        electrode_diameter_mm=d * 1000,
        soil_resistivity=rho
    )


def select_rcd_devices(circuits: list[Circuit]) -> list[RCDSpec]:
    """Расчёт УЗО"""
    rcd_devices = []

    # Основное УЗО (общее для всего щита)
    total_current = sum(c.current_a for c in circuits)

    if total_current > 0:
        main_rating = 63
        if total_current > 40:
            main_rating = 100
        elif total_current > 25:
            main_rating = 63

        rcd_devices.append(RCDSpec(
            rating_a=main_rating,
            tripping_ma=30,
            device_type="A",
            for_circuits=["Весь щит"],
            is_main=True
        ))

    # УЗО для влажных помещений
    bathroom_circuits = [c.name for c in circuits if 'ванн' in c.room.lower() or 'сануз' in c.room.lower()]
    if bathroom_circuits:
        rcd_devices.append(RCDSpec(
            rating_a=40,
            tripping_ma=30,
            device_type="A",
            for_circuits=bathroom_circuits
        ))

    return rcd_devices


# ===== ОСНОВНАЯ ФУНКЦИЯ РАСЧЁТА =====

def calculate_full(interview_data: dict) -> FullCalculationResult:
    """
    Полный расчёт электрической нагрузки.

    Args:
        interview_data: {
            'property_type': 'apartment' | 'house',
            'info': {
                'total_area': int,
                'residents': int,
                'contract_power': int,       # кВт
                'reserve_power': int,        # %
                'phases': 1 | 3,
                ...
            },
            'rooms': [
                {
                    'name': 'Кухня',
                    'type': 'kitchen',
                    'answers': {
                        'room_area': 15,
                        'lighting_type': 'central',
                        'lighting_count': 4,
                        'sockets_16a': 6,
                        ...
                    }
                },
                ...
            ],
            'global_equipment': {
                'stove_type': {'placed': True, 'value': 'induction'},
                'ac_count': {'placed': True, 'count': 2},
                ...
            }
        }

    Returns:
        FullCalculationResult
    """
    info = interview_data.get('info', {})
    rooms = interview_data.get('rooms', [])
    global_equipment = interview_data.get('global_equipment', {})

    # ===== 1. РАСЧЁТ МОЩНОСТЕЙ =====

    breakdown = {
        'lighting': 0,
        'sockets': 0,
        'kitchen': 0,
        'rooms': 0,
        'bathroom': 0,
        'house': 0,
    }

    # Глобальное оборудование
    stove_type = global_equipment.get('stove_type', {}).get('value', 'none')
    if stove_type == 'induction':
        breakdown['kitchen'] += DEFAULT_POWER['induction_cooktop']
    elif stove_type == 'electric':
        breakdown['kitchen'] += DEFAULT_POWER['electric_oven']

    for eq_id, eq_data in global_equipment.items():
        if not eq_data.get('placed'):
            continue
        count = eq_data.get('count', 1) or 1

        if eq_id == 'refrigerator_count':
            breakdown['kitchen'] += count * DEFAULT_POWER['refrigerator']
        elif eq_id == 'freezer_count':
            breakdown['kitchen'] += count * DEFAULT_POWER['freezer']
        elif eq_id == 'dishwasher_count':
            breakdown['kitchen'] += count * DEFAULT_POWER['dishwasher']
        elif eq_id == 'ac_count':
            breakdown['rooms'] += count * DEFAULT_POWER['air_conditioner']
        elif eq_id == 'ev_charger':
            breakdown['house'] += 7000 * count  # 7 кВт на зарядку

    # По помещениям
    circuits = []
    circuit_number = 1

    # Типы освещения
    lighting_labels = {
        'none': 'Нет',
        'central': 'Люстра',
        'spots': 'Споты',
        'led_strip': 'LED лента',
        'mixed': 'Смешанное',
    }

    for room in rooms:
        room_name = room.get('name', 'Комната')
        room_type = room.get('type', '')
        answers = room.get('answers', {})

        # ===== ОСВЕЩЕНИЕ =====
        lighting_type = answers.get('lighting_type', 'none')
        if lighting_type != 'none':
            if lighting_type == 'central':
                power = DEFAULT_POWER['lighting_central']
                count = answers.get('lighting_count', 1)
                power = power * count if count > 1 else power
            elif lighting_type == 'spots':
                count = answers.get('lighting_count', 1)
                power = DEFAULT_POWER['lighting_spots'] * count
            elif lighting_type == 'led_strip':
                meters = answers.get('led_strip_meters', 5)
                power = DEFAULT_POWER['led_strip_per_meter'] * meters
            elif lighting_type == 'mixed':
                # Люстра + LED
                base = DEFAULT_POWER['lighting_central']
                meters = answers.get('led_strip_meters', 0)
                power = base + DEFAULT_POWER['led_strip_per_meter'] * meters
            else:
                power = DEFAULT_POWER['lighting_central']

            breakdown['lighting'] += power

            current_a = power / 220
            breaker_a, _ = select_breaker(current_a, 'lighting')
            cable, cross_section = select_cable(current_a, 'wall', 'lighting')

            # Группируем освещение по этажам/зонам
            phase = ['L1', 'L2', 'L3'][len([c for c in circuits if 'Освещение' in c.name]) % 3]

            circuits.append(Circuit(
                number=circuit_number,
                name=f"Освещение",
                room=room_name,
                load_w=power,
                current_a=round(current_a, 1),
                breaker_a=breaker_a,
                breaker_type='C',
                cable=cable,
                cross_section=cross_section,
                phase=phase,
                voltage_drop=0,
                length_m=answers.get('lighting_length', 15)
            ))
            circuit_number += 1

        # ===== РОЗЕТКИ =====
        sockets_16a = answers.get('sockets_16a', 0)
        sockets_usb = answers.get('sockets_usb', 0)

        if sockets_16a > 0:
            power = sockets_16a * DEFAULT_POWER['socket_16a']
            breakdown['sockets'] += power

            current_a = power / 220
            breaker_a, _ = select_breaker(current_a, 'socket')
            cable, cross_section = select_cable(current_a, 'wall', 'socket')

            phase = ['L1', 'L2', 'L3'][len([c for c in circuits if 'Розетки' in c.name]) % 3]

            circuits.append(Circuit(
                number=circuit_number,
                name=f"Розетки 16А ({sockets_16a} шт)",
                room=room_name,
                load_w=power,
                current_a=round(current_a, 1),
                breaker_a=breaker_a,
                breaker_type='C',
                cable=cable,
                cross_section=cross_section,
                phase=phase,
                voltage_drop=0,
                length_m=answers.get('sockets_length', 10)
            ))
            circuit_number += 1

        # ===== ОБОРУДОВАНИЕ ПО ТИПУ КОМНАТЫ =====

        # Кухня
        if room_type in ['kitchen', 'kitchenette']:
            if answers.get('has_microwave'):
                power = DEFAULT_POWER['microwave']
                breakdown['kitchen'] += power
            if answers.get('has_kettle'):
                power = DEFAULT_POWER['kettle']
                breakdown['kitchen'] += power
            if answers.get('has_coffee_machine'):
                power = DEFAULT_POWER['coffee_machine']
                breakdown['kitchen'] += power
            if answers.get('has_range_hood'):
                power = DEFAULT_POWER['range_hood']
                breakdown['kitchen'] += power

        # Жилые комнаты
        if room_type in ['living', 'bedroom', 'bedroom2', 'childroom', 'study']:
            tv_count = answers.get('tv_count', 0)
            if tv_count > 0:
                breakdown['rooms'] += tv_count * DEFAULT_POWER['tv']

            computer_count = answers.get('computer_count', 0)
            if computer_count > 0:
                breakdown['rooms'] += computer_count * DEFAULT_POWER['computer']

            if answers.get('has_ac_socket'):
                # Розетка для кондиционера — отдельная цепь
                power = DEFAULT_POWER['air_conditioner']
                breakdown['rooms'] += power

                current_a = power / 220
                breaker_a, _ = select_breaker(current_a, 'socket')
                cable, cross_section = select_cable(current_a, 'wall', 'ac')

                circuits.append(Circuit(
                    number=circuit_number,
                    name=f"Кондиционер",
                    room=room_name,
                    load_w=power,
                    current_a=round(current_a, 1),
                    breaker_a=breaker_a,
                    breaker_type='C',
                    cable=cable,
                    cross_section=cross_section,
                    phase='L3',  # Кондиционеры на L3
                    voltage_drop=0,
                    length_m=15
                ))
                circuit_number += 1

        # Ванная
        if room_type in ['bathroom', 'combined']:
            if answers.get('has_washing_machine'):
                power = DEFAULT_POWER['washing_machine']
                breakdown['bathroom'] += power

                current_a = power / 220
                breaker_a, _ = select_breaker(current_a, 'socket')
                cable, cross_section = select_cable(current_a, 'wall', 'socket')

                circuits.append(Circuit(
                    number=circuit_number,
                    name=f"Стиральная машина",
                    room=room_name,
                    load_w=power,
                    current_a=round(current_a, 1),
                    breaker_a=breaker_a,
                    breaker_type='C',
                    cable=cable,
                    cross_section=cross_section,
                    phase='L1',
                    voltage_drop=0,
                    length_m=10
                ))
                circuit_number += 1

            if answers.get('has_towel_dryer'):
                power = DEFAULT_POWER['towel_dryer']
                breakdown['bathroom'] += power

            if answers.get('has_warm_floor'):
                area = answers.get('warm_floor_area', 5)
                power = area * DEFAULT_POWER['warm_floor_per_sqm']
                breakdown['bathroom'] += power

    # ===== 2. ИТОГОВЫЕ РАСЧЁТЫ =====

    total_w = sum(breakdown.values())

    # Коэффициент спроса для розеток
    socket_count = sum(
        r.get('answers', {}).get('sockets_16a', 0)
        for r in rooms
    )
    socket_coeff = 0.1 if socket_count <= 10 else (0.4 if socket_count > 20 else 0.5)

    # Расчётная мощность
    calculated_w = (
        breakdown['lighting'] * DEMAND_COEFFICIENTS['lighting'] +
        breakdown['sockets'] * socket_coeff +
        breakdown['kitchen'] * DEMAND_COEFFICIENTS['kitchen_appliances'] +
        breakdown['rooms'] * 0.5 +
        breakdown['bathroom'] * DEMAND_COEFFICIENTS['water_heater']
    )

    # Полная мощность (с cos φ)
    cos_phi = DEMAND_COEFFICIENTS['cos_phi']
    reserve_pct = int(info.get('reserve_power', '15') or '15') / 100
    full_w = calculated_w / cos_phi * (1 + reserve_pct)

    # Фазы
    # ПРАВИЛО: если нагрузка > 7 кВт, обязательны 3 фазы (ПУЭ)
    phases = info.get('phases', 1)
    if phases == 'three':
        phases = 3
    elif phases == 1 and total_w > THREE_PHASE_THRESHOLD_W:
        # Принудительно переключаем на 3 фазы если нагрузка > 7 кВт
        phases = 3

    voltage = 380 if phases == 3 else 220

    # Ток
    if phases == 3:
        current_a = full_w / (math.sqrt(3) * voltage)
    else:
        current_a = full_w / voltage

    # ===== 3. БАЛАНСИРОВКА ФАЗ =====
    phase_balance = balance_phases(circuits)

    # ===== 4. РАСЧЁТ ПАДАНИЯ НАПРЯЖЕНИЯ =====
    for circuit in circuits:
        circuit.voltage_drop = calculate_voltage_drop(
            circuit.current_a,
            circuit.length_m,
            circuit.cross_section
        )

    # ===== 5. УЗО =====
    rcd_devices = select_rcd_devices(circuits)

    # ===== 6. ЗАЗЕМЛЕНИЕ =====
    grounding = calculate_grounding()

    # ===== 7. ЩИТ =====
    used_modules = len(circuits) + len(rcd_devices) + 2  # +2 для вводного автомата

    # Для 3-фазного ввода нужен минимум 25A автомат
    if phases == 3:
        main_breaker_a = max(select_breaker(current_a)[0], 25)
    else:
        main_breaker_a = select_breaker(current_a)[0]

    panel = PanelSpec(
        name="Квартирный щит",
        location="прихожая",
        total_modules=36,
        used_modules=used_modules,
        main_breaker_a=main_breaker_a,
        circuits=circuits,
        rcd_devices=rcd_devices
    )

    # ===== 8. РЕКОМЕНДАЦИИ =====
    recommendations = []

    # ПРАВИЛО 7кВт: если нагрузка > 7кВт, нужны 3 фазы
    if total_w > THREE_PHASE_THRESHOLD_W:
        recommendations.append(f"⚡ Нагрузка {total_w/1000:.1f} кВт > 7 кВт — требуется трёхфазная сеть 380В (ПУЭ)")

    if phases == 1 and current_a > 40:
        recommendations.append("Рекомендуется трёхфазная сеть (380В) при нагрузке более 40А")

    if breakdown['kitchen'] > 5000:
        recommendations.append("Для кухонного оборудования нужна выделенная линия с автоматом C32А")

    if breakdown['bathroom'] > 0:
        recommendations.append("Обязательно УЗО 30мА для линий санузла (ПУЭ п. 7.1.82)")

    contract_power_kw = int(info.get('contract_power', '15') or '15')
    if full_w / 1000 > contract_power_kw * 0.8:
        recommendations.append(f"Увеличить лимит договора до {contract_power_kw + 5} кВт — рекомендуется для запаса")

    # Проверка падения напряжения
    max_voltage_drop = max(c.voltage_drop for c in circuits) if circuits else 0
    if max_voltage_drop > 3:
        recommendations.append(f"Падение напряжения на некоторых линиях ({max_voltage_drop}%) превышает норму 3%")

    recommendations.append(f"Автомат ввода: C{main_breaker_a}А ({'3P' if phases == 3 else '1P'})")

    # Добавляем рекомендации по кабелям
    recommendations.append("--- Сечения кабелей (ПУЭ п.7.1.37) ---")
    recommendations.append("Освещение: ВВГнг 3×1.5 (минимум 1.5 мм²)")
    recommendations.append("Розетки: ВВГнг 3×2.5 (минимум 2.5 мм²)")
    if breakdown['kitchen'] > 3500:
        recommendations.append("Электроплита/варочная: ВВГнг 3×4.0")

    if not recommendations:
        recommendations.append("Все параметры соответствуют нормам")

    return FullCalculationResult(
        installed_power_w=total_w,
        calculated_power_w=calculated_w,
        full_power_w=full_w,
        current_a=round(current_a, 1),
        phases=phases,
        voltage=voltage,
        breakdown=breakdown,
        phase_balance=phase_balance,
        circuits=circuits,
        rcd_devices=rcd_devices,
        grounding=grounding,
        panel=panel,
        recommendations=recommendations,
        contract_power_kw=contract_power_kw,
        reserve_power_pct=int(info.get('reserve_power', '15') or '15')
    )
