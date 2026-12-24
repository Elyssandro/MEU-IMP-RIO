/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { CustomerOrder, MinigameResult, EnterpriseId, MinigameBand } from '../types/game';
import { BusinessBonuses } from '../game/economy';
import { sound } from '../services/audio';
import {
  Scissors,
  Flame,
  Camera,
  Sparkles,
  Award,
  Wallet,
  ArrowRight,
  Hammer,
  Gift,
  Check,
  Keyboard,
} from 'lucide-react';

interface MinigameModalProps {
  order: CustomerOrder;
  bonuses: BusinessBonuses;
  reputationGainMultiplier?: number;
  hasMoreOrdersToday?: boolean;
  onFinish: (result: MinigameResult) => void;
  onCancel: () => void;
}

const randInt = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;

const shuffleIndices = (len: number): number[] => {
  const arr = Array.from({ length: len }, (_, i) => i);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};

const FASHION_BRIEFS = [
  {
    name: 'Executivo Social',
    hint: 'Cliente busca presença formal de alfaiataria para reunião importante.',
    ideal: [0, 0, 0],
  },
  {
    name: 'Casual Elegante',
    hint: 'Look leve e refinado para almoço de negócios e encontro social.',
    ideal: [1, 1, 1],
  },
  {
    name: 'Urbano Streetwear',
    hint: 'Visual descolado e moderno para evento jovem ao ar livre.',
    ideal: [2, 2, 2],
  },
];

const COPY_BRIEFS = [
  {
    name: 'Campanha de Curiosidade & Urgência',
    hint: 'Objetivo: despertar curiosidade imediata e gerar cliques rápidos hoje.',
    ideal: [0, 2, 0],
  },
  {
    name: 'Campanha de Autoridade & Confiança',
    hint: 'Objetivo: provar resultados sólidos e convidar para consultoria.',
    ideal: [1, 0, 2],
  },
  {
    name: 'Campanha de Quebra de Objeção',
    hint: 'Objetivo: atacar a dor do cliente e oferecer garantia sem risco.',
    ideal: [2, 1, 1],
  },
];

const CABLE_LABELS = [
  { label: 'Cabo 24-Pin Placa-Mãe', badge: 'ATX-24', color: 'text-amber-300 border-amber-500/40' },
  { label: 'Cabo 8-Pin CPU EPS', badge: 'CPU-8', color: 'text-sky-300 border-sky-500/40' },
  { label: 'Cabo PCIe 12V GPU', badge: 'GPU-12V', color: 'text-emerald-300 border-emerald-500/40' },
];

export const MinigameModal: React.FC<MinigameModalProps> = ({
  order,
  bonuses,
  reputationGainMultiplier = 1,
  hasMoreOrdersToday = false,
  onFinish,
  onCancel,
}) => {
  const [phase, setPhase] = useState<'PLAYING' | 'RESULT'>('PLAYING');
  const [result, setResult] = useState<MinigameResult | null>(null);
  const [activeMinigameMode, setActiveMinigameMode] = useState<1 | 2>(1);

  // Alvos randomizados por pedido para rejogabilidade real
  const [targets] = useState(() => ({
    cmyk: { c: randInt(15, 85), m: randInt(15, 85), y: randInt(15, 85) },
    pressTemp: randInt(170, 210),
    faultyComponent: randInt(0, 3),
    touchSequence: shuffleIndices(4),
    boltTorque: randInt(65, 105),
    focusLevel: randInt(25, 85),
    keyLight: randInt(65, 85),
    fillLight: randInt(25, 45),
    fashionBriefIdx: randInt(0, FASHION_BRIEFS.length - 1),
    malletForce: randInt(60, 95),
    thermalPaste: randInt(65, 95),
    cableSequence: shuffleIndices(3),
    gear1: randInt(30, 90),
    gear2: randInt(30, 90),
    copyBriefIdx: randInt(0, COPY_BRIEFS.length - 1),
    adGrid: randInt(55, 80),
    adContrast: randInt(75, 95),
  }));

  // --- Estados dos Minigames ---
  const [guillotinePos, setGuillotinePos] = useState(10);
  const guillotineDirRef = useRef(1);
  const [cmykColor, setCmykColor] = useState({ c: 50, m: 50, y: 50 });
  const [minigameStep, setMinigameStep] = useState(1);
  const [step1Score, setStep1Score] = useState(0);

  const [pressTemp, setPressTemp] = useState(145);
  const [isPressing, setIsPressing] = useState(false);
  const [pressTimer, setPressTimer] = useState(0);

  const [selectedComponent, setSelectedComponent] = useState<number | null>(null);
  const [solderTimer, setSolderTimer] = useState(0);
  const [isSoldering, setIsSoldering] = useState(false);

  const [touchStep, setTouchStep] = useState(0);
  const [touchScores, setTouchScores] = useState<number[]>([]);
  const [touchMistakes, setTouchMistakes] = useState(0);
  const touchStepStartRef = useRef<number>(performance.now());

  const [ovenTimer, setOvenTimer] = useState(0);
  const [isBaking, setIsBaking] = useState(true);

  const [pipingPressure, setPipingPressure] = useState(15);
  const pipingDirRef = useRef(1);
  const [decoratedLayers, setDecoratedLayers] = useState<number[]>([]);

  const [tightenedBolts, setTightenedBolts] = useState<number[]>([]);
  const [boltPressure, setBoltPressure] = useState(25);
  const [activeBolt, setActiveBolt] = useState(0);

  const [brakePressure, setBrakePressure] = useState(1.0);
  const [brakeScores, setBrakeScores] = useState<number[]>([]);

  const [focusLevel, setFocusLevel] = useState(15);
  const [keyLightPower, setKeyLightPower] = useState(50);
  const [fillLightPower, setFillLightPower] = useState(50);

  const [clothingTop, setClothingTop] = useState(0);
  const [clothingBottom, setClothingBottom] = useState(0);
  const [clothingAccessory, setClothingAccessory] = useState(0);

  const [steamTimer, setSteamTimer] = useState(0);
  const [isSteaming, setIsSteaming] = useState(false);

  const [malletForce, setMalletForce] = useState(35);
  const [malletScores, setMalletScores] = useState<number[]>([]);

  const [thermalPasteAmount, setThermalPasteAmount] = useState(30);
  const [cableStep, setCableStep] = useState(0);
  const [cableMistakes, setCableMistakes] = useState(0);

  const [gear1Angle, setGear1Angle] = useState(15);
  const [gear2Angle, setGear2Angle] = useState(105);

  const [selectedHeadline, setSelectedHeadline] = useState<number | null>(null);
  const [selectedBenefit, setSelectedBenefit] = useState<number | null>(null);
  const [selectedCta, setSelectedCta] = useState<number | null>(null);

  const [adGridSize, setAdGridSize] = useState(35);
  const [adCtaContrast, setAdCtaContrast] = useState(40);

  // Resetar estados temporários ao alternar Modo 1 <-> Modo 2
  const handleSwitchMode = (nextMode: 1 | 2) => {
    if (nextMode === activeMinigameMode) return;
    sound.playClick();
    setActiveMinigameMode(nextMode);
    setMinigameStep(1);
    setGuillotinePos(10);
    guillotineDirRef.current = 1;
    setIsPressing(false);
    setPressTimer(0);
    setIsSoldering(false);
    setSolderTimer(0);
    setTouchStep(0);
    setTouchScores([]);
    setTouchMistakes(0);
    touchStepStartRef.current = performance.now();
    setOvenTimer(0);
    setIsBaking(true);
    setPipingPressure(15);
    pipingDirRef.current = 1;
    setDecoratedLayers([]);
    setTightenedBolts([]);
    setActiveBolt(0);
    setBoltPressure(25);
    setBrakePressure(1.0);
    setBrakeScores([]);
    setIsSteaming(false);
    setSteamTimer(0);
    setMalletScores([]);
    setMalletForce(35);
    setCableStep(0);
    setCableMistakes(0);
  };

  // Loop de Animação suave (usando refs para direção -> sem reiniciar RAF a cada batida)
  useEffect(() => {
    if (phase !== 'PLAYING') return;

    let animId: number;
    let lastTime = performance.now();

    const loop = (currentTime: number) => {
      const delta = Math.min(0.05, (currentTime - lastTime) / 1000);
      lastTime = currentTime;

      if (
        (order.enterpriseId === 'grafica' && activeMinigameMode === 1 && minigameStep === 2) ||
        (order.enterpriseId === 'marcenaria' && activeMinigameMode === 1) ||
        (order.enterpriseId === 'brinquedos' && activeMinigameMode === 2)
      ) {
        setGuillotinePos((prev) => {
          let next = prev + guillotineDirRef.current * delta * 105;
          if (next >= 100) {
            next = 100;
            guillotineDirRef.current = -1;
          } else if (next <= 0) {
            next = 0;
            guillotineDirRef.current = 1;
          }
          return next;
        });
      }

      if (order.enterpriseId === 'padaria' && activeMinigameMode === 1 && isBaking) {
        setOvenTimer((prev) => Math.min(100, prev + delta * 23));
      }

      if (order.enterpriseId === 'assistencia' && activeMinigameMode === 1 && isSoldering) {
        setSolderTimer((prev) => Math.min(140, prev + delta * 48));
      }

      if (order.enterpriseId === 'grafica' && activeMinigameMode === 2 && isPressing) {
        setPressTimer((prev) => Math.min(110, prev + delta * 32));
      }

      if (order.enterpriseId === 'padaria' && activeMinigameMode === 2) {
        setPipingPressure((prev) => {
          let next = prev + pipingDirRef.current * delta * 82;
          if (next >= 100) {
            next = 100;
            pipingDirRef.current = -1;
          } else if (next <= 0) {
            next = 0;
            pipingDirRef.current = 1;
          }
          return next;
        });
      }

      if (order.enterpriseId === 'roupas' && activeMinigameMode === 2 && isSteaming) {
        setSteamTimer((prev) => Math.min(110, prev + delta * 38));
      }

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [
    phase,
    order.enterpriseId,
    activeMinigameMode,
    minigameStep,
    isBaking,
    isSoldering,
    isPressing,
    isSteaming,
  ]);

  // Cálculo final de desempenho respeitando exigência do cliente + melhorias reais
  const computeFinalResult = useCallback(
    (rawScore: number) => {
      const clampedRaw = Math.max(0, Math.min(100, Math.round(rawScore)));
      const boostedScore = Math.min(100, clampedRaw + bonuses.qualityBonusPoints);

      const goodThreshold = order.minScoreForSuccess;
      const excellentThreshold = Math.min(92, Math.max(82, goodThreshold + 12));

      let band: MinigameBand = 'bom';
      let feedbackMessage = '';
      let wasteCost = 0;
      let tipAmount = 0;
      let reputationChange = 0;

      const totalRepGainMult = reputationGainMultiplier * (bonuses.reputationGainMultiplier ?? 1);

      if (boostedScore >= excellentThreshold) {
        band = 'excelente';
        tipAmount = Math.round(order.tipMax * (boostedScore / 100) * bonuses.tipMultiplier);
        reputationChange = Math.round((order.repGainOnSuccess + 2) * totalRepGainMult);
        feedbackMessage =
          'Execução magistral! O cliente ficou fascinado com o acabamento de primeira linha e deixou uma generosa gorjeta.';
        sound.playStageUpgrade();
      } else if (boostedScore >= goodThreshold) {
        band = 'bom';
        tipAmount = Math.round(order.tipMax * 0.35 * bonuses.tipMultiplier);
        reputationChange = Math.round(order.repGainOnSuccess * totalRepGainMult);
        feedbackMessage =
          'Serviço bem executado dentro dos padrões exigidos. O cliente aprovou a entrega com satisfação.';
        sound.playSuccess();
      } else {
        band = 'ruim';
        const baseWaste = order.suppliesCost * 0.45;
        wasteCost = Math.round(baseWaste * (1 - bonuses.wasteReductionRatio));
        reputationChange = -Math.max(
          1,
          Math.round(order.repLossOnFailure * (1 - (bonuses.reputationLossReductionRatio ?? 0)))
        );
        feedbackMessage = `O resultado (${boostedScore}/100) ficou abaixo da exigência de ${order.customerName} (mínimo ${goodThreshold}). Houve retrabalho e desperdício de insumos.`;
        sound.playError();
      }

      const marginBonus =
        band !== 'ruim' ? Math.round(order.budget * bonuses.netMarginBonusRatio) : 0;
      const grossRevenue = order.budget + tipAmount + marginBonus;
      const netProfit = grossRevenue - order.suppliesCost - wasteCost;

      setResult({
        score: boostedScore,
        band,
        grossRevenue,
        netProfit,
        tipAmount,
        suppliesCost: order.suppliesCost,
        wasteCost,
        reputationChange,
        feedbackMessage,
      });
      setPhase('RESULT');
    },
    [order, bonuses, reputationGainMultiplier]
  );

  // --- Handlers ---
  const handleGraficaStep1Confirm = () => {
    sound.playClick();
    const diffC = Math.abs(cmykColor.c - targets.cmyk.c);
    const diffM = Math.abs(cmykColor.m - targets.cmyk.m);
    const diffY = Math.abs(cmykColor.y - targets.cmyk.y);
    const avgDiff = (diffC + diffM + diffY) / 3;
    const score1 = Math.max(0, Math.round(100 - avgDiff * 2.1));
    setStep1Score(score1);
    setMinigameStep(2);
  };

  const handleGraficaCut = useCallback(() => {
    sound.playHammer();
    const distFromCenter = Math.abs(guillotinePos - 50);
    const cutScore = Math.max(0, Math.round(100 - distFromCenter * 2.6));
    const finalScore = Math.round(step1Score * 0.4 + cutScore * 0.6);
    computeFinalResult(finalScore);
  }, [guillotinePos, step1Score, computeFinalResult]);

  const handleGraficaPressFinish = () => {
    sound.playClean();
    setIsPressing(false);
    const tempScore = Math.max(0, 100 - Math.abs(pressTemp - targets.pressTemp) * 2.4);
    const timeScore = Math.max(0, 100 - Math.abs(pressTimer - 75) * 2.1);
    computeFinalResult(Math.round(tempScore * 0.45 + timeScore * 0.55));
  };

  const handleAssistenciaFinish = () => {
    sound.playClick();
    setIsSoldering(false);
    if (selectedComponent !== targets.faultyComponent) {
      computeFinalResult(30);
      return;
    }
    const solderAccuracy = Math.max(0, 100 - Math.abs(solderTimer - 95) * 1.8);
    computeFinalResult(Math.round(solderAccuracy));
  };

  const handleTouchCornerClick = (cornerIdx: number) => {
    const expectedCorner = targets.touchSequence[touchStep];
    if (cornerIdx !== expectedCorner) {
      sound.playError();
      setTouchMistakes((m) => m + 1);
      return;
    }
    sound.playSuccess();
    const elapsedMs = performance.now() - touchStepStartRef.current;
    // Rápido (<900ms) = 100, degrada suavemente até 65
    const stepScore = Math.max(60, Math.min(100, Math.round(100 - Math.max(0, elapsedMs - 700) / 45)));
    const nextScores = [...touchScores, stepScore];
    setTouchScores(nextScores);
    touchStepStartRef.current = performance.now();

    if (nextScores.length >= 4) {
      const avg = nextScores.reduce((a, b) => a + b, 0) / 4;
      const finalScore = Math.max(25, Math.round(avg - touchMistakes * 14));
      computeFinalResult(finalScore);
    } else {
      setTouchStep((s) => s + 1);
    }
  };

  const handlePadariaTakeOut = useCallback(() => {
    sound.playClean();
    setIsBaking(false);
    let score = 0;
    if (ovenTimer < 62) {
      score = Math.max(20, Math.round(ovenTimer * 0.7));
    } else if (ovenTimer > 93) {
      score = Math.max(15, Math.round(100 - (ovenTimer - 82) * 4.5));
    } else {
      const dist = Math.abs(ovenTimer - 82);
      score = Math.max(45, Math.round(100 - dist * 3.8));
    }
    computeFinalResult(score);
  }, [ovenTimer, computeFinalResult]);

  const handlePipingAction = useCallback(() => {
    sound.playClean();
    const dist = Math.abs(pipingPressure - 50);
    const accuracy = Math.max(0, Math.round(100 - dist * 2.5));
    const nextLayers = [...decoratedLayers, accuracy];
    setDecoratedLayers(nextLayers);
    if (nextLayers.length >= 3) {
      const avg = Math.round(nextLayers.reduce((a, b) => a + b, 0) / 3);
      computeFinalResult(avg);
    }
  }, [pipingPressure, decoratedLayers, computeFinalResult]);

  const handleTightenBolt = () => {
    sound.playHammer();
    const pressureScore = Math.max(0, 100 - Math.abs(boltPressure - targets.boltTorque) * 2.2);
    const nextBolts = [...tightenedBolts, pressureScore];
    setTightenedBolts(nextBolts);
    if (nextBolts.length >= 4) {
      const avg = Math.round(nextBolts.reduce((a, b) => a + b, 0) / 4);
      computeFinalResult(avg);
    } else {
      setActiveBolt(activeBolt + 1);
      setBoltPressure(randInt(20, 45));
    }
  };

  const handleBrakePump = () => {
    sound.playClick();
    setBrakePressure((prev) => Math.min(3.6, Number((prev + 0.35).toFixed(2))));
  };

  const handleBrakePurge = () => {
    sound.playClean();
    const accuracy = Math.max(0, Math.round(100 - Math.abs(brakePressure - 2.5) * 55));
    const nextScores = [...brakeScores, accuracy];
    setBrakeScores(nextScores);
    if (nextScores.length >= 3) {
      const avg = Math.round(nextScores.reduce((a, b) => a + b, 0) / 3);
      computeFinalResult(avg);
    } else {
      setBrakePressure(1.0);
    }
  };

  const handlePhotoSnap = () => {
    sound.playClean();
    const dist = Math.abs(focusLevel - targets.focusLevel);
    computeFinalResult(Math.max(0, Math.round(100 - dist * 2.5)));
  };

  const handleStudioLightSnap = () => {
    sound.playClean();
    const keyDiff = Math.abs(keyLightPower - targets.keyLight);
    const fillDiff = Math.abs(fillLightPower - targets.fillLight);
    computeFinalResult(Math.max(0, Math.round(100 - (keyDiff + fillDiff) * 1.7)));
  };

  const handleFashionLookConfirm = () => {
    sound.playCoin();
    const ideal = FASHION_BRIEFS[targets.fashionBriefIdx].ideal;
    let matches = 0;
    if (clothingTop === ideal[0]) matches++;
    if (clothingBottom === ideal[1]) matches++;
    if (clothingAccessory === ideal[2]) matches++;
    // 3/3 = 96, 2/3 = 74, 1/3 = 52, 0/3 = 32
    const score = 32 + matches * 21 + (matches === 3 ? 1 : 0);
    computeFinalResult(score);
  };

  const handleSteamingFinish = () => {
    sound.playClean();
    setIsSteaming(false);
    let score = 0;
    if (steamTimer < 50) {
      score = Math.max(25, Math.round(steamTimer * 0.95));
    } else if (steamTimer > 95) {
      score = 32;
    } else {
      score = Math.max(45, Math.round(100 - Math.abs(steamTimer - 75) * 3));
    }
    computeFinalResult(score);
  };

  const handleWoodCutAction = useCallback(() => {
    sound.playHammer();
    const dist = Math.abs(guillotinePos - 50);
    computeFinalResult(Math.max(0, Math.round(100 - dist * 2.6)));
  }, [guillotinePos, computeFinalResult]);

  const handleMalletTap = () => {
    sound.playHammer();
    const accuracy = Math.max(0, Math.round(100 - Math.abs(malletForce - targets.malletForce) * 2.3));
    const nextScores = [...malletScores, accuracy];
    setMalletScores(nextScores);
    if (nextScores.length >= 3) {
      const avg = Math.round(nextScores.reduce((a, b) => a + b, 0) / 3);
      computeFinalResult(avg);
    } else {
      setMalletForce(randInt(25, 45));
    }
  };

  const handleThermalPasteConfirm = () => {
    sound.playClean();
    const dist = Math.abs(thermalPasteAmount - targets.thermalPaste);
    computeFinalResult(Math.max(0, Math.round(100 - dist * 2.8)));
  };

  const handleConnectCable = (cableIdx: number) => {
    const expected = targets.cableSequence[cableStep];
    if (cableIdx !== expected) {
      sound.playError();
      setCableMistakes((m) => m + 1);
      return;
    }
    sound.playSuccess();
    const nextStep = cableStep + 1;
    setCableStep(nextStep);
    if (nextStep >= 3) {
      const finalScore = Math.max(35, 98 - cableMistakes * 18);
      computeFinalResult(finalScore);
    }
  };

  const handleGearsAlign = () => {
    sound.playClean();
    const diff1 = Math.abs(gear1Angle - targets.gear1);
    const diff2 = Math.abs(gear2Angle - targets.gear2);
    computeFinalResult(Math.max(0, Math.round(100 - (diff1 + diff2) * 1.9)));
  };

  const handleRibbonTie = useCallback(() => {
    sound.playClean();
    const dist = Math.abs(guillotinePos - 50);
    computeFinalResult(Math.max(0, Math.round(100 - dist * 2.6)));
  }, [guillotinePos, computeFinalResult]);

  const handleCopywritingConfirm = () => {
    if (selectedHeadline === null || selectedBenefit === null || selectedCta === null) return;
    sound.playCoin();
    const ideal = COPY_BRIEFS[targets.copyBriefIdx].ideal;
    let matches = 0;
    if (selectedHeadline === ideal[0]) matches++;
    if (selectedBenefit === ideal[1]) matches++;
    if (selectedCta === ideal[2]) matches++;
    const score = 34 + matches * 21 + (matches === 3 ? 1 : 0);
    computeFinalResult(score);
  };

  const handleAdDesignConfirm = () => {
    sound.playClean();
    const distGrid = Math.abs(adGridSize - targets.adGrid);
    const distContrast = Math.abs(adCtaContrast - targets.adContrast);
    computeFinalResult(Math.max(0, Math.round(100 - (distGrid + distContrast) * 1.8)));
  };

  // Suporte a teclado (Espaço / Enter) para minigames de timing
  useEffect(() => {
    if (phase !== 'PLAYING') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' && e.code !== 'Enter') return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'BUTTON')) return;

      if (order.enterpriseId === 'grafica' && activeMinigameMode === 1 && minigameStep === 2) {
        e.preventDefault();
        handleGraficaCut();
      } else if (order.enterpriseId === 'padaria' && activeMinigameMode === 1) {
        e.preventDefault();
        handlePadariaTakeOut();
      } else if (order.enterpriseId === 'padaria' && activeMinigameMode === 2) {
        e.preventDefault();
        handlePipingAction();
      } else if (order.enterpriseId === 'marcenaria' && activeMinigameMode === 1) {
        e.preventDefault();
        handleWoodCutAction();
      } else if (order.enterpriseId === 'brinquedos' && activeMinigameMode === 2) {
        e.preventDefault();
        handleRibbonTie();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    phase,
    order.enterpriseId,
    activeMinigameMode,
    minigameStep,
    handleGraficaCut,
    handlePadariaTakeOut,
    handlePipingAction,
    handleWoodCutAction,
    handleRibbonTie,
  ]);

  const getMinigameModesTitles = (entId: EnterpriseId): { mode1: string; mode2: string } => {
    switch (entId) {
      case 'grafica':
        return { mode1: '1. Calibração CMYK & Guilhotina', mode2: '2. Prensa Térmica & DTF' };
      case 'assistencia':
        return { mode1: '1. Diagnóstico & Micro-Solda', mode2: '2. Calibração de Touchscreen' };
      case 'padaria':
        return { mode1: '1. Ponto Dourado do Forno', mode2: '2. Confeitaria & Bico de Confeitar' };
      case 'oficina':
        return { mode1: '1. Torqueamento de Cabeçote', mode2: '2. Sangria de Freios Hidráulicos' };
      case 'estudio':
        return { mode1: '1. Foco Óptico & Disparo', mode2: '2. Iluminação & Flash Ratio' };
      case 'roupas':
        return { mode1: '1. Composição de Look & Vitrine', mode2: '2. Vaporização de Tecidos Finos' };
      case 'marcenaria':
        return { mode1: '1. Corte na Serra de Precisão', mode2: '2. Encaixe Macho-Fêmea & Macete' };
      case 'eletronicos':
        return { mode1: '1. Dosagem de Pasta Térmica', mode2: '2. Roteamento de Cabos & Benchmark' };
      case 'brinquedos':
        return { mode1: '1. Montagem de Engrenagens', mode2: '2. Embalagem de Presente & Laço' };
      case 'publicidade':
        return { mode1: '1. Redação de Copy Viral', mode2: '2. Grid & Contraste do Botão CTA' };
    }
  };

  const modeTitles = getMinigameModesTitles(order.enterpriseId);
  const fashionBrief = FASHION_BRIEFS[targets.fashionBriefIdx];
  const copyBrief = COPY_BRIEFS[targets.copyBriefIdx];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-xs p-4 sm:p-6 animate-in fade-in duration-200">
      <div className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-6 sm:p-8 flex flex-col gap-6 max-h-[90vh] overflow-y-auto">
        {/* Cabeçalho do Pedido */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
              <span>{order.customerType.toUpperCase()}</span>
              <span className="text-slate-600">·</span>
              <span className="text-slate-300 font-bold">{order.customerName}</span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight mt-0.5">
              {order.title}
            </h2>
          </div>

          <div className="text-right">
            <span className="text-[11px] text-slate-400 block">Orçamento</span>
            <span className="font-bold text-emerald-400 font-mono-numbers text-base">
              R$ {order.budget.toFixed(2)}
            </span>
          </div>
        </div>

        {/* FASE 1: O MINIGAME EM EXECUÇÃO */}
        {phase === 'PLAYING' && (
          <div className="space-y-6">
            <div className="space-y-2">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                Escolha a Técnica de Produção:
              </span>
              <div className="grid grid-cols-2 gap-2 bg-slate-950 p-1.5 rounded-xl border border-slate-800">
                <button
                  onClick={() => handleSwitchMode(1)}
                  className={`py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer text-center ${
                    activeMinigameMode === 1
                      ? 'bg-sky-600 text-white shadow-md'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                  }`}
                >
                  {modeTitles.mode1}
                </button>

                <button
                  onClick={() => handleSwitchMode(2)}
                  className={`py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer text-center ${
                    activeMinigameMode === 2
                      ? 'bg-sky-600 text-white shadow-md'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                  }`}
                >
                  {modeTitles.mode2}
                </button>
              </div>
            </div>

            <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 text-xs text-slate-300 flex flex-wrap items-center justify-between gap-2">
              <span>
                Exigência: <strong className="text-amber-300">{order.tolerance}</strong>{' '}
                <span className="text-slate-500">(Nota mín. {order.minScoreForSuccess})</span>
              </span>
              <span className="text-sky-300 font-mono-numbers font-semibold">
                Bônus de Qualidade: +{bonuses.qualityBonusPoints} pts
              </span>
            </div>

            {/* 1. GRÁFICA */}
            {order.enterpriseId === 'grafica' && (
              <div className="space-y-5">
                {activeMinigameMode === 1 ? (
                  minigameStep === 1 ? (
                    <div className="space-y-4">
                      <span className="text-xs font-bold text-sky-400 uppercase tracking-wider block">
                        Passo 1/2: Calibração de Cores CMYK
                      </span>
                      <p className="text-xs text-slate-400">
                        Ajuste Ciano, Magenta e Amarelo para aproximar a cor da prova de impressão do cliente:
                      </p>

                      <div className="flex items-center gap-4 p-4 bg-slate-950 rounded-xl border border-slate-800">
                        <div className="text-center flex-1">
                          <span className="text-[11px] text-slate-400 block mb-1">Cor Alvo</span>
                          <div
                            className="w-full h-16 rounded-lg border border-slate-700 shadow-inner"
                            style={{
                              backgroundColor: `rgb(${Math.round(255 * (1 - targets.cmyk.c / 100))}, ${Math.round(255 * (1 - targets.cmyk.m / 100))}, ${Math.round(255 * (1 - targets.cmyk.y / 100))})`,
                            }}
                          />
                        </div>
                        <div className="text-center flex-1">
                          <span className="text-[11px] text-slate-400 block mb-1">Sua Mistura</span>
                          <div
                            className="w-full h-16 rounded-lg border border-slate-700 shadow-inner"
                            style={{
                              backgroundColor: `rgb(${Math.round(255 * (1 - cmykColor.c / 100))}, ${Math.round(255 * (1 - cmykColor.m / 100))}, ${Math.round(255 * (1 - cmykColor.y / 100))})`,
                            }}
                          />
                        </div>
                      </div>

                      <div className="space-y-3 text-xs">
                        <div>
                          <div className="flex justify-between text-slate-400 mb-1">
                            <span>Ciano (C): {cmykColor.c}%</span>
                          </div>
                          <input
                            type="range"
                            min="0"
                            max="100"
                            value={cmykColor.c}
                            onChange={(e) => setCmykColor({ ...cmykColor, c: Number(e.target.value) })}
                            className="w-full accent-cyan-400 cursor-pointer"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between text-slate-400 mb-1">
                            <span>Magenta (M): {cmykColor.m}%</span>
                          </div>
                          <input
                            type="range"
                            min="0"
                            max="100"
                            value={cmykColor.m}
                            onChange={(e) => setCmykColor({ ...cmykColor, m: Number(e.target.value) })}
                            className="w-full accent-pink-500 cursor-pointer"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between text-slate-400 mb-1">
                            <span>Amarelo (Y): {cmykColor.y}%</span>
                          </div>
                          <input
                            type="range"
                            min="0"
                            max="100"
                            value={cmykColor.y}
                            onChange={(e) => setCmykColor({ ...cmykColor, y: Number(e.target.value) })}
                            className="w-full accent-amber-400 cursor-pointer"
                          />
                        </div>
                      </div>

                      <button
                        onClick={handleGraficaStep1Confirm}
                        className="w-full py-2.5 bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs rounded-xl transition-colors cursor-pointer"
                      >
                        Aprovar Cor e Ir para o Corte
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <span className="text-xs font-bold text-sky-400 uppercase tracking-wider block">
                        Passo 2/2: Corte Preciso na Guilhotina
                      </span>
                      <p className="text-xs text-slate-400">
                        Pressione <strong>"Cortar na Marca!"</strong> (ou tecla <kbd className="px-1.5 py-0.5 bg-slate-800 rounded text-[10px]">Espaço</kbd>) quando a lâmina estiver na zona verde:
                      </p>

                      <div className="relative w-full h-16 bg-slate-950 rounded-xl border border-slate-800 overflow-hidden">
                        <div className="absolute top-0 bottom-0 left-[42%] w-[16%] bg-emerald-500/30 border-x border-emerald-400" />
                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-[10px] font-bold text-emerald-400 pointer-events-none">
                          MARCA DE CORTE
                        </div>
                        <div
                          className="absolute top-0 bottom-0 w-1.5 bg-red-500 shadow-md shadow-red-500 transition-none"
                          style={{ left: `${guillotinePos}%` }}
                        />
                      </div>

                      <button
                        onClick={handleGraficaCut}
                        className="w-full py-3 bg-red-600 hover:bg-red-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-red-950/40 transition-colors cursor-pointer flex items-center justify-center gap-2"
                      >
                        <Scissors className="w-4 h-4" />
                        <span>Cortar na Marca!</span>
                      </button>
                    </div>
                  )
                ) : (
                  <div className="space-y-4">
                    <span className="text-xs font-bold text-amber-400 uppercase tracking-wider block">
                      Transferência Térmica DTF em Tecido
                    </span>
                    <p className="text-xs text-slate-400">
                      Ajuste a temperatura para <strong>{targets.pressTemp}°C</strong> e segure a alavanca até atingir a faixa verde (65–85%):
                    </p>

                    <div className="space-y-2">
                      <div className="flex justify-between text-xs text-slate-400">
                        <span>Temperatura da Prensa:</span>
                        <span className="font-mono-numbers text-amber-400 font-bold">
                          {pressTemp}°C (Alvo: {targets.pressTemp}°C)
                        </span>
                      </div>
                      <input
                        type="range"
                        min="130"
                        max="240"
                        value={pressTemp}
                        onChange={(e) => setPressTemp(Number(e.target.value))}
                        className="w-full accent-amber-500 cursor-pointer"
                      />
                    </div>

                    <div className="space-y-2">
                      <div className="flex justify-between text-xs text-slate-400">
                        <span>Cura Térmica:</span>
                        <span className="font-mono-numbers text-emerald-400 font-bold">
                          {Math.round(pressTimer)}% (Ideal: 75%)
                        </span>
                      </div>
                      <div className="relative w-full h-4 bg-slate-950 rounded-full overflow-hidden border border-slate-800">
                        <div className="absolute top-0 bottom-0 left-[65%] w-[20%] bg-emerald-500/25 border-x border-emerald-400/70 z-10 pointer-events-none" />
                        <div
                          className="h-full bg-gradient-to-r from-amber-500 to-emerald-400"
                          style={{ width: `${Math.min(100, pressTimer)}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex gap-3">
                      <button
                        onPointerDown={() => setIsPressing(true)}
                        onPointerUp={() => setIsPressing(false)}
                        onPointerLeave={() => setIsPressing(false)}
                        onPointerCancel={() => setIsPressing(false)}
                        className="flex-1 py-3 bg-amber-600 active:bg-amber-500 text-white font-bold text-xs rounded-xl cursor-pointer select-none"
                      >
                        Segurar Alavanca da Prensa
                      </button>
                      <button
                        onClick={handleGraficaPressFinish}
                        className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl cursor-pointer"
                      >
                        Finalizar Estampa
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 2. ASSISTÊNCIA TÉCNICA */}
            {order.enterpriseId === 'assistencia' && (
              <div className="space-y-4">
                {activeMinigameMode === 1 ? (
                  <div className="space-y-4">
                    <span className="text-xs font-bold text-sky-400 uppercase tracking-wider block">
                      Diagnóstico na Placa & Micro-Soldagem
                    </span>
                    <p className="text-xs text-slate-400">
                      Teste os chips para achar o componente em curto (0.2V), aqueça o ferro até a zona ideal (85–105°C) e conclua o reparo:
                    </p>

                    <div className="grid grid-cols-4 gap-3 p-4 bg-slate-950 rounded-xl border border-slate-800">
                      {[0, 1, 2, 3].map((idx) => {
                        const isDefective = idx === targets.faultyComponent;
                        const isChosen = selectedComponent === idx;
                        return (
                          <button
                            key={idx}
                            onClick={() => {
                              sound.playClick();
                              setSelectedComponent(idx);
                            }}
                            className={`p-4 rounded-lg border text-center transition-all cursor-pointer ${
                              isChosen
                                ? isDefective
                                  ? 'bg-red-950/60 border-red-400 ring-2 ring-red-400'
                                  : 'bg-blue-900/60 border-blue-400 ring-2 ring-blue-400'
                                : 'bg-slate-900 border-slate-800 hover:border-slate-700'
                            }`}
                          >
                            <span className="text-[11px] font-bold text-slate-300 block mb-1">Chip #{idx + 1}</span>
                            <span
                              className={`text-[10px] font-mono-numbers ${
                                isChosen ? (isDefective ? 'text-red-300 font-bold' : 'text-emerald-300') : 'text-slate-500'
                              }`}
                            >
                              {isChosen ? (isDefective ? 'Curto (0.2V)' : 'OK (3.3V)') : 'Testar'}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {selectedComponent !== null && (
                      <div className="space-y-3 pt-2">
                        <div className="flex justify-between text-xs text-slate-400">
                          <span>Temperatura da Solda:</span>
                          <span className="font-mono-numbers text-amber-400 font-bold">
                            {Math.round(solderTimer)}°C (Ideal: 95°C)
                          </span>
                        </div>

                        <div className="relative w-full h-4 bg-slate-950 rounded-full overflow-hidden border border-slate-800">
                          <div className="absolute top-0 bottom-0 left-[68%] w-[16%] bg-emerald-500/30 border-x border-emerald-400 z-10 pointer-events-none" />
                          <div
                            className="h-full bg-amber-500 transition-none"
                            style={{ width: `${Math.min(100, (solderTimer / 125) * 100)}%` }}
                          />
                        </div>

                        <div className="flex gap-3">
                          <button
                            onPointerDown={() => setIsSoldering(true)}
                            onPointerUp={() => setIsSoldering(false)}
                            onPointerLeave={() => setIsSoldering(false)}
                            onPointerCancel={() => setIsSoldering(false)}
                            className="flex-1 py-2.5 bg-amber-600 active:bg-amber-500 text-white font-bold text-xs rounded-xl cursor-pointer select-none"
                          >
                            Segurar Ferro de Solda
                          </button>
                          <button
                            onClick={handleAssistenciaFinish}
                            className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl cursor-pointer"
                          >
                            Concluir Reparo
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4">
                    <span className="text-xs font-bold text-sky-400 uppercase tracking-wider block">
                      Substituição de Tela & Calibração Touchscreen
                    </span>
                    <p className="text-xs text-slate-400">
                      Toque rapidamente no sensor azul pulsante na ordem certa! Cliques errados reduzem a precisão.
                    </p>

                    <div className="relative w-full h-44 bg-slate-950 rounded-2xl border-2 border-slate-700 p-3 flex flex-col justify-between">
                      {[
                        [0, 1],
                        [2, 3],
                      ].map((row, rIdx) => (
                        <React.Fragment key={rIdx}>
                          {rIdx === 1 && (
                            <div className="text-center text-xs text-slate-400 font-mono-numbers">
                              Calibrados: {touchStep}/4 · Erros: <span className={touchMistakes > 0 ? 'text-red-400' : 'text-emerald-400'}>{touchMistakes}</span>
                            </div>
                          )}
                          <div className="flex justify-between">
                            {row.map((cornerIdx) => {
                              const orderPos = targets.touchSequence.indexOf(cornerIdx);
                              const isDone = orderPos < touchStep;
                              const isCurrent = orderPos === touchStep;
                              return (
                                <button
                                  key={cornerIdx}
                                  onClick={() => handleTouchCornerClick(cornerIdx)}
                                  disabled={isDone}
                                  className={`w-11 h-11 rounded-xl border flex items-center justify-center font-bold text-xs transition-all cursor-pointer ${
                                    isDone
                                      ? 'bg-emerald-950 border-emerald-500 text-emerald-400'
                                      : isCurrent
                                      ? 'bg-sky-500 border-white text-white animate-bounce shadow-lg shadow-sky-500/40'
                                      : 'bg-slate-900 border-slate-800 text-slate-500 hover:border-slate-700'
                                  }`}
                                >
                                  {isDone ? <Check className="w-5 h-5" /> : orderPos + 1}
                                </button>
                              );
                            })}
                          </div>
                        </React.Fragment>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 3. PADARIA */}
            {order.enterpriseId === 'padaria' && (
              <div className="space-y-4">
                {activeMinigameMode === 1 ? (
                  <div className="space-y-4">
                    <span className="text-xs font-bold text-amber-400 uppercase tracking-wider block">
                      Ponto do Forno & Crosta Dourada
                    </span>
                    <p className="text-xs text-slate-400">
                      Pressione <strong>"Tirar do Forno!"</strong> (ou <kbd className="px-1.5 py-0.5 bg-slate-800 rounded text-[10px]">Espaço</kbd>) na faixa dourada antes de queimar:
                    </p>

                    <div className="relative w-full h-12 bg-slate-950 rounded-xl border border-slate-800 overflow-hidden">
                      <div className="absolute top-0 bottom-0 left-[75%] w-[14%] bg-amber-500/30 border-x border-amber-400 z-10 pointer-events-none" />
                      <div className="absolute top-1/2 left-[82%] -translate-x-1/2 -translate-y-1/2 text-[9px] font-bold text-amber-300 z-20 pointer-events-none">
                        DOURADO
                      </div>
                      <div
                        className="h-full bg-gradient-to-r from-amber-600 to-yellow-400 transition-none"
                        style={{ width: `${ovenTimer}%` }}
                      />
                    </div>

                    <div className="text-center text-xs text-slate-400 font-mono-numbers">
                      Tempo no Forno: {Math.round(ovenTimer)}% (
                      {ovenTimer < 62 ? 'Cru' : ovenTimer < 90 ? 'Ponto Ideal' : 'Risco de Queimar!'})
                    </div>

                    <button
                      onClick={handlePadariaTakeOut}
                      className="w-full py-3 bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-amber-950/40 transition-colors cursor-pointer flex items-center justify-center gap-2"
                    >
                      <Flame className="w-4 h-4" />
                      <span>Tirar do Forno Agora!</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <span className="text-xs font-bold text-pink-400 uppercase tracking-wider block">
                      Decoração com Bico de Confeitar ({decoratedLayers.length}/3 camadas)
                    </span>
                    <p className="text-xs text-slate-400">
                      Pressione <strong>"Aplicar Cobertura"</strong> (ou <kbd className="px-1.5 py-0.5 bg-slate-800 rounded text-[10px]">Espaço</kbd>) na faixa central:
                    </p>

                    <div className="relative w-full h-12 bg-slate-950 rounded-xl border border-slate-800 overflow-hidden">
                      <div className="absolute top-0 bottom-0 left-[42%] w-[16%] bg-pink-500/30 border-x border-pink-400" />
                      <div
                        className="absolute top-0 bottom-0 w-2 bg-pink-400 shadow-md shadow-pink-400"
                        style={{ left: `${pipingPressure}%` }}
                      />
                    </div>

                    <button
                      onClick={handlePipingAction}
                      className="w-full py-3 bg-pink-600 hover:bg-pink-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-pink-950/40 transition-colors cursor-pointer flex items-center justify-center gap-2"
                    >
                      <Sparkles className="w-4 h-4" />
                      <span>Aplicar Cobertura na Camada #{decoratedLayers.length + 1}</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* 4. OFICINA MECÂNICA */}
            {order.enterpriseId === 'oficina' && (
              <div className="space-y-4">
                {activeMinigameMode === 1 ? (
                  <div className="space-y-4">
                    <span className="text-xs font-bold text-red-400 uppercase tracking-wider block">
                      Aperto de Parafusos com Torquímetro ({activeBolt + 1}/4)
                    </span>
                    <p className="text-xs text-slate-400">
                      Calibre o torquímetro para exatamente <strong>{targets.boltTorque} N·m</strong> em cada um dos 4 parafusos:
                    </p>

                    <div className="space-y-2">
                      <div className="flex justify-between text-xs text-slate-400">
                        <span>Torque Atual:</span>
                        <span className="font-mono-numbers text-white font-bold">
                          {boltPressure} N·m (Alvo: {targets.boltTorque} N·m)
                        </span>
                      </div>
                      <input
                        type="range"
                        min="20"
                        max="140"
                        value={boltPressure}
                        onChange={(e) => setBoltPressure(Number(e.target.value))}
                        className="w-full accent-red-500 cursor-pointer"
                      />
                    </div>

                    <button
                      onClick={handleTightenBolt}
                      className="w-full py-2.5 bg-red-600 hover:bg-red-500 text-white font-bold text-xs rounded-xl cursor-pointer"
                    >
                      Apertar Parafuso #{activeBolt + 1}
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <span className="text-xs font-bold text-red-400 uppercase tracking-wider block">
                      Sangria de Freios Hidráulicos ({brakeScores.length}/3 ciclos)
                    </span>
                    <p className="text-xs text-slate-400">
                      Bombeie o pedal até a faixa verde (2.2 a 2.8 bar) e expila o ar em todos os 3 ciclos:
                    </p>

                    <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400 text-xs">Pressão no Manômetro</span>
                        <span className="text-xl font-bold font-mono-numbers text-red-400">
                          {brakePressure.toFixed(2)} BAR
                        </span>
                      </div>
                      <div className="relative w-full h-3.5 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
                        <div className="absolute top-0 bottom-0 left-[61%] w-[17%] bg-emerald-500/35 border-x border-emerald-400 z-10" />
                        <div
                          className="h-full bg-red-500 transition-all"
                          style={{ width: `${Math.min(100, (brakePressure / 3.6) * 100)}%` }}
                        />
                      </div>
                      <span className="text-[11px] text-slate-500 block text-center">
                        Faixa de Sangria Segura: 2.2 a 2.8 bar (Ideal: 2.5 bar)
                      </span>
                    </div>

                    <div className="flex gap-3">
                      <button
                        onClick={handleBrakePump}
                        className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs rounded-xl cursor-pointer"
                      >
                        Bombear Pedal (+0.35 bar)
                      </button>
                      <button
                        onClick={handleBrakePurge}
                        className="flex-1 py-3 bg-red-600 hover:bg-red-500 text-white font-bold text-xs rounded-xl cursor-pointer"
                      >
                        Expelir Bolhas ({brakeScores.length + 1}/3)
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 5. ESTÚDIO FOTOGRÁFICO */}
            {order.enterpriseId === 'estudio' && (
              <div className="space-y-4">
                {activeMinigameMode === 1 ? (
                  <div className="space-y-4">
                    <span className="text-xs font-bold text-teal-400 uppercase tracking-wider block">
                      Ajuste de Foco & Enquadramento Óptico
                    </span>
                    <p className="text-xs text-slate-400">
                      Gire o anel de foco até o texto da prévia ficar perfeitamente nítido e dispare o obturador:
                    </p>

                    <div className="relative w-full h-28 bg-slate-950 rounded-xl border border-slate-800 flex items-center justify-center overflow-hidden">
                      <div
                        className="text-white font-extrabold text-lg tracking-wider transition-all"
                        style={{ filter: `blur(${Math.abs(focusLevel - targets.focusLevel) * 0.16}px)` }}
                      >
                        RETRATO FINE ART · F/1.8
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex justify-between text-xs text-slate-400">
                        <span>Anel de Foco:</span>
                        <span className="font-mono-numbers text-teal-400">{focusLevel} mm</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        value={focusLevel}
                        onChange={(e) => setFocusLevel(Number(e.target.value))}
                        className="w-full accent-teal-400 cursor-pointer"
                      />
                    </div>

                    <button
                      onClick={handlePhotoSnap}
                      className="w-full py-2.5 bg-teal-600 hover:bg-teal-500 text-white font-bold text-xs rounded-xl cursor-pointer flex items-center justify-center gap-2"
                    >
                      <Camera className="w-4 h-4" />
                      <span>Disparar Obturador!</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <span className="text-xs font-bold text-teal-400 uppercase tracking-wider block">
                      Iluminação & Balanço de Flash de Estúdio
                    </span>
                    <p className="text-xs text-slate-400">
                      Equilibre a Luz Principal em <strong>{targets.keyLight}%</strong> e a Luz de Preenchimento em <strong>{targets.fillLight}%</strong>:
                    </p>

                    <div className="space-y-3">
                      <div>
                        <div className="flex justify-between text-xs text-slate-400 mb-1">
                          <span>Luz Principal (Key Light): {keyLightPower}% (Alvo: {targets.keyLight}%)</span>
                        </div>
                        <input
                          type="range"
                          min="10"
                          max="100"
                          value={keyLightPower}
                          onChange={(e) => setKeyLightPower(Number(e.target.value))}
                          className="w-full accent-teal-400 cursor-pointer"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-xs text-slate-400 mb-1">
                          <span>Luz de Preenchimento (Fill Light): {fillLightPower}% (Alvo: {targets.fillLight}%)</span>
                        </div>
                        <input
                          type="range"
                          min="10"
                          max="100"
                          value={fillLightPower}
                          onChange={(e) => setFillLightPower(Number(e.target.value))}
                          className="w-full accent-cyan-400 cursor-pointer"
                        />
                      </div>
                    </div>

                    <button
                      onClick={handleStudioLightSnap}
                      className="w-full py-3 bg-teal-600 hover:bg-teal-500 text-white font-bold text-xs rounded-xl cursor-pointer"
                    >
                      Disparar Flashes Sincronizados
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* 6. LOJA DE ROUPAS */}
            {order.enterpriseId === 'roupas' && (
              <div className="space-y-4">
                {activeMinigameMode === 1 ? (
                  <div className="space-y-4">
                    <span className="text-xs font-bold text-indigo-400 uppercase tracking-wider block">
                      Composição de Vitrine & Briefing do Cliente
                    </span>
                    <div className="p-3 bg-indigo-950/40 border border-indigo-500/40 rounded-xl text-xs">
                      <span className="font-bold text-indigo-300 block">Estilo Pedido: {fashionBrief.name}</span>
                      <span className="text-slate-300">{fashionBrief.hint}</span>
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-2">
                        <span className="text-[11px] text-slate-400 block font-semibold">Peça Superior</span>
                        {['Blazer Alfaiataria', 'Camisa de Linho', 'Jaqueta Streetwear'].map((label, idx) => (
                          <button
                            key={idx}
                            onClick={() => {
                              sound.playClick();
                              setClothingTop(idx);
                            }}
                            className={`w-full p-2 text-xs rounded-lg text-left transition-all cursor-pointer ${
                              clothingTop === idx ? 'bg-indigo-600 text-white font-bold' : 'bg-slate-900 text-slate-400'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                      <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-2">
                        <span className="text-[11px] text-slate-400 block font-semibold">Peça Inferior</span>
                        {['Calça Alfaiataria', 'Calça Jeans Slim', 'Bermuda Cargo'].map((label, idx) => (
                          <button
                            key={idx}
                            onClick={() => {
                              sound.playClick();
                              setClothingBottom(idx);
                            }}
                            className={`w-full p-2 text-xs rounded-lg text-left transition-all cursor-pointer ${
                              clothingBottom === idx ? 'bg-indigo-600 text-white font-bold' : 'bg-slate-900 text-slate-400'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                      <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-2">
                        <span className="text-[11px] text-slate-400 block font-semibold">Acessório</span>
                        {['Lenço de Seda', 'Cinto de Couro', 'Boné Casual'].map((label, idx) => (
                          <button
                            key={idx}
                            onClick={() => {
                              sound.playClick();
                              setClothingAccessory(idx);
                            }}
                            className={`w-full p-2 text-xs rounded-lg text-left transition-all cursor-pointer ${
                              clothingAccessory === idx ? 'bg-indigo-600 text-white font-bold' : 'bg-slate-900 text-slate-400'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <button
                      onClick={handleFashionLookConfirm}
                      className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl shadow-lg cursor-pointer"
                    >
                      Aprovar Look na Vitrine
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <span className="text-xs font-bold text-indigo-400 uppercase tracking-wider block">
                      Vaporização Térmica & Vinco Perfeito
                    </span>
                    <p className="text-xs text-slate-400">
                      Segure o vaporizador até atingir a faixa verde (65% a 85%) sem superaquecer a fibra:
                    </p>

                    <div className="space-y-2">
                      <div className="flex justify-between text-xs text-slate-400">
                        <span>Grau de Passadoria:</span>
                        <span className="font-mono-numbers text-indigo-400 font-bold">
                          {Math.round(steamTimer)}% (Ideal: 75%)
                        </span>
                      </div>
                      <div className="relative w-full h-4 bg-slate-950 rounded-full overflow-hidden border border-slate-800 p-0.5">
                        <div className="absolute top-0 bottom-0 left-[65%] w-[20%] bg-emerald-500/30 border-x border-emerald-400 z-10 pointer-events-none" />
                        <div
                          className="h-full bg-gradient-to-r from-blue-500 to-indigo-400 rounded-full"
                          style={{ width: `${Math.min(100, steamTimer)}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex gap-3">
                      <button
                        onPointerDown={() => setIsSteaming(true)}
                        onPointerUp={() => setIsSteaming(false)}
                        onPointerLeave={() => setIsSteaming(false)}
                        onPointerCancel={() => setIsSteaming(false)}
                        className="flex-1 py-3 bg-indigo-600 active:bg-indigo-500 text-white font-bold text-xs rounded-xl cursor-pointer select-none"
                      >
                        Segurar Bocal de Vapor
                      </button>
                      <button
                        onClick={handleSteamingFinish}
                        className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl cursor-pointer"
                      >
                        Finalizar Acabamento
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 7. MARCENARIA */}
            {order.enterpriseId === 'marcenaria' && (
              <div className="space-y-4">
                {activeMinigameMode === 1 ? (
                  <div className="space-y-4">
                    <span className="text-xs font-bold text-amber-500 uppercase tracking-wider block">
                      Corte na Serra Esquadrejadeira de Precisão
                    </span>
                    <p className="text-xs text-slate-400">
                      Pressione <strong>"Cortar Prancha!"</strong> (ou <kbd className="px-1.5 py-0.5 bg-slate-800 rounded text-[10px]">Espaço</kbd>) no alinhamento central:
                    </p>

                    <div className="relative w-full h-14 bg-slate-950 rounded-xl border border-slate-800 overflow-hidden">
                      <div className="absolute top-0 bottom-0 left-[42%] w-[16%] bg-amber-500/30 border-x border-amber-400" />
                      <div
                        className="absolute top-0 bottom-0 w-2 bg-amber-400 shadow-md shadow-amber-400"
                        style={{ left: `${guillotinePos}%` }}
                      />
                    </div>

                    <button
                      onClick={handleWoodCutAction}
                      className="w-full py-3 bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs rounded-xl cursor-pointer flex items-center justify-center gap-2"
                    >
                      <Hammer className="w-4 h-4" />
                      <span>Cortar Prancha de Madeira!</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <span className="text-xs font-bold text-amber-500 uppercase tracking-wider block">
                      Encaixe Macho-Fêmea com Macete ({malletScores.length}/3 junções)
                    </span>
                    <p className="text-xs text-slate-400">
                      Calibre o impacto para exatamente <strong>{targets.malletForce} N</strong> nas 3 junções:
                    </p>

                    <div className="space-y-2">
                      <div className="flex justify-between text-xs text-slate-400">
                        <span>Impacto do Macete:</span>
                        <span className="font-mono-numbers text-amber-400 font-bold">
                          {malletForce} N (Alvo: {targets.malletForce} N)
                        </span>
                      </div>
                      <input
                        type="range"
                        min="20"
                        max="130"
                        value={malletForce}
                        onChange={(e) => setMalletForce(Number(e.target.value))}
                        className="w-full accent-amber-500 cursor-pointer"
                      />
                    </div>

                    <button
                      onClick={handleMalletTap}
                      className="w-full py-3 bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs rounded-xl cursor-pointer"
                    >
                      Bater Macete na Junta #{malletScores.length + 1}
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* 8. ELETRÔNICOS */}
            {order.enterpriseId === 'eletronicos' && (
              <div className="space-y-4">
                {activeMinigameMode === 1 ? (
                  <div className="space-y-4">
                    <span className="text-xs font-bold text-blue-400 uppercase tracking-wider block">
                      Montagem de PC & Aplicação de Pasta Térmica
                    </span>
                    <p className="text-xs text-slate-400">
                      Aplique a dose ideal de pasta térmica (<strong>{targets.thermalPaste} mg</strong>) no centro do processador:
                    </p>

                    <div className="space-y-2">
                      <div className="flex justify-between text-xs text-slate-400">
                        <span>Dose da Pasta:</span>
                        <span className="font-mono-numbers text-blue-400 font-bold">
                          {thermalPasteAmount} mg (Alvo: {targets.thermalPaste} mg)
                        </span>
                      </div>
                      <input
                        type="range"
                        min="20"
                        max="140"
                        value={thermalPasteAmount}
                        onChange={(e) => setThermalPasteAmount(Number(e.target.value))}
                        className="w-full accent-blue-500 cursor-pointer"
                      />
                    </div>

                    <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 flex items-center justify-center h-28">
                      <div
                        className="rounded-full bg-slate-400 transition-all shadow-inner"
                        style={{
                          width: `${thermalPasteAmount * 0.65}px`,
                          height: `${thermalPasteAmount * 0.65}px`,
                        }}
                      />
                    </div>

                    <button
                      onClick={handleThermalPasteConfirm}
                      className="w-full py-3 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl cursor-pointer"
                    >
                      Travar Cooler e Dissipador
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <span className="text-xs font-bold text-blue-400 uppercase tracking-wider block">
                      Roteamento de Cabos & Sequência de Energização
                    </span>
                    <div className="p-3 bg-blue-950/40 border border-blue-500/40 rounded-xl text-xs flex items-center justify-between">
                      <span>
                        Próximo barramento obrigatório:{' '}
                        <strong className="text-white">
                          {CABLE_LABELS[targets.cableSequence[cableStep]]?.label}
                        </strong>
                      </span>
                      <span className="font-mono-numbers text-slate-400">
                        Erros: <strong className={cableMistakes > 0 ? 'text-red-400' : 'text-emerald-400'}>{cableMistakes}</strong>
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      {CABLE_LABELS.map((cable, idx) => {
                        const seqPos = targets.cableSequence.indexOf(idx);
                        const isConnected = seqPos < cableStep;
                        return (
                          <button
                            key={idx}
                            onClick={() => handleConnectCable(idx)}
                            disabled={isConnected}
                            className={`p-3 rounded-xl border text-center transition-all cursor-pointer ${
                              isConnected
                                ? 'bg-emerald-950 border-emerald-500 text-emerald-400'
                                : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-sky-400'
                            }`}
                          >
                            <span className={`inline-block text-[10px] font-mono-numbers px-1.5 py-0.5 rounded border mb-1.5 ${cable.color}`}>
                              {cable.badge}
                            </span>
                            <span className="block text-xs font-bold mb-1">{cable.label}</span>
                            <span className="text-[10px] text-slate-400">
                              {isConnected ? 'Conectado!' : 'Conectar'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 9. BRINQUEDOS */}
            {order.enterpriseId === 'brinquedos' && (
              <div className="space-y-4">
                {activeMinigameMode === 1 ? (
                  <div className="space-y-4">
                    <span className="text-xs font-bold text-purple-400 uppercase tracking-wider block">
                      Montagem & Engrenagens de Brinquedo Educativo
                    </span>
                    <p className="text-xs text-slate-400">
                      Alinhe a Engrenagem A em <strong>{targets.gear1}°</strong> e a Engrenagem B em <strong>{targets.gear2}°</strong>:
                    </p>

                    <div className="space-y-3">
                      <div>
                        <div className="flex justify-between text-xs text-slate-400 mb-1">
                          <span>Engrenagem A: {gear1Angle}° (Alvo: {targets.gear1}°)</span>
                        </div>
                        <input
                          type="range"
                          min="0"
                          max="120"
                          value={gear1Angle}
                          onChange={(e) => setGear1Angle(Number(e.target.value))}
                          className="w-full accent-purple-400 cursor-pointer"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-xs text-slate-400 mb-1">
                          <span>Engrenagem B: {gear2Angle}° (Alvo: {targets.gear2}°)</span>
                        </div>
                        <input
                          type="range"
                          min="0"
                          max="120"
                          value={gear2Angle}
                          onChange={(e) => setGear2Angle(Number(e.target.value))}
                          className="w-full accent-pink-400 cursor-pointer"
                        />
                      </div>
                    </div>

                    <button
                      onClick={handleGearsAlign}
                      className="w-full py-3 bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs rounded-xl cursor-pointer"
                    >
                      Travar Pino das Engrenagens
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <span className="text-xs font-bold text-purple-400 uppercase tracking-wider block">
                      Embalagem Criativa para Presente & Laço Duplo
                    </span>
                    <p className="text-xs text-slate-400">
                      Pressione <strong>"Puxar Laço!"</strong> (ou <kbd className="px-1.5 py-0.5 bg-slate-800 rounded text-[10px]">Espaço</kbd>) na faixa central:
                    </p>

                    <div className="relative w-full h-14 bg-slate-950 rounded-xl border border-slate-800 overflow-hidden">
                      <div className="absolute top-0 bottom-0 left-[42%] w-[16%] bg-purple-500/30 border-x border-purple-400" />
                      <div
                        className="absolute top-0 bottom-0 w-2 bg-purple-400 shadow-md shadow-purple-400"
                        style={{ left: `${guillotinePos}%` }}
                      />
                    </div>

                    <button
                      onClick={handleRibbonTie}
                      className="w-full py-3 bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs rounded-xl cursor-pointer flex items-center justify-center gap-2"
                    >
                      <Gift className="w-4 h-4" />
                      <span>Puxar Laço de Fita Perfeito!</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* 10. PUBLICIDADE */}
            {order.enterpriseId === 'publicidade' && (
              <div className="space-y-4">
                {activeMinigameMode === 1 ? (
                  <div className="space-y-4">
                    <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider block">
                      Criação de Copywriting & Briefing do Cliente
                    </span>
                    <div className="p-3 bg-emerald-950/40 border border-emerald-500/40 rounded-xl text-xs">
                      <span className="font-bold text-emerald-300 block">Estratégia Pedida: {copyBrief.name}</span>
                      <span className="text-slate-300">{copyBrief.hint}</span>
                    </div>

                    <div className="space-y-3 text-xs">
                      <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-1.5">
                        <span className="font-semibold text-slate-400">1. Gancho de Abertura (Headline)</span>
                        {[
                          'Descubra o Segredo que Está Viralizando...',
                          'O Método Comprovado por Especialistas...',
                          'Cansado de Perder Tempo e Dinheiro?',
                        ].map((text, idx) => (
                          <button
                            key={idx}
                            onClick={() => {
                              sound.playClick();
                              setSelectedHeadline(idx);
                            }}
                            className={`w-full p-2 rounded-lg text-left transition-all cursor-pointer ${
                              selectedHeadline === idx ? 'bg-emerald-600 text-white font-bold' : 'bg-slate-900 text-slate-300'
                            }`}
                          >
                            {text}
                          </button>
                        ))}
                      </div>

                      <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-1.5">
                        <span className="font-semibold text-slate-400">2. Prova de Valor & Benefício</span>
                        {[
                          '+300 empresas locais já aprovaram',
                          'Garantia incondicional de 30 dias sem risco',
                          'Oferta relâmpago com entrega em 24 horas',
                        ].map((text, idx) => (
                          <button
                            key={idx}
                            onClick={() => {
                              sound.playClick();
                              setSelectedBenefit(idx);
                            }}
                            className={`w-full p-2 rounded-lg text-left transition-all cursor-pointer ${
                              selectedBenefit === idx ? 'bg-emerald-600 text-white font-bold' : 'bg-slate-900 text-slate-300'
                            }`}
                          >
                            {text}
                          </button>
                        ))}
                      </div>

                      <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-1.5">
                        <span className="font-semibold text-slate-400">3. Botão de Chamada (CTA)</span>
                        {['Quero Aproveitar Agora!', 'Testar Sem Compromisso', 'Agendar Consultoria'].map(
                          (text, idx) => (
                            <button
                              key={idx}
                              onClick={() => {
                                sound.playClick();
                                setSelectedCta(idx);
                              }}
                              className={`w-full p-2 rounded-lg text-left transition-all cursor-pointer ${
                                selectedCta === idx ? 'bg-emerald-600 text-white font-bold' : 'bg-slate-900 text-slate-300'
                              }`}
                            >
                              {text}
                            </button>
                          )
                        )}
                      </div>
                    </div>

                    <button
                      disabled={selectedHeadline === null || selectedBenefit === null || selectedCta === null}
                      onClick={handleCopywritingConfirm}
                      className={`w-full py-3 rounded-xl font-bold text-xs transition-all ${
                        selectedHeadline !== null && selectedBenefit !== null && selectedCta !== null
                          ? 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer shadow-lg'
                          : 'bg-slate-800 text-slate-600 cursor-not-allowed'
                      }`}
                    >
                      Veicular Campanha Viral
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider block">
                      Design de Grid & Contraste do Botão de Conversão
                    </span>
                    <p className="text-xs text-slate-400">
                      Calibre o Grid em <strong>{targets.adGrid}%</strong> e o Contraste do CTA em <strong>{targets.adContrast}%</strong>:
                    </p>

                    <div className="space-y-3">
                      <div>
                        <div className="flex justify-between text-xs text-slate-400 mb-1">
                          <span>Espaçamento do Grid: {adGridSize}% (Alvo: {targets.adGrid}%)</span>
                        </div>
                        <input
                          type="range"
                          min="10"
                          max="100"
                          value={adGridSize}
                          onChange={(e) => setAdGridSize(Number(e.target.value))}
                          className="w-full accent-emerald-400 cursor-pointer"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-xs text-slate-400 mb-1">
                          <span>Contraste do Botão CTA: {adCtaContrast}% (Alvo: {targets.adContrast}%)</span>
                        </div>
                        <input
                          type="range"
                          min="10"
                          max="100"
                          value={adCtaContrast}
                          onChange={(e) => setAdCtaContrast(Number(e.target.value))}
                          className="w-full accent-cyan-400 cursor-pointer"
                        />
                      </div>
                    </div>

                    <button
                      onClick={handleAdDesignConfirm}
                      className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl cursor-pointer"
                    >
                      Publicar Peça Criativa
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="hidden sm:flex items-center gap-1.5 text-[11px] text-slate-500">
                <Keyboard className="w-3.5 h-3.5" />
                <span>Dica: use Espaço nos minigames de precisão</span>
              </span>
              <button
                onClick={() => {
                  sound.playClick();
                  onCancel();
                }}
                className="flex-1 sm:flex-none px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                Cancelar Pedido
              </button>
            </div>
          </div>
        )}

        {/* FASE 2: RELATÓRIO DO RESULTADO FINANCEIRO */}
        {phase === 'RESULT' && result && (
          <div className="space-y-5 animate-in fade-in duration-300">
            <div className="text-center">
              <div
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider mb-2 ${
                  result.band === 'excelente'
                    ? 'bg-emerald-950 text-emerald-400 border border-emerald-600/50'
                    : result.band === 'bom'
                    ? 'bg-blue-950 text-blue-400 border border-blue-600/50'
                    : 'bg-red-950 text-red-400 border border-red-600/50'
                }`}
              >
                <Award className="w-4 h-4" />
                <span>
                  Desempenho: {result.band.toUpperCase()} ({result.score}/100)
                </span>
              </div>

              <h3 className="text-xl font-extrabold text-white">
                {result.band === 'excelente'
                  ? 'Pedido Concluído com Excelência!'
                  : result.band === 'bom'
                  ? 'Pedido Entregue com Sucesso'
                  : 'Falha no Padrão de Qualidade'}
              </h3>
              <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">{result.feedbackMessage}</p>
            </div>

            <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-2.5 text-xs">
              <div className="flex justify-between text-slate-400">
                <span>Valor Base do Pedido:</span>
                <span className="font-mono-numbers text-white">R$ {order.budget.toFixed(2)}</span>
              </div>

              {result.tipAmount > 0 && (
                <div className="flex justify-between text-emerald-400 font-semibold">
                  <span>Gorjeta por Qualidade:</span>
                  <span className="font-mono-numbers">+R$ {result.tipAmount.toFixed(2)}</span>
                </div>
              )}

              {result.grossRevenue > order.budget + result.tipAmount && (
                <div className="flex justify-between text-sky-400 font-semibold">
                  <span>Bônus de Eficiência/ERP:</span>
                  <span className="font-mono-numbers">
                    +R$ {(result.grossRevenue - order.budget - result.tipAmount).toFixed(2)}
                  </span>
                </div>
              )}

              <div className="flex justify-between text-red-400">
                <span>Custo de Matérias-Primas:</span>
                <span className="font-mono-numbers">-R$ {result.suppliesCost.toFixed(2)}</span>
              </div>

              {result.wasteCost > 0 && (
                <div className="flex justify-between text-red-400">
                  <span>Desperdício por Falha:</span>
                  <span className="font-mono-numbers">-R$ {result.wasteCost.toFixed(2)}</span>
                </div>
              )}

              <div className="pt-2 border-t border-slate-800 flex justify-between font-bold text-sm">
                <span className="text-white flex items-center gap-1.5">
                  <Wallet className="w-4 h-4 text-emerald-400" />
                  Lucro Líquido Real:
                </span>
                <span
                  className={`font-mono-numbers ${
                    result.netProfit >= 0 ? 'text-emerald-400' : 'text-red-400'
                  }`}
                >
                  {result.netProfit >= 0 ? '+' : ''}R$ {result.netProfit.toFixed(2)}
                </span>
              </div>

              <div className="flex justify-between text-sky-400 pt-1">
                <span>Impacto na Reputação:</span>
                <span className="font-mono-numbers font-bold">
                  {result.reputationChange >= 0 ? `+${result.reputationChange}` : result.reputationChange} pts
                </span>
              </div>
            </div>

            <button
              onClick={() => onFinish(result)}
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-emerald-950/40 transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              <span>
                {hasMoreOrdersToday
                  ? 'Entregar Pedido e Continuar o Dia'
                  : 'Entregar Pedido ao Cliente e Encerrar o Dia'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
