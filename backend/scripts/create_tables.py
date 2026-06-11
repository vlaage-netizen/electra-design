import psycopg2

conn = psycopg2.connect(
    host='localhost',
    user='postgres',
    dbname='electra_design',
    password='postgres'
)
cur = conn.cursor()

tables_sql = [
    """CREATE TABLE IF NOT EXISTS projects (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name VARCHAR(255) NOT NULL,
        description TEXT,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW(),
        extra_data JSONB DEFAULT '{}'
    )""",
    """CREATE TABLE IF NOT EXISTS buildings (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        name VARCHAR(255) NOT NULL,
        address VARCHAR(500),
        floors_count INTEGER DEFAULT 1,
        created_at TIMESTAMP DEFAULT NOW(),
        extra_data JSONB DEFAULT '{}'
    )""",
    """CREATE TABLE IF NOT EXISTS floors (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        building_id UUID NOT NULL REFERENCES buildings(id) ON DELETE CASCADE,
        floor_number INTEGER NOT NULL,
        name VARCHAR(255),
        plan_image_url TEXT,
        plan_image_width INTEGER,
        plan_image_height INTEGER,
        canvas_data JSONB DEFAULT '{}',
        created_at TIMESTAMP DEFAULT NOW(),
        extra_data JSONB DEFAULT '{}'
    )""",
    """CREATE TABLE IF NOT EXISTS rooms (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        floor_id UUID NOT NULL REFERENCES floors(id) ON DELETE CASCADE,
        name VARCHAR(255) NOT NULL,
        room_number VARCHAR(50),
        room_type VARCHAR(100),
        area_sq_m NUMERIC(10,2),
        ceiling_height NUMERIC(5,2),
        geometry JSONB DEFAULT '{}',
        sort_order INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT NOW(),
        extra_data JSONB DEFAULT '{}'
    )""",
    """CREATE TABLE IF NOT EXISTS room_equipment (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
        equipment_id UUID,
        equipment_name VARCHAR(255),
        equipment_power NUMERIC(10,2),
        quantity INTEGER DEFAULT 1,
        notes TEXT,
        group_name VARCHAR(100),
        circuit_number INTEGER,
        is_three_phase BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT NOW()
    )""",
    """CREATE TABLE IF NOT EXISTS calculation_results (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        calculated_at TIMESTAMP DEFAULT NOW(),
        total_power_w NUMERIC(12,2) DEFAULT 0,
        total_power_kw NUMERIC(12,2) DEFAULT 0,
        power_factor NUMERIC(4,3) DEFAULT 0.9,
        apparent_power NUMERIC(12,2) DEFAULT 0,
        recommended_breaker_rating INTEGER,
        voltage_v INTEGER DEFAULT 220,
        phases INTEGER DEFAULT 1,
        max_cable_length_m NUMERIC(8,2) DEFAULT 50,
        calculation_version VARCHAR(50) DEFAULT 'v1.0',
        notes TEXT,
        extra_data JSONB DEFAULT '{}'
    )""",
    """CREATE TABLE IF NOT EXISTS cable_specs (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        calculation_id UUID NOT NULL REFERENCES calculation_results(id) ON DELETE CASCADE,
        circuit_name VARCHAR(255) NOT NULL,
        circuit_number INTEGER,
        load_watts NUMERIC(10,2) DEFAULT 0,
        current_a NUMERIC(8,2) DEFAULT 0,
        cable_type VARCHAR(50) DEFAULT 'ВВГнг',
        cores INTEGER DEFAULT 2,
        cross_section_mm2 NUMERIC(5,2) DEFAULT 1.5,
        length_m NUMERIC(8,2) DEFAULT 10,
        installation_method VARCHAR(100) DEFAULT 'в стене',
        voltage_drop_percent NUMERIC(4,2) DEFAULT 0,
        notes TEXT
    )""",
    """CREATE TABLE IF NOT EXISTS protection_devices (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        calculation_id UUID NOT NULL REFERENCES calculation_results(id) ON DELETE CASCADE,
        device_type VARCHAR(50) NOT NULL,
        rating_a INTEGER NOT NULL,
        tripping_curve VARCHAR(10),
        poles INTEGER DEFAULT 1,
        breaking_capacity_ka INTEGER,
        brand VARCHAR(100),
        model VARCHAR(100),
        for_circuit VARCHAR(255),
        quantity INTEGER DEFAULT 1,
        notes TEXT
    )""",
    """CREATE TABLE IF NOT EXISTS panel_layouts (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        calculation_id UUID UNIQUE REFERENCES calculation_results(id) ON DELETE CASCADE,
        panel_name VARCHAR(255) DEFAULT 'Щиток квартирный',
        panel_type VARCHAR(100),
        modules_count INTEGER DEFAULT 24,
        width_mm INTEGER,
        height_mm INTEGER,
        layout_json JSONB DEFAULT '[]',
        is_balanced BOOLEAN DEFAULT FALSE,
        notes TEXT
    )"""
]

for sql in tables_sql:
    cur.execute(sql)

conn.commit()

# Verify
cur.execute("SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename")
tables = cur.fetchall()
print('Tables in database:')
for t in tables:
    print(f'  - {t[0]}')

print(f'\nTotal: {len(tables)} tables')
conn.close()
print('Done!')