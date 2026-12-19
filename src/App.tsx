/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import {
  GameSaveData,
  PropertyStageId,
  RestorationAction,
  TemporaryJob,
  DayHistoryEntry,
  PropertyStageInfo,
  EnterpriseId,
  EnterpriseDefinition,
  LoanPlan,
  GameObjective,
  CustomerOrder,
  MinigameResult,
  BusinessUpgrade,
} from './types/game';
import {
  INITIAL_MONEY,
  INITIAL_REPUTATION,
  PROPERTY_STAGES,
  ENTERPRISES,
  BUSINESS_UPGRADES,
  generateDailyOrders,
} from './game/constants';
import { addMoney, clampNonNegativeMoney, subtractMoney } from './game/money';
import { CURRENT_SAVE_VERSION } from './services/saveSchema';
import {
  saveGame,
  loadGame,
  deleteSave,
  listSaveSlots,
  SaveSlotId,
  SaveSlotSummary,
} from './services/db';
import { sound } from './services/audio';
import { useSettingsStore } from './store/settingsStore';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SceneViewport, SceneViewportHandle } from './components/SceneViewport';
import { GraphicsSettingsModal } from './components/GraphicsSettingsModal';
import { TitleScreen } from './components/TitleScreen';
import { EnterpriseSelectionScreen } from './components/EnterpriseSelectionScreen';
import { HUD } from './components/HUD';
import { DailyPlannerModal } from './components/DailyPlannerModal';
import { DaySummaryModal } from './components/DaySummaryModal';
import { FutureEnterprisesModal } from './components/FutureEnterprisesModal';
import { HelpModal } from './components/HelpModal';
import { MinigameModal } from './components/MinigameModal';
import { CompanyUpgradesModal } from './components/CompanyUpgradesModal';

function createInitialGameData(
  enterpriseId: EnterpriseId = 'grafica',
  businessName = 'Express Art Gráfica',
  playerName = 'Carlos Silva'
): GameSaveData {
  return {
    version: CURRENT_SAVE_VERSION,
    playerName,
    businessName,
    chosenEnterpriseId: enterpriseId,
    money: INITIAL_MONEY,
    reputation: INITIAL_REPUTATION,
    day: 1,
    month: 1,
    year: 2026,
    currentStageId: 1,
    completedActions: [],
    specializedActionsCompleted: [],
    loans: [],
    claimedObjectiveIds: [],
    businessLevel: 1,
    purchasedUpgrades: [],
    activeOrders: generateDailyOrders(enterpriseId, 1, INITIAL_REPUTATION),
    history: [],
    lastSavedAt: new Date().toISOString(),
    stats: {
      totalEarnedFromJobs: 0,
      totalEarnedFromBusiness: 0,
      totalSpentOnRenovation: 0,
      totalSpentOnSupplies: 0,
      totalSpentOnUpgrades: 0,
      totalSpentOnWages: 0,
      totalLoansTaken: 0,
      daysWorked: 0,
      renovationDays: 0,
      businessCyclesRun: 0,
      customersServed: 0,
      perfectMinigamesCount: 0,
    },
  };
}

export function calculateStage(completed: string[]): PropertyStageId {
  if (completed.includes('restaurar_fachada')) return 5;
  if (
    completed.includes('pintar_imovel') ||
    completed.includes('trocar_portas_janelas') ||
    completed.includes('restaurar_piso')
  ) {
    return 4;
  }
  if (completed.includes('consertar_eletricidade') || completed.includes('reparar_paredes')) {
    return 3;
  }
  if (completed.includes('fazer_limpeza') || completed.includes('retirar_entulho')) {
    return 2;
  }
  return 1;
}

export default function App() {
  const [gameState, setGameState] = useState<'TITLE_MENU' | 'SELECT_ENTERPRISE' | 'PLAYING'>('TITLE_MENU');
  const [savedGame, setSavedGame] = useState<GameSaveData | null>(null);
  const [saveSlots, setSaveSlots] = useState<Record<SaveSlotId, SaveSlotSummary | null>>({
    slot_1: null,
    slot_2: null,
    slot_3: null,
  });

  const soundEnabled = useSettingsStore((s) => s.soundEnabled);
  const setSoundEnabled = useSettingsStore((s) => s.setSoundEnabled);
  const activeSlotId = useSettingsStore((s) => s.activeSlotId);
  const setActiveSlotId = useSettingsStore((s) => s.setActiveSlotId);
  const activeRenderMode = useSettingsStore((s) => s.activeRenderMode);
  const setRenderMode = useSettingsStore((s) => s.setRenderMode);

  // Estado do Jogo Ativo
  const [gameData, setGameData] = useState<GameSaveData>(() => createInitialGameData());

  // Modais
  const [showDailyPlanner, setShowDailyPlanner] = useState(false);
  const [showFutureEnterprises, setShowFutureEnterprises] = useState(false);
  const [showCompanyUpgrades, setShowCompanyUpgrades] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [selectedOrderForMinigame, setSelectedOrderForMinigame] = useState<CustomerOrder | null>(null);
  const [showHelp, setShowHelp] = useState(false);
  const [daySummary, setDaySummary] = useState<DayHistoryEntry | null>(null);
  const [stageUpgradeNotification, setStageUpgradeNotification] = useState<PropertyStageInfo | undefined>(undefined);

  // Controle imperativo do viewport 3D/2D
  const viewportRef = useRef<SceneViewportHandle | null>(null);

  // Manter serviço de áudio sincronizado com preferências salvas
  useEffect(() => {
    sound.enabled = soundEnabled;
  }, [soundEnabled]);

  const refreshSlotsAndActive = useCallback(async (slotId: SaveSlotId) => {
    try {
      const [slots, loaded] = await Promise.all([listSaveSlots(), loadGame(slotId)]);
      setSaveSlots(slots);
      setSavedGame(loaded);
    } catch (err) {
      console.warn('Erro ao carregar slots salvos:', err);
    }
  }, []);

  // Carregar slots e migrar saves legados do IndexedDB na inicialização
  useEffect(() => {
    refreshSlotsAndActive(activeSlotId);
  }, [activeSlotId, refreshSlotsAndActive]);

  const persistProgress = useCallback(
    (nextData: GameSaveData, slotId: SaveSlotId = activeSlotId) => {
      setGameData(nextData);
      saveGame(nextData, slotId)
        .then((validated) => {
          setSavedGame(validated);
          return listSaveSlots();
        })
        .then((slots) => setSaveSlots(slots))
        .catch((err) => console.warn('Erro ao salvar progresso:', err));
    },
    [activeSlotId]
  );

  // Atalhos de teclado globais
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowDailyPlanner(false);
        setShowFutureEnterprises(false);
        setShowCompanyUpgrades(false);
        setShowSettings(false);
        setShowHelp(false);
        return;
      }

      if (gameState !== 'PLAYING' || !viewportRef.current) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      const speed = 25;
      if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') viewportRef.current.pan(0, speed);
      if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') viewportRef.current.pan(0, -speed);
      if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') viewportRef.current.pan(speed, 0);
      if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') viewportRef.current.pan(-speed, 0);
      if (e.key === '+' || e.key === '=') viewportRef.current.zoomIn();
      if (e.key === '-' || e.key === '_') viewportRef.current.zoomOut();
      if (e.key === 'c' || e.key === 'C') viewportRef.current.centerOnProperty();
      if (e.key === '1') viewportRef.current.setCameraPreset('isometric');
      if (e.key === '2') viewportRef.current.setCameraPreset('front');
      if (e.key === '3') viewportRef.current.setCameraPreset('top');
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameState]);

  const handleStartNewGame = (slotId: SaveSlotId) => {
    sound.playClick();
    setActiveSlotId(slotId);
    setGameState('SELECT_ENTERPRISE');
  };

  const handleConfirmEnterprise = (
    enterpriseId: EnterpriseId,
    businessName: string,
    playerName: string
  ) => {
    const freshGame = createInitialGameData(enterpriseId, businessName, playerName);
    persistProgress(freshGame, activeSlotId);
    setGameState('PLAYING');
    sound.playStageUpgrade();
  };

  const handleContinueGame = async (slotId: SaveSlotId) => {
    const loaded = await loadGame(slotId);
    if (loaded) {
      setActiveSlotId(slotId);
      setGameData(loaded);
      setSavedGame(loaded);
      setGameState('PLAYING');
      sound.playClick();
    }
  };

  const handleDeleteSave = async (slotId: SaveSlotId) => {
    await deleteSave(slotId);
    await refreshSlotsAndActive(activeSlotId);
  };

  // Executar Reforma Básica (Consome 1 Dia)
  const handleExecuteRestoration = (action: RestorationAction) => {
    if (gameData.money < action.cost) return;
    if (gameData.completedActions.includes(action.id)) return;

    const newCompleted = [...gameData.completedActions, action.id];
    const prevStage = gameData.currentStageId;
    const newStage = calculateStage(newCompleted);
    const newMoney = clampNonNegativeMoney(subtractMoney(gameData.money, action.cost));

    let upgradeInfo: PropertyStageInfo | undefined = undefined;
    if (newStage > prevStage) {
      upgradeInfo = PROPERTY_STAGES[newStage];
      sound.playStageUpgrade();
    } else if (action.category === 'Higienização' || action.category === 'Descarte') {
      sound.playClean();
    } else {
      sound.playHammer();
    }

    const summary: DayHistoryEntry = {
      day: gameData.day,
      actionType: 'reforma',
      title: `Reforma Realizada: ${action.name}`,
      description: `${action.description} Consequência visual: ${action.visualEffectDescription}`,
      financialChange: -action.cost,
      resultingBalance: newMoney,
      stageReached: upgradeInfo,
    };

    const updatedData: GameSaveData = {
      ...gameData,
      money: newMoney,
      completedActions: newCompleted,
      currentStageId: newStage,
      history: [summary, ...gameData.history],
      stats: {
        ...gameData.stats,
        totalSpentOnRenovation: addMoney(gameData.stats.totalSpentOnRenovation, action.cost),
        renovationDays: gameData.stats.renovationDays + 1,
      },
    };

    persistProgress(updatedData);
    setShowDailyPlanner(false);
    setStageUpgradeNotification(upgradeInfo);
    setDaySummary(summary);
  };

  // Executar Reforma Especializada do Segmento (Consome 1 Dia)
  const handleExecuteSpecializedRenovation = (renovation: EnterpriseDefinition['specializedRenovation']) => {
    if (gameData.money < renovation.cost) return;
    if (gameData.specializedActionsCompleted.includes(renovation.id)) return;

    sound.playHammer();

    const newSpecialized = [...gameData.specializedActionsCompleted, renovation.id];
    const newMoney = clampNonNegativeMoney(subtractMoney(gameData.money, renovation.cost));
    const newReputation = Math.min(100, (gameData.reputation ?? 50) + 5);

    const summary: DayHistoryEntry = {
      day: gameData.day,
      actionType: 'reforma_especial',
      title: `Adequação Especializada: ${renovation.name}`,
      description: `${renovation.description} Impacto visual: ${renovation.visualEffectDescription}`,
      financialChange: -renovation.cost,
      reputationChange: 5,
      resultingBalance: newMoney,
    };

    const updatedData: GameSaveData = {
      ...gameData,
      money: newMoney,
      reputation: newReputation,
      specializedActionsCompleted: newSpecialized,
      history: [summary, ...gameData.history],
      stats: {
        ...gameData.stats,
        totalSpentOnRenovation: addMoney(gameData.stats.totalSpentOnRenovation, renovation.cost),
        renovationDays: gameData.stats.renovationDays + 1,
      },
    };

    persistProgress(updatedData);
    setShowDailyPlanner(false);
    setStageUpgradeNotification(undefined);
    setDaySummary(summary);
  };

  // Executar Trabalho Temporário (Consome 1 Dia)
  const handleExecuteJob = (job: TemporaryJob) => {
    sound.playCoin();

    let earned = job.basePay;
    const hasTip = Math.random() < job.tipChance;
    let tipAmount = 0;
    if (hasTip) {
      tipAmount = Math.floor(Math.random() * job.maxTip) + 5;
      earned = addMoney(earned, tipAmount);
    }
    const newMoney = addMoney(gameData.money, earned);

    const narrative = hasTip
      ? `${job.narrativeOutcome} Você recebeu uma gorjeta extra de R$ ${tipAmount.toFixed(2)} pelo capricho!`
      : job.narrativeOutcome;

    const summary: DayHistoryEntry = {
      day: gameData.day,
      actionType: 'trabalho',
      title: `Diária Recebida: ${job.title}`,
      description: `${job.description} ${narrative}`,
      financialChange: earned,
      resultingBalance: newMoney,
    };

    const updatedData: GameSaveData = {
      ...gameData,
      money: newMoney,
      history: [summary, ...gameData.history],
      stats: {
        ...gameData.stats,
        totalEarnedFromJobs: addMoney(gameData.stats.totalEarnedFromJobs, earned),
        daysWorked: gameData.stats.daysWorked + 1,
      },
    };

    persistProgress(updatedData);
    setShowDailyPlanner(false);
    setStageUpgradeNotification(undefined);
    setDaySummary(summary);
  };

  // Executar Ciclo Operacional da Própria Empresa (Consome 1 Dia)
  const handleExecuteBusinessCycle = () => {
    const ent = ENTERPRISES[gameData.chosenEnterpriseId] || ENTERPRISES['grafica'];
    const op = ent.operationalMechanic;

    if (gameData.money < op.costPerCycle) return;

    sound.playCoin();

    const repFactor = ((gameData.reputation ?? 50) / 100) * 0.3 + 0.85;
    const rawRevenue = op.baseRevenueMin + Math.random() * (op.baseRevenueMax - op.baseRevenueMin);
    const grossRevenue = Math.round(rawRevenue * repFactor);
    const netProfit = subtractMoney(grossRevenue, op.costPerCycle);
    const newMoney = clampNonNegativeMoney(addMoney(gameData.money, netProfit));
    const newReputation = Math.min(100, (gameData.reputation ?? 50) + 3);
    const customersThisCycle = Math.floor(Math.random() * 8) + 6;

    const summary: DayHistoryEntry = {
      day: gameData.day,
      actionType: 'empresa',
      title: `Operação Concluída: ${op.operationName}`,
      description: `${op.narrativeSuccess} Atendidos ${customersThisCycle} clientes. Receita bruta: R$ ${grossRevenue.toFixed(2)} (Custo de insumos: R$ ${op.costPerCycle.toFixed(2)}).`,
      financialChange: netProfit,
      reputationChange: 3,
      resultingBalance: newMoney,
    };

    const updatedData: GameSaveData = {
      ...gameData,
      money: newMoney,
      reputation: newReputation,
      history: [summary, ...gameData.history],
      stats: {
        ...gameData.stats,
        totalEarnedFromBusiness: addMoney(gameData.stats.totalEarnedFromBusiness, grossRevenue),
        totalSpentOnSupplies: addMoney(gameData.stats.totalSpentOnSupplies, op.costPerCycle),
        businessCyclesRun: (gameData.stats.businessCyclesRun || 0) + 1,
        customersServed: (gameData.stats.customersServed || 0) + customersThisCycle,
      },
    };

    persistProgress(updatedData);
    setShowDailyPlanner(false);
    setStageUpgradeNotification(undefined);
    setDaySummary(summary);
  };

  // Contratar Empréstimo
  const handleTakeLoan = (loanPlan: LoanPlan) => {
    sound.playCoin();
    const newMoney = addMoney(gameData.money, loanPlan.amount);
    const newLoan = {
      id: loanPlan.id,
      title: loanPlan.title,
      originalAmount: loanPlan.amount,
      remainingAmount: loanPlan.totalRepayment,
      dailyInstallment: loanPlan.dailyInstallment,
      installmentsRemaining: loanPlan.totalInstallments,
      totalPaid: 0,
    };

    const updatedData: GameSaveData = {
      ...gameData,
      money: newMoney,
      loans: [...(gameData.loans || []), newLoan],
      stats: {
        ...gameData.stats,
        totalLoansTaken: (gameData.stats.totalLoansTaken || 0) + 1,
      },
    };

    persistProgress(updatedData);
  };

  // Resgatar Recompensa de Objetivo
  const handleClaimObjective = (objective: GameObjective) => {
    if (gameData.claimedObjectiveIds?.includes(objective.id)) return;
    sound.playStageUpgrade();
    const newMoney = addMoney(gameData.money, objective.rewardMoney);
    const newReputation = Math.min(100, (gameData.reputation ?? 50) + objective.rewardReputation);

    const updatedData: GameSaveData = {
      ...gameData,
      money: newMoney,
      reputation: newReputation,
      claimedObjectiveIds: [...(gameData.claimedObjectiveIds || []), objective.id],
    };

    persistProgress(updatedData);
  };

  // Conclusão de Pedido com Minigame Interativo
  const handleMinigameFinish = (result: MinigameResult) => {
    if (!selectedOrderForMinigame) return;
    const order = selectedOrderForMinigame;

    const newMoney = clampNonNegativeMoney(addMoney(gameData.money, result.netProfit));
    const newRep = Math.max(0, Math.min(100, (gameData.reputation ?? 50) + result.reputationChange));
    const remainingOrders = (gameData.activeOrders || []).filter((o) => o.id !== order.id);

    const summary: DayHistoryEntry = {
      day: gameData.day,
      actionType: 'pedido_minigame',
      title: `Pedido Concluído: ${order.title}`,
      description: `${result.feedbackMessage} Receita bruta: R$ ${result.grossRevenue.toFixed(2)}, Insumos: -R$ ${result.suppliesCost.toFixed(2)}${result.wasteCost > 0 ? `, Desperdício por erro: -R$ ${result.wasteCost.toFixed(2)}` : ''}${result.tipAmount > 0 ? `, Gorjeta por excelência: +R$ ${result.tipAmount.toFixed(2)}` : ''}.`,
      financialChange: result.netProfit,
      resultingBalance: newMoney,
      reputationChange: result.reputationChange,
      minigameScore: result.score,
      minigameBand: result.band,
    };

    const updatedData: GameSaveData = {
      ...gameData,
      money: newMoney,
      reputation: newRep,
      activeOrders: remainingOrders,
      history: [summary, ...gameData.history],
      stats: {
        ...gameData.stats,
        totalEarnedFromBusiness: addMoney(gameData.stats.totalEarnedFromBusiness || 0, result.grossRevenue),
        totalSpentOnSupplies: addMoney(
          gameData.stats.totalSpentOnSupplies || 0,
          addMoney(result.suppliesCost, result.wasteCost)
        ),
        businessCyclesRun: (gameData.stats.businessCyclesRun || 0) + 1,
        customersServed: (gameData.stats.customersServed || 0) + 1,
        perfectMinigamesCount: (gameData.stats.perfectMinigamesCount || 0) + (result.band === 'excelente' ? 1 : 0),
      },
    };

    persistProgress(updatedData);
    setSelectedOrderForMinigame(null);
    setShowDailyPlanner(false);
    setDaySummary(summary);
  };

  // Compra de Melhoria Empresarial
  const handlePurchaseUpgrade = (upgrade: BusinessUpgrade) => {
    if (gameData.money < upgrade.cost) return;
    if (gameData.purchasedUpgrades?.includes(upgrade.id)) return;
    sound.playStageUpgrade();

    const newMoney = clampNonNegativeMoney(subtractMoney(gameData.money, upgrade.cost));
    const newUpgrades = [...(gameData.purchasedUpgrades || []), upgrade.id];

    const updatedData: GameSaveData = {
      ...gameData,
      money: newMoney,
      purchasedUpgrades: newUpgrades,
      stats: {
        ...gameData.stats,
        totalSpentOnUpgrades: addMoney(gameData.stats.totalSpentOnUpgrades || 0, upgrade.cost),
      },
    };

    persistProgress(updatedData);
  };

  // Evolução de Nível Empresarial (Níveis 1 a 5)
  const handleUpgradeLevel = (nextLevel: 2 | 3 | 4 | 5, cost: number) => {
    if (gameData.money < cost) return;
    sound.playStageUpgrade();

    const newMoney = clampNonNegativeMoney(subtractMoney(gameData.money, cost));
    const newRep = Math.min(100, (gameData.reputation ?? 50) + 10);

    const updatedData: GameSaveData = {
      ...gameData,
      money: newMoney,
      reputation: newRep,
      businessLevel: nextLevel,
      stats: {
        ...gameData.stats,
        totalSpentOnUpgrades: addMoney(gameData.stats.totalSpentOnUpgrades || 0, cost),
      },
    };

    persistProgress(updatedData);
  };

  // Avançar para o Próximo Dia
  const handleAdvanceDay = () => {
    sound.playDayPassed();
    setDaySummary(null);
    setStageUpgradeNotification(undefined);

    let currentBalance = gameData.money;
    let repPenalty = 0;
    const updatedLoans = [];

    if (gameData.loans && gameData.loans.length > 0) {
      for (const loan of gameData.loans) {
        if (currentBalance >= loan.dailyInstallment) {
          currentBalance = clampNonNegativeMoney(subtractMoney(currentBalance, loan.dailyInstallment));
          const nextRemaining = loan.installmentsRemaining - 1;
          if (nextRemaining > 0) {
            updatedLoans.push({
              ...loan,
              installmentsRemaining: nextRemaining,
              remainingAmount: clampNonNegativeMoney(subtractMoney(loan.remainingAmount, loan.dailyInstallment)),
              totalPaid: addMoney(loan.totalPaid, loan.dailyInstallment),
            });
          }
        } else {
          currentBalance = 0;
          repPenalty += 5;
          updatedLoans.push(loan);
        }
      }
    }

    if (gameData.completedActions.includes('consertar_eletricidade')) {
      currentBalance = clampNonNegativeMoney(subtractMoney(currentBalance, 10));
    }

    let totalWages = 0;
    if (gameData.purchasedUpgrades && gameData.purchasedUpgrades.length > 0) {
      for (const upgId of gameData.purchasedUpgrades) {
        const found = BUSINESS_UPGRADES.find((u) => u.id === upgId);
        if (found && found.dailyCost) {
          totalWages = addMoney(totalWages, found.dailyCost);
        }
      }
    }
    if (totalWages > 0) {
      currentBalance = clampNonNegativeMoney(subtractMoney(currentBalance, totalWages));
    }

    const nextDay = gameData.day + 1;
    const nextMonth = Math.floor((nextDay - 1) / 30) + 1;
    const nextRep = Math.max(10, Math.min(100, (gameData.reputation ?? 50) - repPenalty));

    const nextOrders = generateDailyOrders(
      gameData.chosenEnterpriseId,
      gameData.businessLevel || 1,
      nextRep
    );

    const updated: GameSaveData = {
      ...gameData,
      money: currentBalance,
      reputation: nextRep,
      loans: updatedLoans,
      activeOrders: nextOrders,
      day: nextDay,
      month: nextMonth,
      lastSavedAt: new Date().toISOString(),
      stats: {
        ...gameData.stats,
        totalSpentOnWages: addMoney(gameData.stats.totalSpentOnWages || 0, totalWages),
      },
    };

    persistProgress(updated);
    viewportRef.current?.centerOnProperty();
  };

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    sound.enabled = next;
  };

  const handlePropertyClick = useCallback(() => {
    sound.playClick();
    setShowDailyPlanner(true);
  }, []);

  const rendererSyncState = useMemo(
    () => ({
      completedActions: gameData.completedActions,
      specializedActionsCompleted: gameData.specializedActionsCompleted,
      chosenEnterpriseId: gameData.chosenEnterpriseId,
      currentStage: gameData.currentStageId,
      businessName: gameData.businessName,
      day: gameData.day,
    }),
    [
      gameData.completedActions,
      gameData.specializedActionsCompleted,
      gameData.chosenEnterpriseId,
      gameData.currentStageId,
      gameData.businessName,
      gameData.day,
    ]
  );

  return (
    <ErrorBoundary scope="app" onSwitchTo2D={() => setRenderMode('2d')}>
      <div className="relative w-screen h-screen overflow-hidden bg-slate-950 font-sans select-none">
        {gameState === 'TITLE_MENU' && (
          <TitleScreen
            onStartNewGame={handleStartNewGame}
            onContinueGame={handleContinueGame}
            onOpenSettings={() => setShowSettings(true)}
            savedGame={savedGame}
            saveSlots={saveSlots}
            activeSlotId={activeSlotId}
            onSelectSlot={setActiveSlotId}
            onDeleteSave={handleDeleteSave}
          />
        )}

        {gameState === 'SELECT_ENTERPRISE' && (
          <EnterpriseSelectionScreen
            onConfirm={handleConfirmEnterprise}
            onCancel={() => setGameState('TITLE_MENU')}
          />
        )}

        {gameState === 'PLAYING' && (
          <div className="relative w-full h-full">
            {/* HUD Superior e Controles — Sempre acessível mesmo se a GPU falhar */}
            <HUD
              gameData={gameData}
              onOpenDailyPlanner={() => setShowDailyPlanner(true)}
              onOpenEnterprises={() => setShowFutureEnterprises(true)}
              onOpenUpgrades={() => setShowCompanyUpgrades(true)}
              onOpenSettings={() => setShowSettings(true)}
              onOpenHelp={() => setShowHelp(true)}
              onReturnToMenu={() => {
                persistProgress(gameData, activeSlotId);
                setGameState('TITLE_MENU');
              }}
              onZoomIn={() => viewportRef.current?.zoomIn()}
              onZoomOut={() => viewportRef.current?.zoomOut()}
              onCenterCamera={() => viewportRef.current?.centerOnProperty()}
              onSetCameraPreset={(preset) => viewportRef.current?.setCameraPreset(preset)}
              activeRenderMode={activeRenderMode}
              soundEnabled={soundEnabled}
              onToggleSound={handleToggleSound}
            />

            {/* Viewport 3D/2D isolado em ErrorBoundary próprio */}
            <ErrorBoundary scope="viewport" onSwitchTo2D={() => setRenderMode('2d')}>
              <SceneViewport
                syncState={rendererSyncState}
                onPropertyClick={handlePropertyClick}
                viewportRef={viewportRef}
              />
            </ErrorBoundary>

            {/* Modais do Jogo */}
            {showDailyPlanner && (
              <DailyPlannerModal
                gameData={gameData}
                onClose={() => setShowDailyPlanner(false)}
                onExecuteRestoration={handleExecuteRestoration}
                onExecuteSpecializedRenovation={handleExecuteSpecializedRenovation}
                onExecuteJob={handleExecuteJob}
                onExecuteBusinessCycle={handleExecuteBusinessCycle}
                onTakeLoan={handleTakeLoan}
                onClaimObjective={handleClaimObjective}
                onAcceptOrder={(order) => setSelectedOrderForMinigame(order)}
                onOpenUpgrades={() => setShowCompanyUpgrades(true)}
              />
            )}

            {daySummary && (
              <DaySummaryModal
                summary={daySummary}
                newStageNotification={stageUpgradeNotification}
                onAdvanceDay={handleAdvanceDay}
              />
            )}

            {selectedOrderForMinigame && (
              <MinigameModal
                order={selectedOrderForMinigame}
                qualityBonusMultiplier={
                  ((gameData.businessLevel || 1) - 1) * 0.05 +
                  (gameData.purchasedUpgrades?.length || 0) * 0.03
                }
                onFinish={handleMinigameFinish}
                onCancel={() => setSelectedOrderForMinigame(null)}
              />
            )}

            {showCompanyUpgrades && (
              <CompanyUpgradesModal
                gameData={gameData}
                onClose={() => setShowCompanyUpgrades(false)}
                onPurchaseUpgrade={handlePurchaseUpgrade}
                onUpgradeLevel={handleUpgradeLevel}
              />
            )}

            {showFutureEnterprises && (
              <FutureEnterprisesModal
                onClose={() => setShowFutureEnterprises(false)}
                currentMoney={gameData.money}
                currentStageId={gameData.currentStageId}
              />
            )}

            {showHelp && <HelpModal onClose={() => setShowHelp(false)} />}
          </div>
        )}

        {/* Modal de Configurações, Gráficos e Backup (disponível no Menu e durante o jogo) */}
        {showSettings && (
          <GraphicsSettingsModal
            onClose={() => setShowSettings(false)}
            currentSave={gameState === 'PLAYING' ? gameData : savedGame}
            saveSlots={saveSlots}
            onManualSave={
              gameState === 'PLAYING'
                ? async (slotId) => {
                    await saveGame(gameData, slotId);
                    setActiveSlotId(slotId);
                    await refreshSlotsAndActive(slotId);
                  }
                : undefined
            }
            onImportedSave={(imported, slotId) => {
              setActiveSlotId(slotId);
              setSavedGame(imported);
              if (gameState === 'PLAYING') {
                setGameData(imported);
              }
              refreshSlotsAndActive(slotId);
            }}
          />
        )}
      </div>
    </ErrorBoundary>
  );
}
