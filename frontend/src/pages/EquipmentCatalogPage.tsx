import { useState, useEffect } from 'react';
import { Search, Lightbulb, Plug, Microwave, Flame, Wind, Droplets, Zap, Plus } from 'lucide-react';
import api from '../services/api';
import type { Equipment, EquipmentCategory } from '../types';

const categoryIcons: Record<string, any> = {
  lighting: Lightbulb,
  sockets: Plug,
  appliances: Microwave,
  heating: Flame,
  hvac: Wind,
  ev_charger: Zap,
  water_heater: Droplets,
  custom: Plus,
};

const categoryNames: Record<string, string> = {
  lighting: 'Освещение',
  sockets: 'Розетки',
  appliances: 'Бытовая техника',
  heating: 'Отопление',
  hvac: 'Климат',
  ev_charger: 'Зарядка EV',
  water_heater: 'Водонагрев',
  custom: 'Другое',
};

export function EquipmentCatalogPage() {
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const categories: EquipmentCategory[] = [
    { id: 'lighting', name: 'Освещение', icon: 'lightbulb' },
    { id: 'sockets', name: 'Розетки', icon: 'plug' },
    { id: 'appliances', name: 'Бытовая техника', icon: 'appliance' },
    { id: 'heating', name: 'Отопление', icon: 'flame' },
    { id: 'hvac', name: 'Климат', icon: 'wind' },
    { id: 'ev_charger', name: 'Зарядка EV', icon: 'ev' },
    { id: 'water_heater', name: 'Водонагрев', icon: 'droplet' },
    { id: 'custom', name: 'Другое', icon: 'plus' },
  ];

  useEffect(() => {
    fetchEquipment();
  }, [selectedCategory, search]);

  const fetchEquipment = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (selectedCategory) params.append('category', selectedCategory);
      if (search) params.append('search', search);
      params.append('limit', '100');

      const data = await api.get(`/api/v1/equipment?${params}`);
      setEquipment(data.items);
    } catch (err) {
      console.error('Failed to fetch equipment:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Каталог оборудования</h1>
        <p className="text-gray-500 mt-1">59 позиций оборудования для проектирования</p>
      </div>

      <div className="flex gap-4 mb-6">
        <div className="flex-1 relative">
          <Search
            size={18}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Поиск оборудования..."
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
          />
        </div>
      </div>

      <div className="flex gap-2 mb-8 flex-wrap">
        <button
          onClick={() => setSelectedCategory(null)}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            !selectedCategory
              ? 'bg-blue-600 text-white'
              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
          }`}
        >
          Все
        </button>
        {categories.map((cat) => {
          const Icon = categoryIcons[cat.id] || Plus;
          return (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                selectedCategory === cat.id
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              <Icon size={16} />
              {categoryNames[cat.id] || cat.name}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="text-center py-12 text-gray-500">Загрузка...</div>
      ) : equipment.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-gray-500">Оборудование не найдено</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {equipment.map((item) => {
            const Icon = categoryIcons[item.category] || Plus;
            return (
              <div
                key={item.id}
                className="bg-white rounded-xl border border-gray-200 p-4 hover:border-blue-300 transition-colors"
              >
                <div className="flex items-start gap-3">
                  <div className="p-2 bg-gray-100 rounded-lg">
                    <Icon size={20} className="text-gray-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-medium text-gray-900 truncate">{item.name}</h3>
                    <p className="text-sm text-gray-500">
                      {categoryNames[item.category] || item.category}
                    </p>
                  </div>
                </div>
                <div className="mt-3 pt-3 border-t border-gray-100 flex items-center justify-between">
                  <span className="text-sm text-gray-500">Мощность:</span>
                  <span className="font-semibold text-gray-900">
                    {item.power_watts} Вт
                  </span>
                </div>
                {item.is_default && (
                  <div className="mt-2">
                    <span className="text-xs text-green-600 bg-green-50 px-2 py-1 rounded">
                      Предустановлено
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}