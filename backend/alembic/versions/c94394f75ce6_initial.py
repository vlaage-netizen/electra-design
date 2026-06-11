"""initial migration - create all tables

Revision ID: c94394f75ce6
Revises:
Create Date: 2026-05-06 17:00:34.825136

"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID, JSONB
import uuid


revision = 'c94394f75ce6'
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    # projects table
    op.create_table(
        'projects',
        sa.Column('id', UUID(as_uuid=True), primary_key=True, default=uuid.uuid4),
        sa.Column('name', sa.String(255), nullable=False),
        sa.Column('description', sa.Text, nullable=True),
        sa.Column('created_at', sa.TIMESTAMP, server_default=sa.text('now()')),
        sa.Column('updated_at', sa.TIMESTAMP, server_default=sa.text('now()')),
        sa.Column('extra_data', JSONB, default=dict),
    )
    op.create_index('idx_projects_created', 'projects', ['created_at'])

    # buildings table
    op.create_table(
        'buildings',
        sa.Column('id', UUID(as_uuid=True), primary_key=True, default=uuid.uuid4),
        sa.Column('project_id', UUID(as_uuid=True), sa.ForeignKey('projects.id', ondelete='CASCADE'), nullable=False),
        sa.Column('name', sa.String(255), nullable=False),
        sa.Column('address', sa.String(500), nullable=True),
        sa.Column('floors_count', sa.Integer, default=1),
        sa.Column('created_at', sa.TIMESTAMP, server_default=sa.text('now()')),
        sa.Column('extra_data', JSONB, default=dict),
    )
    op.create_index('idx_buildings_project', 'buildings', ['project_id'])

    # floors table
    op.create_table(
        'floors',
        sa.Column('id', UUID(as_uuid=True), primary_key=True, default=uuid.uuid4),
        sa.Column('building_id', UUID(as_uuid=True), sa.ForeignKey('buildings.id', ondelete='CASCADE'), nullable=False),
        sa.Column('floor_number', sa.Integer, nullable=False),
        sa.Column('name', sa.String(255), nullable=True),
        sa.Column('plan_image_url', sa.Text, nullable=True),
        sa.Column('plan_image_width', sa.Integer, nullable=True),
        sa.Column('plan_image_height', sa.Integer, nullable=True),
        sa.Column('canvas_data', JSONB, default=dict),
        sa.Column('created_at', sa.TIMESTAMP, server_default=sa.text('now()')),
        sa.Column('extra_data', JSONB, default=dict),
    )
    op.create_index('idx_floors_building', 'floors', ['building_id'])

    # rooms table
    op.create_table(
        'rooms',
        sa.Column('id', UUID(as_uuid=True), primary_key=True, default=uuid.uuid4),
        sa.Column('floor_id', UUID(as_uuid=True), sa.ForeignKey('floors.id', ondelete='CASCADE'), nullable=False),
        sa.Column('name', sa.String(255), nullable=False),
        sa.Column('room_number', sa.String(50), nullable=True),
        sa.Column('room_type', sa.String(100), nullable=True),
        sa.Column('area_sq_m', sa.Numeric(10, 2), nullable=True),
        sa.Column('ceiling_height', sa.Numeric(5, 2), nullable=True),
        sa.Column('geometry', JSONB, default=dict),
        sa.Column('sort_order', sa.Integer, default=0),
        sa.Column('created_at', sa.TIMESTAMP, server_default=sa.text('now()')),
        sa.Column('extra_data', JSONB, default=dict),
    )
    op.create_index('idx_rooms_floor', 'rooms', ['floor_id'])
    op.create_index('idx_rooms_number', 'rooms', ['room_number'])

    # equipment_catalog table
    op.create_table(
        'equipment_catalog',
        sa.Column('id', UUID(as_uuid=True), primary_key=True, default=uuid.uuid4),
        sa.Column('category', sa.String(100), nullable=False),
        sa.Column('subcategory', sa.String(100), nullable=True),
        sa.Column('name', sa.String(255), nullable=False),
        sa.Column('brand', sa.String(255), nullable=True),
        sa.Column('model', sa.String(255), nullable=True),
        sa.Column('power_watts', sa.Numeric(10, 2), nullable=False),
        sa.Column('voltage_v', sa.Integer, default=220),
        sa.Column('current_a', sa.Numeric(6, 2), nullable=True),
        sa.Column('is_default', sa.Boolean, default=False),
        sa.Column('is_active', sa.Boolean, default=True),
        sa.Column('created_by', UUID(as_uuid=True), nullable=True),
        sa.Column('created_at', sa.TIMESTAMP, server_default=sa.text('now()')),
        sa.Column('extra_data', JSONB, default=dict),
    )
    op.create_index('idx_equipment_category', 'equipment_catalog', ['category'])
    op.create_index('idx_equipment_power', 'equipment_catalog', ['power_watts'])

    # room_equipment table
    op.create_table(
        'room_equipment',
        sa.Column('id', UUID(as_uuid=True), primary_key=True, default=uuid.uuid4),
        sa.Column('room_id', UUID(as_uuid=True), sa.ForeignKey('rooms.id', ondelete='CASCADE'), nullable=False),
        sa.Column('equipment_id', UUID(as_uuid=True), nullable=True),
        sa.Column('equipment_name', sa.String(255), nullable=True),
        sa.Column('equipment_power', sa.Numeric(10, 2), nullable=True),
        sa.Column('quantity', sa.Integer, default=1),
        sa.Column('notes', sa.Text, nullable=True),
        sa.Column('group_name', sa.String(100), nullable=True),
        sa.Column('circuit_number', sa.Integer, nullable=True),
        sa.Column('is_three_phase', sa.Boolean, default=False),
        sa.Column('created_at', sa.TIMESTAMP, server_default=sa.text('now()')),
    )
    op.create_index('idx_room_equipment_room', 'room_equipment', ['room_id'])

    # calculation_results table
    op.create_table(
        'calculation_results',
        sa.Column('id', UUID(as_uuid=True), primary_key=True, default=uuid.uuid4),
        sa.Column('project_id', UUID(as_uuid=True), sa.ForeignKey('projects.id', ondelete='CASCADE'), nullable=False),
        sa.Column('calculated_at', sa.TIMESTAMP, server_default=sa.text('now()')),
        sa.Column('total_power_w', sa.Numeric(12, 2), default=0),
        sa.Column('total_power_kw', sa.Numeric(12, 2), default=0),
        sa.Column('power_factor', sa.Numeric(4, 3), default=0.9),
        sa.Column('apparent_power', sa.Numeric(12, 2), default=0),
        sa.Column('recommended_breaker_rating', sa.Integer, nullable=True),
        sa.Column('voltage_v', sa.Integer, default=220),
        sa.Column('phases', sa.Integer, default=1),
        sa.Column('max_cable_length_m', sa.Numeric(8, 2), default=50),
        sa.Column('calculation_version', sa.String(50), default='v1.0'),
        sa.Column('notes', sa.Text, nullable=True),
        sa.Column('extra_data', JSONB, default=dict),
    )
    op.create_index('idx_calc_project', 'calculation_results', ['project_id'])

    # cable_specs table
    op.create_table(
        'cable_specs',
        sa.Column('id', UUID(as_uuid=True), primary_key=True, default=uuid.uuid4),
        sa.Column('calculation_id', UUID(as_uuid=True), sa.ForeignKey('calculation_results.id', ondelete='CASCADE'), nullable=False),
        sa.Column('circuit_name', sa.String(255), nullable=False),
        sa.Column('circuit_number', sa.Integer, nullable=True),
        sa.Column('load_watts', sa.Numeric(10, 2), default=0),
        sa.Column('current_a', sa.Numeric(8, 2), default=0),
        sa.Column('cable_type', sa.String(50), default='ВВГнг'),
        sa.Column('cores', sa.Integer, default=2),
        sa.Column('cross_section_mm2', sa.Numeric(5, 2), default=1.5),
        sa.Column('length_m', sa.Numeric(8, 2), default=10),
        sa.Column('installation_method', sa.String(100), default='в стене'),
        sa.Column('voltage_drop_percent', sa.Numeric(4, 2), default=0),
        sa.Column('notes', sa.Text, nullable=True),
    )

    # protection_devices table
    op.create_table(
        'protection_devices',
        sa.Column('id', UUID(as_uuid=True), primary_key=True, default=uuid.uuid4),
        sa.Column('calculation_id', UUID(as_uuid=True), sa.ForeignKey('calculation_results.id', ondelete='CASCADE'), nullable=False),
        sa.Column('device_type', sa.String(50), nullable=False),
        sa.Column('rating_a', sa.Integer, nullable=False),
        sa.Column('tripping_curve', sa.String(10), nullable=True),
        sa.Column('poles', sa.Integer, default=1),
        sa.Column('breaking_capacity_ka', sa.Integer, nullable=True),
        sa.Column('brand', sa.String(100), nullable=True),
        sa.Column('model', sa.String(100), nullable=True),
        sa.Column('for_circuit', sa.String(255), nullable=True),
        sa.Column('quantity', sa.Integer, default=1),
        sa.Column('notes', sa.Text, nullable=True),
    )

    # panel_layouts table
    op.create_table(
        'panel_layouts',
        sa.Column('id', UUID(as_uuid=True), primary_key=True, default=uuid.uuid4),
        sa.Column('calculation_id', UUID(as_uuid=True), sa.ForeignKey('calculation_results.id', ondelete='CASCADE'), nullable=False, unique=True),
        sa.Column('panel_name', sa.String(255), default='Щиток квартирный'),
        sa.Column('panel_type', sa.String(100), nullable=True),
        sa.Column('modules_count', sa.Integer, default=24),
        sa.Column('width_mm', sa.Integer, nullable=True),
        sa.Column('height_mm', sa.Integer, nullable=True),
        sa.Column('layout_json', JSONB, default=list),
        sa.Column('is_balanced', sa.Boolean, default=False),
        sa.Column('notes', sa.Text, nullable=True),
    )


def downgrade() -> None:
    op.drop_table('panel_layouts')
    op.drop_table('protection_devices')
    op.drop_table('cable_specs')
    op.drop_table('calculation_results')
    op.drop_table('room_equipment')
    op.drop_table('equipment_catalog')
    op.drop_table('rooms')
    op.drop_table('floors')
    op.drop_table('buildings')
    op.drop_table('projects')