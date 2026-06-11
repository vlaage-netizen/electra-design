const { chromium } = require('playwright');

async function testMath() {
  console.log('=== Полный аудит расчёта ===\n');

  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  try {
    const projectId = 'b9700910-c077-4550-b0a6-d481de0f6099';

    const interviewData = await page.evaluate(async (pid) => {
      const res = await fetch(`http://localhost:8003/api/v1/projects/${pid}/interview`);
      return res.json();
    }, projectId);

    console.log('=== РУЧНОЙ РАСЧЁТ ===\n');

    const DEFAULT_POWER = {
      lightingCentral: 200,
      lightingSpots: 50,
      ledStripPerMeter: 10,
      socket16a: 350,
      socketUsb: 30,
      refrigerator: 150,
      freezer: 200,
      washingMachine: 2000,
      dryer: 2000,
      dishwasher: 1500,
      electricOven: 2500,
      inductionCooktop: 7000,
      microwave: 1000,
      kettle: 1500,
      rangeHood: 150,
      coffeeMachine: 1300,
      toaster: 800,
      blender: 500,
      tv: 100,
      computer: 250,
      airConditioner: 1200,
      heater: 1500,
    };

    const breakdown = { lighting: 0, sockets: 0, kitchen: 0, rooms: 0, bathroom: 0, special: 0, house: 0 };
    const info = interviewData.info || {};
    const globalEquip = interviewData.global_equipment || {};
    const floors = interviewData.floors || [];

    console.log('--- Глобальное оборудование ---');
    for (const [id, equipData] of Object.entries(globalEquip)) {
      if (!equipData.placed) continue;

      if (id === 'stove_type') {
        breakdown.kitchen += DEFAULT_POWER.inductionCooktop;
        console.log(`  ${id}: +${DEFAULT_POWER.inductionCooktop} Вт`);
      } else if (id === 'refrigerator_count') {
        const count = info[id] || 1;
        breakdown.kitchen += DEFAULT_POWER.refrigerator * count;
        console.log(`  ${id}: ${count} шт x ${DEFAULT_POWER.refrigerator} = ${DEFAULT_POWER.refrigerator * count} Вт`);
      } else if (id === 'freezer_count') {
        const count = info[id] || 1;
        breakdown.kitchen += DEFAULT_POWER.freezer * count;
        console.log(`  ${id}: ${count} шт x ${DEFAULT_POWER.freezer} = ${DEFAULT_POWER.freezer * count} Вт`);
      } else if (id === 'washing_machine_count') {
        const count = info[id] || 1;
        breakdown.bathroom += DEFAULT_POWER.washingMachine * count;
        console.log(`  ${id}: ${count} шт x ${DEFAULT_POWER.washingMachine} = ${DEFAULT_POWER.washingMachine * count} Вт`);
      } else if (id === 'dryer_count') {
        const count = info[id] || 1;
        breakdown.bathroom += DEFAULT_POWER.dryer * count;
        console.log(`  ${id}: ${count} шт x ${DEFAULT_POWER.dryer} = ${DEFAULT_POWER.dryer * count} Вт`);
      } else if (id === 'dishwasher_count') {
        const count = info[id] || 1;
        breakdown.kitchen += DEFAULT_POWER.dishwasher * count;
        console.log(`  ${id}: ${count} шт x ${DEFAULT_POWER.dishwasher} = ${DEFAULT_POWER.dishwasher * count} Вт`);
      } else if (id === 'ac_count') {
        const count = info[id] || 1;
        breakdown.rooms += DEFAULT_POWER.airConditioner * count;
        console.log(`  ${id}: ${count} шт x ${DEFAULT_POWER.airConditioner} = ${DEFAULT_POWER.airConditioner * count} Вт`);
      }
    }

    console.log('\n--- Помещения ---');
    for (const floor of floors) {
      for (const room of floor.rooms || []) {
        const a = room.answers || {};
        console.log(`\n  ${room.name} (${room.type}):`);

        const lightingType = a['lighting_type'];
        const spots = a['lighting_count'] || 0;
        const ledMeters = a['led_strip_meters'] || 0;

        if (lightingType === 'central' || lightingType === 'mixed') {
          breakdown.lighting += DEFAULT_POWER.lightingCentral;
          console.log(`    Освещение (центральное): +${DEFAULT_POWER.lightingCentral} Вт`);
        }
        if (spots > 0) {
          breakdown.lighting += spots * DEFAULT_POWER.lightingSpots;
          console.log(`    Споты: ${spots} шт x ${DEFAULT_POWER.lightingSpots} = ${spots * DEFAULT_POWER.lightingSpots} Вт`);
        }
        if (ledMeters > 0) {
          breakdown.lighting += ledMeters * DEFAULT_POWER.ledStripPerMeter;
          console.log(`    LED лента: ${ledMeters} м x ${DEFAULT_POWER.ledStripPerMeter} = ${ledMeters * DEFAULT_POWER.ledStripPerMeter} Вт`);
        }

        const sockets = a['sockets_16a'] || 0;
        const usbSockets = a['sockets_usb'] || 0;
        breakdown.sockets += sockets * DEFAULT_POWER.socket16a;
        breakdown.sockets += usbSockets * DEFAULT_POWER.socketUsb;
        if (sockets > 0 || usbSockets > 0) {
          console.log(`    Розетки: ${sockets}x16A + ${usbSockets}xUSB = ${sockets * DEFAULT_POWER.socket16a + usbSockets * DEFAULT_POWER.socketUsb} Вт`);
        }

        if (room.type === 'kitchen') {
          if (a['has_microwave']) { breakdown.kitchen += DEFAULT_POWER.microwave; console.log(`    Микроволновка: ${DEFAULT_POWER.microwave} Вт`); }
          if (a['has_kettle']) { breakdown.kitchen += DEFAULT_POWER.kettle; console.log(`    Чайник: ${DEFAULT_POWER.kettle} Вт`); }
          if (a['has_range_hood']) { breakdown.kitchen += DEFAULT_POWER.rangeHood; console.log(`    Вытяжка: ${DEFAULT_POWER.rangeHood} Вт`); }
          if (a['has_coffee_machine']) { breakdown.kitchen += DEFAULT_POWER.coffeeMachine; console.log(`    Кофемашина: ${DEFAULT_POWER.coffeeMachine} Вт`); }
          if (a['has_refrigerator']) { breakdown.kitchen += DEFAULT_POWER.refrigerator; console.log(`    Холодильник: ${DEFAULT_POWER.refrigerator} Вт`); }
          if (a['has_freezer']) { breakdown.kitchen += DEFAULT_POWER.freezer; console.log(`    Морозилка: ${DEFAULT_POWER.freezer} Вт`); }
        }

        if (['living', 'bedroom', 'bedroom2', 'childroom', 'study'].includes(room.type)) {
          const tvCount = a['tv_count'] || 0;
          if (tvCount > 0) { breakdown.rooms += tvCount * DEFAULT_POWER.tv; console.log(`    ТВ: ${tvCount} шт x ${DEFAULT_POWER.tv} = ${tvCount * DEFAULT_POWER.tv} Вт`); }
          if (a['has_heater']) { breakdown.rooms += DEFAULT_POWER.heater; console.log(`    Обогреватель: ${DEFAULT_POWER.heater} Вт`); }
          const compCount = a['computer_count'] || 0;
          if (compCount > 0) { breakdown.rooms += compCount * DEFAULT_POWER.computer; console.log(`    Компьютер: ${compCount} шт x ${DEFAULT_POWER.computer} = ${compCount * DEFAULT_POWER.computer} Вт`); }
        }
      }
    }

    console.log('\n=== ИТОГО ===');
    console.log(`  Освещение: ${breakdown.lighting} Вт (${(breakdown.lighting/1000).toFixed(2)} кВт)`);
    console.log(`  Розетки: ${breakdown.sockets} Вт (${(breakdown.sockets/1000).toFixed(2)} кВт)`);
    console.log(`  Кухня: ${breakdown.kitchen} Вт (${(breakdown.kitchen/1000).toFixed(2)} кВт)`);
    console.log(`  Комнаты: ${breakdown.rooms} Вт (${(breakdown.rooms/1000).toFixed(2)} кВт)`);
    console.log(`  Санузел: ${breakdown.bathroom} Вт (${(breakdown.bathroom/1000).toFixed(2)} кВт)`);

    const installedPower = breakdown.lighting + breakdown.sockets + breakdown.kitchen + breakdown.rooms + breakdown.bathroom;
    console.log(`\n  ОБЩАЯ: ${installedPower} Вт (${(installedPower/1000).toFixed(2)} кВт)`);

    const socketCount = floors.reduce((sum, f) =>
      sum + (f.rooms || []).reduce((s, r) => s + (r.answers?.['sockets_16a'] || 0) + (r.answers?.['sockets_usb'] || 0), 0), 0
    );
    console.log(`\n  Розеток: ${socketCount}`);
    const socketCoeff = socketCount > 20 ? 0.4 : socketCount > 10 ? 0.5 : 0.1;

    const calculatedPower = breakdown.lighting * 0.95 + breakdown.sockets * socketCoeff + breakdown.kitchen * 0.75 + breakdown.rooms * 0.5 + breakdown.bathroom * 0.8;
    console.log(`  Расчётная: ${calculatedPower.toFixed(0)} Вт (${(calculatedPower/1000).toFixed(2)} кВт)`);

    const fullPower = calculatedPower / 0.92;
    console.log(`  Полная (cos=0.92): ${fullPower.toFixed(0)} Вт (${(fullPower/1000).toFixed(2)} кВт)`);

    const reservePercent = Number(info['reserve_power']) || 15;
    const finalPower = fullPower * (1 + reservePercent / 100);
    console.log(`  С резервом ${reservePercent}%: ${finalPower.toFixed(0)} Вт (${(finalPower/1000).toFixed(2)} кВт)`);

    const phases = finalPower > 11 ? 3 : 1;
    const voltage = phases === 3 ? 380 : 220;
    const current = (finalPower * 1000) / (phases === 3 ? 1.7320508075688772 * voltage : voltage);
    console.log(`\n  Фазы: ${phases === 3 ? '3 (380В)' : '1 (220В)'}`);
    console.log(`  Ток: ${current.toFixed(2)} А`);

    console.log('\n=== СРАВНЕНИЕ ===');
    console.log(`  Ожидаемый: ${(installedPower/1000).toFixed(2)} / ${(finalPower/1000).toFixed(2)} кВт, ${current.toFixed(2)} А`);
    console.log(`  Фактический: ${interviewData.result?.installedPower} / ${interviewData.result?.fullPower} кВт, ${interviewData.result?.current} А`);

  } catch (err) {
    console.error('Test error:', err.message);
  } finally {
    await browser.close();
  }
}

testMath().catch(console.error);