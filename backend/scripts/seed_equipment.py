import asyncio
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent))

from decimal import Decimal
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker

from app.core.config import settings
from app.models.models import EquipmentCatalog


EQUIPMENT_DATA = [
    # ============== LIGHTING ==============
    {"category": "lighting", "subcategory": "chandelier", "name": "Люстра LED 5-рожковая", "power_watts": Decimal("60"), "is_default": True},
    {"category": "lighting", "subcategory": "chandelier", "name": "Люстра LED 3-рожковая", "power_watts": Decimal("40"), "is_default": True},
    {"category": "lighting", "subcategory": "chandelier", "name": "Люстра LED 1-рожковая", "power_watts": Decimal("20"), "is_default": True},
    {"category": "lighting", "subcategory": "chandelier", "name": "Люстра потолочная (накаливания) 5x60W", "power_watts": Decimal("300"), "is_default": True},
    {"category": "lighting", "subcategory": "spotlight", "name": "Точечный светильник LED", "power_watts": Decimal("7"), "is_default": True},
    {"category": "lighting", "subcategory": "spotlight", "name": "Точечный светильник галогенный", "power_watts": Decimal("35"), "is_default": True},
    {"category": "lighting", "subcategory": "wall", "name": "Бра", "power_watts": Decimal("15"), "is_default": True},
    {"category": "lighting", "subcategory": "strip", "name": "LED-лента 1м", "power_watts": Decimal("10"), "is_default": True},
    {"category": "lighting", "subcategory": "strip", "name": "LED-лента 1м (яркая)", "power_watts": Decimal("20"), "is_default": True},
    {"category": "lighting", "subcategory": "floodlight", "name": "Прожектор LED", "power_watts": Decimal("30"), "is_default": True},
    {"category": "lighting", "subcategory": "track", "name": "Трековый светильник", "power_watts": Decimal("15"), "is_default": True},
    {"category": "lighting", "subcategory": "pendant", "name": "Подвесной светильник", "power_watts": Decimal("25"), "is_default": True},
    {"category": "lighting", "subcategory": "ceiling", "name": "Потолочный светильник LED", "power_watts": Decimal("24"), "is_default": True},
    {"category": "lighting", "subcategory": "night", "name": "Ночник LED", "power_watts": Decimal("3"), "is_default": True},
    {"category": "lighting", "subcategory": "decorative", "name": "Декоративная подсветка (неон)", "power_watts": Decimal("15"), "is_default": True},

    # ============== SOCKETS ==============
    {"category": "sockets", "subcategory": "standard", "name": "Розетка обычная", "power_watts": Decimal("0"), "is_default": True},
    {"category": "sockets", "subcategory": "grounded", "name": "Розетка с заземлением", "power_watts": Decimal("0"), "is_default": True},
    {"category": "sockets", "subcategory": "usb", "name": "USB-розетка", "power_watts": Decimal("15"), "is_default": True},
    {"category": "sockets", "subcategory": "tv", "name": "TV-розетка", "power_watts": Decimal("5"), "is_default": True},
    {"category": "sockets", "subcategory": "internet", "name": "Интернет-розетка (RJ45)", "power_watts": Decimal("2"), "is_default": True},
    {"category": "sockets", "subcategory": "combined", "name": "Розетка + USB", "power_watts": Decimal("20"), "is_default": True},

    # ============== APPLIANCES ==============
    {"category": "appliances", "subcategory": "refrigerator", "name": "Холодильник", "power_watts": Decimal("150"), "is_default": True},
    {"category": "appliances", "subcategory": "refrigerator", "name": "Холодильник (большой)", "power_watts": Decimal("200"), "is_default": True},
    {"category": "appliances", "subcategory": "stove", "name": "Плита электрическая", "power_watts": Decimal("6000"), "is_default": True},
    {"category": "appliances", "subcategory": "stove", "name": "Варочная панель электрическая", "power_watts": Decimal("4000"), "is_default": True},
    {"category": "appliances", "subcategory": "oven", "name": "Духовка электрическая", "power_watts": Decimal("2500"), "is_default": True},
    {"category": "appliances", "subcategory": "microwave", "name": "Микроволновка", "power_watts": Decimal("1000"), "is_default": True},
    {"category": "appliances", "subcategory": "dishwasher", "name": "Посудомоечная машина", "power_watts": Decimal("1200"), "is_default": True},
    {"category": "appliances", "subcategory": "washer", "name": "Стиральная машина", "power_watts": Decimal("2000"), "is_default": True},
    {"category": "appliances", "subcategory": "dryer", "name": "Сушильная машина", "power_watts": Decimal("2500"), "is_default": True},
    {"category": "appliances", "subcategory": "ac", "name": "Кондиционер", "power_watts": Decimal("1500"), "is_default": True},
    {"category": "appliances", "subcategory": "ac", "name": "Кондиционер (мощный)", "power_watts": Decimal("2500"), "is_default": True},
    {"category": "appliances", "subcategory": "kettle", "name": "Электрочайник", "power_watts": Decimal("2000"), "is_default": True},
    {"category": "appliances", "subcategory": "toaster", "name": "Тостер", "power_watts": Decimal("800"), "is_default": True},
    {"category": "appliances", "subcategory": "coffee", "name": "Кофеварка", "power_watts": Decimal("1200"), "is_default": True},
    {"category": "appliances", "subcategory": "coffee", "name": "Кофемашина", "power_watts": Decimal("1500"), "is_default": True},
    {"category": "appliances", "subcategory": "exhaust", "name": "Вытяжка кухонная", "power_watts": Decimal("150"), "is_default": True},
    {"category": "appliances", "subcategory": "tv", "name": "Телевизор", "power_watts": Decimal("100"), "is_default": True},
    {"category": "appliances", "subcategory": "tv", "name": "Телевизор (большой)", "power_watts": Decimal("200"), "is_default": True},
    {"category": "appliances", "subcategory": "computer", "name": "Компьютер (настольный)", "power_watts": Decimal("300"), "is_default": True},
    {"category": "appliances", "subcategory": "laptop", "name": "Ноутбук", "power_watts": Decimal("65"), "is_default": True},
    {"category": "appliances", "subcategory": "router", "name": "Роутер/Wi-Fi точка", "power_watts": Decimal("15"), "is_default": True},

    # ============== HEATING ==============
    {"category": "heating", "subcategory": "floor", "name": "Тёплый пол (кабель) 1м²", "power_watts": Decimal("120"), "is_default": True},
    {"category": "heating", "subcategory": "floor", "name": "Тёплый пол (плёнка) 1м²", "power_watts": Decimal("150"), "is_default": True},
    {"category": "heating", "subcategory": "convector", "name": "Электроконвектор", "power_watts": Decimal("1000"), "is_default": True},
    {"category": "heating", "subcategory": "convector", "name": "Электроконвектор (мощный)", "power_watts": Decimal("2000"), "is_default": True},
    {"category": "heating", "subcategory": "infrared", "name": "Инфракрасный обогреватель", "power_watts": Decimal("800"), "is_default": True},
    {"category": "heating", "subcategory": "towel", "name": "Полотенцесушитель электрический", "power_watts": Decimal("300"), "is_default": True},

    # ============== HVAC ==============
    {"category": "hvac", "subcategory": "fan", "name": "Вентилятор", "power_watts": Decimal("50"), "is_default": True},
    {"category": "hvac", "subcategory": "dehumidifier", "name": "Осушитель воздуха", "power_watts": Decimal("300"), "is_default": True},
    {"category": "hvac", "subcategory": "humidifier", "name": "Увлажнитель воздуха", "power_watts": Decimal("30"), "is_default": True},

    # ============== EV CHARGER ==============
    {"category": "ev_charger", "subcategory": "slow", "name": "Зарядка EV (медленная) 3.7кВт", "power_watts": Decimal("3700"), "is_default": True},
    {"category": "ev_charger", "subcategory": "medium", "name": "Зарядка EV (средняя) 7.4кВт", "power_watts": Decimal("7400"), "is_default": True},
    {"category": "ev_charger", "subcategory": "fast", "name": "Зарядка EV (быстрая) 22кВт", "power_watts": Decimal("22000"), "is_default": True},

    # ============== WATER HEATER ==============
    {"category": "water_heater", "subcategory": "tank", "name": "Водонагреватель накопительный 50л", "power_watts": Decimal("1500"), "is_default": True},
    {"category": "water_heater", "subcategory": "tank", "name": "Водонагреватель накопительный 80л", "power_watts": Decimal("2000"), "is_default": True},
    {"category": "water_heater", "subcategory": "tank", "name": "Водонагреватель накопительный 100л", "power_watts": Decimal("2500"), "is_default": True},
    {"category": "water_heater", "subcategory": "instant", "name": "Водонагреватель проточный", "power_watts": Decimal("5000"), "is_default": True},
    {"category": "water_heater", "subcategory": "boiler", "name": "Электрический бойлер", "power_watts": Decimal("2000"), "is_default": True},
]


async def seed_equipment():
    engine = create_async_engine(settings.database_url, echo=False)
    async_session = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

    async with async_session() as session:
        for item in EQUIPMENT_DATA:
            equipment = EquipmentCatalog(**item)
            session.add(equipment)

        await session.commit()
        print(f"Seeded {len(EQUIPMENT_DATA)} equipment items")


if __name__ == "__main__":
    asyncio.run(seed_equipment())