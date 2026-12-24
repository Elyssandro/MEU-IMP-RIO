/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { excellentStreak, streakBonus } from './game/streak';
import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import {
  ActiveLoan,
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
  EntrepreneurSkill,
  StaffCandidate,
  BranchDefinition,
  BranchOperationFocus,
  CampaignChapter,
  FranchiseRoyaltyPolicy,
  FranchiseTerritoryDefinition,
  PricingStrategy,
  ShopCustomization,
  SupplyPack,
} from './types/game';
import {
  CameraPreset,
  EnvironmentSnapshot,
  NearbyInteraction,
  WorldInteractionAction,
} from './types/graphics';
import {
  INITIAL_MONEY,
  INITIAL_REPUTATION,
  PROPERTY_STAGES,
  ENTERPRISES,
  generateDailyOrders,
} from './game/constants';
import {
  applyStockSuppliesSavings,
  calculateEarlyLoanPayoff,
  canLevelUpBusiness,
  computeBusinessBonuses,
  computeDailyClosing,
  computeStaffOrderResult,
  getClaimableObjectives,
  getDailyEventById,
  getEffectiveJobPay,
  getEffectiveRenovationCost,
  rollDailyEvent,
} from './game/economy';
import {
  BRANCH_FOCUS_OPTIONS,
  computeMarketShare,
  computeStorefrontAttraction,
  FRANCHISE_ROYALTY_POLICIES,
  getBranchUpgradeCost,
  getClaimableCampaignChapters,
  getFranchiseSupportUpgradeCost,
  PRICING_STRATEGIES,
} from './game/expansion';
import { addMoney, clampNonNegativeMoney, formatBRL, subtractMoney } from './game/money';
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
import { AnalyticsModal } from './components/AnalyticsModal';
import { EntrepreneurSkillsModal } from './components/EntrepreneurSkillsModal';
import { StaffManagementModal } from './components/StaffManagementModal';
import { ShopOrganizerModal, ShopOrganizerTab } from './components/ShopOrganizerModal';
import { ExpansionModal } from './components/ExpansionModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { Toaster, toast as sonnerToast } from 'sonner';
import { createGameLifecycleActor, GameScreenState } from './game/stateMachine';
import { startInteractiveTutorial } from './services/tutorial';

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
    unlockedSkills: [],
    hiredStaff: [],
    activeOrders: generateDailyOrders(enterpriseId, 1, INITIAL_REPUTATION),
    activeEventId: null,
    ordersCompletedToday: 0,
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
  const lifecycleActorRef = useRef<ReturnType<typeof createGameLifecycleActor> | null>(null);
  if (!lifecycleActorRef.current) {
    lifecycleActorRef.current = createGameLifecycleActor().start();
  }
  const [gameState, setGameState] = useState<GameScreenState>(() =>
    String(lifecycleActorRef.current!.getSnapshot().value) as GameScreenState
  );
  const [savedGame, setSavedGame] = useState<GameSaveData | null>(null);
  const [saveSlots, setSaveSlots] = useState<Record<SaveSlotId, SaveSlotSummary | null>>({
    slot_1: null,
    slot_2: null,
    slot_3: null,
  });

  useEffect(() => {
    const actor = lifecycleActorRef.current;
    if (!actor) return;
    const subscription = actor.subscribe((snapshot) => {
      setGameState(String(snapshot.value) as GameScreenState);
    });
    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const soundEnabled = useSettingsStore((s) => s.soundEnabled);
  const setSoundEnabled = useSettingsStore((s) => s.setSoundEnabled);
  const activeSlotId = useSettingsStore((s) => s.activeSlotId);
  const setActiveSlotId = useSettingsStore((s) => s.setActiveSlotId);
  const activeRenderMode = useSettingsStore((s) => s.activeRenderMode);
  const setRenderMode = useSettingsStore((s) => s.setRenderMode);
  const reducedMotion = useSettingsStore((s) => s.reducedMotion);
  const weatherEffectsEnabled = useSettingsStore((s) => s.weatherEffectsEnabled);
  const timeCyclePaused = useSettingsStore((s) => s.timeCyclePaused);
  const timeCycleSpeed = useSettingsStore((s) => s.timeCycleSpeed);
  const setTimeCyclePaused = useSettingsStore((s) => s.setTimeCyclePaused);
  const setTimeCycleSpeed = useSettingsStore((s) => s.setTimeCycleSpeed);

  // Estado do Jogo Ativo
  const [gameData, setGameData] = useState<GameSaveData>(() => createInitialGameData());

  // Modais
  const [showDailyPlanner, setShowDailyPlanner] = useState(false);
  const [showFutureEnterprises, setShowFutureEnterprises] = useState(false);
  const [showCompanyUpgrades, setShowCompanyUpgrades] = useState(false);
  const [showEntrepreneurSkills, setShowEntrepreneurSkills] = useState(false);
  const [showStaffManagement, setShowStaffManagement] = useState(false);
  const [showShopOrganizer, setShowShopOrganizer] = useState(false);
  const [shopOrganizerInitialTab, setShopOrganizerInitialTab] = useState<ShopOrganizerTab>('layout');
  const [showExpansion, setShowExpansion] = useState(false);
  const [autoServeByStaff, setAutoServeByStaff] = useState(true);
  const [showAnalytics, setShowAnalytics] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [selectedOrderForMinigame, setSelectedOrderForMinigame] = useState<CustomerOrder | null>(null);
  const [showHelp, setShowHelp] = useState(false);
  const [daySummary, setDaySummary] = useState<DayHistoryEntry | null>(null);
  const [stageUpgradeNotification, setStageUpgradeNotification] = useState<PropertyStageInfo | undefined>(undefined);

  // Notificações empilháveis com Sonner
  const showToast = useCallback((message: string, tone: 'success' | 'info' | 'warning' = 'success') => {
    if (tone === 'warning') {
      sonnerToast.warning(message, { duration: 3800 });
    } else if (tone === 'info') {
      sonnerToast.info(message, { duration: 3400 });
    } else {
      sonnerToast.success(message, { duration: 3400 });
    }
  }, []);

  // Controle imperativo do viewport 3D/2D e estado de câmera/interação em 1ª e 3ª pessoa
  const viewportRef = useRef<SceneViewportHandle | null>(null);
  const [activeCameraPreset, setActiveCameraPreset] = useState<CameraPreset>('third_person');
  const [nearbyInteraction, setNearbyInteraction] = useState<NearbyInteraction | null>(null);
  const [environmentSnapshot, setEnvironmentSnapshot] = useState<EnvironmentSnapshot | null>(null);

  const anyModalOpen =
    showDailyPlanner ||
    showFutureEnterprises ||
    showCompanyUpgrades ||
    showEntrepreneurSkills ||
    showStaffManagement ||
    showShopOrganizer ||
    showExpansion ||
    showAnalytics ||
    showSettings ||
    showHelp ||
    Boolean(selectedOrderForMinigame) ||
    Boolean(daySummary);

  // Estado derivado da economia
  const activeEvent = useMemo(() => getDailyEventById(gameData.activeEventId), [gameData.activeEventId]);
  const marketShare = useMemo(() => computeMarketShare(gameData), [gameData]);
  const businessBonuses = useMemo(
    () =>
      computeBusinessBonuses(
        gameData.businessLevel || 1,
        gameData.purchasedUpgrades,
        gameData.unlockedSkills,
        gameData.hiredStaff,
        gameData.pricingStrategy,
        marketShare.demandBonusFromDominance,
        gameData.shopCustomization,
        gameData.ownedFranchises
      ),
    [
      gameData.businessLevel,
      gameData.purchasedUpgrades,
      gameData.unlockedSkills,
      gameData.hiredStaff,
      gameData.pricingStrategy,
      marketShare.demandBonusFromDominance,
      gameData.shopCustomization,
      gameData.ownedFranchises,
    ]
  );
  const claimableObjectivesCount = useMemo(() => getClaimableObjectives(gameData).length, [gameData]);
  const claimableCampaignCount = useMemo(
    () => getClaimableCampaignChapters(gameData).length,
    [gameData]
  );
  const levelUpAvailable = useMemo(() => canLevelUpBusiness(gameData), [gameData]);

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
        setShowEntrepreneurSkills(false);
        setShowStaffManagement(false);
        setShowShopOrganizer(false);
        setShowExpansion(false);
        setShowAnalytics(false);
        setShowSettings(false);
        setShowHelp(false);
        return;
      }

      if (gameState !== 'PLAYING' || !viewportRef.current || anyModalOpen) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (e.key === 'k' || e.key === 'K') {
        sound.playClick();
        setShowEntrepreneurSkills(true);
        return;
      }
      if (e.key === 'u' || e.key === 'U') {
        sound.playClick();
        setShowStaffManagement(true);
        return;
      }
      if (e.key === 'o' || e.key === 'O') {
        sound.playClick();
        setShopOrganizerInitialTab('layout');
        setShowShopOrganizer(true);
        return;
      }
      if (e.key === 'x' || e.key === 'X') {
        sound.playClick();
        setShowExpansion(true);
        return;
      }

      const isCharCam = activeCameraPreset === 'third_person' || activeCameraPreset === 'first_person';

      if (!isCharCam) {
        const speed = 25;
        if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') viewportRef.current.pan(0, speed);
        if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') viewportRef.current.pan(0, -speed);
        if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') viewportRef.current.pan(speed, 0);
        if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') viewportRef.current.pan(-speed, 0);
      }

      if (e.key === '+' || e.key === '=') viewportRef.current.zoomIn();
      if (e.key === '-' || e.key === '_') viewportRef.current.zoomOut();
      if (e.key === 'c' || e.key === 'C') viewportRef.current.centerOnProperty();
      if (e.key === '1') viewportRef.current.setCameraPreset('isometric');
      if (e.key === '2') viewportRef.current.setCameraPreset('front');
      if (e.key === '3') viewportRef.current.setCameraPreset('top');
      if (e.key === '4') viewportRef.current.setCameraPreset('third_person');
      if (e.key === '5') viewportRef.current.setCameraPreset('first_person');
      if (e.key === 'v' || e.key === 'V') {
        const nextPreset: CameraPreset =
          activeCameraPreset === 'third_person'
            ? 'first_person'
            : activeCameraPreset === 'first_person'
            ? 'isometric'
            : 'third_person';
        viewportRef.current.setCameraPreset(nextPreset);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameState, activeCameraPreset, anyModalOpen]);

  /**
   * Fecha o dia aplicando parcelas de empréstimos, energia e folha salarial de forma
   * totalmente transparente no resumo do dia e no histórico persistido.
   */
  const finalizeDayWithAction = useCallback(
    (
      dataAfterAction: GameSaveData,
      actionSummary: Omit<
        DayHistoryEntry,
        | 'resultingBalance'
        | 'loanDeduction'
        | 'utilityDeduction'
        | 'wagesDeduction'
        | 'franchiseRoyaltyIncome'
        | 'branchNetIncome'
        | 'missedLoanCount'
      >,
      upgradeInfo?: PropertyStageInfo
    ) => {
      const closing = computeDailyClosing(dataAfterAction, activeEvent);
      const netRepChange = (actionSummary.reputationChange ?? 0) - closing.reputationPenalty;

      const finalSummary: DayHistoryEntry = {
        ...actionSummary,
        loanDeduction: closing.loanDeduction > 0 ? closing.loanDeduction : undefined,
        utilityDeduction: closing.utilityDeduction > 0 ? closing.utilityDeduction : undefined,
        wagesDeduction: closing.wagesDeduction > 0 ? closing.wagesDeduction : undefined,
        franchiseRoyaltyIncome:
          closing.franchiseRoyaltyIncome > 0 ? closing.franchiseRoyaltyIncome : undefined,
        branchNetIncome: closing.branchNetIncome > 0 ? closing.branchNetIncome : undefined,
        missedLoanCount: closing.missedLoanCount > 0 ? closing.missedLoanCount : undefined,
        reputationChange: netRepChange !== 0 ? netRepChange : undefined,
        resultingBalance: closing.resultingBalance,
      };

      const closedData: GameSaveData = {
        ...dataAfterAction,
        money: closing.resultingBalance,
        reputation: closing.resultingReputation,
        loans: closing.updatedLoans,
        ordersCompletedToday: 0,
        history: [finalSummary, ...dataAfterAction.history],
        stats: {
          ...dataAfterAction.stats,
          totalEarnedFromBusiness: addMoney(
            addMoney(dataAfterAction.stats.totalEarnedFromBusiness || 0, closing.franchiseRoyaltyIncome),
            closing.branchNetIncome
          ),
          totalSpentOnWages: addMoney(dataAfterAction.stats.totalSpentOnWages || 0, closing.wagesDeduction),
        },
      };

      persistProgress(closedData);
      setShowDailyPlanner(false);
      setStageUpgradeNotification(upgradeInfo);
      setDaySummary(finalSummary);
    },
    [activeEvent, persistProgress]
  );

  const handleStartNewGame = (slotId: SaveSlotId) => {
    sound.playClick();
    setActiveSlotId(slotId);
    lifecycleActorRef.current?.send({ type: 'START_NEW_GAME' });
  };

  const handleConfirmEnterprise = (
    enterpriseId: EnterpriseId,
    businessName: string,
    playerName: string
  ) => {
    const freshGame = createInitialGameData(enterpriseId, businessName, playerName);
    persistProgress(freshGame, activeSlotId);
    lifecycleActorRef.current?.send({ type: 'CONFIRM_ENTERPRISE', day: freshGame.day });
    sound.playStageUpgrade();
  };

  const handleContinueGame = async (slotId: SaveSlotId) => {
    const loaded = await loadGame(slotId);
    if (loaded) {
      const loadedMarket = computeMarketShare(loaded);
      const bonuses = computeBusinessBonuses(
        loaded.businessLevel || 1,
        loaded.purchasedUpgrades,
        loaded.unlockedSkills,
        loaded.hiredStaff,
        loaded.pricingStrategy,
        loadedMarket.demandBonusFromDominance,
        loaded.shopCustomization,
        loaded.ownedFranchises
      );
      const needsQueueTopUp =
        (loaded.ordersCompletedToday || 0) === 0 &&
        (loaded.activeOrders?.length || 0) < bonuses.dailyOrderLimit;

      const hydratedGame: GameSaveData = needsQueueTopUp
        ? {
            ...loaded,
            activeOrders: generateDailyOrders(
              loaded.chosenEnterpriseId,
              loaded.businessLevel || 1,
              loaded.reputation ?? 50,
              loaded.purchasedUpgrades,
              getDailyEventById(loaded.activeEventId),
              loaded.unlockedSkills,
              loaded.hiredStaff,
              loaded.pricingStrategy,
              loadedMarket.demandBonusFromDominance,
              loaded.shopCustomization
            ),
          }
        : loaded;

      setActiveSlotId(slotId);
      setGameData(hydratedGame);
      setSavedGame(hydratedGame);
      lifecycleActorRef.current?.send({ type: 'CONTINUE_GAME', day: hydratedGame.day });
      sound.playClick();
    }
  };

  const handleDeleteSave = async (slotId: SaveSlotId) => {
    await deleteSave(slotId);
    await refreshSlotsAndActive(activeSlotId);
  };

  // Executar Reforma Básica (Consome o Dia)
  const handleExecuteRestoration = (action: RestorationAction) => {
    const effectiveCost = getEffectiveRenovationCost(action.cost, activeEvent);
    if (gameData.money < effectiveCost) return;
    if (gameData.completedActions.includes(action.id)) return;

    const newCompleted = [...gameData.completedActions, action.id];
    const prevStage = gameData.currentStageId;
    const newStage = calculateStage(newCompleted);
    const newMoney = clampNonNegativeMoney(subtractMoney(gameData.money, effectiveCost));

    let upgradeInfo: PropertyStageInfo | undefined = undefined;
    if (newStage > prevStage) {
      upgradeInfo = PROPERTY_STAGES[newStage];
      sound.playStageUpgrade();
    } else if (action.category === 'Higienização' || action.category === 'Descarte') {
      sound.playClean();
    } else {
      sound.playHammer();
    }

    const dataAfterAction: GameSaveData = {
      ...gameData,
      money: newMoney,
      completedActions: newCompleted,
      currentStageId: newStage,
      stats: {
        ...gameData.stats,
        totalSpentOnRenovation: addMoney(gameData.stats.totalSpentOnRenovation, effectiveCost),
        renovationDays: gameData.stats.renovationDays + 1,
      },
    };

    finalizeDayWithAction(
      dataAfterAction,
      {
        day: gameData.day,
        actionType: 'reforma',
        title: `Reforma Realizada: ${action.name}`,
        description: `${action.description} Consequência visual: ${action.visualEffectDescription}`,
        financialChange: -effectiveCost,
        stageReached: upgradeInfo,
      },
      upgradeInfo
    );
  };

  // Executar Reforma Especializada do Segmento (Consome o Dia)
  const handleExecuteSpecializedRenovation = (renovation: EnterpriseDefinition['specializedRenovation']) => {
    const effectiveCost = getEffectiveRenovationCost(renovation.cost, activeEvent);
    if (gameData.money < effectiveCost) return;
    if (gameData.specializedActionsCompleted.includes(renovation.id)) return;

    sound.playHammer();

    const newSpecialized = [...gameData.specializedActionsCompleted, renovation.id];
    const newMoney = clampNonNegativeMoney(subtractMoney(gameData.money, effectiveCost));
    const repGain = Math.round(5 * (activeEvent?.reputationGainMultiplier ?? 1));
    const newReputation = Math.min(100, (gameData.reputation ?? 50) + repGain);

    const dataAfterAction: GameSaveData = {
      ...gameData,
      money: newMoney,
      reputation: newReputation,
      specializedActionsCompleted: newSpecialized,
      stats: {
        ...gameData.stats,
        totalSpentOnRenovation: addMoney(gameData.stats.totalSpentOnRenovation, effectiveCost),
        renovationDays: gameData.stats.renovationDays + 1,
      },
    };

    finalizeDayWithAction(dataAfterAction, {
      day: gameData.day,
      actionType: 'reforma_especial',
      title: `Adequação Especializada: ${renovation.name}`,
      description: `${renovation.description} Impacto visual: ${renovation.visualEffectDescription}`,
      financialChange: -effectiveCost,
      reputationChange: repGain,
    });
  };

  // Executar Trabalho Temporário (Consome o Dia)
  const handleExecuteJob = (job: TemporaryJob) => {
    sound.playCoin();

    let earned = getEffectiveJobPay(job.basePay, activeEvent);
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

    const dataAfterAction: GameSaveData = {
      ...gameData,
      money: newMoney,
      stats: {
        ...gameData.stats,
        totalEarnedFromJobs: addMoney(gameData.stats.totalEarnedFromJobs, earned),
        daysWorked: gameData.stats.daysWorked + 1,
      },
    };

    finalizeDayWithAction(dataAfterAction, {
      day: gameData.day,
      actionType: 'trabalho',
      title: `Diária Recebida: ${job.title}`,
      description: `${job.description} ${narrative}`,
      financialChange: earned,
    });
  };

  // Executar Ciclo Operacional Rápido da Própria Empresa (Consome o Dia)
  const handleExecuteBusinessCycle = () => {
    const ent = ENTERPRISES[gameData.chosenEnterpriseId] || ENTERPRISES['grafica'];
    const op = ent.operationalMechanic;
    const effectiveCost = Math.max(
      15,
      Math.round(op.costPerCycle * (1 - businessBonuses.suppliesDiscountRatio) * (activeEvent?.suppliesCostMultiplier ?? 1))
    );

    if (gameData.money < effectiveCost) return;

    sound.playCoin();

    const repFactor = ((gameData.reputation ?? 50) / 100) * 0.3 + 0.85;
    const rawRevenue = op.baseRevenueMin + Math.random() * (op.baseRevenueMax - op.baseRevenueMin);
    const grossRevenue = Math.round(
      rawRevenue *
        repFactor *
        businessBonuses.demandMultiplier *
        (1 + businessBonuses.netMarginBonusRatio) *
        (activeEvent?.orderBudgetMultiplier ?? 1)
    );
    const netProfit = subtractMoney(grossRevenue, effectiveCost);
    const newMoney = clampNonNegativeMoney(addMoney(gameData.money, netProfit));
    const repGain = Math.round(
      3 * (activeEvent?.reputationGainMultiplier ?? 1) * businessBonuses.reputationGainMultiplier
    );
    const newReputation = Math.min(100, (gameData.reputation ?? 50) + repGain);
    const customersThisCycle = Math.floor(Math.random() * 8) + 6;

    const dataAfterAction: GameSaveData = {
      ...gameData,
      money: newMoney,
      reputation: newReputation,
      stats: {
        ...gameData.stats,
        totalEarnedFromBusiness: addMoney(gameData.stats.totalEarnedFromBusiness, grossRevenue),
        totalSpentOnSupplies: addMoney(gameData.stats.totalSpentOnSupplies, effectiveCost),
        businessCyclesRun: (gameData.stats.businessCyclesRun || 0) + 1,
        customersServed: (gameData.stats.customersServed || 0) + customersThisCycle,
      },
    };

    finalizeDayWithAction(dataAfterAction, {
      day: gameData.day,
      actionType: 'empresa',
      title: `Operação Concluída: ${op.operationName}`,
      description: `${op.narrativeSuccess} Atendidos ${customersThisCycle} clientes. Receita bruta: R$ ${grossRevenue.toFixed(2)} (Custo de insumos: R$ ${effectiveCost.toFixed(2)}).`,
      financialChange: netProfit,
      reputationChange: repGain,
    });
  };

  // Contratar Empréstimo
  const handleTakeLoan = (loanPlan: LoanPlan) => {
    sound.playCoin();
    const newMoney = addMoney(gameData.money, loanPlan.amount);
    const newLoan: ActiveLoan = {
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
    showToast(`Crédito liberado: +${formatBRL(loanPlan.amount)} em caixa!`, 'info');
  };

  // Quitar Empréstimo Antecipadamente com 10% de Desconto
  const handlePayoffLoan = (loan: ActiveLoan) => {
    const payoffCost = calculateEarlyLoanPayoff(loan);
    if (gameData.money < payoffCost) return;

    sound.playSuccess();
    const newMoney = clampNonNegativeMoney(subtractMoney(gameData.money, payoffCost));
    const remainingLoans = (gameData.loans || []).filter((l) => l.id !== loan.id);
    const newRep = Math.min(100, (gameData.reputation ?? 50) + 3);

    const updatedData: GameSaveData = {
      ...gameData,
      money: newMoney,
      reputation: newRep,
      loans: remainingLoans,
    };

    persistProgress(updatedData);
    showToast(`Empréstimo "${loan.title}" quitado com 10% de desconto! (+3 Rep)`, 'success');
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
    showToast(
      `Objetivo "${objective.title}" resgatado: +${formatBRL(objective.rewardMoney)} e +${objective.rewardReputation} Rep!`,
      'success'
    );
  };

  // Conclusão de Pedido com Minigame Interativo (suporta múltiplos pedidos/dia em níveis altos)
  const handleMinigameFinish = (baseResult: MinigameResult) => {
    if (!selectedOrderForMinigame) return;
    const order = selectedOrderForMinigame;

    // Bônus de sequência: só quando esta entrega também é excelente
    const bonus =
      baseResult.band === 'excelente'
        ? streakBonus(excellentStreak(gameData.history), baseResult.grossRevenue)
        : 0;
    const result: MinigameResult = {
      ...baseResult,
      tipAmount: addMoney(baseResult.tipAmount, bonus),
      netProfit: addMoney(baseResult.netProfit, bonus),
      feedbackMessage:
        bonus > 0
          ? `${baseResult.feedbackMessage} Bônus de sequência: +${formatBRL(bonus)}.`
          : baseResult.feedbackMessage,
    };

    const newMoney = clampNonNegativeMoney(addMoney(gameData.money, result.netProfit));
    const newRep = Math.max(0, Math.min(100, (gameData.reputation ?? 50) + result.reputationChange));
    const remainingOrders = (gameData.activeOrders || []).filter((o) => o.id !== order.id);
    const nextOrdersDone = (gameData.ordersCompletedToday || 0) + 1;

    const stockUsed = (gameData.suppliesStock ?? 0) > 0;
    const nextSuppliesStock = stockUsed ? Math.max(0, (gameData.suppliesStock ?? 0) - 1) : gameData.suppliesStock ?? 0;

    const description = `${result.feedbackMessage} Receita bruta: R$ ${result.grossRevenue.toFixed(2)}, Insumos: -R$ ${result.suppliesCost.toFixed(2)}${
      stockUsed ? ' (Estoque -65%)' : ''
    }${result.wasteCost > 0 ? `, Desperdício por erro: -R$ ${result.wasteCost.toFixed(2)}` : ''}${
      result.tipAmount > 0 ? `, Gorjeta: +R$ ${result.tipAmount.toFixed(2)}` : ''
    }.`;

    const dataAfterOrder: GameSaveData = {
      ...gameData,
      money: newMoney,
      reputation: newRep,
      suppliesStock: nextSuppliesStock,
      activeOrders: remainingOrders,
      ordersCompletedToday: nextOrdersDone,
      stats: {
        ...gameData.stats,
        totalEarnedFromBusiness: addMoney(gameData.stats.totalEarnedFromBusiness || 0, result.grossRevenue),
        totalSpentOnSupplies: addMoney(
          gameData.stats.totalSpentOnSupplies || 0,
          addMoney(result.suppliesCost, result.wasteCost)
        ),
        businessCyclesRun: (gameData.stats.businessCyclesRun || 0) + 1,
        customersServed: (gameData.stats.customersServed || 0) + 1,
        perfectMinigamesCount:
          (gameData.stats.perfectMinigamesCount || 0) + (result.band === 'excelente' ? 1 : 0),
      },
    };

    setSelectedOrderForMinigame(null);

    const canServeMoreToday =
      nextOrdersDone < businessBonuses.dailyOrderLimit && remainingOrders.length > 0;

    if (canServeMoreToday) {
      const partialEntry: DayHistoryEntry = {
        day: gameData.day,
        actionType: 'pedido_minigame',
        title: `Pedido Entregue: ${order.title}`,
        description,
        financialChange: result.netProfit,
        resultingBalance: newMoney,
        reputationChange: result.reputationChange,
        minigameScore: result.score,
        minigameBand: result.band,
      };
      persistProgress({
        ...dataAfterOrder,
        history: [partialEntry, ...dataAfterOrder.history],
      });
      showToast(
        `Pedido entregue (${result.netProfit >= 0 ? '+' : ''}${formatBRL(result.netProfit)})! Você pode atender mais ${
          businessBonuses.dailyOrderLimit - nextOrdersDone
        } pedido(s) hoje.`,
        result.band === 'ruim' ? 'warning' : 'success'
      );
      return;
    }

    finalizeDayWithAction(dataAfterOrder, {
      day: gameData.day,
      actionType: 'pedido_minigame',
      title: `Pedido Concluído: ${order.title}`,
      description,
      financialChange: result.netProfit,
      reputationChange: result.reputationChange,
      minigameScore: result.score,
      minigameBand: result.band,
    });
  };

  // Encerrar expediente manualmente após atender 1+ pedidos no modo multi-pedidos
  const handleEndDayNow = useCallback(() => {
    const served = gameData.ordersCompletedToday || 0;
    finalizeDayWithAction(gameData, {
      day: gameData.day,
      actionType: 'descanso',
      title: `Expediente Encerrado (${served} ${served === 1 ? 'pedido' : 'pedidos'} atendidos)`,
      description: 'Você encerrou as operações do dia com a loja organizada e preparou o caixa para amanhã.',
      financialChange: 0,
    });
  }, [finalizeDayWithAction, gameData]);

  // Atendimento automático concluído por balconista contratado no balcão 3D
  const handleStaffCompleteOrder = useCallback(
    (orderId: string, staffName: string, staffScore: number) => {
      if (selectedOrderForMinigame) return;
      const isShopOpen =
        gameData.currentStageId >= 5 && gameData.specializedActionsCompleted.length > 0;
      const currentOrdersDone = gameData.ordersCompletedToday || 0;
      if (!isShopOpen || currentOrdersDone >= businessBonuses.dailyOrderLimit) return;

      const order = gameData.activeOrders?.find((o) => o.id === orderId);
      if (!order) return;

      const { effectiveOrder: discountedOrder, stockConsumed } = applyStockSuppliesSavings(
        order,
        gameData.suppliesStock ?? 0
      );

      const result = computeStaffOrderResult(
        discountedOrder,
        staffScore,
        staffName,
        businessBonuses,
        activeEvent?.reputationGainMultiplier ?? 1
      );

      sound.playCoin();

      const newMoney = clampNonNegativeMoney(addMoney(gameData.money, result.netProfit));
      const newReputation = Math.max(
        0,
        Math.min(100, (gameData.reputation ?? 50) + result.reputationChange)
      );
      const remainingOrders = (gameData.activeOrders || []).filter((o) => o.id !== order.id);
      const nextOrdersDone = currentOrdersDone + 1;
      const nextSuppliesStock = stockConsumed
        ? Math.max(0, (gameData.suppliesStock ?? 0) - 1)
        : gameData.suppliesStock ?? 0;
      const hasMoreToday =
        nextOrdersDone < businessBonuses.dailyOrderLimit && remainingOrders.length > 0;

      const historyEntry: DayHistoryEntry = {
        day: gameData.day,
        actionType: 'pedido_minigame',
        title: `Atendimento da Equipe: ${order.title}`,
        description: `${staffName} atendeu ${order.customerName} no balcão 3D (Nota ${result.score}/100 · Bruto ${formatBRL(result.grossRevenue)}, Gorjeta ${formatBRL(result.tipAmount)}, Insumos -${formatBRL(result.suppliesCost)}${stockConsumed ? ' c/ Estoque' : ''}).`,
        financialChange: result.netProfit,
        resultingBalance: newMoney,
        reputationChange: result.reputationChange,
        minigameScore: result.score,
        minigameBand: result.band,
      };

      const updatedData: GameSaveData = {
        ...gameData,
        money: newMoney,
        reputation: newReputation,
        suppliesStock: nextSuppliesStock,
        activeOrders: remainingOrders,
        ordersCompletedToday: nextOrdersDone,
        history: [historyEntry, ...gameData.history],
        stats: {
          ...gameData.stats,
          totalEarnedFromBusiness: addMoney(
            gameData.stats.totalEarnedFromBusiness || 0,
            result.grossRevenue
          ),
          totalSpentOnSupplies: addMoney(
            gameData.stats.totalSpentOnSupplies || 0,
            result.suppliesCost
          ),
          businessCyclesRun: (gameData.stats.businessCyclesRun || 0) + 1,
          customersServed: (gameData.stats.customersServed || 0) + 1,
          perfectMinigamesCount:
            (gameData.stats.perfectMinigamesCount || 0) +
            (result.band === 'excelente' ? 1 : 0),
        },
      };

      persistProgress(updatedData);

      if (hasMoreToday) {
        showToast(
          `${staffName} atendeu ${order.customerName} (+${formatBRL(result.netProfit)} · ${nextOrdersDone}/${businessBonuses.dailyOrderLimit})!`,
          'success'
        );
      } else {
        showToast(
          `${staffName} concluiu o último pedido de hoje (+${formatBRL(result.netProfit)})! Clique em Encerrar Dia para fechar o caixa.`,
          'success'
        );
      }
    },
    [
      activeEvent?.reputationGainMultiplier,
      businessBonuses,
      gameData,
      persistProgress,
      selectedOrderForMinigame,
      showToast,
    ]
  );

  // Compra de Melhoria Empresarial
  const handlePurchaseUpgrade = (upgrade: BusinessUpgrade) => {
    if (gameData.money < upgrade.cost) return;
    if (gameData.purchasedUpgrades?.includes(upgrade.id)) return;
    sound.playStageUpgrade();

    const newMoney = clampNonNegativeMoney(subtractMoney(gameData.money, upgrade.cost));
    const newUpgrades = [...(gameData.purchasedUpgrades || []), upgrade.id];
    const instantRepBoost = upgrade.id === 'upg_est_climatizacao' ? 8 : 0;
    const newRep = Math.min(100, (gameData.reputation ?? 50) + instantRepBoost);

    const updatedData: GameSaveData = {
      ...gameData,
      money: newMoney,
      reputation: newRep,
      purchasedUpgrades: newUpgrades,
      stats: {
        ...gameData.stats,
        totalSpentOnUpgrades: addMoney(gameData.stats.totalSpentOnUpgrades || 0, upgrade.cost),
      },
    };

    persistProgress(updatedData);
    showToast(
      `Melhoria "${upgrade.name}" instalada!${instantRepBoost > 0 ? ` (+${instantRepBoost} Rep)` : ''}`,
      'success'
    );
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
    showToast(`Parabéns! Sua empresa evoluiu para o Nível ${nextLevel} (+10 Rep)!`, 'success');
  };

  // Desbloquear Habilidade Passiva do Empreendedor (Administração, Vendas ou Marketing)
  const handleUnlockSkill = (skill: EntrepreneurSkill) => {
    const unlocked = gameData.unlockedSkills || [];
    if (unlocked.includes(skill.id)) return;
    if (!skill.prerequisites.every((p) => unlocked.includes(p))) return;
    if (gameData.money < skill.cost) return;

    const newMoney = clampNonNegativeMoney(subtractMoney(gameData.money, skill.cost));
    const nextSkills = [...unlocked, skill.id];
    const nextBonuses = computeBusinessBonuses(
      gameData.businessLevel || 1,
      gameData.purchasedUpgrades,
      nextSkills,
      gameData.hiredStaff,
      gameData.pricingStrategy,
      marketShare.demandBonusFromDominance,
      gameData.shopCustomization,
      gameData.ownedFranchises
    );
    const remainingSlots = Math.max(0, nextBonuses.dailyOrderLimit - (gameData.ordersCompletedToday || 0));
    let nextActiveOrders = gameData.activeOrders;
    if (remainingSlots > (gameData.activeOrders?.length || 0)) {
      const extraNeeded = remainingSlots - (gameData.activeOrders?.length || 0);
      const generated = generateDailyOrders(
        gameData.chosenEnterpriseId,
        gameData.businessLevel || 1,
        gameData.reputation ?? 50,
        gameData.purchasedUpgrades,
        activeEvent,
        nextSkills,
        gameData.hiredStaff,
        gameData.pricingStrategy,
        marketShare.demandBonusFromDominance,
        gameData.shopCustomization
      );
      nextActiveOrders = [...(gameData.activeOrders || []), ...generated.slice(0, extraNeeded)];
    }

    const updatedData: GameSaveData = {
      ...gameData,
      money: newMoney,
      unlockedSkills: nextSkills,
      activeOrders: nextActiveOrders,
      stats: {
        ...gameData.stats,
        totalSpentOnUpgrades: addMoney(gameData.stats.totalSpentOnUpgrades || 0, skill.cost),
      },
    };

    persistProgress(updatedData);
    showToast(`Habilidade "${skill.name}" desbloqueada! ${skill.effectText}`, 'success');
  };

  // Contratar Balconista ou Auxiliar Ativo na Loja 3D
  const handleHireStaff = (candidate: StaffCandidate) => {
    const hired = gameData.hiredStaff || [];
    if (hired.includes(candidate.id)) return;
    if ((gameData.businessLevel || 1) < candidate.minBusinessLevel) return;
    if (gameData.money < candidate.hiringCost) return;

    const newMoney = clampNonNegativeMoney(subtractMoney(gameData.money, candidate.hiringCost));
    const nextHired = [...hired, candidate.id];
    const nextBonuses = computeBusinessBonuses(
      gameData.businessLevel || 1,
      gameData.purchasedUpgrades,
      gameData.unlockedSkills,
      nextHired,
      gameData.pricingStrategy,
      marketShare.demandBonusFromDominance,
      gameData.shopCustomization,
      gameData.ownedFranchises
    );
    const remainingSlots = Math.max(0, nextBonuses.dailyOrderLimit - (gameData.ordersCompletedToday || 0));
    let nextActiveOrders = gameData.activeOrders;
    if (remainingSlots > (gameData.activeOrders?.length || 0)) {
      const extraNeeded = remainingSlots - (gameData.activeOrders?.length || 0);
      const generated = generateDailyOrders(
        gameData.chosenEnterpriseId,
        gameData.businessLevel || 1,
        gameData.reputation ?? 50,
        gameData.purchasedUpgrades,
        activeEvent,
        gameData.unlockedSkills,
        nextHired,
        gameData.pricingStrategy,
        marketShare.demandBonusFromDominance,
        gameData.shopCustomization
      );
      nextActiveOrders = [...(gameData.activeOrders || []), ...generated.slice(0, extraNeeded)];
    }

    const updatedData: GameSaveData = {
      ...gameData,
      money: newMoney,
      hiredStaff: nextHired,
      activeOrders: nextActiveOrders,
      stats: {
        ...gameData.stats,
        totalSpentOnUpgrades: addMoney(gameData.stats.totalSpentOnUpgrades || 0, candidate.hiringCost),
      },
    };

    persistProgress(updatedData);
    showToast(`${candidate.name} (${candidate.roleTitle}) entrou em serviço na loja 3D!`, 'success');
  };

  // Dispensar Funcionário Contratado
  const handleDismissStaff = (candidate: StaffCandidate) => {
    const hired = gameData.hiredStaff || [];
    if (!hired.includes(candidate.id)) return;

    const updatedData: GameSaveData = {
      ...gameData,
      hiredStaff: hired.filter((id) => id !== candidate.id),
    };

    persistProgress(updatedData);
    showToast(`${candidate.name} foi dispensado(a) da equipe.`, 'info');
  };

  // Reorganizar ordem dos setores da loja (Dnd Kit)
  const handleReorderShopZones = (nextZoneIds: string[]) => {
    const updatedData: GameSaveData = {
      ...gameData,
      shopLayoutSlots: nextZoneIds,
    };
    persistProgress(updatedData);
    showToast('Layout dos setores da loja atualizado e salvo!', 'success');
  };

  // Reorganizar prioridade da fila de clientes (Dnd Kit)
  const handleReorderActiveOrders = (nextOrders: CustomerOrder[]) => {
    const updatedData: GameSaveData = {
      ...gameData,
      activeOrders: nextOrders,
    };
    persistProgress(updatedData);
    const first = nextOrders[0];
    if (first) {
      showToast(`Prioridade #1 da fila: ${first.customerName} (${first.title}).`, 'info');
    }
  };

  // Atualizar customização visual 3D da loja (fachada, letreiro, vitrine, cores, piso e iluminação)
  const handleUpdateShopCustomization = (nextCustomization: ShopCustomization) => {
    const nextBase: GameSaveData = {
      ...gameData,
      shopCustomization: nextCustomization,
    };
    const nextMarket = computeMarketShare(nextBase);
    let nextActiveOrders = gameData.activeOrders;
    if ((gameData.ordersCompletedToday || 0) === 0) {
      nextActiveOrders = generateDailyOrders(
        gameData.chosenEnterpriseId,
        gameData.businessLevel || 1,
        gameData.reputation ?? 50,
        gameData.purchasedUpgrades,
        activeEvent,
        gameData.unlockedSkills,
        gameData.hiredStaff,
        gameData.pricingStrategy,
        nextMarket.demandBonusFromDominance,
        nextCustomization
      );
    }
    const attraction = computeStorefrontAttraction(nextCustomization);
    persistProgress({
      ...nextBase,
      activeOrders: nextActiveOrders,
    });
    showToast(
      `Fachada e loja 3D atualizadas! Atração principal: ${attraction.dominantProfiles[0]} · ${attraction.dominantProfiles[1]}.`,
      'success'
    );
  };

  // Inaugurar nova filial comercial no bairro
  const handleOpenBranch = (branch: BranchDefinition) => {
    const owned = gameData.ownedBranches ?? [];
    if (owned.some((b) => b.id === branch.id)) return;
    if (
      gameData.currentStageId < branch.minStageId ||
      (gameData.businessLevel || 1) < branch.minBusinessLevel ||
      owned.length < branch.minOwnedBranches
    ) {
      return;
    }
    if (gameData.money < branch.openCost) return;

    sound.playStageUpgrade();
    const newMoney = clampNonNegativeMoney(subtractMoney(gameData.money, branch.openCost));
    const newRep = Math.min(100, (gameData.reputation ?? 50) + 4);
    const updatedData: GameSaveData = {
      ...gameData,
      money: newMoney,
      reputation: newRep,
      ownedBranches: [
        ...owned,
        { id: branch.id, tier: 1, openedOnDay: gameData.day, operationFocus: 'padrao' },
      ],
      stats: {
        ...gameData.stats,
        totalSpentOnUpgrades: addMoney(gameData.stats.totalSpentOnUpgrades || 0, branch.openCost),
      },
    };
    persistProgress(updatedData);
    showToast(`Filial "${branch.name}" inaugurada! (+4 Rep e lucro diário garantido)`, 'success');
  };

  // Evoluir porte de uma filial existente (Tier 1 -> 2 -> 3)
  const handleUpgradeBranch = (branch: BranchDefinition) => {
    const owned = gameData.ownedBranches ?? [];
    const current = owned.find((b) => b.id === branch.id);
    if (!current || current.tier >= 3) return;
    const upgradeCost = getBranchUpgradeCost(branch, current.tier);
    if (gameData.money < upgradeCost) return;

    sound.playStageUpgrade();
    const nextTier = (current.tier + 1) as 1 | 2 | 3;
    const newMoney = clampNonNegativeMoney(subtractMoney(gameData.money, upgradeCost));
    const newRep = Math.min(100, (gameData.reputation ?? 50) + 2);
    const updatedData: GameSaveData = {
      ...gameData,
      money: newMoney,
      reputation: newRep,
      ownedBranches: owned.map((b) => (b.id === branch.id ? { ...b, tier: nextTier } : b)),
      stats: {
        ...gameData.stats,
        totalSpentOnUpgrades: addMoney(gameData.stats.totalSpentOnUpgrades || 0, upgradeCost),
      },
    };
    persistProgress(updatedData);
    showToast(`Filial "${branch.name}" elevada ao Porte ${nextTier}/3! (+2 Rep)`, 'success');
  };

  // Ajustar estratégia operacional de uma filial (Equilibrada / Alta Margem / Domínio Local)
  const handleSetBranchFocus = (branchId: string, focus: BranchOperationFocus) => {
    const owned = gameData.ownedBranches ?? [];
    if (!owned.some((b) => b.id === branchId)) return;
    const updatedData: GameSaveData = {
      ...gameData,
      ownedBranches: owned.map((b) => (b.id === branchId ? { ...b, operationFocus: focus } : b)),
    };
    persistProgress(updatedData);
    showToast(`Diretriz da filial alterada para "${BRANCH_FOCUS_OPTIONS[focus].label}".`, 'info');
  };

  // Licenciar novo território de franquia na cidade
  const handleOpenFranchise = (franchise: FranchiseTerritoryDefinition) => {
    const ownedBranches = gameData.ownedBranches ?? [];
    const ownedFranchises = gameData.ownedFranchises ?? [];
    if (ownedFranchises.some((f) => f.id === franchise.id)) return;
    if (
      (gameData.businessLevel || 1) < franchise.minBusinessLevel ||
      ownedBranches.length < franchise.minOwnedBranches
    ) {
      return;
    }
    if (gameData.money < franchise.licenseCost) return;

    sound.playStageUpgrade();
    const newMoney = clampNonNegativeMoney(subtractMoney(gameData.money, franchise.licenseCost));
    const newRep = Math.min(100, (gameData.reputation ?? 50) + 5);
    const updatedData: GameSaveData = {
      ...gameData,
      money: newMoney,
      reputation: newRep,
      ownedFranchises: [
        ...ownedFranchises,
        {
          id: franchise.id,
          openedOnDay: gameData.day,
          royaltyPolicy: 'padrao',
          supportLevel: 1,
        },
      ],
      stats: {
        ...gameData.stats,
        totalSpentOnUpgrades: addMoney(gameData.stats.totalSpentOnUpgrades || 0, franchise.licenseCost),
      },
    };
    persistProgress(updatedData);
    showToast(
      `Franquia "${franchise.name}" licenciada! Royalties diários ativos (+5 Rep).`,
      'success'
    );
  };

  // Ampliar suporte ao franqueado (Nível 1 -> 2 -> 3)
  const handleUpgradeFranchiseSupport = (franchise: FranchiseTerritoryDefinition) => {
    const ownedFranchises = gameData.ownedFranchises ?? [];
    const current = ownedFranchises.find((f) => f.id === franchise.id);
    if (!current || current.supportLevel >= 3) return;
    const cost = getFranchiseSupportUpgradeCost(franchise, current.supportLevel);
    if (gameData.money < cost) return;

    sound.playStageUpgrade();
    const nextSupport = (current.supportLevel + 1) as 1 | 2 | 3;
    const newMoney = clampNonNegativeMoney(subtractMoney(gameData.money, cost));
    const newRep = Math.min(100, (gameData.reputation ?? 50) + 2);
    const updatedData: GameSaveData = {
      ...gameData,
      money: newMoney,
      reputation: newRep,
      ownedFranchises: ownedFranchises.map((f) =>
        f.id === franchise.id ? { ...f, supportLevel: nextSupport } : f
      ),
      stats: {
        ...gameData.stats,
        totalSpentOnUpgrades: addMoney(gameData.stats.totalSpentOnUpgrades || 0, cost),
      },
    };
    persistProgress(updatedData);
    showToast(
      `Suporte da franquia "${franchise.name}" elevado ao Nível ${nextSupport}/3! (+2 Rep)`,
      'success'
    );
  };

  // Alterar política de royalties de uma franquia na cidade
  const handleSetFranchisePolicy = (franchiseId: string, policy: FranchiseRoyaltyPolicy) => {
    const ownedFranchises = gameData.ownedFranchises ?? [];
    if (!ownedFranchises.some((f) => f.id === franchiseId)) return;
    const updatedData: GameSaveData = {
      ...gameData,
      ownedFranchises: ownedFranchises.map((f) =>
        f.id === franchiseId ? { ...f, royaltyPolicy: policy } : f
      ),
    };
    persistProgress(updatedData);
    showToast(
      `Contrato de royalties ajustado para "${FRANCHISE_ROYALTY_POLICIES[policy].label}".`,
      'info'
    );
  };

  // Alterar estratégia de precificação dinâmica
  const handleChangePricing = (strategy: PricingStrategy) => {
    if ((gameData.pricingStrategy ?? 'equilibrado') === strategy) return;
    const nextGameBase: GameSaveData = {
      ...gameData,
      pricingStrategy: strategy,
    };
    const nextMarket = computeMarketShare(nextGameBase);
    let nextActiveOrders = gameData.activeOrders;
    if ((gameData.ordersCompletedToday || 0) === 0) {
      nextActiveOrders = generateDailyOrders(
        gameData.chosenEnterpriseId,
        gameData.businessLevel || 1,
        gameData.reputation ?? 50,
        gameData.purchasedUpgrades,
        activeEvent,
        gameData.unlockedSkills,
        gameData.hiredStaff,
        strategy,
        nextMarket.demandBonusFromDominance,
        gameData.shopCustomization
      );
    }
    persistProgress({
      ...nextGameBase,
      activeOrders: nextActiveOrders,
    });
    showToast(
      `Precificação alterada para "${PRICING_STRATEGIES[strategy].name}".`,
      'info'
    );
  };

  // Comprar lote de insumos no atacado (-65% custo por pedido)
  const handleBuySupplies = (pack: SupplyPack, effectiveCost: number) => {
    if (gameData.money < effectiveCost) return;
    const newMoney = clampNonNegativeMoney(subtractMoney(gameData.money, effectiveCost));
    const updatedData: GameSaveData = {
      ...gameData,
      money: newMoney,
      suppliesStock: (gameData.suppliesStock ?? 0) + pack.units,
      stats: {
        ...gameData.stats,
        totalSpentOnSupplies: addMoney(gameData.stats.totalSpentOnSupplies || 0, effectiveCost),
      },
    };
    persistProgress(updatedData);
    showToast(`+${pack.units} insumos adicionados ao estoque (-65% custo nos próximos pedidos)!`, 'success');
  };

  // Resgatar recompensa de capítulo da campanha de franquias
  const handleClaimCampaignChapter = (chapter: CampaignChapter) => {
    const claimed = gameData.claimedCampaignChapterIds ?? [];
    if (claimed.includes(chapter.id)) return;
    sound.playStageUpgrade();
    const newMoney = addMoney(gameData.money, chapter.rewardMoney);
    const newRep = Math.min(100, (gameData.reputation ?? 50) + chapter.rewardReputation);
    const updatedData: GameSaveData = {
      ...gameData,
      money: newMoney,
      reputation: newRep,
      claimedCampaignChapterIds: [...claimed, chapter.id],
    };
    persistProgress(updatedData);
    showToast(
      `Capítulo ${chapter.chapterNumber} "${chapter.title}" concluído: +${formatBRL(chapter.rewardMoney)} e +${chapter.rewardReputation} Rep!`,
      'success'
    );
  };

  // Avançar para o Próximo Dia (fechamento financeiro já foi aplicado e exibido no DaySummaryModal)
  const handleAdvanceDay = () => {
    sound.playDayPassed();
    setDaySummary(null);
    setStageUpgradeNotification(undefined);

    const nextDay = gameData.day + 1;
    const nextMonth = Math.floor((nextDay - 1) / 30) + 1;
    const nextEvent = rollDailyEvent(nextDay, gameData.currentStageId);
    const nextOrders = generateDailyOrders(
      gameData.chosenEnterpriseId,
      gameData.businessLevel || 1,
      gameData.reputation ?? 50,
      gameData.purchasedUpgrades,
      nextEvent,
      gameData.unlockedSkills,
      gameData.hiredStaff,
      gameData.pricingStrategy,
      marketShare.demandBonusFromDominance,
      gameData.shopCustomization
    );

    const updated: GameSaveData = {
      ...gameData,
      activeOrders: nextOrders,
      activeEventId: nextEvent?.id ?? null,
      ordersCompletedToday: 0,
      day: nextDay,
      month: nextMonth,
      lastSavedAt: new Date().toISOString(),
    };

    persistProgress(updated);
    viewportRef.current?.centerOnProperty();
    if (nextEvent) {
      showToast(`Dia ${nextDay} — ${nextEvent.title}: ${nextEvent.effectSummary}`, nextEvent.tone === 'warning' ? 'warning' : 'info');
    }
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

  const handleWorldInteract = useCallback(
    (action: WorldInteractionAction, orderId?: string) => {
      sound.playClick();
      if (action === 'serve_order') {
        const isShopOpen =
          gameData.currentStageId >= 5 && gameData.specializedActionsCompleted.length > 0;
        const ordersDone = gameData.ordersCompletedToday || 0;
        const canServeMore = ordersDone < businessBonuses.dailyOrderLimit;
        const targetOrder =
          (orderId ? gameData.activeOrders?.find((o) => o.id === orderId) : undefined) ??
          gameData.activeOrders?.[0];

        if (isShopOpen && canServeMore && targetOrder) {
          setSelectedOrderForMinigame(targetOrder);
          return;
        }
        if (!isShopOpen) {
          showToast('Conclua a reforma completa e a adequação técnica para atender clientes.', 'info');
          setShowDailyPlanner(true);
          return;
        }
        if (!canServeMore) {
          showToast('Limite diário de pedidos atingido. Encerre o expediente para abrir um novo dia.', 'info');
          return;
        }
        setShowDailyPlanner(true);
        return;
      }
      if (action === 'end_day') {
        handleEndDayNow();
        return;
      }
      if (action === 'planner') {
        setShowDailyPlanner(true);
      } else if (action === 'upgrades') {
        setShowCompanyUpgrades(true);
      } else if (action === 'analytics') {
        setShowAnalytics(true);
      } else if (action === 'skills') {
        setShowEntrepreneurSkills(true);
      } else if (action === 'staff') {
        setShowStaffManagement(true);
      }
    },
    [
      businessBonuses.dailyOrderLimit,
      gameData.activeOrders,
      gameData.currentStageId,
      gameData.ordersCompletedToday,
      gameData.specializedActionsCompleted.length,
      handleEndDayNow,
      showToast,
    ]
  );

  const rendererSyncState = useMemo(
    () => ({
      completedActions: gameData.completedActions,
      specializedActionsCompleted: gameData.specializedActionsCompleted,
      chosenEnterpriseId: gameData.chosenEnterpriseId,
      currentStage: gameData.currentStageId,
      businessName: gameData.businessName,
      day: gameData.day,
      businessLevel: gameData.businessLevel,
      purchasedUpgrades: gameData.purchasedUpgrades,
      hiredStaff: gameData.hiredStaff,
      reputation: gameData.reputation,
      activeOrders: gameData.activeOrders,
      ordersCompletedToday: gameData.ordersCompletedToday ?? 0,
      dailyOrderLimit: businessBonuses.dailyOrderLimit,
      reducedMotion,
      weatherEffectsEnabled,
      timeCyclePaused,
      timeCycleSpeed,
      autoServeByStaff,
      staffSpeedMultiplier: Number((1 + businessBonuses.staffServiceSpeedBonusRatio).toFixed(2)),
      shopCustomization: gameData.shopCustomization,
      shopLayoutSlots: gameData.shopLayoutSlots,
      ownedBranchesCount:
        (gameData.ownedBranches?.length ?? 0) + (gameData.ownedFranchises?.length ?? 0),
    }),
    [
      gameData.completedActions,
      gameData.specializedActionsCompleted,
      gameData.chosenEnterpriseId,
      gameData.currentStageId,
      gameData.businessName,
      gameData.day,
      gameData.businessLevel,
      gameData.purchasedUpgrades,
      gameData.hiredStaff,
      gameData.reputation,
      gameData.activeOrders,
      gameData.ordersCompletedToday,
      gameData.shopCustomization,
      gameData.shopLayoutSlots,
      gameData.ownedBranches?.length,
      gameData.ownedFranchises?.length,
      businessBonuses.dailyOrderLimit,
      businessBonuses.staffServiceSpeedBonusRatio,
      reducedMotion,
      weatherEffectsEnabled,
      timeCyclePaused,
      timeCycleSpeed,
      autoServeByStaff,
    ]
  );

  const effectiveMinigameOrder = useMemo(() => {
    if (!selectedOrderForMinigame) return null;
    return applyStockSuppliesSavings(selectedOrderForMinigame, gameData.suppliesStock ?? 0).effectiveOrder;
  }, [selectedOrderForMinigame, gameData.suppliesStock]);

  const hasMoreOrdersAfterCurrent =
    (gameData.ordersCompletedToday || 0) + 1 < businessBonuses.dailyOrderLimit &&
    (gameData.activeOrders?.length || 0) > 1;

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
            onCancel={() => lifecycleActorRef.current?.send({ type: 'CANCEL_ENTERPRISE' })}
          />
        )}

        {gameState === 'PLAYING' && (
          <div className="relative w-full h-full">
            <HUD
              gameData={gameData}
              activeEvent={activeEvent}
              claimableObjectivesCount={claimableObjectivesCount}
              claimableCampaignCount={claimableCampaignCount}
              marketSharePercent={marketShare.playerSharePercent}
              canLevelUp={levelUpAvailable}
              dailyOrderLimit={businessBonuses.dailyOrderLimit}
              onOpenDailyPlanner={() => setShowDailyPlanner(true)}
              onOpenEnterprises={() => setShowFutureEnterprises(true)}
              onOpenUpgrades={() => setShowCompanyUpgrades(true)}
              onOpenSkills={() => setShowEntrepreneurSkills(true)}
              onOpenStaff={() => setShowStaffManagement(true)}
              onOpenShopOrganizer={() => {
                setShopOrganizerInitialTab('storefront');
                setShowShopOrganizer(true);
              }}
              onOpenExpansion={() => setShowExpansion(true)}
              onStartTutorial={() => startInteractiveTutorial()}
              onOpenAnalytics={() => setShowAnalytics(true)}
              onOpenSettings={() => setShowSettings(true)}
              onOpenHelp={() => setShowHelp(true)}
              onEndDayNow={handleEndDayNow}
              onReturnToMenu={() => {
                persistProgress(gameData, activeSlotId);
                lifecycleActorRef.current?.send({ type: 'RETURN_TO_MENU' });
              }}
              onZoomIn={() => viewportRef.current?.zoomIn()}
              onZoomOut={() => viewportRef.current?.zoomOut()}
              onCenterCamera={() => viewportRef.current?.centerOnProperty()}
              onSetCameraPreset={(preset) => viewportRef.current?.setCameraPreset(preset)}
              getMinimapData={() => viewportRef.current?.getMinimapData() ?? null}
              onPanToWorld={(x, z) => viewportRef.current?.panToWorld(x, z)}
              activeCameraPreset={activeCameraPreset}
              nearbyInteraction={nearbyInteraction}
              environmentSnapshot={environmentSnapshot}
              onWorldInteract={handleWorldInteract}
              onVirtualMove={(forward, right, sprint) =>
                viewportRef.current?.setVirtualMoveInput(forward, right, sprint)
              }
              onTriggerJump={() => viewportRef.current?.triggerJump()}
              activeRenderMode={activeRenderMode}
              soundEnabled={soundEnabled}
              onToggleSound={handleToggleSound}
              timeCyclePaused={timeCyclePaused}
              timeCycleSpeed={timeCycleSpeed}
              onToggleTimeCyclePaused={() => setTimeCyclePaused(!timeCyclePaused)}
              onToggleTimeCycleSpeed={() => setTimeCycleSpeed(timeCycleSpeed === 1 ? 2 : 1)}
            />

            {/* Viewport 3D/2D isolado em ErrorBoundary próprio */}
            <ErrorBoundary scope="viewport" onSwitchTo2D={() => setRenderMode('2d')}>
              <SceneViewport
                syncState={rendererSyncState}
                initialCameraPreset="third_person"
                inputBlocked={anyModalOpen}
                onPropertyClick={handlePropertyClick}
                onCameraPresetChange={setActiveCameraPreset}
                onNearbyInteractionChange={setNearbyInteraction}
                onWorldInteract={handleWorldInteract}
                onEnvironmentChange={(snapshot) => {
                  setEnvironmentSnapshot(snapshot);
                  lifecycleActorRef.current?.send({
                    type: 'SYNC_WORKDAY',
                    day: gameData.day,
                    hour: snapshot.timeOfDay,
                  });
                }}
                onStaffCompleteOrder={handleStaffCompleteOrder}
                viewportRef={viewportRef}
              />
            </ErrorBoundary>

            {/* Modais do Jogo */}
            {showDailyPlanner && (
              <DailyPlannerModal
                gameData={gameData}
                activeEvent={activeEvent}
                bonuses={businessBonuses}
                onClose={() => setShowDailyPlanner(false)}
                onExecuteRestoration={handleExecuteRestoration}
                onExecuteSpecializedRenovation={handleExecuteSpecializedRenovation}
                onExecuteJob={handleExecuteJob}
                onExecuteBusinessCycle={handleExecuteBusinessCycle}
                onTakeLoan={handleTakeLoan}
                onPayoffLoan={handlePayoffLoan}
                onClaimObjective={handleClaimObjective}
                onAcceptOrder={(order) => setSelectedOrderForMinigame(order)}
                onEndDayNow={handleEndDayNow}
                onOpenUpgrades={() => setShowCompanyUpgrades(true)}
                onOpenStaff={() => {
                  setShowDailyPlanner(false);
                  setShowStaffManagement(true);
                }}
                onHireStaff={handleHireStaff}
                onDismissStaff={handleDismissStaff}
                autoServeByStaff={autoServeByStaff}
                onToggleAutoServe={() => setAutoServeByStaff((v) => !v)}
              />
            )}

            {daySummary && (
              <DaySummaryModal
                summary={daySummary}
                newStageNotification={stageUpgradeNotification}
                onAdvanceDay={handleAdvanceDay}
              />
            )}

            {effectiveMinigameOrder && (
              <MinigameModal
                order={effectiveMinigameOrder}
                bonuses={businessBonuses}
                reputationGainMultiplier={activeEvent?.reputationGainMultiplier ?? 1}
                hasMoreOrdersToday={hasMoreOrdersAfterCurrent}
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
                onOpenStaff={() => {
                  setShowCompanyUpgrades(false);
                  setShowStaffManagement(true);
                }}
              />
            )}

            {showEntrepreneurSkills && (
              <EntrepreneurSkillsModal
                gameData={gameData}
                onClose={() => setShowEntrepreneurSkills(false)}
                onUnlockSkill={handleUnlockSkill}
              />
            )}

            {showStaffManagement && (
              <StaffManagementModal
                gameData={gameData}
                onClose={() => setShowStaffManagement(false)}
                onHireStaff={handleHireStaff}
                onDismissStaff={handleDismissStaff}
                autoServeByStaff={autoServeByStaff}
                onToggleAutoServe={() => setAutoServeByStaff((v) => !v)}
              />
            )}

            {showShopOrganizer && (
              <ShopOrganizerModal
                gameData={gameData}
                initialTab={shopOrganizerInitialTab}
                onClose={() => setShowShopOrganizer(false)}
                onReorderZones={handleReorderShopZones}
                onReorderOrders={handleReorderActiveOrders}
                onUpdateCustomization={handleUpdateShopCustomization}
              />
            )}

            {showExpansion && (
              <ExpansionModal
                gameData={gameData}
                activeEvent={activeEvent}
                bonuses={businessBonuses}
                onClose={() => setShowExpansion(false)}
                onOpenBranch={handleOpenBranch}
                onUpgradeBranch={handleUpgradeBranch}
                onSetBranchFocus={handleSetBranchFocus}
                onOpenFranchise={handleOpenFranchise}
                onUpgradeFranchiseSupport={handleUpgradeFranchiseSupport}
                onSetFranchisePolicy={handleSetFranchisePolicy}
                onLocateInCity={(x, z) => {
                  setShowExpansion(false);
                  viewportRef.current?.panToWorld(x, z);
                }}
                onOpenStorefrontStudio={() => {
                  setShowExpansion(false);
                  setShopOrganizerInitialTab('storefront');
                  setShowShopOrganizer(true);
                }}
                onChangePricing={handleChangePricing}
                onBuySupplies={handleBuySupplies}
                onClaimCampaignChapter={handleClaimCampaignChapter}
              />
            )}

            {showAnalytics && (
              <AnalyticsModal
                gameData={gameData}
                onClose={() => setShowAnalytics(false)}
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

        {/* Modal de Configurações, Gráficos e Backup */}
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
                    showToast('Jogo salvo manualmente com sucesso!', 'success');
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
              showToast('Backup importado com sucesso!', 'success');
            }}
          />
        )}

        <Toaster theme="dark" position="top-center" richColors closeButton />
        <OfflineIndicator />
      </div>
    </ErrorBoundary>
  );
}
