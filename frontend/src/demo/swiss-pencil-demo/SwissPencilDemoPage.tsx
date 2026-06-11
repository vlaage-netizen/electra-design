/**
 * Swiss Pencil Demo Page
 *
 * Страница демонстрации нового стиля для electra-design
 * Включает два режима: /style-demo — изолированная демо, /style-demo/layout — с Layout
 */

import { PropertyInfoFormDemo } from './PropertyInfoFormDemo';
import { useSearchParams } from 'react-router-dom';

export function SwissPencilDemoPage() {
  const [searchParams] = useSearchParams();
  const withLayout = searchParams.get('layout') === 'true';

  if (!withLayout) {
    // Изолированная демо-страница
    return (
      <div className="swiss-pencil">
        <PropertyInfoFormDemo projectId="demo-project" />
      </div>
    );
  }

  // Страница с Layout
  return (
    <div className="swiss-pencil">
      <PropertyInfoFormDemo projectId="demo-project" />
    </div>
  );
}

// Дополнительный экспорт для использования внутри Layout
export function SwissPencilDemo() {
  return (
    <div className="swiss-pencil swiss-pencil-paper">
      <PropertyInfoFormDemo projectId="demo-project" />
    </div>
  );
}
