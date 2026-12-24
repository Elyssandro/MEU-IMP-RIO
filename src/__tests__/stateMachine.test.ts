import { describe, it, expect } from 'vitest';
import { createGameLifecycleActor, resolveWorkdayPhase } from '../game/stateMachine';
import { migrateAndValidateSave } from '../services/saveSchema';

describe('XState gameLifecycleMachine & backward-compatible save layout', () => {
  it('transitions cleanly across TITLE_MENU, SELECT_ENTERPRISE, and PLAYING states', () => {
    const actor = createGameLifecycleActor().start();
    expect(actor.getSnapshot().value).toBe('TITLE_MENU');

    actor.send({ type: 'START_NEW_GAME' });
    expect(actor.getSnapshot().value).toBe('SELECT_ENTERPRISE');

    actor.send({ type: 'CANCEL_ENTERPRISE' });
    expect(actor.getSnapshot().value).toBe('TITLE_MENU');

    actor.send({ type: 'START_NEW_GAME' });
    actor.send({ type: 'CONFIRM_ENTERPRISE', day: 1 });
    expect(actor.getSnapshot().value).toBe('PLAYING');
    expect(actor.getSnapshot().context.activeDay).toBe(1);
    expect(actor.getSnapshot().context.workdayPhase).toBe('morning');

    actor.send({ type: 'SYNC_WORKDAY', day: 3, hour: 17.2 });
    expect(actor.getSnapshot().context.activeDay).toBe(3);
    expect(actor.getSnapshot().context.workdayPhase).toBe('rush');

    actor.send({ type: 'RETURN_TO_MENU' });
    expect(actor.getSnapshot().value).toBe('TITLE_MENU');

    actor.send({ type: 'CONTINUE_GAME', day: 7 });
    expect(actor.getSnapshot().value).toBe('PLAYING');
    expect(actor.getSnapshot().context.activeDay).toBe(7);

    actor.stop();
  });

  it('maps workday hours to morning, midday, rush, and closing phases', () => {
    expect(resolveWorkdayPhase(8.0)).toBe('morning');
    expect(resolveWorkdayPhase(13.0)).toBe('midday');
    expect(resolveWorkdayPhase(18.0)).toBe('rush');
    expect(resolveWorkdayPhase(20.5)).toBe('closing');
  });

  it('preserves legacy saves without shopLayoutSlots and retains valid custom layouts', () => {
    const legacy = migrateAndValidateSave({
      playerName: 'Ana',
      businessName: 'Padaria Sol',
      chosenEnterpriseId: 'padaria',
      money: 1200,
      day: 4,
    });
    expect(legacy.businessName).toBe('Padaria Sol');
    expect(legacy.shopLayoutSlots).toBeUndefined();

    const customized = migrateAndValidateSave({
      playerName: 'Ana',
      businessName: 'Padaria Sol',
      chosenEnterpriseId: 'padaria',
      money: 1200,
      day: 4,
      shopLayoutSlots: ['vitrine_exposicao', 'balcao_atendimento', 'bancada_producao', 'mesa_gestao'],
    });
    expect(customized.shopLayoutSlots).toEqual([
      'vitrine_exposicao',
      'balcao_atendimento',
      'bancada_producao',
      'mesa_gestao',
    ]);
  });
});
