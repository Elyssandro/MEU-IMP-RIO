/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';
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
  RESTORATION_ACTIONS,
  ENTERPRISES,
  BUSINESS_UPGRADES,
  BUSINESS_LEVELS,
  generateDailyOrders,
} from './game/constants';
import { CityRenderer3D } from './game/renderer3d';
import { saveGame, loadGame, deleteSave } from './services/db';
import { sound } from './services/audio';
import { TitleScreen } from './components/TitleScreen';
import { EnterpriseSelectionScreen } from './components/EnterpriseSelectionScreen';
import { HUD } from './components/HUD';
import { DailyPlannerModal } from './components/DailyPlannerModal';
import { DaySummaryModal } from './components/DaySummaryModal';
import { FutureEnterprisesModal } from './components/FutureEnterprisesModal';
import { HelpModal } from './components/HelpModal';
import { MinigameModal } from './components/MinigameModal';
import { CompanyUpgradesModal } from './components/CompanyUpgradesModal';

export default function App() {
  const [gameState, setGameState] = useState<'TITLE_MENU' | 'SELECT_ENTERPRISE' | 'PLAYING'>('TITLE_MENU');
  const [savedGame, setSavedGame] = useState<GameSaveData | null>(null);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);

  // Estado do Jogo Ativo
  const [gameData, setGameData] = useState<GameSaveData>({
    version: '0.2.0',
    playerName: 'Carlos Silva',
    businessName: 'Express Art Gráfica',
    chosenEnterpriseId: 'grafica',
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
    activeOrders: [],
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
  });

  // Modais
  const [showDailyPlanner, setShowDailyPlanner] = useState(false);
  const [showFutureEnterprises, setShowFutureEnterprises] = useState(false);
  const [showCompanyUpgrades, setShowCompanyUpgrades] = useState(false);
  const [selectedOrderForMinigame, setSelectedOrderForMinigame] = useState<CustomerOrder | null>(null);
  const [showHelp, setShowHelp] = useState(false);
  const [daySummary, setDaySummary] = useState<DayHistoryEntry | null>(null);
  const [stageUpgradeNotification, setStageUpgradeNotification] = useState<PropertyStageInfo | undefined>(undefined);

  // Referências do Canvas e Engine Gráfica
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<CityRenderer3D | null>(null);
  const isDraggingRef = useRef(false);
  const lastMousePosRef = useRef({ x: 0, y: 0 });
  const dragDistanceRef = useRef(0);

  // Carregar save do IndexedDB na inicialização com suporte retrocompatível
  useEffect(() => {
    loadGame()
      .then((data) => {
        if (data) {
          const sanitized: GameSaveData = {
            ...data,
            chosenEnterpriseId: data.chosenEnterpriseId || 'grafica',
            specializedActionsCompleted: data.specializedActionsCompleted || [],
            reputation: data.reputation ?? INITIAL_REPUTATION,
            loans: data.loans || [],
            claimedObjectiveIds: data.claimedObjectiveIds || [],
            businessLevel: data.businessLevel || 1,
            purchasedUpgrades: data.purchasedUpgrades || [],
            activeOrders:
              data.activeOrders && data.activeOrders.length > 0
                ? data.activeOrders
                : generateDailyOrders(
                    data.chosenEnterpriseId || 'grafica',
                    data.businessLevel || 1,
                    data.reputation ?? INITIAL_REPUTATION
                  ),
            stats: {
              ...data.stats,
              totalEarnedFromBusiness: data.stats?.totalEarnedFromBusiness || 0,
              totalSpentOnSupplies: data.stats?.totalSpentOnSupplies || 0,
              totalSpentOnUpgrades: data.stats?.totalSpentOnUpgrades || 0,
              totalSpentOnWages: data.stats?.totalSpentOnWages || 0,
              totalLoansTaken: data.stats?.totalLoansTaken || 0,
              businessCyclesRun: data.stats?.businessCyclesRun || 0,
              customersServed: data.stats?.customersServed || 0,
              perfectMinigamesCount: data.stats?.perfectMinigamesCount || 0,
            },
          };
          setSavedGame(sanitized);
        }
      })
      .catch((err) => {
        console.warn('Erro ao carregar save inicial:', err);
      });
  }, []);

  // Inicializar o motor gráfico 3D Three.js
  useEffect(() => {
    if (gameState !== 'PLAYING' || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const renderer = new CityRenderer3D(canvas);
    rendererRef.current = renderer;

    // Sincronizar dados do jogo com o renderer
    renderer.completedActions = gameData.completedActions;
    renderer.specializedActionsCompleted = gameData.specializedActionsCompleted;
    renderer.chosenEnterpriseId = gameData.chosenEnterpriseId;
    renderer.currentStage = gameData.currentStageId;
    renderer.businessName = gameData.businessName;
    renderer.day = gameData.day;
    renderer.buildProperty();
    renderer.onPropertyClick = () => {
      sound.playClick();
      setShowDailyPlanner(true);
    };

    renderer.start();

    // Redimensionar responsivamente
    const handleResize = () => {
      if (canvas) {
        renderer.resize(canvas.clientWidth, canvas.clientHeight);
      }
    };
    handleResize();
    window.addEventListener('resize', handleResize);

    return () => {
      renderer.dispose();
      window.removeEventListener('resize', handleResize);
    };
  }, [gameState]);

  // Manter o renderer 3D sincronizado quando o estado do jogo mudar
  useEffect(() => {
    if (rendererRef.current) {
      rendererRef.current.completedActions = gameData.completedActions;
      rendererRef.current.specializedActionsCompleted = gameData.specializedActionsCompleted;
      rendererRef.current.chosenEnterpriseId = gameData.chosenEnterpriseId;
      rendererRef.current.currentStage = gameData.currentStageId;
      rendererRef.current.businessName = gameData.businessName;
      rendererRef.current.day = gameData.day;
      rendererRef.current.buildProperty();
    }
  }, [gameData]);

  // Controles de mouse / clique para o Canvas 3D
  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    isDraggingRef.current = true;
    lastMousePosRef.current = { x: e.clientX, y: e.clientY };
    dragDistanceRef.current = 0;
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDraggingRef.current) return;
    const dx = e.clientX - lastMousePosRef.current.x;
    const dy = e.clientY - lastMousePosRef.current.y;
    dragDistanceRef.current += Math.hypot(dx, dy);
    lastMousePosRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleMouseUp = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (isDraggingRef.current && dragDistanceRef.current < 6 && rendererRef.current) {
      rendererRef.current.handleClick(e.clientX, e.clientY);
    }
    isDraggingRef.current = false;
  };

  // Atalhos de teclado
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (gameState !== 'PLAYING' || !rendererRef.current) return;
      const speed = 25;
      if (e.key === 'w' || e.key === 'ArrowUp') rendererRef.current.pan(0, speed);
      if (e.key === 's' || e.key === 'ArrowDown') rendererRef.current.pan(0, -speed);
      if (e.key === 'a' || e.key === 'ArrowLeft') rendererRef.current.pan(speed, 0);
      if (e.key === 'd' || e.key === 'ArrowRight') rendererRef.current.pan(-speed, 0);
      if (e.key === '+' || e.key === '=') rendererRef.current.setZoom(0.18);
      if (e.key === '-' || e.key === '_') rendererRef.current.setZoom(-0.18);
      if (e.key === 'c' || e.key === 'C') rendererRef.current.centerOnProperty();
      if (e.key === '1') rendererRef.current.setCameraPreset('isometric');
      if (e.key === '2') rendererRef.current.setCameraPreset('front');
      if (e.key === '3') rendererRef.current.setCameraPreset('top');
      if (e.key === 'Escape') {
        setShowDailyPlanner(false);
        setShowFutureEnterprises(false);
        setShowHelp(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameState]);

  // Iniciar Fluxo de Novo Jogo -> Escolha de Negócio
  const handleStartNewGame = () => {
    sound.playClick();
    setGameState('SELECT_ENTERPRISE');
  };

  // Confirmar Escolha do Empreendimento e Iniciar Partida
  const handleConfirmEnterprise = (
    enterpriseId: EnterpriseId,
    businessName: string,
    playerName: string
  ) => {
    const freshGame: GameSaveData = {
      version: '0.2.0',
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

    setGameData(freshGame);
    saveGame(freshGame).then(() => setSavedGame(freshGame));
    setGameState('PLAYING');
    sound.playStageUpgrade();
  };

  // Continuar Jogo Salvo
  const handleContinueGame = () => {
    if (savedGame) {
      setGameData(savedGame);
      setGameState('PLAYING');
      sound.playClick();
    }
  };

  // Apagar Save
  const handleDeleteSave = async () => {
    await deleteSave();
    setSavedGame(null);
  };

  // Avaliação do estágio do imóvel conforme ações concluídas
  const calculateStage = (completed: string[]): PropertyStageId => {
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
  };

  // Executar Reforma Básica (Consome 1 Dia)
  const handleExecuteRestoration = (action: RestorationAction) => {
    if (gameData.money < action.cost) return;

    const newCompleted = [...gameData.completedActions, action.id];
    const prevStage = gameData.currentStageId;
    const newStage = calculateStage(newCompleted);
    const newMoney = Number((gameData.money - action.cost).toFixed(2));

    let upgradeInfo: PropertyStageInfo | undefined = undefined;
    if (newStage > prevStage) {
      upgradeInfo = PROPERTY_STAGES[newStage];
      sound.playStageUpgrade();
    } else {
      if (action.category === 'Higienização' || action.category === 'Descarte') {
        sound.playClean();
      } else {
        sound.playHammer();
      }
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
        totalSpentOnRenovation: Number((gameData.stats.totalSpentOnRenovation + action.cost).toFixed(2)),
        renovationDays: gameData.stats.renovationDays + 1,
      },
    };

    setGameData(updatedData);
    saveGame(updatedData).then(() => setSavedGame(updatedData));

    setShowDailyPlanner(false);
    setStageUpgradeNotification(upgradeInfo);
    setDaySummary(summary);
  };

  // Executar Reforma Especializada do Segmento (Consome 1 Dia)
  const handleExecuteSpecializedRenovation = (renovation: EnterpriseDefinition['specializedRenovation']) => {
    if (gameData.money < renovation.cost) return;

    sound.playHammer();

    const newSpecialized = [...gameData.specializedActionsCompleted, renovation.id];
    const newMoney = Number((gameData.money - renovation.cost).toFixed(2));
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
        totalSpentOnRenovation: Number((gameData.stats.totalSpentOnRenovation + renovation.cost).toFixed(2)),
        renovationDays: gameData.stats.renovationDays + 1,
      },
    };

    setGameData(updatedData);
    saveGame(updatedData).then(() => setSavedGame(updatedData));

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
      earned += tipAmount;
    }
    earned = Number(earned.toFixed(2));
    const newMoney = Number((gameData.money + earned).toFixed(2));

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
        totalEarnedFromJobs: Number((gameData.stats.totalEarnedFromJobs + earned).toFixed(2)),
        daysWorked: gameData.stats.daysWorked + 1,
      },
    };

    setGameData(updatedData);
    saveGame(updatedData).then(() => setSavedGame(updatedData));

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

    // Variação de receita conforme reputação
    const repFactor = ((gameData.reputation ?? 50) / 100) * 0.3 + 0.85;
    const rawRevenue = op.baseRevenueMin + Math.random() * (op.baseRevenueMax - op.baseRevenueMin);
    const grossRevenue = Math.round(rawRevenue * repFactor);
    const netProfit = grossRevenue - op.costPerCycle;
    const newMoney = Number((gameData.money + netProfit).toFixed(2));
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
        totalEarnedFromBusiness: Number((gameData.stats.totalEarnedFromBusiness + grossRevenue).toFixed(2)),
        totalSpentOnSupplies: Number((gameData.stats.totalSpentOnSupplies + op.costPerCycle).toFixed(2)),
        businessCyclesRun: (gameData.stats.businessCyclesRun || 0) + 1,
        customersServed: (gameData.stats.customersServed || 0) + customersThisCycle,
      },
    };

    setGameData(updatedData);
    saveGame(updatedData).then(() => setSavedGame(updatedData));

    setShowDailyPlanner(false);
    setStageUpgradeNotification(undefined);
    setDaySummary(summary);
  };

  // Contratar Empréstimo (Não consome o dia, libera dinheiro imediatamente)
  const handleTakeLoan = (loanPlan: LoanPlan) => {
    sound.playCoin();
    const newMoney = Number((gameData.money + loanPlan.amount).toFixed(2));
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

    setGameData(updatedData);
    saveGame(updatedData).then(() => setSavedGame(updatedData));
  };

  // Resgatar Recompensa de Objetivo
  const handleClaimObjective = (objective: GameObjective) => {
    sound.playStageUpgrade();
    const newMoney = Number((gameData.money + objective.rewardMoney).toFixed(2));
    const newReputation = Math.min(100, (gameData.reputation ?? 50) + objective.rewardReputation);

    const updatedData: GameSaveData = {
      ...gameData,
      money: newMoney,
      reputation: newReputation,
      claimedObjectiveIds: [...(gameData.claimedObjectiveIds || []), objective.id],
    };

    setGameData(updatedData);
    saveGame(updatedData).then(() => setSavedGame(updatedData));
  };

  // Conclusão de Pedido com Minigame Interativo (Consome 1 Ação Diária)
  const handleMinigameFinish = (result: MinigameResult) => {
    if (!selectedOrderForMinigame) return;
    const order = selectedOrderForMinigame;

    const newMoney = Number((gameData.money + result.netProfit).toFixed(2));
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
        totalEarnedFromBusiness: Number(((gameData.stats.totalEarnedFromBusiness || 0) + result.grossRevenue).toFixed(2)),
        totalSpentOnSupplies: Number(((gameData.stats.totalSpentOnSupplies || 0) + result.suppliesCost + result.wasteCost).toFixed(2)),
        businessCyclesRun: (gameData.stats.businessCyclesRun || 0) + 1,
        customersServed: (gameData.stats.customersServed || 0) + 1,
        perfectMinigamesCount: (gameData.stats.perfectMinigamesCount || 0) + (result.band === 'excelente' ? 1 : 0),
      },
    };

    setGameData(updatedData);
    saveGame(updatedData).then(() => setSavedGame(updatedData));

    setSelectedOrderForMinigame(null);
    setShowDailyPlanner(false);
    setDaySummary(summary);
  };

  // Compra de Melhoria Empresarial
  const handlePurchaseUpgrade = (upgrade: BusinessUpgrade) => {
    if (gameData.money < upgrade.cost) return;
    sound.playStageUpgrade();

    const newMoney = Number((gameData.money - upgrade.cost).toFixed(2));
    const newUpgrades = [...(gameData.purchasedUpgrades || []), upgrade.id];

    const updatedData: GameSaveData = {
      ...gameData,
      money: newMoney,
      purchasedUpgrades: newUpgrades,
      stats: {
        ...gameData.stats,
        totalSpentOnUpgrades: Number(((gameData.stats.totalSpentOnUpgrades || 0) + upgrade.cost).toFixed(2)),
      },
    };

    setGameData(updatedData);
    saveGame(updatedData).then(() => setSavedGame(updatedData));
  };

  // Evolução de Nível Empresarial (Níveis 1 a 5)
  const handleUpgradeLevel = (nextLevel: 2 | 3 | 4 | 5, cost: number) => {
    if (gameData.money < cost) return;
    sound.playStageUpgrade();

    const newMoney = Number((gameData.money - cost).toFixed(2));
    const newRep = Math.min(100, (gameData.reputation ?? 50) + 10);

    const updatedData: GameSaveData = {
      ...gameData,
      money: newMoney,
      reputation: newRep,
      businessLevel: nextLevel,
      stats: {
        ...gameData.stats,
        totalSpentOnUpgrades: Number(((gameData.stats.totalSpentOnUpgrades || 0) + cost).toFixed(2)),
      },
    };

    setGameData(updatedData);
    saveGame(updatedData).then(() => setSavedGame(updatedData));
  };

  // Avançar para o Próximo Dia (Aplica amortizações, despesas fixas, salários e gera novos pedidos)
  const handleAdvanceDay = () => {
    sound.playDayPassed();
    setDaySummary(null);
    setStageUpgradeNotification(undefined);

    let currentBalance = gameData.money;
    let totalLoanDeduction = 0;
    let repPenalty = 0;
    const updatedLoans = [];

    // Processar amortização de empréstimos
    if (gameData.loans && gameData.loans.length > 0) {
      for (const loan of gameData.loans) {
        if (currentBalance >= loan.dailyInstallment) {
          currentBalance = Number((currentBalance - loan.dailyInstallment).toFixed(2));
          totalLoanDeduction += loan.dailyInstallment;
          const nextRemaining = loan.installmentsRemaining - 1;
          if (nextRemaining > 0) {
            updatedLoans.push({
              ...loan,
              installmentsRemaining: nextRemaining,
              remainingAmount: Number((loan.remainingAmount - loan.dailyInstallment).toFixed(2)),
              totalPaid: Number((loan.totalPaid + loan.dailyInstallment).toFixed(2)),
            });
          }
        } else {
          // Inadimplência: desconta o que tiver e aplica penalidade na reputação
          totalLoanDeduction += currentBalance;
          currentBalance = 0;
          repPenalty += 5;
          updatedLoans.push(loan);
        }
      }
    }

    // Custos de energia elétrica caso a rede tenha sido restaurada
    let utilityFee = 0;
    if (gameData.completedActions.includes('consertar_eletricidade')) {
      utilityFee = 10;
      currentBalance = Math.max(0, Number((currentBalance - utilityFee).toFixed(2)));
    }

    // Descontar salários diários de funcionários contratados via upgrades
    let totalWages = 0;
    if (gameData.purchasedUpgrades && gameData.purchasedUpgrades.length > 0) {
      for (const upgId of gameData.purchasedUpgrades) {
        const found = BUSINESS_UPGRADES.find((u) => u.id === upgId);
        if (found && found.dailyCost) {
          totalWages += found.dailyCost;
        }
      }
    }
    if (totalWages > 0) {
      currentBalance = Math.max(0, Number((currentBalance - totalWages).toFixed(2)));
    }

    const nextDay = gameData.day + 1;
    const nextMonth = Math.floor((nextDay - 1) / 30) + 1;
    const nextRep = Math.max(10, Math.min(100, (gameData.reputation ?? 50) - repPenalty));

    // Gerar nova fila diária de pedidos para o novo dia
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
        totalSpentOnWages: Number(((gameData.stats.totalSpentOnWages || 0) + totalWages).toFixed(2)),
      },
    };

    setGameData(updated);
    saveGame(updated).then(() => setSavedGame(updated));

    if (rendererRef.current) {
      rendererRef.current.centerOnProperty();
    }
  };

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    sound.enabled = next;
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-950 font-sans select-none">
      {gameState === 'TITLE_MENU' && (
        <TitleScreen
          onStartNewGame={handleStartNewGame}
          onContinueGame={handleContinueGame}
          savedGame={savedGame}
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
          {/* HUD Superior e Controles 3D */}
          <HUD
            gameData={gameData}
            onOpenDailyPlanner={() => setShowDailyPlanner(true)}
            onOpenEnterprises={() => setShowFutureEnterprises(true)}
            onOpenUpgrades={() => setShowCompanyUpgrades(true)}
            onOpenHelp={() => setShowHelp(true)}
            onReturnToMenu={() => {
              saveGame(gameData);
              setGameState('TITLE_MENU');
            }}
            onZoomIn={() => rendererRef.current?.setZoom(0.2)}
            onZoomOut={() => rendererRef.current?.setZoom(-0.2)}
            onCenterCamera={() => rendererRef.current?.centerOnProperty()}
            onSetCameraPreset={(preset) => rendererRef.current?.setCameraPreset(preset)}
            soundEnabled={soundEnabled}
            onToggleSound={handleToggleSound}
          />

          {/* Canvas 3D da Cidade e Imóvel Comercial */}
          <canvas
            ref={canvasRef}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            className="w-full h-full block cursor-grab active:cursor-grabbing outline-none"
          />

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
    </div>
  );
}
