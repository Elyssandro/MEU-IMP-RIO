/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { CustomerOrder, MinigameResult, EnterpriseId, MinigameBand } from '../types/game';
import { sound } from '../services/audio';
import {
  Scissors,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Zap,
  Flame,
  Camera,
  Wrench,
  Sparkles,
  Award,
  Wallet,
  TrendingUp,
  Clock,
  ArrowRight,
  Gauge,
  Sliders,
  Palette,
  Cpu,
  Shirt,
  Hammer,
  Gift,
  Megaphone,
  Check,
  RotateCcw,
  Play,
  Layers,
  Eye,
  Crosshair,
  Package,
} from 'lucide-react';

interface MinigameModalProps {
  order: CustomerOrder;
  qualityBonusMultiplier: number; // Ex: +15% de bônus de melhorias
  onFinish: (result: MinigameResult) => void;
  onCancel: () => void;
}

export const MinigameModal: React.FC<MinigameModalProps> = ({
  order,
  qualityBonusMultiplier,
  onFinish,
  onCancel,
}) => {
  // Fases do minigame: 'PLAYING' | 'RESULT'
  const [phase, setPhase] = useState<'PLAYING' | 'RESULT'>('PLAYING');
  const [result, setResult] = useState<MinigameResult | null>(null);

  // Seleção de Modo do Minigame (Modo 1 ou Modo 2 para cada segmento)
  const [activeMinigameMode, setActiveMinigameMode] = useState<1 | 2>(1);

  // --- Estados dos Minigames ---
  // 1. Gráfica - Modo 1: CMYK & Guilhotina
  const [guillotinePos, setGuillotinePos] = useState(0);
  const [guillotineDirection, setGuillotineDirection] = useState(1);
  const [cmykColor, setCmykColor] = useState({ c: 50, m: 50, y: 50 });
  const [targetCmyk] = useState({ c: 75, m: 25, y: 60 });
  const [minigameStep, setMinigameStep] = useState(1);
  const [step1Score, setStep1Score] = useState(0);

  // 1. Gráfica - Modo 2: Prensa Térmica DTF
  const [pressTemp, setPressTemp] = useState(140);
  const [isPressing, setIsPressing] = useState(false);
  const [pressTimer, setPressTimer] = useState(0);

  // 2. Assistência - Modo 1: Diagnóstico de Circuito & Solda
  const [selectedComponent, setSelectedComponent] = useState<number | null>(null);
  const [faultyComponentIndex] = useState(2);
  const [solderTimer, setSolderTimer] = useState(0);
  const [isSoldering, setIsSoldering] = useState(false);

  // 2. Assistência - Modo 2: Calibração Touchscreen nos 4 cantos
  const [touchCalibratedCorners, setTouchCalibratedCorners] = useState<number[]>([]);
  const [touchTargetIndex, setTouchTargetIndex] = useState(0);
  const [touchReactionScore, setTouchReactionScore] = useState<number[]>([]);

  // 3. Padaria - Modo 1: Ponto do Forno
  const [ovenTimer, setOvenTimer] = useState(0);
  const [isBaking, setIsBaking] = useState(true);

  // 3. Padaria - Modo 2: Decoração com Bico de Confeitar
  const [pipingPressure, setPipingPressure] = useState(50);
  const [pipingDirection, setPipingDirection] = useState(1);
  const [decoratedLayers, setDecoratedLayers] = useState<number[]>([]);

  // 4. Mecânica - Modo 1: Torque de Parafusos
  const [tightenedBolts, setTightenedBolts] = useState<number[]>([]);
  const [boltPressure, setBoltPressure] = useState(20);
  const [activeBolt, setActiveBolt] = useState(0);

  // 4. Mecânica - Modo 2: Sangria de Freios Hidráulicos
  const [brakePressure, setBrakePressure] = useState(1.2);
  const [airBubblesPurged, setAirBubblesPurged] = useState(0);

  // 5. Fotografia - Modo 1: Anel de Foco Óptico
  const [focusLevel, setFocusLevel] = useState(20);
  const [targetFocus] = useState(82);

  // 5. Fotografia - Modo 2: Balanço de Luz de Estúdio (Key vs Fill Light)
  const [keyLightPower, setKeyLightPower] = useState(60);
  const [fillLightPower, setFillLightPower] = useState(40);

  // 6. Roupas - Modo 1: Composição de Vitrine de Moda
  const [clothingTop, setClothingTop] = useState(0);
  const [clothingBottom, setClothingBottom] = useState(0);
  const [clothingAccessory, setClothingAccessory] = useState(0);

  // 6. Roupas - Modo 2: Vaporização Térmica de Tecido
  const [steamTimer, setSteamTimer] = useState(0);
  const [isSteaming, setIsSteaming] = useState(false);

  // 7. Marcenaria - Modo 1: Corte na Serra Esquadrejadeira
  const [sawAlignment, setSawAlignment] = useState(50);
  const [sawDirection, setSawDirection] = useState(1);

  // 7. Marcenaria - Modo 2: Encaixe Macho-Fêmea & Batida de Macete
  const [malletForce, setMalletForce] = useState(40);
  const [jointSeatedCount, setJointSeatedCount] = useState(0);

  // 8. Eletrônicos - Modo 1: Aplicação de Pasta Térmica
  const [thermalPasteAmount, setThermalPasteAmount] = useState(30);

  // 8. Eletrônicos - Modo 2: Roteamento de Cabos & Conexão de Barramentos
  const [connectedCables, setConnectedCables] = useState<number[]>([]);

  // 9. Brinquedos - Modo 1: Montagem de Engrenagens Mecânicas
  const [gear1Angle, setGear1Angle] = useState(35);
  const [gear2Angle, setGear2Angle] = useState(80);

  // 9. Brinquedos - Modo 2: Embalagem para Presente & Tensão do Laço
  const [ribbonTension, setRibbonTension] = useState(45);
  const [ribbonDirection, setRibbonDirection] = useState(1);

  // 10. Publicidade - Modo 1: Criação de Copy & Gatilho Viral
  const [selectedHeadline, setSelectedHeadline] = useState<number | null>(null);
  const [selectedBenefit, setSelectedBenefit] = useState<number | null>(null);
  const [selectedCta, setSelectedCta] = useState<number | null>(null);

  // 10. Publicidade - Modo 2: Contraste & Grid de Anúncio
  const [adGridSize, setAdGridSize] = useState(50);
  const [adCtaContrast, setAdCtaContrast] = useState(50);

  // Loop de Animação para Minigames de Tempo / Oscilação
  useEffect(() => {
    if (phase !== 'PLAYING') return;

    let animId: number;
    let lastTime = performance.now();

    const loop = (currentTime: number) => {
      const delta = (currentTime - lastTime) / 1000;
      lastTime = currentTime;

      // 1. Guilhotina / QC Móvel
      if (
        (order.enterpriseId === 'grafica' && activeMinigameMode === 1 && minigameStep === 2) ||
        (order.enterpriseId === 'marcenaria' && activeMinigameMode === 1) ||
        (order.enterpriseId === 'brinquedos' && activeMinigameMode === 2)
      ) {
        setGuillotinePos((prev) => {
          let next = prev + guillotineDirection * delta * 115;
          if (next >= 100) {
            next = 100;
            setGuillotineDirection(-1);
          } else if (next <= 0) {
            next = 0;
            setGuillotineDirection(1);
          }
          return next;
        });
      }

      // 2. Padaria: Forno assando
      if (order.enterpriseId === 'padaria' && activeMinigameMode === 1 && isBaking) {
        setOvenTimer((prev) => {
          if (prev >= 100) return 100;
          return prev + delta * 24;
        });
      }

      // 3. Assistência: Solda segura
      if (order.enterpriseId === 'assistencia' && activeMinigameMode === 1 && isSoldering) {
        setSolderTimer((prev) => prev + delta * 50);
      }

      // 4. Gráfica - Modo 2: Prensa Térmica
      if (order.enterpriseId === 'grafica' && activeMinigameMode === 2 && isPressing) {
        setPressTimer((prev) => prev + delta * 30);
      }

      // 5. Padaria - Modo 2: Bico de Confeitar
      if (order.enterpriseId === 'padaria' && activeMinigameMode === 2) {
        setPipingPressure((prev) => {
          let next = prev + pipingDirection * delta * 80;
          if (next >= 100) {
            next = 100;
            setPipingDirection(-1);
          } else if (next <= 0) {
            next = 0;
            setPipingDirection(1);
          }
          return next;
        });
      }

      // 6. Roupas - Modo 2: Vaporização
      if (order.enterpriseId === 'roupas' && activeMinigameMode === 2 && isSteaming) {
        setSteamTimer((prev) => prev + delta * 40);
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
    guillotineDirection,
    isBaking,
    isSoldering,
    isPressing,
    pipingDirection,
    isSteaming,
  ]);

  // Finalização e Cálculo de Desempenho
  const computeFinalResult = (rawScore: number) => {
    const boostedScore = Math.min(100, Math.round(rawScore + qualityBonusMultiplier));

    let band: MinigameBand = 'bom';
    let feedbackMessage = '';
    let wasteCost = 0;
    let tipAmount = 0;
    let reputationChange = 0;

    if (boostedScore >= 82) {
      band = 'excelente';
      tipAmount = Math.round(order.tipMax * (boostedScore / 100));
      reputationChange = order.repGainOnSuccess + 2;
      feedbackMessage =
        'Execução magistral! O cliente ficou fascinado com o acabamento de primeira linha e deixou uma generosa gorjeta.';
      sound.playStageUpgrade();
    } else if (boostedScore >= 55) {
      band = 'bom';
      tipAmount = Math.round(order.tipMax * 0.3);
      reputationChange = order.repGainOnSuccess;
      feedbackMessage =
        'Serviço bem executado dentro dos padrões esperados. O cliente aprovou a entrega com satisfação.';
      sound.playCoin();
    } else {
      band = 'ruim';
      wasteCost = Math.round(order.suppliesCost * 0.45);
      reputationChange = -order.repLossOnFailure;
      feedbackMessage =
        'Houve falhas na execução e desperdício de insumos. O cliente notou imperfeições e reclamou do resultado.';
      sound.playHammer();
    }

    const grossRevenue = order.budget + tipAmount;
    const netProfit = grossRevenue - order.suppliesCost - wasteCost;

    const res: MinigameResult = {
      score: boostedScore,
      band,
      grossRevenue,
      netProfit,
      tipAmount,
      suppliesCost: order.suppliesCost,
      wasteCost,
      reputationChange,
      feedbackMessage,
    };

    setResult(res);
    setPhase('RESULT');
  };

  // --- Handlers dos Minigames ---
  // 1. Gráfica Modo 1: CMYK & Guilhotina
  const handleGraficaStep1Confirm = () => {
    sound.playClick();
    const diffC = Math.abs(cmykColor.c - targetCmyk.c);
    const diffM = Math.abs(cmykColor.m - targetCmyk.m);
    const diffY = Math.abs(cmykColor.y - targetCmyk.y);
    const avgDiff = (diffC + diffM + diffY) / 3;
    const score1 = Math.max(0, Math.round(100 - avgDiff * 2));
    setStep1Score(score1);
    setMinigameStep(2);
  };

  const handleGraficaCut = () => {
    sound.playHammer();
    const distFromCenter = Math.abs(guillotinePos - 50);
    const cutScore = Math.max(0, Math.round(100 - distFromCenter * 2.8));
    const finalScore = Math.round(step1Score * 0.4 + cutScore * 0.6);
    computeFinalResult(finalScore);
  };

  // 1. Gráfica Modo 2: Prensa Térmica
  const handleGraficaPressFinish = () => {
    sound.playClean();
    setIsPressing(false);
    // Ideal: pressTemp entre 180 e 200, pressTimer entre 60 e 90
    const tempScore = Math.max(0, 100 - Math.abs(pressTemp - 190) * 2.5);
    const timeScore = Math.max(0, 100 - Math.abs(pressTimer - 75) * 2);
    const finalScore = Math.round(tempScore * 0.5 + timeScore * 0.5);
    computeFinalResult(finalScore);
  };

  // 2. Assistência Modo 1: Solda
  const handleAssistenciaFinish = () => {
    sound.playClick();
    if (selectedComponent !== faultyComponentIndex) {
      computeFinalResult(35);
      return;
    }
    const solderAccuracy = Math.max(0, 100 - Math.abs(solderTimer - 100) * 1.5);
    computeFinalResult(Math.round(solderAccuracy));
  };

  // 2. Assistência Modo 2: Calibração Touch
  const handleTouchCornerClick = (index: number) => {
    sound.playClick();
    const newCorners = [...touchCalibratedCorners, index];
    setTouchCalibratedCorners(newCorners);

    if (newCorners.length >= 4) {
      sound.playCoin();
      computeFinalResult(95);
    } else {
      setTouchTargetIndex(newCorners.length);
    }
  };

  // 3. Padaria Modo 1: Tirar do Forno
  const handlePadariaTakeOut = () => {
    sound.playClean();
    setIsBaking(false);
    let score = 0;
    if (ovenTimer < 60) {
      score = 40;
    } else if (ovenTimer > 92) {
      score = 30;
    } else {
      const dist = Math.abs(ovenTimer - 82);
      score = Math.max(0, Math.round(100 - dist * 4));
    }
    computeFinalResult(score);
  };

  // 3. Padaria Modo 2: Decoração de Bolos (Piping)
  const handlePipingAction = () => {
    sound.playClean();
    const dist = Math.abs(pipingPressure - 50);
    const accuracy = Math.max(0, 100 - dist * 2.5);
    const nextLayers = [...decoratedLayers, accuracy];
    setDecoratedLayers(nextLayers);

    if (nextLayers.length >= 3) {
      const avg = Math.round(nextLayers.reduce((a, b) => a + b, 0) / 3);
      computeFinalResult(avg);
    }
  };

  // 4. Mecânica Modo 1: Torque de Parafusos
  const handleTightenBolt = () => {
    sound.playHammer();
    const pressureScore = Math.max(0, 100 - Math.abs(boltPressure - 80) * 2);
    const nextBolts = [...tightenedBolts, pressureScore];
    setTightenedBolts(nextBolts);

    if (nextBolts.length >= 4) {
      const avg = Math.round(nextBolts.reduce((a, b) => a + b, 0) / 4);
      computeFinalResult(avg);
    } else {
      setActiveBolt(activeBolt + 1);
      setBoltPressure(20);
    }
  };

  // 4. Mecânica Modo 2: Sangria de Freios
  const handleBrakePump = () => {
    sound.playClick();
    setBrakePressure((prev) => Math.min(3.5, Number((prev + 0.4).toFixed(1))));
  };

  const handleBrakePurge = () => {
    sound.playClean();
    // Ideal: pressão entre 2.2 e 2.8 bar
    const accuracy = Math.max(0, 100 - Math.abs(brakePressure - 2.5) * 50);
    const purged = airBubblesPurged + 1;
    setAirBubblesPurged(purged);

    if (purged >= 3) {
      computeFinalResult(Math.round(accuracy));
    } else {
      setBrakePressure(1.0);
    }
  };

  // 5. Fotografia Modo 1: Anel de Foco
  const handlePhotoSnap = () => {
    sound.playClean();
    const dist = Math.abs(focusLevel - targetFocus);
    const score = Math.max(0, Math.round(100 - dist * 2.5));
    computeFinalResult(score);
  };

  // 5. Fotografia Modo 2: Iluminação de Estúdio
  const handleStudioLightSnap = () => {
    sound.playClean();
    // Razão clássica ideal: Key Light ~75%, Fill Light ~35% (proporção 2:1 a 3:1)
    const keyDiff = Math.abs(keyLightPower - 75);
    const fillDiff = Math.abs(fillLightPower - 35);
    const score = Math.max(0, Math.round(100 - (keyDiff + fillDiff) * 1.5));
    computeFinalResult(score);
  };

  // 6. Roupas Modo 1: Composição de Vitrine
  const handleFashionLookConfirm = () => {
    sound.playCoin();
    // Look coordenado: combinações harmônicas de tons e estilos
    let score = 70;
    if (clothingTop === clothingBottom) score += 15;
    if (clothingAccessory === clothingTop) score += 15;
    computeFinalResult(score);
  };

  // 6. Roupas Modo 2: Vaporização Térmica
  const handleSteamingFinish = () => {
    sound.playClean();
    setIsSteaming(false);
    // Ideal: steamTimer entre 65 e 85
    let score = 0;
    if (steamTimer < 45) {
      score = 45; // Tecido amarrotado
    } else if (steamTimer > 95) {
      score = 35; // Danificou o tecido
    } else {
      const dist = Math.abs(steamTimer - 75);
      score = Math.max(0, Math.round(100 - dist * 3));
    }
    computeFinalResult(score);
  };

  // 7. Marcenaria Modo 1: Corte na Serra
  const handleWoodCutAction = () => {
    sound.playHammer();
    const dist = Math.abs(guillotinePos - 50);
    const score = Math.max(0, Math.round(100 - dist * 2.6));
    computeFinalResult(score);
  };

  // 7. Marcenaria Modo 2: Encaixe Macho-Fêmea
  const handleMalletTap = () => {
    sound.playHammer();
    // Força ideal: 75 N
    const accuracy = Math.max(0, 100 - Math.abs(malletForce - 75) * 2.2);
    const nextCount = jointSeatedCount + 1;
    setJointSeatedCount(nextCount);

    if (nextCount >= 3) {
      computeFinalResult(Math.round(accuracy));
    } else {
      setMalletForce(35);
    }
  };

  // 8. Eletrônicos Modo 1: Pasta Térmica
  const handleThermalPasteConfirm = () => {
    sound.playClean();
    // Quantidade ideal de pasta: 75 a 85
    const dist = Math.abs(thermalPasteAmount - 80);
    const score = Math.max(0, Math.round(100 - dist * 3));
    computeFinalResult(score);
  };

  // 8. Eletrônicos Modo 2: Cable Management
  const handleConnectCable = (cableIdx: number) => {
    sound.playClick();
    const updated = [...connectedCables, cableIdx];
    setConnectedCables(updated);

    if (updated.length >= 3) {
      sound.playCoin();
      computeFinalResult(96);
    }
  };

  // 9. Brinquedos Modo 1: Engrenagens
  const handleGearsAlign = () => {
    sound.playClean();
    // Alvo: gear1Angle em 60 e gear2Angle em 60
    const diff1 = Math.abs(gear1Angle - 60);
    const diff2 = Math.abs(gear2Angle - 60);
    const score = Math.max(0, Math.round(100 - (diff1 + diff2) * 1.8));
    computeFinalResult(score);
  };

  // 9. Brinquedos Modo 2: Embalagem & Laço
  const handleRibbonTie = () => {
    sound.playClean();
    const dist = Math.abs(guillotinePos - 50);
    const score = Math.max(0, Math.round(100 - dist * 2.6));
    computeFinalResult(score);
  };

  // 10. Publicidade Modo 1: Copywriting
  const handleCopywritingConfirm = () => {
    sound.playCoin();
    if (selectedHeadline === null || selectedBenefit === null || selectedCta === null) return;
    // O melhor combo é Headline 1 (Curiosidade), Benefício 2 (Prova Social) e CTA 0 (Urgência)
    let score = 65;
    if (selectedHeadline === 1) score += 15;
    if (selectedBenefit === 2) score += 10;
    if (selectedCta === 0) score += 10;
    computeFinalResult(score);
  };

  // 10. Publicidade Modo 2: Grid & CTA Contrast
  const handleAdDesignConfirm = () => {
    sound.playClean();
    // Grid ideal: 70%, Contraste: 85%
    const distGrid = Math.abs(adGridSize - 70);
    const distContrast = Math.abs(adCtaContrast - 85);
    const score = Math.max(0, Math.round(100 - (distGrid + distContrast) * 1.6));
    computeFinalResult(score);
  };

  // Rótulos dos Modos por Negócio
  const getMinigameModesTitles = (entId: EnterpriseId): { mode1: string; mode2: string } => {
    switch (entId) {
      case 'grafica':
        return {
          mode1: '1. Calibração CMYK & Guilhotina',
          mode2: '2. Prensa Térmica & DTF',
        };
      case 'assistencia':
        return {
          mode1: '1. Diagnóstico & Micro-Solda',
          mode2: '2. Calibração de Touchscreen',
        };
      case 'padaria':
        return {
          mode1: '1. Ponto Dourado do Forno',
          mode2: '2. Confeitaria & Bico de Confeitar',
        };
      case 'oficina':
        return {
          mode1: '1. Torqueamento de Cabeçote',
          mode2: '2. Sangria de Freios Hidráulicos',
        };
      case 'estudio':
        return {
          mode1: '1. Foco Óptico & Disparo',
          mode2: '2. Iluminação & Flash Ratio',
        };
      case 'roupas':
        return {
          mode1: '1. Composição de Look & Vitrine',
          mode2: '2. Vaporização de Tecidos Finos',
        };
      case 'marcenaria':
        return {
          mode1: '1. Corte na Serra de Precisão',
          mode2: '2. Encaixe Macho-Fêmea & Macete',
        };
      case 'eletronicos':
        return {
          mode1: '1. Dosagem de Pasta Térmica',
          mode2: '2. Roteamento de Cabos & Benchmark',
        };
      case 'brinquedos':
        return {
          mode1: '1. Montagem de Engrenagens',
          mode2: '2. Embalagem de Presente & Laço',
        };
      case 'publicidade':
        return {
          mode1: '1. Redação de Copy Viral',
          mode2: '2. Grid & Contraste do Botão CTA',
        };
      default:
        return {
          mode1: '1. Controle de Qualidade',
          mode2: '2. Inspeção de Acabamento',
        };
    }
  };

  const modeTitles = getMinigameModesTitles(order.enterpriseId);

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
            {/* Seletor de Opções de Minigame (Modo 1 vs Modo 2) */}
            <div className="space-y-2">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                Escolha a Técnica de Produção:
              </span>
              <div className="grid grid-cols-2 gap-2 bg-slate-950 p-1.5 rounded-xl border border-slate-800">
                <button
                  onClick={() => {
                    sound.playClick();
                    setActiveMinigameMode(1);
                  }}
                  className={`py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer text-center ${
                    activeMinigameMode === 1
                      ? 'bg-sky-600 text-white shadow-md'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                  }`}
                >
                  {modeTitles.mode1}
                </button>

                <button
                  onClick={() => {
                    sound.playClick();
                    setActiveMinigameMode(2);
                  }}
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

            <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 text-xs text-slate-300 flex items-center justify-between">
              <span>
                Exigência do Cliente: <strong className="text-amber-300">{order.tolerance}</strong>
              </span>
              <span className="text-sky-300 font-mono-numbers">
                Bônus de Equipamento: +{qualityBonusMultiplier}%
              </span>
            </div>

            {/* ========================================================
                1. GRÁFICA E PERSONALIZADOS
               ======================================================== */}
            {order.enterpriseId === 'grafica' && (
              <div className="space-y-5">
                {activeMinigameMode === 1 ? (
                  minigameStep === 1 ? (
                    <div className="space-y-4">
                      <span className="text-xs font-bold text-sky-400 uppercase tracking-wider block">
                        Passo 1/2: Calibração de Cores CMYK
                      </span>
                      <p className="text-xs text-slate-400">
                        Ajuste os canais Ciano, Magenta e Amarelo para aproximar a cor da prova de impressão do cliente:
                      </p>

                      <div className="flex items-center gap-4 p-4 bg-slate-950 rounded-xl border border-slate-800">
                        <div className="text-center flex-1">
                          <span className="text-[11px] text-slate-400 block mb-1">Cor Alvo</span>
                          <div
                            className="w-full h-16 rounded-lg border border-slate-700 shadow-inner"
                            style={{
                              backgroundColor: `rgb(${Math.round(255 * (1 - targetCmyk.c / 100))}, ${Math.round(255 * (1 - targetCmyk.m / 100))}, ${Math.round(255 * (1 - targetCmyk.y / 100))})`,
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
                        Pressione <strong>"Cortar na Marca!"</strong> quando a lâmina estiver alinhada com a zona verde de sangria:
                      </p>

                      <div className="relative w-full h-16 bg-slate-950 rounded-xl border border-slate-800 overflow-hidden">
                        <div className="absolute top-0 bottom-0 left-[42%] w-[16%] bg-emerald-500/30 border-x border-emerald-400" />
                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-[10px] font-bold text-emerald-400 pointer-events-none">
                          MARCA DE CORTE
                        </div>

                        <div
                          className="absolute top-0 bottom-0 w-1 bg-red-500 shadow-md shadow-red-500 transition-none"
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
                  /* Modo 2: Prensa Térmica DTF */
                  <div className="space-y-4">
                    <span className="text-xs font-bold text-amber-400 uppercase tracking-wider block">
                      Transferência Térmica DTF em Tecido
                    </span>
                    <p className="text-xs text-slate-400">
                      Ajuste a temperatura para 190°C e segure a alavanca da prensa térmica pelo tempo ideal de cura:
                    </p>

                    <div className="space-y-2">
                      <div className="flex justify-between text-xs text-slate-400">
                        <span>Temperatura da Prensa:</span>
                        <span className="font-mono-numbers text-amber-400 font-bold">{pressTemp}°C (Alvo: 190°C)</span>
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
                        <span>Tempo de Pressão:</span>
                        <span className="font-mono-numbers text-emerald-400 font-bold">{Math.round(pressTimer)}s</span>
                      </div>
                      <div className="w-full h-3 bg-slate-950 rounded-full overflow-hidden border border-slate-800">
                        <div
                          className="h-full bg-gradient-to-r from-amber-500 to-emerald-400"
                          style={{ width: `${Math.min(100, (pressTimer / 100) * 100)}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex gap-3">
                      <button
                        onMouseDown={() => setIsPressing(true)}
                        onMouseUp={() => setIsPressing(false)}
                        onTouchStart={() => setIsPressing(true)}
                        onTouchEnd={() => setIsPressing(false)}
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

            {/* ========================================================
                2. ASSISTÊNCIA TÉCNICA
               ======================================================== */}
            {order.enterpriseId === 'assistencia' && (
              <div className="space-y-4">
                {activeMinigameMode === 1 ? (
                  <div className="space-y-4">
                    <span className="text-xs font-bold text-sky-400 uppercase tracking-wider block">
                      Diagnóstico na Placa & Micro-Soldagem
                    </span>
                    <p className="text-xs text-slate-400">
                      Clique no componente em curto (0.2V) e segure o ferro de solda por 2 segundos:
                    </p>

                    <div className="grid grid-cols-4 gap-3 p-4 bg-slate-950 rounded-xl border border-slate-800">
                      {[0, 1, 2, 3].map((idx) => {
                        const isDefective = idx === faultyComponentIndex;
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
                                ? 'bg-blue-900/60 border-blue-400 ring-2 ring-blue-400'
                                : 'bg-slate-900 border-slate-800 hover:border-slate-700'
                            }`}
                          >
                            <span className="text-[11px] font-bold text-slate-300 block mb-1">Chip #{idx + 1}</span>
                            <span
                              className={`text-[10px] font-mono-numbers ${isChosen ? 'text-blue-300' : 'text-slate-500'}`}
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
                            {Math.round(solderTimer)}°C
                          </span>
                        </div>

                        <div className="w-full h-3 bg-slate-950 rounded-full overflow-hidden border border-slate-800">
                          <div
                            className="h-full bg-amber-500 transition-all duration-75"
                            style={{ width: `${Math.min(100, (solderTimer / 120) * 100)}%` }}
                          />
                        </div>

                        <div className="flex gap-3">
                          <button
                            onMouseDown={() => setIsSoldering(true)}
                            onMouseUp={() => setIsSoldering(false)}
                            onTouchStart={() => setIsSoldering(true)}
                            onTouchEnd={() => setIsSoldering(false)}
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
                  /* Modo 2: Calibração Touch */
                  <div className="space-y-4">
                    <span className="text-xs font-bold text-sky-400 uppercase tracking-wider block">
                      Substituição de Tela & Calibração Touchscreen
                    </span>
                    <p className="text-xs text-slate-400">
                      Toque nos 4 sensores destacados na tela para testar a resposta do digitalizador:
                    </p>

                    <div className="relative w-full h-44 bg-slate-950 rounded-2xl border-2 border-slate-700 p-3 flex flex-col justify-between">
                      <div className="flex justify-between">
                        <button
                          onClick={() => handleTouchCornerClick(0)}
                          disabled={touchCalibratedCorners.includes(0)}
                          className={`w-10 h-10 rounded-xl border flex items-center justify-center font-bold text-xs transition-all cursor-pointer ${
                            touchCalibratedCorners.includes(0)
                              ? 'bg-emerald-950 border-emerald-500 text-emerald-400'
                              : touchTargetIndex === 0
                              ? 'bg-sky-500 border-white text-white animate-bounce'
                              : 'bg-slate-900 border-slate-800 text-slate-600'
                          }`}
                        >
                          {touchCalibratedCorners.includes(0) ? <Check className="w-5 h-5" /> : '1'}
                        </button>

                        <button
                          onClick={() => handleTouchCornerClick(1)}
                          disabled={touchCalibratedCorners.includes(1)}
                          className={`w-10 h-10 rounded-xl border flex items-center justify-center font-bold text-xs transition-all cursor-pointer ${
                            touchCalibratedCorners.includes(1)
                              ? 'bg-emerald-950 border-emerald-500 text-emerald-400'
                              : touchTargetIndex === 1
                              ? 'bg-sky-500 border-white text-white animate-bounce'
                              : 'bg-slate-900 border-slate-800 text-slate-600'
                          }`}
                        >
                          {touchCalibratedCorners.includes(1) ? <Check className="w-5 h-5" /> : '2'}
                        </button>
                      </div>

                      <div className="text-center text-xs text-slate-500 font-mono-numbers">
                        Calibrados: {touchCalibratedCorners.length}/4 cantos
                      </div>

                      <div className="flex justify-between">
                        <button
                          onClick={() => handleTouchCornerClick(2)}
                          disabled={touchCalibratedCorners.includes(2)}
                          className={`w-10 h-10 rounded-xl border flex items-center justify-center font-bold text-xs transition-all cursor-pointer ${
                            touchCalibratedCorners.includes(2)
                              ? 'bg-emerald-950 border-emerald-500 text-emerald-400'
                              : touchTargetIndex === 2
                              ? 'bg-sky-500 border-white text-white animate-bounce'
                              : 'bg-slate-900 border-slate-800 text-slate-600'
                          }`}
                        >
                          {touchCalibratedCorners.includes(2) ? <Check className="w-5 h-5" /> : '3'}
                        </button>

                        <button
                          onClick={() => handleTouchCornerClick(3)}
                          disabled={touchCalibratedCorners.includes(3)}
                          className={`w-10 h-10 rounded-xl border flex items-center justify-center font-bold text-xs transition-all cursor-pointer ${
                            touchCalibratedCorners.includes(3)
                              ? 'bg-emerald-950 border-emerald-500 text-emerald-400'
                              : touchTargetIndex === 3
                              ? 'bg-sky-500 border-white text-white animate-bounce'
                              : 'bg-slate-900 border-slate-800 text-slate-600'
                          }`}
                        >
                          {touchCalibratedCorners.includes(3) ? <Check className="w-5 h-5" /> : '4'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ========================================================
                3. PADARIA E CONFEITARIA
               ======================================================== */}
            {order.enterpriseId === 'padaria' && (
              <div className="space-y-4">
                {activeMinigameMode === 1 ? (
                  <div className="space-y-4">
                    <span className="text-xs font-bold text-amber-400 uppercase tracking-wider block">
                      Ponto do Forno & Crosta Dourada
                    </span>
                    <p className="text-xs text-slate-400">
                      O lote está assando no forno. Pressione <strong>"Tirar do Forno!"</strong> exatamente na faixa dourada ideal antes que queime:
                    </p>

                    <div className="relative w-full h-12 bg-slate-950 rounded-xl border border-slate-800 overflow-hidden">
                      <div className="absolute top-0 bottom-0 left-[75%] w-[13%] bg-amber-500/30 border-x border-amber-400" />
                      <div className="absolute top-1/2 left-[81%] -translate-x-1/2 -translate-y-1/2 text-[9px] font-bold text-amber-400 pointer-events-none">
                        DOURADO
                      </div>

                      <div
                        className="h-full bg-gradient-to-r from-amber-600 to-yellow-400 transition-none"
                        style={{ width: `${ovenTimer}%` }}
                      />
                    </div>

                    <div className="text-center text-xs text-slate-400 font-mono-numbers">
                      Tempo no Forno: {Math.round(ovenTimer)}% ({ovenTimer < 60 ? 'Cru' : ovenTimer < 90 ? 'Assando Bem' : 'Risco de Queimar!'})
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
                  /* Modo 2: Piping de Confeitaria */
                  <div className="space-y-4">
                    <span className="text-xs font-bold text-pink-400 uppercase tracking-wider block">
                      Decoração de Bolos com Bico de Confeitar ({decoratedLayers.length}/3 camadas)
                    </span>
                    <p className="text-xs text-slate-400">
                      Pressione <strong>"Aplicar Cobertura"</strong> quando a pressão do bico estiver na faixa verde central:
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

            {/* ========================================================
                4. OFICINA MECÂNICA
               ======================================================== */}
            {order.enterpriseId === 'oficina' && (
              <div className="space-y-4">
                {activeMinigameMode === 1 ? (
                  <div className="space-y-4">
                    <span className="text-xs font-bold text-red-400 uppercase tracking-wider block">
                      Aperto de Parafusos com Torquímetro ({activeBolt + 1}/4)
                    </span>
                    <p className="text-xs text-slate-400">
                      Ajuste a pressão do torquímetro para atingir a zona de 80 N·m e aperte o parafuso:
                    </p>

                    <div className="space-y-2">
                      <div className="flex justify-between text-xs text-slate-400">
                        <span>Torque:</span>
                        <span className="font-mono-numbers text-white font-bold">{boltPressure} N·m (Alvo: 80 N·m)</span>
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
                  /* Modo 2: Sangria de Freios */
                  <div className="space-y-4">
                    <span className="text-xs font-bold text-red-400 uppercase tracking-wider block">
                      Sangria & Pressurização de Freios Hidráulicos ({airBubblesPurged}/3 ciclos)
                    </span>
                    <p className="text-xs text-slate-400">
                      Bombeie o pedal para atingir entre 2.2 e 2.8 bar e clique em <strong>"Expelir Ar"</strong>:
                    </p>

                    <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 text-center space-y-2">
                      <span className="text-slate-400 text-xs block">Pressão no Manômetro</span>
                      <span className="text-2xl font-bold font-mono-numbers text-red-400">
                        {brakePressure.toFixed(1)} BAR
                      </span>
                      <span className="text-[11px] text-slate-500 block">
                        Faixa de Sangria Segura: 2.2 a 2.8 bar
                      </span>
                    </div>

                    <div className="flex gap-3">
                      <button
                        onClick={handleBrakePump}
                        className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs rounded-xl cursor-pointer"
                      >
                        Bombear Pedal (+0.4 bar)
                      </button>

                      <button
                        onClick={handleBrakePurge}
                        className="flex-1 py-3 bg-red-600 hover:bg-red-500 text-white font-bold text-xs rounded-xl cursor-pointer"
                      >
                        Expelir Bolhas de Ar
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ========================================================
                5. ESTÚDIO FOTOGRÁFICO
               ======================================================== */}
            {order.enterpriseId === 'estudio' && (
              <div className="space-y-4">
                {activeMinigameMode === 1 ? (
                  <div className="space-y-4">
                    <span className="text-xs font-bold text-teal-400 uppercase tracking-wider block">
                      Ajuste de Foco & Enquadramento Óptico
                    </span>
                    <p className="text-xs text-slate-400">
                      Gire o anel de foco até a imagem atingir a nitidez perfeita e dispare o obturador:
                    </p>

                    <div className="relative w-full h-28 bg-slate-950 rounded-xl border border-slate-800 flex items-center justify-center overflow-hidden">
                      <div
                        className="text-white font-extrabold text-lg tracking-wider transition-all"
                        style={{ filter: `blur(${Math.abs(focusLevel - targetFocus) * 0.15}px)` }}
                      >
                        RETRATO CORPORATIVO FINE ART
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
                  /* Modo 2: Balanço de Luz de Estúdio */
                  <div className="space-y-4">
                    <span className="text-xs font-bold text-teal-400 uppercase tracking-wider block">
                      Iluminação & Balanço de Flash de Estúdio
                    </span>
                    <p className="text-xs text-slate-400">
                      Equilibre a Luz Principal (Key Light ~75%) com a Luz de Preenchimento (Fill Light ~35%):
                    </p>

                    <div className="space-y-3">
                      <div>
                        <div className="flex justify-between text-xs text-slate-400 mb-1">
                          <span>Luz Principal (Key Light): {keyLightPower}%</span>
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
                          <span>Luz de Preenchimento (Fill Light): {fillLightPower}%</span>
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

            {/* ========================================================
                6. LOJA DE ROUPAS
               ======================================================== */}
            {order.enterpriseId === 'roupas' && (
              <div className="space-y-4">
                {activeMinigameMode === 1 ? (
                  <div className="space-y-4">
                    <span className="text-xs font-bold text-indigo-400 uppercase tracking-wider block">
                      Composição de Vitrine & Combinação de Look
                    </span>
                    <p className="text-xs text-slate-400">
                      Selecione as peças para harmonizar a paleta visual e compor o manequim de destaque:
                    </p>

                    <div className="grid grid-cols-3 gap-3">
                      <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-2">
                        <span className="text-[11px] text-slate-400 block font-semibold">Peça Superior</span>
                        {['Blazer Alfaiataria', 'Camisa Linho', 'Jaqueta Streetwear'].map((label, idx) => (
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
                        {['Lenço de Seda', 'Cinto Couro', 'Boné Casual'].map((label, idx) => (
                          <button
                            key={idx}
                            onClick={() => {
                              sound.playClick();
                              setClothingAccessory(idx);
                            }}
                            className={`w-full p-2 text-xs rounded-lg text-left transition-all cursor-pointer ${
                              clothingAccessory === idx
                                ? 'bg-indigo-600 text-white font-bold'
                                : 'bg-slate-900 text-slate-400'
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
                  /* Modo 2: Vaporização Térmica */
                  <div className="space-y-4">
                    <span className="text-xs font-bold text-indigo-400 uppercase tracking-wider block">
                      Vaporização Térmica & Vinco Perfeito
                    </span>
                    <p className="text-xs text-slate-400">
                      Segure o vaporizador para remover todos os vincos da peça sem queimar a fibra têxtil:
                    </p>

                    <div className="space-y-2">
                      <div className="flex justify-between text-xs text-slate-400">
                        <span>Grau de Passadoria:</span>
                        <span className="font-mono-numbers text-indigo-400 font-bold">{Math.round(steamTimer)}%</span>
                      </div>
                      <div className="w-full h-4 bg-slate-950 rounded-full overflow-hidden border border-slate-800 p-0.5">
                        <div
                          className="h-full bg-gradient-to-r from-blue-500 to-indigo-400 rounded-full"
                          style={{ width: `${Math.min(100, steamTimer)}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex gap-3">
                      <button
                        onMouseDown={() => setIsSteaming(true)}
                        onMouseUp={() => setIsSteaming(false)}
                        onTouchStart={() => setIsSteaming(true)}
                        onTouchEnd={() => setIsSteaming(false)}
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

            {/* ========================================================
                7. MARCENARIA FINA
               ======================================================== */}
            {order.enterpriseId === 'marcenaria' && (
              <div className="space-y-4">
                {activeMinigameMode === 1 ? (
                  <div className="space-y-4">
                    <span className="text-xs font-bold text-amber-500 uppercase tracking-wider block">
                      Corte na Serra Esquadrejadeira de Precisão
                    </span>
                    <p className="text-xs text-slate-400">
                      Pressione <strong>"Avançar Serra"</strong> no instante exato do alinhamento da guia milimétrica:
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
                  /* Modo 2: Encaixe & Macete */
                  <div className="space-y-4">
                    <span className="text-xs font-bold text-amber-500 uppercase tracking-wider block">
                      Encaixe Macho-Fêmea com Macete de Borracha ({jointSeatedCount}/3 junções)
                    </span>
                    <p className="text-xs text-slate-400">
                      Calibre a força do impacto para 75 N·m e assente o encaixe de espiga na junta:
                    </p>

                    <div className="space-y-2">
                      <div className="flex justify-between text-xs text-slate-400">
                        <span>Impacto do Macete:</span>
                        <span className="font-mono-numbers text-amber-400 font-bold">{malletForce} N (Alvo: 75 N)</span>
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
                      Bater Macete na Junta #{jointSeatedCount + 1}
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* ========================================================
                8. LOJA DE ELETRÔNICOS
               ======================================================== */}
            {order.enterpriseId === 'eletronicos' && (
              <div className="space-y-4">
                {activeMinigameMode === 1 ? (
                  <div className="space-y-4">
                    <span className="text-xs font-bold text-blue-400 uppercase tracking-wider block">
                      Montagem de PC & Aplicação de Pasta Térmica
                    </span>
                    <p className="text-xs text-slate-400">
                      Aplique a quantidade ideal de pasta térmica (80 mg) no centro do processador:
                    </p>

                    <div className="space-y-2">
                      <div className="flex justify-between text-xs text-slate-400">
                        <span>Dose da Pasta:</span>
                        <span className="font-mono-numbers text-blue-400 font-bold">
                          {thermalPasteAmount} mg (Alvo: 80 mg)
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

                    <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 text-center">
                      <div
                        className="mx-auto rounded-full bg-slate-400 transition-all shadow-inner"
                        style={{
                          width: `${thermalPasteAmount * 0.7}px`,
                          height: `${thermalPasteAmount * 0.7}px`,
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
                  /* Modo 2: Cable Management & Benchmark */
                  <div className="space-y-4">
                    <span className="text-xs font-bold text-blue-400 uppercase tracking-wider block">
                      Roteamento de Cabos & Teste de Benchmark
                    </span>
                    <p className="text-xs text-slate-400">
                      Conecte os três barramentos de alimentação para energizar o sistema:
                    </p>

                    <div className="grid grid-cols-3 gap-3">
                      {['Cabo 24-Pin Placa-Mãe', 'Cabo 8-Pin CPU', 'Cabo PCIe 12V GPU'].map((label, idx) => (
                        <button
                          key={idx}
                          onClick={() => handleConnectCable(idx)}
                          disabled={connectedCables.includes(idx)}
                          className={`p-3 rounded-xl border text-center transition-all cursor-pointer ${
                            connectedCables.includes(idx)
                              ? 'bg-emerald-950 border-emerald-500 text-emerald-400'
                              : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
                          }`}
                        >
                          <span className="block text-xs font-bold mb-1">{label}</span>
                          <span className="text-[10px]">
                            {connectedCables.includes(idx) ? 'Conectado!' : 'Conectar'}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ========================================================
                9. LOJA DE BRINQUEDOS
               ======================================================== */}
            {order.enterpriseId === 'brinquedos' && (
              <div className="space-y-4">
                {activeMinigameMode === 1 ? (
                  <div className="space-y-4">
                    <span className="text-xs font-bold text-purple-400 uppercase tracking-wider block">
                      Montagem & Engrenagens de Brinquedo Educativo
                    </span>
                    <p className="text-xs text-slate-400">
                      Gire as duas engrenagens até que ambas alcancem o ângulo de encaixe de 60°:
                    </p>

                    <div className="space-y-3">
                      <div>
                        <div className="flex justify-between text-xs text-slate-400 mb-1">
                          <span>Engrenagem A (Dentes Retos): {gear1Angle}°</span>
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
                          <span>Engrenagem B (Motriz): {gear2Angle}°</span>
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
                  /* Modo 2: Embalagem de Presente & Laço */
                  <div className="space-y-4">
                    <span className="text-xs font-bold text-purple-400 uppercase tracking-wider block">
                      Embalagem Criativa para Presente & Laço Duplo
                    </span>
                    <p className="text-xs text-slate-400">
                      Pressione <strong>"Puxar Laço de Fita"</strong> quando o medidor estiver na faixa verde central:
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

            {/* ========================================================
                10. AGÊNCIA DE PUBLICIDADE
               ======================================================== */}
            {order.enterpriseId === 'publicidade' && (
              <div className="space-y-4">
                {activeMinigameMode === 1 ? (
                  <div className="space-y-4">
                    <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider block">
                      Criação de Copywriting & Gancho Viral
                    </span>
                    <p className="text-xs text-slate-400">
                      Escolha a combinação de Título, Prova de Valor e Chamada de Ação (CTA) para maximizar o CTR:
                    </p>

                    <div className="space-y-3 text-xs">
                      <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-1.5">
                        <span className="font-semibold text-slate-400">1. Gancho de Abertura (Headline)</span>
                        {['Descubra o Segredo do Sucesso...', 'O Método Comprovado para Escalar...', 'Cansado de Perder Tempo?'].map(
                          (text, idx) => (
                            <button
                              key={idx}
                              onClick={() => {
                                sound.playClick();
                                setSelectedHeadline(idx);
                              }}
                              className={`w-full p-2 rounded-lg text-left transition-all cursor-pointer ${
                                selectedHeadline === idx
                                  ? 'bg-emerald-600 text-white font-bold'
                                  : 'bg-slate-900 text-slate-300'
                              }`}
                            >
                              {text}
                            </button>
                          )
                        )}
                      </div>

                      <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-1.5">
                        <span className="font-semibold text-slate-400">2. Prova de Valor & Benefício</span>
                        {['+300 empresas satisfeitas', 'Garantia de 30 dias incondicional', 'Entrega expressa em 24 horas'].map(
                          (text, idx) => (
                            <button
                              key={idx}
                              onClick={() => {
                                sound.playClick();
                                setSelectedBenefit(idx);
                              }}
                              className={`w-full p-2 rounded-lg text-left transition-all cursor-pointer ${
                                selectedBenefit === idx
                                  ? 'bg-emerald-600 text-white font-bold'
                                  : 'bg-slate-900 text-slate-300'
                              }`}
                            >
                              {text}
                            </button>
                          )
                        )}
                      </div>

                      <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-1.5">
                        <span className="font-semibold text-slate-400">3. Botão de Chamada (CTA)</span>
                        {['Quero Começar Agora!', 'Saiba Mais Detalhes', 'Fale com Especialista'].map((text, idx) => (
                          <button
                            key={idx}
                            onClick={() => {
                              sound.playClick();
                              setSelectedCta(idx);
                            }}
                            className={`w-full p-2 rounded-lg text-left transition-all cursor-pointer ${
                              selectedCta === idx
                                ? 'bg-emerald-600 text-white font-bold'
                                : 'bg-slate-900 text-slate-300'
                            }`}
                          >
                            {text}
                          </button>
                        ))}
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
                  /* Modo 2: Grid & Contraste do Botão CTA */
                  <div className="space-y-4">
                    <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider block">
                      Design de Grid & Contraste do Botão de Conversão
                    </span>
                    <p className="text-xs text-slate-400">
                      Ajuste a densidade do grid e o contraste de cores do botão de ação para máxima legibilidade:
                    </p>

                    <div className="space-y-3">
                      <div>
                        <div className="flex justify-between text-xs text-slate-400 mb-1">
                          <span>Espaçamento do Grid: {adGridSize}%</span>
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
                          <span>Contraste do Botão CTA: {adCtaContrast}%</span>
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

            <button
              onClick={() => {
                sound.playClick();
                onCancel();
              }}
              className="w-full py-2 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              Cancelar Pedido e Voltar
            </button>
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

            {/* Extrato Financeiro Detalhado */}
            <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-2.5 text-xs">
              <div className="flex justify-between text-slate-400">
                <span>Valor Base do Pedido:</span>
                <span className="font-mono-numbers text-white">R$ {order.budget.toFixed(2)}</span>
              </div>

              {result.tipAmount > 0 && (
                <div className="flex justify-between text-emerald-400 font-semibold">
                  <span>Gorjeta por Excelência:</span>
                  <span className="font-mono-numbers">+R$ {result.tipAmount.toFixed(2)}</span>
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
              <span>Entregar Pedido ao Cliente e Encerrar o Dia</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
