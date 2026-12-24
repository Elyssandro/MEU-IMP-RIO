/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  ArrowUpCircle,
  Building2,
  CheckCircle2,
  Compass,
  Handshake,
  Lock,
  MapPin,
  Network,
  Palette,
  SlidersHorizontal,
} from 'lucide-react';
import {
  BranchDefinition,
  BranchOperationFocus,
  FranchiseRoyaltyPolicy,
  FranchiseTerritoryDefinition,
  GameSaveData,
} from '../types/game';
import {
  BRANCH_CATALOG,
  BRANCH_FOCUS_OPTIONS,
  computeTotalDailyBranchIncome,
  computeTotalDailyCityFranchiseRoyalties,
  FRANCHISE_CATALOG,
  FRANCHISE_ROYALTY_POLICIES,
  getBranchDailyProfit,
  getBranchUpgradeCost,
  getFranchiseDailyRoyalty,
  getFranchiseSupportUpgradeCost,
  MarketShareBreakdown,
} from '../game/expansion';
import { formatBRL } from '../game/money';
import { sound } from '../services/audio';

interface CityNetworkManagerProps {
  gameData: GameSaveData;
  market: MarketShareBreakdown;
  skillFranchiseRoyalties: number;
  onOpenBranch: (branch: BranchDefinition) => void;
  onUpgradeBranch: (branch: BranchDefinition) => void;
  onSetBranchFocus: (branchId: string, focus: BranchOperationFocus) => void;
  onOpenFranchise: (franchise: FranchiseTerritoryDefinition) => void;
  onUpgradeFranchiseSupport: (franchise: FranchiseTerritoryDefinition) => void;
  onSetFranchisePolicy: (franchiseId: string, policy: FranchiseRoyaltyPolicy) => void;
  onLocateInCity?: (x: number, z: number) => void;
  onOpenStorefrontStudio?: () => void;
}

type NetworkFilter = 'all' | 'branches' | 'franchises';
type SelectedNode =
  | { kind: 'branch'; id: string }
  | { kind: 'franchise'; id: string };

export const CityNetworkManager: React.FC<CityNetworkManagerProps> = ({
  gameData,
  market,
  skillFranchiseRoyalties,
  onOpenBranch,
  onUpgradeBranch,
  onSetBranchFocus,
  onOpenFranchise,
  onUpgradeFranchiseSupport,
  onSetFranchisePolicy,
  onLocateInCity,
  onOpenStorefrontStudio,
}) => {
  const [filter, setFilter] = useState<NetworkFilter>('all');
  const [selected, setSelected] = useState<SelectedNode>({
    kind: 'branch',
    id: BRANCH_CATALOG[0].id,
  });

  const ownedBranches = gameData.ownedBranches ?? [];
  const ownedFranchises = gameData.ownedFranchises ?? [];

  const totalBranchIncome = useMemo(
    () => computeTotalDailyBranchIncome(ownedBranches),
    [ownedBranches]
  );
  const totalCityFranchiseRoyalties = useMemo(
    () => computeTotalDailyCityFranchiseRoyalties(ownedFranchises),
    [ownedFranchises]
  );
  const totalNetworkDailyIncome =
    totalBranchIncome + totalCityFranchiseRoyalties + skillFranchiseRoyalties;

  const selectedBranchDef =
    selected.kind === 'branch'
      ? BRANCH_CATALOG.find((b) => b.id === selected.id) ?? BRANCH_CATALOG[0]
      : null;
  const selectedOwnedBranch = selectedBranchDef
    ? ownedBranches.find((b) => b.id === selectedBranchDef.id)
    : undefined;

  const selectedFranchiseDef =
    selected.kind === 'franchise'
      ? FRANCHISE_CATALOG.find((f) => f.id === selected.id) ?? FRANCHISE_CATALOG[0]
      : null;
  const selectedOwnedFranchise = selectedFranchiseDef
    ? ownedFranchises.find((f) => f.id === selectedFranchiseDef.id)
    : undefined;

  const visibleBranches = filter === 'franchises' ? [] : BRANCH_CATALOG;
  const visibleFranchises = filter === 'branches' ? [] : FRANCHISE_CATALOG;

  return (
    <div className="space-y-4">
      {/* Faixa de KPIs da Rede Urbana */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
          <span className="text-[11px] text-slate-400 block">Unidades na Cidade</span>
          <strong className="text-base sm:text-lg font-extrabold text-white font-mono-numbers">
            {ownedBranches.length} filiais · {ownedFranchises.length} franquias
          </strong>
        </div>
        <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
          <span className="text-[11px] text-slate-400 block">Lucro Filiais Próprias</span>
          <strong className="text-base sm:text-lg font-extrabold text-emerald-400 font-mono-numbers">
            +{formatBRL(totalBranchIncome)}/dia
          </strong>
        </div>
        <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
          <span className="text-[11px] text-slate-400 block">Royalties de Franquias</span>
          <strong className="text-base sm:text-lg font-extrabold text-amber-300 font-mono-numbers">
            +{formatBRL(totalCityFranchiseRoyalties + skillFranchiseRoyalties)}/dia
          </strong>
        </div>
        <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
          <span className="text-[11px] text-slate-400 block">Receita Passiva da Rede</span>
          <strong className="text-base sm:text-lg font-extrabold text-sky-300 font-mono-numbers">
            +{formatBRL(totalNetworkDailyIncome)}/dia
          </strong>
          <span className="block text-[10px] text-slate-400 font-mono-numbers">
            Ranking #{market.playerRank} · {market.playerSharePercent}% do mercado
          </span>
        </div>
      </div>

      {/* Barra de Filtro e Atalho para Fachada/Vitrine 3D */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg text-xs">
          {(
            [
              ['all', `Toda a Rede (${BRANCH_CATALOG.length + FRANCHISE_CATALOG.length})`],
              ['branches', `Filiais Próprias (${ownedBranches.length}/${BRANCH_CATALOG.length})`],
              ['franchises', `Franquias (${ownedFranchises.length}/${FRANCHISE_CATALOG.length})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                sound.playClick();
                setFilter(key);
                if (key === 'franchises' && selected.kind !== 'franchise') {
                  setSelected({ kind: 'franchise', id: FRANCHISE_CATALOG[0].id });
                } else if (key === 'branches' && selected.kind !== 'branch') {
                  setSelected({ kind: 'branch', id: BRANCH_CATALOG[0].id });
                }
              }}
              className={`px-3 py-1.5 rounded-md font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                filter === key
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {onOpenStorefrontStudio && (
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onOpenStorefrontStudio();
            }}
            className="px-3 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-teal-300 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Palette className="w-3.5 h-3.5" />
            <span>Customizar Fachada & Vitrine 3D</span>
          </button>
        )}
      </div>

      {/* Workbench 2 Colunas: Mapa Interativo da Cidade + Inspetor Estratégico */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Coluna Esquerda: Mapa Interativo de Expansão Urbana */}
        <div className="lg:col-span-7 p-4 rounded-xl bg-slate-950 border border-slate-800 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2 text-xs">
            <div className="font-bold text-white flex items-center gap-1.5">
              <Network className="w-4 h-4 text-emerald-400" />
              <span>Mapa Territorial de Filiais & Franquias</span>
            </div>
            <div className="text-[11px] text-slate-400">
              Clique em qualquer ponto para gerenciar
            </div>
          </div>

          <div className="relative w-full aspect-[16/10] rounded-lg bg-slate-900 border border-slate-800 overflow-hidden">
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="xMidYMid meet"
              className="w-full h-full"
              role="img"
              aria-label="Mapa interativo de filiais e franquias da cidade"
            >
              {/* Malha urbana de avenidas */}
              <g stroke="#1e293b" strokeWidth="0.6">
                <line x1="0" y1="25" x2="100" y2="25" />
                <line x1="0" y1="50" x2="100" y2="50" stroke="#334155" strokeWidth="1.2" />
                <line x1="0" y1="75" x2="100" y2="75" />
                <line x1="25" y1="0" x2="25" y2="100" />
                <line x1="50" y1="0" x2="50" y2="100" stroke="#334155" strokeWidth="1.2" />
                <line x1="75" y1="0" x2="75" y2="100" />
              </g>

              {/* Rótulos discretos dos quadrantes */}
              <g fill="#475569" fontSize="3.1" fontWeight="600">
                <text x="4" y="8">POLO OESTE</text>
                <text x="68" y="8">EIXO NORTE / LESTE</text>
                <text x="4" y="96">ZONA RESIDENCIAL SUL</text>
                <text x="64" y="96">DISTRITO METROPOLITANO</text>
              </g>

              {/* Rotas de conexão da Matriz para unidades ativas */}
              {visibleBranches.map((branch) => {
                const owned = ownedBranches.find((b) => b.id === branch.id);
                if (!owned) return null;
                return (
                  <line
                    key={`link_b_${branch.id}`}
                    x1="50"
                    y1="50"
                    x2={branch.mapCoords.x}
                    y2={branch.mapCoords.y}
                    stroke="#10b981"
                    strokeWidth="0.9"
                    strokeDasharray="2 1.2"
                    opacity="0.7"
                  />
                );
              })}

              {visibleFranchises.map((franq) => {
                const owned = ownedFranchises.find((f) => f.id === franq.id);
                if (!owned) return null;
                return (
                  <line
                    key={`link_f_${franq.id}`}
                    x1="50"
                    y1="50"
                    x2={franq.mapCoords.x}
                    y2={franq.mapCoords.y}
                    stroke="#f59e0b"
                    strokeWidth="0.9"
                    strokeDasharray="1.4 1.2"
                    opacity="0.75"
                  />
                );
              })}

              {/* Matriz Central (HQ) */}
              <g>
                <circle cx="50" cy="50" r="4.6" fill="#064e3b" stroke="#34d399" strokeWidth="1" />
                <text
                  x="50"
                  y="51.2"
                  textAnchor="middle"
                  fill="#ecfdf5"
                  fontSize="3"
                  fontWeight="800"
                >
                  HQ
                </text>
                <text
                  x="50"
                  y="58.6"
                  textAnchor="middle"
                  fill="#a7f3d0"
                  fontSize="3"
                  fontWeight="700"
                >
                  Matriz
                </text>
              </g>

              {/* Nós de Filiais Próprias (círculos) */}
              {visibleBranches.map((branch) => {
                const owned = ownedBranches.find((b) => b.id === branch.id);
                const isSelected = selected.kind === 'branch' && selected.id === branch.id;
                const unlocked =
                  gameData.currentStageId >= branch.minStageId &&
                  (gameData.businessLevel || 1) >= branch.minBusinessLevel &&
                  ownedBranches.length >= branch.minOwnedBranches;

                const fill = owned ? '#10b981' : unlocked ? '#0284c7' : '#334155';
                const stroke = isSelected ? '#ffffff' : owned ? '#a7f3d0' : '#64748b';

                return (
                  <g
                    key={branch.id}
                    onClick={() => {
                      sound.playClick();
                      setSelected({ kind: 'branch', id: branch.id });
                    }}
                    className="cursor-pointer"
                  >
                    {isSelected && (
                      <circle
                        cx={branch.mapCoords.x}
                        cy={branch.mapCoords.y}
                        r="5.6"
                        fill="none"
                        stroke="#34d399"
                        strokeWidth="0.7"
                      />
                    )}
                    <circle
                      cx={branch.mapCoords.x}
                      cy={branch.mapCoords.y}
                      r="3.6"
                      fill={fill}
                      stroke={stroke}
                      strokeWidth={isSelected ? '1.1' : '0.7'}
                    />
                    <text
                      x={branch.mapCoords.x}
                      y={branch.mapCoords.y + 1.1}
                      textAnchor="middle"
                      fill="#020617"
                      fontSize="2.8"
                      fontWeight="800"
                    >
                      {owned ? `F${owned.tier}` : 'F'}
                    </text>
                    <text
                      x={branch.mapCoords.x}
                      y={branch.mapCoords.y + 7.2}
                      textAnchor="middle"
                      fill={isSelected ? '#ffffff' : owned ? '#d1fae5' : '#94a3b8'}
                      fontSize="2.7"
                      fontWeight="600"
                    >
                      {branch.name.replace(/^Filial |^Unidade /, '').slice(0, 18)}
                    </text>
                  </g>
                );
              })}

              {/* Nós de Territórios de Franquia (losangos / quadrados rotacionados) */}
              {visibleFranchises.map((franq) => {
                const owned = ownedFranchises.find((f) => f.id === franq.id);
                const isSelected = selected.kind === 'franchise' && selected.id === franq.id;
                const unlocked =
                  (gameData.businessLevel || 1) >= franq.minBusinessLevel &&
                  ownedBranches.length >= franq.minOwnedBranches;

                const fill = owned ? '#f59e0b' : unlocked ? '#7c3aed' : '#334155';
                const stroke = isSelected ? '#ffffff' : owned ? '#fde68a' : '#64748b';

                return (
                  <g
                    key={franq.id}
                    onClick={() => {
                      sound.playClick();
                      setSelected({ kind: 'franchise', id: franq.id });
                    }}
                    className="cursor-pointer"
                  >
                    {isSelected && (
                      <rect
                        x={franq.mapCoords.x - 4.4}
                        y={franq.mapCoords.y - 4.4}
                        width="8.8"
                        height="8.8"
                        rx="1.2"
                        fill="none"
                        stroke="#fbbf24"
                        strokeWidth="0.7"
                        transform={`rotate(45 ${franq.mapCoords.x} ${franq.mapCoords.y})`}
                      />
                    )}
                    <rect
                      x={franq.mapCoords.x - 3}
                      y={franq.mapCoords.y - 3}
                      width="6"
                      height="6"
                      rx="0.8"
                      fill={fill}
                      stroke={stroke}
                      strokeWidth={isSelected ? '1.1' : '0.7'}
                      transform={`rotate(45 ${franq.mapCoords.x} ${franq.mapCoords.y})`}
                    />
                    <text
                      x={franq.mapCoords.x}
                      y={franq.mapCoords.y + 1}
                      textAnchor="middle"
                      fill="#020617"
                      fontSize="2.7"
                      fontWeight="800"
                    >
                      {owned ? `R${owned.supportLevel}` : 'R'}
                    </text>
                    <text
                      x={franq.mapCoords.x}
                      y={franq.mapCoords.y + 7.6}
                      textAnchor="middle"
                      fill={isSelected ? '#ffffff' : owned ? '#fef3c7' : '#94a3b8'}
                      fontSize="2.7"
                      fontWeight="600"
                    >
                      {franq.name.replace(/^Franquia /, '').slice(0, 18)}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-400">
            <span>Círculo (F): Filial Própria</span>
            <span aria-hidden="true">·</span>
            <span>Losango (R): Franquia Licenciada</span>
            <span aria-hidden="true">·</span>
            <span className="text-emerald-400">Verde/Âmbar: Ativa</span>
          </div>
        </div>

        {/* Coluna Direita: Inspetor Estratégico da Unidade Selecionada */}
        <div className="lg:col-span-5 p-4 rounded-xl bg-slate-950 border border-slate-800 flex flex-col justify-between gap-4">
          {selectedBranchDef && (
            <BranchInspector
              branch={selectedBranchDef}
              owned={selectedOwnedBranch}
              gameData={gameData}
              ownedBranchesCount={ownedBranches.length}
              onOpenBranch={onOpenBranch}
              onUpgradeBranch={onUpgradeBranch}
              onSetBranchFocus={onSetBranchFocus}
              onLocateInCity={onLocateInCity}
            />
          )}

          {selectedFranchiseDef && (
            <FranchiseInspector
              franchise={selectedFranchiseDef}
              owned={selectedOwnedFranchise}
              gameData={gameData}
              ownedBranchesCount={ownedBranches.length}
              onOpenFranchise={onOpenFranchise}
              onUpgradeFranchiseSupport={onUpgradeFranchiseSupport}
              onSetFranchisePolicy={onSetFranchisePolicy}
            />
          )}
        </div>
      </div>

      {/* Lista Rápida de Todas as Unidades Filtradas */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        {visibleBranches.map((branch) => {
          const owned = ownedBranches.find((b) => b.id === branch.id);
          const isSelected = selected.kind === 'branch' && selected.id === branch.id;
          const profit = owned
            ? getBranchDailyProfit(branch, owned.tier, owned.operationFocus ?? 'padrao')
            : branch.baseDailyNetProfit;

          return (
            <button
              key={branch.id}
              type="button"
              onClick={() => {
                sound.playClick();
                setSelected({ kind: 'branch', id: branch.id });
              }}
              className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-slate-800 border-emerald-500'
                  : owned
                  ? 'bg-emerald-950/20 border-emerald-800/60 hover:border-emerald-600'
                  : 'bg-slate-950 border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between gap-1 text-[10px] text-slate-400">
                <span>Filial Própria</span>
                <span className={owned ? 'text-emerald-400 font-bold' : 'text-slate-500'}>
                  {owned ? `Porte ${owned.tier}/3` : formatBRL(branch.openCost)}
                </span>
              </div>
              <div className="text-xs font-bold text-white mt-0.5 truncate">{branch.name}</div>
              <div className="text-[11px] font-mono-numbers text-emerald-400 mt-1">
                +{formatBRL(profit)}/dia
              </div>
            </button>
          );
        })}

        {visibleFranchises.map((franq) => {
          const owned = ownedFranchises.find((f) => f.id === franq.id);
          const isSelected = selected.kind === 'franchise' && selected.id === franq.id;
          const royalty = owned
            ? getFranchiseDailyRoyalty(franq, owned)
            : franq.baseDailyRoyalty;

          return (
            <button
              key={franq.id}
              type="button"
              onClick={() => {
                sound.playClick();
                setSelected({ kind: 'franchise', id: franq.id });
              }}
              className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-slate-800 border-amber-400'
                  : owned
                  ? 'bg-amber-950/20 border-amber-800/60 hover:border-amber-600'
                  : 'bg-slate-950 border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between gap-1 text-[10px] text-slate-400">
                <span>Franquia</span>
                <span className={owned ? 'text-amber-300 font-bold' : 'text-slate-500'}>
                  {owned ? `Suporte ${owned.supportLevel}/3` : formatBRL(franq.licenseCost)}
                </span>
              </div>
              <div className="text-xs font-bold text-white mt-0.5 truncate">{franq.name}</div>
              <div className="text-[11px] font-mono-numbers text-amber-300 mt-1">
                +{formatBRL(royalty)}/dia
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

interface BranchInspectorProps {
  branch: BranchDefinition;
  owned: GameSaveData['ownedBranches'] extends Array<infer T> | undefined ? T | undefined : never;
  gameData: GameSaveData;
  ownedBranchesCount: number;
  onOpenBranch: (branch: BranchDefinition) => void;
  onUpgradeBranch: (branch: BranchDefinition) => void;
  onSetBranchFocus: (branchId: string, focus: BranchOperationFocus) => void;
  onLocateInCity?: (x: number, z: number) => void;
}

const BranchInspector: React.FC<BranchInspectorProps> = ({
  branch,
  owned,
  gameData,
  ownedBranchesCount,
  onOpenBranch,
  onUpgradeBranch,
  onSetBranchFocus,
  onLocateInCity,
}) => {
  const meetsStage = gameData.currentStageId >= branch.minStageId;
  const meetsLevel = (gameData.businessLevel || 1) >= branch.minBusinessLevel;
  const meetsBranches = ownedBranchesCount >= branch.minOwnedBranches;
  const unlocked = meetsStage && meetsLevel && meetsBranches;
  const focus: BranchOperationFocus = owned?.operationFocus ?? 'padrao';
  const currentProfit = owned
    ? getBranchDailyProfit(branch, owned.tier, focus)
    : branch.baseDailyNetProfit;
  const upgradeCost = owned ? getBranchUpgradeCost(branch, owned.tier) : 0;
  const nextProfit =
    owned && owned.tier < 3
      ? getBranchDailyProfit(branch, (owned.tier + 1) as 2 | 3, focus)
      : null;

  return (
    <>
      <div className="space-y-3">
        <div>
          <div className="flex items-center justify-between gap-2 text-[11px] text-sky-400 font-semibold">
            <span className="flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5" />
              {branch.district} · Filial Própria
            </span>
            <span className="text-slate-400 font-mono-numbers">
              {owned ? `Porte ${owned.tier}/3` : unlocked ? 'Disponível' : 'Bloqueada'}
            </span>
          </div>
          <h3 className="text-base font-bold text-white mt-1">{branch.name}</h3>
          <p className="text-xs text-slate-400 mt-1 leading-relaxed">{branch.description}</p>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
            <span className="text-[10px] text-slate-400 block">Lucro Líquido / Dia</span>
            <strong className="text-emerald-400 font-mono-numbers">
              +{formatBRL(currentProfit)}
            </strong>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
            <span className="text-[10px] text-slate-400 block">Força de Mercado</span>
            <strong className="text-amber-300 font-mono-numbers">
              +{Math.round(branch.marketPowerBonus * BRANCH_FOCUS_OPTIONS[focus].marketPowerMultiplier)} pts
            </strong>
          </div>
        </div>

        {owned && (
          <div className="space-y-1.5 pt-1 border-t border-slate-800">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-200">
              <SlidersHorizontal className="w-3.5 h-3.5 text-emerald-400" />
              <span>Estratégia Operacional da Filial</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(Object.keys(BRANCH_FOCUS_OPTIONS) as BranchOperationFocus[]).map((fKey) => {
                const opt = BRANCH_FOCUS_OPTIONS[fKey];
                const active = focus === fKey;
                return (
                  <button
                    key={fKey}
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      onSetBranchFocus(branch.id, fKey);
                    }}
                    className={`p-2 rounded-lg border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-emerald-950/60 border-emerald-500 text-white'
                        : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <span className="block text-[11px] font-bold truncate">{opt.label}</span>
                    <span className="block text-[10px] text-slate-400 leading-tight mt-0.5">
                      {opt.shortEffect}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {!owned && !unlocked && (
          <div className="text-[11px] text-amber-300/90 bg-amber-950/30 border border-amber-800/40 rounded-lg px-3 py-2 flex items-start gap-2">
            <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>
              Requisitos:{' '}
              {[
                !meetsStage ? `Sede Estágio ${branch.minStageId}` : null,
                !meetsLevel ? `Empresa Nível ${branch.minBusinessLevel}+` : null,
                !meetsBranches ? `${branch.minOwnedBranches} filial(is) ativa(s)` : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </span>
          </div>
        )}
      </div>

      <div className="space-y-2 pt-2 border-t border-slate-800">
        {!owned ? (
          <button
            type="button"
            disabled={!unlocked || gameData.money < branch.openCost}
            onClick={() => onOpenBranch(branch)}
            className="w-full py-2.5 px-4 rounded-lg text-xs font-bold flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-white transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            <Building2 className="w-4 h-4" />
            <span>Inaugurar Filial ({formatBRL(branch.openCost)})</span>
          </button>
        ) : owned.tier < 3 ? (
          <button
            type="button"
            disabled={gameData.money < upgradeCost}
            onClick={() => onUpgradeBranch(branch)}
            className="w-full py-2.5 px-4 rounded-lg text-xs font-bold flex items-center justify-center gap-2 bg-sky-600 hover:bg-sky-500 disabled:bg-slate-800 disabled:text-slate-500 text-white transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            <ArrowUpCircle className="w-4 h-4" />
            <span>
              Expandir Porte {owned.tier + 1}/3 ({formatBRL(upgradeCost)})
              {nextProfit ? ` → +${formatBRL(nextProfit)}/d` : ''}
            </span>
          </button>
        ) : (
          <div className="w-full py-2 px-3 rounded-lg bg-emerald-950/50 border border-emerald-700/40 text-xs font-bold text-emerald-300 flex items-center justify-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" />
            <span>Filial no Porte Máximo (3/3)</span>
          </div>
        )}

        {onLocateInCity && (
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onLocateInCity(branch.minimapPos.x, branch.minimapPos.z);
            }}
            className="w-full py-2 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-slate-300 hover:text-white flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Compass className="w-3.5 h-3.5 text-sky-400" />
            <span>Ver Localização na Cidade 3D</span>
          </button>
        )}
      </div>
    </>
  );
};

interface FranchiseInspectorProps {
  franchise: FranchiseTerritoryDefinition;
  owned: GameSaveData['ownedFranchises'] extends Array<infer T> | undefined ? T | undefined : never;
  gameData: GameSaveData;
  ownedBranchesCount: number;
  onOpenFranchise: (franchise: FranchiseTerritoryDefinition) => void;
  onUpgradeFranchiseSupport: (franchise: FranchiseTerritoryDefinition) => void;
  onSetFranchisePolicy: (franchiseId: string, policy: FranchiseRoyaltyPolicy) => void;
}

const FranchiseInspector: React.FC<FranchiseInspectorProps> = ({
  franchise,
  owned,
  gameData,
  ownedBranchesCount,
  onOpenFranchise,
  onUpgradeFranchiseSupport,
  onSetFranchisePolicy,
}) => {
  const meetsLevel = (gameData.businessLevel || 1) >= franchise.minBusinessLevel;
  const meetsBranches = ownedBranchesCount >= franchise.minOwnedBranches;
  const unlocked = meetsLevel && meetsBranches;
  const policy: FranchiseRoyaltyPolicy = owned?.royaltyPolicy ?? 'padrao';
  const currentRoyalty = owned
    ? getFranchiseDailyRoyalty(franchise, owned)
    : franchise.baseDailyRoyalty;
  const supportCost = owned ? getFranchiseSupportUpgradeCost(franchise, owned.supportLevel) : 0;
  const nextRoyalty =
    owned && owned.supportLevel < 3
      ? getFranchiseDailyRoyalty(franchise, {
          royaltyPolicy: policy,
          supportLevel: (owned.supportLevel + 1) as 2 | 3,
        })
      : null;

  return (
    <>
      <div className="space-y-3">
        <div>
          <div className="flex items-center justify-between gap-2 text-[11px] text-amber-400 font-semibold">
            <span className="flex items-center gap-1">
              <Handshake className="w-3.5 h-3.5" />
              {franchise.zone} · Franquia
            </span>
            <span className="text-slate-400 font-mono-numbers">
              {owned ? `Suporte ${owned.supportLevel}/3` : unlocked ? 'Disponível' : 'Bloqueada'}
            </span>
          </div>
          <h3 className="text-base font-bold text-white mt-1">{franchise.name}</h3>
          <p className="text-[11px] text-slate-300 mt-0.5">
            Franqueado parceiro: <strong className="text-amber-200">{franchise.partnerName}</strong>
          </p>
          <p className="text-xs text-slate-400 mt-1 leading-relaxed">{franchise.description}</p>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
            <span className="text-[10px] text-slate-400 block">Royalties / Dia</span>
            <strong className="text-amber-300 font-mono-numbers">
              +{formatBRL(currentRoyalty)}
            </strong>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
            <span className="text-[10px] text-slate-400 block">Presença de Marca</span>
            <strong className="text-sky-300 font-mono-numbers">
              +
              {Math.round(
                franchise.marketPowerBonus *
                  FRANCHISE_ROYALTY_POLICIES[policy].marketPowerMultiplier
              )}{' '}
              pts
            </strong>
          </div>
        </div>

        {owned && (
          <div className="space-y-1.5 pt-1 border-t border-slate-800">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-200">
              <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
              <span>Política de Royalties & Expansão</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(Object.keys(FRANCHISE_ROYALTY_POLICIES) as FranchiseRoyaltyPolicy[]).map((pKey) => {
                const opt = FRANCHISE_ROYALTY_POLICIES[pKey];
                const active = policy === pKey;
                return (
                  <button
                    key={pKey}
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      onSetFranchisePolicy(franchise.id, pKey);
                    }}
                    className={`p-2 rounded-lg border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-amber-950/60 border-amber-500 text-white'
                        : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <span className="block text-[11px] font-bold">
                      {opt.label} ({opt.rateLabel})
                    </span>
                    <span className="block text-[10px] text-slate-400 leading-tight mt-0.5">
                      {opt.shortEffect}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {!owned && !unlocked && (
          <div className="text-[11px] text-amber-300/90 bg-amber-950/30 border border-amber-800/40 rounded-lg px-3 py-2 flex items-start gap-2">
            <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>
              Requisitos:{' '}
              {[
                !meetsLevel ? `Empresa Nível ${franchise.minBusinessLevel}+` : null,
                !meetsBranches ? `${franchise.minOwnedBranches} filial(is) própria(s)` : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </span>
          </div>
        )}
      </div>

      <div className="space-y-2 pt-2 border-t border-slate-800">
        {!owned ? (
          <button
            type="button"
            disabled={!unlocked || gameData.money < franchise.licenseCost}
            onClick={() => onOpenFranchise(franchise)}
            className="w-full py-2.5 px-4 rounded-lg text-xs font-bold flex items-center justify-center gap-2 bg-amber-600 hover:bg-amber-500 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 disabled:text-slate-500 transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            <Handshake className="w-4 h-4" />
            <span>Licenciar Franquia ({formatBRL(franchise.licenseCost)})</span>
          </button>
        ) : owned.supportLevel < 3 ? (
          <button
            type="button"
            disabled={gameData.money < supportCost}
            onClick={() => onUpgradeFranchiseSupport(franchise)}
            className="w-full py-2.5 px-4 rounded-lg text-xs font-bold flex items-center justify-center gap-2 bg-sky-600 hover:bg-sky-500 disabled:bg-slate-800 disabled:text-slate-500 text-white transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            <ArrowUpCircle className="w-4 h-4" />
            <span>
              Elevar Suporte {owned.supportLevel + 1}/3 ({formatBRL(supportCost)})
              {nextRoyalty ? ` → +${formatBRL(nextRoyalty)}/d` : ''}
            </span>
          </button>
        ) : (
          <div className="w-full py-2 px-3 rounded-lg bg-amber-950/40 border border-amber-700/40 text-xs font-bold text-amber-300 flex items-center justify-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" />
            <span>Franquia Padrão Ouro (Suporte 3/3)</span>
          </div>
        )}
      </div>
    </>
  );
};
